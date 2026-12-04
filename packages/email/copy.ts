import { diwanPath, localizedPath } from "@repo/internationalization";
import { formatClock, formatLongDate } from "@repo/internationalization/format";
import type {
  NoticeBlock,
  NoticeList,
  NoticeProps,
  NoticeSignoff,
} from "./templates/notice";

/**
 * The words of every platform email, in both languages. Each email goes
 * out in the member's language only (ISAL-MED-02: one language per piece).
 * Arabic here is Modern Standard Arabic, written for the platform.
 */
export type Lang = "en" | "ar";

interface Copy {
  action?: { fallback?: boolean; href: string; label: string };
  heading: string;
  lists?: NoticeList[];
  paragraphs: string[];
  signoff?: NoticeSignoff;
}

export interface Built extends NoticeProps {
  subject: string;
}

/**
 * Builds the notice in the recipient's language only. The subject is the
 * heading; the preview line (what the inbox shows after it) is the first
 * sentence, so the two never repeat each other.
 */
const build = (lang: Lang, make: (l: Lang) => Copy): Built => {
  const copy = make(lang);
  const blocks: NoticeBlock[] = [{ lang, ...copy }];
  const preview = (copy.paragraphs[0] ?? copy.lists?.[0]?.title ?? "")
    .slice(0, 140)
    .trim();
  return {
    blocks,
    preview: preview || copy.heading,
    subject: copy.heading,
  };
};

const when = (iso: string, l: Lang) =>
  `${formatLongDate(iso, l)} · ${formatClock(iso, l)}`;

/** A member's own page on the site (Membership, Qirtas, …). */
const account = (base: string, l: Lang, path = "/account") => ({
  href: `${base}${localizedPath(l, path)}`,
  label: l === "ar" ? "افتح حسابك" : "Open your account",
});

/** A page in the Diwan, for officers. */
const diwan = (base: string, l: Lang, path = "") => ({
  href: `${base}${localizedPath(l, diwanPath(path || "/"))}`,
  label: l === "ar" ? "افتح الديوان" : "Open the Diwan",
});

export interface EventInfo {
  /** The event's address, for "Can't come? Cancel" (its page holds the booking). */
  slug?: string | null;
  starts_at: string;
  title_ar: string;
  title_en: string;
  venue_ar: string | null;
  venue_en: string | null;
}

const title = (e: EventInfo, l: Lang) => (l === "ar" ? e.title_ar : e.title_en);
const venue = (e: EventInfo, l: Lang) =>
  (l === "ar" ? e.venue_ar : e.venue_en) ??
  (l === "ar" ? e.venue_en : e.venue_ar);

const eventLines = (e: EventInfo, l: Lang) =>
  [when(e.starts_at, l), venue(e, l)].filter((x): x is string => Boolean(x));

/** Tickets and bookings live on Your account → Events. */
const MY_CALENDAR = "/account/events";

export const rsvpConfirmed = (lang: Lang, e: EventInfo, app: string) =>
  build(lang, (l) => ({
    action: account(app, l, MY_CALENDAR),
    heading:
      l === "ar"
        ? `حُجز مكانك: ${title(e, l)}`
        : `You're booked: ${title(e, l)}`,
    paragraphs: [
      ...eventLines(e, l),
      l === "ar"
        ? "تذكرتك في «الفعاليات» في حسابك. وإن تغيّرت خططك فتنازل عن مكانك هناك ليأخذه غيرك."
        : "Your ticket is in your account, under Events. If your plans change, give your place back there so someone else can have it.",
    ],
  }));

/**
 * A released place held for the next on the waitlist (decisions.md,
 * Events): 12 hours, or until two hours before the start; the one button
 * claims it on the event's page.
 */
export const waitlistOffered = (
  lang: Lang,
  e: EventInfo,
  app: string,
  until: string
) =>
  build(lang, (l) => ({
    action: e.slug
      ? {
          href: `${app}${localizedPath(l, `/events/${e.slug}`)}`,
          label: l === "ar" ? "احجز المكان" : "Claim your place",
        }
      : account(app, l, MY_CALENDAR),
    heading:
      l === "ar"
        ? `مكان محجوز لك: ${title(e, l)}`
        : `A place is held for you: ${title(e, l)}`,
    paragraphs: [
      ...eventLines(e, l),
      l === "ar"
        ? `فرغ مكان وأنت التالي على قائمة الانتظار. نحفظه لك حتى ${when(until, l)}؛ وإن لم تحجزه حتى ذلك الحين ذهب إلى من بعدك.`
        : `A place opened up and you're next on the waiting list. It's held for you until ${when(until, l)}; if you don't claim it by then, it goes to the next person.`,
    ],
  }));

export const waitlistPromoted = (lang: Lang, e: EventInfo, app: string) =>
  build(lang, (l) => ({
    action: account(app, l, MY_CALENDAR),
    heading:
      l === "ar"
        ? `أصبح لك مكان: ${title(e, l)}`
        : `A place opened up: ${title(e, l)}`,
    paragraphs: [
      ...eventLines(e, l),
      l === "ar"
        ? "كنت على قائمة الانتظار، وقد حُجز لك مكان الآن. تذكرتك في «الفعاليات» في حسابك."
        : "You were on the waiting list and you now have a place. Your ticket is in your account, under Events.",
    ],
  }));

const REMINDER_CLOSE: Record<"booked" | "remindMe", Record<Lang, string>> = {
  booked: {
    ar: "إن لم تعد تستطيع الحضور، فألغِ حجزك ليأخذ مكانك غيرك.",
    en: "If you can no longer come, cancel so someone else can have your place.",
  },
  remindMe: {
    ar: "طلبت أن نذكّرك. لا حجز لهذه الفعالية: تعال فحسب.",
    en: "You asked us to remind you. There's no booking for this one: just come.",
  },
};

/** "Can't come? Cancel": the event's page, where the booking is canceled. */
const cancelAction = (app: string, l: Lang, e: EventInfo) =>
  e.slug
    ? {
        href: `${app}${localizedPath(l, `/events/${e.slug}`)}`,
        label:
          l === "ar" ? "لا تستطيع الحضور؟ ألغِ الحجز" : "Can’t come? Cancel",
      }
    : account(app, l, MY_CALENDAR);

/**
 * The day before (decisions.md, Events): one reminder to everyone booked,
 * whose one button is "Can't come? Cancel", and to everyone who asked
 * "Remind me" for an event without booking.
 */
export const eventReminder = (
  lang: Lang,
  e: EventInfo,
  app: string,
  booked = true
) =>
  build(lang, (l) => ({
    action: booked ? cancelAction(app, l, e) : account(app, l, MY_CALENDAR),
    heading: l === "ar" ? `غدًا: ${title(e, l)}` : `Tomorrow: ${title(e, l)}`,
    paragraphs: [
      ...eventLines(e, l),
      REMINDER_CLOSE[booked ? "booked" : "remindMe"][l],
    ],
  }));

/**
 * "Thanks for coming" (decisions.md, Channels and email: Events), at 9:00
 * a.m. Baghdad time the day after, to everyone who checked in: one
 * question, "How was it?", on the event's page, open for 14 days.
 */
export const thanksForComing = (lang: Lang, e: EventInfo, app: string) =>
  build(lang, (l) => ({
    action: {
      href: `${app}${localizedPath(l, `/events/${e.slug ?? ""}`)}#feedback`,
      label: l === "ar" ? "أجب عن سؤال واحد" : "Answer one question",
    },
    heading:
      l === "ar"
        ? `شكرًا لحضورك: ${title(e, l)}`
        : `Thanks for coming: ${title(e, l)}`,
    paragraphs: [
      l === "ar"
        ? "سعدنا بوجودك. سؤال واحد: كيف كانت؟"
        : "We were glad to have you. One question: how was it?",
      l === "ar"
        ? "يصل جوابك إلى فريق الفعالية دون اسمك، ويبقى السؤال مفتوحًا 14 يومًا."
        : "Your answer reaches the event’s team without your name. The question stays open for 14 days.",
    ],
  }));

/** Letters and Gallery are read blind; News, Video and Voices by name. */
export type DeskKind = "blind" | "named";

const RECEIVED: Record<DeskKind, Record<Lang, string[]>> = {
  blind: {
    ar: [
      "يُقرأ عملك قراءة عمياء: لا يرى القرّاء والمحررون اسمك حتى يُتَّخذ القرار.",
      "يسمع كل كاتب الجواب في اليوم المعلن، أيًا كان القرار. ويمكنك متابعة المراحل في صفحة الكتابة لقرطاس.",
    ],
    en: [
      "Your work is read blind: readers and editors never see your name until a decision is made.",
      "Every author hears by the announced date, either way. You can follow its progress in your account, under Work.",
    ],
  },
  named: {
    ar: [
      "سيقرؤه محرر القسم ويتواصل معك باسمك بشأن التحرير والتحقق من الوقائع.",
      "يمكنك متابعة المراحل في صفحة الكتابة لقرطاس.",
    ],
    en: [
      "The desk editor will read it and work with you by name on the edit and the facts.",
      "You can follow its progress in your account, under Work.",
    ],
  },
};

/** An Edition, as an email cites it (decisions.md, Numbers and codes). */
export interface CitedEdition {
  readonly number: number | null;
  readonly season_ar: string | null;
  readonly season_en: string | null;
  readonly title_ar: string | null;
  readonly title_en: string | null;
}

/** "Issue 0: Haven, Fall 2026" («العدد 0: ملاذ، خريف 2026»). */
export const editionCitation = (l: Lang, edition: CitedEdition) => {
  const named = l === "ar" ? edition.title_ar : edition.title_en;
  const season = l === "ar" ? edition.season_ar : edition.season_en;
  const name = `${l === "ar" ? "الإصدار" : "Edition"} ${edition.number ?? 0}`;
  return [named ? `${name}: ${named}` : name, season]
    .filter(Boolean)
    .join(l === "ar" ? "، " : ", ");
};

export const submissionReceived = (
  lang: Lang,
  work: string,
  app: string,
  desk: DeskKind = "blind",
  reference: string | null = null,
  edition: CitedEdition | null = null
) =>
  build(lang, (l) => ({
    action: account(app, l, "/qirtas/editions/open"),
    heading:
      l === "ar" ? `شكرًا، وصلنا ${work}` : `Thank you: we received ${work}`,
    paragraphs: [
      ...(reference
        ? [
            l === "ar"
              ? `رقم السجل: ${reference}.`
              : `Record number: ${reference}.`,
          ]
        : []),
      ...(edition
        ? [
            l === "ar"
              ? `أُرسل إلى ${editionCitation(l, edition)}. ويصلك الرد خلال ستة أسابيع من الموعد النهائي للدعوة.`
              : `Sent to ${editionCitation(l, edition)}. You hear back within six weeks of the call’s deadline.`,
          ]
        : []),
      ...RECEIVED[desk][l],
    ],
  }));

/** In reading (decisions.md, Qirtas): it passed its check; readers have it. */
export const submissionInReading = (
  lang: Lang,
  work: string,
  app: string,
  reference: string | null = null
) =>
  build(lang, (l) => ({
    action: account(app, l, "/qirtas/editions/open"),
    heading: l === "ar" ? `قيد القراءة: ${work}` : `In reading: ${work}`,
    paragraphs: [
      l === "ar"
        ? "اجتاز عملك الفحص الأول، وهو الآن بين أيدي القرّاء. ستسمع منا حين يُتَّخذ القرار."
        : "Your work passed its first check and is now with the readers. You’ll hear from us when there’s a decision.",
      ...(reference
        ? [
            l === "ar"
              ? `رقم السجل: ${reference}.`
              : `Record number: ${reference}.`,
          ]
        : []),
    ],
  }));

export const returnedForFormatting = (
  lang: Lang,
  work: string,
  note: string,
  app: string
) =>
  build(lang, (l) => ({
    action: account(app, l, "/qirtas/editions/open"),
    heading:
      l === "ar"
        ? `تعديل واحد قبل القراءة: ${work}`
        : `One fix before reading: ${work}`,
    paragraphs: [
      ...(note ? [note] : []),
      l === "ar"
        ? "هذا تعديل واحد وفرصة واحدة قبل الموعد النهائي، ولا يُحسب ضد العمل. عدّله في صفحة عملك ثم احفظ."
        : "It is one specific fix, one chance, before the deadline, and it won't count against the piece. Revise it on its page and save.",
    ],
  }));

export type Decision = "accept" | "accept_with_edits" | "decline";

const ACCEPTED: Record<Exclude<Decision, "decline">, Record<Lang, string>> = {
  accept: {
    ar: "يسعدنا أن نخبرك بأن عملك قُبل.",
    en: "We are delighted to tell you the work is accepted.",
  },
  accept_with_edits: {
    ar: "أحبّ المحررون هذا العمل، ولديهم ما يودّون تطويره معك. قرار المراجعة لك.",
    en: "The editors love this work and have some things they would like to develop with you. The choice to revise is yours.",
  },
};

export const decision = (
  lang: Lang,
  work: string,
  outcome: Decision,
  app: string
) =>
  build(lang, (l) => {
    if (outcome === "decline") {
      return {
        action: account(app, l, "/qirtas/editions/open"),
        heading:
          l === "ar" ? `شكرًا لإرسالك ${work}` : `Thank you for sending ${work}`,
        paragraphs:
          l === "ar"
            ? [
                "لم يختر المحررون هذا العمل لقرطاس هذه المرة.",
                "هذا قرار يخص إصدارًا واحدًا، لا قيمة كتابتك. نرجو أن ترسل إلينا مجددًا.",
              ]
            : [
                "This time the editors have not selected it for Qirtas.",
                "It is a decision about one Edition, not the worth of the writing. Please submit again.",
              ],
      };
    }
    return {
      action: account(app, l, "/qirtas/editions/open"),
      heading:
        l === "ar" ? `قُبل ${work} في قرطاس` : `${work} is accepted for Qirtas`,
      paragraphs: [
        ACCEPTED[outcome][l],
        l === "ar"
          ? "خلال سبعة أيام: وقّع اتفاقية النشر وأكمل بياناتك ككاتب في صفحة عملك. توافق أنت على كل تغيير، وترى النص النهائي قبل نشره."
          : "Within 7 days, sign the publication agreement and complete your contributor details on your submission's page. You approve every change and see the final text before it is published.",
      ],
    };
  });

