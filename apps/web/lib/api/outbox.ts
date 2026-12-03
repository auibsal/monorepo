import { deviceName } from "@/lib/device";
import { buckets, getMediaUrl } from "@/lib/storage";
import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomBytes } from "node:crypto";
import { project } from "@repo/config";
import type { AdminClient } from "@repo/database/admin";
import { EmailConfigError, EmailQuotaError, sendEmail } from "@repo/email";
import {
  type ApplicationStep,
  accountDeleted,
  accountDeletionScheduled,
  addressCode,
  agreementReminder,
  announcement,
  applicationDecided,
  applicationReceived,
  associateRequestReceived,
  auditionUpdate,
  type Built,
  type Lang as CopyLang,
  callOpened,
  candidacyDecided,
  candidacyReceived,
  certificateIssued,
  concernRaised,
  contactField,
  cronFailed,
  type Decision,
  dailyUpdate,
  decision,
  deskNames,
  electionStage,
  eventChanged,
  eventReminder,
  type FailedJob,
  finalCheck,
  formLink,
  formReceived,
  formSignedCopy,
  incidentReported,
  invitationBroadcast,
  invitationContact,
  joinDecided,
  joinRequested,
  membershipRemoved,
  mergeDecided,
  mergeRequested,
  newDevice,
  newsletterConfirm,
  type PetitionSeat,
  parentAccount,
  partnerInvitation,
  partnerLogoChanged,
  personalEmailConfirm,
  petitionNamed,
  petitionSent,
  pieceNote,
  piecePublished,
  recoveryAttempts,
  removalDone,
  removalReceived,
  removalRequested,
  replyUpdate,
  requestUpdated,
  returnedForFormatting,
  revisionRequested,
  revisionResent,
  roleAssigned,
  roleEnding,
  rsvpConfirmed,
  serviceLetterWritten,
  shiftReminder,
  signInMoved,
  staffDigest,
  studentLifeWeek,
  submissionInReading,
  submissionReceived,
  sundayPaper,
  thanksForComing,
  twoStepReset,
  verificationDecided,
  type WeekEvent,
  waitlistOffered,
  waitlistPromoted,
  welcome,
} from "@repo/email/copy";
import {
  Notice,
  type NoticeFooterLine,
  noticeText,
} from "@repo/email/templates/notice";
import { localizedPath } from "@repo/internationalization";
import { revalidateTag } from "next/cache";
import {
  type BroadcastContact,
  BroadcastPending,
  cleanUpSegments,
  forgetContacts,
  pullUnsubscribes,
  runBroadcast,
} from "@/lib/api/broadcast";
import { inviteStopToken, stopToken } from "@/lib/api/email-stop";
import {
  INVITATION_FOOTER,
  invitationSigner,
} from "@/lib/api/invitation-letter";
import { api, origin, site } from "@/lib/api/urls";
import { journal } from "@/lib/data";
import { formPaths, isFormKey } from "@/lib/data/forms";
import { log } from "@/lib/observability/log";
import { type CacheTag, cacheTags } from "@/lib/supabase";
import type { Sticker } from "./bot/stickers";
import { staffAlert } from "./bot/upkeep";
import { formAnswers } from "./form-answers";
import { telegramToUser } from "./telegram";
import {
  expireWalletPass,
  refreshWalletPass,
  renumberWalletPass,
  walletCardFrom,
  walletConfigured,
} from "./wallet";

/**
 * Processes core.outbox rows: the emails and site revalidation queued by
 * database triggers and the daily notices. Each row is claimed (attempts
 * is incremented) before work starts and marked processed when it is done;
 * a failure records the error and leaves the row for the next drain, up to
 * MAX_ATTEMPTS. When the email plan's daily limit is spent, the claim is
 * given back and the row waits for the limit to reset: it is delayed, not
 * lost. Each email carries an idempotency key, so a retried row never sends
 * the same email twice. Members who turned on phone notifications also get
 * the notice on their devices, after the email has gone.
 */
/** Also in private.queue_revalidation(): a row past it no longer counts as waiting. */
const MAX_ATTEMPTS = 5;

/** A row tried again after a configuration fix: never waits a second time. */
const RETRIED_ONCE = "retried once after the configuration was fixed";

/** When an email last went out from this instance: the configuration works. */
let lastSentAt = 0;

type Lang = CopyLang;
interface OutboxRow {
  attempts: number;
  id: number;
  kind: string;
  payload: Record<string, unknown>;
}

// English pages have no language prefix; other languages do ("/ar").
/** The kind of invitation email: a class, a partner's team or guest, or the Society's guest. */
const invitationKind = (
  kind: string,
  hasPartner: boolean
): "team" | "guest" | "society" | "associate" | "honorary" => {
  if (kind === "associate" || kind === "honorary") {
    return kind;
  }
  if (!hasPartner) {
    return "society";
  }
  return kind === "team" ? "team" : "guest";
};

const prefix = (lang: string) =>
  lang === project.locale.default ? "" : `/${lang}`;

const PETITION_SEATS = new Set(["chair", "vice_chair", "secretary", "adviser"]);
const isPetitionSeat = (seat: string): seat is PetitionSeat =>
  PETITION_SEATS.has(seat);

/** A stored language, as one the emails are written in. */
const langOf = (value: unknown): Lang => (value === "ar" ? "ar" : "en");

// The email templates add /diwan and the language themselves.
const appUrl = origin;

interface Recipient {
  email: string;
  lang: Lang;
  /** Members: whether they take the optional emails (notify_email). */
  optional?: boolean;
  /**
   * The emails about one's own records (decisions.md, Documents and forms),
   * each on unless turned off in Settings → Notifications.
   */
  records?: { daily: boolean; receipts: boolean; signedCopy: boolean };
  /** Set for account holders (Hudhud reaches them); unset otherwise. */
  userId?: string;
}

/** The signer's copy of what they signed, at once. */
const SIGNED_COPY_KINDS = new Set(["forms.signed_copy"]);

/** The one "received" email for an application or a submission. */
const RECEIPT_KINDS = new Set([
  "forms.received",
  "get_involved.received",
  "governance.candidacy_received",
  "journal.submission_received",
  "partners.application_received",
  // Send your work (decisions.md, Qirtas): "received" with its number.
  "qirtas.submission_received",
]);

/**
 * Later changes to an application or a submission: gathered into the
 * person's one daily update email (`account.daily_update`), never sent
 * one by one.
 */
const DAILY_KINDS = new Set([
  "forms.updated",
  "get_involved.reply_update",
  "governance.candidacy_decided",
  "journal.decision",
  "partners.application_decided",
  "programs.audition_update",
  "programs.reply_update",
  // A writer's later steps (decisions.md, Qirtas): in reading, the
  // decision, edits to approve and published, shown in Your account → Work.
  "qirtas.decision",
  "qirtas.final_check",
  "qirtas.in_reading",
  "qirtas.piece_note",
  "qirtas.piece_published",
  "qirtas.returned_for_formatting",
  "qirtas.revision_resent",
]);

const recipient = async (
  admin: AdminClient,
  userId: unknown
): Promise<Recipient | null> => {
  if (typeof userId !== "string") {
    return null;
  }
  const [{ data: user }, { data: profile }] = await Promise.all([
    admin.auth.admin.getUserById(userId),
    admin
      .schema("api")
      .from("profiles_all")
      .select(
        "locale, notify_email, email_signed_copy, email_receipts, email_daily_updates"
      )
      .eq("id", userId)
      .maybeSingle(),
  ]);
  const email = user?.user?.email;
  if (!email) {
    return null;
  }
  return {
    email,
    lang: profile?.locale === "ar" ? "ar" : "en",
    optional: profile?.notify_email ?? true,
    records: {
      daily: profile?.email_daily_updates ?? true,
      receipts: profile?.email_receipts ?? true,
      signedCopy: profile?.email_signed_copy ?? true,
    },
    userId,
  };
};

/** A signer without an account gave an address to reach them. */
const AN_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/u;

/** The outbox row being processed: for idempotency keys and push. */
const current = new AsyncLocalStorage<{
  admin: AdminClient;
  kind: string;
  row: number;
}>();

/** The push version of a notice: its heading and first line, in their language. */
const pushNotice = (built: Built, lang: Lang, row: number | undefined) => {
  const block = built.blocks.find((b) => b.lang === lang) ?? built.blocks[0];
  return {
    body: block?.paragraphs[0] ?? "",
    lang,
    tag: row === undefined ? undefined : `outbox-${row}`,
    title: block?.heading ?? built.subject,
    url: block?.action?.href ?? site(lang, "/account"),
  };
};

/**
 * Why an email came, said in its footer:
 * - `service`: something the member did or that concerns them (bookings,
 *   their work, their roles); they choose their emails on Notices;
 * - `optional`: an email they may stop (the Sunday Paper, reminders of
 *   what they booked), with a one-click stop link and header;
 * - `officer`: their role's work;
 * - `direct`: to an address with no account behind it (an invitation, a
 *   confirmation, a removal request): nothing to manage.
 */
type Category = "direct" | "officer" | "optional" | "service";

const FOOTER_LINES: Record<
  Exclude<Category, "direct">,
  Record<Lang, { link: string; text: string }>
> = {
  officer: {
    ar: { link: "الإشعارات", text: "وصلتك لأنك تحمل دورًا في الجمعية." },
    en: {
      link: "Notices",
      text: "You get this because you hold a role in the Society.",
    },
  },
  optional: {
    ar: { link: "أوقفها", text: "وصلتك لأنك اخترت هذه الرسائل." },
    en: {
      link: "Stop these",
      text: "You get this because you chose these emails.",
    },
  },
  service: {
    ar: {
      link: "الإشعارات",
      text: "وصلتك لأن لك حسابًا في الجمعية. تختار رسائلك في",
    },
    en: {
      link: "Notices",
      text: "You get this because you have an account with the Society. Choose your emails on",
    },
  },
};

const footerFor = (
  to: Recipient,
  category: Category
): { footer: NoticeFooterLine[]; headers?: Record<string, string> } => {
  if (category === "direct" || !to.userId) {
    return { footer: [] };
  }
  const line = FOOTER_LINES[category][to.lang];
  if (category === "optional") {
    const stop = stopLinks(to.lang, to.userId);
    return {
      footer: [{ href: stop.page, link: line.link, text: line.text }],
      headers: stop.headers,
    };
  }
  return {
    footer: [
      {
        href: site(to.lang, "/account/settings/notifications"),
        link: line.link,
        text: line.text,
      },
    ],
  };
};

interface SendOptions {
  /** Why it came (the footer); defaults to `service`. */
  readonly category?: Category;
  /** Footer and headers given whole (the public Sunday Paper list). */
  readonly footer?: NoticeFooterLine[];
  readonly headers?: Record<string, string>;
  /**
   * A reminder (one notices model): by Hudhud in place of the email when
   * the member keeps Hudhud's reminders on, else by email.
   */
  readonly reminder?: boolean;
  /** Where replies go, when not hello@ (Student Life's requests: secretary@). */
  readonly replyTo?: string;
  readonly sticker?: Sticker;
}

