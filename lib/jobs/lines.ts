import { claimsFit, houseWordsIn, inventedFigures, sentencesOf, tidyLine, wordsOf } from "../ai/line-checks";
import { advertPhrase, evenly, gapOf, strongWords, type Held, type Job } from "./phrase";
import { ASKED, sharedSkills } from "./rank";

/**
 * Lines for a job (decision 0067): what its advert asks for, answered from the person's own projects in the short style of a CV,
 * to paste into a CV, a form or an email. The AI writes them (lib/ai/job-lines.ts) and this file checks them. A line that fails is
 * left out, never mended. Only the person sees them: no visitor's page has any. Pure, so the server, the editor and the tests
 * share it. Pinned by e2e/job-lines-rules.spec.ts.
 */

/** One line, and what it shows that the advert asks for, in the advert's own words: none for a good line that answers nothing by name. */
export type JobLine = { text: string; ask?: string };
/**
 * One card. From a project: a line that tells the whole piece of work, then lines that stand under it and may lean on it, as the
 * bullets of one entry in a CV do. Without one: something the advert asks for that no project shows, with no line until the person
 * writes their own.
 */
export type JobCard = {
  from?: string;
  ask?: string;
  lines: JobLine[];
  /** The person has written or changed these, so writing the lines again leaves them as they are. */
  mine?: true;
};

/** The longest words of the advert's a line has over it: longer than a tile's match (PHRASE_WORDS), because here a whole line of its list is wanted. */
export const ASK_WORDS = 10;
export const ASK_CHARS = 90;
/** The most projects with a card, lines under a project's first, things a link says no project shows, lines to one ask, and lines in all: a page of them is read by nobody. */
export const CARDS = 5;
export const UNDER = 2;
export const GAPS = 2;
export const LINES_EACH = 2;
export const LINES = 10;
/** What a line is asked to be, and what it is held to. */
export const LINE_WORDS = { whole: 24, room: 28, under: 18, most: 32 } as const;

/** What the lines may draw on of one project. */
export type LineProject = {
  id: string;
  title: string;
  /** Every word its page has (pageWords). */
  page: string;
  /** The text it was drafted from, or "" when there is none or it may not be used (lib/job-lines.ts). */
  source: string;
  /** Is it on this job's own page? A line from one that isn't sends the employer to a page without it. */
  on: boolean;
  /** What a gap is held to, as a tile's match is (gapOf). */
  steps: readonly string[];
  skills: readonly string[];
  finding: string;
};
/**
 * What the AI answers: for each project what it was on and its lines, the whole one first, each with the advert's words it shows;
 * then what no project shows. `was`: the line before its last reading, for one that came out of it worse. `doubt`: what that reading
 * had against it before it put it right. Of 231 such lines under a project's first that judges read, the ones it had called wrong
 * were still wrong or misleading seven times as often as the ones it had left alone, so they are left out.
 */
export type RawLines = {
  work: readonly { from: string; thing: string; lines: readonly { ask: string; line: string; was?: string; doubt?: "wrong" | "unclear" }[] }[];
  missing: readonly string[];
};

/* ---------- one line ---------- */