/**
 * Revise and resend (decisions.md, Qirtas): the section editor asks once
 * for a revision, with a note. The work keeps its number and goes back to
 * that editor, not to the readers.
 */
export const revisionRequested = (
  lang: Lang,
  work: string,
  note: string,
  app: string
) =>
  build(lang, (l) => ({
    action: account(app, l, "/qirtas/editions/open"),
    heading:
      l === "ar"
        ? `يطلب المحرر مراجعة ${work}`
        : `The editor asks you to revise ${work}`,
    paragraphs: [
      l === "ar"
        ? "يرى محرر القسم في هذا العمل ما يستحق، ويطلب مراجعة واحدة قبل القرار:"
        : "The section editor sees something in this work and asks for one revision before deciding:",
      note,
      l === "ar"
        ? "عدّل العمل في صفحته ثم أرسل المراجعة. يحتفظ برقمه، ويعود إلى المحرر نفسه دون قراءة ثانية. المراجعة اختيارك."
        : "Revise it on its page, then send the revision. It keeps its number and goes back to the same editor, without a second reading. Whether to revise is your choice.",
    ],
  }));

/** To the section editor who asked: the revision is back, in selection. */
export const revisionResent = (lang: Lang, work: string, app: string) =>
  build(lang, (l) => ({
    action: diwan(app, l, "/qirtas"),
    heading:
      l === "ar" ? `عادت مراجعة ${work}` : `The revision of ${work} is back`,
    paragraphs: [
      l === "ar"
        ? "أرسل الكاتب المراجعة التي طلبتها. هي الآن في الاختيار بانتظار قرارك."
        : "The writer sent the revision you asked for. It is in selection, waiting for your decision.",
    ],
  }));

export const agreementReminder = (lang: Lang, work: string, app: string) =>
  build(lang, (l) => ({
    action: account(app, l, "/qirtas/editions/open"),
    heading:
      l === "ar"
        ? `بانتظار توقيعك: اتفاقية نشر ${work}`
        : `Waiting for your signature: ${work}`,
    paragraphs: [
      l === "ar"
        ? "قُبل عملك في قرطاس، ولا يمكن نشره قبل أن توقّع اتفاقية النشر في صفحة عملك."
        : "Your work is accepted for Qirtas, and it cannot be published until you sign the publication agreement on your submission's page.",
    ],
  }));

export interface CallInfo {
  closes_at: string;
  title_ar: string;
  title_en: string;
}

/**
 * A call closing in 2100 or later has no deadline yet (the Editor-in-Chief
 * sets the dates; the standing call never closes).
 */
const callHasDeadline = (closesAt: string) =>
  new Date(closesAt).getUTCFullYear() < 2100;

const callClosing = (closesAt: string, l: Lang) => {
  if (!callHasDeadline(closesAt)) {
    return l === "ar"
      ? "لم يُحدَّد موعد الإغلاق بعد. أرسل عملك من صفحة الكتابة لقرطاس."
      : "Its closing date is still to be set. Send yours from its page: Send your work.";
  }
  return l === "ar"
    ? `تستقبل الدعوة الأعمال حتى ${formatLongDate(closesAt, l)}. أرسل عملك من صفحة الكتابة لقرطاس.`
    : `It takes work until ${formatLongDate(closesAt, l)}. Send yours from its page: Send your work.`;
};

/** "Tell me when": a Qirtas call has opened. */
export const callOpened = (lang: Lang, call: CallInfo, app: string) =>
  build(lang, (l) => ({
    action: account(app, l, "/qirtas/editions/open"),
    heading:
      l === "ar"
        ? `فُتحت دعوة قرطاس: ${call.title_ar}`
        : `A Qirtas call is open: ${call.title_en}`,
    paragraphs: [
      callClosing(call.closes_at, l),
      l === "ar"
        ? "وصلتك هذه الرسالة لأنك طلبت أن نخبرك. يمكنك إيقافها من الصفحة نفسها."
        : "You asked us to tell you. You can stop these from the same page.",
    ],
  }));

const piecePath = (pieceId: string) => `/account/work/${pieceId}`;

/** Final check (72 hours): errors only, not new revisions. */
export const finalCheck = (
  lang: Lang,
  work: string,
  pieceId: string,
  app: string
) =>
  build(lang, (l) => ({
    action: account(app, l, piecePath(pieceId)),
    heading:
      l === "ar" ? `مراجعتك الأخيرة: ${work}` : `Your final check: ${work}`,
    paragraphs: [
      l === "ar"
        ? "راجع خلال 72 ساعة اسمك والعنوان وكل فاصل أسطر ونبذتك، ثم وافق على النص في صفحة عملك."
        : "Within 72 hours, check your name, the title, every line break and your bio, then approve the text on your piece's page.",
      l === "ar"
        ? "الأخطاء فقط، لا تعديلات جديدة."
        : "Errors only, not new revisions.",
    ],
  }));

/** The editor wrote on the piece (the edit letter and what follows). */
export const pieceNote = (
  lang: Lang,
  work: string,
  pieceId: string,
  app: string
) =>
  build(lang, (l) => ({
    action: account(app, l, piecePath(pieceId)),
    heading:
      l === "ar"
        ? `ملاحظة من المحرر: ${work}`
        : `A note from your editor: ${work}`,
    paragraphs: [
      l === "ar"
        ? "كتب المحرر إليك عن عملك. اقرأ الملاحظة وردّ عليها في صفحة عملك. الكلمة الأخيرة في كلماتك لك."
        : "Your editor wrote to you about the piece. Read the note and reply on the piece's page. The final word on the words is yours.",
    ],
  }));

/** Thank-you with the credit line, when the piece goes out. */
export const piecePublished = (lang: Lang, work: string, url: string) =>
  build(lang, (l) => ({
    action: {
      href: url,
      label: l === "ar" ? "اقرأه في قرطاس" : "Read it in Qirtas",
    },
    heading: l === "ar" ? `نُشر ${work}` : `${work} is published`,
    paragraphs: [
      l === "ar"
        ? "شكرًا لك. إن أعدت نشره في مكان آخر فاكتب: «نُشر أولًا في قرطاس»."
        : "Thank you. If you republish it anywhere, add: \u201cFirst published in Qirtas.\u201d",
    ],
  }));

/** Qirtas's sections, as the emails name them. */
export const deskNames = {
  gallery: { ar: "معرض", en: "Gallery" },
  games: { ar: "ألعاب", en: "Games" },
  letters: { ar: "آداب", en: "Letters" },
  news: { ar: "أخبار", en: "News" },
  video: { ar: "مرئيات", en: "Video" },
  voices: { ar: "آراء", en: "Voices" },
} as const;

export interface SundayItem {
  desk_ar: string;
  desk_en: string;
  title_ar: string;
  title_en: string;
  url: string;
}

/** The newsletter's double opt-in: nothing is sent until they confirm. */
export const newsletterConfirm = (lang: Lang, confirm: string) =>
  build(lang, (l) => ({
    action: {
      fallback: true,
      href: confirm,
      label: l === "ar" ? "أكّد اشتراكك" : "Confirm your subscription",
    },
    heading:
      l === "ar"
        ? "أكّد اشتراكك في «جريدة الأحد»"
        : "Confirm your subscription to the Sunday Paper",
    paragraphs: [
      l === "ar"
        ? "طلب أحدهم بهذا العنوان «جريدة الأحد»، رسالة قرطاس الشهرية من الجمعية العراقية للفنون والآداب، في أول أحد من كل شهر. اضغط الزر للتأكيد."
        : "Someone asked for the Sunday Paper, the monthly email from Qirtas and the Iraqi Society of Arts and Letters, sent on the first Sunday of each month, at this address. Press the button to confirm.",
      l === "ar"
        ? "إن لم تطلبه فتجاهل هذه الرسالة؛ لن نراسلك."
        : "If it was not you, ignore this email; we will not write again.",
    ],
  }));

/**
 * Someone's two-step sign-in was reset: by an officer, or with one of their
 * recovery codes. Sent either way, so a reset they didn't ask for is
 * noticed.
 */
const TWO_STEP_RESET = {
  officer: {
    ar: "أزال أحد المسؤولين في الجمعية العراقية للفنون والآداب تطبيق المصادقة من حسابك. عند دخولك القادم إلى الديوان، اضبط تطبيق المصادقة من جديد واحفظ رموز الاسترداد الجديدة.",
    en: "An officer of the Iraqi Society of Arts and Letters removed the authenticator app from your account. The next time you open the Diwan, set up your authenticator app again and save your new recovery codes.",
  },
  recovery_code: {
    ar: "استُخدم أحد رموز الاسترداد لإزالة تطبيق المصادقة من حسابك. اضبط تطبيق المصادقة من جديد عند دخولك القادم إلى الديوان.",
    en: "One of your recovery codes was used to remove the authenticator app from your account. Set up your authenticator app again the next time you open the Diwan.",
  },
} as const;

export const twoStepReset = (
  lang: Lang,
  via: keyof typeof TWO_STEP_RESET,
  app: string
) =>
  build(lang, (l) => ({
    action: diwan(app, l),
    heading:
      l === "ar"
        ? "أُعيد ضبط الخطوة الثانية لتسجيل دخولك"
        : "Your two-step sign-in was reset",
    paragraphs: [
      TWO_STEP_RESET[via][l],
      l === "ar"
        ? "إن لم تطلب ذلك، فردّ على هذه الرسالة فورًا وأخبر المجلس."
        : "If you didn't ask for this, reply to this email right away and tell the Board.",
    ],
  }));

/** Too many wrong recovery codes on the account within an hour. */
export const recoveryAttempts = (lang: Lang, app: string) =>
  build(lang, (l) => ({
    action: diwan(app, l),
    heading:
      l === "ar"
        ? "محاولات متكررة برموز الاسترداد"
        : "Several recovery codes were tried on your account",
    paragraphs: [
      l === "ar"
        ? "أُدخلت رموز استرداد خاطئة عدة مرات في حسابك خلال الساعة الماضية، فأوقفنا المحاولات لمدة ساعة."
        : "Wrong recovery codes were entered on your account several times in the last hour, so we have paused further tries for an hour.",
      l === "ar"
        ? "إن لم تكن أنت، فغيّر كلمة المرور الآن وردّ على هذه الرسالة."
        : "If this wasn’t you, change your password now and reply to this email.",
    ],
  }));

/**
 * The Board's answer to an account from outside AUIB: verified (the
 * member finishes setting up and is in), or not.
 */
export const verificationDecided = (
  lang: Lang,
  approved: boolean,
  app: string
) =>
  build(lang, (l) =>
    approved
      ? {
          action: account(app, l, "/account"),
          heading:
            l === "ar" ? "تم التحقق من حسابك" : "Your account is verified",
          paragraphs: [
            l === "ar"
              ? "راجعت الهيئة الإدارية للجمعية العراقية للفنون والآداب حسابك ووافقت عليه. أكمل إعداد حسابك، وستجد بطاقتك والفعاليات وكل ما في الجمعية في «حسابك»."
              : "The Board of the Iraqi Society of Arts and Letters has checked and approved your account. Finish setting up, and your card, the events and everything else are in your account.",
          ],
        }
      : {
          heading:
            l === "ar"
              ? "تعذّر التحقق من حسابك"
              : "We couldn't verify your account",
          paragraphs: [
            l === "ar"
              ? "راجعت الهيئة الإدارية للجمعية العراقية للفنون والآداب طلبك ولم تتمكن من التحقق منه. يمكنك ما زلت قراءة قرطاس وحضور الفعاليات العامة."
              : "The Board of the Iraqi Society of Arts and Letters looked at your request and couldn't verify it. You can still read Qirtas and come to public events.",
            l === "ar"
              ? "إن ظننت أن في الأمر خطأ، فردّ على هذه الرسالة وأخبرنا بصلتك بالجامعة الأمريكية في بغداد أو بالجمعية."
              : "If you think this is a mistake, reply to this email and tell us how you're connected to AUIB or the Society.",
          ],
        }
  );

/** A personal email's confirmation: sent to the new address only. */
export const personalEmailConfirm = (lang: Lang, confirm: string) =>
  build(lang, (l) => ({
    action: {
      fallback: true,
      href: confirm,
      label: l === "ar" ? "أكّد العنوان" : "Confirm the address",
    },
    heading: l === "ar" ? "أكّد بريدك الشخصي" : "Confirm your personal email",
    paragraphs: [
      l === "ar"
        ? "أضاف أحد أعضاء الجمعية العراقية للفنون والآداب هذا العنوان بريدًا شخصيًا له، لتبقى الجمعية على صلة به بعد تخرجه. اضغط الزر للتأكيد؛ يعمل الرابط سبعة أيام."
        : "A member of the Iraqi Society of Arts and Letters added this address as their personal email, so the Society can keep in touch after they graduate. Press the button to confirm; the link works for seven days.",
      l === "ar"
        ? "إن لم تكن أنت فتجاهل هذه الرسالة؛ لن يُستخدم العنوان."
        : "If it was not you, ignore this email; the address will not be used.",
    ],
  }));

const ADDRESS_CODE: Record<
  "auib_address" | "merge",
  Record<Lang, { heading: string; line: string }>