/**
 * The emails about one's own records follow the person's switches; a later
 * change waits for the daily update (or, with it off, stays in Your account
 * only). True when the email is not to go now.
 */
const heldForRecords = async (
  run: { admin: AdminClient; kind: string; row: number },
  to: Recipient,
  built: Built
) => {
  if (SIGNED_COPY_KINDS.has(run.kind)) {
    return to.records?.signedCopy === false;
  }
  if (RECEIPT_KINDS.has(run.kind)) {
    return to.records?.receipts === false;
  }
  if (!DAILY_KINDS.has(run.kind)) {
    return false;
  }
  if (to.records?.daily !== false && to.userId) {
    const block =
      built.blocks.find((b) => b.lang === to.lang) ?? built.blocks[0];
    const { error } = await run.admin
      .schema("api")
      .from("daily_updates")
      .insert({
        detail: { href: block?.action?.href ?? null, line: built.subject },
        kind: run.kind,
        ref: String(run.row),
        user_id: to.userId,
      });
    if (error) {
      throw error;
    }
  }
  return true;
};

const send = async (
  to: Recipient,
  built: Built,
  {
    category = "service",
    footer,
    headers,
    reminder,
    replyTo,
    sticker,
  }: SendOptions = {}
) => {
  const run = current.getStore();
  const row = run?.row;
  if (run && to.userId && (await heldForRecords(run, to, built))) {
    return;
  }
  if (
    reminder &&
    run &&
    to.userId &&
    (await telegramToUser(
      run.admin,
      to.userId,
      pushNotice(built, to.lang, row),
      sticker,
      "reminders"
    ))
  ) {
    return;
  }
  // Optional email turned off: Hudhud still brings the reminder, if they
  // keep notices on in Telegram (its own setting, /me).
  if (category === "optional" && to.optional === false) {
    if (run && to.userId && !reminder) {
      await telegramToUser(
        run.admin,
        to.userId,
        pushNotice(built, to.lang, row),
        sticker
      );
    }
    return;
  }
  // An address that bounced or complained is never written to again.
  if (run) {
    const { data: suppressed } = await run.admin
      .schema("api")
      .from("email_suppressions")
      .select("email")
      .eq("email", to.email.toLowerCase())
      .maybeSingle();
    if (suppressed) {
      log.info(`Not sent (${run.kind}): the address is suppressed.`);
      return;
    }
  }
  const made = footerFor(to, category);
  const lines = footer ?? made.footer;
  await sendEmail({
    headers: headers ?? made.headers,
    idempotencyKey: row === undefined ? undefined : `outbox-${row}-${to.email}`,
    react: Notice({
      blocks: built.blocks,
      footer: lines,
      preview: built.preview,
    }),
    // Replies reach a person, never a no-reply box.
    replyTo: replyTo ?? project.supportEmail,
    subject: built.subject,
    tags: run
      ? [{ name: "kind", value: run.kind.replace(/[^\w-]/gu, "_") }]
      : [],
    text: noticeText({ blocks: built.blocks, footer: lines }),
    to: to.email,
  });
  lastSentAt = Date.now();
  // It never throws: email is the record. A reminder that came this far
  // went by email because Hudhud's reminders are off: no copy there.
  if (run && to.userId && !reminder) {
    await telegramToUser(
      run.admin,
      to.userId,
      pushNotice(built, to.lang, row),
      sticker
    );
  }
};

const eventInfo = async (admin: AdminClient, eventId: unknown) => {
  const { data } = await admin
    .schema("api")
    .from("events")
    .select("slug, title_en, title_ar, starts_at, venue_en, venue_ar")
    .eq("id", String(eventId))
    .maybeSingle();
  return data;
};

/** Whether a submission is read blind (an Edition call) or by name. */
const submissionDesk = async (admin: AdminClient, submissionId: unknown) => {
  const { data } = await admin
    .schema("api")
    .from("submissions")
    .select("call_id")
    .eq("id", String(submissionId))
    .maybeSingle();
  return data?.call_id ? "blind" : "named";
};

/** A piece's title in the author's language, and its author. */
const pieceInfo = async (admin: AdminClient, pieceId: unknown) => {
  const { data } = await admin
    .schema("api")
    .from("pieces")
    .select(
      "id, slug, desk, title_en, title_ar, contributor:contributors!pieces_contributor_id_fkey(user_id)"
    )
    .eq("id", String(pieceId))
    .maybeSingle();
  return data;
};

const pieceTitle = (
  piece: { title_ar: string | null; title_en: string | null },
  lang: Lang
) =>
  (lang === "ar" ? piece.title_ar : piece.title_en) ??
  piece.title_en ??
  piece.title_ar ??
  "";

const webUrl = origin;

const submissionTitle = async (admin: AdminClient, submissionId: unknown) =>
  (await submissionRecord(admin, submissionId))?.title ?? null;

/** A submission's title and record number (SUB-<year>-<n>). */
const submissionRecord = async (admin: AdminClient, submissionId: unknown) => {
  const { data } = await admin
    .schema("api")
    .from("submissions")
    .select(
      "title, reference, call:calls(issue:issues(number, title_en, title_ar, season_en, season_ar))"
    )
    .eq("id", String(submissionId))
    .maybeSingle();
  return data;
};

/** Holders of programs.manage for the program (or globally). */
/** Everyone holding a permission, globally or for one scope. */
const holders = async (
  admin: AdminClient,
  permission: string,
  scope?: { id: unknown; type: string }
): Promise<Recipient[]> => {
  const { data } = await admin.schema("api").rpc("permission_holders", {
    permission,
    scope_id: typeof scope?.id === "string" ? scope.id : undefined,
    scope_type: scope?.type ?? "global",
  });
  const found = await Promise.all(
    (data ?? []).map((h) => recipient(admin, h.user_id))
  );
  return found.filter((r): r is Recipient => r !== null);
};

/** Everyone holding one of these roles now (a seat, not a permission). */
const roleHolders = async (
  admin: AdminClient,
  roles: string[]
): Promise<Recipient[]> => {
  const now = new Date().toISOString();
  const { data } = await admin
    .schema("api")
    .from("role_assignments")
    .select("user_id")
    .in("role", roles)
    .lte("starts_at", now)
    .or(`ends_at.is.null,ends_at.gt.${now}`);
  const ids = [...new Set((data ?? []).map((a) => a.user_id))];
  const found = await Promise.all(ids.map((id) => recipient(admin, id)));
  return found.filter((r): r is Recipient => r !== null);
};

type DigestLang = "ar" | "en";
interface DigestPart {
  readonly items: (lang: DigestLang) => { meta?: string; title: string }[];
  readonly title: Record<DigestLang, string>;
}

/** Counts lines by their text, in the order first seen. */
const counted = (titles: string[]) => {
  const counts = new Map<string, number>();
  for (const title of titles) {
    counts.set(title, (counts.get(title) ?? 0) + 1);
  }
  return [...counts].map(([title, n]) => ({ meta: String(n), title }));
};

const PENDING_KINDS: Record<string, Record<DigestLang, string>> = {
  council_role: { ar: "دور في المجلس", en: "A Council role" },
  legal_name: { ar: "تصحيح اسم قانوني", en: "A legal name corrected" },
  student_life_export: {
    ar: "قائمة لشؤون الطلبة",
    en: "A list for Student Life",
  },
};

/**
 * The staff digest (decisions.md, Channels and email): once a day, each
 * officer gets one email with what came in since yesterday that they can
 * act on: Get involved replies (members.manage), partner applications
 * (partners.manage or partners.sign), actions waiting for a second officer
 * (whoever holds the permission, not the one who asked) and problem
 * reports (settings.manage). Urgent alerts (a removal request, a failed
 * job) still go at once.
 */
const sendStaffDigest = async (admin: AdminClient) => {
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const [replies, applied, pending, problems] = await Promise.all([
    admin
      .schema("api")
      .from("opening_replies")
      .select("opening:openings(title_en, title_ar)")
      .gt("submitted_at", since)
      .neq("status", "draft"),
    admin
      .schema("api")
      .from("outbox")
      .select("payload")
      .eq("kind", "partners.application_received")
      .gt("created_at", since),
    admin
      .schema("api")
      .from("pending_actions")
      .select("kind, permission, requested_by")
      .eq("status", "pending"),
    admin
      .schema("api")
      .from("problem_reports")
      .select("page")
      .eq("status", "open")
      .gt("created_at", since),
  ]);
  const agreementIds = (applied.data ?? [])
    .map((row) => (row.payload as { agreement_id?: string }).agreement_id)
    .filter((id): id is string => Boolean(id));
  const partners = agreementIds.length
    ? ((
        await admin
          .schema("api")
          .from("partner_agreements")
          .select("partner:partners(name_en, name_ar)")
          .in("id", agreementIds)
      ).data ?? [])
    : [];

  // Who gets which part: by permission, each officer once.
  const parts = new Map<string, { to: Recipient; parts: DigestPart[] }>();
  const give = async (permissions: string[], part: DigestPart) => {
    const lists = await Promise.all(permissions.map((p) => holders(admin, p)));
    for (const to of lists.flat()) {
      const entry = parts.get(to.email) ?? { parts: [], to };
      if (!entry.parts.includes(part)) {
        entry.parts.push(part);
      }
      parts.set(to.email, entry);
    }
  };
  const replyRows = replies.data ?? [];
  if (replyRows.length > 0) {
    await give(["members.manage"], {
      items: (l) =>
        counted(
          replyRows.map(
            (r) =>
              (l === "ar" ? r.opening?.title_ar : r.opening?.title_en) ??
              r.opening?.title_en ??
              ""
          )
        ),
      title: { ar: "طلبات «شارك معنا»", en: "Get involved applications" },
    });
  }
  if (partners.length > 0) {
    await give(["partners.manage", "partners.sign"], {
      items: (l) =>
        partners.map((a) => ({
          title:
            (l === "ar" ? a.partner?.name_ar : a.partner?.name_en) ??
            a.partner?.name_en ??
            "",
        })),
      title: { ar: "طلبات الشراكة", en: "Partner applications" },
    });
  }
  const byPermission = new Map<
    string,
    { kind: string; requested_by: string }[]
  >();
  for (const row of pending.data ?? []) {
    byPermission.set(row.permission, [
      ...(byPermission.get(row.permission) ?? []),
      row,
    ]);
  }
  const officersFor = await Promise.all(
    [...byPermission.keys()].map(
      async (permission) =>
        [permission, await holders(admin, permission)] as const
    )
  );
  for (const [permission, officers] of officersFor) {
    const rows = byPermission.get(permission) ?? [];
    for (const to of officers) {
      // The one who asked can't approve, so their own requests aren't theirs.
      const mine = rows.filter((r) => r.requested_by !== to.userId);
      if (mine.length === 0) {
        continue;
      }
      const entry = parts.get(to.email) ?? { parts: [], to };
      entry.parts.push({
        items: (l) =>
          counted(mine.map((r) => PENDING_KINDS[r.kind]?.[l] ?? r.kind)),
        title: { ar: "بانتظار مسؤول ثان", en: "For a second officer" },
      });
      parts.set(to.email, entry);
    }
  }
  const problemRows = problems.data ?? [];
  if (problemRows.length > 0) {
    await give(["settings.manage"], {
      items: () => counted(problemRows.map((p) => p.page)),
      title: { ar: "مشكلات مُبلَّغ عنها", en: "Problems reported" },
    });
  }

  await Promise.all(
    [...parts.values()].map(({ to, parts: mine }) =>
      send(
        to,
        staffDigest(
          to.lang,
          mine.map((part) => ({
            items: part.items(to.lang),
            title: part.title[to.lang],
          })),
          appUrl()
        ),
        { category: "officer" }
      )
    )
  );
};

