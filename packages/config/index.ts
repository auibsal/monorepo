import { z } from "zod";
import raw from "./project.json" with { type: "json" };

/** Every locale the template ships configuration for. */
/**
 * The brands the site can wear. "sal" is the first brand (AUIB Society of
 * Arts and Letters); "isal" is ISAL-MED-02 Brand and Identity, the Iraqi
 * Society of Arts and Letters, which goes live on Saturday, January 9,
 * 2027. One switch: `brand` in project.json, or NEXT_PUBLIC_BRAND at build
 * time (previews and tests). Switch day is that one value and a deploy.
 */
export const brands = ["sal", "isal"] as const;
export type Brand = (typeof brands)[number];

export const supportedLocales = ["ar", "en", "ckb"] as const;
export type SupportedLocale = (typeof supportedLocales)[number];

const channelSchema = z
  .object({
    handle: z.string().min(1),
    kind: z.enum(["instagram", "telegram", "youtube", "linkedin"]),
    url: z.url(),
  })
  .strict();

/** What a brand changes: the Society's names and its channels. */
const editionSchema = z
  .object({
    channels: z.array(channelSchema),
    handle: z.string().min(1),
    name: z.string().min(1),
    nameAr: z.string().min(1),
    orgName: z.string().min(1),
    orgNameAr: z.string().min(1),
    shortName: z.string().min(1),
  })
  .strict();

const rawSchema = z
  .object({
    brand: z.enum(brands),
    /**
     * AUIB's public calendar (iCal): its dates sit beside the Society's on
     * Events, and its semesters are the Society's terms.
     */
    campusCalendar: z.url(),
    /**
     * The Society's channels, in the footer and the Organization's sameAs
     * (one list). YouTube and LinkedIn join it once their addresses exist.
     */
    channels: z.array(channelSchema),
    /**
     * The one domain: the site's address and every mailbox are built from
     * it, so moving to theiraqisal.org is this one value.
     */
    domain: z.string().min(1),
    /** The Society's handle on every platform, without the @. */
    handle: z.string().min(1),
    /** The next brand's names and channels (see `brands`). */
    editions: z.object({ isal: editionSchema }).strict(),
    /** Qirtas, the Society's paper (decisions.md: set, not a setting). */
    journal: z.object({
      name_ar: z.string().min(1),
      name_en: z.string().min(1),
    }),
    locale: z
      .object({
        default: z.enum(supportedLocales),
        enabled: z.array(z.enum(supportedLocales)).nonempty(),
      })
      .refine((locale) => locale.enabled.includes(locale.default), {
        message: "locale.default must be one of locale.enabled",
      }),
    /**
     * The Society's role addresses (decisions.md, Channels and email):
     * hello@ sends the site's emails and takes replies; qirtas@ sends the
     * Sunday Paper and takes its replies; security@ is in security.txt;
     * the rest are where Contact routes each topic.
     */
    mailboxes: z
      .object({
        accessibility: z.string().regex(/^[a-z]+$/u),
        hello: z.string().regex(/^[a-z]+$/u),
        letters: z.string().regex(/^[a-z]+$/u),
        nextstop: z.string().regex(/^[a-z]+$/u),
        partners: z.string().regex(/^[a-z]+$/u),
        press: z.string().regex(/^[a-z]+$/u),
        privacy: z.string().regex(/^[a-z]+$/u),
        qirtas: z.string().regex(/^[a-z]+$/u),
        security: z.string().regex(/^[a-z]+$/u),
        tips: z.string().regex(/^[a-z]+$/u),
      })
      .strict(),
    motto: z.object({ ar: z.string().min(1), en: z.string().min(1) }),
    name: z.string().min(1),
    nameAr: z.string().min(1),
    orgName: z.string().min(1),
    orgNameAr: z.string().min(1),
    orgSlug: z.string().min(1),
    /**
     * Where the member portal (the Diwan) and the API live on the one site:
     * auibsal.org/diwan and auibsal.org/api. The language prefix comes first
     * (/ar/diwan/events); API paths carry none. The key keeps the code name.
     */
    paths: z.object({
      api: z.string().startsWith("/"),
      diwan: z.string().startsWith("/"),
    }),
    region: z.object({
      country: z.string().length(2),
      currency: z.string().length(3),
      numberingSystem: z.enum(["latn", "arab"]),
      timeZone: z.string().min(1),
      weekStartsOn: z.number().int().min(0).max(6),
    }),
    repoUrl: z.url(),
    shortName: z.string().min(1),
    slug: z.string().min(1),
    /**
     * Hudhud's sticker set on Telegram (t.me/addstickers/<name>): the bot
     * reads it and follows some replies with one (lib/api/bot/stickers.ts).
     * Empty sends none.
     */
    telegram: z.object({ stickerSet: z.string() }).strict(),
  })
  .strict();