> = {
  auib_address: {
    ar: {
      heading: "رمز إضافة بريدك الجامعي",
      line: "طلب أحدهم إضافة هذا العنوان الجامعي إلى حسابه في الجمعية العراقية للفنون والآداب. أدخل هذا الرمز في «الإعدادات» ليصبح عنوان تسجيل الدخول.",
    },
    en: {
      heading: "Your code to add your AUIB address",
      line: "Someone asked to add this AUIB address to their account with the Iraqi Society of Arts and Letters. Type this code in Settings to make it the address you sign in with.",
    },
  },
  merge: {
    ar: {
      heading: "رمز دمج حسابيك",
      line: "طلب أحدهم، من حساب آخر في الجمعية العراقية للفنون والآداب، دمج ذلك الحساب مع الحساب المسجَّل بهذا العنوان. أدخل هذا الرمز في «الإعدادات» لتأكيد أن الحسابين لك؛ ثم يراجع مدير العضوية الطلب.",
    },
    en: {
      heading: "Your code to merge your accounts",
      line: "Someone asked, from another account with the Iraqi Society of Arts and Letters, to merge it with the account at this address. Type this code in Settings to confirm both accounts are yours; the Director of Membership then reviews the request.",
    },
  },
};

/**
 * A code for an address the person says is theirs (decisions.md,
 * Members): a new AUIB address, or another account's address to merge.
 * Sent to that address only.
 */
export const addressCode = (
  lang: Lang,
  purpose: "auib_address" | "merge",
  code: string
) =>
  build(lang, (l) => ({
    heading: ADDRESS_CODE[purpose][l].heading,
    paragraphs: [
      ADDRESS_CODE[purpose][l].line,
      l === "ar" ? `الرمز: ${code}` : `The code: ${code}`,
      l === "ar"
        ? "يعمل الرمز ساعة واحدة. إن لم تكن أنت فتجاهل هذه الرسالة؛ لن يتغير شيء."
        : "The code works for one hour. If it was not you, ignore this email; nothing will change.",
    ],
  }));

const MOVED_REASON: Record<
  "auib_address" | "left_auib" | "membership" | "merge",
  Record<Lang, string>
> = {
  auib_address: {
    ar: "أضفت عنوانك الجامعي إلى حسابك.",
    en: "You added your AUIB address to your account.",
  },
  left_auib: {
    ar: "غادرت الجامعة الأمريكية في بغداد، فأصبح بريدك الشخصي المؤكَّد عنوان تسجيل الدخول.",
    en: "You left AUIB, so your confirmed personal email is now the address you sign in with.",
  },
  membership: {
    ar: "أضاف مدير العضوية عنوانك الجامعي إلى حسابك.",
    en: "The Director of Membership added your AUIB address to your account.",
  },
  merge: {
    ar: "وافق مدير العضوية على دمج حسابيك في حساب واحد.",
    en: "The Director of Membership approved merging your two accounts into one.",
  },
};

/**
 * The sign-in address changed: sent to the old address and the new one,
 * so either can say if it was not them.
 */
export const signInMoved = (
  lang: Lang,
  reason: keyof typeof MOVED_REASON,
  to: string,
  app: string
) =>
  build(lang, (l) => ({
    action: account(app, l, "/account/settings"),
    heading:
      l === "ar"
        ? "تغيّر عنوان تسجيل الدخول"
        : "The address you sign in with has changed",
    paragraphs: [
      MOVED_REASON[reason][l],
      l === "ar"
        ? `تسجّل الدخول الآن بالعنوان ⁦${to}⁩، بكلمة المرور نفسها.`
        : `You now sign in with ${to}, with the same password.`,
      l === "ar"
        ? "إن لم تكن أنت، فردّ على هذه الرسالة الآن."
        : "If this wasn’t you, reply to this email now.",
    ],
  }));

/** For the Director of Membership: someone asks to merge two accounts. */
export const mergeRequested = (lang: Lang, app: string) =>
  build(lang, (l) => ({
    action: diwan(app, l, "/membership#merges"),
    heading: l === "ar" ? "طلب لدمج حسابين" : "A request to merge two accounts",
    paragraphs: [
      l === "ar"
        ? "أثبت أحد الأشخاص بالرمز أن حسابين في الموقع له، ويطلب دمجهما في حساب واحد. راجع الحسابين في «سجل الأعضاء» ووافق على الطلب أو ارفضه."
        : "Someone proved with a code that two accounts on the site are theirs and asks to merge them into one. Look at both in the Register, then approve or decline.",
    ],
  }));

const MERGE_DECIDED: Record<
  "approved" | "declined",
  Record<Lang, { heading: string; line: string }>
> = {
  approved: {
    ar: {
      heading: "أصبح حساباك حسابًا واحدًا",
      line: "وافق مدير العضوية على طلبك. بقي الحساب ذو الرقم الأقدم، وانتقل إليه كل ما كان في الحساب الآخر.",
    },
    en: {
      heading: "Your two accounts are now one",
      line: "The Director of Membership approved your request. The account with the older number stayed, and everything in the other account moved onto it.",
    },
  },
  declined: {
    ar: {
      heading: "لم يُدمج حساباك",
      line: "راجع مدير العضوية طلبك ولم يوافق عليه، فبقي الحسابان كما هما. إن ظننت أن في الأمر خطأ، فردّ على هذه الرسالة.",
    },
    en: {
      heading: "Your accounts were not merged",
      line: "The Director of Membership looked at your request and did not approve it, so both accounts stay as they are. If you think this is a mistake, reply to this email.",
    },
  },
};

/** The Director's answer to a merge request. */
export const mergeDecided = (lang: Lang, approved: boolean, app: string) =>
  build(lang, (l) => {
    const words = MERGE_DECIDED[approved ? "approved" : "declined"][l];
    return {
      action: account(app, l, "/account"),
      heading: words.heading,
      paragraphs: [words.line],
    };
  });

const SOCIETY_AR = "الجمعية العراقية للفنون والآداب";

/** A partner invitation's heading and first lines, by kind and language. */
type InvitationKind = "team" | "guest" | "society" | "associate" | "honorary";

const invitationLines = (
  l: Lang,
  kind: InvitationKind,
  partner: string
): { body: string; heading: string } => {
  // Joining by class (decisions §2): from the Director of Membership.
  if (kind === "associate") {
    return l === "ar"
      ? {
          body: `تدعوك ${SOCIETY_AR} لتكون عضوًا بلا تصويت: تحضر الفعاليات وتكتب لقرطاس وتحمل بطاقة العضوية الحيّة. لا يصوّت العضو بلا تصويت ولا يشغل منصبًا.`,
          heading: "أنت مدعو عضوًا بلا تصويت",
        }
      : {
          body: "The Iraqi Society of Arts and Letters invites you to join as a non-voting member: you come to events, write for Qirtas and carry the live membership card. Non-voting members don’t vote or hold office.",
          heading: "You are invited to join as a non-voting member",
        };
  }
  if (kind === "honorary") {
    return l === "ar"
      ? {
          body: `صوّت مجلس ${SOCIETY_AR} على دعوتك عضوًا فخريًا. تحضر الفعاليات وتكتب لقرطاس وتحمل بطاقة العضوية الحيّة.`,
          heading: "أنت مدعو عضوًا فخريًا",
        }
      : {
          body: "The Board of the Iraqi Society of Arts and Letters has voted to invite you to join as an Honorary Member. You come to events, write for Qirtas and carry the live membership card.",
          heading: "You are invited to join as an Honorary Member",
        };
  }
  // The Society's own guest, invited by an event's planner.
  if (kind === "society") {
    return l === "ar"
      ? {
          body: `تدعوك ${SOCIETY_AR} لتكون ضيفها: تحجز مقاعد في الفعاليات وتحمل بطاقة الضيف الحيّة.`,
          heading: "أنت مدعو ضيفًا للجمعية",
        }
      : {
          body: "The Iraqi Society of Arts and Letters invites you as its guest: you book places at events and carry a guest's live card.",
          heading: "You are invited as the Society's guest",
        };
  }
  if (kind === "team") {
    return l === "ar"
      ? {
          body: `${partner} شريك ل${SOCIETY_AR}، ويدعوك إلى فريقه على منصة الجمعية: ملف الشريك وضيوفه.`,
          heading: `انضم إلى فريق ${partner}`,
        }
      : {
          body: `${partner} is a partner of the Iraqi Society of Arts and Letters and invites you to its team on the Society's platform: the partner's profile and its guests.`,
          heading: `Join ${partner}'s team`,
        };
  }
  return l === "ar"
    ? {
        body: `${partner} شريك ل${SOCIETY_AR}. بصفتك ضيفه تحجز مقاعد في الفعاليات وتكتب لقرطاس حين تُفتح دعوة لضيوف ${partner}.`,
        heading: `يدعوك ${partner} ضيفًا`,
      }
    : {
        body: `${partner} is a partner of the Iraqi Society of Arts and Letters. As its guest you book places at events and write for Qirtas when a call is open to ${partner}.`,
        heading: `${partner} invites you as its guest`,
      };
};

/**
 * A partner's invitation (decisions.md): to join its team on the
 * platform, or to be its guest. The link is the invitation.
 */
export const partnerInvitation = (
  lang: Lang,
  partner: string,
  kind: InvitationKind,
  link: string
) =>
  build(lang, (l) => ({
    action: {
      fallback: true,
      href: link,
      label: l === "ar" ? "اقبل الدعوة" : "Accept the invitation",
    },
    heading: invitationLines(l, kind, partner).heading,
    paragraphs: [
      invitationLines(l, kind, partner).body,
      l === "ar"
        ? "اضغط الزر لإنشاء حسابك أو الدخول إليه؛ تعمل الدعوة أربعة عشر يومًا. إن لم تكن تتوقعها فتجاهل هذه الرسالة."
        : "Press the button to create your account or sign in; the invitation works for fourteen days. If you weren't expecting it, ignore this email.",
    ],
  }));

/** An open call the Sunday Paper points to, with its closing time. */
export interface PaperCall {
  closes_at: string;
  title_ar: string;
  title_en: string;
  url: string;
}

const pick = (l: Lang, ar: string, en: string) =>
  l === "ar" ? ar || en : en || ar;

const PAPER_TITLES = {
  ar: {
    calls: "أرسل عملك",
    closes: "يُغلق",
    games: "الألعاب",
    gamesLine: "ألعاب الكلمات الثلاث، كل يوم",
    heading: "جريدة الأحد",
    lede: "ما نُشر في «قرطاس» هذا الشهر، والألعاب، والدعوة إلى الكتابة.",
    open: "افتح «قرطاس»",
    openCall: "الدعوة المفتوحة",
    pieces: "جديد «قرطاس»",
  },
  en: {
    calls: "Send your work",
    closes: "Closes",
    games: "Games",
    gamesLine: "The three word games, every day",
    heading: "The Sunday Paper",
    lede: "This month in Qirtas, the games, and a call to write.",
    open: "Open Qirtas",
    openCall: "The open call",
    pieces: "New in Qirtas",
  },
} as const;

/** The first month of the Sunday Paper: Vol. 1, No. 1 (decisions.md, Documents). */
const PAPER_FIRST = { month: 12, year: 2026 };

/**
 * The Sunday Paper's number (decisions.md, Qirtas and Documents): a volume
 * is one Society year, September to August, and each month's paper is
 * numbered from No. 1 within it, Vol. 1 starting in December 2026.
 */
export const paperNumber = (month: string) => {
  const [year, m] = month.split("-").map(Number) as [number, number];
  const societyYear = m >= 9 ? year : year - 1;
  const volume = societyYear - PAPER_FIRST.year + 1;
  const startYear = volume === 1 ? PAPER_FIRST.year : societyYear;
  const startMonth = volume === 1 ? PAPER_FIRST.month : 9;
  const number = (year - startYear) * 12 + (m - startMonth) + 1;
  return { number, volume };
};

/**
 * The Sunday Paper (decisions.md, Qirtas): Qirtas's own monthly letter,
 * carrying no Society promotion (the Society's events, roles and news go
 * in the Society bulletin). The editor's letter, the month's pieces, the
 * games and a call to write, each a list of links, under the paper's
 * name and number. The stop link is in the footer and the
 * List-Unsubscribe header.
 */
export const sundayPaper = (
  lang: Lang,
  paper: {
    /** The calls open now, Haven's or an issue's. */
    calls?: PaperCall[];
    front: string;
    games: string;
    /** The editor's letter, in this language (decisions.md, Qirtas). */
    letter?: string;
    /** "2026-12": gives the number, "Vol. 1, No. 1". */
    month: string;
    pieces: SundayItem[];
    /** The open call (Send your work). */
    write: string;
  }
) =>
  build(lang, (l) => {
    const titles = PAPER_TITLES[l];
    const { number, volume } = paperNumber(paper.month);
    const label =
      l === "ar"
        ? `المجلد ${volume}، العدد ${number}`
        : `Vol. ${volume}, No. ${number}`;
    const lists: NoticeList[] = [
      {
        items: paper.pieces.map((i) => ({
          href: i.url,
          meta: l === "ar" ? i.desk_ar : i.desk_en,
          title: pick(l, i.title_ar, i.title_en),
        })),
        title: titles.pieces,
      },
      {
        items: [{ href: paper.games, title: titles.gamesLine }],
        title: titles.games,
      },
      {
        items: [
          ...(paper.calls ?? []).map((c) => ({
            href: c.url,
            meta: `${titles.closes} ${formatLongDate(c.closes_at, l)}${l === "ar" ? "، " : ", "}${formatClock(c.closes_at, l)}`,
            title: pick(l, c.title_ar, c.title_en),
          })),
          { href: paper.write, title: titles.openCall },
        ],
        title: titles.calls,
      },
    ];
    const letter = (paper.letter ?? "")
      .split(PARAGRAPH_BREAK)
      .map((p) => p.trim())
      .filter(Boolean);
    return {
      action: { href: paper.front, label: titles.open },
      heading: `${titles.heading} · ${label}`,
      lists: lists.filter((list) => list.items.length > 0),
      paragraphs: letter.length > 0 ? letter : [titles.lede],
    };
  });

export interface RoleInfo {
  ends_at: string;
  name_ar: string;
  name_en: string;
}

