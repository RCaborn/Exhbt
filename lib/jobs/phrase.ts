/**
 * The advert's words and the work that shows them, on a page for a job (decision 0049). Pure, so the server, the
 * editor and the tests share it. The AI picks and this file checks. A phrase is printed only as a slice of the stored
 * advert, and what shows it only as one of the project's own steps, so nothing the AI wrote reaches the page. Code
 * can't tell whether the work really shows the thing, so without the student's yes a match is printed for the first
 * two projects only, and only when its two halves share a word. Pinned by e2e/jobs-phrase.spec.ts.
 */

/** The longest phrase, in words and in characters. */
export const PHRASE_WORDS = 6;
export const PHRASE_CHARS = 60;

/** Marks that say the same thing in an advert and in an answer. */
const EVEN: Readonly<Record<string, string>> = { "\u2018": "'", "\u2019": "'", "\u02bc": "'", "\u201c": '"', "\u201d": '"', "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-", "\u2014": "-", "\u2212": "-" };
/** Characters nobody sees. */
const DROP = /[\u00ad\u200b-\u200d\u2060\ufeff]/;
const WORDY = /[\p{L}\p{N}\p{M}]/u;

/** Lower case, one kind of quote and dash, runs of space as one. `at[i]` is where character i of `text` stands in the original. */
function even(s: string): { text: string; at: number[] } {
  let text = "";
  const at: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (DROP.test(c)) continue;
    if (/\s/.test(c)) {
      if (text && !text.endsWith(" ")) {
        text += " ";
        at.push(i);
      }
      continue;
    }
    for (const q of (EVEN[c] ?? c).toLowerCase()) {
      text += q;
      for (let k = 0; k < q.length; k++) at.push(i);
    }
  }
  return { text, at };
}
/** A text as it is compared: small letters, one kind of quote and dash, single spaces. */
export const evenly = (s: string | null | undefined): string => even(s ?? "").text.trim();
const plainQuotes = (s: string) => s.replace(/[\u2018\u2019\u02bc]/g, "'");

/* ---------- what the advert turns down ---------- */

/**
 * "No SQL, Python or R needed" turns the whole list round, so these count anywhere before the phrase in its sentence. An
 * odd number of them means no; "nothing works without clean data" has two, so it means yes. A "not" of any other kind
 * ("data they have not seen, explain results") counts only up to the next comma, and "not only" never does.
 */
