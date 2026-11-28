import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * The seal's image (ISAL-MED-02, The seal): there is no loose digital copy
 * in the public files; the site places it only on certificates and
 * charters, which load it from here. Never indexed.
 */
export const GET = async () => {
  const svg = await readFile(
    join(
      process.cwd(),
      "..",
      "..",
      "packages",
      "brand",
      "assets",
      "logos",
      "isal",
      "ISAL-MED-02-seal-lapis.svg"
    )
  );
  return new Response(svg, {
    headers: {
      "Cache-Control": "public, max-age=86400",
      "Content-Type": "image/svg+xml",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
};