export const roleEnding = (lang: Lang, role: RoleInfo, app: string) =>
  build(lang, (l) => ({
    action: account(app, l),
    heading:
      l === "ar"
        ? `ينتهي دورك قريبًا: ${role.name_ar}`
        : `Your role ends soon: ${role.name_en}`,
    paragraphs: [
      l === "ar"
        ? `ينتهي في ${formatLongDate(role.ends_at, l)}. سلّم ما لديك لمن يخلفك، وراجع المجلس إن كان يجب تمديده.`
        : `It ends on ${formatLongDate(role.ends_at, l)}. Hand over to your successor, and speak to the Board if it should be extended.`,
    ],
  }));

export interface RemovalInfo {
  content_url: string | null;
  details: string;
  due_at: string;
  requester_email: string;
  requester_name: string;
}

const removalHeading = {
  new: { ar: "طلب حذف جديد", en: "New removal request" },
  overdue: { ar: "طلب حذف تجاوز موعده", en: "A removal request is overdue" },
} as const;

export const removalRequested = (
  lang: Lang,
  r: RemovalInfo,
  app: string,
  overdue = false
) =>
  build(lang, (l) => ({
    action: diwan(app, l, "/media"),
    heading: removalHeading[overdue ? "overdue" : "new"][l],
    paragraphs: [
      l === "ar"
        ? `ما يشير إليه الطلب على الموقع مخفيّ الآن. قرّر قبل ${when(r.due_at, l)} (خلال يومَي عمل، MEM-02): احذفه من قنوات الجمعية أو ارفض الطلب مع ذكر السبب.`
        : `What the request points to on the site is hidden now. Decide by ${when(r.due_at, l)} (two business days, MEM-02): take it down from the Society’s channels or decline with a reason.`,
      `${r.requester_name} <${r.requester_email}>`,
      ...(r.content_url ? [r.content_url] : []),
      r.details,
    ],
  }));

export const removalReceived = (lang: Lang, dueAt: string) =>
  build(lang, (l) => ({
    heading: l === "ar" ? "وصلنا طلب الحذف" : "We have your removal request",
    paragraphs: [
      l === "ar"
        ? `أُخفي ما أشرت إليه على الموقع. وبحلول ${when(dueAt, l)} نحذفه من قنوات الجمعية أو نكتب إليك بالسبب.`
        : `What you pointed to on the site is hidden now. By ${when(dueAt, l)} we take it down from the Society’s channels or write to you with a reason.`,
    ],
  }));

/**
 * To the complaints panel's chair, at once (decisions.md, Governance;
 * fourth prompt, 7p): a concern came in. It names no one, since a concern
 * may be sealed; the chair reads it in the Diwan.
 */
export const concernRaised = (lang: Lang, app: string) =>
  build(lang, (l) => ({
    action: diwan(app, l, "/council/concerns"),
    heading: l === "ar" ? "وصل إبلاغ جديد عن مخاوف" : "A new concern came in",
    paragraphs: [
      l === "ar"
        ? "تقرّر لجنة الشكاوى خلال 14 يومًا. اقرأه في الديوان؛ لا يحمل هذا البريد تفاصيله."
        : "The panel decides within 14 days. Read it in the Diwan; this email carries none of it.",
    ],
  }));

/**
 * To the Director of Events and the President, at once: an incident report
 * from an event's page. The event is named; what happened is read in the
 * Diwan.
 */
export const incidentReported = (
  lang: Lang,
  event: { slug: string; title: string },
  app: string
) =>
  build(lang, (l) => ({
    action: diwan(app, l, `/events/${event.slug}`),
    heading:
      l === "ar"
        ? `تقرير حادثة: ${event.title}`
        : `An incident report: ${event.title}`,
    paragraphs: [
      l === "ar"
        ? "كتب أحد العاملين في الفعالية تقرير حادثة من صفحتها. اقرأه في الديوان؛ لا يحمل هذا البريد تفاصيله."
        : "Someone running the event wrote an incident report from its page. Read it in the Diwan; this email carries none of it.",
    ],
  }));

/** One of next week's public events, for Student Life's weekly email. */
export interface WeekEvent {
  /** Who can come (decisions.md, Events: Access): the classes ticked. */
  classes: string[];
  /** How: open, rsvp (Booking required) or invite. */
  entry: string;
  image: string | null;
  off_campus: boolean;
  starts_at: string;
  summary_ar: string | null;
  summary_en: string | null;
  title_ar: string;
  title_en: string;
  url_ar: string;
  url_en: string;
  venue_ar: string | null;
  venue_en: string | null;
}

const CLASS_ORDER = ["member", "associate", "honorary", "guest"] as const;
const CLASS_WORDS: Record<
  (typeof CLASS_ORDER)[number],
  Record<Lang, string>
> = {
  associate: { ar: "الأعضاء بلا تصويت", en: "Non-voting members" },
  guest: { ar: "الضيوف", en: "Guests" },
  honorary: { ar: "الأعضاء الفخريين", en: "Honorary Members" },
  member: { ar: "الأعضاء", en: "Members" },
};

/**
 * Who can come and how, in a sentence (decisions.md, Events: Access):
 * "Open to everyone; booking required." On campus, the day Guests' booking
 * closes, 14 days before.
 */
export const accessSentence = (
  e: Pick<WeekEvent, "classes" | "entry" | "off_campus" | "starts_at">,
  l: Lang
) => {
  const named = CLASS_ORDER.filter((c) => e.classes.includes(c)).map(
    (c) => CLASS_WORDS[c][l]
  );
  const list = new Intl.ListFormat(l === "ar" ? "ar" : "en-US", {
    type: "conjunction",
  }).format(named);
  const everyone = named.length === CLASS_ORDER.length;
  const whoAr = everyone ? "مفتوحة للجميع" : `يحضرها ${list}`;
  const who = l === "ar" ? whoAr : `Open to ${everyone ? "everyone" : list}`;
  const how =
    e.entry === "open"
      ? { ar: "بلا حجز", en: "no booking needed" }
      : { ar: "والحجز مطلوب", en: "booking required" };
  const guestsBy =
    !e.off_campus && e.classes.includes("guest")
      ? formatLongDate(
          new Date(new Date(e.starts_at).getTime() - 14 * 86_400_000),
          l
        )
      : null;
  if (l === "ar") {
    return `${who}، ${how.ar}.${guestsBy ? ` يحجز الضيوف قبل ${guestsBy}.` : ""}`;
  }
  return `${who}; ${how.en}.${guestsBy ? ` Guests book by ${guestsBy}.` : ""}`;
};

/**
 * The event's ready-to-paste paragraph, in one language: what, when,
 * where and the link (decisions.md, Events: Student Life's weekly email).
 */
const weekParagraph = (e: WeekEvent, l: Lang) => {
  const at = `${formatLongDate(e.starts_at, l)}, ${formatClock(e.starts_at, l)}`;
  if (l === "ar") {
    const place = e.venue_ar ?? e.venue_en;
    return [
      `${e.title_ar}.`,
      e.summary_ar,
      `${at}${place ? `، ${place}` : ""}.`,
      accessSentence(e, "ar"),
      `التفاصيل: ⁦${e.url_ar}⁩`,
    ]
      .filter(Boolean)
      .join(" ");
  }
  return [
    `${e.title_en}.`,
    e.summary_en,
    `${at}${e.venue_en ? `, ${e.venue_en}` : ""}.`,
    accessSentence(e, "en"),
    `Details: ${e.url_en}`,
  ]
    .filter(Boolean)
    .join(" ");
};

/**
 * Each Wednesday, to Student Life (decisions.md, Events): next week's
 * public events, each with its paragraph in both languages, its image and
 * its link, and the secure link to mark which were included.
 */
export const studentLifeWeek = (
  lang: Lang,
  events: WeekEvent[],
  answer: string
) =>
  build(lang, (l) => ({
    action: {
      fallback: true,
      href: answer,
      label: l === "ar" ? "علّموا ما أدرجتموه" : "Mark what you included",
    },
    heading:
      l === "ar"
        ? "فعاليات الجمعية في الأسبوع القادم"
        : "The Society’s events next week",
    lists: events.map((e) => ({
      items: [
        { meta: "English", title: weekParagraph(e, "en") },
        { meta: "العربية", title: weekParagraph(e, "ar") },
        ...(e.image
          ? [{ href: e.image, title: l === "ar" ? "الصورة" : "The image" }]
          : []),
        {
          href: l === "ar" ? e.url_ar : e.url_en,
          title: l === "ar" ? "صفحة الفعالية" : "The event’s page",
        },
      ],
      title: l === "ar" ? e.title_ar : e.title_en,
    })),
    paragraphs: [
      l === "ar"
        ? "هذه فعاليات الجمعية العامة في الأسبوع القادم، لكل منها فقرة جاهزة للنسخ بالإنجليزية والعربية مع صورتها ورابطها. إن أدرجتم أيًا منها في إعلاناتكم فعلّموه من الرابط أدناه، بلا حساب."
        : "These are the Society’s public events next week, each with a paragraph ready to paste in English and Arabic, its image and its link. If you include any in your announcements, mark them at the link below; no account is needed.",
    ],
  }));

/** The test notice sent from Profile and privacy (push only, no email). */
export interface FailedJob {
  failures: number;
  job: string;
  last_error: string;
}

/** To the administrators: the cron jobs that failed in the last day. */
export const cronFailed = (lang: Lang, jobs: FailedJob[], day: string) =>
  build(lang, (l) => ({
    heading:
      l === "ar"
        ? `أخفقت مهام مجدولة في ${formatLongDate(day, l)}`
        : `Scheduled jobs failed on ${formatLongDate(day, l)}`,
    paragraphs: [
      l === "ar"
        ? "أخفقت هذه المهام في قاعدة البيانات خلال اليوم الماضي. التفاصيل في Supabase تحت Integrations ثم Cron."
        : "These database jobs failed in the last day. The details are in Supabase under Integrations, then Cron.",
      ...jobs.map((j) =>
        l === "ar"
          ? `${j.job}: ${j.failures} ${j.failures === 1 ? "إخفاق" : "إخفاقات"}. ${j.last_error}`
          : `${j.job}: ${j.failures} ${j.failures === 1 ? "failure" : "failures"}. ${j.last_error}`
      ),
    ],
  }));

// ── Journeys added in the email audit (decisions.md) ────────────────

/** An event that is canceled, or moved to another day, time or place. */
export const eventChanged = (
  lang: Lang,
  e: EventInfo,
  change: "canceled" | "moved",
  app: string
) =>
  build(lang, (l) =>
    change === "canceled"
      ? {
          action: account(app, l, MY_CALENDAR),
          heading:
            l === "ar" ? `أُلغيت: ${title(e, l)}` : `Canceled: ${title(e, l)}`,
          paragraphs: [
            l === "ar"
              ? `لن تُقام ${title(e, l)} في ${when(e.starts_at, l)}. ألغينا حجزك، ولا شيء عليك أن تفعله.`
              : `${title(e, l)} on ${when(e.starts_at, l)} won't take place. Your booking is canceled; there's nothing you need to do.`,
            l === "ar"
              ? "نأسف لذلك. ما يجري بعدها في «الفعاليات» في حسابك وعلى الموقع."
              : "We're sorry. What's coming up next is under Events, in your account and on the site.",
          ],
        }
      : {
          action: account(app, l, MY_CALENDAR),
          heading:
            l === "ar"
              ? `تغيّر موعد: ${title(e, l)}`
              : `Changed: ${title(e, l)}`,
          paragraphs: [
            l === "ar"
              ? "تغيّر يوم الفعالية أو وقتها أو مكانها. هذا موعدها الآن:"
              : "The day, time or place has changed. This is when and where it is now:",
            ...eventLines(e, l),
            l === "ar"
              ? "مكانك محفوظ. إن لم يعد الموعد يناسبك، فتنازل عنه في «الفعاليات» في حسابك ليأخذه غيرك."
              : "Your place is kept. If the new time doesn't suit you, give it back under Events in your account so someone else can have it.",
          ],
        }
  );

/** The applicant: the application to partner has arrived. */
export const applicationReceived = (lang: Lang, partner: string, app: string) =>
  build(lang, (l) => ({
    action: account(app, l, "/partners/apply"),
    heading:
      l === "ar" ? `وصلنا طلب ${partner}` : `We have ${partner}'s application`,
    paragraphs: [
      l === "ar"
        ? "شكرًا لطلبك الشراكة مع الجمعية العراقية للفنون والآداب. تقرأ «الشراكات» الطلب، ثم يصوّت عليه مجلس الجمعية في اجتماعه."
        : "Thank you for applying to partner with the Iraqi Society of Arts and Letters. Partnerships reads the application, and the Society’s Board votes on it at its meeting.",
      l === "ar"
        ? "سنكتب إليك حين يُتّخذ القرار. ويمكنك رؤية الطلب في أي وقت من الرابط أدناه."
        : "We'll write to you when it's decided. You can see the application at any time from the link below.",
    ],
  }));

/** The applicant: the Board approved the partnership, or it is not taken forward. */
export const applicationDecided = (
  lang: Lang,
  partner: string,
  approved: boolean,
  app: string
) =>
  build(lang, (l) =>
    approved
      ? {
          action: {
            href: `${app}${localizedPath(l, "/partners/dashboard")}`,
            label:
              l === "ar" ? "افتح لوحة الشريك" : "Open the partner dashboard",
          },
          heading:
            l === "ar"
              ? `${partner} شريك للجمعية`
              : `${partner} is a partner of the Society`,
          paragraphs: [
            l === "ar"
              ? "وافق مجلس الجمعية على الشراكة. لوحة الشريك مفتوحة لك الآن: الملف والمذكرة، والفريق والضيوف."
              : "The Society’s Board has approved the partnership. Your partner dashboard is open: the profile and memorandum, and your team and guests.",
          ],
        }
      : {
          heading:
            l === "ar"
              ? `بشأن طلب ${partner}`
              : `About ${partner}'s application`,
          paragraphs: [
            l === "ar"
              ? "شكرًا لاهتمامك. لا تستطيع الجمعية المضيّ في هذه الشراكة الآن."
              : "Thank you for your interest. The Society can't take this partnership forward now.",
            l === "ar"
              ? "إن أردت الحديث في الأمر، فردّ على هذه الرسالة."
              : "If you'd like to talk about it, reply to this email.",
          ],
        }
  );

