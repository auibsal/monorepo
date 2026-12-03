// @vitest-environment node
import { render } from "@react-email/components";
import {
  decision,
  newsletterConfirm,
  paperNumber,
  removalReceived,
  rsvpConfirmed,
  sundayPaper,
} from "@repo/email/copy";
import { Notice } from "@repo/email/templates/notice";
import { describe, expect, test } from "vitest";

// The lockup in the email's language, in either brand (@repo/config).
const ARABIC_LOCKUP =
  /\/brand\/(sal-lockup-horizontal-ar|isal\/ISAL-MED-02-lockup-horizontal-lapis-AR)-email\.png/u;
const ENGLISH_LOCKUP =
  /\/brand\/(sal-lockup-horizontal|isal\/ISAL-MED-02-lockup-horizontal-lapis-EN)-email\.png/u;

const event = {
  starts_at: "2026-10-13T15:00:00.000Z",
  title_ar: "يوم الميثاق",
  title_en: "Writing workshop",
  venue_ar: null,
  venue_en: "Main Hall",
};
const APP = "https://auibsal.org";

describe("platform email", () => {
  test("the recipient's language only, with Baghdad time", async () => {
    const built = rsvpConfirmed("ar", event, APP);
    expect(built.subject).toBe("حُجز مكانك: يوم الميثاق");
    expect(built.blocks.map((b) => b.lang)).toEqual(["ar"]);
    const html = await render(Notice(built));
    expect(html).toContain("حُجز مكانك");
    expect(html).not.toContain("booked: Writing workshop");
    expect(html).toMatch(ARABIC_LOCKUP);
    expect(html).toContain(`href="${APP}/ar/account/events"`);
    const english = await render(Notice(rsvpConfirmed("en", event, APP)));
    expect(english).toContain("Tuesday, October 13 · 6:00 p.m.");
    expect(english).toContain("Main Hall");
    expect(english).not.toContain("حُجز مكانك");
  });

  test("one image, the lockup; no exclamation marks in headings", async () => {
    const built = [
      decision("en", "The First Rain", "accept", APP),
      decision("en", "The First Rain", "decline", APP),
      removalReceived("en", "2026-10-08T04:00:00.000Z"),
    ];
    const html = await Promise.all(built.map((b) => render(Notice(b))));
    for (const page of html) {
      // The lockup in the email's language heads it, and nothing else.
      const images = page.match(/<img[^>]*>/gu) ?? [];
      expect(images).toHaveLength(1);
      expect(images[0]).toMatch(ENGLISH_LOCKUP);
    }
    for (const block of built.flatMap((b) => b.blocks)) {
      expect(block.heading).not.toContain("!");
    }
  });

  test("acceptance points to the agreement; a decline does not", () => {
    const [accepted] = decision("en", "W", "accept", APP).blocks;
    const [declined] = decision("en", "W", "decline", APP).blocks;
    expect(accepted?.paragraphs.join(" ")).toContain("publication agreement");
    expect(declined?.paragraphs.join(" ")).not.toContain("Agreement");
    expect(declined?.paragraphs.join(" ")).toContain("submit again");
  });
});

describe("the newsletter", () => {
  test("the confirmation asks before anything else is sent", () => {
    const built = newsletterConfirm(
      "en",
      "https://auibsal.org/newsletter/confirm?token=abc"
    );
    expect(built.subject).toBe("Confirm your subscription to the Sunday Paper");
    expect(built.blocks[0]?.action?.href).toBe(
      "https://auibsal.org/newsletter/confirm?token=abc"
    );
  });

  test("the Sunday Paper is Qirtas's alone: pieces, the games and the calls", () => {
    const built = sundayPaper("en", {
      calls: [
        {
          closes_at: "2026-12-06T20:59:59Z",
          title_ar: "ملاذ",
          title_en: "Haven",
          url: "https://auibsal.org/haven",
        },
      ],
      front: "https://auibsal.org/qirtas",
      games: "https://auibsal.org/qirtas/games",
      month: "2026-12",
      pieces: [
        {
          desk_ar: "أخبار",
          desk_en: "News",
          title_ar: "خبر",
          title_en: "A story",
          url: "https://auibsal.org/qirtas/pieces/a-story",
        },
      ],
      write: "https://auibsal.org/qirtas/editions/open",
    });
    expect(built.subject).toBe("The Sunday Paper · Vol. 1, No. 1");
    expect(built.blocks.map((b) => b.lang)).toEqual(["en"]);
    const [pieces, games, calls] = built.blocks[0]?.lists ?? [];
    expect(pieces?.items[0]).toEqual({
      href: "https://auibsal.org/qirtas/pieces/a-story",
      meta: "News",
      title: "A story",
    });
    expect(games?.items[0]?.href).toBe("https://auibsal.org/qirtas/games");
    expect(calls?.items.map((i) => i.title)).toEqual([
      "Haven",
      "The open call",
    ]);
    expect(calls?.items[0]?.meta?.startsWith("Closes Sunday, December 6")).toBe(
      true
    );
    expect(built.blocks[0]?.lists?.length).toBe(3);
    // The preview is the first line, not the subject again.
    expect(built.preview).not.toBe(built.subject);
  });

  test("the Sunday Paper is numbered by volume, a Society year", () => {
    expect(paperNumber("2026-12")).toEqual({ number: 1, volume: 1 });
    expect(paperNumber("2027-08")).toEqual({ number: 9, volume: 1 });
    expect(paperNumber("2027-09")).toEqual({ number: 1, volume: 2 });
    expect(paperNumber("2028-01")).toEqual({ number: 5, volume: 2 });
  });
});
