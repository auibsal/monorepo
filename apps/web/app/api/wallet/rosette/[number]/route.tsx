import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { guillochePaths } from "@repo/brand/components/sal/guilloche";
import { rosetteOffset } from "@repo/brand/components/sal/pattern";
import { ISHTAR_REPEAT, ishtarTile } from "@repo/brand/lib/patterns";
import { brand } from "@repo/config";
import { ImageResponse } from "next/og";
import { problem } from "@/lib/api/problem";

const NUMBER = /^[0-9]{1,7}$/u;
const PAPER = "#f5f2ee";
const ASH = "#5c6568";

/**
 * A card's rosette as the Google Wallet pass's banner (1032 × 336, the
 * size Wallet asks for): the same pattern the card and its check page
 * draw from the card number. The number reveals nothing about the member.
 */
export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ number: string }> }
) => {
  const { number } = await params;
  if (!NUMBER.test(number)) {
    return problem(404, "not_found");
  }
  if (brand === "isal") {
    return isalBand(Number(number));
  }
  const paths = guillochePaths(Number(number));
  return new ImageResponse(
    <div
      style={{
        alignItems: "center",
        background: PAPER,
        display: "flex",
        height: "100%",
        justifyContent: "center",
        width: "100%",
      }}
    >
      <svg
        aria-hidden="true"
        height="336"
        viewBox="-130 -130 260 260"
        width="336"
      >
        {paths.map((d) => (
          <path
            d={d}
            fill="none"
            key={d.slice(0, 24)}
            stroke={ASH}
            strokeWidth={0.45}
          />
        ))}
      </svg>
    </div>,
    {
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
      height: 336,
      width: 1032,
    }
  );
};

/**
 * ISAL-MED-02: the card's rosette band, the kit's Ishtar rosette (fill, white
 * on lapis) cut where the card number says, as the card and its check page
 * cut it.
 */
const isalBand = async (number: number) => {
  const svg = ishtarTile(
    await readFile(
      join(
        process.cwd(),
        "..",
        "..",
        "packages",
        "brand",
        "assets",
        "patterns",
        "ISAL-MED-02-pattern-ishtar-fill.svg"
      ),
      "utf8"
    )
  );
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  // The card's tile, 240 px (15rem), at the same crop.
  const [x, y] = rosetteOffset(number).split(" ").map(Number.parseFloat);
  const tile = 240;
  const tall = (240 * ISHTAR_REPEAT) / 120;
  return new ImageResponse(
    <div
      style={{
        background: "#1d3c78",
        display: "flex",
        height: "100%",
        position: "relative",
        width: "100%",
      }}
    >
      {[0, 1, 2, 3, 4, 5].flatMap((col) =>
        [0, 1, 2].map((row) => (
          // biome-ignore lint/performance/noImgElement: Satori draws <img>
          <img
            alt=""
            height={tall}
            key={`${col}-${row}`}
            src={src}
            style={{
              left: (x ?? 0) + col * tile,
              position: "absolute",
              top: (y ?? 0) + row * tall,
            }}
            width={tile}
          />
        ))
      )}
    </div>,
    {
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
      height: 336,
      width: 1032,
    }
  );
};
