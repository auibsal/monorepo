"use client";

import { Button } from "@repo/brand/components/ui/button";
import type { Locale } from "@repo/internationalization";
import { formatDateTime } from "@repo/internationalization/format";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useAuth } from "@/lib/auth/provider";
import { localized, unwrap } from "@/lib/data";
import { RowList } from "../../page";
import { EmptyLine, SectionSpinner } from "../../states";
import { AdminHeading, Field, SelectInput } from "../kit";
import { useMemberNames } from "../member-picker";
import { memberName } from "../members/directory";

const PAGE = 50;

type Operation = "INSERT" | "UPDATE" | "DELETE";

/**
 * What each logged table holds, in the words officers use, and the part of
 * the Diwan it belongs to. Tables left out (the sync's bookkeeping, settings
 * changed by the platform itself) are not shown.
 */
const THINGS = {
  "access.role_assignments": "membership",
  "access.two_step_resets": "membership",
  "core.announcements": "council",
  "core.profiles": "membership",
  "events.check_ins": "events",
  "events.event_organizations": "events",
  "events.events": "events",
  "events.joint_tasks": "events",
  "events.program_items": "events",
  "events.session_links": "events",
  "governance.candidates": "council",
  "governance.chapter_petitions": "council",
  "governance.election_results": "council",
  "governance.elections": "council",
  "governance.minutes": "council",
  "governance.partner_affiliations": "partnerships",
  "governance.partner_agreements": "partnerships",
  "governance.partner_invitations": "partnerships",
  "governance.partners": "partnerships",
  "governance.resolutions": "council",
  "governance.society_documents": "council",
  "journal.agreements": "qirtas",
  "journal.approvals": "qirtas",
  "journal.calls": "qirtas",
  "journal.corrections": "qirtas",
  "journal.decisions": "qirtas",
  "journal.issues": "qirtas",
  "journal.pieces": "qirtas",
  "membership.activity_records": "membership",
  "membership.certificates": "qirtas",
  "membership.guests": "membership",
  "membership.memberships": "membership",
  "membership.service_records": "membership",
  "membership.verification_requests": "membership",
  "programs.episode_on_camera": "qirtas",
  "programs.episodes": "qirtas",
  "programs.needs": "events",
  "programs.opening_replies": "membership",
  "programs.openings": "membership",
  "programs.production_credits": "company",
  "programs.production_events": "company",
  "programs.productions": "company",
  "programs.reels": "qirtas",
  "programs.removal_requests": "qirtas",
  "programs.six_words": "events",
} as const;

/**
 * Logged, but not news to officers: permission bundles and settings change
 * with the platform, terms come from the AUIB calendar, and judges and call
 * partners are recorded with their award or call. The activity test reads
 * this list, so every logged table is either described or named here.
 *
 * @public
 */
export const LEFT_OUT = [
  "access.role_permissions",
  "core.semesters",
  "core.settings",
  "journal.call_partners",
  "journal.award_judges",
] as const;

type Thing = keyof typeof THINGS;
type Area = (typeof THINGS)[Thing];
const AREAS: readonly Area[] = [
  "council",
  "qirtas",
  "company",
  "events",
  "partnerships",
  "membership",
];

const isThing = (name: string): name is Thing => name in THINGS;

/** A record's own name, where it has one (a title, a name, a slug). */
const nameOf = (row: Record<string, unknown> | null, locale: Locale) => {
  if (!row) {
    return "";
  }
  const pick = (key: string) =>
    typeof row[key] === "string" && row[key] ? (row[key] as string) : "";
  return (
    (locale === "ar" && (pick("title_ar") || pick("name_ar"))) ||
    pick("title_en") ||
    pick("name_en") ||
    pick("title") ||
    pick("slug") ||
    ""
  );
};

interface Entry {
  readonly actor_id: string | null;
  readonly id: number;
  readonly new_row: unknown;
  readonly occurred_at: string;
  readonly old_row: unknown;
  readonly operation: string;
  readonly table_name: string;
  readonly table_schema: string;
}

const useActivity = (area: "" | Area, limit = PAGE) => {
  const { supabase } = useAuth();
  return useInfiniteQuery({
    getNextPageParam: (last: Entry[]) =>
      last.length === limit ? (last.at(-1)?.id ?? null) : null,
    initialPageParam: null as number | null,
    queryFn: async ({ pageParam }) => {
      const tables = (Object.keys(THINGS) as Thing[]).filter(
        (thing) => !area || THINGS[thing] === area
      );
      const schemas = [...new Set(tables.map((t) => t.split(".")[0] ?? ""))];
      let query = supabase
        .schema("api")
        .from("activity_log")
        .select(
          "id, table_schema, table_name, operation, actor_id, old_row, new_row, occurred_at"
        )
        .in("table_schema", schemas)
        .in(
          "table_name",
          tables.map((t) => t.split(".")[1] ?? "")
        )
        .order("id", { ascending: false })
        .limit(limit);
      if (pageParam) {
        query = query.lt("id", pageParam);
      }
      return ((unwrap(await query) ?? []) as Entry[]).filter((entry) =>
        isThing(`${entry.table_schema}.${entry.table_name}`)
      );
    },
    queryKey: ["admin", "activity", area, limit],
  });
};

