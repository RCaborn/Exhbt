import { boxFilled, filledFlow, findingAt, plain, text, type ExhbtDoc, type FlowStep, type RichText } from "./blocks";
import { flowShown } from "./formats";
import { someMarked } from "./marks";

/**
 * A project told as a story (decision 0053): what its line of steps shows, and the one thing that opens at a press, the
 * person's own sentence behind a step. Pure, so the page, the tiles, the job page and the editor share it. Nothing stored
 * is ever cut: a word this doesn't show is behind that press, or already printed by the graph. Pinned by e2e/story.spec.ts.
 */

/** A turn: what changed the work, in a few words, and the student's own sentence about it, which may be none. */
export type ShownTurn = { words: string; said: RichText };
/**
 * One step. `lead` is its own name and always shown, `beside` follows it more quietly ("" for none), and `more` is the
 * person's own sentence, which opens under it, with nothing to press when it is empty. `at` is its place in the stored flow, for the editor. `mine` is a step the person
 * marked as theirs on group work (decision 0048), and is there only where some are marked and some aren't.
 */
export type ShownStep = { at: number; lead: string; beside: string; more: string[]; mine?: true; turn?: ShownTurn };
/** What was found, from the last box: the heading the line runs to, and the quieter words under it. */
export type ShownFinding = { at: number; lead: string; more: string[]; mine?: true };
export type Story = { steps: ShownStep[]; finding: ShownFinding | null; next: RichText };

// A pattern that ends a word or a sentence starts only where its run of marks does (the look behind). Without that, a run of
// n marks takes n times n steps, and one published page of them could hold the server for half a minute.
const bare = (w: string) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|(?<![^\p{L}\p{N}%])[^\p{L}\p{N}%]+$/gu, "");
const wordsOf = (s: string) => s.split(/[\s,]+/).map(bare).filter(Boolean);

/** Does the graph's own axis print every word of this? "January to July" under a graph that runs from January to July. */
function printedBy(axis: readonly string[], detail: string): boolean {
  const said = wordsOf(detail).filter((w) => w !== "from" && w !== "to" && w !== "and");
  const there = new Set(axis.flatMap(wordsOf));
  return said.length > 0 && said.every((w) => there.has(w));
}

/**
 * The half that leads, and the other. A step's name always leads. Until 24 Dec 2026 a detail with a number led when it seemed
 * to stand alone, and real drafts read "16 participants" and "22 Sundays" where the student had timed hands in ice water and
 * checked every hole each Sunday. A stranger learned nothing of what was done.
 */
function halves(s: FlowStep): { lead: string; other: string } {
  const name = s.step.trim();
  const detail = (s.detail ?? "").trim();
  if (!name) return { lead: detail, other: "" };
  // "Refitted the costume over three fittings", and beside it "three fittings": the step has said it.
  return { lead: name, other: holds(name, detail) ? "" : detail };
}

