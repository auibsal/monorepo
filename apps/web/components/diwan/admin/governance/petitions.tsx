"use client";

import { Input } from "@repo/brand/components/ui/input";
import type { TablesUpdate } from "@repo/database";
import type { Locale } from "@repo/internationalization";
import {
  formatLongDate,
  formatNumber,
} from "@repo/internationalization/format";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useAuth } from "@/lib/auth/provider";
import { localized, unwrap } from "@/lib/data";
import { Link, useRouter } from "@/lib/diwan/navigation";
import { RowList } from "../../page";
import { EmptyLine, SectionSpinner } from "../../states";
import {
  BilingualField,
  type Column,
  ConfirmAction,
  DataTable,
  DateTimeField,
  ErrorLine,
  Field,
  NewLink,
  RecordPage,
  RecordView,
  SaveButton,
} from "../kit";
import { MemberPicker, type Person, useMemberNames } from "../member-picker";
import { memberName } from "../members/directory";
import { RecordHistory } from "../record-history";

const key = ["admin", "governance", "petitions"];
const BASE = "/council/petitions";

type Status = "draft" | "open" | "submitted" | "withdrawn";
const SEATS = ["chair", "vice_chair", "secretary", "adviser"] as const;
type Seat = (typeof SEATS)[number];

interface PetitionForm {
  adviserTitle: { ar: string; en: string };
  body: { ar: string; en: string };
  chapter: { ar: string; en: string };
  closesAt: string | null;
  domain: string;
  localChanges: { ar: string; en: string };
  people: Record<Seat, Person | null>;
  recognition: { ar: string; en: string };
  slug: string;
}

const blank = (): PetitionForm => ({
  adviserTitle: { ar: "", en: "" },
  body: { ar: "", en: "" },
  chapter: { ar: "", en: "" },
  closesAt: null,
  domain: "",
  localChanges: { ar: "", en: "" },
  people: { adviser: null, chair: null, secretary: null, vice_chair: null },
  recognition: { ar: "", en: "" },
  slug: "",
});

const usePetitions = () => {
  const { supabase } = useAuth();
  return useQuery({
    queryFn: async () =>
      unwrap(
        await supabase
          .schema("api")
          .from("chapter_petitions")
          .select("*")
          .order("created_at", { ascending: false })
      ) ?? [],
    queryKey: key,
  });
};

type Petition = NonNullable<ReturnType<typeof usePetitions>["data"]>[number];
type PetitionUpdate = TablesUpdate<
  { schema: "governance" },
  "chapter_petitions"
>;

const toRow = (form: PetitionForm) => ({
  adviser_id: form.people.adviser?.id ?? null,
  adviser_title_ar: form.adviserTitle.ar,
  adviser_title_en: form.adviserTitle.en,
  body_ar: form.body.ar,
  body_en: form.body.en,
  chair_id: form.people.chair?.id ?? null,
  chapter_ar: form.chapter.ar,
  chapter_en: form.chapter.en,
  closes_at: form.closesAt,
  domain: form.domain.trim().toLowerCase(),
  local_changes_ar: form.localChanges.ar,
  local_changes_en: form.localChanges.en,
  recognition_ar: form.recognition.ar,
  recognition_en: form.recognition.en,
  secretary_id: form.people.secretary?.id ?? null,
  slug: form.slug.trim().toLowerCase(),
  vice_chair_id: form.people.vice_chair?.id ?? null,
});

/** The petitions to charter a chapter, each on its own record page. */
export const Petitions = () => {
  const t = useTranslations("diwan.admin.governance.petitions");
  const locale = useLocale() as Locale;
  const petitions = usePetitions();
  return (
    <div className="grid gap-6">
      {petitions.isPending ? <SectionSpinner /> : null}
      {petitions.data?.length === 0 ? (
        <EmptyLine action={{ href: `${BASE}/new`, label: t("new") }}>
          {t("none")}
        </EmptyLine>
      ) : (
        <RowList>
          {(petitions.data ?? []).map((p) => (
            <li className="grid gap-1" key={p.id}>
              <Link
                className="hover:text-accent type-body font-medium"
                href={`${BASE}/${p.id}`}
              >
                {localized(p, "chapter", locale)}
              </Link>
              <span className="type-caption text-text-secondary">
                {t(`statuses.${p.status as Status}`)}
              </span>
            </li>
          ))}
        </RowList>
      )}
      {petitions.data?.length ? (
        <NewLink href={`${BASE}/new`}>{t("new")}</NewLink>
      ) : null}
      <ErrorLine error={petitions.error} />
    </div>
  );
};

