import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { isalLogoFiles, logoFiles } from "./lib/logos";
import {
  type BrandTokens,
  brandTokensPath,
  type DtcgNode,
  flattenDtcg,
  isalTokensPath,
  renderBrandTokens,
  renderIsalBrandTokens,
  renderIsalTokens,
  renderTokens,
  splitColors,
} from "./scripts/tokens";

const tokens = JSON.parse(readFileSync(brandTokensPath, "utf8")) as BrandTokens;
const { palette, roles } = splitColors(tokens);

const hex = (theme: "light" | "dark", role: string) => {
  const value = roles[role]?.[theme] ?? "";
  return palette[value.slice(1, -1)] ?? "";
};

const luminance = (color: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.039_28 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};

const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
};

/**
 * Every text pair the brand's roles allow, in both modes (packages/brand/assets/tokens.json,
 * "Color roles"): text and secondary text on the page and on Qirtas's
 * reading ground, the accent as text, text on the accent button and on the
 * band. Rules (`line`) carry no words and are not checked.
 */
const textPairs: [string, string][] = [
  ["text", "surface"],
  ["text", "surface-reading"],
  ["text-secondary", "surface"],
  ["text-secondary", "surface-reading"],
  ["accent", "surface"],
  ["accent", "surface-reading"],
  ["on-accent", "accent"],
  ["on-band", "band"],
];

/** Fixed pairs outside the roles: the footer is ink, with white text, in both modes. */
const fixedPairs: [string, string][] = [
  ["white", "ink"],
  ["mist", "ink"],
  ["ash", "paper"],
];

