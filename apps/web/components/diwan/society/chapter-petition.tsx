"use client";

import { Button } from "@repo/brand/components/ui/button";
import type { Locale } from "@repo/internationalization";
import {
  formatLongDate,
  formatNumber,
} from "@repo/internationalization/format";
import { Link } from "@repo/internationalization/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { ErrorLine } from "@/components/diwan/admin/kit";
import { Section } from "@/components/diwan/home/section";
import { DiwanPage, DiwanSection, RowList } from "@/components/diwan/page";
import { EmptyLine, PageSpinner } from "@/components/diwan/states";
import { useAuth } from "@/lib/auth/provider";
import { localized, unwrap } from "@/lib/data";

const KEY = ["governance", "chapter-petition"];

type Seat = "chair" | "vice_chair" | "secretary" | "adviser";
const SEATS = ["chair", "vice_chair", "secretary", "adviser"] as const;

const petitionPath = (slug: string) => `/chapters/${slug}/petition`;

const usePetition = (slug: string) => {
  const { supabase } = useAuth();
  return useQuery({
    queryFn: async () =>
      unwrap(
        await supabase
          .schema("api")
          .rpc("chapter_petition", { petition_slug: slug })
      )?.[0] ?? null,
    queryKey: [...KEY, slug],
  });
};

type Petition = NonNullable<ReturnType<typeof usePetition>["data"]>;