const parsed = rawSchema.parse(raw);

const envBrand = process.env.NEXT_PUBLIC_BRAND;

/** The brand this build wears (see `brands`). */
export const brand: Brand = (brands as readonly string[]).includes(
  envBrand ?? ""
)
  ? (envBrand as Brand)
  : parsed.brand;

const mailbox = (local: string) => `${local}@${parsed.domain}`;

const { editions, mailboxes, ...rest } = parsed;

export const project = {
  ...rest,
  ...(brand === "isal" ? editions.isal : {}),
  brand,
  mailboxes: Object.fromEntries(
    Object.entries(mailboxes).map(([key, local]) => [key, mailbox(local)])
  ) as Record<keyof typeof mailboxes, string>,
  /** hello@: the site's emails and replies. */
  supportEmail: mailbox(mailboxes.hello),
  /** The one site: the public pages, the Diwan under /diwan, the API under /api. */
  url: `https://${parsed.domain}`,
};

export type Project = typeof project;

const FIRST_NAME = "AUIB Society of Arts and Letters";
const FIRST_NAME_AR =
  /(^|[\s«(،:])([وبلف]?)جمعية الفنون والآداب(?: في الجامعة الأمريكية)?/gu;
const NAME_AR_PLAIN = "الجمعية العراقية للفنون والآداب";
const FIRST_SHORT = [
  [/\bSAL · /gu, ""],
  [/\byour SAL account\b/gu, "your Society account"],
  [/\ba SAL account\b/gu, "a Society account"],
  [/\bat SAL\b/gu, "at the Society"],
  [/\bSAL\b(?![- ]Platform)(?!-)/gu, "the Society"],
] as const;

/** Document and form codes: SAL-GOV-01 under the first brand, ISAL-GOV-01 under ISAL-MED-02. */
export const codePrefix = brand === "isal" ? "ISAL" : "SAL";

/** A document or form code in this brand: `code("EXB-01")` is "SAL-EXB-01" or "ISAL-EXB-01". */
export const code = (suffix: string) => `${codePrefix}-${suffix}`;

/**
 * A code without its prefix ("GOV-04" for SAL-GOV-04 or ISAL-GOV-04), so
 * codes read back from Notion match in either brand's form until every
 * document is recoded.
 */
const CODE_PREFIX = /^I?SAL-/u;

export const codeSuffix = (value: string) => value.replace(CODE_PREFIX, "");

/**
 * Text as this build's brand says it: the domain is project.domain, and
 * under ISAL-MED-02 the first brand's name, handle, codes and short form
 * become the Society's new ones. For copy kept in code (emails, Hudhud,
 * documents) that was written under the first brand.
 */
export const inBrand = (text: string): string => {
  let out = text.replaceAll("auibsal.org", parsed.domain);
  if (brand !== "isal") {
    return out;
  }
  out = out
    .replaceAll(FIRST_NAME, project.name)
    .replace(
      FIRST_NAME_AR,
      (_, before: string, prefix: string) =>
        `${before}${prefix === "ل" ? `ل${NAME_AR_PLAIN.slice(1)}` : `${prefix}${NAME_AR_PLAIN}`}`
    )
    .replace(/@auibsal(?!_)/gu, `@${project.handle}`)
    .replace(/\bSAL-(?=[A-Z]{3}\b)/gu, "ISAL-");
  for (const [pattern, replacement] of FIRST_SHORT) {
    out = out.replace(pattern, replacement);
  }
  return out;
};

/** Every string in a value (and every string a function in it returns) in this brand. */
export const allInBrand = <T>(value: T): T => {
  if (typeof value === "string") {
    return inBrand(value) as T;
  }
  if (typeof value === "function") {
    return ((...args: unknown[]) =>
      allInBrand((value as (...a: unknown[]) => unknown)(...args))) as T;
  }
  if (Array.isArray(value)) {
    return value.map(allInBrand) as T;
  }
  if (
    value &&
    typeof value === "object" &&
    !("$$typeof" in value) &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, allInBrand(item)])
    ) as T;
  }
  return value;
};