const NO = /\b(?:no|without|never|neither|nor|nothing|nobody|cannot)\b|(?:\bnot|n't)\s+(?:need|require|want|expect|look(?:ing)?\s+for)\b/gi;
const NOT = /(?:\bnot|n't)\b(?!\s+(?:only|just|merely|need|require|want|expect|look))/gi;
const turned = (before: string): boolean => ((before.match(NO) ?? []).length + (before.slice(before.lastIndexOf(",") + 1).match(NOT) ?? []).length) % 2 === 1;
/** After it: "SQL is not used here". Up to the next comma, so "clean data, and not much of it" still counts. */
const NOT_AFTER = /^[^,;:]*?(?:\b(?:not|never|neither|no longer|cannot)\b|n't\b)(?!\s+(?:only|just|merely)\b)/i;
/** Anywhere in the sentence, before or after: the advert is turning something down, calling it optional, saying who else does it, or offering to teach it. */
const TURN =
  /\b(?:rather than|instead of|in place of|away from|avoid(?:s|ed|ing)?|little|less|rarely|seldom|hardly|optional|bonus|a (?:\w+ )?plus|an? (?:\w+ )?advantage|nice[- ]to[- ]haves?|be nice|desirable|unlike|forget|exclud(?:es?|ed|ing)|except|apart from|other than|ignor(?:es?|ed|ing)|lack(?:s|ed|ing)?|used to (?:use|run|do|have|rely)|no longer|stop(?:s|ped|ping)? (?:using|doing|relying)|another team|someone else|elsewhere|tired of|sick of|hates?|dislikes?|waste of|g[ai]ven? (?:\w+ )?up|(?:handled|looked after|taken care of|run) by|competitors?|(?:teach|train) you|training (?:in|on)|(?:you will|you'll) learn)\b/i;
/** Just before it: "replace spreadsheets with SQL" turns down the spreadsheets and asks for SQL, and "based in Leeds" is where the job is. */
const DROPPED = /\b(?:replac(?:e|es|ed|ing)|retir(?:e|es|ed|ing)|drop(?:s|ped|ping)?|phas(?:e|ed|ing) out|mov(?:e|ed|ing) (?:off|on from|from)|based (?:in|at|near)|located (?:in|at|near))\s+(?:(?!(?:with|by|for|to)\b)\S+\s+){0,2}$/i;
/** The person and the terms. No project shows a degree, years in a job, a right to work, a salary or a holiday. */
const TERMS =
  /\b(?:aged|based (?:in|at|near)|closing date|degrees?|ph\.?d|doctorate|masters|master's|msc|meng|bsc|beng|gcses?|a[- ]levels?|diplomas?|qualif\w+|certificat\w+|chartered|years|years'|months|per annum|a year|right to work|visas?|clearance|citizenship|licen[cs]es?|salar(?:y|ies)|living wage|pay|bonus(?:es)?|pension (?:scheme|contributions?)|holidays?|(?:annual|parental|maternity|paternity|sick) leave|benefits|perks|overtime|hours|part-time|full-time|(?:remote|hybrid|flexible|home) ?working|relocat\w+|disabilit\w+|disabled|applicants?|(?:commercial|relevant|previous|prior|work|industry|professional|proven|practical|hands-on|demonstrable|some) experience|experience (?:of|in|with|using|working))\b|[£$€]/i;
const EXPERIENCE = /^(?:(?:some|any|previous|prior|relevant|practical|proven|hands-on) )*experience (?:of|in|with|using|working) /;
/** The heading over a list speaks for every item in it: "Nice to have", "You won't need", "What we offer". */
const HEADING = /:\s*$|^(?:essential|desirable|nice[- ]to[- ]have|bonus|optional|extras?|requirements?|responsibilities|key |skills|benefits|perks|what |about |you |your |the role|who |why |how |we |our |in return|not )/i;
/** What they would teach the person in the job, said before the phrase: "You'll learn to take samples". */
const TAUGHT = /\b(?:you(?:'ll| will) (?:\w+ )?(?:learn|be (?:taught|trained|shown))|we(?:'ll| will| can) (?:\w+ )?(?:teach|train|show)|training (?:in|on)|learn (?:how )?to)\b/i;
const OFFER = /\b(?:benefits|perks|we offer|we'll give|you(?:'ll| will)? get|in return|package|how to apply)\b/i;

const ABBR = /(?:\be\.g|\bi\.e|\betc|\bvs|\bapprox|\bincl)$/i;
const ITEM = /^\s*(?:[•*·▪◦–-]|\d+[.)])\s*/;
/** A new line ends a sentence, unless it only wraps one: the next line carries on in lower case, or this one was long and had no stop. */
function wraps(src: string, i: number): boolean {
  const next = src.slice(i + 1, i + 40);
  const line = src.slice(src.lastIndexOf("\n", i - 1) + 1, i).trimEnd();
  return /^[ \t]*\p{Ll}/u.test(next) || (line.length >= 55 && /^[ \t]*\p{L}/u.test(next) && !/[.:!?;]$/.test(line));
}
const stops = (src: string, i: number): boolean =>
  /[;!?•]/.test(src[i]!) || (src[i] === "." && !/[\p{L}\p{N}]/u.test(src[i + 1] ?? " ") && !ABBR.test(src.slice(Math.max(0, i - 7), i))) || (src[i] === "\n" && !wraps(src, i));
/** Where the sentence round a..b starts and ends, looking 240 characters each way at most. */
function sentenceAt(src: string, a: number, b: number): [from: number, to: number] {
  let from = a;
  let to = b;
  while (from > 0 && a - from < 240 && !stops(src, from - 1)) from--;
  while (to < src.length && to - b < 240 && !stops(src, to)) to++;
  return [from, to];
}
/** The heading over the list this sentence stands in, or "". */
function headingOver(src: string, from: number): string {
  const above = src.slice(0, from).split("\n").slice(0, -1).reverse().slice(0, 14);
  for (const line of above) {
    const l = plainQuotes(line).trim();
    if (!l || ITEM.test(line)) continue;
    if (l.split(/\s+/).length > 10) return "";
    if (HEADING.test(l)) return l;
  }
  return "";
}

const EMPTY = new Set("a an and or the of to for in on at by with from as is are be you your we our us it this that will who have has can must should work working job role team person candidate experience skills".split(" "));

export type Job = { company?: string; roleTitle?: string };
/**
 * How a phrase is held to the advert. A tile's match is printed on a page an employer reads, so in doubt it is left out. A line for
 * the job (./lines.ts) is the person's alone and takes a longer one. `mine`: "Experience of dealing with the public" is as good as
 * "dealing with the public" there. `loose`: something the advert only calls desirable is still worth answering, so it turns down
 * only what the advert says it doesn't want, what it offers and what it would teach.
 */
export type Held = { words: number; chars: number; mine?: true; loose?: true };
const TILE: Held = { words: PHRASE_WORDS, chars: PHRASE_CHARS };

/**
 * Is this phrase really in the advert, word for word, and asked for? Answers with the advert's own spelling of it, or
 * null. When in doubt it answers null, which costs a tile its match and no more.
 */
export function advertPhrase(advert: string | null | undefined, said: string | null | undefined, { company = "", roleTitle = "" }: Job = {}, held: Held = TILE): string | null {
  const want = evenly(
    String(said ?? "")
      .normalize("NFC")
      .replace(/^[\s"'\u2018\u2019\u201c\u201d.,;:•-]+|[\s"'\u2018\u2019\u201c\u201d.,;:•-]+$/g, ""),
  );
  const words = want.split(" ").filter(Boolean);
  if (!words.length || words.length > held.words || want.length > held.chars) return null;
  const about = held.mine ? want.replace(EXPERIENCE, "").replace(/\bapplicants?\b/g, "") : want;
  // "work with you" says nothing, and no project shows a degree.
  if (about.split(" ").every((w) => !w || EMPTY.has(w)) || TERMS.test(about)) return null;
  // Their own name, or the job's.
  if (want === evenly(company) || want === evenly(roleTitle)) return null;
  const src = String(advert ?? "").normalize("NFC").replace(/\r\n?/g, "\n");
  const hay = even(src);
  const short = want.replace(/[^\p{L}\p{N}]/gu, "").length <= 2;
  for (let i = hay.text.indexOf(want); i >= 0; i = hay.text.indexOf(want, i + 1)) {
    const a = hay.at[i]!;
    const b = hay.at[i + want.length - 1]! + 1;
    const end = i + want.length;
    const L = hay.text[i - 1] ?? " ";
    const LL = hay.text[i - 2] ?? " ";
    const R = hay.text[end] ?? " ";
    const RR = hay.text[end + 1] ?? " ";
    // SQL in MySQL, C in C++, R in R&D; then "time" in part-time, "t" in don't, Node in Node.js.
    if (WORDY.test(L) || WORDY.test(R) || /[+#&@]/.test(L) || /[+#&@]/.test(R)) continue;
    if ((/[-'.]/.test(L) && WORDY.test(LL)) || (/[-'.]/.test(R) && WORDY.test(RR))) continue;
    const own = src.slice(a, b).replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, "");
    // Runs over a full stop or into the next bullet.
    if (/[.!?;:](?=\s)|\n\s*(?:[•*·▪◦–-]\s|\d+[.)]\s|\n)/.test(own)) continue;
    // "R" and "Go" need their capitals.
    if (short && own !== String(said).trim()) continue;
    const [from, to] = sentenceAt(src, a, b);
    const before = plainQuotes(src.slice(from, a));
    const after = plainQuotes(src.slice(b, to));
    const over = headingOver(src, from);
    if (held.loose) {
      // Only its own line of the advert speaks for it: a list pasted without its marks runs on as one sentence.
      const line = plainQuotes(src.slice(src.lastIndexOf("\n", a - 1) + 1, a));
      const said = line.slice(Math.max(0, line.length - before.length));
      if ((src[to] === "?" && !after.includes("\n")) || turned(said) || DROPPED.test(said) || TAUGHT.test(said) || OFFER.test(over)) continue;
      return own.replace(/\s+/g, " ").trim();
    }
    // "SQL? We gave that up in 2019.": what the advert asks aloud, the next sentence answers.
    if (src[to] === "?") continue;
    // "No SQL needed", "SQL is optional"; then under "Nice to have" or "What we offer".
    if (turned(before) || NOT_AFTER.test(after) || DROPPED.test(before) || TURN.test(plainQuotes(src.slice(from, to)))) continue;
    if (over && (TURN.test(over) || OFFER.test(over) || turned(`${over} `))) continue;
    return own.replace(/\s+/g, " ").trim();
  }
  return null;
}

/** A project's step, by its own words, matched again each time the page is drawn: an edit takes a stale match away. */
export const stillSays = (steps: readonly string[], words: string | null | undefined): string | null => {
  const want = evenly(words);
  return want ? (steps.find((l) => evenly(l) === want) ?? null) : null;
};

/* ---------- do two lines share a word? ---------- */

/** A word without its ending, so forecasts, Forecasting and forecast are one. Close enough to match on, never printed. */
export function stem(word: string): string {
  const w = word.replace(/'s$/, "").replace(/ies$/, "y").replace(/iz/g, "is");
  if (/^analy[stz]/.test(w)) return "analys";
  if (w.length <= 3) return w;
  const cut = w.length > 5 && w.endsWith("ing") ? w.slice(0, -3) : w.endsWith("ss") ? w : w.replace(/(?:ers?|ed|es|s|e)$/, "");
  const s = cut.length >= 3 ? cut : w.replace(/s$/, "");
  return s.length > 4 && /([bdfglmnprt])\1$/.test(s) ? s.slice(0, -1) : s;
}
/** Too common to link an advert to a piece of work on their own: "large data" is in half of all adverts. */
const COMMON = new Set(
  "data time day daily week month year number amount level large small big high low good strong great new real key main clear best quick fast careful next first second last long short different other many more most every each everything all any set part way thing people person user team customer client project work job use tool system method process problem result information report idea make made build built run find found show hold keep help one two three four five six ten hundred thousand million"
    .split(" ")
    .map(stem),
);
/** The words of a line that say what it is about, without their endings: not "the", "work" or "data", nor a bare number. */
export const strongWords = (line: string): string[] =>
  even(line.normalize("NFC"))
    .text.split(/[^\p{L}\p{N}+#']+/u)
    .filter((w) => w && !EMPTY.has(w) && !/^\d+$/.test(w))
    .map(stem)
    .filter((w) => !COMMON.has(w));
export function shares(line: string, others: readonly string[]): boolean {
  const theirs = others.flatMap(strongWords);
  return strongWords(line).some((x) => theirs.some((y) => x === y || (Math.min(x.length, y.length) >= 6 && (x.startsWith(y) || y.startsWith(x)))));
}

/* ---------- matches ---------- */

/** What a match may draw on: the project's steps as a visitor sees them (shownSteps, lib/exhbt/story.ts), and its skills. */
export type Shown = { steps?: readonly string[]; skills?: readonly string[] };
/**
 * One pick's match: the advert's phrase, and the project's own step that shows it; `by` null is a skill they both name,
 * and `asks` null no match at all. `sure` says the phrase shares a word with the step or the project's skills, which is
 * as far as code can check.
 */
export type Match = { id: string; asks: string | null; by: string | null; sure: boolean };
const none = (id: string): Match => ({ id, asks: null, by: null, sure: false });

/**
 * A new link's matches, from the AI's answer. Without a true phrase and a true step a match gives way to a skill both
 * name, and without that the tile is an ordinary one. What it answers is what the link stores.
 */
export function pairsOf(advert: string | null, picks: readonly { id: string; asks?: string | null; by?: string | null }[], projects: Readonly<Record<string, Shown | undefined>>, job: Job = {}): Match[] {
  return picks.slice(0, 4).map(({ id, asks, by }) => {
    const { steps = [], skills = [] } = projects[id] ?? {};
    const phrase = advertPhrase(advert, asks, job);
    const step = phrase && stillSays(steps, by);
    if (step) return { id, asks: phrase, by: step, sure: shares(phrase, [step, ...skills]) };
    for (const s of skills) {
      const skill = advertPhrase(advert, s, job);
      if (skill) return { id, asks: skill, by: null, sure: true };
    }
    return none(id);
  });
}

/**
 * A stored link's matches as they stand now, on every draw. The phrase was checked against the advert when it was
 * stored, and no save can write one, so only the project can have changed: a step that no longer says it, or a skill
 * taken off, ends the match.
 */
export function pairsNow(picks: readonly { exhbtId: string; asks?: string; by?: string }[], projects: Readonly<Record<string, Shown | undefined>>): Match[] {
  return picks.map(({ exhbtId: id, asks, by }) => {
    if (!asks) return none(id);
    const { steps = [], skills = [] } = projects[id] ?? {};
    if (by) {
      const step = stillSays(steps, by);
      return step ? { id, asks, by: step, sure: shares(asks, [step, ...skills]) } : none(id);
    }
    return skills.some((s) => evenly(s) === evenly(asks)) ? { id, asks, by: null, sure: true } : none(id);
  });
}

/** The matches that are printed. The student's own yes or no wins. Until they answer, the first two projects' are, when code is sure. */
export const printed = (matches: readonly Match[], yes: Readonly<Record<string, boolean | undefined>> = {}): (Match & { asks: string })[] =>
  matches.filter((p, i): p is Match & { asks: string } => p.asks !== null && ((Object.prototype.hasOwnProperty.call(yes, p.id) ? yes[p.id] : undefined) ?? (i < 2 && p.sure)));

/** The most words the sentence at the top has. */
export const OPEN_WORDS = 14;
/** How it starts, whatever the phrase. */
export const OPENING = "From your advert,";
/** The sentence at the top: the first two phrases on the page, each once, in fourteen words at most. */
export function opening<P extends { asks: string | null }>(matches: readonly P[]): { start: string; list: P[] } {
  const seen = new Set<string>();
  const list = matches
    .filter((p) => {
      const k = p.asks?.toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 2);
  const long = list.length > 1 && `${OPENING} ${list[0]!.asks} and ${list[1]!.asks}`.split(/\s+/).length > OPEN_WORDS;
  return { start: OPENING, list: long ? list.slice(0, 1) : list };
}

/** What no project shows: a phrase from the advert that shares no word with any of the student's projects. Only the student is told. */
export function gapOf(advert: string | null, said: string | null | undefined, projects: Readonly<Record<string, (Shown & { title?: string; finding?: string }) | undefined>>, job: Job = {}, held: Held = TILE): string | null {
  const gap = advertPhrase(advert, said, job, held);
  if (!gap) return null;
  const lines = Object.values(projects).flatMap((p) => [...(p?.steps ?? []), ...(p?.skills ?? []), p?.title ?? "", p?.finding ?? ""].filter(Boolean));
  return shares(gap, lines) || ` ${even(lines.join(" . ")).text} `.includes(` ${even(gap).text} `) ? null : gap;
}
