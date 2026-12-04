Use this system for anything that carries the Society's name: screens, posts, documents, video and print, in Arabic, Sorani, Badini and English. The Society sounds like a well-read friend: warm, precise and never grand. It looks like the best-made page in the country: wide margins, clear type, one lapis mark.

This is ISAL-MED-02, Brand and Identity, Version 1, in short: approved by the President on Sunday, November 29, 2026, adopted by the Board at its next meeting, and the site's brand since the President turned it on on Friday, December 4, 2026 (`brand` in `@repo/config`). The live copy is the Design System "Iraqi Society of Arts and Letters"; this package is rebuilt from it, and changes go there first. The full guide is the design system's Guide, in the Diwan at /diwan/media/design (`packages/brand/guide`), and the PDF in four editions. Where it is silent, the standard it names decides: USWDS and WCAG 2.2 AA for screens, the W3C Design Tokens format, Canada's Federal Identity Program for multilingual signs, Chicago and AP for writing, PDF/UA-1 for documents, PSO Uncoated v3 (FOGRA52) for print, C2PA for photos, the DCMP Captioning Key for video.

## The idea

Iraq, all of it: every layer, every region, every language, told plainly. Four ties to the past, and only four: **lapis** (the blue of Babylon's Ishtar Gate), **Kufic** (Kufam, after the book hand of Kufa), **the seal** and **the motto**, «والقرطاسُ والقلمُ» ("The paper and the pen."), from al-Mutanabbi. Everything else stays modern and plain.

- **Quiet by default.** Space, hairlines and sentence case carry the page. Each page gets one loud thing: a headline, one button or one band of color.
- **One language per piece.** Every page, post and document is in one language, with the logo in that language. The editions are equals, each written for its own readers.
- **The page is the brand.** The Bookmark appears only as the logo. Everything else is what a book is made of: pages, margins, rules and type.

## The name

- "Iraqi Society of Arts and Letters" on first formal use; then "the Society". Never "the club", never a short form in public copy. "ISAL" appears only in codes (ISAL-MED-02, ISAL-GOV-01).
- Arabic «الجمعيةُ العراقيةُ للفنونِ والآدابِ» (the filed name, with its diacritics in the logo and the seal); Sorani «کۆمەڵەی عێراقی بۆ هونەر و ئەدەب»; Badini «کۆمەلا عێراقی بۆ هونەر و ئەدەب».
- Online everywhere: @theiraqisal and theiraqisal.org (the site moves when the domain is bought: `domain` in `@repo/config`).
- The parts keep their names: Qirtas («قرطاس»), the Company, Next Stop, the Diwan, Hudhud, Six Words, the Typewriter Tour and Books for Good. A chapter is "[University] Chapter" or "[City] Chapter".
- The legal line until registration: "Iraqi Society of Arts and Letters. Registration pending."

## The logo

- The Bookmark and the name, in one color, drawn once and never altered: use the files in `assets/logos/isal` as `<img>`, never redrawn, recolored, stretched, rearranged or retyped, and nothing on or in the Bookmark.
- The horizontal lockup in the piece's language is the primary; the stacked lockup for square spaces, stickers and merchandise; the Bookmark alone below the lockup's smallest size (favicons, avatars); the seal only on certificates, charters and legal papers, placed by the site. The wordmarks alone and every one-line version are retired.
- Three colorways: lapis (on white, paper and light grounds), ink (one-color print), white (on lapis, a committee color, ink, dark mode or a calm dark photo). Never a committee color.
- At the reading start: top left in English, top right in Arabic, Sorani and Badini. Centered only on the video end card, avatars and icons, the loading screen, the seal, the multilingual sign, merchandise fronts, stickers and a carousel's closing slide. Once per piece; clear space one notch depth.
- Smallest: the Bookmark 16 px; the horizontal lockup 40 px tall; Hudhud 48 px.

## Color

- **Lapis #1D3C78** for everything Society-wide: the logo, the site, Join, the Board, governance, finance and chapters.
- One committee color per part: Editorial clay #A65A33 (Qirtas, the Mutanabbi Prize, Qalam), Artistic crimson #9C213E (the Company), Media teal #1F6F6B (Next Stop), Events green #2F6B45, Membership ochre #8A6420 (the Typewriter Tour), Partnerships plum #6B3A5E (Books for Good). One piece, one color; a part's pages carry its color as a thin bar at the top.
- Every color is a USWDS grade scale, 5 to 90 (`assets/isal/tokens.json`, W3C Design Tokens): grades 50 apart pass 4.5:1. Tints (5–20) are grounds behind ink text, never text.
- One gray scale: white (the page), paper #F5F2EE (reading grounds), stone #E2DDD6 (hairlines only), ash #5C6568 (secondary text), ink #273236 (text and the footer).
- Dark mode turns the scale over: the page #141A1D, text #ECE8E1, secondary #A3ACAF, links lapis-20 #B1C9F2. Paper things (certificates, letters, the card) stay light. **No brand color ever sits on ink.**
- States are USWDS's own (info, success, warning, error, emergency), always with words and an icon.
- Build with the role tokens: `surface`, `surface-reading`, `text`, `text-secondary`, `accent`, `on-accent`, `line`, `band`, `on-band`, `footer`. They switch between the modes; components never test the mode.

## Type

- **Kufam** for everything the Society writes, in every language: Regular 400 for headlines and text (Kufam has no Light), Medium 500 for labels, Bold 700 only in the logo, the Qirtas nameplate and the parts' wordmarks.
- **Scheherazade New** only for the body of Qirtas's pieces, 10–15% larger than the Kufam beside it.
- **Ubuntu Mono** for codes only. **Mrs Saint Delafield** (English) and **Aref Ruqaa** (Arabic, Sorani, Badini) for signatures only.
- Headlines stand alone, in one color, sentence case: no kicker or label above them, no exclamation mark. Labels are small tracked capitals, never in Arabic script.
- Arabic, Sorani and Badini about 10% larger than Latin beside them; never tracked, no italic, no manual tatweel; Latin digits.
- Line heights, the same in all four languages: 1.15 for headlines, 1.6 for Kufam text, 1.85 for Scheherazade New.
- Not in the brand: Ubuntu, Ubuntu Arabic, Markazi Text and Noto Nastaliq Urdu.

## Layout and shape

- USWDS's grid, spacing units (8 px), breakpoints and focus ring (in the accent). A side gutter of 16 px on phones; targets at least 44 px.
- Square corners; hairlines, not boxes; no shadows or gradients. One solid button per view, 48 px tall; everything else a text link. At most one full-bleed band per page.
- Right-to-left pages are mirrored with logical properties; icons that point along the line turn around.

## Patterns and ornaments

- Two patterns, as grounds for surfaces that carry nothing of their own: the **Ishtar rosette** (the default) and the **ringed marbling** (endpapers only). One per piece, in its owner's color, line or fill, three set sizes, always to the edges (`Pattern` in `components/sal/pattern.tsx`).
- Never behind text, under the logo, in forms, email, your account or the Diwan; on the site, at most one band per page.
- Four ornaments from the rosette's line form, never smaller than the text: the section break, the end mark (after the last word of a Qirtas piece), the certificate border (charters, certificates and awards only) and the band divider (one per page). Never as bullets, icons or a headline's decoration.

## Icons, photos and Hudhud

- One icon set (Lucide, at a 1.5 px line) through `Icon`: alone when the meaning is plain, beside a word when it could be misread; never in a headline, as a bullet or as decoration; no emoji.
- Our own people, doing the work, with their consent; natural light; no stock, no AI-made photographs. A photo carrying its location is refused.
- Hudhud, the hoopoe, is the voice of the Telegram bot: a lapis body, a stone breast, ink wings; on lapis, the reversed drawing. Never touching the logo, never the Society's avatar.

## The site's things

- **The header:** the lockup in the page's language, the sections, the languages each named in itself (English · العربية, and سۆرانی and بادینی once published), Sign in and one Join button. The footer is ink in both modes, with the white lockup, the legal line and "Paperless by default. Printed with purpose."
- **The home page:** the motto, with the other language beside it; one line on what the Society is; one Join button. Al-Mutanabbi's full verse appears once, on About.
- **The membership card:** lapis, the rosette at its small size in a band at the top, cut by the card number (and shown again on its check page); the white lockup, the preferred name, the number in Ubuntu Mono, the class and chapters, "Member since 2026 · Valid through August 31, 2027" and the live code. No role, photo or signature; it holds still.
- **Certificates:** three kinds, landscape A4, white, inside the rosette border; the lockup, the record number, the title, two signatures with the seal between them and the verification line, all inside the frame.
- **Posts:** one language per post, 1080 × 1350, the lockup at the top start, a headline of two to five words with a full stop. A carousel's cover has no logo; it closes on the lockup alone, centered.
- **Emails:** white, the lockup in the email's language, one lapis button, and the signature: the Society's name, the motto, the site and @theiraqisal, and "Paperless by default. Printed with purpose."

## Before it goes out

1. One language, with the logo in that language.
2. The logo from the kit, unchanged, once, at the reading start, with its clear space; nothing on the Bookmark.
3. One color: lapis, or the part's committee color; no brand color on ink.
4. Patterns from the library only, one per piece, to the edges, never behind text or under the logo.
5. Headlines in Kufam, one color, sentence case, nothing above them, no exclamation mark; codes in Ubuntu Mono.
6. Complete date, time and place: "Tuesday, December 1, 6:00 p.m."
7. Preferred names from the site; documents name seats.
8. Every text pair passes 4.5:1; every image has alt text; every video has captions.
9. Partners: their own files, one height, with permission; acknowledgment, never advertising.
10. @theiraqisal and theiraqisal.org spelled right; printed only to the confirmed need.
