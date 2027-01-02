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
/**
 * After the words that name one: "Student ID number: 21012345", "Student number (URN): 6543210", "Matric no. (8 digits) 21 012 345",
 * "Student number (21012345)". With a plural only long ones go, so "exam numbers 20000 to 30000" stays. A bare run of digits always stays: it may be a result.
 */
const ID_WORDS = String.raw`(?:number|no\b\.?|id\b(?:\s*(?:number|no\b\.?))?|ref(?:erence)?\b\.?|#)(?:\s*\((?:\d{1,2} )?[a-z][a-z ]{0,20}\))?`;
const SAYS = String.raw`\s*(?:is\s*)?[:#=–(-]?\s*`;
const ONE = [
  new RegExp(String.raw`\b((?:student|registration|matric(?:ulation|\.)?|enrolment|exam|library|nhs|uni(?:versity)?)\s*(?:card\s*)?${ID_WORDS}${SAYS})[a-z]{0,3}\d(?: ?\d){4,9}[a-z]?\b`, "giu"),
  new RegExp(String.raw`\b(candidate\s*${ID_WORDS}${SAYS})[a-z]{0,3}\d(?: ?\d){3,9}[a-z]?\b`, "giu"),
  /\b((?:(?:candidate|urn|sid|banner\s*id)\s*(?:is\s*)?[:#=–-]?|student\s*[:#=])\s*)[a-z]{0,3}\d{5,10}[a-z]?\b/giu,
];
const SEVERAL = /\b((?:student|candidate|registration|matric(?:ulation)?|enrolment|exam)\s*(?:numbers|nos\.?|ids)\s*(?:are\s*)?[:#=–(-]?\s*)[a-z]{0,3}\d{7,10}[a-z]?(?:\s*(?:,|and|&|\/)\s*[a-z]{0,3}\d{7,10}[a-z]?)*\b/giu;
/** The shape many universities use, a letter and seven or eight digits, in a file that names students. */
const LETTERED = /\b[a-z]\d{7,8}\b|\b\d{7,8}[a-z]\b/gi;
const NAMES_STUDENTS = /\b(?:students?|candidates?|matric(?:ulation)?|group|team)\b/i;
export const namesStudents = (text: string): boolean => NAMES_STUDENTS.test(text.slice(0, 3000));

/**
 * UK mobiles by their digits, however they are spaced: 07 or +44 7 or 0044 7, then nine more, with a space, a dot, a dash or a
 * bracket between any two, but never a tab: the cells of a row are numbers of their own. A bare 447 counts only when it is written as one or two runs, and a date ("07-12-2019 100") never.
 */
const MOBILE = new RegExp(
  [String.raw`\(?(?:\+|\b00)44\)?GAP(?:\(0\)GAP)?7(?:GAP\d){9}`, String.raw`(?<!\b(?:19|20)\d\d[-–])\(?\b07(?![\s.–-]\d\d?[\s.–-](?:19|20)\d\d\b)(?:GAP\d){9}`, String.raw`\b447\d{3} ?\d{6}`]
    .map((x) => `${x.replaceAll("GAP", String.raw`(?:[^\S\t]?[.()–-][^\S\t]?|[^\S\t])?`)}(?!\\d)`)
    .join("|"),
  "g",
);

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

/** A name that says what it holds is private. */
const PRIVATE = String.raw`(?:pass(?:word|wd|phrase|code)?|pwd|secret(?:[_-]\w{1,30})?|token|api[_-]?(?:key|token|secret)|access[_-]?key|private[_-]?key|client[_-]?secret|auth(?:orization)?|credentials?|conn(?:ection)?[_-]?str(?:ing)?)["'\]]{0,2}\s*`;
/** Lines of code or notes that hold a password or a key. The line goes, whole. */
const SECRET = [
  new RegExp(String.raw`${PRIVATE}(?:[:=]|=>|<-)\s*(?:["'\x60][^"'\x60]{4,}["'\x60]|["'\x60]?[^\s"'\x60,;)]{4,})`, "i"),
  // Any name that ends in "key", or a "pw", given a value in quotes that looks like one.
  /key["'\]]{0,2}\s*(?:[:=]|=>|<-)\s*["'`](?=[^"'`]*\d)[^\s"'`]{8,}["'`]/i,
  /(?:[A-Z0-9]_KEY|\b[Pp][Ww])["'\]]{0,2}\s*(?:[:=]|=>|<-)\s*["'`][^"'`]{3,}["'`]/,
  // In a web address, and in a call that signs somebody in.
  /[?&][\w-]{0,20}(?:key|app_?id|token|secret|password|pwd)=[\w.~-]{6,}/i,
  /\b(?:connect|log_?in|sign_?in|\w{0,20}auth|authenticate|pass(?:wor)?d)\s*\([^)]{0,200}?["'`][^"'`]+["'`]/i,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b|\bAIza[\w-]{30,}|\bgh[pousr]_\w{30,}|\bgithub_pat_\w{30,}|\bhf_\w{20,}|\b[sr]k_(?:live|test)_\w{8,}|\bsk-[\w-]{20,}|\bxox[abprs]-[\w-]{10,}|\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/,
  /\b[a-z][a-z0-9+.-]{0,30}:\/\/[^\s/:@"']{1,200}:[^\s/@"']{1,200}@/i,
  /["'`](?=[^"'`]*\d)(?=[^"'`]*[a-z])(?=[^"'`]*[A-Z])[A-Za-z0-9+/_=-]{32,}["'`]/,
  // A long run of letters and digits together, or four short ones after a long one: the shape of most free keys.
  /["'`](?=[A-Za-z]*\d[A-Za-z]*\d[A-Za-z]*\d)(?=\d*[A-Za-z])[A-Za-z0-9]{24,}["'`]|["'`][0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}["'`]/i,
];
/** A private name, or a call that signs somebody in, whose value is on the lines after it. */
const SECRET_BELOW = new RegExp(String.raw`(?:${PRIVATE}(?:=|<-)\s*|\b(?:connect|log_?in|sign_?in|\w{0,20}auth|authenticate)\s*)[(\[{\\]?\s*$`, "i");
/** The most lines one value is followed over. */
const BELOW = 12;
const KEY_BLOCK = /-----BEGIN [A-Z ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY(?: BLOCK)?-----|$)/g;

function withoutSecrets(code: string): string {
  const lines = code.replace(KEY_BLOCK, "").split("\n");
  const kept: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (SECRET_BELOW.test(line)) {
      // To the bracket that closes it, or the one line after a line that is carried on.
      const last = /[(\[{]\s*$/.test(line) ? lines.slice(i + 1, i + 1 + BELOW).findIndex((l) => /^\s*[)\]}]/.test(l)) : 0;
      i += last < 0 ? BELOW : last + 1;
    } else if (!SECRET.some((re) => re.test(line))) kept.push(line);
  }
  return kept.join("\n");
}

/** What goes out of this file's words before they are sent. `code`: code, notebooks and plain text, where keys live. */
export function tidyForSending(text: string, code: boolean): string {
  let out = withoutMobiles((code ? withoutSecrets(text) : text).replace(EMAIL, "")).replace(SEVERAL, "$1");
  for (const one of ONE) out = out.replace(one, "$1");
  return namesStudents(text) ? out.replace(LETTERED, "") : out;
}

/** A candidate number is often five or six digits: "40213_dissertation.xlsx". Six that read as a day or a month ("010324", "202403") are left. */
const CANDIDATE = /(?<![\p{L}\d])[a-z]?(?!(?:(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])\d\d|\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])|(?:19|20)\d\d(?:0[1-9]|1[0-2]))(?!\d))\d{5,6}[a-z]?(?![\p{L}\d])/giu;
/** `short`: numbers of five or six digits go too. */
function tidied(name: string, short: boolean): string {
  const dot = name.lastIndexOf(".");
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  const out = withoutMobiles(stem.replace(EMAIL, "")).replace(/[a-z]{0,2}\d{7,}[a-z]?/gi, "").replace(short ? CANDIDATE : /(?!)/, "").replace(/([ _-])[ _-]+/g, "$1").replace(/\(\s*\)/g, "").replace(/^[ _.-]+|[ _.-]+$/g, "");
  return `${out || "file"}${ext}`;
}
/** A file's name as the AI may see it: no email address, no mobile, no run of seven digits or more. */
export const tidyName = (name: string): string => tidied(name, false);
/**
 * The names of the files a graph is made from. The line under a graph can hold one, so a candidate number of five or six digits goes as well, and each is still a
 * name of its own: "40213.csv" and "40214.csv" are "file.csv" and "file 2.csv".
 */
export function tidyNames(names: readonly string[]): string[] {
  const had = new Set<string>();
  return names.map((name) => {
    const tidy = tidied(name, true), dot = tidy.lastIndexOf(".");
    let one = tidy;
    for (let n = 2; had.has(one.toLowerCase()); n++) one = dot > 0 ? `${tidy.slice(0, dot)} ${n}${tidy.slice(dot)}` : `${tidy} ${n}`;
    had.add(one.toLowerCase());
    return one;
  });
}

/* ------------------------------------------------------------------ data: the headings, never a row */

/** A notebook result that shows rows of the data rather than something worked out. */
const SHOWS_ROWS = /\.\s*(?:head|tail|sample|iloc|loc|query|nlargest|nsmallest)\s*[([]|\.\s*(?:to_string|to_markdown|to_dict|iterrows|itertuples)\s*\(|\.values\b|\b(?:glimpse|View|str|slice_head|head|tail)\s*\(/;
export function printsRows(source: string, said: string): boolean {
  const lines = source.split("\n").filter((l) => l.trim() && !/^\s*#/.test(l));
  // The last line is what a cell shows. A loop prints from inside, so a line that walks the rows counts wherever it is.
  if (SHOWS_ROWS.test(lines.at(-1) ?? "") || lines.some((l) => /\.\s*(?:iterrows|itertuples)\s*\(|\bin\s+[\w.]+\.values\b/.test(l))) return true;
  if (/\[\d+ rows x \d+ columns\]/.test(said) || /^# A tibble: /m.test(said)) return true;
  // Column names, then straight away a line that opens with its row number. A summary's lines open with a word ("mean 3.4").
  if (/^[ \t]*[^\d\s[{(]\S*[ \t]+\S[^\n]*\n[ \t]*\d+[ \t]+\S/.test(said) || /^[ \t]*0[ \t]+1\b[^\n]*\n[ \t]*0[ \t]+\S/.test(said)) return true;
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

/** Words a column is named with. */
const COLUMN_WORD =
  /\b(?:names?|id|no|number|date|time|day|week|month|year|hour|minute|period|age|sex|gender|group|condition|type|kind|category|class|status|stage|level|grade|rank|order|score|mark|result|outcome|value|values|count|total|sum|amount|average|mean|median|min|max|sd|rate|ratio|percent|percentage|share|change|difference|error|price|cost|sales|revenue|spend|budget|income|quantity|units?|weight|height|length|width|depth|area|volume|size|distance|speed|mass|radius|temperature|pressure|energy|power|load|demand|frequency|latitude|longitude|lat|lon|lng|location|place|region|country|city|town|area|site|route|address|postcode|species|sample|subject|participant|patient|ward|respondent|student|staff|team|shift|role|job|department|company|customer|client|product|item|brand|model|method|treatment|dose|test|task|question|answer|response|said|comments?|notes?|description|reason|theme|code|topic|title|source|author|url|link|label|key|tags?|language|planet|star|object|event|game|player|film|song|book|school|store|channel|page|step|run|epoch|fold|feature|variable|metric|parameter|trial|start|end|duration|q\d+)\b/i;
const saysColumn = (c: string) => c.length <= 40 && COLUMN_WORD.test(c.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " "));
/** Words that stand for an answer left out. Over a number, they are an answer like it. */
export const NO_ANSWER = /^(?:n\/?a|nan|null|nil|none|missing|unknown|absent|withdrawn|declined|refused|not? .*|prefer not .*|yes|[-–?.x]+)$/i;
const isFigure = (c: string) => /^[<>~]?\s*[-+−£$€]?\s*\d[\d.,: /-]*\s*[%a-z°]{0,3}$/i.test(c) || /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}\b/.test(c);

/**
 * Whether the first row names the columns. It has to look unlike what is under it: a word over figures, or a word columns are
 * named with. A row of answers sent as headings would be somebody's answers, so in doubt it is a row.
 */
function hasHeadings(rows: string[][]): boolean {
  const [head, ...under] = rows as [string[], ...string[][]];
  const at = head.flatMap((c, i) => (c ? [i] : []));
  if (!under.length || !at.every((i) => isHeading(head[i]!) && !/:\s*\S/.test(head[i]!))) return false;
  // Column words further down the sheet: a form ("Name, Sarah Jones", then "Ward, Four"), or a title over the real headings.
  if (under.some((r) => r.some((c) => c.length <= 20 && !/\s\S+\s/.test(c) && !isFigure(c) && COLUMN_WORD.test(c) && c.replace(COLUMN_WORD, "").trim() === ""))) return false;
  const overFigures = at.filter((i) => {
    const cells = under.map((r) => r[i] ?? "").filter(Boolean);
    return !NO_ANSWER.test(head[i]!) && isFigure(under[0]![i] ?? "") && cells.filter(isFigure).length >= cells.length * 0.8;
  });
  // "Name, Sarah Jones" over "Reaction time, 21" is a form too: a word, then a figure, all the way along.
  const form = at.every((i, k) => overFigures.includes(i) === (k % 2 === 1));
  return at.every((i) => saysColumn(head[i]!) || (!form && overFigures.includes(i)));
}

/** What is sent of a data file: its column headings and how many rows it has. Never a row, so without headings only the size is said. */
export function dataLine({ rows, more }: Table): string {
  const first = rows.findIndex((r) => r.filter((c) => c.trim()).length > 1);
  if (first < 0) return "";
  const table = rows.slice(first).map((r) => r.map((c) => c.trim().replace(/\s+/g, " "))).filter((r) => r.some(Boolean));
  const cells = table[0]!.filter(Boolean);
  const heads = hasHeadings(table);
  const n = more + table.length - (heads ? 1 : 0);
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
