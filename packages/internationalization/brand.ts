import { brand, inBrand } from "@repo/config";
import isalAr from "./messages/isal/ar.json";
import isalEn from "./messages/isal/en.json";

/**
 * The messages as the brand this build wears says them (@repo/config,
 * `brand`). Under ISAL-MED-02 (from January 9, 2027) the Society's name,
 * handle and the lines its guide rewrites change: first every mention of
 * the first brand's name, handle and codes (`inBrand`), then the strings in
 * messages/isal, which replace theirs whole. Under either brand, the domain
 * in the copy is project.domain, so moving the site is one value.
 */
interface Tree {
  [key: string]: unknown;
}

const rewrite = (value: unknown, overlay: unknown): unknown => {
  if (typeof overlay === "string") {
    return overlay;
  }
  if (typeof value === "string") {
    return inBrand(value);
  }
  if (Array.isArray(value)) {
    const over = (overlay ?? {}) as Tree;
    return value.map((item, index) => rewrite(item, over[String(index)]));
  }
  if (value && typeof value === "object") {
    const over = (overlay ?? {}) as Tree;
    return Object.fromEntries(
      Object.entries(value as Tree).map(([key, item]) => [
        key,
        rewrite(item, over[key]),
      ])
    );
  }
  return value;
};

const overlays: Record<string, unknown> = { ar: isalAr, en: isalEn };

/** A locale's messages, as this build's brand says them. */
export const brandMessages = <T>(messages: T, locale: string): T =>
  rewrite(messages, brand === "isal" ? overlays[locale] : undefined) as T;
