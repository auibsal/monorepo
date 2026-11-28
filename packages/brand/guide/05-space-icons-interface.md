# Layout, space, patterns and ornaments

Space is the main material: wide margins, hairlines and square corners.

- **Screens:** USWDS's 12-column grid (1024 px for reading, 1200 px wide); breakpoints 320, 480, 640, 880, 1024, 1200 and 1400 px; spacing in USWDS units (1 unit = 8 px; sections 8–15 units apart); nothing scrolls sideways at 320 px; a 16 px gutter on phones; touch targets at least 44 × 44 px.
- **Print:** A4 margins 21 mm, 24 mm at the foot; 6 columns with 5 mm gutters; 3 mm bleed; posters a 10 mm margin, the logo at the top start, the QR code at the bottom end.
- **Shape:** square corners everywhere; round only where the drawing is round (avatars, the seal, the rosette, the marbled rings). Hairlines instead of boxes; no shadows, frames around controls or tinted cards. One solid button per view, 48 px tall; everything else a text link.
- **Mirroring:** Arabic, Sorani and Badini pages are mirrored with logical properties (start and end).

## Patterns

Two patterns, each a ground for surfaces with nothing on them, each one drawing in two forms (line: the color on paper; fill: white on the color). **The Ishtar rosette** (the signature; half-drop repeat) for the card, certificates, backdrops, merchandise, the site's bands and covers without art. **The ringed marbling** for endpapers: Qirtas's inside covers (clay), notebooks, playbills. A cover is commissioned art printed full bleed; a pattern stands in only when there is no art.

| | Rule |
| --- | --- |
| 01 | One pattern per piece |
| 02 | One color, the owner's |
| 03 | Line on paper and white; fill on covers, bands and backdrops |
| 04 | Three set sizes by surface: small (the card, bands), large (covers, inside covers, posts), very large (backdrops, banners) |
| 05 | Always to the edges; never framed or boxed |
| 06 | Never behind text |
| 07 | The logo on plain ground; its clear space stays empty |
| 08 | Where they go: inside covers, envelopes and folders, posts, the site (one band per page), backdrops, merchandise |
| 09 | Where they never go: document pages, forms, email, your account and the Diwan |

## Ornaments

Four marks, all from the rosette's line form, in the piece's color, never smaller than the body text: the **section break** (one rosette, centered, where a long piece changes scene; Chicago's ornament), the **end mark** (one rosette after a piece's last word), the **rosette border** (charters, certificates and awards only) and the **band divider** (a row of rosettes between major parts; at most one per page). Never as bullets, icons, a headline's decoration or filler; never three in a row or another typeface's dingbat.

## Icons

One set, one line, one meaning each: Lucide (ISC license), redrawn at 1.5 px with square ends, kept in the kit. Alone when the meaning is plain (with an aria-label), beside a word when it could be misread; the same size and color as the text; never in a headline, as a bullet, as decoration or in place of the logo; icons that point along the line turn around on Arabic, Sorani and Badini pages; no emoji except the one each Telegram sticker is filed under.

## Motion

Tokens: 120 ms (hover and focus), 200 ms (part of the page moving), 320 ms (one page becoming another), one easing cubic-bezier(0.2, 0, 0, 1). Opacity and position only; no bouncing, spinning, parallax or motion tied to scrolling; nothing with reduced motion; direction follows the language.