const programManagers = (admin: AdminClient, programId: unknown) =>
  holders(admin, "programs.manage", { id: programId, type: "program" });

const isFailedJob = (x: unknown): x is FailedJob =>
  typeof x === "object" &&
  x !== null &&
  typeof (x as FailedJob).job === "string" &&
  typeof (x as FailedJob).failures === "number" &&
  typeof (x as FailedJob).last_error === "string";

const removalInfo = async (admin: AdminClient, requestId: unknown) => {
  const { data } = await admin
    .schema("api")
    .from("removal_requests")
    .select(
      "requester_name, requester_email, requester_lang, content_url, details, due_at, status, action_taken"
    )
    .eq("id", String(requestId))
    .maybeSingle();
  return data;
};

/** Refreshes the public pages' cached reads (the site is this same app). */
const revalidate = (tags: unknown) => {
  if (!Array.isArray(tags)) {
    return;
  }
  for (const tag of tags) {
    if ((cacheTags as readonly unknown[]).includes(tag)) {
      revalidateTag(tag as CacheTag, "max");
    }
  }
};

/** A newsletter subscriber (no account), with their unsubscribe token. */
const subscriber = async (admin: AdminClient, id: unknown) => {
  const { data } = await admin
    .schema("api")
    .from("newsletter_subscribers_all")
    .select("email, lang, status, confirm_token, unsubscribe_token")
    .eq("id", String(id))
    .maybeSingle();
  return data;
};

