import type { FileKind } from "./types";
import { plain } from "./names";

/**
 * Which files are left alone, and what is taken out of the rest before any words are sent (spec 5.3 and 6.3). Pure, no
 * library. It runs in the worker, so the page never holds the words that were taken out.
 */

/* ------------------------------------------------------------------ marked not to be shared */

/** A line of its own that says a file isn't to be shared. A sentence that holds the word isn't one. */
const MARKS = [
  /^\W*(?:(?:strictly|company|commercial(?:ly)?|private|internal|client|highly|proprietary|and|&)\W+){0,4}confidential(?:\W*|\s+and\s+proprietary\W*|\s*[-–—:|/.,(]\s*.{0,60})$/iu,
  /^\W*(?:commercial(?:ly)?[\s-]+)?in[\s-]+confidence\W*$/iu,
  /^\W*(?:for\s+)?internal\s+(?:use|circulation|distribution)\s+only\b.{0,40}$/iu,
  /^\W*(?:strictly\s+)?not\s+for\s+(?:(?:onward|external|public|further|wider)\s+)?(?:distribution|circulation|publication|release)\b.{0,40}$/iu,
  /^\W*do\s+not\s+(?:share|distribute|circulate|forward)\b.{0,40}$/iu,
  /^\W*(?:covered\s+by|under|subject\s+to)\s+(?:an?\s+)?(?:nda|non-?disclosure\s+agreement)\b.{0,40}$/iu,
];
/** `text`: the file's headers and footers, if it has them, then its first page, line breaks kept. */
export const saysConfidential = (text: string): boolean =>
  text
    .slice(0, 3000)
    .split(/\r?\n/)
    .some((l) => l.trim().length <= 90 && MARKS.some((re) => re.test(l.trim())));

/* ------------------------------------------------------------------ taken out before sending */

// Every repeat that comes before a fixed character has a limit, so one very long line (a gene, a picture as text) can't hold the worker up.
const EMAIL = /[\p{L}\p{N}._%+-]{1,64}@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
/** After the words that name one. With a plural only long ones go, so "exam numbers 20000 to 30000" stays. A bare run of digits always stays: it may be a result. */
const ONE = /\b((?:(?:student|candidate|registration|matriculation|enrolment|exam|library)\s*(?:card\s*)?(?:number|no\.?|id|#)|candidate|urn|banner\s*id)\s*(?:is\s*)?[:#=–-]?\s*)[a-z]{0,3}\d{5,10}[a-z]?\b/giu;
const SEVERAL = /\b((?:student|candidate|registration|matriculation|enrolment|exam)\s*(?:numbers|nos\.?|ids)\s*(?:are\s*)?[:#=–-]?\s*)[a-z]{0,3}\d{7,10}[a-z]?(?:\s*(?:,|and|&|\/)\s*[a-z]{0,3}\d{7,10}[a-z]?)*\b/giu;
/** The shape many universities use, a letter and seven or eight digits, in a file that names students. */
const LETTERED = /\b[a-z]\d{7,8}\b|\b\d{7,8}[a-z]\b/gi;
const NAMES_STUDENTS = /\b(?:students?|candidates?|matriculation|group|team)\b/i;
const MOBILE = /(?:\+44[\s-]?(?:\(0\)\s?)?7\d{3}|\b07\d{3})[\s-]?\d{3}[\s-]?\d{3}\b/g;

/** UK mobiles, but not the end of a longer number: 0.07123456789 stays. */
function withoutMobiles(text: string): string {
  let end = -1;
  return text.replace(MOBILE, (m: string, at: number) => {
    const inNumber = /\d/.test(text[at - 1] ?? "") || (/[.,]/.test(text[at - 1] ?? "") && /\d/.test(text[at - 2] ?? "") && at - 1 !== end);
    if (inNumber) return m;
    end = at + m.length;
    return "";
  });
}

/** Lines of code or notes that hold a password or a key. The line goes, whole. */
const SECRET = [
  /(?:pass(?:word|wd|phrase|code)?|pwd|secret(?:[_-]?key)?|token|api[_-]?(?:key|token|secret)|access[_-]?key|private[_-]?key|client[_-]?secret|auth(?:orization)?|credentials?|conn(?:ection)?[_-]?str(?:ing)?)["']?\s*(?:[:=]|=>|<-)\s*["'`]?[^\s"'`,;)]{4,}/i,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b|\bAIza[\w-]{30,}|\bgh[pousr]_\w{30,}|\bgithub_pat_\w{30,}|\bsk-[\w-]{20,}|\bxox[abprs]-[\w-]{10,}|\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/,
  /\b[a-z][a-z0-9+.-]{0,30}:\/\/[^\s/:@"']{1,200}:[^\s/@"']{1,200}@/i,
  /["'`](?=[^"'`]*\d)(?=[^"'`]*[a-z])(?=[^"'`]*[A-Z])[A-Za-z0-9+/_=-]{32,}["'`]/,
];
const KEY_BLOCK = /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g;

/** What goes out of this file's words before they are sent. `code`: code, notebooks and plain text, where keys live. */
export function tidyForSending(text: string, code: boolean): string {
  let out = text;
  if (code) {
    out = out
      .replace(KEY_BLOCK, "")
      .split("\n")
      .filter((l) => !SECRET.some((re) => re.test(l)))
      .join("\n");
  }
  out = withoutMobiles(out.replace(EMAIL, "")).replace(SEVERAL, "$1").replace(ONE, "$1");
  return NAMES_STUDENTS.test(text.slice(0, 3000)) ? out.replace(LETTERED, "") : out;
}

/** A file's name as the AI may see it: no email address, no run of seven digits or more. */
export function tidyName(name: string): string {
  const dot = name.lastIndexOf(".");
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  const out = stem.replace(EMAIL, "").replace(/[a-z]?\d{7,}[a-z]?/gi, "").replace(/([ _-])[ _-]+/g, "$1").replace(/\(\s*\)/g, "").replace(/^[ _.-]+|[ _.-]+$/g, "");
  return `${out || "file"}${ext}`;
}

/* ------------------------------------------------------------------ data: the headings, never a row */

/** A notebook result that shows rows of the data rather than something worked out. */
const SHOWS_ROWS = /\.\s*(?:head|tail|sample|iloc|loc|query|nlargest|nsmallest)\s*[([]|\.\s*(?:to_string|to_markdown|to_dict|iterrows|itertuples)\s*\(|\.values\b|\b(?:glimpse|View|str|slice_head|head|tail)\s*\(/;
export function printsRows(source: string, said: string): boolean {
  const lines = source.split("\n").filter((l) => l.trim() && !/^\s*#/.test(l));
  // The last line is what a cell shows. A loop prints from inside, so a line that walks the rows counts wherever it is.
  if (SHOWS_ROWS.test(lines.at(-1) ?? "") || lines.some((l) => /\.\s*(?:iterrows|itertuples)\s*\(/.test(l))) return true;
  if (/\[\d+ rows x \d+ columns\]/.test(said) || /^# A tibble: /m.test(said)) return true;
  // Someone's email address, mobile or student number in a result: it is a list of people.
  return tidyForSending(said, false) !== said;
}

/** Headings are short words. A number, a date, an address or somebody's details in the first row make it a row like the others. */
const isHeading = (c: string) =>
  c.length <= 60 && !/^[-+£$€]?[\d.,]+%?$/.test(c) && !/^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/.test(c) && !/@/.test(c) && !/\d{6,}/.test(c.replace(/[\s-]/g, "")) && tidyForSending(c, false) === c;

/** A sheet, as far as is needed: its first rows, and how many rows with something in them come after those. */
export interface Table {
  rows: string[][];
  more: number;
}

/** What is sent of a data file: its column headings and how many rows it has. Never a row, so without headings only the size is said. */
export function dataLine({ rows, more }: Table): string {
  const first = rows.findIndex((r) => r.filter((c) => c.trim()).length > 1);
  if (first < 0) return "";
  const cells = rows[first]!.map((c) => c.trim().replace(/\s+/g, " ")).filter(Boolean);
  const heads = cells.every(isHeading);
  const n = more + rows.slice(first + (heads ? 1 : 0)).filter((r) => r.some((c) => c.trim())).length;
  const size = `${n} ${n === 1 ? "row" : "rows"}, ${cells.length} columns`;
  return heads ? `${size}: ${cells.slice(0, 40).join(", ")}` : size;
}

/* ------------------------------------------------------------------ set aside by name, never opened

   Many private words are degree subjects too: "patient", "council tax", a folder called Finance or Music. So a word counts
   only in the phrase a private file has, and a folder named like a subject only when nothing says study. */

/** Words that say a file is coursework, whatever it is about. */
const STUDY = /\b(dissertation|diss|thesis|essay|coursework|cw|assignment|presentation|poster|reflection|reflective|case study|literature review|project|portfolio|proposal|report|audit|analysis)\b/;
/** The same without the words a real record has too. */
const STUDY_ONLY = /\b(dissertation|diss|thesis|essay|coursework|cw|assignment|presentation|poster|reflection|reflective|case study|literature review)\b/;
const TEACHING = /\b(lectures?|lec|slides|handouts?|tutorial|worksheet|seminar|workshop|week \d+|brief|rubric|handbook|past papers?|exam)\b/;
const MODULE_CODE = /\b([a-z]{2,5} ?\d{3,5}[a-z]{0,2})\b/;
const NUM = "(?: \\d+)*";

const PERSONAL_NAME = new RegExp(
  [
    "\\b(?:curriculum vitae|resume|cover letters?|personal statement|passport|driving licen[cs]e|birth certificate|payslips?|p45|p60|bank statements?|boarding pass|(?:train|flight|bus|gig|concert) tickets?|e ?tickets?|academic transcript|transcript of (?:records|results)|brp|fit note|offer letter|(?:extenuating|mitigating) circumstances|timesheets?|reference letter|lease agreement)\\b",
    `\\btenancy (?:agreement|contract|deposit|renewal|form)\\b|^tenancy${NUM}$`,
    `\\bcouncil tax (?:bill|letter|form|exemption)\\b|^council tax${NUM}$`,
    `\\bstudent (?:finance|loan)s? (?:letter|form|application|statement|evidence|entitlement)\\b|^student (?:finance|loan)s?${NUM}$`,
    `\\binsurance (?:certificate|documents?|schedule)\\b|\\binsurance policy${NUM}$`,
    `\\bvisa (?:letter|application|decision)${NUM}$`,
    `\\b(?:repeat prescription|prescription (?:form|request))\\b|^prescriptions?${NUM}$`,
    `^private${NUM}$|\\bprivate (?:notes|letters?|diary|photos?|docs?|documents?|stuff)\\b`,
  ].join("|"),
);
const PERSONAL_UNLESS_STUDY = /\b(contract of employment|employment contract|invoices?|receipts?|signed)\b/;
const PEOPLE_NAME = /\b(interview( \w+)? transcripts?|transcripts? \d+|interview \d+|consent forms?|signed forms?|ethics forms?|participants? (list|details|information|names|contacts)|patients? (lists?|details|records?|notes|names|files?|history|histories|\d+))\b|^patients?$/;
const PEOPLE_DATA = /\b(patients?|participants?|pupils|clients)\b/;
const CONFIDENTIAL_NAME = /\b(confidential|nda|do not (share|distribute|circulate)|not for (distribution|circulation)|internal use only)\b/;
const SECRETS_NAME = /\b(passwords?|passcodes?|logins?|credentials|secrets?|recovery codes?|api keys?)\b/;

const PERSONAL_DIR = /^(applications?|job applications|jobs|cvs?|personal|bank|house|flat|holidays?|family|recipes)$/;
/** Private, unless something says study: these are subjects as well. */
const SUBJECT_DIR = /^(finances?|housing|travel|medical|music|games)$/;
const STUDY_DIR = /^((year|y|yr|sem|semester|term|stage|level) ?\d.*|(first|second|third|fourth|final|1st|2nd|3rd|4th) (year|semester|sem|term|trimester)|(autumn|spring|summer|winter|michaelmas|hilary|trinity|lent)( term| semester)?|uni|university|uni work|uni stuff|college|coursework|assignments?|essays|modules?|msc|bsc|ba|ma|masters|undergrad|degree)$/;

/** Folders named like a subject that hold study, worked out once from the names alone. */
export function studyFolders(names: { path: string; name: string }[]): Set<string> {
  const out = new Set<string>();
  for (const { path, name } of names) {
    const segs = path.split("/").slice(0, -1);
    segs.forEach((seg, i) => {
      if (!SUBJECT_DIR.test(plain(seg))) return;
      const under = segs.slice(0, i).map(plain).some((s) => STUDY_DIR.test(s) || MODULE_CODE.test(s));
      if (under || STUDY.test(name) || TEACHING.test(name) || MODULE_CODE.test(name)) out.add(segs.slice(0, i + 1).join("/"));
    });
  }
  return out;
}

/** Why a file is never opened, or "" for one that may be. */
export function asideByName({ path, name, kind }: { path: string; name: string; kind: FileKind }, study: ReadonlySet<string>): "personal" | "people" | "confidential" | "" {
  const program = kind === "code" || kind === "notebook"; // about payslips, perhaps, but never one
  const segs = path.split("/").slice(0, -1);
  if (PEOPLE_NAME.test(name) || (kind === "data" && PEOPLE_DATA.test(name)) || (/\bcase notes\b/.test(name) && !STUDY_ONLY.test(name))) return "people";
  if (CONFIDENTIAL_NAME.test(name)) return "confidential";
  if (SECRETS_NAME.test(name) && (program ? /^(my )?(passwords?|passcodes?|logins?|credentials|secrets?|api keys?)( \d+)*$/.test(name) : !STUDY.test(name))) return "personal";
  if (!program && (PERSONAL_NAME.test(name) || (PERSONAL_UNLESS_STUDY.test(name) && !STUDY.test(name)) || ((kind === "doc" || kind === "pdf") && /\bcv\b/.test(name)))) return "personal";
  if (segs.some((s) => PERSONAL_DIR.test(plain(s)))) return "personal";
  if (segs.some((s, i) => SUBJECT_DIR.test(plain(s)) && !study.has(segs.slice(0, i + 1).join("/")))) return "personal";
  return "";
}
