import { describe, expect, test } from "vitest";
import ar from "./messages/ar.json";
import en from "./messages/en.json";
import isalAr from "./messages/isal/ar.json";
import isalEn from "./messages/isal/en.json";

const SHORT_FORM = /\bI?SAL\b(?!-)/u;

/** Every string's path, arrays read as objects keyed by index. */
const paths = (value: unknown, prefix = ""): string[] =>
  value && typeof value === "object"
    ? Object.entries(value).flatMap(([key, item]) =>
        paths(item, prefix ? `${prefix}.${key}` : key)
      )
    : [prefix];

describe("ISAL-MED-02's strings", () => {
  test("rewrite only strings the messages have", () => {
    const english = new Set(paths(en));
    const arabic = new Set(paths(ar));
    for (const path of paths(isalEn)) {
      expect(english.has(path), path).toBe(true);
    }
    for (const path of paths(isalAr)) {
      expect(arabic.has(path), path).toBe(true);
    }
  });

  test("never say the short form or the first name in public copy", () => {
    const text = JSON.stringify([isalEn, isalAr]);
    expect(text).not.toMatch(SHORT_FORM);
    expect(text).not.toContain("AUIB Society");
    expect(text).not.toContain("جمعية الفنون والآداب في الجامعة");
  });
});
