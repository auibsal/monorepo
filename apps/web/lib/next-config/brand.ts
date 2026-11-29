import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The brand this build wears, for next.config.ts, which can't load
 * @repo/config itself: the same switch (NEXT_PUBLIC_BRAND over
 * project.json's `brand`), read the same way. The file is read rather than
 * imported, as next.config runs from apps/web and imports stay in the app.
 */
const fromFile = (): "isal" | "sal" => {
  const project = JSON.parse(
    readFileSync(
      join(process.cwd(), "..", "..", "packages", "config", "project.json"),
      "utf8"
    )
  ) as { brand: "isal" | "sal" };
  return project.brand;
};

export const buildBrand: "isal" | "sal" =
  process.env.NEXT_PUBLIC_BRAND === "isal" ||
  process.env.NEXT_PUBLIC_BRAND === "sal"
    ? process.env.NEXT_PUBLIC_BRAND
    : fromFile();
