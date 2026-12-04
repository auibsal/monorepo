# The Society in the code

How the AUIB Society of Arts and Letters works, as the code models it:
the Council, members, cards, numbers, forms, events, partners, Qirtas,
Notion, documents, Hudhud and email. Read the section for the domain you
are changing before you change it. The owner's decisions (in the Claude project) win wherever they
disagrees; the conventions for every change are in `AGENTS.md`.

## People, roles and records

- **The Council of nine.** The Executive Board (President, Vice President,
  Secretary) and six directors (Editor-in-Chief, Director of
  Media, Artistic Director, Director of Events, Director of Partnerships,
  Director of Membership); `isCouncil` in `lib/rbac/roles.ts`, mirrored
  from the database. Each role is hired by its hiring seat
  (`access.roles.hiring_owner`), whoever holds the permissions for it; no
  seat is named in code as covering another. While the President is
  recorded absent, the Vice President acts (no separate role covers it). The Council page (`/about/council`,
  `governance.council_seats()`) lists the nine seats by full title, held
  or open, from the roles people hold: nothing is typed by hand. A second
  Council role needs an adopted Council resolution
  (`private.role_conflict`); there is no other cap, but a section takes at
  most two assistant editors.
- **Two officers.** Granting a Council role (`governance.manage`),
  correcting a legal name (`members.manage`) and a list exported for
  Student Life each wait in `governance.pending_actions` until another
  officer holding that permission approves it on the Desk
  (`governance.decide_action`); the one who asked can’t approve it. An
  approved export is used once (`governance.spend_export`, called by the
  API route).
- **The roles standard.** Every role has a kind (`access.roles.kind`): a
  seat, a team role under a seat, a scoped role (one event, production,
  Edition, election, episode or shift, ending with it) or an outside role.
  A retired role (`retired`) stays on record and is never shown or given.
  Covering an open seat or section is a dated delegation
  (`role_assignments.covering`) that ends when the role is given for good.
  The Secretary records the quarterly access review on the
  Council page (`access.record_access_review`). `role-holder-checklist`, the new role
  holder's checklist, is in Your account for 120 days from the day a role
  is given (`access.my_role_checklist`).
- **The first semester.** Anyone newly joining a team serves a first semester on
  probation; whoever appointed them confirms them; Council seats (elected
  or appointed directors) serve none
  (`confirmAssignment`). Elected seats have none. Candidates and
  appointees are checked by Student Life for a 2.0 GPA
  (`record_gpa_check`): the Society stores only "eligible" or "not
  eligible", never grades.
- **Terms come from the AUIB calendar.** The hourly sync
  (`/api/cron/calendar-sync`, `lib/api/terms.ts`) writes each semester
  into `core.semesters`; nobody types terms in. A role assigned without an
  end runs to the end of the Society's year (`private.year_end()`).
