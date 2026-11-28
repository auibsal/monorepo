import { brand } from "@repo/config";

/**
 * The SAL logo files , used exactly as supplied in
 * packages/brand/assets/logos and copied byte-for-byte to the app's public/brand
 * (tokens.test.ts checks). Never redrawn, recolored or rebuilt in code. The
 * light files are for white and paper; the reversed files for crimson and
 * ink. The logo appears once per page.
 */
interface LogoFile {
  /** Width ÷ height, from the file's viewBox. */
  readonly aspect: number;
  readonly onDark: string;
  readonly onLight: string;
}

const salLogos = {
  /** Anything public: the homepage hero, calls, certificates. */
  bilingual: {
    aspect: 3290.11 / 1099.22,
    onDark: "/brand/sal-lockup-bilingual-reversed.svg",
    onLight: "/brand/sal-lockup-bilingual.svg",
  },
  /** The default on English pages: headers, covers, letterheads. */
  horizontal: {
    aspect: 2017.86 / 1009,
    onDark: "/brand/sal-lockup-horizontal-reversed.svg",
    onLight: "/brand/sal-lockup-horizontal.svg",
  },
  /** The default on Arabic pages: the Arabic lockup, symbol on the right. */
  "horizontal-ar": {
    aspect: 2108.2 / 1099.22,
    onDark: "/brand/sal-lockup-horizontal-ar-reversed.svg",
    onLight: "/brand/sal-lockup-horizontal-ar.svg",
  },
  /** Square spaces, stickers and merchandise. */
  stacked: {
    aspect: 997.8 / 1857.19,
    onDark: "/brand/sal-lockup-stacked-reversed.svg",
    onLight: "/brand/sal-lockup-stacked.svg",
  },
  /** The symbol alone, once the name appears elsewhere (24 px tall minimum). */
  symbol: {
    aspect: 864 / 1039,
    onDark: "/brand/sal-symbol-white.svg",
    onLight: "/brand/sal-symbol.svg",
  },
} as const satisfies Record<string, LogoFile>;

/** ISAL-MED-02's kit, as supplied (packages/brand/assets/logos/isal). */
const ISAL = "/brand/isal/ISAL-MED-02";

/** The aspect of each ISAL file, from its viewBox. */
const isalAspect = {
  bookmark: 187.92 / 224.88,
  "horizontal-AR": 525.12 / 328.08,
  "horizontal-EN": 525.12 / 276,
  "stacked-EN": 155.04 / 276,
} as const;

/**
 * ISAL-MED-02's logos (the guide, section 04): the horizontal lockup in
 * the piece's language (the primary), the stacked lockup for square spaces,
 * and the Bookmark alone below the lockup's smallest size. Lapis on white,
 * paper and light grounds; white on lapis, a committee color, ink and dark
 * mode. The wordmarks alone and every one-line version are retired; the
 * multilingual lockup is for permanent signs only and is not on the site.
 */
const isalLogos = {
  bilingual: {
    aspect: isalAspect["horizontal-EN"],
    onDark: `${ISAL}-lockup-horizontal-white-EN.svg`,
    onLight: `${ISAL}-lockup-horizontal-lapis-EN.svg`,
  },
  horizontal: {
    aspect: isalAspect["horizontal-EN"],
    onDark: `${ISAL}-lockup-horizontal-white-EN.svg`,
    onLight: `${ISAL}-lockup-horizontal-lapis-EN.svg`,
  },
  "horizontal-ar": {
    aspect: isalAspect["horizontal-AR"],
    onDark: `${ISAL}-lockup-horizontal-white-AR.svg`,
    onLight: `${ISAL}-lockup-horizontal-lapis-AR.svg`,
  },
  stacked: {
    aspect: isalAspect["stacked-EN"],
    onDark: `${ISAL}-lockup-stacked-white-EN.svg`,
    onLight: `${ISAL}-lockup-stacked-lapis-EN.svg`,
  },
  symbol: {
    aspect: isalAspect.bookmark,
    onDark: `${ISAL}-bookmark-white.svg`,
    onLight: `${ISAL}-bookmark-lapis.svg`,
  },
} as const satisfies Record<string, LogoFile>;

/** The logos of the brand this build wears (@repo/config, `brand`). */
export const logos: Record<keyof typeof salLogos, LogoFile> =
  brand === "isal" ? isalLogos : salLogos;

export type LogoVariant = keyof typeof salLogos;

/** The avatar: white Bookmark on lapis (ISAL) or the first brand's on crimson. */
export const avatar =
  brand === "isal" ? `${ISAL}-avatar-lapis.svg` : "/brand/sal-avatar.svg";

/** Every file in packages/brand/assets/logos, as published under public/brand. */
export const logoFiles = [
  "sal-avatar.svg",
  "sal-lockup-bilingual-reversed.svg",
  "sal-lockup-bilingual.svg",
  "sal-lockup-horizontal-ar-reversed.svg",
  "sal-lockup-horizontal-ar.svg",
  "sal-lockup-horizontal-reversed.svg",
  "sal-lockup-horizontal.svg",
  "sal-lockup-stacked-reversed.svg",
  "sal-lockup-stacked.svg",
  "sal-symbol-white.svg",
  "sal-symbol.svg",
  "sal-wordmark-ar-reversed.svg",
  "sal-wordmark-ar.svg",
  "sal-wordmark-en-reversed.svg",
  "sal-wordmark-en.svg",
] as const;

/**
 * ISAL-MED-02's screen files under public/brand/isal: every lockup and
 * Bookmark, and the avatars. The seal is not among them: there is no loose
 * digital copy (the guide, The seal), so the site places it only on
 * certificates and charters.
 */
export const isalLogoFiles = [
  ...(["horizontal", "stacked"] as const).flatMap((layout) =>
    (["lapis", "ink", "white"] as const).flatMap((color) =>
      (["EN", "AR", "CKB", "KMR"] as const).map(
        (language) =>
          `ISAL-MED-02-lockup-${layout}-${color}-${language}.svg` as const
      )
    )
  ),
  "ISAL-MED-02-bookmark-lapis.svg",
  "ISAL-MED-02-bookmark-ink.svg",
  "ISAL-MED-02-bookmark-white.svg",
  "ISAL-MED-02-avatar-lapis.svg",
  "ISAL-MED-02-avatar-ink.svg",
] as const;