/** Past tenses that don't end in "ed". A line of a CV starts with what the person did. */
const PAST = new Set(
  "beat began bent blew bought bound bred broke brought built burnt came cast caught chose cut dealt did dove drew drove dug fed fell felt flew fought found froze gave got grew ground held hid hung kept knew laid learnt led left lent let lit lost made meant met paid put ran rang read rebuilt redrew reran rewrote rode rose sang sat saw sent set sewn shone shot showed shrank shut slid sold sought spelt spent split spoke spread spun stood struck stuck swam swept swung taught threw told took understood undertook upheld went won wore wound wove wrote".split(" "),
);
const isPast = (word: string): boolean => {
  const w = word.toLowerCase().replace(/^(?:co|re|pre|hand|self|over|under|out)-/, "");
  return PAST.has(w) || (w.length > 3 && w.endsWith("ed"));
};
/** Does it start with what was done? "Surveyed ten sites", "Independently planned a survey", "Hand-sewed the hem". */
export function startsWithVerb(line: string): boolean {
  const [one = "", two = ""] = line.split(/\s+/).map((w) => w.replace(/[^\p{L}'’-]/gu, ""));
  return isPast(one) || (/ly$/i.test(one) && isPast(two));
}
/** "I", "my", "we": a line of a CV has nobody in it. */
const PERSON = /(?<![\p{L}\p{N}’'.])(?:I|I[’']\p{L}+|[Mm]e|[Mm]y|[Mm]yself|[Mm]ine|[Ww]e|[Uu]s|[Oo]ur|[Oo]urs)(?![\p{L}\p{N}]|\.\p{L})/u;

/** The names, tools and shortenings in a line, from its second word on: a word with a capital in it. "Python", "GIS", "St", "pH". */
const namesIn = (line: string): string[] => [...line.matchAll(/(?<=\S\s[^\p{L}\p{N}]*)\p{L}*\p{Lu}[\p{L}\p{N}+#]*/gu)].map((m) => m[0]);
/** Words that only join others up, so one of them in the advert says nothing of where a line's words are from. */
const LITTLE = new Set(
  "about across after again against along also around because before behind below beside between both but down during her his how its into just near off onto only out over own per since so still such than their them then these they those through till under until up using used use via what when where whether which while who whose why within without".split(" ").flatMap((w) => strongWords(w)),
);

/**
 * What a person did for others or brought about, which nobody may say of them unless their project does: "Led" is a claim about the
 * person, where "Measured" is only what happened.
 */
const BIG = new Set(
  "led managed coordinated organised organized supervised oversaw directed headed chaired trained taught mentored coached advised consulted presented persuaded negotiated liaised delivered launched improved boosted transformed doubled halved won secured".split(" "),
);

/** One word, whatever its ending. */
const same = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 6 && (a.startsWith(b) || b.startsWith(a)));
/** "The gap", "the two batches": nobody can know which, unless the line has said: "a station that reopened, and no rise since the reopening". */
const BACK = /\bthe (?:(change|gap|opening|reopening|fix|results?|estimate|finding|difference)|new|old|other|main|two|both|same)\b(?! of\b)/gi;
const pointsBack = (line: string): boolean =>
  [...line.matchAll(BACK)].some((m) => {
    const [what] = strongWords(m[1] ?? "");
    return !what || !strongWords(line.slice(0, m.index)).some((w) => same(w, what));
  });

export type LineFault = "empty" | "words" | "sentences" | "exclamation" | "person" | "verb" | "figure" | "house word" | "claim" | "name" | "advert's word" | "about what?";

/** "Audited forty charts twice" says how often, where "twice as wide" is a sum of its own. */
const TWICE_OVER = /\b(?:once|twice)\b(?!\s+(?:as|the|its|their|what|that)\b)/gi;
/** The name of a file, a test or a column: "test_upload_photo". */
const CODE = /[\p{L}\p{N}]_[\p{L}\p{N}]/u;
/** What a line is held to: every word of the project it is from, the advert's words it is said to show, what the work was on, and whether it stands under a line that has said so. */
export type LineFacts = { facts: string; ask: string; thing: string; under?: boolean };

const count = (s: string) => s.split(/\s+/).filter(Boolean).length;

/**
 * What is wrong with a tidied line, or null. Code can't tell whether a line is true; it can tell a figure or a name the project
 * doesn't have, and a word it took over from what the advert asks and the project never uses, which is how a line that dresses the
 * work up gives itself away.
 */
export function lineFault(line: string, { facts, ask, thing, under = false }: LineFacts): LineFault | null {
  if (!line) return "empty";
  if (line.includes("!")) return "exclamation";
  if (count(line) > LINE_WORDS.most) return "words";
  if (sentencesOf(line).length > 1) return "sentences";
  if (PERSON.test(line)) return "person";
  if (!startsWithVerb(line)) return "verb";
  if (inventedFigures(line.replace(TWICE_OVER, ""), facts).length) return "figure";
  const theirs = houseWordsIn(facts);
  if (houseWordsIn(line).some((w) => !theirs.includes(w))) return "house word";
  if (claimsFit(line)) return "claim";
  const known = new Set(wordsOf(facts).flatMap((w) => [w, w.replace(/'s$/, "")]));
  if (CODE.test(line) || namesIn(line).some((n) => !wordsOf(n).every((w) => known.has(w)))) return "name";
  // A project's first line has to say what the work was on, and can't point back at what nobody has said yet.
  const on = strongWords(thing);
  if (!under && (pointsBack(line) || (on.length && !strongWords(line).some((w) => on.some((o) => same(o, w)))))) return "about what?";
  const done = [...new Set(strongWords(facts))];
  // The verb a line starts with is the line's own word for the work, whatever the advert calls it: only a big one has to be the project's.
  const words = wordsOf(line);
  const verb = words[words[0]?.endsWith("ly") ? 1 : 0] ?? "";
  if (BIG.has(verb) && !strongWords(verb).some((w) => done.some((d) => same(d, w)))) return "claim";
  const asked = strongWords(ask);
  // That a result could be chance is a finding as well: nobody may add it to a project that says nothing of the kind.
  if (/\bchance\b/i.test(line) && !/\b(?:chance|random|luck|significan)/i.test(facts)) return "claim";
  const own = strongWords(verb);
  if (strongWords(line).some((w) => !own.includes(w) && !LITTLE.has(w) && asked.includes(w) && !done.some((d) => same(d, w)))) return "advert's word";
  return null;
}

/** A doubt a project has about its own result: "could be chance", "not significant", "too few to tell". */
const DOUBT = /\b(?:chance|unclear|inconclusive|uncertain|no clear|(?:not|nor|never)(?: \w+)? (?:significant|clear|certain|proven?)|too (?:few|small|short|close) to|might|may (?:have|be)|could (?:be|have)|can(?:not|['’]t) (?:say|tell|be sure|rule))\b/i;

/** The figures in a line with the words that carry its meaning, to tell a line that says the same again. */
const says = (line: string) => new Set([...strongWords(line), ...(line.match(/\d[\d.,]*/g) ?? []).map((n) => n.replace(/[.,]+$/, ""))]);
/** Does this line say what one of those said already? */
export function saidAlready(line: string, before: readonly string[]): boolean {
  const now = says(line);
  return before.some((b) => {
    const was = says(b);
    const both = [...now].filter((w) => was.has(w)).length;
    return both >= 3 && both / Math.min(now.size, was.size) >= 0.7;
  });
}

/* ---------- the whole answer ---------- */

const ASK: Held = { words: ASK_WORDS, chars: ASK_CHARS, mine: true, loose: true };
/** What no project shows is held as tightly as a tile's match: nobody is told they lack a thing the advert only calls a bonus. */
const GAP: Held = { words: ASK_WORDS, chars: ASK_CHARS, mine: true };
/** The advert's own words for what a card is over, or null: found in the advert as a tile's match is (advertPhrase), but as long as a line of its list, and held to it less tightly. */
export const askIn = (advert: string, said: string, job: Job = {}): string | null => advertPhrase(advert, said, job, ASK);

/** What an advert says of a thing it doesn't ask for: "You don't need to know Kotlin", "Figma would be nice, we can teach it". */
const NO_NEED = /\b(?:(?:do|does|did)(?:n't| not) (?:need|have to|matter|mind)|no need|not (?:needed|necessary|essential|required|a problem)|(?:isn't|aren't) (?:needed|necessary|essential|required)|(?:can|will|'ll) (?:\w+ )?(?:teach|train|show)|would be (?:nice|useful|handy|a bonus|a plus)|a bonus|a plus)\b/i;
/**
 * A gap the student should be told of, or null: not one with a name in it ("Excel", "Kotlin") that their files do use, or that the
 * advert says elsewhere it doesn't ask for.
 */
function notNeeded(advert: string, files: string, gap: string | null): string | null {
  if (!gap) return null;
  const at = evenly(advert).indexOf(evenly(gap));
  const names = gap.split(/[^\p{L}\p{N}+#.]+/u).filter((w, i) => /[\p{L}]/u.test(w) && /\p{Lu}/u.test(w.slice(i ? 0 : 1)) && w.length > 1);
  if (at < 0 || !names.length) return gap;
  const used = new Set(wordsOf(files));
  if (names.some((n) => used.has(n.toLowerCase()))) return null;
  const said = sentencesOf(advert.replace(/’/g, "'")).filter((s) => NO_NEED.test(s)).flatMap(wordsOf);
  return names.some((n) => said.includes(n.toLowerCase())) ? null : gap;
}

/** The same thing asked twice: one is inside the other. */
const alike = (a: string, b: string) => {
  const [x, y] = [evenly(a), evenly(b)];
  return x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `);
};

/** Why a part of an answer was left out, for the measurements (never kept, never shown). */
export type LeftOut = { ask: string; line?: string; why: LineFault | "in doubt" | "answers nothing" | "not in the advert" | "said already" | "no such project" | "one shows it" | "too many" };

/** Where the ask stands in the advert, so the cards run in its order. */
const placeOf = (advert: string, ask: string): number => {
  const at = evenly(advert).indexOf(evenly(ask));
  return at < 0 ? Number.MAX_SAFE_INTEGER : at;
};

/**
 * The AI's answer made safe to keep: a card for each project, with the lines that pass and say something no line before them has;
 * what a line shows only in the advert's own words. Then what no project shows, which is said only of words that none of their
 * projects has. The cards that answer something come first, in the advert's order; those that answer nothing by name come last, and
 * have to be on the job's own page.
 * Where there are more lines than fit, every project's first line goes in before any project's second.
 */
export function tidyLines(raw: RawLines, advert: string, projects: readonly LineProject[], job: Job = {}, leftOut?: (l: LeftOut) => void): JobCard[] {
  const by = new Map(projects.map((p) => [p.id, p]));
  const leave = (why: LeftOut["why"], ask: string, line?: string) => leftOut?.({ ask, ...(line === undefined ? {} : { line }), why });
  const good: { from: string; on: boolean; lines: JobLine[] }[] = [];
  for (const w of raw.work) {
    const p = by.get(w.from);
    const lines: JobLine[] = [];
    const later: JobLine[] = [];
    let whole = false;
    for (const [at, r] of w.lines.entries()) {
      const fault = (t: string) => (!p || good.some((g) => g.from === w.from) ? "no such project" : lineFault(t, { facts: `${p.page}\n${p.source}`, ask: r.ask, thing: w.thing, under: at > 0 }));
      let text = tidyLine(r.line);
      let why: LeftOut["why"] | null = fault(text);
      // An empty one was left out on purpose, but the others lean on the first.
      if (why && r.was && (text || at === 0)) {
        const was = tidyLine(r.was);
        const then = fault(was);
        // A first line that says too little of what the work was on is still better than no card.
        if (!then || (then === "about what?" && why !== then)) [text, why] = [was, then];
      }
      if (at === 0 && why === "about what?") why = null;
      // A doubt about the result that the line had before its last reading doesn't get lost in it.
      if (!why && r.was && r.doubt !== "wrong" && DOUBT.test(r.was) && !DOUBT.test(text)) {
        const was = tidyLine(r.was);
        const then = fault(was);
        if (!then || (at === 0 && then === "about what?")) text = was;
        else if (at > 0) why = "in doubt";
      }
      if (!why && at > 0 && r.doubt === "wrong") why = "in doubt";
      if (why) {
        leave(why, r.ask, text);
        continue;
      }
      const ask = r.ask.trim() ? askIn(advert, r.ask, job) : null;
      if (r.ask.trim() && !ask) leave("not in the advert", r.ask);
      // One that a reader had stumbled over stands behind those that nobody did.
      (at > 0 && r.doubt ? later : lines).push({ text, ...(ask ? { ask } : {}) });
      if (at === 0) whole = true;
    }
    lines.push(...later);
    // The lines under a project's first lean on it, so without it there is no card.
    if (p && lines.length && whole) good.push({ from: w.from, on: p.on, lines });
  }
  // What is on the job's own page comes before what isn't, and what answers something before what doesn't.
  const answers = (lines: readonly JobLine[]) => lines.some((l) => l.ask);
  const wanted = good.filter((g) => g.on || answers(g.lines));
  if (wanted.length) for (const g of good) if (!wanted.includes(g)) for (const l of g.lines) leave("answers nothing", "", l.text);
  const first = (wanted.length ? wanted : good).sort((a, b) => Number(b.on) - Number(a.on) || Number(answers(b.lines)) - Number(answers(a.lines)));
  const cards: JobCard[] = [];
  const said: string[] = [];
  const asks: string[] = [];
  for (let at = 0; at <= UNDER; at++)
    for (const g of first) {
      const line = g.lines[at];
      if (!line) continue;
      const card = cards.find((c) => c.from === g.from);
      if (saidAlready(line.text, said)) leave("said already", line.ask ?? "", line.text);
      else if (said.length === LINES || (!card && cards.length === CARDS)) leave("too many", line.ask ?? "", line.text);
      else {
        said.push(line.text);
        // One wording for the same thing asked twice, and no more lines to it than are read.
        const ask = line.ask && (asks.find((a) => alike(a, line.ask!)) ?? line.ask);
        const kept = ask && asks.filter((a) => a === ask).length < LINES_EACH ? { text: line.text, ask } : { text: line.text };
        if (kept.ask) asks.push(kept.ask);
        if (card) card.lines.push(kept);
        else cards.push({ from: g.from, lines: [kept] });
      }
    }
  const shown = Object.fromEntries(projects.map((p) => [p.id, { steps: p.steps, skills: p.skills, title: p.title, finding: p.finding }]));
  const all = projects.map((p) => `${p.page}\n${p.source}`).join("\n");
  const gaps: string[] = [];
  for (const m of raw.missing) {
    const gap = notNeeded(advert, all, gapOf(advert, m, shown, job, GAP));
    if (!gap) leave(askIn(advert, m, job) ? "one shows it" : "not in the advert", m);
    else if (gaps.length === GAPS || [...asks, ...gaps].some((a) => alike(a, gap))) leave("too many", gap);
    else gaps.push(gap);
  }
  const place = (c: JobCard) => Math.min(...c.lines.map((l) => (l.ask ? placeOf(advert, l.ask) : Number.MAX_SAFE_INTEGER)));
  const answered = cards.filter((c) => answers(c.lines)).sort((a, b) => place(a) - place(b));
  return [...answered, ...gaps.map((ask): JobCard => ({ ask, lines: [] })), ...cards.filter((c) => !answers(c.lines))];
}

/* ---------- the stand-in ---------- */

/**
 * The stand-in's answer, used in development without an API key: each project's first steps as its lines, with the skills it has that
 * the advert names over them, then the first of ASKED that no project shows. It goes through tidyLines as the AI's does.
 */
export function mockLines(advert: string, projects: readonly LineProject[], job: Job = {}): RawLines {
  const shown = Object.fromEntries(projects.map((p) => [p.id, { steps: p.steps, skills: p.skills, title: p.title, finding: p.finding }]));
  return {
    work: projects.map((p) => {
      const skills = sharedSkills(advert, { id: p.id, title: p.title, context: "", skills: [...p.skills], findings: [] });
      return { from: p.id, thing: "", lines: p.steps.slice(0, 1 + UNDER).map((line, i) => ({ ask: skills[i] ?? "", line })) };
    }),
    missing: ASKED.filter((a) => gapOf(advert, a, shown, job)).slice(0, 1),
  };
}