/** The petition's fields: the words, the people from the register. */
const PetitionFields = ({
  form,
  locked,
  setForm,
}: {
  readonly form: PetitionForm;
  readonly locked: boolean;
  readonly setForm: (update: (f: PetitionForm) => PetitionForm) => void;
}) => {
  const t = useTranslations("diwan.admin.governance.petitions");
  return (
    <fieldset className="grid gap-6" disabled={locked}>
      <BilingualField
        label={t("chapter")}
        maxLength={120}
        onChange={(chapter) => setForm((f) => ({ ...f, chapter }))}
        required
        value={form.chapter}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field hint={t("slugHint")} label={t("slug")}>
          {(id) => (
            <Input
              dir="ltr"
              id={id}
              maxLength={40}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              required
              value={form.slug}
            />
          )}
        </Field>
        <Field hint={t("domainHint")} label={t("domain")}>
          {(id) => (
            <Input
              dir="ltr"
              id={id}
              onChange={(e) =>
                setForm((f) => ({ ...f, domain: e.target.value }))
              }
              required
              value={form.domain}
            />
          )}
        </Field>
      </div>
      <BilingualField
        label={t("body")}
        maxLength={8000}
        multiline
        onChange={(body) => setForm((f) => ({ ...f, body }))}
        rows={10}
        value={form.body}
      />
      {SEATS.map((seat) => (
        <MemberPicker
          key={seat}
          label={t(`seats.${seat}`)}
          onChange={(person) =>
            setForm((f) => ({ ...f, people: { ...f.people, [seat]: person } }))
          }
          value={form.people[seat]}
        />
      ))}
      <BilingualField
        label={t("adviserTitle")}
        maxLength={200}
        onChange={(adviserTitle) => setForm((f) => ({ ...f, adviserTitle }))}
        value={form.adviserTitle}
      />
      <BilingualField
        label={t("localChanges")}
        maxLength={4000}
        multiline
        onChange={(localChanges) => setForm((f) => ({ ...f, localChanges }))}
        value={form.localChanges}
      />
      <BilingualField
        label={t("recognition")}
        maxLength={1000}
        multiline
        onChange={(recognition) => setForm((f) => ({ ...f, recognition }))}
        rows={3}
        value={form.recognition}
      />
      <DateTimeField
        label={t("closesAt")}
        onChange={(closesAt) => setForm((f) => ({ ...f, closesAt }))}
        value={form.closesAt}
      />
    </fieldset>
  );
};

/** A new petition (decisions.md, Chapters), on its own page. */
export const NewPetition = () => {
  const t = useTranslations("diwan.admin.governance.petitions");
  const { supabase } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [form, setFormState] = useState<PetitionForm>(blank);
  const create = useMutation({
    mutationFn: async () =>
      unwrap(
        await supabase
          .schema("api")
          .from("chapter_petitions")
          .insert(toRow(form))
          .select("id")
          .single()
      ),
    onSuccess: async (row) => {
      await queryClient.invalidateQueries({ queryKey: key });
      router.push(row ? `${BASE}/${row.id}` : BASE);
    },
  });
  return (
    <RecordPage back={BASE} backLabel={t("back")} title={t("new")}>
      <form
        className="grid max-w-3xl gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <PetitionFields form={form} locked={false} setForm={setFormState} />
        <SaveButton pending={create.isPending} />
        <ErrorLine error={create.error} />
      </form>
    </RecordPage>
  );
};

/** Who supports it, for the review (ISAL-CHP-01, 4.2). Site only. */
const Supporters = ({ petition }: { readonly petition: Petition }) => {
  const t = useTranslations("diwan.admin.governance.petitions");
  const locale = useLocale() as Locale;
  const { supabase } = useAuth();
  const supporters = useQuery({
    queryFn: async () =>
      unwrap(
        await supabase
          .schema("api")
          .rpc("chapter_petition_supporters", { petition_id: petition.id })
      ) ?? [],
    queryKey: [...key, petition.id, "supporters"],
  });
  type Row = NonNullable<typeof supporters.data>[number];
  const columns: Column<Row>[] = [
    {
      cell: (s) =>
        memberName(
          { full_name_ar: s.full_name_ar, full_name_en: s.full_name_en ?? "" },
          locale
        ),
      header: t("name"),
      key: "name",
    },
    {
      cell: (s) => formatLongDate(s.signed_at, locale),
      className: "whitespace-nowrap",
      header: t("signedOn"),
      key: "date",
    },
    {
      cell: (s) => (s.may_sign ? t("yes") : t("no")),
      header: t("stillMember"),
      key: "member",
    },
    {
      cell: (s) => (s.can_vote ? t("yes") : t("no")),
      header: t("canVote"),
      key: "vote",
    },
  ];
  const count = supporters.data?.filter((s) => s.may_sign).length ?? 0;
  return (
    <div className="grid gap-4">
      <p className="type-caption" role="status">
        {t("count", {
          count: formatNumber(count),
          required: formatNumber(petition.required),
        })}
      </p>
      {supporters.data ? (
        <DataTable
          columns={columns}
          rowKey={(s) => s.user_id}
          rows={supporters.data}
        />
      ) : (
        <SectionSpinner />
      )}
      <ErrorLine error={supporters.error} />
    </div>
  );
};

