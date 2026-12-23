import { normaliseNumber } from "../exhbt/verify";
import HOUSE_WORDS from "./house-words.json";

/**
 * The checks on a short line the AI wrote about a person (decision 0042): the lines "Suggest an intro" offers and
 * the words on a job link. A line that fails is left out, never mended by cutting a sentence short. Pure, so the
 * server and the tests share them.
 */

/* ---------- the line itself ---------- */

const count = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** One line, without a list mark, quotes round the whole of it or a long dash, and with a full stop if it had no ending. */
export function tidyLine(raw: string): string {
  const line = raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:[-–—*•]|\d{1,2}[.)])\s+/, "")
    .replace(/\s*—\s*|\s+–\s+/g, ", ")
    .replace(/^["“]([^"“”]*)["”]$/, "$1")
    .trim()
    .replace(/[,;:]+$/, "");
  return !line || /[.!?…]["”’')\]]*$/.test(line) ? line : `${line}.`;
}

/** A full stop that ends no sentence: "e.g.", "U.K.", "Dr.", "St." */
const ABBREVIATION = /(?:^|[\s("“])(?:vs|Dr|Mr|Mrs|Ms|Prof|St|(?:[A-Za-z]\.)+[A-Za-z])\.$/;
/** One that ends no sentence when a figure follows: "approx. 13%", "No. 1". */
const BEFORE_FIGURE = /(?:^|[\s("“])(?:approx|no|nos|ca?)\.$/i;

/**
 * A text's sentences. A question in quotes that the sentence carries on after ("I asked “Why?” of forty people") doesn't
 * end one, nor does a full stop with a small letter after it ("Acme Ltd. in Leeds").
 */
export function sentencesOf(text: string): string[] {
  const out: string[] = [];
  let from = 0;
  for (const m of text.matchAll(/[.!?…]+(?:["”’')\]]+(?=\s+[^a-z\s]|\s*$)|(?=\s|$))/g)) {
    const end = (m.index ?? 0) + m[0].length;
    const sentence = text.slice(from, end).trim();
    const next = text.slice(end).trimStart();
    if (ABBREVIATION.test(sentence) || /^\p{Ll}/u.test(next) || (BEFORE_FIGURE.test(sentence) && /^[£$€~]?\d/.test(next))) continue;
    out.push(sentence);
    from = end;
  }
  const rest = text.slice(from).trim();
  return rest ? [...out, rest] : out;
}

/** As many of the text's sentences, from the first, as fit in `max` words. "" when the first alone doesn't. */
export function wholeSentences(raw: string, max: number): string {
  let out = "";
  for (const s of sentencesOf(tidyLine(raw))) {
    const next = out ? `${out} ${s}` : s;
    if (count(next) > max) break;
    out = next;
  }
  return out;
}

/* ---------- figures ---------- */

/** "14,200", "7.9%", "18 per cent", "£2m", "3 thousand". */
const DIGITS = /(?<![\p{L}\p{N}_.])(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s?(%|per\s?cent\b)|\s(thousand|million|billion)\b|(k|m|bn)\b)?/giu;
const SCALES: Record<string, number> = { thousand: 1e3, k: 1e3, million: 1e6, m: 1e6, billion: 1e9, bn: 1e9 };

const UNITS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** Written-out numbers. "One" counts only before a length of time: elsewhere it is more often a word than a count. */
const NUMBER_WORDS = new RegExp(
  `\\b(${TENS.join("|")})(?:[\\s-](${UNITS.slice(0, 9).join("|")}))?\\b|\\b(${UNITS.slice(1).join("|")}|one(?=[\\s-](?:second|minute|hour|day|week|fortnight|month|term|semester|year|decade)s?\\b))\\b`,
  "gi",
);
/** "Hundreds of letters" is a figure too, if a loose one. */
const LOOSE = /\b(dozen|hundred|thousand|million|billion)s?\b/gi;

/** "Halved", "twice", "tripled": how many times as much. Not "double-blind" or "half-term". */
const TIMES: [RegExp, number][] = [
  [/\b(?:half(?![\s-](?:term|marathon))|halv(?:e|es|ed|ing))\b/gi, 1 / 2],
  [/\b(?:doubl(?:e|es|ed|ing)(?![\s-](?:blind|major|award|entry|check\w*|decker|glaz\w*|bass|page|spread)\b)|twice|two-?fold)\b/gi, 2],
  [/\b(?:trip(?:le|les|led|ling)|treb(?:le|les|led|ling)|three-?fold)\b/gi, 3],
  [/\b(?:quadrupl(?:e|es|ed|ing)|four-?fold)\b/gi, 4],
];
const PARTS = ["third", "quarter", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
/** "A third", "two-thirds", "three quarters". Not a place in an order: "a third year", "a third survey". */
const FRACTION = new RegExp(
  `\\b(a|${UNITS.slice(0, 9).join("|")})[\\s-]+(${PARTS.join("|")})s?\\b(?![\\s-](?:years?|place|party|person|sector|round|time|term|module|project|survey|study|draft|version|attempt|language|class)\\b)`,
  "gi",
);

type Figure = { raw: string; value: string; percent: boolean; ratio?: number };

function figuresIn(raw: string): Figure[] {
  const out: Figure[] = [];
  let text = raw.replace(FRACTION, (said: string, top: string, part: string) => {
    const ratio = Math.max(1, UNITS.indexOf(top.toLowerCase()) + 1) / (PARTS.indexOf(part.toLowerCase()) + 3);
    out.push({ raw: said, value: "", percent: false, ratio });
    return " ";
  });
  for (const [re, ratio] of TIMES) {
    text = text.replace(re, (said) => {
      out.push({ raw: said, value: "", percent: false, ratio });
      return " ";
    });
  }
  // ".82" is 0.82.
  text = text.replace(/(?<![\p{L}\p{N}_.])\.(?=\d)/gu, "0.");
  const rest = text.replace(DIGITS, (raw: string, whole: string, part = "", percent?: string, word?: string, mark?: string) => {
    const scale = SCALES[(word ?? mark ?? "").toLowerCase()] ?? 1;
    const n = Number(normaliseNumber(`${whole}${part}`)) * scale;
    out.push({ raw: raw.trim(), value: String(Number(n.toPrecision(12))), percent: Boolean(percent) });
    return " ";
  });
  for (const m of rest.matchAll(NUMBER_WORDS)) {
    const [raw, ten, unit, small] = m;
    const n = ten ? (TENS.indexOf(ten.toLowerCase()) + 2) * 10 + (unit ? UNITS.indexOf(unit.toLowerCase()) + 1 : 0) : UNITS.indexOf(small!.toLowerCase()) + 1;
    out.push({ raw, value: String(n), percent: false });
  }
  for (const m of rest.matchAll(LOOSE)) out.push({ raw: m[0], value: m[1]!.toLowerCase(), percent: false });
  return out;
}

/** The ways a ratio is written as a percentage: a third is 33%, 33.3% or 33.33%, and two thirds 66% or 67%. */
const asPercents = (ratio: number): string[] => [Math.floor(ratio * 100), ...[1, 10, 100].map((n) => Math.round(ratio * 100 * n) / n)].map(String);

/**
 * The figures in `text` that `facts` doesn't have, as written. By value, so "14,200" is "14200" and "six" is "6"; a
 * percentage must be a percentage there too, so "18%" isn't found in "18 people". "Halved", "a third" and "twice" must
 * be there as the same ratio, in words or as a percentage: 40 falling to 20 is not enough, since that is worked out.
 */
export function inventedFigures(text: string, facts: string): string[] {
  const there = figuresIn(facts);
  const values = new Set(there.map((f) => f.value));
  const percents = new Set(there.filter((f) => f.percent).map((f) => f.value));
  const known = (f: Figure): boolean => {
    if (f.ratio === undefined) return (f.percent ? percents : values).has(f.value);
    return there.some((t) => t.ratio === f.ratio) || (f.ratio < 1 && asPercents(f.ratio).some((p) => percents.has(p)));
  };
  return figuresIn(text)
    .filter((f) => !known(f))
    .map((f) => f.raw);
}

/* ---------- our words ---------- */

const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[ -]/g, "[ -]");
const HOUSE = [...HOUSE_WORDS.banned, ...HOUSE_WORDS.phrases].map((word) => ({
  word,
  re: word.endsWith("e") ? new RegExp(`(?<!\\w)${escaped(word.slice(0, -1))}(?:e|es|ed|ing)(?!\\w)`, "i") : new RegExp(`(?<!\\w)${escaped(word)}(?:s|es|ed|ing|ly)?(?!\\w)`, "i"),
}));

/** The words our writing guide bans (house-words.json) that the text uses, in any ending. */
export function houseWordsIn(text: string): string[] {
  const straight = text.replace(/’/g, "'");
  return HOUSE.filter((h) => h.re.test(straight)).map((h) => h.word);
}

/* ---------- claims ---------- */

const WORK = "(?:role|job|team|post|position|company|business|employer|vacancy)";
/** Saying they fit the job, want it or are interested in it. What they did for others who wanted a job is not one. */
const CLAIMS = [
  // "I'm the ideal candidate", "I'd be a great fit", "which makes me well suited".
  /\b(?:i'm|i am|i'd be|i would be|i'll be|i will be|mak(?:e|es|ing) me)\b[^.!?]{0,40}\b(?:(?:good|great|strong|perfect|ideal|natural|right|best|excellent) (?:fit|match|choice|person|candidate)|suited|(?:fit|ideal|perfect) (?:for|with)(?! purpose))\b/,
  /^(?:an?|the|your) (?:good|great|strong|perfect|ideal|right|best|excellent) candidate\b/,
  new RegExp(`\\b(?:fit|match|suited|ideal|perfect) (?:for|to|with) (?:[\\w'-]+ ){0,4}${WORK}\\b`),
  new RegExp(`\\bfits? (?:this|your|the) (?:[\\w'-]+ ){0,3}${WORK}\\b`),
  // "I want to", "I'd love to", "I'm keen on", "passionate about".
  /\bi (?:\w+ly |would |also |now |do )*(?:want|seek|love|aspire|(?:hope|aim) (?:to|for)|(?:plan|wish|intend|like) to)\b/,
  /\bi'd (?:\w+ly )?(?:love|like|relish|welcome)\b/,
  /\band want (?:to|an?)\b/,
  /\b(?:i'm|i am|i've (?:always )?been) (?:\w+ ){0,2}(?:enthusiastic|excited|fascinated|interested|eager|keen (?:to|on|for)|looking (?:for|to)|ready (?:for|to)|hoping|aiming|seeking|driven (?:by|to))\b/,
  /^(?:\w+ly )?(?:interested in|excited|eager|keen (?:to|on)|looking (?:for|to)|ready (?:for|to)|hoping to|aiming to|seeking)\b/,
  /\bpassion(?:ate)? (?:about|for)\b/,
  /\b(?:my|pursu(?:e|ing)|start(?:ing)?|build(?:ing)?|begin(?:ning)?|launch(?:ing)?) (?:an? |my )?careers? (?:in|as)\b/,
];

/** Whether the text says the person fits the job, wants it or is interested in it. */
export function claimsFit(text: string): boolean {
  return sentencesOf(text.replace(/’/g, "'").replace(/\s+/g, " ")).some((s) => CLAIMS.some((re) => re.test(s.toLowerCase())));
}

/** The banned words as a list for a prompt. */
export const HOUSE_WORD_LIST = HOUSE_WORDS.banned.join(", ");

/* ---------- calling someone by the job they want ---------- */

export const wordsOf = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/’/g, "'")
    .split(/[^\p{L}\p{N}+#']+/u)
    .filter(Boolean);

const singular = (w: string) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);

/** Words that join one part of a job to another: "analyst in the NHS", "designer or researcher". */
const JOINS = new Set(["or", "and", "in", "at", "for", "with", "within", "on", "to", "into", "from", "by", "using", "of", "that", "who", "as", "working", "based"]);
/** Words in front of a title that aren't the title. */
const BEFORE = new Set(["a", "an", "the", "any", "my", "your", "first", "graduate", "junior", "senior", "trainee", "apprentice", "intern", "student", "entry", "level", "aspiring", "future", "new"]);
/** Words after a title that aren't the title. */
const AFTER = new Set(["role", "roles", "job", "jobs", "position", "positions", "post", "posts", "work", "career", "careers", "scheme", "schemes", "internship", "internships", "placement", "placements", "programme", "programmes", "graduate", "apprenticeship", "apprenticeships"]);
/** Words that say how early in the job: "software engineer intern" is also "software engineer". */
const EARLY = new Set(["intern", "trainee", "apprentice"]);

const PEOPLE = new Set(["nurse", "clerk", "chef", "architect", "executive", "representative", "rep", "pilot", "vet", "associate", "intern", "trainee", "apprentice", "coach", "midwife", "judge", "agent", "guard", "paramedic", "medic", "mechanic", "surgeon", "actuary", "secretary", "barista", "paralegal", "lead", "cook", "aide", "steward"]);
/** The people of a field whose name shares no start with theirs. */
const PEOPLE_OF: Record<string, readonly string[]> = {
  law: ["solicitor", "barrister", "paralegal"],
  legal: ["lawyer", "solicitor", "barrister", "paralegal"],
  medicine: ["doctor", "surgeon"],
  medical: ["doctor", "surgeon"],
  education: ["teacher", "lecturer"],
  veterinary: ["vet"],
};
const NOT_PEOPLE = new Set(["sector", "career", "water", "power", "paper", "computer", "consumer", "customer", "weather", "restaurant", "motor", "number", "interior", "exterior", "outdoor", "indoor", "gender", "cancer", "letter", "order", "border", "leather", "summer", "winter", "cyber", "poster", "other", "another", "plant"]);

/** Whether a word names a person by what they do: "analyst", "manager", "nurse". */
function isPerson(word: string): boolean {
  const w = singular(word);
  return PEOPLE.has(w) || (w.length >= 5 && !NOT_PEOPLE.has(w) && /(?:er|or|ist|yst|ant|ian)$/.test(w));
}

/** The words between joins, each run on its own. */
function runsOf(words: readonly string[]): string[][] {
  const runs: string[][] = [[]];
  for (const w of words) {
    if (JOINS.has(w)) runs.push([]);
    else runs.at(-1)!.push(w);
  }
  return runs.filter((r) => r.length > 0);
}

const withoutBefore = (words: readonly string[]) => words.slice(words.findIndex((w, i) => !BEFORE.has(w) || i === words.length - 1));

/** The job titles an aim names, in the singular: "Graduate data analysts or UX designer roles" gives "data analyst" and "ux designer". "Archives" gives none. */
export function jobTitlesIn(aim: string): string[] {
  const out = new Set<string>();
  for (const part of aim.split(/[^\p{L}\p{N}+#'’\s-]+|\s-+\s/u)) {
    for (const run of runsOf(wordsOf(part))) {
      let title = withoutBefore(run);
      while (title.length > 1 && AFTER.has(title.at(-1)!)) title = title.slice(0, -1);
      for (const t of EARLY.has(title.at(-1)!) && title.length > 1 ? [title, title.slice(0, -1)] : [title]) {
        const last = t.at(-1)!;
        if (isPerson(last)) out.add([...t.slice(0, -1), singular(last)].join(" "));
      }
    }
  }
  return [...out];
}

/** The words after each "I'm" or "as", to the end of its part of the line. */
function saidOfThem(piece: readonly string[]): string[][] {
  const IS = new Set(["i'm", "am", "as", "being", "be", "become", "becoming", "became"]);
  const FILL = new Set(["currently", "now", "also", "already"]);
  return piece.flatMap((w, i) => {
    if (!IS.has(w)) return [];
    let from = i + 1;
    while (from < piece.length && FILL.has(piece[from]!)) from++;
    return [piece.slice(from)];
  });
}
const piecesOf = (line: string): string[][] => line.split(/[,.;:!?()“”"]+/).map(wordsOf);

/** What a line says the person is: the words after "I'm a" or "as a", and the words it opens with if it opens on a noun ("Data analyst with…"). */
function claimsIn(line: string): string[][] {
  const SPEAKER = new Set(["i", "i've", "i'd", "i'm", "we", "my", "our"]);
  const out: string[][] = [];
  const add = (words: readonly string[]) => {
    const end = words.findIndex((w) => JOINS.has(w));
    const said = withoutBefore(end === -1 ? words : words.slice(0, end));
    if (said.length) out.push([...said.slice(0, -1), singular(said.at(-1)!)]);
  };
  piecesOf(line).forEach((words, at) => {
    if (at === 0 && words.length && !SPEAKER.has(words[0]!)) add(words);
    saidOfThem(words).forEach(add);
  });
  return out;
}

const sharedStart = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i;
};
/** "Nurse" and "nursing" without their endings: "nurs". Three letters are always left. */
const stem = (w: string) => singular(w).replace(/(?<=.{3})(?:ing|er|or|e)$/, "");
/** The same word in another form: "analysis" and "analyst", "law" and "lawyer", "nursing" and "nurse". */
export const sameStem = (a: string, b: string): boolean => a === b || (b.length >= 3 && a.startsWith(b)) || sharedStart(a, b) >= 5 || (a.length > 3 && b.length > 3 && stem(a) === stem(b));

/** The words of an aim that say what it is, without the joins and "graduate", "role" and the like. */
export const aimWords = (aim: string): string[] => [...new Set(wordsOf(aim).filter((w) => w.length >= 3 && !JOINS.has(w) && !BEFORE.has(w) && !AFTER.has(w)))];

/** Whether the line says the person is the whole of what they want, whatever kind of word it ends in: "I'm head of data", "I'm a social worker" for "social work". */
function claimsTheWholeAim(line: string, aim: string): boolean {
  const said = piecesOf(line).flatMap(saidOfThem).map(withoutBefore);
  return aim.split(/[^\p{L}\p{N}+#'’\s-]+|\s-+\s|\s(?:or|and)\s/iu).some((part) => {
    const want = withoutBefore(wordsOf(part));
    return want.length > 0 && said.some((s) => want.every((w, i) => s[i] !== undefined && sameStem(s[i]!, w)) && (s.length === want.length || JOINS.has(s[want.length]!)));
  });
}

/**
 * Whether the line calls the person by the job they want. A title of two words or more anywhere in the line counts,
 * unless the line is talking of the job itself ("your data analyst role"); a shorter one only where the line says what the person is. For an industry it is the matching person that counts:
 * "I'm a marketer" for "marketing", never "I'm a marketing student".
 */
export function callsThemTheJob(line: string, aim: string): boolean {
  const words = wordsOf(line).map(singular);
  const titles = jobTitlesIn(aim);
  const named = (title: string[]) => words.some((_, i) => title.every((w, k) => words[i + k] === singular(w)) && !AFTER.has(words[i + title.length] ?? ""));
  if (titles.some((t) => t.includes(" ") && named(t.split(" ")))) return true;
  if (claimsTheWholeAim(line, aim)) return true;
  const fields = aimWords(aim).filter((w) => !isPerson(w));
  return claimsIn(line).some((claim) => {
    const said = claim.join(" ");
    const head = claim.at(-1)!;
    if (titles.some((t) => ` ${said}`.endsWith(` ${t}`) || ` ${t}`.endsWith(` ${said}`))) return true;
    return isPerson(head) && fields.some((f) => sameStem(head, f) || PEOPLE_OF[f]?.includes(head));
  });
}

/* ---------- the intro's lines ---------- */

export type LineProblem = "empty" | "words" | "sentences" | "exclamation" | "figure" | "house word" | "claim" | "job title";
export type LineRules = { facts: string; aim: string; words: number };

/** What is wrong with a tidied line, or null. */
export function lineProblem(line: string, rules: LineRules): LineProblem | null {
  if (!line) return "empty";
  if (line.includes("!")) return "exclamation";
  if (count(line) > rules.words) return "words";
  if (sentencesOf(line).length > 1) return "sentences";
  if (inventedFigures(line, rules.facts).length) return "figure";
  // One of the person's own words is not ours to ban: "foster care", "a wire harness".
  const theirs = houseWordsIn(rules.facts);
  if (houseWordsIn(line).some((w) => !theirs.includes(w))) return "house word";
  if (claimsFit(line)) return "claim";
  if (callsThemTheJob(line, rules.aim)) return "job title";
  return null;
}

/** The lines that pass, tidied, in the order given, each once and at most three. */
export function goodLines(raw: readonly string[], rules: LineRules): string[] {
  const seen = new Set<string>();
  return raw
    .map(tidyLine)
    .filter((line) => {
      const key = wordsOf(line).join(" ");
      if (seen.has(key) || lineProblem(line, rules)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3);
}
