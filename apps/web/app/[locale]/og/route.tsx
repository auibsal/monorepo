import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { project } from "@repo/config";
import { ImageResponse } from "next/og";
import { isSignedOgTitle } from "@/lib/og-signature";

// The link preview (ISAL-MED-02, the site: link previews made from each
// page, 1200 × 630): the white ground, the lockup in the page's language at
// the top start, a Kufam Regular headline in ink with nothing above it, and
// the address and handle at the bottom start. One language per image. Colors
// from packages/brand/assets/isal/tokens.json; logos as supplied. assets-og/
// holds Kufam Regular with its Extension lookups rewritten as direct ones
// (Satori cannot read types 7 and 9).
const WHITE = "#ffffff";
const INK = "#273236";
const ASH = "#5c6568";

const SIZE = { height: 630, width: 1200 };
const WHITESPACE = /\s+/u;

/** Words with their position in the text (a stable key). */
const wordsOf = (text: string) => {
  let at = 0;
  return text.split(WHITESPACE).map((word) => {
    const entry = { at, word };
    at += word.length + 1;
    return entry;
  });
};

const asset = (name: string) =>
  readFile(join(process.cwd(), "assets-og", name));

const NAME = {
  ar: "الجمعية العراقية للفنون والآداب",
  en: project.name,
} as const;

/**
 * Satori lays words out left to right whatever the direction, so an Arabic
 * line is drawn as its words in a reversed, wrapping row starting at the
 * right. Letters within a word are shaped by the font as usual.
 */
const Line = ({
  rtl,
  style,
  text,
}: {
  rtl: boolean;
  style: Record<string, string | number>;
  text: string;
}) =>
  rtl ? (
    <div
      style={{
        ...style,
        columnGap: "0.12em",
        display: "flex",
        flexDirection: "row-reverse",
        flexWrap: "wrap",
      }}
    >
      {wordsOf(text).map(({ at, word }) => (
        <span key={at}>{word}</span>
      ))}
    </div>
  ) : (
    <div style={{ ...style, display: "flex" }}>{text}</div>
  );

export const GET = async (
  request: Request,
  { params }: { params: Promise<{ locale: string }> }
) => {
  const { locale } = await params;
  const lang = locale === "ar" ? "ar" : "en";
  const rtl = lang === "ar";
  const search = new URL(request.url).searchParams;
  // A title is drawn only with the site's signature (lib/og-signature.ts).
  const asked = (search.get("title") ?? "").slice(0, 120);
  const title =
    asked && isSignedOgTitle(lang, asked, search.get("sig"))
      ? asked
      : NAME[lang];
  const [kufam, lockup] = await Promise.all([
    asset("Kufam-Regular.ttf"),
    asset(
      rtl
        ? "ISAL-MED-02-lockup-horizontal-lapis-AR.svg"
        : "ISAL-MED-02-lockup-horizontal-lapis-EN.svg"
    ),
  ]);
  const lockupSrc = `data:image/svg+xml;base64,${lockup.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        alignItems: rtl ? "flex-end" : "flex-start",
        background: WHITE,
        color: INK,
        display: "flex",
        flexDirection: "column",
        fontFamily: "Kufam",
        height: "100%",
        justifyContent: "space-between",
        padding: "56px 72px",
        width: "100%",
      }}
    >
      {/* biome-ignore lint/performance/noImgElement: Satori renders plain img */}
      <img
        alt={NAME[lang]}
        height={rtl ? 112 : 96}
        src={lockupSrc}
        width={rtl ? 179 : 183}
      />
      <Line
        rtl={rtl}
        style={{
          color: INK,
          fontSize: (title.length > 60 ? 56 : 72) * (rtl ? 1.1 : 1),
          fontWeight: 400,
          letterSpacing: rtl ? 0 : "-0.015em",
          lineHeight: 1.15,
        }}
        text={title}
      />
      <div style={{ color: ASH, display: "flex", fontSize: 26 }}>
        {`${project.domain} · @${project.handle}`}
      </div>
    </div>,
    {
      ...SIZE,
      fonts: [{ data: kufam, name: "Kufam", style: "normal", weight: 400 }],
      headers: { "Cache-Control": "public, max-age=86400, immutable" },
    }
  );
};