describe("SAL tokens (packages/brand/assets/tokens.json)", () => {
  test("the palette is the brand's six colors and three reserved tones", () => {
    expect(Object.keys(palette).sort()).toEqual(
      [
        "ash",
        "crimson",
        "crimson-700",
        "ink",
        "mist",
        "paper",
        "slate",
        "stone",
        "white",
      ].sort()
    );
  });

  test("the roles are the brand's ten", () => {
    expect(Object.keys(roles).sort()).toEqual(
      [
        "accent",
        "band",
        "footer",
        "line",
        "on-accent",
        "on-band",
        "surface",
        "surface-reading",
        "text",
        "text-secondary",
      ].sort()
    );
  });

  test("every role references a palette color in both themes", () => {
    for (const [role, value] of Object.entries(roles)) {
      for (const theme of ["light", "dark"] as const) {
        expect(palette, `${theme}.${role}`).toHaveProperty(
          value[theme].slice(1, -1)
        );
      }
    }
  });

  test("crimson never sits on ink as text or accent", () => {
    expect(hex("dark", "surface")).toBe(palette.ink);
    for (const role of ["text", "text-secondary", "accent"]) {
      expect(hex("dark", role)).not.toBe(palette.crimson);
    }
  });

  for (const theme of ["light", "dark"] as const) {
    test(`text pairs reach 4.5:1 (${theme})`, () => {
      for (const [fg, bg] of textPairs) {
        expect(
          ratio(hex(theme, fg), hex(theme, bg)),
          `${fg} on ${bg}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  test("the brand's fixed pairs reach 4.5:1", () => {
    for (const [fg, bg] of fixedPairs) {
      expect(
        ratio(palette[fg] ?? "", palette[bg] ?? ""),
        `${fg} on ${bg}`
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("no retired token is emitted", () => {
    const css = renderTokens(tokens) + renderBrandTokens(tokens);
    for (const retired of [
      "crimson-50",
      "ink-70",
      "ink-50",
      "--rule:",
      "--sal-rule:",
      "surface-tint",
      "text-meta",
      "--title",
      "accent-line",
      "--frame:",
      "--offset:",
      "radius-card",
      "radius-swatch",
      "radius-key",
    ]) {
      expect(css).not.toContain(retired);
    }
  });

  test("tokens.css files are generated from packages/brand/assets/tokens.json", () => {
    expect(
      readFileSync(join(import.meta.dirname, "styles", "tokens.css"), "utf8")
    ).toBe(renderTokens(tokens));
    expect(
      readFileSync(
        join(import.meta.dirname, "styles", "isal-tokens.css"),
        "utf8"
      )
    ).toBe(renderIsalTokens(isal).trimStart());
    expect(
      readFileSync(join(brandTokensPath, "..", "tokens.css"), "utf8")
    ).toBe(renderBrandTokens(tokens));
  });
});

describe("SAL logos (packages/brand/assets/logos)", () => {
  const brandDir = join(brandTokensPath, "..", "logos");
  for (const app of ["web"]) {
    test(`apps/${app}/public/brand holds the brand's files unchanged`, () => {
      for (const file of logoFiles) {
        const ours = readFileSync(
          join(
            import.meta.dirname,
            "..",
            "..",
            "apps",
            app,
            "public",
            "brand",
            file
          )
        );
        expect(ours.equals(readFileSync(join(brandDir, file))), file).toBe(
          true
        );
      }
    });
  }

  test("the first brand's icon is its avatar", () => {
    const icon = readFileSync(
      join(
        import.meta.dirname,
        "..",
        "..",
        "apps",
        "web",
        "public",
        "icons",
        "sal-icon.svg"
      )
    );
    expect(icon.equals(readFileSync(join(brandDir, "sal-avatar.svg")))).toBe(
      true
    );
  });
});

describe("ISAL-MED-02 logos (packages/brand/assets/logos/isal)", () => {
  const kit = join(brandTokensPath, "..", "logos", "isal");
  const published = join(
    import.meta.dirname,
    "..",
    "..",
    "apps",
    "web",
    "public",
    "brand",
    "isal"
  );

  test("apps/web/public/brand/isal holds the kit's files unchanged", () => {
    for (const file of isalLogoFiles) {
      expect(
        readFileSync(join(published, file)).equals(
          readFileSync(join(kit, file))
        ),
        file
      ).toBe(true);
    }
  });

  test("the kit is complete: two layouts, three colors, four languages, the Bookmark, the seal and the avatars", () => {
    const files = readdirSync(kit);
    for (const file of isalLogoFiles) {
      expect(files, file).toContain(file);
      expect(files, file).toContain(file.replace(".svg", ".png"));
    }
    expect(files).toContain("ISAL-MED-02-seal-lapis.svg");
    expect(files).toContain("ISAL-MED-02-seal-ink.svg");
  });

  test("the seal is never a loose public file", () => {
    expect(readdirSync(published).some((f) => f.includes("seal"))).toBe(false);
  });
});

// decisions.md, The site: "Where files live": AUIB's standard logo set is
// in the brand kit; the site's public/institutions is its copy.
describe("AUIB's logo set (packages/brand/assets/logos/auib)", () => {
  const auibDir = join(brandTokensPath, "..", "logos", "auib");
  const served = join(
    import.meta.dirname,
    "..",
    "..",
    "apps",
    "web",
    "public",
    "institutions"
  );
  test("apps/web/public/institutions holds the set unchanged", () => {
    const files = readdirSync(auibDir).filter(
      (f) => f.endsWith(".svg") || f.endsWith(".png")
    );
    expect(files.length).toBeGreaterThan(0);
    expect(readdirSync(served).sort()).toEqual(files.sort());
    for (const file of files) {
      expect(
        readFileSync(join(served, file)).equals(
          readFileSync(join(auibDir, file))
        ),
        file
      ).toBe(true);
    }
  });
});

const HEX = /^#[0-9A-F]{6}$/u;

const isal = JSON.parse(readFileSync(isalTokensPath, "utf8")) as DtcgNode;
const isalTokens = flattenDtcg(isal);
const isalHex = (path: string) => String(isalTokens.get(path) ?? "");

describe("ISAL-MED-02 tokens (packages/brand/assets/isal/tokens.json)", () => {
  test("every token is W3C Design Tokens: a $value under a group with a $type", () => {
    const untyped: string[] = [];
    const walk = (node: DtcgNode, path: string[], type?: string) => {
      const own = node.$type ?? type;
      if ("$value" in node) {
        if (!own) {
          untyped.push(path.join("."));
        }
        return;
      }
      for (const [key, child] of Object.entries(node)) {
        if (!key.startsWith("$") && child && typeof child === "object") {
          walk(child as DtcgNode, [...path, key], own);
        }
      }
    };
    walk(isal, []);
    expect(untyped).toEqual([]);
  });

  test("every brand color is a USWDS grade scale, 5 to 90, with its brand value on it", () => {
    const brandValues: Record<string, [string, string]> = {
      clay: ["50", "#A65A33"],
      crimson: ["60", "#9C213E"],
      green: ["60", "#2F6B45"],
      lapis: ["70", "#1D3C78"],
      ochre: ["60", "#8A6420"],
      plum: ["70", "#6B3A5E"],
      teal: ["60", "#1F6F6B"],
    };
    for (const [name, [grade, value]] of Object.entries(brandValues)) {
      for (const step of [
        "5",
        "10",
        "20",
        "30",
        "40",
        "50",
        "60",
        "70",
        "80",
        "90",
      ]) {
        expect(isalHex(`color.${name}.${step}`), `${name}-${step}`).toMatch(
          HEX
        );
      }
      expect(isalHex(`color.${name}.${grade}`)).toBe(value);
    }
    expect(isalHex("color.paper")).toBe("#F5F2EE");
    expect(isalHex("color.stone")).toBe("#E2DDD6");
    expect(isalHex("color.ash")).toBe("#5C6568");
    expect(isalHex("color.ink")).toBe("#273236");
    expect(isalHex("color.dark.page")).toBe("#141A1D");
    expect(isalHex("color.dark.text")).toBe("#ECE8E1");
    expect(isalHex("color.dark.secondary")).toBe("#A3ACAF");
    expect(isalHex("role.dark.accent")).toBe("#B1C9F2");
  });

  for (const theme of ["light", "dark"] as const) {
    test(`every text pair passes WCAG 2.2 AA (${theme})`, () => {
      for (const [fg, bg] of textPairs) {
        expect(
          ratio(isalHex(`role.${theme}.${fg}`), isalHex(`role.${theme}.${bg}`)),
          `${fg} on ${bg}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  test("white text passes on every committee color, and on ink", () => {
    for (const ground of [
      "color.lapis.70",
      "color.clay.50",
      "color.crimson.60",
      "color.teal.60",
      "color.green.60",
      "color.ochre.60",
      "color.plum.70",
      "color.ink",
    ]) {
      expect(ratio("#FFFFFF", isalHex(ground)), ground).toBeGreaterThanOrEqual(
        4.5
      );
    }
  });

  test("no brand color sits on ink: the dark page's text and links are not brand values", () => {
    const brandColors = [
      "lapis.70",
      "clay.50",
      "crimson.60",
      "teal.60",
      "green.60",
      "ochre.60",
      "plum.70",
    ].map((path) => isalHex(`color.${path}`));
    for (const role of ["text", "text-secondary", "accent"]) {
      expect(brandColors).not.toContain(isalHex(`role.dark.${role}`));
    }
    expect(isalHex("role.dark.footer")).toBe(isalHex("color.ink"));
  });

  test("the assets' tokens.css is generated from the DTCG file", () => {
    expect(readFileSync(join(isalTokensPath, "..", "tokens.css"), "utf8")).toBe(
      renderIsalBrandTokens(isal)
    );
  });
});

describe("ISAL-MED-02 patterns (packages/brand/assets/patterns)", () => {
  test("the site's masks are the kit's drawings, untouched but for their two colors", async () => {
    const { formOf, ishtarTile, maskOf, masksDir, patternsDir } = await import(
      "./scripts/patterns"
    );
    for (const file of readdirSync(patternsDir).filter((f) =>
      f.endsWith(".svg")
    )) {
      const form = formOf(file);
      expect(
        readFileSync(join(masksDir, file.replace(".svg", "-mask.svg")), "utf8"),
        file
      ).toBe(
        (file.includes("ishtar") ? ishtarTile : (x: string) => x)(
          maskOf(readFileSync(join(patternsDir, file), "utf8"), form)
        )
      );
    }
  });
});
