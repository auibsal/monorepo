import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ishtarTile } from "../lib/patterns";

export { ishtarTile } from "../lib/patterns";

/**
 * ISAL-MED-02's patterns and ornaments (packages/brand/assets/patterns),
 * as supplied by Media: each is one drawing in lapis. A piece shows it in
 * one color, its owner's (the guide, section 10: lapis on Society pieces,
 * the part's committee color on the part's), so the site draws each file
 * as a CSS luminance mask: the drawing's own geometry, untouched, with
 * its lapis made white and its ground black, colored by the page.
 *
 *   bun scripts/patterns.ts          # write apps/web/public/brand/isal/patterns
 *   bun scripts/patterns.ts --check  # fail if any mask is stale
 */
export const patternsDir = join(
  import.meta.dirname,
  "..",
  "assets",
  "patterns"
);
export const masksDir = join(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "apps",
  "web",
  "public",
  "brand",
  "isal",
  "patterns"
);

const LAPIS = /#1D3C78/giu;
const GROUND = /#(?:F5F2EE|FFFFFF)/giu;

/**
 * The mask of a drawing. A fill drawing is white on lapis: its white
 * shapes show, its lapis (the ground and each rosette's center) does not.
 * A line drawing is lapis on paper: its lapis strokes show, its paper does not.
 */
export const maskOf = (svg: string, form: "fill" | "line" | "mark") => {
  if (form === "fill") {
    return svg.replace(LAPIS, "#000000").replace(/#FFFFFF/giu, "#FFFFFF");
  }
  return svg.replace(GROUND, "#000000").replace(LAPIS, "#FFFFFF");
};

/** A drawing's form, from its file name. */
export const formOf = (file: string): "fill" | "line" | "mark" => {
  if (file.includes("-fill")) {
    return "fill";
  }
  return file.includes("-line") ? "line" : "mark";
};

if (import.meta.main) {
  const files = (await readdir(patternsDir)).filter((f) => f.endsWith(".svg"));
  const svg: Record<string, string> = Object.fromEntries(
    await Promise.all(
      files.map(async (file) => [
        file,
        await readFile(join(patternsDir, file), "utf8"),
      ])
    )
  );
  const targets = await Promise.all(
    files.map(async (file) => ({
      path: join(masksDir, file.replace(".svg", "-mask.svg")),
      svg: (() => {
        const mask = maskOf(svg[file] ?? "", formOf(file));
        return file.includes("ishtar") ? ishtarTile(mask) : mask;
      })(),
    }))
  );
  if (process.argv.includes("--check")) {
    const current = await Promise.all(
      targets.map((target) => readFile(target.path, "utf8").catch(() => ""))
    );
    const stale = targets
      .filter((target, index) => current[index] !== target.svg)
      .map((target) => target.path);
    if (stale.length > 0) {
      console.error(
        `Stale: ${stale.join(", ")}. Run \`bun run --cwd packages/brand patterns\`.`
      );
      process.exit(1);
    }
  } else {
    await mkdir(masksDir, { recursive: true });
    await Promise.all(targets.map((t) => writeFile(t.path, t.svg)));
  }
}