const unsubscribeLinks = (lang: Lang, token: string) => {
  const page = `${webUrl()}${prefix(lang)}/sunday-paper/unsubscribe?token=${token}`;
  const oneClick = api(`/newsletter/unsubscribe?token=${token}`);
  return {
    headers: {
      "List-Unsubscribe": `<${oneClick}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    page,
  };
};

/** A member's "stop these emails" page and one-click header. */
const stopLinks = (lang: Lang, userId: string) => {
  const token = stopToken(userId);
  return {
    headers: {
      "List-Unsubscribe": `<${api(`/email/stop?token=${token}`)}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    page: `${webUrl()}${prefix(lang)}/emails/stop?token=${token}`,
  };
};

/**
 * What the Sunday Paper carries (decisions.md): the month's pieces,
 * Events for the month ahead, and Get involved's open places. Null
 * when there is nothing to send.
 */
const paperContents = async (
  admin: AdminClient,
  lang: Lang,
  sinceValue: unknown,
  month?: string
) => {
  const now = new Date();
  const since =
    typeof sinceValue === "string"
      ? sinceValue
      : new Date(now.getTime() - 31 * 86_400_000).toISOString();
  const base = `${webUrl()}${prefix(lang)}`;
  const [
    { data: pieces },
    { data: events },
    { data: places },
    { data: society },
    { data: draft },
  ] = await Promise.all([
    admin
      .schema("api")
      .from("pieces")
      .select("slug, desk, title_en, title_ar, published_at")
      .eq("status", "published")
      .gt("published_at", since)
      .lte("published_at", now.toISOString())
      .order("published_at", { ascending: false })
      .limit(20),
    admin
      .schema("api")
      .from("events")
      .select("slug, title_en, title_ar, starts_at")
      .eq("status", "published")
      .neq("entry", "invite")
      .gt("starts_at", now.toISOString())
      .lte("starts_at", new Date(now.getTime() + 31 * 86_400_000).toISOString())
      .order("starts_at")
      .limit(10),
    admin
      .schema("api")
      .from("openings")
      .select("title_en, title_ar")
      .eq("is_open", true)
      .or(`closes_at.is.null,closes_at.gt.${now.toISOString()}`)
      .order("created_at", { ascending: false })
      .limit(10),
    // "From the Society" (decisions.md, Qirtas): the month's notices, sent
    // or posted, one line each.
    admin
      .schema("api")
      .from("announcements")
      .select("title_en, title_ar, link_path")
      .not("shown_at", "is", null)
      .gt("shown_at", since)
      .lte("shown_at", now.toISOString())
      .order("shown_at", { ascending: false })
      .limit(10),
    admin
      .schema("api")
      .from("sunday_paper_drafts")
      .select("letter_en, letter_ar")
      .eq("month", month ?? "")
      .maybeSingle(),
  ]);
  const letter = (lang === "ar" ? draft?.letter_ar : draft?.letter_en) ?? "";
  if ((pieces?.length ?? 0) + (events?.length ?? 0) === 0 && !letter) {
    return null;
  }
  return {
    events: (events ?? []).map((e) => ({
      starts_at: e.starts_at,
      title_ar: e.title_ar ?? "",
      title_en: e.title_en,
      url: `${base}/events/${e.slug}`,
    })),
    front: `${base}/qirtas`,
    getInvolved: `${base}/get-involved`,
    letter,
    pieces: (pieces ?? []).map((p) => {
      const desk = deskNames[p.desk as keyof typeof deskNames];
      return {
        desk_ar: desk?.ar ?? "",
        desk_en: desk?.en ?? "",
        title_ar: p.title_ar ?? "",
        title_en: p.title_en ?? "",
        url: `${base}/qirtas/${p.desk}/${p.slug}`,
      };
    }),
    places: (places ?? []).map((o) => ({
      title_ar: o.title_ar ?? "",
      title_en: o.title_en ?? "",
    })),
    society: (society ?? []).map((a) => ({
      title_ar: a.title_ar,
      title_en: a.title_en,
      url: `${base}${a.link_path ?? "/qirtas/from-the-society"}`,
    })),
    write: `${base}/qirtas/editions/open`,
  };
};

type Handler = (
  admin: AdminClient,
  payload: Record<string, unknown>
) => Promise<void>;

const eventNotice =
  (make: typeof rsvpConfirmed): Handler =>
  async (admin, payload) => {
    const [to, event] = await Promise.all([
      recipient(admin, payload.user_id),
      eventInfo(admin, payload.event_id),
    ]);
    if (to && event) {
      await send(to, make(to.lang, event, appUrl()));
    }
  };

/** One step of an application, to the applicant (decisions.md, Get involved and roles). */
const applicationStep = async (
  admin: AdminClient,
  payload: Record<string, unknown>,
  step?: ApplicationStep
) => {
  const [to, { data: reply }] = await Promise.all([
    recipient(admin, payload.user_id),
    admin
      .schema("api")
      .from("opening_replies")
      .select("status, talk_at, opening:openings(title_en, title_ar)")
      .eq("opening_id", String(payload.opening_id))
      .eq("user_id", String(payload.user_id))
      .maybeSingle(),
  ]);
  const status = step ?? reply?.status;
  if (!(to && reply?.opening && isApplicationStep(status))) {
    return;
  }
  const role =
    (to.lang === "ar" ? reply.opening.title_ar : reply.opening.title_en) ??
    reply.opening.title_en ??
    "";
  await send(to, replyUpdate(to.lang, role, status, reply.talk_at, appUrl()));
};

const APPLICATION_STEPS = new Set<string>([
  "accepted",
  "not_picked",
  "offered",
  "received",
  "talking",
]);
const isApplicationStep = (status: unknown): status is ApplicationStep =>
  typeof status === "string" && APPLICATION_STEPS.has(status);

const PAPER_TEST_LINE = {
  ar: "هذه تجربة لجريدة الأحد، تصل إلى رئيس التحرير وحده قبل الإرسال.",
  en: "A test of the Sunday Paper, sent only to the Editor-in-Chief before it goes out.",
} as const;

const DAY_MS = 86_400_000;
const SECRETARY = `secretary@${project.domain}`;

/** Next Monday (Baghdad's calendar day), as yyyy-mm-dd, from a Wednesday. */
const nextMonday = (now: Date) => {
  const baghdad = new Date(now.getTime() + 3 * 3_600_000);
  const day = baghdad.getUTCDay();
  const ahead = (8 - day) % 7 || 7;
  return new Date(baghdad.getTime() + ahead * DAY_MS)
    .toISOString()
    .slice(0, 10);
};

/**
 * Each Wednesday (pg_cron `sal-student-life-week`): next week's public
 * events to Student Life, by the secure link (decisions.md, Events), from
 * the Secretary's address. Each event comes with its paragraph in both
 * languages, its image and its link; the link lets them mark which they
 * included, without an account. A week with no public events sends none.
 */
const sendStudentLifeWeek = async (admin: AdminClient) => {
  const weekOf = nextMonday(new Date());
  const from = new Date(`${weekOf}T00:00:00+03:00`);
  const until = new Date(from.getTime() + 7 * DAY_MS);
  const weeks = admin.schema("api").from("student_life_weeks_all");
  const { data: sent } = await weeks
    .select("id")
    .eq("week_of", weekOf)
    .not("sent_at", "is", null)
    .maybeSingle();
  if (sent) {
    return;
  }
  const { data: events } = await admin
    .schema("api")
    .from("events")
    .select(
      "id, slug, title_en, title_ar, summary_en, summary_ar, venue_en, venue_ar, starts_at, image_path, classes, entry, off_campus"
    )
    .eq("status", "published")
    .neq("entry", "invite")
    .gte("starts_at", from.toISOString())
    .lt("starts_at", until.toISOString())
    .order("starts_at");
  const people = await roleHolders(admin, ["student_life"]);
  if (!(events?.length && people.length)) {
    return;
  }
  const token = randomBytes(24).toString("base64url");
  const { data: week, error } = await weeks
    .upsert(
      {
        token_hash: createHash("sha256").update(token).digest("hex"),
        week_of: weekOf,
      },
      { onConflict: "week_of" }
    )
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  await admin
    .schema("api")
    .from("student_life_week_events")
    .upsert(
      events.map((e) => ({ event_id: e.id, week_id: week.id })),
      { ignoreDuplicates: true, onConflict: "week_id,event_id" }
    );
  const base = appUrl();
  const listed: WeekEvent[] = events.map((e) => ({
    classes: e.classes,
    entry: e.entry,
    image: e.image_path ? getMediaUrl(admin, e.image_path) : null,
    off_campus: e.off_campus,
    starts_at: e.starts_at,
    summary_ar: e.summary_ar,
    summary_en: e.summary_en,
    title_ar: e.title_ar,
    title_en: e.title_en,
    url_ar: `${base}${localizedPath("ar", `/events/${e.slug}`)}`,
    url_en: `${base}${localizedPath("en", `/events/${e.slug}`)}`,
    venue_ar: e.venue_ar,
    venue_en: e.venue_en,
  }));
  await Promise.all(
    people.map((to) =>
      send(
        to,
        studentLifeWeek(
          to.lang,
          listed,
          `${base}${localizedPath(to.lang, "/student-life/week")}?token=${token}`
        ),
        // Requests to Student Life come from the Secretary (decisions.md).
        { category: "officer", replyTo: SECRETARY }
      )
    )
  );
  await weeks.update({ sent_at: new Date().toISOString() }).eq("id", week.id);
};

const handlers: Record<string, Handler> = {
  // From /api/two-step/recover: the hour's tries ran out.
  "access.recovery_attempts": async (admin, payload) => {
    const to = await recipient(admin, payload.user_id);
    if (to) {
      await send(to, recoveryAttempts(to.lang, appUrl()));
    }
  },
  // ── Journeys added in the email audit (decisions.md) ──────────
  "access.role_assigned": async (admin, payload) => {
    const [to, { data }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("role_assignments")
        .select(
          "ends_at, title_en, title_ar, role:roles(name_en, name_ar, requires_mfa, in_notion)"
        )
        .eq("id", String(payload.assignment_id))
        .maybeSingle(),
    ]);
    if (to && data?.role) {
      await send(
        to,
        roleAssigned(
          to.lang,
          {
            ends_at: data.ends_at,
            name_ar: data.title_ar ?? data.role.name_ar,
            name_en: data.title_en ?? data.role.name_en,
          },
          data.role.requires_mfa,
          appUrl(),
          // The Secretary invites them to Notion by name (decisions.md).
          data.role.in_notion
        ),
        { category: "officer" }
      );
    }
  },
  "access.role_ending": async (admin, payload) => {
    const to = await recipient(admin, payload.user_id);
    const { data } = await admin
      .schema("api")
      .from("role_assignments")
      .select("ends_at, title_en, title_ar, role:roles(name_en, name_ar)")
      .eq("id", String(payload.assignment_id))
      .maybeSingle();
    if (to && data?.ends_at && data.role) {
      await send(
        to,
        roleEnding(
          to.lang,
          {
            ends_at: data.ends_at,
            name_ar: data.title_ar ?? data.role.name_ar,
            name_en: data.title_en ?? data.role.name_en,
          },
          appUrl()
        ),
        { category: "officer" }
      );
    }
  },
  // From access.two_step_resets: an officer, or a recovery code, cleared
  // someone's authenticator app.
  "access.two_step_reset": async (admin, payload) => {
    const to = await recipient(admin, payload.user_id);
    if (to) {
      await send(
        to,
        twoStepReset(
          to.lang,
          payload.via === "officer" ? "officer" : "recovery_code",
          appUrl()
        )
      );
    }
  },
  // Once a day (private.enqueue_daily_updates): the updates it carries.
  "account.daily_update": async (admin, payload) => {
    const ids = Array.isArray(payload.update_ids)
      ? payload.update_ids.map(String)
      : [];
    const [to, { data: updates }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("daily_updates")
        .select("detail, created_at")
        .in("id", ids)
        .order("created_at"),
    ]);
    const items = (updates ?? []).flatMap((u) => {
      const detail = (u.detail ?? {}) as { href?: unknown; line?: unknown };
      return typeof detail.line === "string"
        ? [
            {
              href: typeof detail.href === "string" ? detail.href : null,
              line: detail.line,
            },
          ]
        : [];
    });
    if (to && items.length > 0) {
      await send(to, dailyUpdate(to.lang, items, appUrl()));
    }
  },
  // Sent to the address the account had (it is gone by now).
  "account.deleted": async (_admin, payload) => {
    if (typeof payload.email === "string") {
      const lang = langOf(payload.lang);
      await send({ email: payload.email, lang }, accountDeleted(lang));
    }
  },
  // Deleting an account starts 30 days in which signing in keeps it.
  "account.deletion_scheduled": async (admin, payload) => {
    const to = await recipient(admin, payload.user_id);
    if (to && typeof payload.deletes_on === "string") {
      await send(
        to,
        accountDeletionScheduled(to.lang, payload.deletes_on, appUrl())
      );
    }
  },
  // A sign-in from a kind of device the account hasn't used.
  "account.new_device": async (admin, payload) => {
    const to = await recipient(admin, payload.user_id);
    if (to && typeof payload.at === "string") {
      await send(
        to,
        newDevice(to.lang, payload.at, deviceName(payload.user_agent), appUrl())
      );
    }
  },
  // The sign-in address moved (an AUIB address added, leaving AUIB, a
  // merge): to the old address and the new one.
  "account.sign_in_moved": async (admin, payload) => {
    const person = await recipient(admin, payload.user_id);
    const reasons = [
      "auib_address",
      "left_auib",
      "membership",
      "merge",
    ] as const;
    const reason = reasons.find((r) => r === payload.reason) ?? "auib_address";
    const to = typeof payload.to === "string" ? payload.to : "";
    const from = typeof payload.from === "string" ? payload.from : "";
    if (!(person && to)) {
      return;
    }
    const built = signInMoved(person.lang, reason, to, webUrl());
    await send({ email: to, lang: person.lang }, built);
    if (from && from !== to) {
      await send({ email: from, lang: person.lang }, built);
    }
  },
  // A code to an address the person says is theirs (a new AUIB address,
  // or another account's to merge): to that address only.
  "address.code": async (admin, payload) => {
    const purpose = payload.purpose === "merge" ? "merge" : "auib_address";
    const [{ data: pending }, { data: profile }] = await Promise.all([
      admin
        .schema("api")
        .from("address_codes")
        .select("email, code")
        .eq("user_id", String(payload.user_id))
        .eq("purpose", purpose)
        .maybeSingle(),
      admin
        .schema("api")
        .from("profiles_all")
        .select("locale")
        .eq("id", String(payload.user_id))
        .maybeSingle(),
    ]);
    if (!pending) {
      return;
    }
    const lang: Lang = profile?.locale === "ar" ? "ar" : "en";
    await send(
      { email: pending.email, lang },
      addressCode(lang, purpose, pending.code)
    );
  },
  // The President's notice (decisions.md, Channels and email): one Broadcast per language to
  // the Sunday Paper's readers, each in their own language.
  "announcement.broadcast": async (admin, payload) => {
    await cleanUpSegments(admin);
    await pullUnsubscribes(admin);
    const id = String(payload.id ?? "");
    const { data: notice } = await admin
      .schema("api")
      .from("announcements")
      .select("id, title_en, title_ar, body_en, body_ar, link_path, sent_at")
      .eq("id", id)
      .maybeSingle();
    if (!notice?.sent_at) {
      return;
    }
    // "From the Society" on Qirtas's front page shows it from now on.
    revalidate(["journal"]);
    // "Society news and events" (decisions.md, Channels and email).
    const { data: everyone, error } = await admin
      .schema("api")
      .rpc("mailing_recipients", { topic: "news" });
    if (error) {
      throw error;
    }
    const waiting: string[] = [];
    for (const lang of ["en", "ar"] as const) {
      const contacts: BroadcastContact[] = (everyone ?? [])
        .filter((person) => person.lang === lang)
        .map((person) => ({
          email: person.email,
          firstName: person.first_name,
          properties: {
            stop_url: person.user_id
              ? stopLinks(lang, person.user_id).page
              : unsubscribeLinks(lang, person.token ?? "").page,
          },
        }));
      const line = FOOTER_LINES.optional[lang];
      try {
        // biome-ignore lint/performance/noAwaitInLoops: one language at a time
        await runBroadcast(admin, {
          browser: site(lang, "/qirtas/from-the-society"),
          built: announcement(lang, notice, origin()),
          contacts,
          footer: [
            {
              href: contactField("stop_url"),
              link: line.link,
              text: line.text,
            },
          ],
          key: `announcement:${notice.id}:${lang}`,
          kind: "announcement",
          lang,
        });
      } catch (failure) {
        if (!(failure instanceof BroadcastPending)) {
          throw failure;
        }
        waiting.push(failure.message);
      }
    }
    if (waiting.length > 0) {
      throw new BroadcastPending(waiting.join(" "));
    }
  },
  "company.audition_update": async (admin, payload) => {
    const [to, { data: audition }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("auditions")
        .select(
          "starts_at, ends_at, location_en, location_ar, prepare_en, prepare_ar, production:productions(title_en, title_ar)"
        )
        .eq("id", String(payload.audition_id))
        .maybeSingle(),
    ]);
    const { status } = payload;
    if (
      to &&
      audition?.production &&
      (status === "signed_up" ||
        status === "called_back" ||
        status === "cast" ||
        status === "not_cast")
    ) {
      await send(
        to,
        auditionUpdate(
          to.lang,
          {
            ...audition,
            production_ar: audition.production.title_ar ?? "",
            production_en: audition.production.title_en,
          },
          status,
          appUrl()
        )
      );
    }
  },
  "events.changed": async (admin, payload) => {
    const [to, event] = await Promise.all([
      recipient(admin, payload.user_id),
      eventInfo(admin, payload.event_id),
    ]);
    if (to && event) {
      await send(
        to,
        eventChanged(
          to.lang,
          event,
          payload.change === "canceled" ? "canceled" : "moved",
          appUrl()
        )
      );
    }
  },
  "events.incident_reported": async (admin, payload) => {
    const [{ data: event }, people] = await Promise.all([
      admin
        .schema("api")
        .from("events")
        .select("slug, title_en, title_ar")
        .eq("id", String(payload.event_id))
        .maybeSingle(),
      roleHolders(admin, ["events_director", "president"]),
    ]);
    if (!event?.slug) {
      return;
    }
    await Promise.all(
      people.map((m) =>
        send(
          m,
          incidentReported(
            m.lang,
            {
              slug: event.slug ?? "",
              title:
                (m.lang === "ar" ? event.title_ar : event.title_en) ??
                event.title_en ??
                "",
            },
            appUrl()
          ),
          { category: "officer" }
        )
      )
    );
  },
  // The day before (decisions.md, Events): one reminder to everyone booked,
  // with "Can't come? Cancel", and to everyone who asked "Remind me". Both
  // were asked for (a booking, a reminder), so both always go.
  "events.reminder": async (admin, payload) => {
    const [to, event, { data: booking }] = await Promise.all([
      recipient(admin, payload.user_id),
      eventInfo(admin, payload.event_id),
      admin
        .schema("api")
        .from("rsvps")
        .select("status")
        .eq("event_id", String(payload.event_id))
        .eq("user_id", String(payload.user_id))
        .eq("status", "confirmed")
        .maybeSingle(),
    ]);
    if (!(to && event)) {
      return;
    }
    await send(to, eventReminder(to.lang, event, appUrl(), Boolean(booking)), {
      category: "service",
      reminder: true,
    });
  },
  "events.rsvp_confirmed": eventNotice(rsvpConfirmed),
  "events.shift_reminder": async (admin, payload) => {
    const [to, { data: shift }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("shifts")
        .select("role_en, role_ar, location_en, location_ar, starts_at")
        .eq("id", String(payload.shift_id))
        .maybeSingle(),
    ]);
    // Optional: without optional email, Telegram only (`send`).
    if (to && shift) {
      await send(
        to,
        shiftReminder(
          to.lang,
          { ...shift, role_ar: shift.role_ar ?? "", role_en: shift.role_en },
          appUrl()
        ),
        { category: "optional", reminder: true }
      );
    }
  },
  "events.student_life_week": (admin) => sendStudentLifeWeek(admin),
  // The day after, to everyone who checked in (private.thanks_for_coming):
  // one question on the event's page. A mailing the person can turn off.
  "events.thanks": async (admin, payload) => {
    const [to, event] = await Promise.all([
      recipient(admin, payload.user_id),
      eventInfo(admin, payload.event_id),
    ]);
    if (to && event?.slug) {
      await send(to, thanksForComing(to.lang, event, appUrl()), {
        category: "optional",
      });
    }
  },
  "events.waitlist_offered": async (admin, payload) => {
    const [to, event] = await Promise.all([
      recipient(admin, payload.user_id),
      eventInfo(admin, payload.event_id),
    ]);
    if (to && event && typeof payload.until === "string") {
      await send(to, waitlistOffered(to.lang, event, appUrl(), payload.until));
    }
  },
  "events.waitlist_promoted": eventNotice(waitlistPromoted),
  // A parent's single-use link, to the teacher who passes it on.
  "forms.link": async (admin, payload) => {
    const [{ data: link }, { data: type }] = await Promise.all([
      admin
        .schema("api")
        .from("form_links")
        .select("sent_to, used_at, expires_at")
        .eq("id", String(payload.link_id))
        .maybeSingle(),
      admin
        .schema("api")
        .from("form_types")
        .select("key, title_en")
        .eq("key", String(payload.form_key))
        .maybeSingle(),
    ]);
    if (!(link && type) || link.used_at || typeof payload.token !== "string") {
      return;
    }
    const path = isFormKey(type.key) ? formPaths[type.key] : "/";
    const url = `${appUrl()}${path}?link=${encodeURIComponent(payload.token)}`;
    await send(
      { email: link.sent_to, lang: "en" },
      formLink("en", { title: type.title_en, url })
    );
    // The token is kept only as a hash: drop it from the outbox row.
    const row = current.getStore()?.row;
    if (row) {
      await admin
        .schema("api")
        .from("outbox")
        .update({
          payload: {
            form_key: String(payload.form_key),
            link_id: String(payload.link_id),
          },
        })
        .eq("id", row);
    }
  },
  // A submission (an event pitch, a concern, a motion): received, at once.
  "forms.received": async (admin, payload) => {
    const { data: request } = await admin
      .schema("api")
      .from("form_submissions")
      .select("id, form_key, reference, submitted_by")
      .eq("id", String(payload.submission_id))
      .maybeSingle();
    const to = request?.submitted_by
      ? await recipient(admin, request.submitted_by)
      : null;
    if (to && request) {
      await send(
        to,
        formReceived(
          to.lang,
          request.form_key,
          request.reference,
          request.id,
          appUrl()
        )
      );
    }
  },
  // The signer's copy (decisions §11): to the account that signed, or to
  // the address a signer without an account gave.
  "forms.signed_copy": async (admin, payload) => {
    const { data: row } = await admin
      .schema("api")
      .from("form_submissions")
      .select(
        "id, form_key, data, signer_name, signed_at, signer_contact, submitted_by, document_sha256, reference, verification_code, form_types(title_en, title_ar)"
      )
      .eq("id", String(payload.submission_id))
      .maybeSingle();
    if (!(row?.signer_name && row.signed_at && row.document_sha256)) {
      return;
    }
    // A copy for someone named on the link (the teacher, for Qalam), or the
    // signer's own: their account, or the address they signed from.
    const copy = typeof payload.to === "string" && AN_EMAIL.test(payload.to);
    const member = copy ? null : await recipient(admin, row.submitted_by);
    let to: Recipient | null = member;
    if (copy) {
      to = { email: String(payload.to), lang: "en" };
    } else if (!to) {
      const { data: link } = await admin
        .schema("api")
        .rpc("consent_link", { submission_id: row.id })
        .maybeSingle();
      const contact = (link?.sent_to ?? row.signer_contact ?? "").trim();
      to = AN_EMAIL.test(contact) ? { email: contact, lang: "en" } : null;
    }
    if (!to) {
      return;
    }
    const type = row.form_types;
    await send(
      to,
      formSignedCopy(to.lang, {
        answers: copy ? [] : formAnswers(to.lang, row.form_key, row.data),
        fingerprint: row.document_sha256,
        forSomeoneElse: copy,
        reference: row.reference,
        signedAt: row.signed_at,
        signer: row.signer_name,
        title: (to.lang === "ar" ? type?.title_ar : type?.title_en) ?? "",
        url: member
          ? `${appUrl()}${localizedPath(to.lang, `/account/requests/${row.id}`)}`
          : null,
        verifyUrl: row.verification_code
          ? `${appUrl()}${localizedPath(to.lang, `/verify/${row.verification_code}`)}`
          : null,
      })
    );
  },
  "forms.updated": async (admin, payload) => {
    const [to, { data: request }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("form_submissions")
        .select("id, form_key, status")
        .eq("id", String(payload.submission_id))
        .maybeSingle(),
    ]);
    const status = payload.status === "closed" ? "closed" : "acknowledged";
    if (to && request) {
      await send(
        to,
        requestUpdated(to.lang, request.form_key, status, request.id, appUrl())
      );
    }
  },
  "get_involved.received": async (admin, payload) => {
    await applicationStep(admin, payload, "received");
  },
  // Queued before the staff digest replaced it: the digest covers it.
  "get_involved.replies_digest": async (admin) => {
    await sendStaffDigest(admin);
  },
  "get_involved.reply_update": async (admin, payload) => {
    await applicationStep(admin, payload);
  },
  "governance.candidacy_decided": async (admin, payload) => {
    const [to, { data }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("candidates")
        .select("position:positions(title_en, title_ar)")
        .eq("id", String(payload.candidate_id))
        .maybeSingle(),
    ]);
    if (to && data?.position) {
      await send(
        to,
        candidacyDecided(
          to.lang,
          {
            title_ar: data.position.title_ar ?? "",
            title_en: data.position.title_en,
          },
          payload.approved === true,
          appUrl()
        )
      );
    }
  },
  "governance.candidacy_received": async (admin, payload) => {
    const [to, { data }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("candidates")
        .select("position:positions(title_en, title_ar)")
        .eq("id", String(payload.candidate_id))
        .maybeSingle(),
    ]);
    if (to && data?.position) {
      await send(
        to,
        candidacyReceived(
          to.lang,
          {
            title_ar: data.position.title_ar ?? "",
            title_en: data.position.title_en,
          },
          appUrl()
        )
      );
    }
  },
  // Urgent staff alerts, at once (fourth prompt, 7p): a concern to the
  // complaints panel's chair, the Vice President (decisions.md,
  // Governance); an incident report to the Director of Events and the
  // President.
  "governance.concern_raised": async (admin, payload) => {
    // About the Vice President or the President: whoever receives those.
    const about: Record<string, string> = {
      president: "concerns.about_president",
      vice_president: "concerns.about_vp",
    };
    const permission = about[String(payload.routing)];
    const chairs = permission
      ? await holders(admin, permission)
      : await roleHolders(admin, ["vice_president"]);
    await Promise.all(
      chairs.map((m) =>
        send(m, concernRaised(m.lang, appUrl()), { category: "officer" })
      )
    );
  },
  // A chapter petition (decisions.md, Chapters): the person named to a
  // seat, then everyone on it once it is with the Board.
  "governance.petition_named": async (admin, payload) => {
    const [to, { data: petition }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("chapter_petitions")
        .select("slug, chapter_en, chapter_ar, status")
        .eq("id", String(payload.petition_id))
        .maybeSingle(),
    ]);
    const seat = String(payload.seat);
    if (
      to &&
      petition &&
      ["draft", "open"].includes(petition.status) &&
      isPetitionSeat(seat)
    ) {
      await send(to, petitionNamed(to.lang, petition, seat, appUrl()));
    }
  },
  "governance.petition_sent": async (admin, payload) => {
    const [to, { data: petition }, { count }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("chapter_petitions")
        .select("slug, chapter_en, chapter_ar")
        .eq("id", String(payload.petition_id))
        .maybeSingle(),
      admin
        .schema("api")
        .from("chapter_petition_supports")
        .select("user_id", { count: "exact", head: true })
        .eq("petition_id", String(payload.petition_id)),
    ]);
    if (to && petition) {
      await send(to, petitionSent(to.lang, petition, count ?? 0, appUrl()));
    }
  },
  "governance.election": async (admin, payload) => {
    const [to, { data: election }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("elections")
        .select(
          "title_en, title_ar, nominations_open_at, nominations_close_at, voting_opens_at, voting_closes_at"
        )
        .eq("id", String(payload.election_id))
        .maybeSingle(),
    ]);
    const { stage } = payload;
    if (
      to &&
      election &&
      (stage === "notice" || stage === "voting" || stage === "published")
    ) {
      await send(
        to,
        electionStage(
          to.lang,
          { ...election, title_ar: election.title_ar ?? "" },
          stage,
          appUrl()
        )
      );
    }
  },
  // Thirty days after a list's send (decisions.md, Channels and email): its contacts
  // leave Resend, then its addresses are deleted here.
  "invitation.forget": async (admin, payload) => {
    const source = String(payload.source ?? "");
    const { data: rows, error } = await admin
      .schema("api")
      .from("membership_invitations")
      .select("email")
      .eq("source", source);
    if (error) {
      throw error;
    }
    await forgetContacts((rows ?? []).map((r) => r.email));
    await cleanUpSegments(admin);
    const { error: gone } = await admin
      .schema("api")
      .rpc("forget_invitation_list", { list_source: source });
    if (gone) {
      throw gone;
    }
  },
  "membership.associate_request_received": async (admin, payload) => {
    const { data } = await admin
      .schema("api")
      .from("associate_requests")
      .select("email")
      .eq("id", String(payload.request_id))
      .maybeSingle();
    if (data?.email) {
      await send(
        { email: data.email, lang: "en" },
        associateRequestReceived("en")
      );
    }
  },
  "membership.certificate_issued": async (admin, payload) => {
    const [to, { data: certificate }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("certificates")
        .select("id, kind, prize_category, citation_en, citation_ar, status")
        .eq("id", String(payload.certificate_id))
        .maybeSingle(),
    ]);
    if (
      to &&
      certificate?.status === "issued" &&
      certificate.kind === "prize"
    ) {
      const what =
        (to.lang === "ar"
          ? certificate.citation_ar
          : certificate.citation_en) ??
        certificate.citation_en ??
        "";
      await send(
        to,
        certificateIssued(to.lang, what, certificate.id, appUrl())
      );
    }
  },
  // The one-time invitation to join (decisions.md), as one Broadcast
  // for each kind of invitation: each address's greeting, Tour line and
  // stop link are its contact properties. The President's go marked the
  // addresses sent (membership.send_invitations).
  // Each list is its own job (membership.invitation_lists): only the list
  // the President sent goes, never one sent before.
  "membership.invitations": async (admin, payload) => {
    await cleanUpSegments(admin);
    await pullUnsubscribes(admin);
    const list = typeof payload.source === "string" ? payload.source : null;
    let query = admin
      .schema("api")
      .from("membership_invitations")
      .select("email, first_name, kind, station, words, quote_words, pages")
      .not("sent_at", "is", null)
      .is("joined_at", null);
    if (list) {
      query = query.eq("source", list);
    }
    const { data: rows, error } = await query;
    if (error) {
      throw error;
    }
    const lang: Lang = "en";
    const join = `${webUrl()}${prefix(lang)}/join`;
    const sentAt = String(payload.sent_at ?? "");
    // The President's letter, signed (an image: mail apps can't load the
    // signature face), from their address.
    const signer = await invitationSigner(admin, sentAt.slice(0, 10));
    const waiting: string[] = [];
    for (const kind of ["tour", "plain"] as const) {
      const contacts: BroadcastContact[] = (rows ?? [])
        .filter((row) => (row.kind === "plain" ? "plain" : "tour") === kind)
        .map((row) => {
          const token = inviteStopToken(row.email);
          return {
            email: row.email,
            firstName: row.first_name,
            properties: {
              ...invitationContact(lang, {
                first_name: row.first_name,
                kind,
                pages: row.pages,
                station: row.station,
                words: row.quote_words ? row.words : null,
              }),
              stop_url: `${webUrl()}${prefix(lang)}/emails/stop?invite=${token}`,
            },
          };
        });
      try {
        // biome-ignore lint/performance/noAwaitInLoops: one at a time
        await runBroadcast(admin, {
          built: invitationBroadcast(lang, kind, join, signer),
          contacts,
          // Made as a draft: whoever sends it opens it in Resend and sends.
          draft: true,
          footer: [
            {
              href: contactField("stop_url"),
              link: "Stop",
              text: INVITATION_FOOTER,
            },
          ],
          key: `invitation:${list ?? "all"}:${sentAt.slice(0, 19)}:${kind}`,
          kind: "invitation",
          lang,
        });
      } catch (failure) {
        if (!(failure instanceof BroadcastPending)) {
          throw failure;
        }
        waiting.push(failure.message);
      }
    }
    if (waiting.length > 0) {
      throw new BroadcastPending(waiting.join(" "));
    }
  },
  "membership.parent_account": async (admin, payload) => {
    const to = await recipient(admin, payload.user_id);
    if (to) {
      await send(
        to,
        parentAccount(
          to.lang,
          payload.existing === true,
          appUrl(),
          payload.qalam === true
        )
      );
    }
  },
  "membership.removed": async (admin, payload) => {
    const to = await recipient(admin, payload.user_id);
    if (to) {
      await send(to, membershipRemoved(to.lang, appUrl()));
    }
  },
  "membership.service_letter": async (admin, payload) => {
    const [to, { data: letter }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("service_letters")
        .select("id, role_en, role_ar, revoked_at")
        .eq("id", String(payload.letter_id))
        .maybeSingle(),
    ]);
    if (to && letter && !letter.revoked_at) {
      const role =
        (to.lang === "ar" ? letter.role_ar : letter.role_en) ?? letter.role_en;
      await send(to, serviceLetterWritten(to.lang, role, letter.id, appUrl()));
    }
  },
  // The Council decided an account from outside AUIB
  // (membership.decide_verification).
  "membership.verification_decided": async (admin, payload) => {
    const to = await recipient(admin, payload.user_id);
    if (to) {
      await send(
        to,
        verificationDecided(to.lang, payload.approved === true, appUrl())
      );
    }
  },
  // From the wallet_passes triggers: a card was reset, a membership ended
  // or an account was deleted. Each pass is marked expired in Google
  // Wallet (a pass never saved is simply recorded as expired).
  "membership.wallet_expire": async (admin, payload) => {
    const codes = Array.isArray(payload.codes)
      ? payload.codes.filter((c): c is string => typeof c === "string")
      : [];
    if (codes.length === 0 || !walletConfigured()) {
      return;
    }
    await Promise.all(codes.map((code) => expireWalletPass(code)));
    await admin
      .schema("api")
      .from("wallet_passes")
      .update({ state: "expired" })
      .in("code", codes);
  },
  "membership.welcome": async (admin, payload) => {
    const to = await recipient(admin, payload.user_id);
    if (to) {
      await send(to, welcome(to.lang, appUrl()));
    }
  },
  // The Director's answer, to the person (the account that stayed).
  "merge.decided": async (admin, payload) => {
    const person = await recipient(admin, payload.user_id);
    if (!person) {
      return;
    }
    await send(
      person,
      mergeDecided(person.lang, payload.approved === true, webUrl())
    );
  },
  // Someone proved two accounts are theirs: to the Director of Membership.
  "merge.requested": async (admin) => {
    const directors = await holders(admin, "members.manage");
    await Promise.all(
      directors.map((d) =>
        send(d, mergeRequested(d.lang, webUrl()), { category: "officer" })
      )
    );
  },
  "newsletter.confirm": async (admin, payload) => {
    const row = await subscriber(admin, payload.subscriber_id);
    if (!(row?.confirm_token && row.status === "pending")) {
      return;
    }
    const lang: Lang = row.lang === "ar" ? "ar" : "en";
    await send(
      { email: row.email, lang },
      newsletterConfirm(
        lang,
        `${webUrl()}${prefix(lang)}/sunday-paper/confirm?token=${row.confirm_token}`
      )
    );
  },
  "partners.application_decided": async (admin, payload) => {
    const [to, { data: partner }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("partners")
        .select("name_en, name_ar")
        .eq("id", String(payload.partner_id))
        .maybeSingle(),
    ]);
    if (to && partner) {
      const name =
        to.lang === "ar"
          ? (partner.name_ar ?? partner.name_en)
          : partner.name_en;
      await send(
        to,
        applicationDecided(to.lang, name, payload.approved === true, appUrl())
      );
    }
  },
  // The applicant hears it arrived; Partnerships and the President, that
  // it waits.
  "partners.application_received": async (admin, payload) => {
    const { data: agreement } = await admin
      .schema("api")
      .from("partner_agreements")
      .select("partner:partners(name_en, name_ar)")
      .eq("id", String(payload.agreement_id))
      .maybeSingle();
    if (!agreement?.partner) {
      return;
    }
    const { partner } = agreement;
    const nameIn = (lang: Lang) =>
      lang === "ar" ? (partner.name_ar ?? partner.name_en) : partner.name_en;
    // The officers hear of it in the next morning's staff digest.
    const to = await recipient(admin, payload.user_id);
    if (to) {
      await send(to, applicationReceived(to.lang, nameIn(to.lang), appUrl()));
    }
  },
  // An email invitation, from a partner or from the Society (Membership),
  // in the inviter's language: the link is the invitation (/invite/<code>).
  "partners.invitation": async (admin, payload) => {
    const { data: invitation } = await admin
      .schema("api")
      .from("partner_invitations")
      .select(
        "email, code, kind, created_by, accepted_at, revoked_at, partner_id, lang"
      )
      .eq("id", String(payload.invitation_id))
      .maybeSingle();
    if (!invitation?.email || invitation.accepted_at || invitation.revoked_at) {
      return;
    }
    const [{ data: partner }, { data: inviter }] = await Promise.all([
      invitation.partner_id
        ? admin
            .schema("api")
            .from("partners")
            .select("name_en, name_ar")
            .eq("id", invitation.partner_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      admin
        .schema("api")
        .from("profiles_all")
        .select("locale")
        .eq("id", invitation.created_by ?? "")
        .maybeSingle(),
    ]);
    if (invitation.partner_id && !partner) {
      return;
    }
    // The invitee's language, as the inviter chose it; else the inviter's.
    const chosen = invitation.lang ?? inviter?.locale;
    const lang: Lang = chosen === "ar" ? "ar" : "en";
    let name: string | null = null;
    if (partner) {
      name =
        lang === "ar" ? (partner.name_ar ?? partner.name_en) : partner.name_en;
    }
    const kind = invitationKind(invitation.kind, Boolean(name));
    await send(
      { email: invitation.email, lang },
      partnerInvitation(
        lang,
        name ?? "",
        kind,
        `${webUrl()}${prefix(lang)}/invite/${invitation.code}`
      )
    );
  },
  // The Lead's answer, to the person who asked (decisions.md, Partners).
  "partners.join_decided": async (admin, payload) => {
    const [to, { data: partner }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("partners")
        .select("name_en, name_ar")
        .eq("id", String(payload.partner_id))
        .maybeSingle(),
    ]);
    if (to && partner) {
      const name =
        to.lang === "ar"
          ? (partner.name_ar ?? partner.name_en)
          : partner.name_en;
      await send(
        to,
        joinDecided(to.lang, name, payload.approved === true, webUrl())
      );
    }
  },
  "partners.join_requested": async (admin, payload) => {
    const now = new Date().toISOString();
    const [{ data: partner }, { data: leads }, person, { data: profile }] =
      await Promise.all([
        admin
          .schema("api")
          .from("partners")
          .select("name_en, name_ar")
          .eq("id", String(payload.partner_id))
          .maybeSingle(),
        admin
          .schema("api")
          .from("role_assignments")
          .select("user_id")
          .eq("role", "partner_lead")
          .eq("scope_type", "partner")
          .eq("scope_id", String(payload.partner_id))
          .lte("starts_at", now)
          .or(`ends_at.is.null,ends_at.gt.${now}`),
        recipient(admin, payload.user_id),
        admin
          .schema("api")
          .from("profiles_all")
          .select("full_name_en, full_name_ar")
          .eq("id", String(payload.user_id))
          .maybeSingle(),
      ]);
    if (!(partner && person)) {
      return;
    }
    const to = await Promise.all(
      [...new Set((leads ?? []).map((l) => l.user_id))].map((id) =>
        recipient(admin, id)
      )
    );
    await Promise.all(
      to
        .filter((r): r is Recipient => r !== null)
        .map((lead) => {
          const name =
            lead.lang === "ar"
              ? (partner.name_ar ?? partner.name_en)
              : partner.name_en;
          const asking =
            (lead.lang === "ar"
              ? (profile?.full_name_ar ?? profile?.full_name_en)
              : profile?.full_name_en) ?? null;
          return send(
            lead,
            joinRequested(
              lead.lang,
              name,
              { email: person.email, name: asking },
              webUrl()
            )
          );
        })
    );
  },
  // Someone at the partner's domain asks to join its team: to the Lead.
  // The Society changed the logo on a partner's own listing: to its Lead,
  // or before there is one, to whoever applied (decisions.md, Partners).
  "partners.logo_changed": async (admin, payload) => {
    const now = new Date().toISOString();
    const id = String(payload.partner_id);
    const [{ data: partner }, { data: leads }, { data: applicants }] =
      await Promise.all([
        admin
          .schema("api")
          .from("partners")
          .select("name_en, name_ar")
          .eq("id", id)
          .maybeSingle(),
        admin
          .schema("api")
          .from("role_assignments")
          .select("user_id")
          .eq("role", "partner_lead")
          .eq("scope_type", "partner")
          .eq("scope_id", id)
          .lte("starts_at", now)
          .or(`ends_at.is.null,ends_at.gt.${now}`),
        admin
          .schema("api")
          .from("partner_agreements")
          .select("applied_by")
          .eq("partner_id", id)
          .not("applied_by", "is", null),
      ]);
    if (!partner) {
      return;
    }
    const ids = (leads ?? []).length
      ? (leads ?? []).map((l) => l.user_id)
      : (applicants ?? []).map((a) => String(a.applied_by));
    const to = await Promise.all(
      [...new Set(ids)].map((user) => recipient(admin, user))
    );
    await Promise.all(
      to
        .filter((r): r is Recipient => r !== null)
        .map((lead) =>
          send(
            lead,
            partnerLogoChanged(
              lead.lang,
              lead.lang === "ar"
                ? (partner.name_ar ?? partner.name_en)
                : partner.name_en,
              webUrl()
            )
          )
        )
    );
  },
  // Only to the new address, never the sign-in one: the link proves the
  // member reads it.
  "personal_email.confirm": async (admin, payload) => {
    const [{ data: pending }, { data: profile }] = await Promise.all([
      admin
        .schema("api")
        .from("personal_email_requests")
        .select("email, token")
        .eq("user_id", String(payload.user_id))
        .maybeSingle(),
      admin
        .schema("api")
        .from("profiles_all")
        .select("locale")
        .eq("id", String(payload.user_id))
        .maybeSingle(),
    ]);
    if (!pending) {
      return;
    }
    const lang: Lang = profile?.locale === "ar" ? "ar" : "en";
    await send(
      { email: pending.email, lang },
      personalEmailConfirm(
        lang,
        `${webUrl()}${prefix(lang)}/personal-email/confirm?token=${pending.token}`
      )
    );
  },
  // From private.cron_health(): the day's failed pg_cron runs, to the
  // administrators.
  "platform.cron_failed": async (admin, payload) => {
    const jobs = Array.isArray(payload.jobs)
      ? payload.jobs.filter(isFailedJob)
      : [];
    if (jobs.length === 0) {
      return;
    }
    const day =
      typeof payload.day === "string"
        ? payload.day
        : new Date().toISOString().slice(0, 10);
    const admins = await holders(admin, "settings.manage");
    await Promise.all(
      admins.map((a) =>
        send(a, cronFailed(a.lang, jobs, day), { category: "officer" })
      )
    );
    // And the Council's topic in the Diwan group, at once (staff alerts).
    const n = String(jobs.length);
    await staffAlert({
      key: `cron:${day}`,
      link: `${appUrl()}/diwan`,
      team: "council",
      text_ar: `تعثّرت ${n} من المهام المجدولة يوم ${day}. التفاصيل في بريد المسؤولين عن الإعدادات.`,
      text_en: `${n} scheduled jobs failed on ${day}. The details went by email to the settings managers.`,
      urgent: true,
    }).catch(() => undefined);
  },
  "qirtas.agreement_reminder": async (admin, payload) => {
    const [to, work] = await Promise.all([
      recipient(admin, payload.user_id),
      submissionTitle(admin, payload.submission_id),
    ]);
    if (to && work) {
      await send(to, agreementReminder(to.lang, work, appUrl()), {
        reminder: true,
      });
    }
  },
  "qirtas.call_opened": async (admin, payload) => {
    const [to, { data: call }] = await Promise.all([
      recipient(admin, payload.user_id),
      admin
        .schema("api")
        .from("calls")
        .select("title_en, title_ar, closes_at")
        .eq("id", String(payload.call_id))
        .maybeSingle(),
    ]);
    if (to && call) {
      await send(to, callOpened(to.lang, call, appUrl()));
    }
  },
  "qirtas.decision": async (admin, payload) => {
    const [to, work] = await Promise.all([
      recipient(admin, payload.user_id),
      submissionTitle(admin, payload.submission_id),
    ]);
    if (to && work && payload.decision === "revise") {
      // The editor's note is the one the writer reads on the work's page.
      const { data } = await admin
        .schema("api")
        .from("submissions")
        .select("intake_note")
        .eq("id", String(payload.submission_id))
        .maybeSingle();
      await send(
        to,
        revisionRequested(to.lang, work, data?.intake_note ?? "", appUrl())
      );
      return;
    }
    const outcome = payload.decision as Decision;
    if (
      to &&
      work &&
      ["accept", "accept_with_edits", "decline"].includes(outcome)
    ) {
      await send(to, decision(to.lang, work, outcome, appUrl()));
    }
  },
  "qirtas.final_check": async (admin, payload) => {
    const [to, piece] = await Promise.all([
      recipient(admin, payload.user_id),
      pieceInfo(admin, payload.piece_id),
    ]);
    if (to && piece) {
      await send(
        to,
        finalCheck(to.lang, pieceTitle(piece, to.lang), piece.id, appUrl())
      );
    }
  },
  "qirtas.in_reading": async (admin, payload) => {
    const [to, work] = await Promise.all([
      recipient(admin, payload.user_id),
      submissionRecord(admin, payload.submission_id),
    ]);
    if (to && work) {
      await send(
        to,
        submissionInReading(to.lang, work.title, appUrl(), work.reference)
      );
    }
  },
  "qirtas.piece_note": async (admin, payload) => {
    const [to, piece] = await Promise.all([
      recipient(admin, payload.user_id),
      pieceInfo(admin, payload.piece_id),
    ]);
    if (to && piece) {
      await send(
        to,
        pieceNote(to.lang, pieceTitle(piece, to.lang), piece.id, appUrl())
      );
    }
  },
  "qirtas.piece_published": async (admin, payload) => {
    const piece = await pieceInfo(admin, payload.piece_id);
    // Staff pieces have no account behind the byline to thank.
    const to = await recipient(admin, piece?.contributor?.user_id);
    if (to && piece) {
      await send(
        to,
        piecePublished(
          to.lang,
          pieceTitle(piece, to.lang),
          `${webUrl()}${prefix(to.lang)}${journal.piecePath(piece)}`
        )
      );
    }
  },
  "qirtas.returned_for_formatting": async (admin, payload) => {
    const [to, work] = await Promise.all([
      recipient(admin, payload.user_id),
      submissionTitle(admin, payload.submission_id),
    ]);
    if (to && work) {
      await send(
        to,
        returnedForFormatting(
          to.lang,
          work,
          typeof payload.note === "string" ? payload.note : "",
          appUrl()
        )
      );
    }
  },
  "qirtas.revision_resent": async (admin, payload) => {
    const [to, work] = await Promise.all([
      recipient(admin, payload.user_id),
      submissionTitle(admin, payload.submission_id),
    ]);
    if (to && work) {
      await send(to, revisionResent(to.lang, work, appUrl()));
    }
  },
  "qirtas.submission_received": async (admin, payload) => {
    const [to, work, desk] = await Promise.all([
      recipient(admin, payload.user_id),
      submissionRecord(admin, payload.submission_id),
      submissionDesk(admin, payload.submission_id),
    ]);
    if (to && work) {
      await send(
        to,
        submissionReceived(
          to.lang,
          work.title,
          appUrl(),
          desk,
          work.reference,
          work.call?.issue ?? null
        ),
        { sticker: "sent" }
      );
    }
  },
  "removal.done": async (admin, payload) => {
    const request = await removalInfo(admin, payload.request_id);
    if (
      request &&
      (request.status === "removed" ||
        request.status === "declined" ||
        request.status === "closed")
    ) {
      const lang = langOf(request.requester_lang);
      await send(
        { email: request.requester_email, lang },
        removalDone(lang, request.status, request.action_taken)
      );
    }
  },
  "removal.overdue": async (admin, payload) => {
    const [request, managers] = await Promise.all([
      removalInfo(admin, payload.request_id),
      programManagers(admin, payload.program_id),
    ]);
    if (request) {
      await Promise.all(
        managers.map((m) =>
          send(m, removalRequested(m.lang, request, appUrl(), true), {
            category: "officer",
          })
        )
      );
    }
  },
  "removal.requested": async (admin, payload) => {
    const [request, managers] = await Promise.all([
      removalInfo(admin, payload.request_id),
      programManagers(admin, payload.program_id),
    ]);
    if (!request) {
      return;
    }
    await Promise.all([
      ...managers.map((m) =>
        send(m, removalRequested(m.lang, request, appUrl()), {
          category: "officer",
        })
      ),
      // The requester has no account: their language is the request's.
      send(
        {
          email: request.requester_email,
          lang: langOf(request.requester_lang),
        },
        removalReceived(langOf(request.requester_lang), request.due_at)
      ),
    ]);
  },
  revalidate: async (_admin, payload) => {
    await revalidate(payload.tags);
  },
  // The Sunday Paper (decisions.md): one Broadcast in each language to
  // members who take optional email and the public list, with each
  // person's own stop link as a contact property.
  // Files the database let go of (a declined Associate request's Tour
  // pages, decisions §12): removed from their private bucket.
  "staff.digest": async (admin) => {
    await sendStaffDigest(admin);
  },
  "storage.remove": async (admin, payload) => {
    const paths = Array.isArray(payload.paths)
      ? payload.paths.filter((p): p is string => typeof p === "string")
      : [];
    if (payload.bucket !== buckets.tourPages.id || paths.length === 0) {
      return;
    }
    const { error } = await admin.storage
      .from(buckets.tourPages.id)
      .remove(paths);
    if (error) {
      throw error;
    }
  },
  "sunday_paper.broadcast": async (admin, payload) => {
    await cleanUpSegments(admin);
    await pullUnsubscribes(admin);
    // "The Sunday Paper" topic (decisions.md, Channels and email).
    const { data: everyone, error } = await admin
      .schema("api")
      .rpc("mailing_recipients", { topic: "paper" });
    if (error) {
      throw error;
    }
    const month = String(payload.month ?? "");
    const waiting: string[] = [];
    for (const lang of ["en", "ar"] as const) {
      // biome-ignore lint/performance/noAwaitInLoops: one language at a time
      const paper = await paperContents(
        admin,
        lang,
        payload.since,
        String(payload.month ?? "")
      );
      if (!paper) {
        // Nothing to carry in this language this month.
        continue;
      }
      const contacts: BroadcastContact[] = (everyone ?? [])
        .filter((person) => person.lang === lang)
        .map((person) => ({
          email: person.email,
          firstName: person.first_name,
          properties: {
            stop_url: person.user_id
              ? stopLinks(lang, person.user_id).page
              : unsubscribeLinks(lang, person.token ?? "").page,
          },
        }));
      const line = FOOTER_LINES.optional[lang];
      try {
        await runBroadcast(admin, {
          browser: site(lang, `/sunday-paper/${month}`),
          built: sundayPaper(lang, paper),
          contacts,
          footer: [
            {
              href: contactField("stop_url"),
              link: line.link,
              text: line.text,
            },
          ],
          key: `sunday-paper:${month}:${lang}`,
          kind: "sunday_paper",
          lang,
        });
      } catch (failure) {
        if (!(failure instanceof BroadcastPending)) {
          throw failure;
        }
        waiting.push(failure.message);
      }
    }
    if (waiting.length > 0) {
      throw new BroadcastPending(waiting.join(" "));
    }
    // Out by email: Hudhud brings it to members' chats (one notices model).
    await admin
      .schema("api")
      .from("sunday_paper_drafts")
      .update({ sent_at: new Date().toISOString() })
      .eq("month", month)
      .is("sent_at", null);
  },
  // The test (decisions.md, Channels and email): the issue in both languages, to the
  // Editor-in-Chief, before the Managing Editor sends it.
  "sunday_paper.test": async (admin, payload) => {
    const month = String(payload.month ?? "");
    const editors = await holders(admin, "journal.frontpage");
    for (const lang of ["en", "ar"] as const) {
      // biome-ignore lint/performance/noAwaitInLoops: one language at a time
      const paper = await paperContents(admin, lang, payload.since, month);
      if (!paper) {
        continue;
      }
      const built = sundayPaper(lang, paper);
      await Promise.all(
        editors.map((to) =>
          sendEmail({
            react: Notice({
              blocks: built.blocks,
              footer: [{ text: PAPER_TEST_LINE[lang] }],
              preview: built.preview,
            }),
            replyTo: project.mailboxes.qirtas,
            subject: `${lang === "ar" ? "تجربة" : "Test"}: ${built.subject}`,
            tags: [{ name: "kind", value: "sunday_paper_test" }],
            text: noticeText({
              blocks: built.blocks,
              footer: [{ text: PAPER_TEST_LINE[lang] }],
            }),
            to: to.email,
          })
        )
      );
    }
  },
  // A role or class changed (decisions §11): a saved pass shows it.
  "wallet.refresh": async (admin, payload) => {
    if (!walletConfigured() || typeof payload.user_id !== "string") {
      return;
    }
    const { data: row } = await admin
      .schema("api")
      .rpc("wallet_card", { uid: payload.user_id })
      .maybeSingle();
    if (row) {
      await refreshWalletPass(walletCardFrom(row));
    }
  },
  // The renumbering (decisions §10): a saved pass shows the new number.
  "wallet.renumber": async (_admin, payload) => {
    if (
      walletConfigured() &&
      typeof payload.code === "string" &&
      typeof payload.number === "number"
    ) {
      await renumberWalletPass(payload.code, payload.number);
    }
  },
};