const partnerDashboard = (
  app: string,
  l: Lang,
  path = "/partners/dashboard"
) => ({
  href: `${app}${localizedPath(l, path)}`,
  label: l === "ar" ? "افتح لوحة الشريك" : "Open the partner dashboard",
});

/**
 * For the Primary Contact: someone at the partner's own domain asks to join
 * its team (decisions.md, Partners).
 */
/**
 * The Society changed a partner's logo on its listing (decisions.md,
 * Partners): to the Lead (or the applicant), so the partner knows; a
 * logo the partner prefers can be sent from the dashboard.
 */
export const partnerLogoChanged = (lang: Lang, partner: string, app: string) =>
  build(lang, (l) => ({
    action: partnerDashboard(app, l),
    heading:
      l === "ar"
        ? `تغيّر شعار ${partner} في الموقع`
        : `${partner}’s logo changed on the site`,
    paragraphs: [
      l === "ar"
        ? "غيّر قسم الشراكات في الجمعية الشعار الظاهر في قائمتكم. إن فضّلتم شعارًا آخر، فأرسلوه من لوحة الشريك وسنوافق عليه."
        : "The Society’s Partnerships changed the logo shown on your listing. If you’d rather use another, send it from the partner dashboard and we’ll approve it.",
    ],
  }));

export const joinRequested = (
  lang: Lang,
  partner: string,
  person: { email: string; name: string | null },
  app: string
) =>
  build(lang, (l) => ({
    action: partnerDashboard(app, l, "/partners/dashboard/team"),
    heading:
      l === "ar"
        ? `طلب للانضمام إلى فريق ${partner}`
        : `A request to join ${partner}’s team`,
    paragraphs: [
      l === "ar"
        ? `${person.name ? `${person.name} (⁦${person.email}⁩)` : `⁦${person.email}⁩`} سجّل بعنوان مؤسستكم ويطلب الانضمام إلى فريق ${partner} في لوحة الشريك.`
        : `${person.name ? `${person.name} (${person.email})` : person.email} signed up with your organization’s address and asks to join ${partner}’s team on the partner dashboard.`,
      l === "ar"
        ? "وافق على الطلب أو ارفضه في تبويب «الفريق». لا ينضم أحد إلا بموافقتك."
        : "Approve or decline on the Team tab. Nobody joins without you.",
    ],
  }));

/** The Lead's answer to a request to join the team. */
export const joinDecided = (
  lang: Lang,
  partner: string,
  approved: boolean,
  app: string
) =>
  build(lang, (l) =>
    approved
      ? {
          action: partnerDashboard(app, l),
          heading:
            l === "ar"
              ? `أنت الآن في فريق ${partner}`
              : `You’re on ${partner}’s team`,
          paragraphs: [
            l === "ar"
              ? "وافقت جهة الاتصال الرئيسية على طلبك. لوحة الشريك مفتوحة لك الآن: فعاليات الشريك وقائمة مهامه وضيوفه."
              : "The Primary Contact approved your request. The partner dashboard is open to you: the partner’s events, checklist and guests.",
          ],
        }
      : {
          action: account(app, l),
          heading:
            l === "ar"
              ? `بشأن طلبك الانضمام إلى فريق ${partner}`
              : `About your request to join ${partner}’s team`,
          paragraphs: [
            l === "ar"
              ? "لم توافق جهة الاتصال الرئيسية على الطلب، فبقي حسابك كما هو. إن ظننت أن في الأمر خطأ، فاسأل جهة الاتصال الرئيسية في مؤسستك."
              : "The Primary Contact didn’t approve the request, so your account stays as it is. If you think this is a mistake, ask the Primary Contact at your organization.",
          ],
        }
  );

export interface ElectionInfo {
  nominations_close_at: string;
  nominations_open_at: string;
  title_ar: string;
  title_en: string;
  voting_closes_at: string;
  voting_opens_at: string;
}

const ELECTION_LINES: Record<
  "notice" | "voting" | "published",
  (l: Lang, e: ElectionInfo) => { heading: string; paragraphs: string[] }
> = {
  notice: (l, e) =>
    l === "ar"
      ? {
          heading: "إشعار انتخابات",
          paragraphs: [
            `الترشيح من ${when(e.nominations_open_at, l)} حتى ${when(e.nominations_close_at, l)}، والتصويت من ${when(e.voting_opens_at, l)} حتى ${when(e.voting_closes_at, l)}.`,
            "تترشّح لمقعد من صفحة «الجمعية» حين يُفتح الترشيح. ويصوّت من في سجل الناخبين اليوم.",
          ],
        }
      : {
          heading: "Election notice",
          paragraphs: [
            `Nominations run from ${when(e.nominations_open_at, l)} to ${when(e.nominations_close_at, l)}, and voting from ${when(e.voting_opens_at, l)} to ${when(e.voting_closes_at, l)}.`,
            "Stand for a seat from Society once nominations open. Everyone on today's register of voters votes.",
          ],
        },
  published: (l) =>
    l === "ar"
      ? {
          heading: "النتائج",
          paragraphs: [
            "نُشرت نتائج الانتخابات في صفحة «الجمعية». شكرًا لكل من ترشّح وصوّت.",
          ],
        }
      : {
          heading: "The results",
          paragraphs: [
            "The results are published on Society. Thank you to everyone who stood and voted.",
          ],
        },
  voting: (l, e) =>
    l === "ar"
      ? {
          heading: "بدأ التصويت",
          paragraphs: [
            `رتّب المرشحين في صفحة «الجمعية» حتى ${when(e.voting_closes_at, l)}. اقتراعك سرّي.`,
          ],
        }
      : {
          heading: "Voting is open",
          paragraphs: [
            `Rank the candidates on Society by ${when(e.voting_closes_at, l)}. Your ballot is secret.`,
          ],
        },
};

/** The notice to every member, voting open, and the results. */
export const electionStage = (
  lang: Lang,
  e: ElectionInfo,
  stage: "notice" | "voting" | "published",
  app: string
) =>
  build(lang, (l) => {
    const name = pick(l, e.title_ar, e.title_en);
    const lines = ELECTION_LINES[stage](l, e);
    return {
      action: account(app, l, "/account/elections"),
      heading: `${lines.heading}: ${name}`,
      paragraphs: lines.paragraphs,
    };
  });

const CANDIDACY: Record<
  "approved" | "declined",
  Record<Lang, [string, string]>
> = {
  approved: {
    ar: [
      "أنت مرشّح",
      "قبلت لجنة الانتخابات ترشّحك، ويظهر بيانك للناخبين في صفحة «الجمعية». بالتوفيق.",
    ],
    en: [
      "You're on the ballot",
      "The Elections Committee approved your nomination, and your statement is on Society for the voters. Good luck.",
    ],
  },
  declined: {
    ar: [
      "بشأن ترشّحك",
      "لم تقبل لجنة الانتخابات ترشّحك لهذا المقعد. إن كان لديك سؤال، فردّ على هذه الرسالة.",
    ],
    en: [
      "About your nomination",
      "The Elections Committee didn't approve your nomination for this seat. If you have a question, reply to this email.",
    ],
  },
};

export interface PetitionInfo {
  /** "the AUIB Chapter" / «فرع الجامعة الأمريكية في بغداد». */
  chapter_ar: string;
  chapter_en: string;
  slug: string;
}

export type PetitionSeat = "chair" | "vice_chair" | "secretary" | "adviser";

const PETITION_SEATS: Record<PetitionSeat, Record<Lang, string>> = {
  adviser: { ar: "المستشار من أعضاء هيئة التدريس", en: "faculty adviser" },
  chair: { ar: "رئيس الفرع", en: "Chair" },
  secretary: { ar: "أمين سر الفرع", en: "secretary" },
  vice_chair: { ar: "نائب رئيس الفرع", en: "vice chair" },
};

/** The petition's own page, in the person's account. */
const petitionPage = (base: string, l: Lang, slug: string) => ({
  href: `${base}${localizedPath(l, `/chapters/${slug}/petition`)}`,
  label: l === "ar" ? "افتح العريضة" : "Open the petition",
});

/**
 * A chapter petition names a person to a seat (decisions.md, Chapters;
 * ISAL-CHP-01, 4.1): read it and accept on its page.
 */
export const petitionNamed = (
  lang: Lang,
  petition: PetitionInfo,
  seat: PetitionSeat,
  app: string
) =>
  build(lang, (l) => {
    const chapter = pick(l, petition.chapter_ar, petition.chapter_en);
    const role = PETITION_SEATS[seat][l];
    const officer = seat !== "adviser";
    if (l === "ar") {
      return {
        action: petitionPage(app, l, petition.slug),
        heading: `سُمّيت في عريضة تأسيس ${chapter}`,
        paragraphs: [
          `تسمّيك العريضة لمقعد «${role}». اقرأها، واقبل في صفحتها إن وافقت.`,
          officer
            ? "تُفتح العريضة لتأييد الأعضاء متى قبل المسؤولون الثلاثة."
            : "يرسلها نائب الرئيس إلى مجلس الإدارة متى اكتمل تأييدها وقبول كل من تسمّيهم.",
        ],
      };
    }
    return {
      action: petitionPage(app, l, petition.slug),
      heading: `You’re named in the petition to charter ${chapter}`,
      paragraphs: [
        `The petition names you as its ${role}. Read it, and accept on its page if you agree.`,
        officer
          ? "It opens for Members’ support once the three officers have accepted."
          : "The Vice President sends it to the Board once it has its supporters and every acceptance.",
      ],
    };
  });

/**
 * The petition is with the Board ("petition received", decisions.md,
 * Channels and email): to each supporter and each person it names.
 */
export const petitionSent = (
  lang: Lang,
  petition: PetitionInfo,
  supporters: number,
  app: string
) =>
  build(lang, (l) => {
    const chapter = pick(l, petition.chapter_ar, petition.chapter_en);
    const count = String(supporters);
    return l === "ar"
      ? {
          action: petitionPage(app, l, petition.slug),
          heading: `عريضة تأسيس ${chapter} لدى مجلس الإدارة`,
          paragraphs: [
            `أرسلها نائب الرئيس إلى مجلس الإدارة بتأييد ${count} من الأعضاء، ليصوّت المجلس على تأسيس الفرع. شكرًا لك.`,
          ],
        }
      : {
          action: petitionPage(app, l, petition.slug),
          heading: `The petition to charter ${chapter} is with the Board`,
          paragraphs: [
            `The Vice President sent it to the Board with the support of ${count} Members, for the Board’s vote on the charter. Thank you.`,
          ],
        };
  });

/** A nominee's receipt: the nomination is with the Elections Committee. */
export const candidacyReceived = (
  lang: Lang,
  seat: { title_ar: string; title_en: string },
  app: string
) =>
  build(lang, (l) => ({
    action: account(app, l, "/account/elections"),
    heading:
      l === "ar"
        ? `وصل ترشّحك: ${pick(l, seat.title_ar, seat.title_en)}`
        : `Your nomination is in: ${pick(l, seat.title_ar, seat.title_en)}`,
    paragraphs: [
      l === "ar"
        ? "تراجعه لجنة الانتخابات وتردّ عليك بالبريد. تجد ترشّحك وحالته في صفحة الانتخابات في حسابك."
        : "The Elections Committee reviews it and answers you by email. Your nomination and where it stands are on Elections in your account.",
    ],
  }));

/**
 * A request for non-voting membership (decisions.md, Members), received:
 * the Director of Membership answers by email.
 */
export const associateRequestReceived = (lang: Lang) =>
  build(lang, (l) => ({
    heading:
      l === "ar"
        ? "وصل طلب العضوية بلا تصويت"
        : "Your request for non-voting membership is in",
    paragraphs: [
      l === "ar"
        ? "يراجعه مدير العضوية، ويصلك الردّ بالبريد خلال يومي عمل. إن قُبل، تصلك دعوة لإنشاء حسابك."
        : "The Director of Membership reviews it and answers by email within two working days. If it is approved, an invitation to create your account follows.",
    ],
  }));

/** A nominee: the Elections Committee's answer. */
export const candidacyDecided = (
  lang: Lang,
  seat: { title_ar: string; title_en: string },
  approved: boolean,
  app: string
) =>
  build(lang, (l) => {
    const lines = CANDIDACY[approved ? "approved" : "declined"][l];
    return {
      action: account(app, l, "/account/elections"),
      heading: `${lines[0]}: ${pick(l, seat.title_ar, seat.title_en)}`,
      paragraphs: [lines[1]],
    };
  });

/**
 * A Mutanabbi Prize certificate, signed by both and issued (a Qalam
 * student has no account: the Qalam Coordinator hands theirs over).
 */
export const certificateIssued = (
  lang: Lang,
  what: string,
  certificateId: string,
  app: string
) =>
  build(lang, (l) => ({
    action: {
      href: `${app}${localizedPath(l, `/account/documents/certificates/${certificateId}`)}`,
      label: l === "ar" ? "افتح الشهادة" : "Open the certificate",
    },
    heading: l === "ar" ? "شهادتك جاهزة" : "Your certificate is ready",
    paragraphs: [
      ...(what ? [what] : []),
      l === "ar"
        ? "وقّعها رئيس التحرير ورئيس الجمعية. تجدها في «السجل»، ويمكن لأي أحد التحقق منها برمزها."
        : "The Editor-in-Chief and the President have signed it. It’s on your Record, and anyone can check it with its code.",
    ],
  }));

