#!/usr/bin/env bun
/**
 * Checks the platform's copy against the language standard (Guide → Voice,
 * "Language standard"; decisions.md). It reads the messages files,
 * the email copy and Hudhud's copy.
 *
 *   bun run check:i18n   (runs this after check-i18n.ts)
 *
 * Arabic (decisions.md, Language; the fourth prompt, 7f): tanween
 * al-fath on the letter before the alif (ـًا, not ـاً) and no other tanween
 * (no ٌ or ٍ), no tatweel, Latin digits, the Iraqi month names the ar-IQ
 * formatter uses, Arabic punctuation (، ؛ ؟) and «» quotes, taa marbuta and
 * alif maqsura only at a word's end, hamzat al-wasl on the derived nouns,
 * AUIB's name always with «في بغداد» but in the Society's own names, Latin addresses isolated (⁦…⁩, or <bdi>)
 * so they read left to right, and Iraqi Arabic only in Hudhud.
 * English (decisions.md: the Chicago Manual of Style for prose,
 * sentence case for interface labels): American spelling, curly quotes and
 * apostrophes, "for example" over "e.g.", the ellipsis character, no
 * exclamation marks, no retired names and no retired document codes.
 *
 * The names the refounding retired that the first brand wore
 * (RETIRED_WITH_THE_SWITCH) are refused everywhere since the site took
 * ISAL-MED-02 (`bun run check:switch` runs this file too). The site's own
 * addresses are set aside while they still live at the old domain: the
 * site and its mailboxes stay at project.json's `domain` until the new one
 * is bought (decisions.md, The site: The domain), and Hudhud's Telegram
 * address moves with it.
 */
import { readFile } from "node:fs/promises";
import {
  RETIRED_NAMES,
  RETIRED_WITH_THE_SWITCH,
} from "../apps/web/lib/data/retired-names";
import project from "../packages/config/project.json" with { type: "json" };

// The site's live addresses, held until the domain moves (decisions.md,
// Retired names: a retired address only redirects or is held until it ends).
const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
const LIVE_ADDRESSES = new RegExp(
  `[\\w.-]*@?\\b${escapeRegExp(project.domain)}[\\w./-]*|(t\\.me/|@)${escapeRegExp(project.handle)}_bot\\b`,
  "gu"
);
const SWITCH_RULE: Rule = {
  pattern: RETIRED_WITH_THE_SWITCH,
  why: "a name retired with the switch (decisions.md, Retired names)",
};
const switchRules = (_file: string): Rule[] => [SWITCH_RULE];

const MESSAGES = "packages/internationalization/messages";
// Arabic in these files is checked line by line (they mix both languages).
const COPY_FILES = [
  "packages/email/copy.ts",
  "apps/web/lib/api/outbox.ts",
  "apps/web/lib/api/bot/copy.ts",
  // Supabase's auth emails (audit D4).
  ...[
    "confirmation",
    "email_change",
    "email_changed_notification",
    "magic_link",
    "mfa_factor_enrolled_notification",
    "mfa_factor_unenrolled_notification",
    "password_changed_notification",
    "recovery",
  ].map((name) => `packages/database/supabase/templates/${name}.html`),
  "packages/database/supabase/templates/subjects.txt",
];
// The one place Iraqi Arabic is written (decisions, Nov 4, 2026).
const IRAQI_HOME = "apps/web/lib/api/bot/copy.ts";

interface Rule {
  pattern: RegExp;
  why: string;
}