/**
 * A row that waits for its day: decision letters go out on the call's
 * announced decisions day (payload.send_after), all at once.
 */
export const isDeferred = (payload: unknown, now = Date.now()) => {
  const after =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>).send_after
      : null;
  return typeof after === "string" && Date.parse(after) > now;
};

/**
 * Mail that can wait while the Society is on Resend's free plan (audit A1):
 * the welcome is part of the confirmation email now, and reminders and
 * digests have Hudhud or the account's own pages.
 */
const NON_ESSENTIAL = new Set([
  "membership.welcome",
  "qirtas.call_opened",
  "qirtas.piece_note",
  "events.reminder",
  "events.shift_reminder",
  "events.thanks",
  "get_involved.replies_digest",
]);

const essentialOnly = async (admin: AdminClient) => {
  const { data } = await admin
    .schema("api")
    .from("settings")
    .select("value")
    .eq("key", "email.essential_only")
    .maybeSingle();
  // On unless the setting says otherwise.
  return data?.value !== false;
};

/** Claims and processes one row; true when it is done (or not ours to do). */
export const processRow = async (admin: AdminClient, id: number) => {
  const { data: row } = await admin
    .schema("api")
    .from("outbox")
    .select("id, kind, payload, attempts, last_error")
    .eq("id", id)
    .is("processed_at", null)
    .lt("attempts", MAX_ATTEMPTS)
    .maybeSingle();
  if (!row) {
    return true;
  }
  if (isDeferred(row.payload)) {
    // Not yet: left unclaimed for the drain on its day.
    return true;
  }
  const previousAttempts = row.attempts;
  const claimed = await admin
    .schema("api")
    .from("outbox")
    .update({ attempts: row.attempts + 1 })
    .eq("id", id)
    .eq("attempts", row.attempts)
    .select("id")
    .maybeSingle();
  if (!claimed.data) {
    // Someone else took it.
    return true;
  }
  // On Resend's free plan (100 emails a day) only the essential mail goes
  // (audit A1); the rest is set aside, marked so, until the plan is raised
  // and core.settings `email.essential_only` is turned off.
  const skipped =
    NON_ESSENTIAL.has(row.kind) && (await essentialOnly(admin))
      ? "skipped: essential mail only (Resend free plan)"
      : null;
  const handler =
    !skipped && Object.hasOwn(handlers, row.kind)
      ? handlers[row.kind]
      : undefined;
  try {
    if (handler) {
      await current.run({ admin, kind: row.kind, row: id }, () =>
        handler(admin, (row as OutboxRow).payload)
      );
    }
    await admin
      .schema("api")
      .from("outbox")
      .update({
        last_error: skipped ?? (handler ? null : "no handler"),
        processed_at: new Date().toISOString(),
      })
      .eq("id", id);
    return true;
  } catch (error) {
    await recordFailure(admin, { ...row, attempts: previousAttempts }, error);
    if (error instanceof EmailQuotaError) {
      throw error;
    }
    return false;
  }
};

