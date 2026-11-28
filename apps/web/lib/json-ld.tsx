import { project } from "@repo/config";
import { localizedPath } from "@repo/internationalization";
import { brandIcons } from "@/lib/brand-icons";

type Thing = Record<string, unknown>;

/**
 * Structured data for search engines (schema.org JSON-LD). `<` is escaped so
 * text from the database can never close the script tag.
 */
export const JsonLd = ({ data }: { readonly data: Thing }) => (
  <script
    // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON with < escaped, not HTML
    dangerouslySetInnerHTML={{
      __html: JSON.stringify({
        "@context": "https://schema.org",
        ...data,
      }).replace(/</gu, "\\u003c"),
    }}
    type="application/ld+json"
  />
);

const pageUrl = (locale: string, path: string) =>
  `${project.url}${localizedPath(locale, path)}`;

export const organization = (): Thing => ({
  "@id": `${project.url}/#organization`,
  "@type": "Organization",
  alternateName: [project.shortName, project.nameAr],
  email: project.supportEmail,
  logo: `${project.url}${brandIcons.svg}`,
  name: project.name,
  parentOrganization: {
    "@type": "CollegeOrUniversity",
    name: "American University of Iraq – Baghdad",
  },
  sameAs: project.channels.map((channel) => channel.url),
  url: project.url,
});

export const eventLd = (
  locale: string,
  e: {
    /** Who can come, in words ("Everyone", "Members only"); null when invited only. */
    audience?: string | null;
    ends_at: string | null;
    image?: string | null;
    name: string;
    slug: string;
    starts_at: string;
    summary?: string | null;
    venue?: string | null;
  }
): Thing => ({
  "@type": "Event",
  audience: e.audience
    ? { "@type": "Audience", audienceType: e.audience }
    : undefined,
  description: e.summary ?? undefined,
  endDate: e.ends_at ?? undefined,
  eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
  // Only an event that will happen is described (a canceled one has no
  // structured data: the vocabulary's word for it isn't American spelling).
  eventStatus: "https://schema.org/EventScheduled",
  image: e.image ?? undefined,
  inLanguage: locale,
  // The Society has no money (decisions.md, Money): every event is free.
  isAccessibleForFree: true,
  location: {
    "@type": "Place",
    address: {
      "@type": "PostalAddress",
      addressCountry: "IQ",
      addressLocality: "Baghdad",
    },
    name: e.venue ?? "American University of Iraq – Baghdad",
  },
  name: e.name,
  organizer: { "@id": `${project.url}/#organization` },
  startDate: e.starts_at,
  url: pageUrl(locale, `/events/${e.slug}`),
});

/**
 * A Qirtas piece: a NewsArticle in News, an Article elsewhere, with when
 * it was published and last changed. A byline that is "Anonymous" (or
 * none) names the Society as author, never a person.
 */
export const articleLd = (
  locale: string,
  a: {
    anonymous?: boolean;
    author?: string | null;
    image?: string | null;
    modifiedAt?: string | null;
    news?: boolean;
    path: string;
    publishedAt?: string | null;
    title: string;
  }
): Thing => ({
  "@type": a.news ? "NewsArticle" : "Article",
  author:
    a.author && !a.anonymous
      ? { "@type": "Person", name: a.author }
      : { "@id": `${project.url}/#organization` },
  dateModified: a.modifiedAt ?? a.publishedAt ?? undefined,
  datePublished: a.publishedAt ?? undefined,
  headline: a.title,
  image: a.image ?? undefined,
  inLanguage: locale,
  mainEntityOfPage: pageUrl(locale, a.path),
  // The Trust Project's machine-readable indicators, on News pieces.
  ...(a.news
    ? {
        publishingPrinciples: pageUrl(locale, "/library/editorial-standards"),
      }
    : {}),
  publisher: { "@id": `${project.url}/#organization` },
});

/**
 * A Next Stop episode (decisions.md, Next Stop): a TVEpisode in the
 * Society's series, with its video as a VideoObject.
 */
export const episodeLd = (
  locale: string,
  episode: {
    description: string | null;
    duration?: number | null;
    image?: string | null;
    number: number | null;
    released: string | null;
    slug: string;
    title: string;
    youtubeId: string;
  }
): Thing => {
  const url = pageUrl(locale, `/next-stop/episodes/${episode.slug}`);
  return {
    "@type": "TVEpisode",
    datePublished: episode.released ?? undefined,
    description: episode.description ?? undefined,
    episodeNumber: episode.number ?? undefined,
    inLanguage: locale,
    name: episode.title,
    partOfSeries: {
      "@type": "TVSeries",
      name: "Next Stop",
      url: pageUrl(locale, "/next-stop"),
    },
    productionCompany: { "@id": `${project.url}/#organization` },
    url,
    video: {
      "@type": "VideoObject",
      description: episode.description ?? episode.title,
      duration: episode.duration ? `PT${episode.duration}S` : undefined,
      embedUrl: `https://www.youtube-nocookie.com/embed/${episode.youtubeId}`,
      name: episode.title,
      thumbnailUrl: episode.image ?? undefined,
      uploadDate: episode.released ?? undefined,
    },
  };
};
