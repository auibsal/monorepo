import type { Part } from "@repo/brand/components/sal/pattern";

/**
 * Which of the Society's parts a page belongs to (ISAL-MED-02, section
 * 07), by its address without the language: a part's pages carry its
 * committee color as a thin top bar; everything else is the Society's,
 * lapis.
 */
const PREFIXES: [string, Part][] = [
  ["/qirtas", "qirtas"],
  ["/company", "company"],
  ["/next-stop", "next-stop"],
  ["/events", "events"],
  ["/join/typewriter-tour", "tour"],
  ["/partners", "partnerships"],
];

/** The part of a page, from its path without the language prefix. */
export const partOfPath = (path: string): Part => {
  for (const [prefix, part] of PREFIXES) {
    if (path === prefix || path.startsWith(`${prefix}/`)) {
      return part;
    }
  }
  return "society";
};