/** Keeps a failed row's error, and whether the try counts. */
const recordFailure = async (
  admin: AdminClient,
  row: { attempts: number; id: number; last_error: string | null },
  error: unknown
) => {
  const quota = error instanceof EmailQuotaError;
  // The key or its domain is wrong: the row waits for the fix
  // (retryAfterFix), its tries spent like any other failure.
  const config =
    error instanceof EmailConfigError && row.last_error !== RETRIED_ONCE;
  // A Broadcast whose contact import is still running carries on at the
  // next drain, without spending a try.
  const pending = error instanceof BroadcastPending;
  await admin
    .schema("api")
    .from("outbox")
    .update({
      // A spent sending limit is not the row's fault: give the try back.
      ...(quota || pending ? { attempts: row.attempts } : {}),
      ...(config ? { waits_for_fix: true } : {}),
      last_error: String(error instanceof Error ? error.message : error).slice(
        0,
        1000
      ),
    })
    .eq("id", row.id);
};

const RETRY_WITHIN_MS = 7 * 86_400_000;

/**
 * Whether a waiting row's link has expired: an address confirmation's
 * request is gone or older than its 7 days, a parent's link past its date, a
 * held place past its hold. Other emails carry no link that expires.
 */
const linkExpired = async (
  admin: AdminClient,
  row: { kind: string; payload: Record<string, unknown> },
  now: number
) => {
  if (row.kind === "personal_email.confirm") {
    const { data } = await admin
      .schema("api")
      .from("personal_email_requests")
      .select("requested_at")
      .eq("user_id", String(row.payload.user_id))
      .maybeSingle();
    // The link works for 7 days (private.confirm_personal_email).
    return (
      !data || new Date(data.requested_at).getTime() < now - RETRY_WITHIN_MS
    );
  }
  if (row.kind === "forms.link") {
    const { data } = await admin
      .schema("api")
      .from("form_links")
      .select("expires_at, used_at")
      .eq("id", String(row.payload.link_id))
      .maybeSingle();
    return (
      !data ||
      data.used_at !== null ||
      new Date(data.expires_at).getTime() < now
    );
  }
  if (row.kind === "events.waitlist_offered") {
    return (
      typeof row.payload.until !== "string" ||
      new Date(row.payload.until).getTime() < now
    );
  }
  return false;
};