/** A service letter (service-letter), written and signed for its holder. */
export const serviceLetterWritten = (
  lang: Lang,
  role: string,
  letterId: string,
  app: string
) =>
  build(lang, (l) => ({
    action: {
      href: `${app}${localizedPath(l, `/account/documents/letters/${letterId}`)}`,
      label: l === "ar" ? "افتح الرسالة" : "Open the letter",
    },
    heading: l === "ar" ? "رسالة خدمتك جاهزة" : "Your service letter is ready",
    paragraphs: [
      role,
      l === "ar"
        ? "تجدها في «السجل»، ويمكن لأي أحد التحقق منها برمزها. اطبعها من المتصفح متى احتجت إليها."
        : "It’s on your Record, and anyone can check it with its code. Print it from your browser whenever you need it.",
    ],
  }));

/**
 * The signer's copy of a form signed on the site (decisions §11, E-SIGN and
 * UETA): what was signed, by whom, when, and its fingerprint.
 */
interface SignedCopy {
  answers: { label: string; value: string }[];
  fingerprint: string;
  /** A copy for someone the link names (the teacher, for Qalam). */
  forSomeoneElse?: boolean;
  /** The signing's record number, AGR-<year>-<four digits>. */
  reference?: string | null;
  signedAt: string;
  signer: string;
  title: string;
  url: string | null;
  /** Where anyone can check it (/verify/<code>). */
  verifyUrl?: string | null;
}

const signedLine = (form: SignedCopy, l: Lang) => {
  const at = when(form.signedAt, l);
  if (form.forSomeoneElse) {
    return l === "ar"
      ? `وقّع ${form.signer} ${form.title} في ${at}. هذه نسختك منه.`
      : `${form.signer} signed ${form.title} on ${at}. This is your copy.`;
  }
  return l === "ar"
    ? `وقّعتَ ${form.title} باسم ${form.signer} في ${at}. يحتفظ الموقع بالنسخة الموقّعة، وهذه نسختك.`
    : `You signed ${form.title} as ${form.signer} on ${at}. The site keeps the signed copy; this one is yours.`;
};

const signedHeading = (form: SignedCopy, l: Lang) => {
  if (form.forSomeoneElse) {
    return l === "ar"
      ? `نسخة موقّعة: ${form.title}`
      : `A signed copy: ${form.title}`;
  }
  return l === "ar"
    ? `نسختك الموقّعة: ${form.title}`
    : `Your signed copy: ${form.title}`;
};

/** The record number, the check link and the fingerprint. */
const signedProof = (form: SignedCopy, l: Lang) => [
  ...(form.reference
    ? [
        l === "ar"
          ? `رقم السجل: ${form.reference}`
          : `Record number: ${form.reference}`,
      ]
    : []),
  ...(form.verifyUrl
    ? [
        l === "ar"
          ? `يتحقق منه أي شخص عبر ⁦${form.verifyUrl}⁩`
          : `Anyone can check it at ${form.verifyUrl}`,
      ]
    : []),
  l === "ar"
    ? `البصمة (SHA-256): ${form.fingerprint}`
    : `Fingerprint (SHA-256): ${form.fingerprint}`,
];

/**
 * The copy of a signed agreement or consent: to the signer, or to someone
 * the link names (the teacher, for Qalam), with its record number and the
 * link where anyone can check it.
 */
export const formSignedCopy = (lang: Lang, form: SignedCopy) =>
  build(lang, (l) => ({
    ...(form.url
      ? {
          action: {
            href: form.url,
            label: l === "ar" ? "افتح النسخة الموقّعة" : "Open the signed copy",
          },
        }
      : {}),
    heading: signedHeading(form, l),
    lists: form.answers.length
      ? [
          {
            items: form.answers.map((a) => ({ meta: a.value, title: a.label })),
            title: l === "ar" ? "ما وقّعته" : "What you signed",
          },
        ]
      : [],
    paragraphs: [signedLine(form, l), ...signedProof(form, l)],
  }));

/**
 * A single-use link to sign an agreement or consent without an account,
 * sent to the person who signs it (a parent's consent, a media release).
 */
export const formLink = (lang: Lang, link: { title: string; url: string }) =>
  build(lang, (l) => ({
    action: {
      href: link.url,
      label: l === "ar" ? "افتح لتوقّع" : "Open to sign",
    },
    heading:
      l === "ar"
        ? `رابط للتوقيع: ${link.title}`
        : `A link to sign: ${link.title}`,
    paragraphs: [
      l === "ar"
        ? `هذا الرابط لك لتوقّع ${link.title}. يعمل مرة واحدة خلال 14 يومًا، ولا يحتاج إلى حساب.`
        : `This link is for you to sign ${link.title}. It works once, within 14 days, and needs no account.`,
    ],
  }));

/** What each kind of request is called in its updates, by its name. */
const REQUEST_NAMES: Record<string, Record<Lang, string>> = {
  concern: { ar: "ما رفعته من قلق", en: "your concern" },
  "event-pitch": { ar: "مقترح الفعالية", en: "your event pitch" },
  "members-meeting-motion": {
    ar: "مقترحك لاجتماع الأعضاء",
    en: "your motion for a members’ meeting",
  },
};

/**
 * A submission, received (decisions.md, Documents and forms): one email at
 * once, with its record number; later changes go in the daily update.
 */
export const formReceived = (
  lang: Lang,
  formKey: string,
  reference: string | null,
  requestId: string,
  app: string
) =>
  build(lang, (l) => {
    const thing = (REQUEST_NAMES[formKey] ?? {
      ar: "طلبك",
      en: "your request",
    })[l];
    return {
      action: account(app, l, `/account/requests/${requestId}`),
      heading: l === "ar" ? `استلمنا ${thing}` : `We received ${thing}`,
      paragraphs: [
        ...(reference
          ? [
              l === "ar"
                ? `رقم السجل: ${reference}.`
                : `Record number: ${reference}.`,
            ]
          : []),
        l === "ar"
          ? "ترى حاله في حسابك متى شئت، وتصلك تحديثاته في رسالتك اليومية."
          : "You can see where it stands in your account at any time; its updates come in your daily update.",
      ],
    };
  });

/** One line of the daily update: what changed and where to see it. */
export interface DailyItem {
  readonly href?: string | null;
  readonly line: string;
}

/**
 * The daily update (decisions.md, Documents and forms): the day's changes
 * to the person's applications and submissions, in one email.
 */
export const dailyUpdate = (
  lang: Lang,
  items: readonly DailyItem[],
  app: string
) =>
  build(lang, (l) => ({
    action: account(app, l),
    heading: l === "ar" ? "تحديثات اليوم" : "Today’s updates",
    lists: [
      {
        items: items.map((item) => ({
          href: item.href ?? `${app}${localizedPath(l, "/account")}`,
          title: item.line,
        })),
        title:
          l === "ar"
            ? "ما تغيّر في طلباتك ومشاركاتك"
            : "What changed in your applications and submissions",
      },
    ],
    paragraphs: [
      l === "ar"
        ? "تصلك هذه الرسالة مرة في اليوم حين يتغيّر شيء. يمكنك إيقافها من الإعدادات، فكل شيء يبقى في حسابك."
        : "This comes once a day when something changes. You can turn it off in Settings; everything stays in your account.",
    ],
  }));

/** A concern, a motion or a pitch: taken up, then closed. */
export const requestUpdated = (
  lang: Lang,
  formKey: string,
  status: "acknowledged" | "closed",
  requestId: string,
  app: string
) =>
  build(lang, (l) => {
    const thing = (REQUEST_NAMES[formKey] ?? {
      ar: "طلبك",
      en: "your request",
    })[l];
    const action = account(app, l, `/account/requests/${requestId}`);
    if (status === "closed") {
      return {
        action,
        heading: l === "ar" ? `أُغلق ${thing}` : `We've closed ${thing}`,
        paragraphs: [
          l === "ar"
            ? "انتهى العمل عليه، وما آل إليه في صفحته. شكرًا لأنك كتبت إلينا."
            : "The work on it is done, and the outcome is on its page. Thank you for writing to us.",
        ],
      };
    }
    return {
      action,
      heading: l === "ar" ? `وصلنا ${thing}` : `We have ${thing}`,
      paragraphs: [
        l === "ar"
          ? "استلمه المسؤول عنه وبدأ العمل عليه. سنكتب إليك حين يُغلق، وترى حاله في صفحته متى شئت."
          : "The officer who handles it has taken it up. We'll write when it's closed, and you can see where it stands on its page at any time.",
      ],
    };
  });

const REMOVAL_DONE: Record<
  "removed" | "closed",
  Record<Lang, [string, string, string]>
> = {
  closed: {
    ar: [
      "أغلقنا طلب الحذف",
      "راجعنا طلبك وأغلقناه.",
      "إن كان لديك سؤال، فردّ على هذه الرسالة.",
    ],
    en: [
      "We've closed your removal request",
      "We've looked at your request and closed it.",
      "If you have a question, reply to this email.",
    ],
  },
  removed: {
    ar: [
      "حُذف المحتوى",
      "حذفنا ما طلبت حذفه من صفحاتنا وقنواتنا، كما وعدنا.",
      "إن بقي شيء، فردّ على هذه الرسالة.",
    ],
    en: [
      "It has been taken down",
      "We've taken down what you asked, from our pages and channels, as promised.",
      "If anything is still up, reply to this email.",
    ],
  },
};

/** The requester: their removal request is done. */
export const removalDone = (
  lang: Lang,
  outcome: "removed" | "declined" | "closed",
  note: string | null
) =>
  build(lang, (l) => {
    const lines = REMOVAL_DONE[outcome === "removed" ? "removed" : "closed"][l];
    return {
      heading: lines[0],
      paragraphs: [lines[1], ...(note ? [note] : []), lines[2]],
    };
  });

const REPLY_LINES: Record<
  ApplicationStep,
  Record<Lang, { body: (time: string | null) => string; heading: string }>
> = {
  accepted: {
    ar: {
      body: () =>
        "قبلتَ العرض. يُعيَّن المدير بعد قرار اللجنة التنفيذية وتأكيد شؤون الطلبة أهليته، وسنكتب إليك حينها.",
      heading: "قبلتَ",
    },
    en: {
      body: () =>
        "You accepted. A director is appointed once the Executive Committee has resolved and Student Life has confirmed eligibility; we'll write to you then.",
      heading: "You accepted",
    },
  },
  not_picked: {
    ar: {
      body: () =>
        "اختير غيرك لهذا الدور هذه المرة. شكرًا لتقدّمك؛ تُنشر أدوار جديدة في «شارك معنا» طوال العام. يُحذف طلبك بعد 12 شهرًا.",
      heading: "بشأن",
    },
    en: {
      body: () =>
        "Someone else was chosen for this role this time. Thank you for applying; new roles open on Get involved all year. Your application is deleted after 12 months.",
      heading: "About",
    },
  },
  offered: {
    ar: {
      body: () =>
        "الدور لك إن أردته. اقبله أو اعتذر عنه من «طلباتك» في حسابك خلال 7 أيام.",
      heading: "عرض",
    },
    en: {
      body: () =>
        "The role is yours if you'd like it. Accept or decline it from Your applications in your account within 7 days.",
      heading: "An offer",
    },
  },
  received: {
    ar: {
      body: () =>
        "وصل طلبك. يقرؤه المقعد الذي يوظّف لهذا الدور مع مراجع ثان، وترى حالته في «طلباتك» في حسابك. يمكنك سحبه من هناك متى شئت.",
      heading: "وصل طلبك",
    },
    en: {
      body: () =>
        "Your application arrived. The seat hiring for this role reads it with a second reviewer, and you can follow it, or withdraw it, from Your applications in your account.",
      heading: "Application received",
    },
  },
  talking: {
    ar: {
      body: (time) =>
        time
          ? `يودّ فريق هذا الدور مقابلتك يوم ${time}. إن لم يناسبك الموعد، فردّ على هذه الرسالة.`
          : "يودّ فريق هذا الدور مقابلتك، وسيتواصل معك لتحديد موعد.",
      heading: "مقابلة",
    },
    en: {
      body: (time) =>
        time
          ? `The team hiring for this role would like to interview you on ${time}. If the time doesn't suit you, reply to this email.`
          : "The team hiring for this role would like to interview you and will be in touch to set a time.",
      heading: "An interview",
    },
  },
};

export type ApplicationStep =
  | "accepted"
  | "not_picked"
  | "offered"
  | "received"
  | "talking";

/** An application on Get involved: each step the applicant hears of (decisions.md, Get involved and roles). */
export const replyUpdate = (
  lang: Lang,
  role: string,
  status: ApplicationStep,
  talkAt: string | null,
  app: string
) =>
  build(lang, (l) => {
    const lines = REPLY_LINES[status][l];
    return {
      action: account(app, l, "/account/applications"),
      heading: `${lines.heading}: ${role}`,
      paragraphs: [lines.body(talkAt ? when(talkAt, l) : null)],
    };
  });

export interface AuditionInfo {
  ends_at: string;
  location_ar: string | null;
  location_en: string | null;
  prepare_ar: string | null;
  prepare_en: string | null;
  production_ar: string;
  production_en: string;
  starts_at: string;
}

const AUDITION_BOOKED = {
  ar: {
    cancel: "إن تغيّرت خططك، فألغِ موعدك من صفحة تجارب الأداء ليأخذه غيرك.",
    heading: "موعد تجربة أدائك",
    prepare: "ما تحضّره:",
  },
  en: {
    cancel:
      "If your plans change, cancel from Auditions so someone else can take the time.",
    heading: "Your audition",
    prepare: "To prepare:",
  },
} as const;

const AUDITION_LINES: Record<
  "called_back" | "cast" | "not_cast",
  (l: Lang, play: string) => [string, string]