- **Members.** One account is one kind (`private.membership_kind`,
  `membership.my_membership()`): `member` (an AUIB address), `guest` (the
  Society's or a partner's) or `partner` (a partner's Lead or Team);
  triggers named `one_membership` refuse a second kind. Members have a
  class (`membership.tier`): Member, Associate Member or Honorary Member;
  only Members vote (checked in at two events or general meetings in the
  12 months before the voter list's record date: check-ins are the only
  record, `membership.activity_records`)
  and hold office. Staff is a member holding a role (`private.is_staff`).
  Students join themselves with an AUIB address; the address gives the
  class (`private.is_student_address`: a number, or a name and a number,
  is a student's, a Member; any other AUIB address is faculty or staff,
  an Associate Member); Associate and Honorary Members (Honorary only after the
  Council's resolution, `honorary-membership-invitation`) join by the Director of Membership's
  invitation. One invitation system (`governance.partner_invitations`,
  decisions §10): every invitation is single-use, to a named address,
  valid 14 days and revocable, sent by the Director of Membership
  (classes), a Partner Lead (the team, its guests) or an event's lead
  (guests); no shareable links and no invitation ever grants a role.
  Any address may sign up, on one page for everyone; the class follows
  the address, and an invitation counts only if it is real, still usable
  and for that address (`private.invited_sign_up`; redeemed by
  `accept_partner_invitation`, which refuses another address). A student who leaves AUIB says so in
  Settings (`core.report_leaving`) or is recorded by Membership on their
  Diwan page (`membership.record_departure`), whichever comes first:
  graduated or not, they become an Associate Member with the same number,
  no vote and no role (`membership.memberships.left_auib_at`). A
  confirmed personal email becomes the sign-in at once; until there is
  one, Today asks for it (`private.sign_in_after_leaving`).
- **Associate Members are 18 or older** (the owner, Nov 14, 2026):
  `private.no_minor_associate` refuses the class to anyone under 18 (a
  staff address added, a merge, the Director's class change), except a
  student who leaves AUIB before 18, who becomes an Associate with the
  under-18 rules still on; sign-up under 18 takes only an AUIB
  student's address or an invitation that isn't to a class
  (`private.refuse_minor_associate_sign_up`).
- **An account is for people 13 or older** (the owner, Nov 16, 2026, as US
  sites follow COPPA, which reaches children under 13): a sign-up whose
  month and year of birth make the person under 13 (the birthday taken as
  the end of the month) is refused by the form and by
  `private.under_minimum_age`; an invitation (Qalam, a parent's consent
  link) brings its own consent and is not refused.
- **Alumni** sign up with another address and tick "I studied at AUIB"
  (shown only to someone 18 or older): the account is a guest's and the
  Director of Membership approves the request
  (`membership.associate_requests`); Today shows it while it waits and
  once if declined (`membership.my_associate_request`).
- **Addresses and classes** (decisions.md, Members). The sign-in address
  changes only through `private.move_sign_in`, which tells the old and
  the new address. Someone who signed up with another address, or a
  guest who comes to AUIB, adds the AUIB address in Settings with a
  six-digit code sent to it (`core.request_auib_address`,
  `core.confirm_auib_address`; `core.address_codes`, one hour, five
  tries), or the Director of Membership adds it on their Register page
  (`membership.set_auib_address`): the AUIB address becomes the sign-in,
  the old one the confirmed personal email, and the class follows the
  AUIB address (`private.class_from_sign_in`; a returning student is a
  Member again). Two accounts of one person become one: from one, the
  person proves the other's address with a code (`core.request_merge`,
  `core.prove_merge`), and the Director approves on the Register
  (`membership.decide_merge`). The account with the older number stays
  (`private.older_account`); every record of the other that points at
  the person moves to it, a duplicate (one card, one RSVP) is dropped,
  and the other account is deleted, its address kept as the sign-in (an
  AUIB address) or the personal email. Sign-ups never confirmed are
  deleted after seven days (`private.purge_unconfirmed_sign_ups`), and
  "Wrong address?" on the inbox screen deletes the one just made at once
  (`/api/sign-up/wrong-address`, with a key only that browser holds). At
  sign-up an AUIB student number of an unusual shape gets a warning, never
  a refusal (`unusualStudentNumber` in `lib/auth/email.ts`: 7 digits
  from the year of entry, as a name and digits beginning with 1 or 2 and
  the year (`name.124…` is 2024, `name.221…` 2021) or, from 2025, the
  digits alone beginning with the year (`25…`, `26…`); the English
  Language Academy's 8 digits beginning with 0). Partners'
  people and advisors from partner organizations hold guest accounts;
  faculty and alumni advisors are Associate Members invited by the
  Director of Membership. `/welcome` asks one question per screen
  (`planSetup` in `components/diwan/setup-form.tsx`).
- **Arabic titles agree with the holder** (decisions §13). An optional
  setting (`core.profiles.title_form`, read only by its owner through
  `core.my_private_profile`) gives the feminine form
  (`access.roles.name_ar_feminine`) on the Council page, the masthead,
  the card's role line and letters; documents keep the glossary's form.
- **Names** (decisions.md, Members). Sign-up asks one name, in English
  letters and any number of words (`signup_name_en`, shown until the
  official name is there); it asks no Arabic name and no parts. The
  Director of Membership adds the official name in both languages later
  (`membership.correct_name`; Today's "Your official name" to-do until
  then). The **legal name** is kept in parts
  in each language (`first_name_en` … `last_name_ar`): the given,
  father's and grandfather's names are required, the family name only
  where there is one; English parts in Latin letters and Arabic parts in
  Arabic letters (`private.latin_name`, `private.arabic_name`,
  `names.inScript`). It is used only on certificates, letters, signed forms,
  minutes and lists for Student Life. The official name is locked: the member fills only
  its empty parts, and once a language's name is complete no part of it
  changes from the account (`private.legal_name_locked()`); only
  `members.manage` corrects it, in the Diwan's Membership, with a reason
  (`membership.correct_name`). The **preferred name** is one whole field per language
  (`preferred_name_en`/`_ar`); empty means the default.
  **One function decides the name shown**, `private.display_name()`: the
  preferred name, else the first and second names (the given and the
  father's) for everyone, guests included, else, until the official name
  is complete, the name given at sign-up (`signup_name_*`). People change
  it in Settings. Each member is
  shown "This is how your name appears on the site" once, at sign-in
  (`/welcome`), and keeps it (`core.confirm_shown_name`) or chooses their
  own; that sets `name_confirmed_at`, in place of a 14-day notice. `full_name_en`/`_ar` keep its result, and every
  surface reads them: the card, profiles, bylines, the Council page, Our
  people, the masthead, Next Stop's team and credits, playbills, event
  lists, greetings and Resend's first name (`private.greeting_name`: the
  first word, with «عبد …» and «أبو …» kept whole). `members.manage` resets
  a preferred name that misleads or offends
  (`membership.reset_preferred_name`); corrections and resets are logged
  with their reason, never the names. The parts are the owner's alone
  (`core.my_name_parts()`). Names need not be unique. Wherever a person is
  named (bylines, hosts, judges, roles), pick them from the register
  (`MemberPicker`, `BylinePicker`); never type a name.
- **One address, one person.** The optional personal email is set only
  through `core.request_personal_email` and counts once confirmed
  (`/personal-email/confirm`); it can't be an AUIB address or anyone
  else's address.
- **The membership card is live** (never "ID card"). Its QR is
  `/verify/member/<code>?t=<digits>`, a TOTP of the card's secret (RFC
  6238, SHA-1, 30 s, 8 digits; `lib/totp.ts` and `private.totp` must
  agree, as Google Wallet does). The secret reaches only its owner
  (`membership.my_card`); the door (`events.check_in_card`) refuses a code
  that isn't live. The card shows the number, name, class or Guest, the
  role held on a second line (`private.card_role`), the year since and
  the QR; the check page shows the same fields for a live code only, and
  an old code only that it is not current. No member photos; never put an
  account id in a QR. Google Wallet only (`docs/platform/wallet.md`),
  refreshed when a role or class changes (`wallet.refresh`).
- **One design per thing** in `@repo/brand/components/sal`: `FormPage`,
  `Letter`, `MembershipCard`, `Certificate` and the guilloche. The site
  renders them; print and PDF are the same page printed from the browser.
  The card and certificate keep the live site's look; the card holds
  still (no tilt, sheen or turning pattern).
- **Certificates** are two: finishing Qalam and the Mutanabbi Prize, one
  language each, with a verification code (`/verify/<code>` takes a
  certificate or a card code). Service is a letter
  (`membership.service_letters`, `service-letter`) with a verification code. Every
  letter (`appointment-letter`, `service-letter`, `thank-you-letter`, `application-outcome`, `welcome-letter`, `honorary-membership-invitation`) is one American
  business letter template.
- **Numbers and codes** (decisions §6): one five-digit series for members
  and guests (the card); CERT-, LTR-, RES-, MOU- and
  TOUR-<year>-<three digits>, each given by the site from
  `private.next_code` (gapless, `core.code_counters`) when the record is
  issued: a certificate when both sign, a letter when written, a
  resolution when adopted, a memorandum when the President countersigns.
  Verification codes are random and separate. Nobody types a number.
- **Forms** are each a step in their own flow, on one standard page with
  no form number shown (`formPaths`: a concern at `/about/contact/concern`,
  consents at `/consent/<kind>`, a declaration under Settings; the old
  `/forms` addresses redirect, 308), signed in the
  signer's platform name and kept as the signed copy; staff forms are
  Notion templates. The signer agrees to sign electronically; the copy
  keeps the time, IP address, version and SHA-256 fingerprint, and the
  signer is emailed theirs (`forms.signed_copy`). Each kind has a stable
  name and version (`governance.form_types.key`, "media-release",
  version 1; see `agreements.md`); each signing its record number
  (`reference`, AGR-<year>-<four digits>) and a verification code that
  `/verify/<code>` checks (`governance.verify_agreement`). Signing without an
  account goes through `/api/forms/sign` (Turnstile,
  `TURNSTILE_SECRET_KEY`, and a limit per address). A concern (`concern`) is
  raised signed in; its writer may keep their name from the panel: the
  submission then holds no name, the signer is kept in
  `governance.sealed_signers` (read only by them), and whoever handles it
  opens the name only for a safety risk or with the writer's agreement
  (`governance.open_sealed`, the opening kept); parents
  sign Qalam's `qalam-parent-consent` and `qalam-publishing-consent`
  through their own single-use link, the teacher copied
  (`governance.form_links`, `copy_to`). Every public form that sends
  email checks Turnstile (`lib/api/turnstile.ts`). The register
  "Agreements and consents" in SAL-EXB-01 holds only what people sign
  (seventeen kinds, `in_register`, `registerKinds`), and is the one source
  of each one's name, title and fields; `bun run check:forms` compares them
  with it, by name. Letters, notices, minutes, score sheets, reports, lists
  and checklists keep their names but are templates or records, in the
  templates index (`docs/platform/agreements.md`). The Code of Conduct
  (`code-of-conduct`, on joining), the role agreement (`role-agreement`),
  the confidentiality agreement and the publication agreement are signed on their own
  pages, and each is a signature record like the rest
  (`private.record_signing`): its AGR number, its check at /verify, and
  the signed copy in Your account → Documents. Where the site already
  does the job (joining, RSVPs, Send your work, Get involved,
  elections), the form is that page. Members never see the word "form" or
  a form code; the requests they can start are plain actions where they
  belong (`StartLinks`).
- **Consent to sign electronically** (E-SIGN) is asked once for the
  account, on its own line at sign-up (`esign` in the sign-up's metadata)
  or, for accounts made before, at the next sign-in (`EsignQuestion` in the
  gates), and can be withdrawn in Settings (`core.answer_esign`,
  `core.profiles.esign_agreed_at`). With it given, no signing page asks
  again; without it, each one does.
- **The handover** (`handover`) is a step when someone leaves a role: the
  outgoing holder fills and signs it (`/account/roles/handover?role=<the
  assignment>`, offered from 14 days before the role ends to 60 after,
  `access.my_handovers_due`); the incoming holder, or an officer who
  assigns roles when the role has no holder yet, countersigns it
  (`governance.handovers_to_countersign`, `second_sign_form`, the
  `successor` second signer). Both keep the signed copy in Documents.
- **Signatures** are `Signature`/`MySignature` (`components/signature.tsx`):
  the signer's name on the platform in the signature face, the card
  number, the date and a guilloche. Never typed.
- **Events.** One events manager, one standard event. Every event,
  meetings among them, is made and edited only in the Diwan (Events, New
  event; `EventFacts`), every field, and published from there with a lead
  (`events.events.lead_id`, from the register) and a confirmed place (the
  database refuses otherwise). Notion's Events database is a read-only copy
  the site writes (decisions.md, Where things live). Each new event gets the
  standard shifts: check-in for two, the membership table for one,
  refreshments for two when food is served, and for a screening or a
  performance (`format`) Projection and sound and Photos, one each
  (`private.default_shifts`); Hudhud's morning brief flags an event within
  five days with a shift still empty.
  Hudhud announces it once in the members' group, three weeks ahead at
  most (`announced_at`), and Student Life gets next week's public events
  each Wednesday by the secure link (`events.student_life_weeks`). Every event has
  the one page on the site (`EventView` with `EventParts`) and in the
  Diwan (`EventEditor` with `EventPartsAdmin`), with only the standard
  parts: its access, two settings (decisions.md, Events: Access): who
  can come (`events.events.classes`, any of the four classes, all four
  being Everyone, or Invited only, `entry = 'invite'`) and how (`entry`:
  `open` or `rsvp`, Booking required). On campus a Guest always books, even
  for an Open event, until 14 days before (`private.guests_book_by`), when
  the names go to Security through Student Life; whoever's class isn't
  ticked sees whom the event is for (`events.booking_terms`). The event's
  page shows every published event but the invitation-only ones. Then
  RSVP and
  check-in (booking is one tap and asks nothing: an accommodation is
  asked for by writing to hello@auibsal.org, as the page says; a released place is held for the next on the
  waitlist for 12 hours or until two hours before the start, whichever is
  sooner, and passes on if unclaimed or declined (`events.waitlist.status`
  `offered`, `offered_until`; `private.expire_offers` every five minutes);
  from two hours before, the door fills places; places not claimed 10
  minutes before are released; check-in keeps working without a
  connection, `lib/diwan/door-queue.ts`), "Good to know" under
  the picture and the description (`components/good-to-know.tsx`: who can come and
  places left once under 20, read live; the `language`; step-free access
  and `seating` with "Ask for an accommodation by", `accommodation_by` or
  three days before, to hello@; food and drink, `served_*`, with the nine
  major US `allergens` and `other_allergens_*`; a `content_note_*`; and
  photos taken unless `no_photos`; set on the event's Diwan page), one reminder the day before with "Can't come?
  Cancel", a trip's emergency contact deleted a week after it
  (`private.purge_trip_contacts`), a needs list,
  volunteer shifts (on the event only, logging no hours), a partner
  checklist (`events.joint_tasks`) and links from the night
  (`events.session_links`, https only). Off campus is a standard field:
  such an event publishes only once the Secretary records Student
  Life's written approval (`events.record_approval`), and participants
  sign the trip consent, `trip-consent`. Nothing is built for one event or one kind
  of event. An event that recurs is made again for each date; there are
  no series and no programs (the code keeps its identifiers: the
  `programs` schema, `program_id`, `programs.manage`; copy says
  "event" or "event lead"). Minutes and resolutions are governance records
  pointing at their meeting's event (`governance.minutes.event_id`).
- **After an event** (decisions.md, Events): its page asks "How was it?"
  (`events.feedback`: five choices and an optional comment, once per
  person, from the end for 14 days; `/events/<slug>#feedback`), and at
  9:00 a.m. Baghdad time the next day "Thanks for coming" goes to everyone
  who checked in (`private.thanks_for_coming`, `events.thanks`). The
  event's team reads the count, the average and the comments, never names
  (`events.feedback_summary`), on its Diwan page, which the debrief links.
- **The Program** (`events.program_items`): the works a screening, reading
  or performance shows, each with its credit line (an outside work's,
  typed; the Society's people are picked from the register), year, length,
  a line and an award in both languages, and a still. The event's page
  lists them; the promo kit draws a card for each.
- **Events is one calendar page**: `/events`, a month at
  `/events?month=<yyyy-mm>`, the Company's dates at `/events?host=company`,
  each event at `/events/<slug>`, which says who can come. SECURITY
  DEFINER code checks visibility with
  `private.can_see_event_id`. AUIB's own calendar is one link, not dates
  beside the Society's.
- **Event leads.** `program_lead` (Event Lead) is scoped to one event
  (scope `event`): they edit it, keep its shifts and needs, see its
  bookings and run its door (`private.leads_event`). The Director of
  Events (or the President, covering) picks them.
- **The Typewriter Tour** belongs to membership: `/join/typewriter-tour`,
  with the Six Words wall (`programs.six_words_wall()`) and a typewriter
  to try (`TypingToy`, silent until the key sound is turned on). Whoever
  runs the Tour (`tour.run`: the Director of Membership, the General
  Secretary and the Tour Lead) records pages in the Diwan (Membership →
  Typewriter Tour) and attaches each to its writer's account. At the
  Tour's station (decisions §12; `/account/station`), a volunteer the
  event lead confirmed on a station shift (`programs.shifts.station`)
  may, while the shift runs and only then (`private.my_station_shift`),
  photograph a typed page and attach it to a live card, a Member's or a
  Guest's (`/api/tour/station`, `programs.station_attach`; the photo in
  the private `tour-pages` bucket, read through `/api/tour/photo`), or
  keep it against a pending "Request Associate membership"
  (`membership.associate_requests`, from `/join#associate`): attached
  when the Director of Membership approves (a named invitation) and the
  account accepts, deleted if declined. Every station page is logged;
  photographed pages show nowhere until whoever runs the Tour types their
  words (`programs.transcribe_page`). Six Words
  are not part of Qirtas: they are Tour pages, private by default, shown
  on the writer's profile or the Tour's page only by their choice
  (`programs.six_words.visibility`). Spring 2026 pages arrive by the
  one import (`programs.import_tour`); pages with no email stay private
  and editors-only until a writer claims one through Help Desk. The
  one-time invitations (`membership.invitations`) come in lists
  (`membership.invitation_lists`: the Tour's import, the club fair's
  paper sign-ups typed in at Membership → Invitations); each list is
  tested on the President first and goes only when the President says
  go (`membership.send_invitations(list)`), as one Broadcast, and is
  deleted thirty days after its own send.
- **Get involved** (`/get-involved`, `programs.open_places()`) lists open
  roles only, soonest first: Council and team roles, an event's lead
  (one place; the rest of the night are shifts), Qalam mentors,
  auditions. Members reply "I'm interested" in one step;
  Membership runs every application, and the role's owner picks the
  person (`private.picks_opening`); whoever is onboarded holds the role.
- **Partners.** One register, `governance.partners`. `/partners` is the
  front door; an organization applies at `/partners/apply` (its draft
  saved on the site as it is filled in,
  `governance.partner_application_drafts`), its signatory signing by name,
  owns its listing once it applies (`private.partner_owned`): its
  description and link go to the Director of Partnerships as a change to
  approve or decline, before and after side by side
  (`governance.partner_listing_changes`), its name is locked to the
  memorandum, and its people come from their accounts
  (`governance.partner_people`); the Society changes only the logo (logged,
  and the Lead is emailed, `partners.logo_changed`), the kind and the
  listing. An application the register seems to have already is linked on
  its Diwan page ("Same organization as…", `governance.link_partner`,
  keeping the entry's history and events) or kept apart ("New entry").
  Joining a team by email domain is only for a domain the partner alone
  uses (`private.is_shared_domain`: universities, schools and governments
  are named invitations only). It
  sends its own logo from its dashboard for Partnerships to approve
  (`/api/partners/logo`, `governance.decide_partner_logo`; the logo that
  shows is set by Partnerships only, which also uploads the campus
  partners' and sponsors' logos), and becomes a partner only when the President
  countersigns under the Council's adopted resolution
  (`governance.record_partner_vote`); nobody adds a
  partner or drafts a memorandum in the Diwan. Each partner has one
  dashboard, `/partners/dashboard` (profile and memorandum, events,
  people), for its Lead and up to two more, who join by named email
  invitation or, once the Lead opens the Lead's own organization domain,
  by asking from Today (`partners.team_domain`,
  `governance.partner_join_requests`; the Lead approves or declines each,
  on the Team tab), and verify their own guests, invited by named email
  (no shareable links). Someone signed up at an organization's domain (not
  a personal provider's or AUIB's: `private.organization_domain`) sees,
  on Today, the partner open to that domain, or else a suggestion to
  apply as a partner. The Society's own guest may apply or be approved
  onto a team: the account becomes the partner's, and the guest record
  ends (one membership; `private.guest_joins_partner_team`). Partners never use Notion and see only their own events and
  checklist. No perks or offers anywhere: sponsors in kind are thanked
  with a "Thanks to" line, and the card is for the door only.
- **The one register** (`governance.partners`, Diwan → Partnerships →
  Register) holds every organization the site names, each with its
  `relation`: a partner (by application and memorandum), a campus partner
  (AUIB's own offices, which aren't partners) or a sponsor in kind; its
  kind, both names, one logo (an upload, PNG, JPG or WebP at least 600
  pixels high, at most six times as wide as high, and never SVG, kept in
  the media storage; or AUIB's standard set, `logo_static`, in
  `apps/web/public/institutions`, the American Space's one PNG lockup
  among them), "The logo shows the name", one line and link. Logos in a
  row stand at one height, their width following, never cropped, padded
  or boxed, and never wider than the row; in dark mode the row sits on one
  white band (`LogoBand`; an event's "Co-sponsored by" over "Thanks to" on
  one band, with no ink between), every logo in its own colors and the
  labels in ash, and a
  card's logo on /partners on a white band across the card.
  A contact typed before a partner had a Lead stays as the Society's
  internal note until its Lead signs up (`private.drop_typed_contact`). Partnerships adds campus partners and
  sponsors there and edits every entry. /partners lists the partners by
  kind, then "Campus partners" (`CampusPartners`). An event names who it
  is with from the register only (`events.event_organizations`, edited on
  the event's Diwan page): "Co-sponsored by" (`CoSponsoredBy`; partners
  and campus partners) and "Thanks to" (`ThanksTo`; sponsors in kind), at
  the foot of its page; a partner Host is named under the title, "Hosted by". Logos are drawn
  through `acknowledged` (`apps/web/lib/institutions.ts`); an entry with
  no logo shows its name alone and is counted on the Desk for
  Partnerships.
- **Guests** sign up at `/sign-up/guest`, or are invited by named email
  by a partner or by an event's lead on the event's Diwan page (`partner_invitations.event_id`); never members. Each
  has a number from the one series and a Guest card from the start, books
  RSVP events, and writes for Qirtas (bylined as a guest, never eligible
  for the Prize).
- **Money: none.** No budgets, costs, prices, spending limits, ledgers,
  claims, reimbursements, payments or ads anywhere; sponsors give in kind
  only. Every event, Qirtas and the Tour keep a needs list
  (`programs.needs`: item, quantity, date needed, purpose), and the
  Secretary sends each request to Student Life and logs what was
  provided (Council → Requests), and by whom: Student Life, or a partner
  in kind (`needs.given_by`, picked from the register); whom the event's
  page thanks is picked on the event ("Thanks to", above). Charity collections are a Notion record,
  not a site feature.
- **Governance.** Meetings by body (Council, general, Annual, special,
  Founding; `meetingBodies`); elections by secret ballot online over a set
  window; Robert's Rules where the documents are silent.

## Qirtas

- **Qirtas** («قرطاس», "AUIB's paper of news, letters and art") at
  `/qirtas`, with its own masthead and editorial independence (the
  database keeps the code name `journal`). Six sections
  (`journal.sectionTypes`, `journal.desk_of()`): News, Voices, Letters,
  Gallery, Video, Games. Types are the editors' (`type_label`). Voices
  keeps the opinion rule (no party politics, religion, sect or
  ethnicity).
- **Two lanes.** Qirtas is a student paper (News, Voices, Video) and a
  literary magazine (Letters, Gallery) under one name. **Editions is the one
  door for outside work** (`/qirtas/editions`; Qirtas's "Send your work",
  `journal.SEND_YOUR_WORK`, is `/qirtas/editions/open`, which opens the
  open Edition's page; `/qirtas/submit`, `/qirtas/write` and `/haven`
  redirect). **One Edition, one title, one call**: every Edition has a
  number, a season and a title (its theme), and exactly one call
  (`journal.calls`, unique per `issue_id`) for Letters, Gallery and Video,
  titled by the site from the Edition ("Edition 0: Haven") and unable to
  open until the Edition has its title. Each call opens the day the
  previous one closes; the database sends a submission to the call named
  while it is open, else to the open Edition's call (work sent after a
  deadline goes to the next Edition). Haven is Edition 0, the pilot. An
  Edition is cited "Edition <n>: <title>, <season>" (`editionCitation`).
  Accepted Letters, Gallery and Video work comes out with its Edition on
  its date (`private.is_edition_work`, `try_publish`), never piece by
  piece; the staff lane publishes as pieces are ready. The public reads the
  calls with their Editions through `journal.edition_calls()`, so an
  Edition's page lives at one address from its call's opening: the call,
  then "Reading now", then the book. Forms live under the Edition
  (`/qirtas/editions/<edition>/submit/<type>`, a draft under it); signed
  out, a form goes to sign-in and back.
  - **Letters and Gallery** are read blind; **Video** takes members' films
    (up to 15 minutes, captioned, every person on screen released:
    `running_minutes`, `captions_confirmed`, `release_confirmed`), not
    blind.
  - **Voices** takes a letter to the editor (up to 300 words) and an op-ed
    (600–800, with its line about the writer, `about_writer`) at
    `/qirtas/voices/letter` and `/op-ed`, to no call, by name, decided by
    the Voices desk (`private.html_word_count` checks the lengths).
    The published op-ed ends with its identity line, built on the page
    from the writer's class (a Member is a student), their year and line
    and their Arabic form (`journal.op_ed_identity`); none under a pen
    name or an anonymous byline.
  - **News takes no submissions:** "Send a news tip" (tips@) and "Join the
    staff" (Get involved) are its door (`journal.deskDoors`).
  - The form follows the one form flow: drafts saved as you go
    (`journal.submission_drafts`, the writer's alone), a review step, a
    receipt on the page with the number and the reply time, the "received"
    email, and the shared status words in Your account
    (`journal.writerStatus`). Every decision carries its reason
    (`journal.decide`). Bylines are a Register name, a pen name or
    "Anonymous" (the Editor-in-Chief knows the writer); opinion and news run
    under the writer's own name. Unpublished submissions are deleted twelve
    months after the decision (`docs/platform/retention.md`).
- **The Newsroom** is the Diwan's Qirtas section: staff write and publish
  directly, and each section's desk reads what comes to it by name (the
  Voices desk takes letters and op-eds; accepted work arrives as a piece).
  **Editions** opens on the one reading queue across every call (Intake,
  Reading, Decide, Decided; filtered by Edition and call), then each
  Edition's page: Call, Contents and Publish.
- **Intake and blind review.** The Managing Editor handles intake and
  holds writers' names (`journal.identity.view`), and never reads a
  blind entry: whoever holds the names is never an Edition's editor
  (`private.is_issue_editor`) and never gets the text
  (`private.can_read_entry`). Section editors decide.
- **Approvals.** Every piece needs two people
  (`private.required_approvals`): the section editor, then the
  Editor-in-Chief or the Managing Editor; every text piece (News, Voices,
  Letters) also needs the copy edit, which the Editor-in-Chief or the
  Managing Editor gives while no one holds `journal.copy`.
- **The date a piece carries** (`journal.date_piece`, today or earlier):
  set by the section editor, the Editor-in-Chief or the Managing Editor,
  on or near the piece's event; publishing takes it as `published_at`, and
  each change is kept with who set it (`journal.piece_dates`).
- **Corrections** are made in place with a note, shown at the end of the
  piece and listed in the public log at `/qirtas/corrections`.
- **"From the Society"** on the front page shows the Society's notices
  by the date each carries (`core.announcements.shown_at`,
  `core.society_notices`), never in News and never bylined: the
  President's email puts a notice there, and Media can post one with a
  date and no email (`core.post_notice`).
- **Reading.** One nameplate on every page of the paper
  (`components/qirtas/nameplate.tsx`); the masthead at `/qirtas/masthead`
  (`journal.masthead()`). A piece's address comes from `journal.piecePath`.
  Articles carry a progress hairline, a text size and the next piece.
  Notes and pull quotes (`withNotes`), contents for long reads
  (`withContents`), figures (`journal.piece_figures`), an original beside
  a translation (`journal.piece_bodies.original`), topics
  (`/qirtas/topics`, a topic public only from three pieces), a reading and a clip (`reading_path`, `clip_id`),
  Save for later (`journal.saved_pieces`, `/account/work`), Gallery
  selections shared by address (`/qirtas/selection/...`, nothing stored).
  RSS at `/qirtas/feed.xml` and per section; the archive at
  `/qirtas/archive`. Pieces print on white without the site's frame.
- **Editions** are Qirtas's themed collections (`journal.issues`,
  `/qirtas/editions`, a Shelf, with the plain list as a view,
  `?view=list`): Haven is the pilot (`pilot`, no number), Edition 1 comes
  in spring 2027. An Edition's record keeps the print run, printer and
  date when it is printed. Only the Sunday Paper has issues.
- **Games**, daily, made in the reader's browser and the same for everyone
  on a Baghdad day (`lib/data/games`): the word, the word search,
  the crossword and the anagrams at `/qirtas/games/...`, checked ahead by
  the Games editors in the Newsroom's queue (`journal.game_checks`). No
  hand-made puzzles and no Edition calls (decisions.md, Qirtas). Members
  send no games (`private.games_by_editors`).
  Progress stays in the browser.
- **The Mutanabbi Prize** (`/qirtas/prize`; the Diwan's
  `/diwan/qirtas/prize`): Qirtas and Qalam categories, the outside judge's
  score 70% and the members' vote 30% (`journal.prize_results`), voting on
  Society while a round is open (`journal.open_prize_round`), the count
  checked by the Editor-in-Chief and the Secretary; a winner
  chooses whether to be named (`prize_entries.winner_named`), and anyone
  connected to a work steps aside from it (`journal.prize_recusals`).
- **Qalam**, Qirtas's summer program for high school students. The
  school gives the parents' addresses with its application; Qalam's staff
  send the consent (`qalam-parent-consent`) to each parent through their
  own single-use link (`programs.qalam_consent_link`), and the teacher
  gets a copy of each signed consent (`form_links.copy_to`). Signing makes
  the parent's guest account with the Parent role on their child and the
  student's guest account with the "Qalam student" role
  (`programs.qalam_enroll`, from `/api/forms/sign`): the names and
  addresses on it become the accounts' own. The site writes to the parent
  and the teacher, never to the student. The roster is the list of those
  accounts (`programs.qalam_roster`), staff only (`/diwan/qirtas/qalam`,
  `qalam.manage`), never in Notion, deleted three years on; the student's
  role and the parent's Qalam role end when the student finishes,
  withdraws or is declined, and the guest accounts stay. The publishing
  release (`qalam-publishing-consent`) goes to a parent the same way, for a
  student on the roster, whom the link names. The card shows the first name
  and last initial, "Guest · Qalam student", and the school and summer.
- **Next Stop** is the Director of Media's video show at `/next-stop`
  (its promise at `/next-stop/care`), not part of Qirtas. Episodes are
  `programs.episodes`, edited in the Diwan (Media → Next Stop): number,
  title and description in both languages, one YouTube video per language
  edition (or one with both caption tracks), release date, chapters,
  WebVTT captions and a thumbnail. Each has its page at
  `/next-stop/episodes/<slug>` with a click-to-load player on
  youtube-nocookie.com, TVEpisode JSON-LD, and a place in the sitemap.
  Everyone on camera is listed (`programs.episode_on_camera`, Media only)
  and signs `media-release` by a single-use link to their address
  (`programs.episode_release_link`); an episode can't be published until
  all have signed (`private.episode_releases_signed`). Credits come from
  Next Stop crew roles scoped to the episode, each with its `credit`
  (`programs.credit_episode`), plus guests and the standing producer and
  host, in the American order (`programs.episode_credits`). A removal
  request naming an episode's address hides it at once. The kit's video
  files are in the private `brand-kit` bucket, listed in
  `packages/brand/assets/video/manifest.json`, uploaded by Media and
  downloaded by staff through `/api/brand-kit/<file>`. Guest ideas, people
  the show might invite, are a private list in Media → Next Stop
  (`programs.next_stop_guest_ideas`, `media.guest_ideas`: the Director of
  Media, the producer and the host), never in Notion.
- **The mailing list** (decisions.md, Channels and email): one audience
  with two topics, "The Sunday Paper" (`paper`) and "Society news and
  events" (`news`). Members are on both from sign-up unless they untick
  the box (`core.profiles.mail_paper`, `mail_news`); guests only if they
  tick it; the public chooses at /sunday-paper by double opt-in
  (`content.newsletter_subscribers.paper`, `news`, `source`); the Tour's
  writers come from the invitation list when it is sent
  (`private.mailing_from_invitations`). `core.mailing_recipients(topic)`
  is who gets a bulk email (never a suppressed address); Media → Channels
  shows counts only (`content.mailing_counts()`). Every bulk email links a
  no-login preferences page (the two topics, or stop everything).
- **Announcements** go to "Society news and events" once the President
  sends them (one email a week at most, `core.send_announcement`); Media
  posts a notice to "From the Society" alone (`core.post_notice`), and
  marks the Instagram post made. All notices are at
  `/qirtas/from-the-society`.
- **The Sunday Paper** («جريدة الأحد»), monthly, to its topic, sent as one
  Resend Broadcast per language (outbox kind `sunday_paper.broadcast`):
  Qirtas's alone, under its name and number (Vol. 1, No. 1, a volume a
  Society year), with the letter, the month's pieces, the games and a
  call to write (the calls closing within the month and the open call);
  the Society's events, roles and notices go in the Society bulletin. Past issues are at `/sunday-paper/<yyyy-mm>`,
  only those sent (`content.sunday_paper_issues`), rebuilt from the
  records (`lib/sunday-paper.ts`). The sign-up (`NewsletterSignup`) never
  asks a signed-in member to subscribe.

## Notion, documents and channels

- **Three rooms.** Notion for the work (teamspace The Diwan), the site for
  people and private records, Telegram for talk. Every piece of
  information has one home; anywhere else it is a read-only view.
  Written in Notion and published by the sync (`lib/api/notion`,
  `docs/platform/notion.md`): documents and minutes; Notion alone keeps
  meetings and agendas, plans, projects, tasks, event plans, the inventory
  and debriefs. Kept on the site and copied to Notion read-only: events,
  needs, the officers and Qirtas's counts (one language per row: an Arabic
  edition is its own row, Language Arabic, Edition of the English row). The
  sync reads and writes Diwan and Diwan ID; rename a property only with
  the sync in the same change. Diwan pages with a Notion counterpart say
  so with `NotionManaged`.