/**
 * Once an email sends again, each row that failed for a configuration
 * reason is tried once more (decisions.md, The site: no silent failures),
 * unless it is older than 7 days or its link has expired: those are
 * closed with the reason.
 */
export const retryAfterFix = async (admin: AdminClient, now = Date.now()) => {
  const { data: waiting } = await admin
    .schema("api")
    .from("outbox")
    .select("id, kind, payload, created_at")
    .eq("waits_for_fix", true)
    .is("processed_at", null)
    .limit(200);
  const settled = await Promise.all(
    (waiting ?? []).map((row) =>
      settleAfterFix(
        admin,
        { ...row, payload: row.payload as Record<string, unknown> },
        now
      )
    )
  );
  return settled.filter(Boolean).length;
};

/** One waiting row: tried once more, or closed with the reason. */
const settleAfterFix = async (
  admin: AdminClient,
  row: {
    created_at: string;
    id: number;
    kind: string;
    payload: Record<string, unknown>;
  },
  now: number
) => {
  const old = new Date(row.created_at).getTime() < now - RETRY_WITHIN_MS;
  const expired = old || (await linkExpired(admin, row, now));
  await admin
    .schema("api")
    .from("outbox")
    .update(
      expired
        ? {
            last_error: old
              ? "expired: older than 7 days when the configuration was fixed"
              : "expired: its link expired before the configuration was fixed",
            processed_at: new Date(now).toISOString(),
            waits_for_fix: false,
          }
        : {
            attempts: MAX_ATTEMPTS - 1,
            last_error: RETRIED_ONCE,
            waits_for_fix: false,
          }
    )
    .eq("id", row.id);
  return !expired;
};

/** Pending rows older than two minutes (the trigger handles fresh ones). */
export const drain = async (admin: AdminClient, limit = 50) => {
  const started = Date.now();
  const { data: pending } = await admin
    .schema("api")
    .from("outbox")
    .select("id, payload")
    .is("processed_at", null)
    .lt("attempts", MAX_ATTEMPTS)
    .lt("created_at", new Date(Date.now() - 2 * 60 * 1000).toISOString())
    .order("created_at")
    .limit(limit * 10);
  // Letters held for their day stay behind without blocking the rest.
  const rows = (pending ?? [])
    .filter((row) => !isDeferred(row.payload))
    .slice(0, limit);
  let done = 0;
  for (const row of rows) {
    try {
      // One at a time: Resend's rate limit is per second.
      // biome-ignore lint/performance/noAwaitInLoops: sequential on purpose
      if (await processRow(admin, row.id)) {
        done += 1;
      }
    } catch (error) {
      if (error instanceof EmailQuotaError) {
        // The rest would fail the same way; they wait for the next drain.
        return { done, quotaReached: true, seen: rows.length };
      }
      throw error;
    }
  }
  if (lastSentAt >= started) {
    await retryAfterFix(admin);
  }
  return { done, quotaReached: false, seen: rows.length };
};