> = {
  called_back: (l, play) =>
    l === "ar"
      ? [
          `استدعاء ثان: ${play}`,
          "تودّ الفرقة رؤيتك مرة أخرى. ستتواصل معك لتحديد الموعد.",
        ]
      : [
          `A callback: ${play}`,
          "The Company would like to see you again and will be in touch about the time.",
        ],
  cast: (l, play) =>
    l === "ar"
      ? [`أنت ضمن فريق ${play}`, "مبارك. ستتواصل معك الفرقة بمواعيد التمارين."]
      : [
          `You're cast in ${play}`,
          "Congratulations. The Company will be in touch with the rehearsal times.",
        ],
  not_cast: (l, play) =>
    l === "ar"
      ? [
          `بشأن ${play}`,
          "شكرًا لتجربة أدائك. لم يُختر لك دور هذه المرة؛ تُعلن تجارب الأداء القادمة في «شارك».",
        ]
      : [
          `About ${play}`,
          "Thank you for auditioning. There isn't a part for you this time; the next auditions are on Get involved.",
        ],
};

/** An audition time booked, and the Company's answer. */
export const auditionUpdate = (
  lang: Lang,
  a: AuditionInfo,
  status: "signed_up" | "called_back" | "cast" | "not_cast",
  app: string
) =>
  build(lang, (l) => {
    const play = pick(l, a.production_ar, a.production_en);
    const action = account(app, l, "/company/auditions");
    if (status !== "signed_up") {
      const [heading, body] = AUDITION_LINES[status](l, play);
      return { action, heading, paragraphs: [body] };
    }
    const where = pick(l, a.location_ar ?? "", a.location_en ?? "");
    const prepare = pick(l, a.prepare_ar ?? "", a.prepare_en ?? "");
    const booked = AUDITION_BOOKED[l];
    return {
      action,
      heading: `${booked.heading}: ${play}`,
      paragraphs: [
        when(a.starts_at, l),
        ...(where ? [where] : []),
        ...(prepare ? [`${booked.prepare} ${prepare}`] : []),
        booked.cancel,
      ],
    };
  });

const ROLE_LINES = {
  ar: {
    heading: "دورك الجديد",
    notion: "سيدعوك أمين السر إلى مساحة الفريق على ⁦Notion⁩ بعنوانك في الجامعة.",
    starts: "يبدأ الآن. ما يحتاجه منك في الديوان.",
    team: "دليل الضباط وقوالب العمل في مساحة الفريق على Notion، ويصلك جديد الفريق في مجموعة الديوان على Telegram.",
    twoStep:
      "يتطلب هذا الدور خطوة ثانية لتسجيل الدخول: اضبط تطبيق المصادقة عند دخولك القادم إلى الديوان، واحفظ رموز الاسترداد.",
    until: (date: string) =>
      `يبدأ الآن ويستمر حتى ${date}. ما يحتاجه منك في الديوان.`,
  },
  en: {
    heading: "Your new role",
    notion:
      "The Secretary will invite you to the team’s Notion by your AUIB email.",
    starts: "It starts now. What it needs from you is in the Diwan.",
    team: "The officer handbook and templates are in the team's Notion, and the team's news comes through the Diwan group on Telegram.",
    twoStep:
      "This role needs two-step sign-in: set up your authenticator app the next time you open the Diwan, and save your recovery codes.",
    until: (date: string) =>
      `It starts now and runs until ${date}. What it needs from you is in the Diwan.`,
  },
} as const;

/**
 * A new role: what it opens, and two-step sign-in first if it needs it.
 * A role that opens the team's Notion says the Secretary will invite them
 * by name (decisions.md, Notion): there is no shared link.
 */
export const roleAssigned = (
  lang: Lang,
  role: { ends_at: string | null; name_ar: string; name_en: string },
  twoStep: boolean,
  app: string,
  inNotion = false
) =>
  build(lang, (l) => {
    const lines = ROLE_LINES[l];
    return {
      action: diwan(app, l),
      heading: `${lines.heading}: ${pick(l, role.name_ar, role.name_en)}`,
      paragraphs: [
        role.ends_at
          ? lines.until(formatLongDate(role.ends_at, l))
          : lines.starts,
        ...(twoStep ? [lines.twoStep] : []),
        lines.team,
        ...(inNotion ? [lines.notion] : []),
      ],
    };
  });

/** The end of the welcome: the member's first pledge is made. */
/**
 * To a parent, after their consent (decisions.md, Members: Parents): their
 * guest account shows the child's consents and withdraws them. A new
 * account sets its password with "Forgot your password?".
 */
const SIGN_IN: Record<"existing" | "new", Record<Lang, string>> = {
  existing: {
    ar: "ادخل بعنوانك وكلمة مرورك المعتادة.",
    en: "Sign in with your address and your usual password.",
  },
  new: {
    ar: "اختر كلمة مرور لعنوانك هذا، ثم ادخل.",
    en: "Choose a password for this address, then sign in.",
  },
};

export const parentAccount = (
  lang: Lang,
  existing: boolean,
  app: string,
  qalam = false
) =>
  build(lang, (l) => ({
    action: existing
      ? account(app, l)
      : {
          href: `${app}${localizedPath(l, "/forgot-password")}`,
          label: l === "ar" ? "اختر كلمة مرور" : "Choose a password",
        },
    heading:
      l === "ar"
        ? "شكرًا لموافقتك، وهذا حسابك"
        : "Thank you for your consent; here is your account",
    paragraphs: [
      l === "ar"
        ? "صار لك حساب ضيف في الجمعية العراقية للفنون والآداب، يعرض الموافقات التي وقّعتها لابنك أو ابنتك، ويتيح لك سحب أي منها متى شئت."
        : "You now have a guest account with the Iraqi Society of Arts and Letters. It shows the consents you signed for your child and lets you withdraw any of them at any time.",
      ...(qalam
        ? [
            l === "ar"
              ? "وصار لابنك أو ابنتك حساب ضيف في «قلم» بالعنوان الذي كتبته، يدخل إليه باختيار كلمة مرور. نتواصل مع الطلبة عبر المعلم وحده، وقد وصلته نسخة من موافقتك."
              : "Your child now has a guest account for Qalam at the address you gave; they sign in by choosing a password. We reach students only through their teacher, who has a copy of your consent.",
          ]
        : []),
      SIGN_IN[existing ? "existing" : "new"][l],
    ],
  }));

/**
 * To a member the Board removed from membership (decisions.md,
 * Governance): plain, with where to ask. The account stays.
 */
export const membershipRemoved = (lang: Lang, app: string) =>
  build(lang, (l) => ({
    action: account(app, l),
    heading:
      l === "ar"
        ? "أُسقطت عضويتك في الجمعية"
        : "Your membership of the Society has ended",
    paragraphs: [
      l === "ar"
        ? "صوّت المجلس على إسقاط عضويتك بعد الإخطار والاستماع، ووافق على ذلك مسؤولان. انتهت عضويتك وأي دور كنت تشغله اليوم."
        : "The Board voted to remove you from membership after notice and a hearing, and two officers recorded it. Your membership and any role you held ended today.",
      l === "ar"
        ? "يبقى حسابك وسجلّك. لأي سؤال أو اعتراض، اكتب إلى ⁦hello@auibsal.org⁩."
        : "Your account and your record stay. For any question or appeal, write to hello@auibsal.org.",
    ],
  }));

export const welcome = (lang: Lang, app: string) =>
  build(lang, (l) => {
    const link = (path: string) => `${app}${localizedPath(l, path)}`;
    return {
      action: account(app, l),
      heading:
        l === "ar"
          ? "أهلًا بك في الجمعية العراقية للفنون والآداب"
          : "Welcome to the Iraqi Society of Arts and Letters",
      lists: [
        {
          items: [
            {
              href: link("/events"),
              title:
                l === "ar"
                  ? "الفعاليات: أمسيات القراءة، ونقاشات الكتب، وورش الكتابة، وغيرها"
                  : "Events: readings, book discussions, writing workshops and more",
            },
            {
              href: link("/qirtas/editions/open"),
              title:
                l === "ar"
                  ? "أرسل عملك إلى قرطاس: الدعوات المفتوحة الآن"
                  : "Send your work to Qirtas: the calls open now",
            },
            {
              href: link("/get-involved"),
              title:
                l === "ar"
                  ? "شارك معنا: الأدوار وفرق الفعاليات وتجارب الأداء"
                  : "Get involved: roles, event teams and auditions",
            },
            {
              href: "https://t.me/auibsal_bot",
              title:
                l === "ar"
                  ? "هدهد على Telegram: يدخلك مجموعة الأعضاء"
                  : "Hudhud on Telegram: lets you into the members’ group",
            },
          ],
          title: l === "ar" ? "من أين تبدأ" : "Where to start",
        },
      ],
      paragraphs: [
        l === "ar"
          ? "أنت عضو الآن. بطاقتك الحيّة في «حسابك»: تُظهرها عند الباب ليتحقق من عضويتك."
          : "You're a member now. Your live card is in your account: show it at the door, where it checks your membership.",
      ],
    };
  });

export interface ShiftInfo {
  location_ar: string | null;
  location_en: string | null;
  role_ar: string;
  role_en: string;
  starts_at: string;
}

/** The day before a shift (optional, like booked events). */
export const shiftReminder = (lang: Lang, s: ShiftInfo, app: string) =>
  build(lang, (l) => ({
    action: account(app, l, MY_CALENDAR),
    heading:
      l === "ar"
        ? `غدًا مناوبتك: ${pick(l, s.role_ar, s.role_en)}`
        : `Your shift tomorrow: ${pick(l, s.role_ar, s.role_en)}`,
    paragraphs: [
      when(s.starts_at, l),
      ...(pick(l, s.location_ar ?? "", s.location_en ?? "")
        ? [pick(l, s.location_ar ?? "", s.location_en ?? "")]
        : []),
      l === "ar"
        ? "إن لم تعد تستطيع، فاطلب تبديلًا في «الفعاليات» في حسابك ليغطيها غيرك."
        : "If you can no longer make it, ask for a swap under Events in your account so someone can cover it.",
    ],
  }));

/**
 * After someone deletes their account: it goes in 30 days, and signing in
 * before then keeps it (decisions.md, Members).
 */
export const accountDeletionScheduled = (
  lang: Lang,
  deletesOn: string,
  base: string
) =>
  build(lang, (l) => ({
    action: {
      href: `${base}${localizedPath(l, "/sign-in")}`,
      label: l === "ar" ? "سجّل الدخول لإبقاء حسابك" : "Sign in to keep it",
    },
    heading:
      l === "ar"
        ? `سيُحذف حسابك في ${formatLongDate(deletesOn, l)}`
        : `Your account will be deleted on ${formatLongDate(deletesOn, l)}`,
    paragraphs: [
      l === "ar"
        ? "طلبت حذف حسابك في الجمعية العراقية للفنون والآداب. سيُحذف هو وحجوزاتك وملفك الشخصي في هذا التاريخ."
        : "You asked to delete your account with the Iraqi Society of Arts and Letters. It goes on that date, with your bookings and your profile.",
      l === "ar"
        ? "غيّرت رأيك؟ سجّل الدخول قبل ذلك ويبقى حسابك كما هو. وإن لم تطلب ذلك، فسجّل الدخول وغيّر كلمة المرور."
        : "Changed your mind? Sign in before then and your account stays as it is. If you didn't ask for this, sign in and change your password.",
    ],
  }));

/**
 * A sign-in from a kind of device the account hasn't used (decisions.md,
 * Members). Account email: always sent.
 */
export const newDevice = (
  lang: Lang,
  at: string,
  device: string,
  base: string
) =>
  build(lang, (l) => ({
    action: account(base, l, "/account/settings"),
    heading:
      l === "ar" ? "تسجيل دخول من جهاز جديد" : "A sign-in from a new device",
    paragraphs: [
      l === "ar"
        ? `سُجّل الدخول إلى حسابك في ${formatLongDate(at, l)}، الساعة ${formatClock(at, l)}، من: ${device}`
        : `Your account was signed in on ${formatLongDate(at, l)}, at ${formatClock(at, l)}, from: ${device}`,
      l === "ar"
        ? "إن كان هذا أنت فلا تفعل شيئًا. وإن لم يكن، فافتح «الإعدادات»، واختر «الخروج من الأجهزة الأخرى»، وغيّر كلمة المرور."
        : "If this was you, there's nothing to do. If it wasn't, open Settings, choose “Sign out everywhere else” and change your password.",
    ],
  }));

/** After an account is deleted: to the address it had. */
export const accountDeleted = (lang: Lang) =>
  build(lang, (l) => ({
    heading: l === "ar" ? "حُذف حسابك" : "Your account is deleted",
    paragraphs: [
      l === "ar"
        ? "حذفنا حسابك في الجمعية العراقية للفنون والآداب وما كان فيه، كما طلبت. لن تصلك منا رسائل بعد هذه."
        : "We've deleted your account with the Iraqi Society of Arts and Letters and what it held, as you asked. This is the last email you'll get from us.",
      l === "ar"
        ? "إن لم تطلب ذلك، فردّ على هذه الرسالة فورًا."
        : "If you didn't ask for this, reply to this email right away.",
    ],
  }));

export interface DigestSection {
  readonly items: readonly { meta?: string; title: string }[];
  readonly title: string;
}

/**
 * The staff digest (decisions.md, Channels and email): once a day, what
 * waits for the officer in the Diwan, counted and named by record, never
 * by person; urgent alerts still go at once.
 */
export const staffDigest = (
  lang: Lang,
  sections: readonly DigestSection[],
  app: string
) =>
  build(lang, (l) => ({
    action: diwan(app, l, "/"),
    heading:
      l === "ar" ? "ما ينتظرك في الديوان" : "Waiting for you in the Diwan",
    lists: sections.map((section) => ({
      items: section.items.map((item) => ({
        meta: item.meta,
        title: item.title,
      })),
      title: section.title,
    })),
    paragraphs: [
      l === "ar"
        ? "هذه رسالة يومية واحدة بما وصل منذ الأمس. أما العاجل فيصلك فور حدوثه."
        : "One email a day with what came in since yesterday. Anything urgent still reaches you at once.",
    ],
  }));