/**
 * What happened, in sentences: who did what to which record, newest first
 * ("Lina changed the event “Writing workshop”"). The Desk shows the latest few;
 * the full page filters by section.
 */
const Feed = ({ entries }: { readonly entries: readonly Entry[] }) => {
  const t = useTranslations("diwan.admin.activity");
  const locale = useLocale() as Locale;
  const { supabase } = useAuth();
  // A role assignment reads as the role and the person it's for; a
  // corrected name, as whose it is.
  const holders = entries.flatMap((e) =>
    e.table_name === "role_assignments" || e.table_name === "profiles"
      ? [((e.new_row ?? e.old_row) as { user_id?: string } | null)?.user_id]
      : []
  );
  const names = useMemberNames([...entries.map((e) => e.actor_id), ...holders]);
  const roles = useQuery({
    enabled: holders.length > 0,
    queryFn: async () =>
      unwrap(
        await supabase
          .schema("api")
          .from("roles")
          .select("key, name_en, name_ar")
      ) ?? [],
    queryKey: ["admin", "role-names"],
    staleTime: Number.POSITIVE_INFINITY,
  });
  const who = (id: string | null) => {
    const person = names.data?.find((n) => n.id === id);
    return person ? memberName(person, locale) : t("platform");
  };
  return (
    <RowList>
      {entries.map((entry) => {
        const thing = `${entry.table_schema}.${entry.table_name}` as Thing;
        const row = (entry.new_row ?? entry.old_row) as Record<
          string,
          unknown
        > | null;
        let name = nameOf(row, locale);
        // A corrected name: whose, never the name itself (it isn't kept).
        if (entry.table_name === "profiles" && row) {
          const holder = names.data?.find((n) => n.id === row.user_id);
          name = holder ? memberName(holder, locale) : "";
        }
        if (entry.table_name === "role_assignments" && row) {
          const role = roles.data?.find((r) => r.key === row.role);
          const holder = names.data?.find((n) => n.id === row.user_id);
          if (role && holder) {
            name = t("roleFor", {
              person: memberName(holder, locale),
              role: localized(role, "name", locale),
            });
          }
        }
        const verb = entry.operation as Operation;
        return (
          <li className="grid gap-0.5" key={entry.id}>
            <p className="type-body">
              {t(`sentence.${verb}`, {
                name: name ? t("named", { name }) : "",
                thing: t(`things.${thing.replace(".", "_")}` as never),
                who: who(entry.actor_id),
              })}
            </p>
            <p className="type-caption">
              {formatDateTime(entry.occurred_at, locale)}
            </p>
          </li>
        );
      })}
    </RowList>
  );
};

/** The Desk's few latest, with the way to the rest. */
export const RecentActivity = () => {
  const t = useTranslations("diwan.admin.activity");
  const log = useActivity("", 6);
  if (log.isPending) {
    return <SectionSpinner />;
  }
  const entries = log.data?.pages[0] ?? [];
  return entries.length === 0 ? (
    <EmptyLine>{t("none")}</EmptyLine>
  ) : (
    <Feed entries={entries} />
  );
};

export const ActivityLog = () => {
  const t = useTranslations("diwan.admin.activity");
  const ts = useTranslations("diwan.admin.sections");
  const [area, setArea] = useState<"" | Area>("");
  const log = useActivity(area);
  const entries = log.data?.pages.flat() ?? [];

  return (
    <div className="grid gap-6">
      <AdminHeading title={t("title")} />
      <Field label={t("area")}>
        {(id) => (
          <SelectInput
            className="max-w-xs"
            id={id}
            onChange={(e) => setArea(e.target.value as "" | Area)}
            value={area}
          >
            <option value="">{t("everywhere")}</option>
            {AREAS.map((a) => (
              <option key={a} value={a}>
                {ts(a)}
              </option>
            ))}
          </SelectInput>
        )}
      </Field>
      {log.isPending ? <SectionSpinner /> : null}
      {log.isSuccess && entries.length === 0 ? (
        <EmptyLine>{t("none")}</EmptyLine>
      ) : (
        <Feed entries={entries} />
      )}
      {log.hasNextPage ? (
        <Button
          className="justify-self-start"
          disabled={log.isFetchingNextPage}
          onClick={() => log.fetchNextPage()}
          variant="link"
        >
          {t("more")}
        </Button>
      ) : null}
    </div>
  );
};
