/**
 * The retired names (decisions.md, Retired names): never in copy. One
 * list for the language check (scripts/check-language.ts) and the weekly
 * scan of Notion's documents (lib/api/notion/scan.ts). The Treasurer and
 * Issue 1 are current again (decisions.md, Government; Qirtas).
 */
export const RETIRED_NAMES =
  /\b(the Salon|Book Circle|Open Pages|Listening Room|Launch Night|[Oo]pen nights?|[Ss]tation days?|Candidates’ Reading|the Ribbon|[Ww]orst-poem contest|Apprenticeships?|First Ink|[Tt]rial term|General Assembly|AGM|Qirtas Awards?|(Tabari|Jahiz|Nazik|Wasiti|Ibn al-Haytham) Award|Qirtas Prizes|[Cc]hapbook|Fellows?|Fellowship|Life Members?|Majlis|Munazara|Mutanabbi Friday|Bad Poetry Night|Open Stage|Scratch Night|Motion Night|Mutanabbi Walk|Productions|Gallery Wall|Month in Qirtas|Side Quest|BusTalks|Waraq|Nexus|Book of (Members|Fellows)|Charter (Night|Day)|Director of (the Company|Letters|Stage and Arts|Programs)|Editor of Qirtas|Deputy Treasurer|Green Room|AUIB SAL HQ|Callboard|Program Leads?|Salon|[Ll]edgers?|[Rr]otas?|[Bb]ook votes?|[Pp]rompt cards?|[Ss]ix programs|Standing Programs?|[Ff]lagships?|the Evenings|the Specials|[Ww]eekly evenings?|[Ff]our-week cycle|[Ee]very fourth week|Arts and Sciences College|What[’']s on|General Secretary|Acting President|Submissions Manager|Event Coordinator|Venues and Logistics Lead|Production Lead|Event Staff|Arabic Editor|Onboarding Lead|Records and Recognition Lead|Technical Administrator|Founders[’'] Roll|Honorary Fellows?|[Pp]aperless pledge|Ubuntu Arabic|[Pp]ilot issue|printed year-in-review)\b/u;

/**
 * The names the refounding retired (decisions.md, Retired names) that the
 * first brand still wears. Each piece drops them when it goes public under
 * the new name, so the language check refuses them now in ISAL-MED-02's
 * copy (messages/isal) and everywhere with `bun run check:switch`; the
 * weekly scan of Notion's documents lists them. Only the unambiguous
 * forms: words that are also current in another sense (an edition of a
 * piece, a lead, a guest, a selection, letters) are left to the sweep.
 */
export const RETIRED_WITH_THE_SWITCH =
  /\b(AUIB Society of Arts and Letters|SAL|auibsal|[Tt]he Council|Council meetings?|Executive Board|Founding Meeting|Faculty Advisor|Associate Members?|Associate class|[Tt]he first semester|[Tt]wo-event rule|[Ss]hort name|[Cc]hapter President|Student chapters?|Campus partners?|Partner Lead|Club Relations|([Dd]esign|[Pp]hoto and video|[Ss]ocial media|[Ww]eb|Tour|[Aa]lumni|[Cc]lub relations|[Ee]vent|Qalam) lead|Staff Writers?|[Ss]taff artists?|Multimedia Editor|Literature Editor|[Ff]ront-of-house manager|Section Editors?|Edition [01]|Qirtas Editions?|Editorial Committee|Qirtas advisory board|Markazi Text|Written in Baghdad|AUIB’s paper of news|One Book, One Campus|Tuesday slot|RSVP|Second Chapter|Noto Nastaliq Urdu|crimson-700|a Society of Arts and Letters program|Leadership Handbook|Arts Manual|Company Production Handbook)\b|#theiraqisal|الأمين العام|جمعية الفنون والآداب في الجامعة الأمريكية/u;

/**
 * Terms the documents should no longer use (docs/platform/terms-to-check.md,
 * Nov 16, 2026): the old names of Qirtas's calls and the old credit lines.
 */
export const TERMS_TO_CHECK = [
  "general submissions",
  "themed call",
  "standing call",
  "Held with",
  "Supported by",
  "With the support of",
  "Write for Qirtas",
  "pilot issue",
] as const;