const ARABIC: Rule[] = [
  {
    pattern: /[ء-ي]ّ?اً/u,
    why: "tanween goes on the letter before the alif (ـًا)",
  },
  { pattern: /[٠-٩۰-۹]/u, why: "Latin digits (0-9), as the formatter writes" },
  {
    pattern:
      /(يناير|فبراير|أبريل|إبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر)/u,
    why: "Iraqi month names (كانون الثاني … كانون الأول), as ar-IQ formats dates",
  },
  {
    pattern: /[ء-ي][,;?]|[,;?] ?[ء-ي]/u,
    why: "Arabic punctuation: ، ؛ ؟",
  },
  { pattern: /[ء-ي][^\n]*[“”]|[“”][^\n]*[ء-ي]/u, why: "«» quotes in Arabic" },
  // decisions.md, Retired names: «أمين السر», never «الأمين العام»; Events
  // is «الفعاليات».
  {
    pattern: /الأمين العام|الأمينة العامة|«ما يجري»|المحطة القادمة/u,
    why: "a retired name (the glossary)",
  },
  // Tanween is written only as al-fath (ـًا); never ٌ or ٍ.
  { pattern: /[\u064C\u064D]/u, why: "no tanween but al-fath (no ٌ or ٍ)" },
  { pattern: /\u0640/u, why: "no tatweel (ـ): rephrase, as بالنطاق or ضمن" },
  // Taa marbuta and alif maqsura end a word.
  {
    pattern: /[ةى][\u0621-\u063A\u0641-\u064A]/u,
    why: "taa marbuta (ة) and alif maqsura (ى) only at a word's end",
  },
  // Hamzat al-wasl: the derived nouns of forms VII, VIII and X take a bare
  // alif (استمارة, اجتماع), never إ.
  {
    pattern:
      /(^|[\s«(،])(إستمارة|إجتماع|إنتخاب|إستخدام|إشتراك|إنضمام|إختيار|إستلام|إنتهاء|إبتداء|إستقالة|إستثناء|إجتهاد|إقتراح|إنسحاب|إستعادة)/u,
    why: "hamzat al-wasl: a bare alif (استمارة, اجتماع), not إ",
  },
  // decisions.md, Language (the seventh prompt, 5): AUIB is always
  // «الجامعة الأمريكية في بغداد», in compounds too (طلبة الجامعة الأمريكية في
  // بغداد); only the names the Society made keep «الجامعة الأمريكية» alone:
  // the Society's name and Qirtas's line. Never «… في العراق».
  {
    pattern:
      /(?<!جمعية الفنون والآداب في |صحيفة )الجامعة الأمريكية(?! في بغداد)|(جمعية الفنون والآداب|صحيفة) (في )?الجامعة الأمريكية في بغداد|الجامعة الأمريكية في العراق|(صحيفة|جريدة) الجامعة للأخبار/u,
    why: "AUIB's Arabic name: «الجامعة الأمريكية في بغداد», but «الجامعة الأمريكية» in the Society's name and Qirtas's line (the glossary)",
  },
];

/** A web or email address in Arabic text, not already isolated. */
const BARE_ADDRESS =
  /(?<![\u2066\w@./="':>-])(https?:\/\/|[\w.+-]+@[\w-]+\.|[\w-]+\.(org|edu\.iq|com)\b)/u;

// Iraqi spellings and words (گ, چ, پ and common colloquial words).
const IRAQI =
  /[گچپ]|(^|[\s،.])(شلون|هسه|هسّه|ماكو|اكو|شكو|هواية|راح يـ|دا يـ|ليش|شنو)(?=$|[\s،.؟])/u;

const ENGLISH: Rule[] = [
  // Chicago: curly quotes and apostrophes ("it’s", “a quote”).
  {
    pattern: /[A-Za-z]'[A-Za-z]|"/u,
    why: "curly quotes and apostrophes (’ “ ”)",
  },
  { pattern: /\.\.\./u, why: "the ellipsis character (…)" },
  { pattern: /\b(e\.g\.|i\.e\.)/u, why: '"for example" or "that is"' },
  { pattern: /!/u, why: "no exclamation marks" },
  // decisions.md, Language (the seventh prompt, 4): AUIB says "semester"
  // for fall and spring; "term" is only a term of office.
  {
    pattern:
      /\b(in term|out of term|term calendar|first term|each term|every term|this term|once a term|a term as a member|at least a term)\b/iu,
    why: '"semester" for AUIB’s fall and spring; "term" only for a term of office',
  },
  {
    pattern:
      /\b(colo[u]r|cent[r]e|program[m]es?\b|cancel[l]ed|cancel[l]ing|organ[i]s|behavio[u]r|catalog[u]e|travel[l]ed|judg[e]ment|favo[u]rite|hono[u]r|theat[r]e|licen[c]e|recogn[i]s|apolog[i]s|label[l]ed|model[l]ing|enrol[m]ent|analy[s]e|gr[e]y|neighbo[u]r|acknowledg[e]ment)/iu,
    // Each British form with one letter in brackets, so this file holds
    // none of them.
    why: "American spelling",
  },
  // Owner, Nov 7, 2026 (decisions.md, "Retired names"): never use these.
  { pattern: RETIRED_NAMES, why: "a retired name" },
  // Document codes (decisions.md): GOV, EXB, EVT, MEM, PTN, MED, ART
  // and EDT; the old families are retired everywhere.
  {
    pattern: /\bSAL-(POL|HBK|STR|PRP|BRD|PLT|QRT|CMP|OPS)-/u,
    why: "a retired document code",
  },
];

type Entry = [key: string, value: string];

const flatten = (value: unknown, prefix = ""): Entry[] =>
  typeof value === "string"
    ? [[prefix, value]]
    : Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
        flatten(v, prefix ? `${prefix}.${k}` : k)
      );

const readMessages = async (locale: string) =>
  flatten(JSON.parse(await readFile(`${MESSAGES}/${locale}.json`, "utf8")));

const findings: string[] = [];
const check = (where: string, text: string, rules: Rule[]) => {
  for (const rule of rules) {
    const seen = rule === SWITCH_RULE ? text.replace(LIVE_ADDRESSES, "") : text;
    if (rule.pattern.test(seen)) {
      findings.push(`${where}: ${rule.why}\n    ${text.slice(0, 120)}`);
    }
  }
};

const isolated = (where: string, text: string) => {
  if (HAS_ARABIC.test(text) && BARE_ADDRESS.test(text)) {
    findings.push(
      `${where}: a Latin address in Arabic text is isolated (⁦…⁩ or <bdi>)\n    ${text.slice(0, 120)}`
    );
  }
};

const HAS_ARABIC = /[ء-ي]/u;
// The messages, and ISAL-MED-02's strings that replace some of them at the switch.
for (const file of ["ar", "isal/ar"]) {
  for (const [key, value] of await readMessages(file)) {
    check(`${file}.json ${key}`, value, [...ARABIC, ...switchRules(file)]);
    isolated(`${file}.json ${key}`, value);
    if (IRAQI.test(value)) {
      findings.push(
        `${file}.json ${key}: standard Arabic on the site (Iraqi only in Hudhud)\n    ${value.slice(0, 120)}`
      );
    }
  }
}
for (const file of ["en", "isal/en"]) {
  for (const [key, value] of await readMessages(file)) {
    check(`${file}.json ${key}`, value, [...ENGLISH, ...switchRules(file)]);
  }
}

const copies = await Promise.all(
  COPY_FILES.map(async (file) => ({
    file,
    lines: (await readFile(file, "utf8")).split("\n"),
  }))
);
for (const { file, lines } of copies) {
  for (const [index, line] of lines.entries()) {
    if (!line.includes("language-ignore")) {
      check(`${file}:${index + 1}`, line, [SWITCH_RULE]);
    }
    if (!HAS_ARABIC.test(line) || line.includes("language-ignore")) {
      continue;
    }
    check(`${file}:${index + 1}`, line, ARABIC);
    isolated(`${file}:${index + 1}`, line);
    if (file !== IRAQI_HOME && IRAQI.test(line)) {
      findings.push(
        `${file}:${index + 1}: standard Arabic here (Iraqi only in Hudhud)\n    ${line.trim().slice(0, 120)}`
      );
    }
  }
}

if (findings.length > 0) {
  console.error(
    `${findings.length} line(s) break the language standard (packages/brand/guide/12-voice.md):\n`
  );
  console.error(findings.join("\n"));
  process.exit(1);
}
console.log("Language: every line follows the standard.");