/** Supporting or accepting, then the page reads the petition again. */
const usePetitionAction = (rpc: "support" | "accept") => {
  const { supabase } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, on }: { id: string; on: boolean }) => {
      if (rpc === "support") {
        unwrap(
          await supabase
            .schema("api")
            .rpc("support_chapter_petition", { petition_id: id, support: on })
        );
      } else {
        unwrap(
          await supabase
            .schema("api")
            .rpc("accept_chapter_petition", { accept: on, petition_id: id })
        );
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
};

/** The people it names, each accepting here. */
const Officers = ({ p }: { readonly p: Petition }) => {
  const t = useTranslations("diwan.society.petition");
  const locale = useLocale() as Locale;
  const accept = usePetitionAction("accept");
  const mySeats = (p.my_seats ?? []) as Seat[];
  const accepted = (seat: Seat) => Boolean(p[`${seat}_accepted`]);
  const iAccepted = mySeats.length > 0 && mySeats.every(accepted);
  const canAccept = mySeats.length > 0 && ["draft", "open"].includes(p.status);
  const adviserTitle = localized(p, "adviser_title", locale);
  const named = (seat: Seat) => {
    const name = localized(p, seat, locale);
    return seat === "adviser" && name && adviserTitle
      ? t("adviserLine", { name, title: adviserTitle })
      : name;
  };
  return (
    <DiwanSection id="officers" title={t("officersTitle")}>
      <RowList>
        {SEATS.filter((seat) => named(seat)).map((seat) => (
          <li className="grid gap-1" key={seat}>
            <span className="type-caption">{t(`seats.${seat}`)}</span>
            <span className="font-medium">{named(seat)}</span>
            <span className="type-caption text-text-secondary">
              {accepted(seat) ? t("accepted") : t("notYetAccepted")}
            </span>
          </li>
        ))}
      </RowList>
      {canAccept ? (
        <div className="flex flex-wrap items-center gap-4">
          <Button
            disabled={accept.isPending}
            onClick={() => accept.mutate({ id: p.id, on: !iAccepted })}
            size="sm"
            variant="outline"
          >
            {iAccepted
              ? t("takeBackAcceptance")
              : t("accept", {
                  seats: new Intl.ListFormat(locale).format(
                    mySeats.map((s) => t(`seats.${s}`))
                  ),
                })}
          </Button>
        </div>
      ) : null}
      <ErrorLine error={accept.error} />
    </DiwanSection>
  );
};

/** One click to support it; the count, never the names. */
const Support = ({ p }: { readonly p: Petition }) => {
  const t = useTranslations("diwan.society.petition");
  const locale = useLocale() as Locale;
  const support = usePetitionAction("support");
  const open = p.status === "open";
  let note: string | null = null;
  if (open && !p.can_sign && !p.mine) {
    note = t("whoSigns", { domain: p.domain });
  } else if (p.status === "submitted" && p.submitted_at) {
    note = t("submitted", { date: formatLongDate(p.submitted_at, locale) });
  }
  return (
    <DiwanSection
      id="support"
      meta={t("count", {
        count: formatNumber(Number(p.supporters)),
        required: formatNumber(p.required),
      })}
      title={t("supportTitle")}
    >
      {open && (p.can_sign || p.mine) ? (
        <div className="flex flex-wrap items-center gap-4">
          <Button
            disabled={support.isPending}
            onClick={() => support.mutate({ id: p.id, on: !p.mine })}
            size="sm"
            variant={p.mine ? "outline" : "default"}
          >
            {p.mine ? t("withdrawSupport") : t("support")}
          </Button>
          {p.mine ? (
            <span className="type-caption">{t("youSupport")}</span>
          ) : null}
        </div>
      ) : null}
      {note ? <p className="type-body text-text-secondary">{note}</p> : null}
      <p className="type-caption text-text-secondary">{t("namesStay")}</p>
      <ErrorLine error={support.error} />
    </DiwanSection>
  );
};

/**
 * A petition to charter a chapter (decisions.md, Chapters; ISAL-CHP-01,
 * 4.1): its words, the first officers and the faculty adviser it names,
 * each accepting here, and one click to support it for Members of that
 * university, the way a motion is supported. Who signed is never shown
 * here: only the count.
 */
export const ChapterPetition = ({ slug }: { readonly slug: string }) => {
  const t = useTranslations("diwan.society.petition");
  const locale = useLocale() as Locale;
  const petition = usePetition(slug);
  if (petition.isPending) {
    return <PageSpinner />;
  }
  const p = petition.data;
  if (!p) {
    return (
      <DiwanPage title={t("notFoundTitle")}>
        <EmptyLine action={{ href: "/account", label: t("toToday") }}>
          {t("notFound")}
        </EmptyLine>
      </DiwanPage>
    );
  }
  const lines = [
    {
      key: "localChanges" as const,
      text: localized(p, "local_changes", locale),
    },
    { key: "recognition" as const, text: localized(p, "recognition", locale) },
  ].filter((line) => line.text);
  const closes =
    p.closes_at && p.status === "open"
      ? ` · ${t("closes", { date: formatLongDate(p.closes_at, locale) })}`
      : "";
  return (
    <DiwanPage
      narrow
      title={t("title", { chapter: localized(p, "chapter", locale) })}
    >
      <p className="type-caption" role="status">
        {t(`statuses.${p.status as "draft" | "open" | "submitted"}`)}
        {closes}
      </p>
      <DiwanSection id="text" title={t("textTitle")}>
        <p className="type-body max-w-[60ch] whitespace-pre-line">
          {localized(p, "body", locale)}
        </p>
      </DiwanSection>
      <Officers p={p} />
      {lines.map((line) => (
        <DiwanSection id={line.key} key={line.key} title={t(line.key)}>
          <p className="type-body max-w-[60ch] whitespace-pre-line">
            {line.text}
          </p>
        </DiwanSection>
      ))}
      <Support p={p} />
      <ErrorLine error={petition.error} />
    </DiwanPage>
  );
};

/**
 * On Today while there is a petition this person may support, or one that
 * waits on their acceptance (decisions.md, The site: Today).
 */
export const ChapterPetitions = () => {
  const t = useTranslations("diwan.society.petition");
  const locale = useLocale() as Locale;
  const { supabase } = useAuth();
  const petitions = useQuery({
    queryFn: async () =>
      unwrap(await supabase.schema("api").rpc("my_chapter_petitions")) ?? [],
    queryKey: [...KEY, "mine"],
  });
  if (!petitions.data?.length) {
    return null;
  }
  return (
    <Section id="petitions" title={t("todayTitle")}>
      <RowList>
        {petitions.data.map((p) => (
          <li className="grid gap-1" key={p.slug}>
            <Link className="link font-medium" href={petitionPath(p.slug)}>
              {t("title", { chapter: localized(p, "chapter", locale) })}
            </Link>
            <span className="type-caption">
              {p.awaiting_me
                ? t("awaitingYou")
                : t("count", {
                    count: formatNumber(Number(p.supporters)),
                    required: formatNumber(p.required),
                  })}
            </span>
          </li>
        ))}
      </RowList>
    </Section>
  );
};