/** One petition's record page: edit it, open it, send it to the Board. */
export const PetitionRecord = ({ id }: { readonly id: string }) => {
  const t = useTranslations("diwan.admin.governance.petitions");
  const tk = useTranslations("diwan.admin.kit");
  const locale = useLocale() as Locale;
  const { supabase } = useAuth();
  const queryClient = useQueryClient();
  const petitions = usePetitions();
  const petition = petitions.data?.find((p) => p.id === id);
  const names = useMemberNames(
    petition ? SEATS.map((seat) => petition[`${seat}_id`]) : []
  );
  const [edits, setEdits] = useState<PetitionForm | null>(null);

  const save = useMutation({
    mutationFn: async (row: PetitionUpdate) =>
      unwrap(
        await supabase
          .schema("api")
          .from("chapter_petitions")
          .update(row)
          .eq("id", id)
      ),
    onSuccess: async () => {
      setEdits(null);
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });

  if (petitions.isPending) {
    return <SectionSpinner />;
  }
  if (!petition) {
    return <p className="type-body">{t("notFound")}</p>;
  }

  const person = (seat: Seat): Person | null => {
    const found = names.data?.find((n) => n.id === petition[`${seat}_id`]);
    return found ?? null;
  };
  const current: PetitionForm = {
    adviserTitle: {
      ar: petition.adviser_title_ar,
      en: petition.adviser_title_en,
    },
    body: { ar: petition.body_ar, en: petition.body_en },
    chapter: { ar: petition.chapter_ar, en: petition.chapter_en },
    closesAt: petition.closes_at,
    domain: petition.domain,
    localChanges: {
      ar: petition.local_changes_ar,
      en: petition.local_changes_en,
    },
    people: {
      adviser: person("adviser"),
      chair: person("chair"),
      secretary: person("secretary"),
      vice_chair: person("vice_chair"),
    },
    recognition: {
      ar: petition.recognition_ar,
      en: petition.recognition_en,
    },
    slug: petition.slug,
  };
  const form = edits ?? current;
  const status = petition.status as Status;
  const finished = status === "submitted" || status === "withdrawn";
  // What was signed stays as it was signed (the database refuses it too).
  const locked = finished || status === "open";
  const accepted = (seat: Seat) =>
    Boolean(petition[`${seat}_accepted_at` as const]);
  const officersAccepted = (["chair", "vice_chair", "secretary"] as const)
    .map(accepted)
    .every(Boolean);

  let action: React.ReactNode = null;
  if (status === "draft") {
    action = (
      <ConfirmAction
        confirmLabel={t("open")}
        description={t("openConfirm")}
        disabled={!officersAccepted || save.isPending}
        onConfirm={() => save.mutate({ status: "open" })}
        variant="default"
      >
        {t("open")}
      </ConfirmAction>
    );
  } else if (status === "open") {
    action = (
      <ConfirmAction
        confirmLabel={t("submit")}
        description={t("submitConfirm")}
        disabled={save.isPending}
        onConfirm={() => save.mutate({ status: "submitted" })}
        variant="default"
      >
        {t("submit")}
      </ConfirmAction>
    );
  }

  return (
    <RecordView
      actions={action}
      back={
        <Link className="link" href={BASE}>
          {tk("back")}
        </Link>
      }
      history={
        <RecordHistory id={petition.id} table="governance.chapter_petitions" />
      }
      menu={
        finished ? undefined : (
          <ConfirmAction
            confirmLabel={t("withdraw")}
            description={t("withdrawConfirm")}
            onConfirm={() => save.mutate({ status: "withdrawn" })}
          >
            {t("withdraw")}
          </ConfirmAction>
        )
      }
      status={t(`statuses.${status}`)}
      tabs={
        status === "draft"
          ? []
          : [
              {
                content: <Supporters petition={petition} />,
                id: "supporters",
                label: t("supporters"),
              },
            ]
      }
      title={localized(petition, "chapter", locale)}
    >
      <div className="grid max-w-3xl gap-8">
        <p className="type-caption">
          {t("pageLine", { path: `/chapters/${petition.slug}/petition` })}
        </p>
        <RowList>
          {SEATS.map((seat) => (
            <li className="flex flex-wrap gap-x-4" key={seat}>
              <span className="font-medium">{t(`seats.${seat}`)}</span>
              <span>
                {(() => {
                  const named = person(seat);
                  return named ? memberName(named, locale) : t("nobody");
                })()}
              </span>
              <span className="type-caption text-text-secondary">
                {accepted(seat) ? t("accepted") : t("notYetAccepted")}
              </span>
            </li>
          ))}
        </RowList>
        {locked ? (
          <p className="type-caption">
            {finished ? t("finishedLine") : t("lockedLine")}
          </p>
        ) : null}
        <form
          className="grid gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(toRow(form));
          }}
        >
          <PetitionFields
            form={form}
            locked={locked}
            setForm={(update) => setEdits(update(form))}
          />
          {locked ? null : <SaveButton pending={save.isPending} quiet />}
        </form>
        {status === "open" ? (
          <p className="type-caption">
            {petition.opened_at
              ? t("openedOn", {
                  date: formatLongDate(petition.opened_at, locale),
                })
              : null}
          </p>
        ) : null}
        <ErrorLine error={save.error ?? names.error} />
      </div>
    </RecordView>
  );
};