/** What makes the words beside it part of something longer: a letter, a figure, a decimal point or a sign. Asked of two characters, so an endless line costs nothing. */
const JOINED_BEFORE = /(?:[\p{L}\p{N}]|\p{N}[.,]|[^\p{L}\p{N}\s"'‘“([,;:])$/u;
const JOINED_AFTER = /^(?:[\p{L}\p{N}]|[.,]\p{N}|[^\p{L}\p{N}\s"'’”)\].,;:!?])/u;
/** Small letters, single spaces and no stop at the end, counted back from the end: a pattern that looks for the last stop reads a line of stops once for each of them. */
function evened(s: string): string {
  const t = s.toLowerCase().replace(/\s+/g, " ").trim();
  let n = t.length;
  while (n > 0 && ".,;:".includes(t[n - 1]!)) n--;
  return t.slice(0, n).trimEnd();
}
/** Whether a line has these words in it, letter for letter, with nothing joined on at either end: "C" isn't "C++", nor "from 5 to 3" the same as "3 to 5", nor "5 °C" the same as "−5 °C". */
function holds(line: string, words: string): boolean {
  const all = evened(line), want = evened(words);
  if (!want) return true;
  for (let i = all.indexOf(want); i >= 0; i = all.indexOf(want, i + want.length)) {
    const end = i + want.length;
    if (!JOINED_BEFORE.test(all.slice(Math.max(0, i - 2), i)) && !JOINED_AFTER.test(all.slice(end, end + 2))) return true;
  }
  return false;
}

/**
 * What each step shows, in order, without its turn: its name, its detail beside it, and the person's own sentence, which
 * opens. `axis` is what the graph the line runs into prints along its edge, and is given only where that graph is drawn.
 * Until 25 Dec 2026 a detail opened too once the steps passed 36 words, and nobody who judged a page pressed.
 */
export function shownSteps(steps: readonly FlowStep[], axis: readonly string[] = []): Omit<ShownStep, "at" | "mine" | "turn">[] {
  return steps.map((s) => {
    const { lead, other } = halves(s);
    return { lead, beside: other && !printedBy(axis, other) ? other : "", more: [(s.said ?? "").trim()].filter(Boolean) };
  });
}

const COUNTED = /^\d[\d,.]*(%|-\p{L}+)?[,.]?$/u;
const YEAR = /^(1[5-9]|20)\d\d[,.]?$/;
/** No vowel in it: "mm", "kg", "ml", "s". */
const UNIT = /^[b-df-hj-np-tv-xz]{1,3}[,.]?$/i;

/**
 * Which of a step's words is set larger: the first that says how many there were, or -1. A year isn't that, nor is a nought,
 * one end of a range ("Rated pain from 0 to 10") or a size ("Drilled 8 mm holes").
 */
export function countAt(words: readonly string[]): number {
  const number = (i: number) => COUNTED.test(words[i] ?? "");
  const joins = (i: number) => /^(to|and|\u2013)$/i.test(words[i] ?? "");
  // The other end may carry its unit: "between 3 and 5 °C".
  const end = (i: number) => /^[£$€]?\d/.test(words[i] ?? "");
  const range = (i: number) => (joins(i + 1) && end(i + 2)) || (joins(i - 1) && end(i - 2));
  return words.findIndex((w, i) => number(i) && !YEAR.test(w) && !/^0[,.]?$/.test(w) && !range(i) && !UNIT.test(words[i + 1] ?? ""));
}

/** A sentence that only says the turn again adds nothing under it: "On the second night it rained" and "On the second night it rained." */
const again = (turn: string, said: string) => bare(turn.trim()) === bare(said.trim());
const turnOf = (s: FlowStep | undefined): ShownTurn | null => (s?.turn?.trim() ? { words: s.turn.trim(), said: text((s.turnSaid ?? "").trim()) } : null);

/**
 * The whole story, from the stored boxes and the reflection. The last filled box is what was found. A turn stored on it
 * is drawn just before it, after the last step. A turn with no sentence of its own takes the reflection's, and what is
 * left of the reflection is what comes next.
 */
export function storyOf(flow: readonly FlowStep[], { axis = [], reflection = [] }: { axis?: readonly string[]; reflection?: RichText } = {}): Story {
  const last = findingAt([...flow]);
  const at = flow.map((_, i) => i).filter((i) => i < last && boxFilled(flow[i]!));
  const some = someMarked(flow.filter(boxFilled));
  const mine = (s: FlowStep) => (some && s.mine ? { mine: true as const } : {});
  const shown = shownSteps(at.map((i) => flow[i]!), axis);
  const steps: ShownStep[] = shown.map((s, k) => {
    const turn = turnOf(flow[at[k]!]);
    return { at: at[k]!, ...s, ...mine(flow[at[k]!]!), ...(turn ? { turn } : {}) };
  });
  if (last < 0) return { steps, finding: null, next: reflection };

  const box = flow[last]!;
  const h = halves(box);
  const finding: ShownFinding = { at: last, lead: h.lead, more: [h.other, (box.said ?? "").trim()].filter(Boolean), ...mine(box) };
  const late = turnOf(box);
  const end = steps.at(-1);
  if (late && end && !end.turn) end.turn = late;
  // Nowhere to draw it, which a published project never comes to: its words stand under what was found.
  else if (late) finding.more.push(late.words, ...(late.said.length ? [plain(late.said)] : []));

  const waiting = steps.find((s) => s.turn && s.turn.said.length === 0)?.turn;
  const { why, next } = waiting ? splitReflection(reflection, waiting.words) : { why: [], next: reflection };
  if (waiting) waiting.said = why;
  for (const { turn } of steps) if (turn && again(turn.words, plain(turn.said))) turn.said = [];
  return { steps, finding, next };
}

/**
 * A project's steps as a visitor reads them, one short line each: what a tile prints, and what a match with an advert
 * is checked against (lib/jobs/phrase.ts). None when its flowchart is off the page. The last box, which is what was
 * found, isn't a step.
 */
export const stepLines = (doc: Pick<ExhbtDoc, "flow" | "flowOff" | "sections">): string[] => (flowShown(doc) ? storyOf(filledFlow(doc.flow)).steps.map((s) => s.lead) : []);
/** What a stored match may still quote: the lines, and each step's detail, which led some of them until 24 Dec 2026. */
export const stepWords = (doc: Pick<ExhbtDoc, "flow" | "flowOff" | "sections">): string[] => {
  const lines = stepLines(doc);
  return lines.length ? [...lines, ...doc.flow.flatMap((s) => (s.detail?.trim() ? [s.detail.trim()] : []))] : [];
};

/* ---------- the reflection ---------- */

/** Characters a..b of formatted text, each run keeping its own formatting, with no space left at either end. */
function slice(rt: RichText, a: number, b: number): RichText {
  const out: RichText = [];
  let from = 0;
  for (const run of rt) {
    const t = run.t.slice(Math.max(0, a - from), Math.max(0, b - from));
    if (t) out.push({ ...run, t });
    from += run.t.length;
  }
  if (out.length) out[0] = { ...out[0]!, t: out[0]!.t.trimStart() };
  if (out.length) out[out.length - 1] = { ...out.at(-1)!, t: out.at(-1)!.t.trimEnd() };
  return out.filter((r) => r.t);
}

/** The reflection in two parts: the sentence the turn's words are in, and all the rest in order. No match leaves it whole. */
export function splitReflection(reflection: RichText, turn: string): { why: RichText; next: RichText } {
  const all = plain(reflection);
  const want = turn.trim().toLowerCase().replace(/^(an?|the) /, "");
  if (!want) return { why: [], next: reflection };
  let a = 0;
  for (const m of [...all.matchAll(/(?<![.!?])[.!?]+(?=\s|$)|$/g)]) {
    const b = m.index + m[0].length;
    if (all.slice(a, b).toLowerCase().includes(want)) {
      const before = slice(reflection, 0, a);
      const after = slice(reflection, b, all.length);
      return { why: slice(reflection, a, b), next: before.length && after.length ? [...before, { t: " " }, ...after] : [...before, ...after] };
    }
    a = b;
  }
  return { why: [], next: reflection };
}

/** Where each sentence but the last one ends. An initial ("J. Smith") or a short form ("e.g.") doesn't end one. */
function ends(all: string): number[] {
  return [...all.matchAll(/(?<![.!?])[.!?]+["\u201d\u2019')]*(?=\s+["\u201c\u2018'(]*[\p{Lu}\d])/gu)]
    .filter((m) => m[0][0] !== "." || !/^(\p{L}|vs|etc|approx|no|fig|dr|mr|mrs|ms|prof|st)$/iu.test(all.slice(Math.max(0, m.index - 12), m.index).match(/[\p{L}\d]*$/u)![0]))
    .map((m) => m.index + m[0].length);
}

/** The words without their last sentence, or null where there is only one. */
export function withoutLastSentence(rt: RichText): RichText | null {
  const at = ends(plain(rt)).at(-1);
  return at ? slice(rt, 0, at) : null;
}

/* ---------- the turn's place ---------- */

const TURN_KEYS = ["turn", "turnSaid"] as const;
const without = (s: FlowStep): FlowStep => {
  if (!TURN_KEYS.some((k) => k in s)) return s;
  const next = { ...s };
  for (const k of TURN_KEYS) delete next[k];
  return next;
};
/** Where the turn is, or -1. */
export const turnAt = (flow: readonly FlowStep[]): number => flow.findIndex((s) => Boolean(s.turn?.trim()));

/** The turn and its sentence, taken from one step to another. Whatever turn or sentence is there already takes its place, so no word is lost. */
export function moveTurn(flow: readonly FlowStep[], from: number, to: number): FlowStep[] {
  if (!flow[from]?.turn || from === to || !flow[to]) return [...flow];
  const turned = (s: FlowStep, by: FlowStep): FlowStep => ({ ...without(s), ...(by.turn ? { turn: by.turn } : {}), ...(by.turnSaid ? { turnSaid: by.turnSaid } : {}) });
  return flow.map((s, i) => (i === from ? turned(s, flow[to]!) : i === to ? turned(s, flow[from]!) : s));
}

/**
 * A drafted turn goes after the last step, just before what was found, and nowhere else: the AI is never asked where.
 * A turn the student has already placed stays put.
 */
export function draftTurn(flow: readonly FlowStep[], turn: string, said = ""): FlowStep[] {
  const words = turn.trim();
  if (!words || turnAt(flow) >= 0) return [...flow];
  const last = findingAt([...flow]);
  const before = flow.findLastIndex((s, i) => i < last && boxFilled(s));
  const to = before >= 0 ? before : last;
  return flow.map((s, i) => (i === to ? { ...without(s), turn: words, ...(said.trim() ? { turnSaid: said.trim() } : {}) } : s));
}