// A sentence ends in its mark, perhaps closed by a parenthesis or a quote.
const END_PUNCTUATION = /[.!?…][)’”]?$/u;

/** "Dear Lina," or, with no first name on the list, "Hello," alone. */
const greeting = (l: Lang, firstName: string | null) => {
  const name = firstName?.trim();
  if (l === "ar") {
    return name ? `مرحبًا ${name}،` : "مرحبًا،";
  }
  return name ? `Dear ${name},` : "Hello,";
};

/** Two stations ("English Language Academy, College of Law") read as one. */
const stations = (l: Lang, station: string) =>
  station
    .split(", ")
    .map((part) => part.trim())
    .filter(Boolean)
    .join(l === "ar" ? " و" : " and the ");

/** What the writer typed, quoted, or only where they sat. */
const typedLine = (l: Lang, station: string, words: string | undefined) => {
  const where = stations(l, station);
  if (l === "ar") {
    return words
      ? `في شباط الماضي جلستَ إلى آلتنا الكاتبة في ${where} وكتبت: «${words}». احتفظنا بصفحتك.`
      : `في شباط الماضي جلستَ إلى آلتنا الكاتبة في ${where}. احتفظنا بصفحتك.`;
  }
  if (!words) {
    return `Last February you sat down at our typewriter at the ${where}. We kept your page.`;
  }
  // Chicago: quotes inside the quotation are single; the period goes
  // inside the closing mark, once.
  const inner = words.replaceAll("“", "‘").replaceAll("”", "’");
  const quoted = END_PUNCTUATION.test(inner) ? inner : `${inner}.`;
  return `Last February you sat down at our typewriter at the ${where} and typed: “${quoted}” We kept your page.`;
};

/** Who signs the invitation: the President, with their signature. */
export interface InvitationSigner {
  /** The holder chose the feminine Arabic form of the title (§13). */
  feminine?: boolean;
  /** The signature as an image (`/api/email/signature`), when there is one. */
  image?: string;
  name: string;
}

const presidentSignoff = (
  l: Lang,
  signer: InvitationSigner | undefined
): NoticeSignoff | undefined =>
  signer
    ? {
        closing: l === "ar" ? "مع خالص التحية،" : "Warmly,",
        image: signer.image,
        name: signer.name,
        title:
          l === "ar"
            ? `${signer.feminine ? "رئيسة" : "رئيس"} الجمعية العراقية للفنون والآداب`
            : "President, Iraqi Society of Arts and Letters",
      }
    : undefined;

const JOIN_LABEL = { ar: "انضم إلى الجمعية", en: "Join the Society" };

/** The plain invitation: no page, no six words, the same signature. */
const plainInvitation = (
  l: Lang,
  hello: string,
  join: string,
  signer: InvitationSigner | undefined
): Copy => ({
  action: { fallback: true, href: join, label: JOIN_LABEL[l] },
  heading:
    l === "ar"
      ? "انضم إلى الجمعية العراقية للفنون والآداب"
      : "Join the Iraqi Society of Arts and Letters",
  paragraphs: [
    hello,
    l === "ar"
      ? "أودّ أن أدعوك إلى الانضمام إلى الجمعية العراقية للفنون والآداب. نُصدر «قرطاس»، صحيفة العراق للأخبار والآداب والفن، ونُدير «الفرقة»، مسرحنا، ونصنع «المحطة التالية»، برنامجنا المصوّر، ونقيم الفعاليات طوال العام."
      : "I’d like to invite you to join the Iraqi Society of Arts and Letters. We publish Qirtas, Iraq’s paper of news, letters, and art; run the Company, our theater; make Next Stop, our show; and hold events all year.",
    l === "ar"
      ? "انضم عبر ⁦auibsal.org/join⁩ بهذا البريد. إن لم ترغب في ذلك فتجاهل هذه الرسالة؛ لن نكتب إليك مرة أخرى."
      : "Join at auibsal.org/join with this email. If you’d rather not, simply ignore this email; we won’t write to you again.",
  ],
  signoff: presidentSignoff(l, signer),
});

export interface Invitation {
  /** Empty when the list has no first name: then "Hello," alone. */
  first_name: string | null;
  kind: "tour" | "plain";
  /** Two pages, one writer ("You typed two"). */
  pages: number;
  station: string | null;
  /** Quoted only when the writer's words may be quoted ("a / b" for two). */
  words: string | null;
}

const TWO = {
  ar: " كتبتَ صفحتين، وكلتاهما بانتظارك.",
  en: " You typed two, and both are waiting for you.",
};

/** The greeting and the Tour line of one invitation, as Resend contact properties. */
export const invitationContact = (lang: Lang, invite: Invitation) => {
  const station =
    invite.station?.trim() || (lang === "ar" ? "الجامعة" : "campus");
  const typed = typedLine(lang, station, invite.words?.trim());
  return {
    greeting: greeting(lang, invite.first_name),
    tour_line: typed + (invite.pages > 1 ? TWO[lang] : ""),
  };
};

/** Resend's placeholder for a contact property, filled for each recipient. */
export const contactField = (key: string) => `{{{contact.${key}}}}`;

const PREVIEW = {
  plain: {
    ar: "دعوة شخصية للانضمام إلى الجمعية العراقية للفنون والآداب.",
    en: "A personal invitation to join the Iraqi Society of Arts and Letters.",
  },
  tour: {
    ar: "في شباط الماضي كتبتَ ست كلمات على آلتنا الكاتبة. احتفظنا بصفحتك.",
    en: "Last February you typed six words at our typewriter. We kept your page.",
  },
};

/**
 * The invitation as one Broadcast for everyone of a kind: the greeting and
 * the Tour line are each recipient's contact properties
 * (`invitationContact`), the rest is the same for all.
 */
export const invitationBroadcast = (
  lang: Lang,
  kind: Invitation["kind"],
  join: string,
  signer?: InvitationSigner
) => {
  const built = invitation(
    lang,
    { first_name: null, kind, pages: 1, station: null, words: null },
    join,
    signer
  );
  const fields = ["greeting", kind === "tour" ? "tour_line" : null];
  return {
    ...built,
    blocks: built.blocks.map((block) => ({
      ...block,
      paragraphs: block.paragraphs.map((paragraph, at) => {
        const field = fields[at];
        return field ? contactField(field) : paragraph;
      }),
    })),
    preview: PREVIEW[kind][lang],
  };
};

/**
 * The one-time invitation to join (decisions.md): a letter from the
 * President, signed with their signature on the platform, made as a draft
 * Broadcast on their go and sent from Resend, from hello@auibsal.org, with
 * a stop link. A Typewriter
 * Tour writer hears about their page (quoting their words only when they
 * may be quoted); everyone else, the fall fair's sign-ups and the writers
 * with no page on record, gets a plain invitation, without "We kept your
 * page" or any six words.
 */
export const invitation = (
  lang: Lang,
  invite: Invitation,
  join: string,
  signer?: InvitationSigner
) =>
  build(lang, (l) => {
    const hello = greeting(l, invite.first_name);
    if (invite.kind === "plain") {
      return plainInvitation(l, hello, join, signer);
    }
    const { tour_line: typed } = invitationContact(l, invite);
    return {
      action: { fallback: true, href: join, label: JOIN_LABEL[l] },
      heading:
        l === "ar"
          ? "كلماتك الست من جولة الآلة الكاتبة"
          : "Your six words from the Typewriter Tour",
      paragraphs: [
        hello,
        typed,
        l === "ar"
          ? "افتتحنا ⁦auibsal.org⁩، البيت الجديد للجمعية، ويسعدني أن تكون من أوائل أعضائه. انضم عبر ⁦auibsal.org/join⁩ بهذا البريد، فتجد صفحتك بانتظارك في حسابك. تبقى خاصة حتى تقرر هل تظهر في ملفك أو في صفحة الجولة."
          : "We’ve just opened auibsal.org, the Society’s new home, and I’d love for you to be one of its first members. Join at auibsal.org/join with this email, and your page will be waiting in your account. It stays private until you decide whether to show it on your profile or on the Tour’s page.",
        l === "ar"
          ? "إن لم ترغب في ذلك فتجاهل هذه الرسالة؛ لن نعرض صفحتك في أي مكان ولن نكتب إليك مرة أخرى."
          : "If you’d rather not, simply ignore this email; we won’t show your page anywhere or write to you again.",
      ],
      signoff: presidentSignoff(l, signer),
    };
  });

/** Paragraphs: text between empty lines. */
const PARAGRAPH_BREAK = /\n\s*\n/u;

export interface AnnouncementInfo {
  body_ar: string;
  body_en: string;
  link_path: string | null;
  title_ar: string;
  title_en: string;
}

/**
 * An announcement (decisions.md, Channels and email): the President's notice in one language,
 * its paragraphs as written, with a button to the page it points to.
 */
export const announcement = (
  lang: Lang,
  notice: AnnouncementInfo,
  base: string
) =>
  build(lang, (l) => ({
    action: notice.link_path
      ? {
          fallback: true,
          href: `${base}${localizedPath(l, notice.link_path)}`,
          label: l === "ar" ? "افتح الصفحة" : "Open the page",
        }
      : undefined,
    heading: l === "ar" ? notice.title_ar : notice.title_en,
    paragraphs: (l === "ar" ? notice.body_ar : notice.body_en)
      .split(PARAGRAPH_BREAK)
      .map((p) => p.trim())
      .filter(Boolean),
  }));

/**
 * The sign-in emails (Supabase's Send Email hook, the third prompt, §8):
 * the Society's template, in the person's language, from hello@. A link
 * goes to /auth/confirm, which signs in only when the person presses its
 * button; a code works where the link cannot be opened.
 */
export type AuthEmailKind =
  | "email_change"
  | "email_changed"
  | "mfa_added"
  | "mfa_removed"
  | "password_changed"
  | "reauthentication"
  | "recovery"
  | "signup";

const AUTH: Record<
  AuthEmailKind,
  Record<Lang, { button?: string; heading: string; line: string }>
> = {
  email_change: {
    ar: {
      button: "أكّد بريدك الجديد",
      heading: "أكّد بريدك الجديد",
      line: "طلبت تغيير بريد الدخول إلى هذا العنوان. اضغط الزر لتأكيده.",
    },
    en: {
      button: "Confirm your new email",
      heading: "Confirm your new email",
      line: "You asked to sign in with this address from now on. Press the button to confirm it.",
    },
  },
  email_changed: {
    ar: {
      heading: "تغيّر بريد الدخول",
      line: "تغيّر البريد الذي تدخل به إلى حسابك. إن لم تكن أنت، فاكتب إلينا فورًا بالرد على هذه الرسالة.",
    },
    en: {
      heading: "Your sign-in email was changed",
      line: "The email you sign in with was changed. If it wasn’t you, reply to this email at once.",
    },
  },
  mfa_added: {
    ar: {
      heading: "أُضيفت خطوة ثانية لتسجيل الدخول",
      line: "صار حسابك يطلب خطوة ثانية عند الدخول. إن لم تكن أنت، فاكتب إلينا فورًا بالرد على هذه الرسالة.",
    },
    en: {
      heading: "Two-step sign-in was added",
      line: "Your account now asks for a second step when you sign in. If it wasn’t you, reply to this email at once.",
    },
  },
  mfa_removed: {
    ar: {
      heading: "أُزيلت خطوة من خطوات الدخول",
      line: "أُزيلت خطوة الدخول الثانية من حسابك. إن لم تكن أنت، فاكتب إلينا فورًا بالرد على هذه الرسالة.",
    },
    en: {
      heading: "Two-step sign-in was removed",
      line: "A second sign-in step was removed from your account. If it wasn’t you, reply to this email at once.",
    },
  },
  password_changed: {
    ar: {
      heading: "تغيّرت كلمة مرورك",
      line: "تغيّرت كلمة مرور حسابك. إن لم تكن أنت، فاختر كلمة مرور جديدة من «نسيت كلمة المرور؟» واكتب إلينا بالرد على هذه الرسالة.",
    },
    en: {
      heading: "Your password was changed",
      line: "Your account’s password was changed. If it wasn’t you, choose a new one with “Forgot your password?” and reply to this email.",
    },
  },
  reauthentication: {
    ar: {
      heading: "رمز تأكيدك",
      line: "أدخل هذا الرمز في الصفحة التي طلبته لتغيير كلمة مرورك.",
    },
    en: {
      heading: "Your confirmation code",
      line: "Enter this code on the page that asked for it to change your password.",
    },
  },
  recovery: {
    ar: {
      button: "اختر كلمة مرور جديدة",
      heading: "تعيين كلمة مرور جديدة",
      line: "طلبت تعيين كلمة مرور جديدة لحسابك. اضغط الزر لاختيارها. إن لم تطلب ذلك، فتجاهل هذه الرسالة.",
    },
    en: {
      button: "Choose a new password",
      heading: "Set a new password",
      line: "You asked to set a new password for your account. Press the button to choose it. If you didn’t ask, ignore this email.",
    },
  },
  signup: {
    ar: {
      button: "أكّد بريدك",
      heading: "أكّد بريدك الإلكتروني",
      line: "أهلًا بك في الجمعية العراقية للفنون والآداب. اضغط الزر لتأكيد بريدك وإكمال حسابك.",
    },
    en: {
      button: "Confirm your email",
      heading: "Confirm your email",
      line: "Welcome to the Iraqi Society of Arts and Letters. Press the button to confirm your email and finish your account.",
    },
  },
};

export const authEmail = (
  lang: Lang,
  kind: AuthEmailKind,
  { code, link }: { code?: string; link?: string }
) =>
  build(lang, (l) => {
    const words = AUTH[kind][l];
    const codeLine = code
      ? [l === "ar" ? `الرمز: ${code}` : `The code: ${code}`]
      : [];
    return {
      action:
        link && words.button
          ? { fallback: true, href: link, label: words.button }
          : undefined,
      heading: words.heading,
      paragraphs: [words.line, ...codeLine],
    };
  });
