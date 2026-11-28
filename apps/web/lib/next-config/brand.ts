import project from "../../../../packages/config/project.json" with {
  type: "json",
};

/**
 * The brand this build wears, for next.config.ts, which can't load
 * @repo/config itself: the same switch (NEXT_PUBLIC_BRAND over
 * project.json's `brand`), read the same way.
 */
export const buildBrand: "isal" | "sal" =
  process.env.NEXT_PUBLIC_BRAND === "isal" ||
  process.env.NEXT_PUBLIC_BRAND === "sal"
    ? process.env.NEXT_PUBLIC_BRAND
    : (project.brand as "isal" | "sal");
