# SAL platform: progress

The working checklist for auibsal.org. Every session starts here, after
`claude/decisions.md` and `claude/glossary_ar.md` (the read-only mirror of
the owner's files), and continues from the first open item. It keeps only
open code work (decisions.md, How the Society works: tasks): what is done
lives in git and the merged pull requests, the owner's steps go in each pull
request's report and become tasks in Notion, and nothing here describes a
setting that is off or a weakness not yet fixed.

Branch: `claude/new-session-qosn60`, one pull request per prompt.

## Open

- [ ] **ISAL-MED-02, when the owner turns it on:** set `"brand": "isal"`
  in `packages/config/project.json` and deploy. Afterwards, one pull
  request retires the first brand: the `sal` branches of `brand`, the
  `--sal-*` palette and the first brand's faces in `fonts.ts` (fonts-isal.ts takes its place), `assets/logos/sal-*`, the
  guilloche, `assets/mascot/*` (keeping `isal/`), and the first brand's
  bullets in AGENTS.md; `messages/isal` folds into the messages.
- [ ] **ISAL-MED-02 follow-ups:** Sorani (`/ckb`) and Badini (`/kmr`)
  editions of the site (the language list names them once enabled); the
  chapter on the card once chapters are in the register; the domain moves
  to theiraqisal.org with `domain` in `packages/config/project.json`
  (and the migrations' stored addresses, the passkey and cookie domains).

- [ ] **MTA-STS:** the policy's `mode` in `infra/mta-sts/src/index.js`
  moves to `enforce` on or after Monday, November 30, with a new `id` in
  `_mta-sts` (infra/mta-sts/README.md).
- [ ] Events have no short address of their own (decisions.md lists
  /haven, /tour and /join); the kit prints and encodes the event's own
  address, auibsal.org/events/<slug>, until one is decided.
- [ ] TODO(content): Edition 1's title (its theme), proposed by the
  Editor-in-Chief and approved with the Managing Editor before Mon, Dec 7; the Desk
  shows it as a to-do. Then set Edition 1's deadline on its Call tab and
  publish the call.
- [ ] **End the President test period** when the owner says it is over:
  one migration closes it; restore the President test in
  `lib/rbac/rbac.test.ts` and `roles.ts`; drop the set-aside block from
  `95_journal_pipeline`, `99_president_absence`,
  `99_qirtas_by_the_decisions` and `99_two_officers`, and
  `99_president_temporary.test.sql`; restore `private.second_officer()` and
  `private.has_permission()` and drop `private.is_president()`.
- [ ] **The team list** on the pages still to come: a production's
  playbill on the Company's page and an event's lead and "With" team,
  each drawn by `TeamList` (`components/team-list.tsx`).
- [ ] **The staging loop:** create, publish and edit an event and a
  document from Notion once a staging URL and its keys exist.
- [ ] **The promo kit to the screening kit's files:** once the owner sends
  them, match each layout's sizes and type to the reference (the kit
  builds every piece from the event's fields and its Program today).
- [ ] **Rename `journal` to `qirtas`** and `journal.issues` to
  `qirtas.editions`, in a pull request of its own once the owner approves
  the plan in prompt 26's report.
- [ ] **Record pages** for requests to Student Life and disclosures, which
  still open on their lists (decisions.md, The site: One record page).
- [ ] **Autosave** on the remaining long forms (an event's sections, a
  piece's text, an opening), with `useAutosave` as the announcement editor
  and the Edition call form use it.

## Where the site differs from decisions.md

The refounding (decisions.md, Friday, December 4, 2026) changed what the
site is to do. Until each item below is built, AGENTS.md describes the code
as it is; decisions.md is the target. Each item cites its section.

- [ ] **Passwords** of at least 15 characters (up to at least 64), with the
  rest of the rule as it is (decisions.md, Members: Accounts):
  `lib/password.ts`, `PasswordInput`, sign-up and Supabase Auth's minimum.
- [ ] **The Diwan's sign-in:** a full sign-in every 24 hours and after one
  idle hour (decisions.md, Members: Sessions; NIST's AAL2), in place of
  `SECOND_STEP_HOURS` in `components/diwan/auth/two-step.tsx`.
- [ ] **A prefix for every language:** `/en`, `/ar`, `/ckb` and `/kmr`
  (tagged `kmr-Arab`), none at the root; the root sends a first visit to
  the browser's language, else Arabic (x-default); every English address
  shared so far gets a 308 (decisions.md, The site: Languages).
- [ ] **Joining is the sign-up** (decisions.md, Members): after the address
  and password, 18 or older and Iraqi or living in Iraq; if both, the
  official name (its parts in Arabic script and Latin letters, a Kurdish
  spelling optional, locked at once), the register's details and the
  Bylaws acceptance (`membership-acceptance`). The class no longer comes
  from the address; the short name becomes the preferred name, per
  language; Associate and Guest are no longer classes.
- [ ] **Chapters in the menu:** Events · Qirtas · The Company · Next Stop ·
  Chapters · Get involved · About, with Join (decisions.md, The site: The
  menu), and the chapters' data (place, letter, charter, standing,
  university domains, memberships, officers) and the Diwan's Chapters
  section.
- [ ] **Money from registration:** the Diwan's Finance section (the
  Treasurer: budget, receipts, payments, reimbursements, reports) and
  Qirtas's copies sold at cost, both only once the Society is registered
  (decisions.md, Money and needs; The site: The Diwan). Until then the
  site keeps "Money: none".
- [ ] **Retired names** (decisions.md, Retired names): the first brand's
  names in `RETIRED_WITH_THE_SWITCH` (`lib/data/retired-names.ts`) leave
  the copy with the switch; `bun run check:switch` lists them and must
  pass before `brand` turns to "isal". Each new chapter's code joins the
  document families (`lib/api/notion/rules.ts` and
  `governance.society_documents`) when the chapter is chartered.
- [ ] **The media release without email** (decisions.md, Documents,
  agreements and records: Signatures; Next Stop's shoots): a signer with
  no email address signs from a QR link at the shoot, and the signed copy
  is kept by the Society and shown to them on the spot, as with any
  release signed on paper.
- [ ] **The chapter petition** (decisions.md, Chapters; the Chapter
  Manual, ISAL-CHP-01, 4.1): a petition page on the site, signed with one
  click as a motion is supported, by at least 10 Members of that
  university or city; it names the first Chair, vice chair and secretary
  and any local changes, and at a university carries the faculty
  adviser's acceptance. The AUIB Chapter's petition needs it by Sunday,
  December 27, 2026; the signers' names stay on the site.