- **Documents.** Every document's text is written in Notion and rendered
  to the Library (`/library`); the Diwan's Library keeps only each
  document's adoption record. Every document is Version 1 and shows
  "Proposed" until adopted at the Founding Meeting; both editions publish
  together; internal documents never reach the Library. Under each
  document's title one line (decisions §13): code · kept by <seat>
  (Notion's Owner) · status · the other edition; no "Dated" line. Both
  editions share one Code and one slug (no "-ar" slugs). Codes follow
  decisions.md §6 (GOV, EXB, EVT, MEM, PTN, MED, ART, EDT); visitors and
  members never see codes, statuses or versions. Never edit the text of
  an adopted document. The re-sync is
  `/api/cron/notion-sync?documents=all`.
- **Hudhud** (@auibsal_bot) posts events and news to Announcements, sends
  RSVPs, reminders and the day's word, and warns anyone in the members'
  group without a linked member's account, removing them a week later
  (`features/group/removals.ts`; admins and Student Life exempt). A group
  set with `/audience staff` is the Diwan group: officers only, a morning
  brief and event summaries (`lib/api/bot/staff.ts`).
- **Email.** Supabase sends the auth emails (templates in
  `packages/database/supabase/templates`); the outbox (`core.outbox`,
  `lib/api/outbox.ts`) sends the rest through Resend, each kind written
  in `@repo/email/copy` in both languages (sent in the recipient's only).
  Mail to many people at once (the Sunday Paper, the invitation) goes as
  a Resend Broadcast to a fresh segment, deleted once sent, so it doesn't
  count against the free plan's 100 a day; unsubscribes made in Resend are
  read back first. Every email comes from one sender, set in code
  (`SENDER`); bounces and complaints arrive by Resend's webhook
  (`/api/hooks/resend`) and are never written to again
  (`core.email_suppressions`). Each email has Reply-To hello@auibsal.org, a preview
  line that isn't the subject, a tag with its kind and a footer saying
  why it came (service, optional with a stop link, officer, direct) and
  the sustainability line. A new journey adds its row to
  `docs/platform/email.md` and its story in
  `packages/brand/stories/emails.stories.tsx`.
- **Analytics** on the public site only: Vercel Web Analytics, cookieless
  (decisions, Nov 7): no Google Tag Manager or Analytics and no cookie
  banner. The site sets only the cookies it needs (the session, the
  language and the theme), listed in the Privacy Notice
  (`docs/platform/analytics.md`).
