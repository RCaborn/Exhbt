import type { Checked } from "@/components/graphs/draw";
import { asRead } from "../graph-as-read";
import { checkGraph } from "../graph-check";
import { aboutTitle, titleBears, type GraphAsk } from "../graph-recipe";
import { fitEye, fitPaper, fitReason, PICTURE } from "../graph-wire";
import { looseNumbers, quotesFor } from "../graph-words";
import { FOUND_ASK, planOf, type Paper } from "../graphs";
import { AskedSchema } from "../graphs/asked";
import { askedPaper } from "../graphs/asked-paper";
import { askedGraph, candidates, chosen, eyeAsk, printed, type Candidate } from "../graphs/eye";
import { EyeSchema, type EyeAnswer, type EyeQuestion } from "../graphs/eye-ask";
import type { InFile } from "../graphs/read";
import { detailsOf } from "./private";

/**
 * The browser's half of making a graph (decision 0046), as steps that take and give plain data: set out the paper, draw
 * what a plan asks for, and take the picture that Haiku chose. The files stay here. It runs in a worker (./worker.ts), or on the
 * page where no worker will start (./open.ts), and in the tests as it is. A worker can't put a drawing on a canvas, so the
 * pictures themselves are taken by the page (./photo.ts).
 */

type Graph = { recipe: unknown; rows?: unknown };
/** What POST /api/exhbts/[id]/graph is sent, but for the section's id. */
export type ToKeep = Graph & { other?: unknown; otherRows?: unknown; ask: GraphAsk };
/** The finished pictures of a plan, with what is asked about them; or why there are none, for the one second try; or that nothing proves the finding. */
export type Pictures = { shown: { letter: string; g: Checked }[]; question: EyeQuestion } | { cant: string } | { none: true };
export type Choice = { graph: ToKeep } | { cant: string };

/** The one thing to ask the person when there is no graph. */
export { FOUND_ASK };
/** Said to Haiku where our own code broke on its plan: it can't know why, and another plan may do. */
const BROKE = "This plan couldn't be drawn. Ask for a simpler picture of the same finding";
/** Said where every picture of a plan would print somebody's own details (./private.ts). It names none of them. */
const NAMES = "This graph would print people's email addresses, phone numbers or student numbers, so it can't be drawn. Ask for one that names nobody that way: groups, or how many there are";

export function graphSteps() {
  let paper: Paper | null = null;
  let list: Candidate[] = [];
  /** What the engine said to the student about the plan as it was drawn, a line each. */
  let lines: readonly string[] = [];
  let details: ReturnType<typeof detailsOf> | null = null;
  return {
    /** Reads the files. The paper to send, or null when there is no number in it, and then nothing is sent. */
    async paper(files: InFile[]): Promise<string | null> {
      paper = (await planOf(files)).paper;
      details = detailsOf(paper);
      return fitPaper(askedPaper(paper.m));
    },
    /** The plan drawn exactly as it was asked for, and the same numbers in other ways: at most four pictures. */
    async pictures(answer: unknown): Promise<Pictures> {
      list = [];
      lines = [];
      const read = AskedSchema.safeParse(answer);
      if (!paper || !read.success) return { cant: "The answer wasn't a whole plan" };
      const plan = read.data;
      if (plan.kind === "none") return { none: true };
      let cant = "Nothing was drawn";
      try {
        const asked = await askedGraph(paper.m, paper, plan);
        if ("cant" in asked) cant = asked.cant;
        else lines = asked.told ?? [];
        const drawn = candidates(paper.m, paper, plan, asked);
        const open = drawn.filter(({ g }) => !details?.shown(g)), turned: string[] = [];
        if (drawn.length && !open.length) cant = NAMES;
        list = open
          .flatMap((c) => {
            const g = sayable(c.g, paper!), why = turnedAway(g, paper!);
            if (why) turned.push(why);
            return why ? [] : [{ ...c, g }];
          })
          .map((c, i) => ({ ...c, letter: PICTURE.letters[i]! }));
        if (open.length && !list.length) cant = turned[0]!;
        const seen = list.length ? fitEye(questionOf(plan, paper, list)) : null;
        if (seen) return { shown: list.map(({ letter, g }) => ({ letter, g })), question: seen };
      } catch (e) {
        console.error("a plan couldn't be drawn", (e as Error)?.message);
        cant = BROKE;
      }
      list = [];
      return { cant: details?.said(cant) ? BROKE : fitReason(cant) };
    },
    /** The picture Haiku chose, as the page keeps it, with the next one it called right beside it; or the one reason it took none. */
    choose(answer: unknown): Choice {
      const read = EyeSchema.safeParse(answer);
      if (!paper || !read.success || !list.length) return { cant: "The pictures weren't looked at" };
      const took = asLookedAt(list, read.data);
      if ("cant" in took) return { cant: fitReason(took.cant) };
      const clean = (letter: string) => read.data.pictures.some((p) => p.letter.trim().toUpperCase().endsWith(letter) && p.shows === "yes" && !p.untrue.length);
      const other = list.find((c) => c.letter !== took.letter && clean(c.letter));
      // The engine keeps a line about the title with the picture drawn as asked, and every picture stands under that title: whichever is on show says it.
      const toldOn = (c: { g: Checked; told?: string } | undefined): string[] => {
        if (!c) return [];
        const own = toldOf(c.told, lines), title = printed(c.g).title;
        return [...lines.filter((l) => aboutTitle(l) && titleBears(l, title) && !own.includes(l)).map(fitTold).filter(Boolean), ...own].slice(0, TOLD.most);
      };
      const why = turnedAway(took.g, paper);
      if (why) return { cant: fitReason(why) };
      return { graph: keepable(took.g, other?.g, paper, { told: toldOn(took), toldOther: toldOn(other) }) };
    },
  };
}
export type GraphSteps = ReturnType<typeof graphSteps>;

/**
 * The engine's choice (chosen, lib/graphs/eye.ts), with no line on it that Haiku wasn't shown. A line it called untrue is taken
 * off there, and the graph may then say the same thing in other words somewhere else: "One line per reading." came back as "42
 * readings, one line each". So whatever is new round the picture goes as well, and where that can't be done the next picture is taken.
 */
function asLookedAt(list: readonly Candidate[], answer: EyeAnswer): ReturnType<typeof chosen> {
  let left = list, first: ReturnType<typeof chosen> | null = null;
  for (;;) {
    const took = chosen(left, answer);
    if ("cant" in took) return first ?? took;
    const g = withNothingNew(left.find((c) => c.letter === took.letter)!.g, took.g);
    if (g) return { ...took, g };
    first ??= { cant: `The picture says "${took.off[0]}", which the source doesn't bear out, and it can't be drawn without saying so.` };
    left = left.filter((c) => c.letter !== took.letter);
  }
}
const sentences = (l: readonly string[]) => l.flatMap((s) => s.split(/(?<=[.!?])\s+/));
function withNothingNew(looked: Checked, now: Checked): Checked | null {
  const was = printed(looked), round = new Set(sentences([...was.over, ...was.under, ...was.behind])), all = new Set([...round, ...was.on]);
  let g = now;
  for (let i = 0; i < 6; i++) {
    const p = printed(g), fresh = sentences([...p.over, ...p.under, ...p.behind]).filter((s) => !round.has(s));
    if (!fresh.length) return p.title === was.title && p.on.every((s) => all.has(s)) ? g : null;
    g = { ...g, recipe: { ...g.recipe, hushed: [...new Set([...(g.recipe.hushed ?? []), ...fresh])] } };
  }
  return null;
}

/** What is asked about these pictures. The paper is the engine's own choice of it, which is the last part of its message. */
function questionOf(plan: { finding: string; proof: string } & Parameters<typeof eyeAsk>[0], paper: Paper, list: readonly Candidate[]): EyeQuestion {
  const last = eyeAsk(plan, paper, list).parts.at(-1);
  return { finding: plan.finding, proof: plan.proof, pictures: list.map(({ letter, g }) => ({ letter, words: printed(g) })), paper: last && "text" in last ? last.text : "" };
}

/**
 * What the engine says to the student alone about a picture (Candidate.told), as the lines it was made of: the engine joins them into one text, and the
 * page shows each by itself. A line too long to keep ends at its last whole sentence that fits.
 */
export function toldOf(told: string | undefined, lines: readonly string[]): string[] {
  let rest = (told ?? "").trim();
  const out: string[] = [];
  for (const l of lines) {
    if (!l || !rest.startsWith(l)) continue;
    out.push(l);
    rest = rest.slice(l.length).trim();
  }
  if (rest) out.push(rest);
  return out.map(fitTold).filter(Boolean).slice(0, TOLD.most);
}
const TOLD = { most: 4, chars: 400 };
const fitTold = (t: string): string => (t.length <= TOLD.chars ? t : (t.slice(0, TOLD.chars + 1).match(/^[\s\S]*[.!?](?=\s)/)?.[0] ?? ""));

/** The sentences that bear out the numbers typed into a graph's words, and how many rows a file has where the line on how much was measured counts them. */
function proofs(g: Checked, paper: Paper): string[] {
  const quotes = quotesFor(g.recipe, g.data, paper.text), rows = new Set([...paper.m.tables, ...paper.grids].map((t) => t.n));
  const counted = looseNumbers(g.recipe, g.data, quotes).filter((q) => q.field === "tested" && rows.has(q.n));
  return [...quotes, ...new Set(counted.map((q) => `The table has ${q.n} rows.`))];
}
/** The graph without its line on how much was measured, where that has a number nobody can show. The picture doesn't stand on it. */
function sayable(g: Checked, paper: Paper): Checked {
  if (!g.recipe.tested || !looseNumbers(g.recipe, g.data, proofs(g, paper)).some((q) => q.field === "tested")) return g;
  const { tested: _gone, ...recipe } = g.recipe;
  void _gone;
  return { ...g, recipe };
}
/**
 * Why the server would turn this graph away, or nothing. It asks everything again before a graph is kept (lib/graph-store.ts), and a student never hears of
 * one it refuses. So the same questions are asked here, before Haiku looks: another picture may stand, and otherwise the plan has its second try.
 */
function turnedAway(g: Checked, paper: Paper): string | null {
  const quotes = proofs(g, paper).slice(0, 12), r = checkGraph(asRead(g.recipe, g.data), g.data, { quotes, strict: quotes.length > 0 });
  return r.ok ? null : /^Nothing in the write-up/.test(r.why) ? r.why : BROKE;
}

function keepable(shown: Checked, other: Checked | undefined, paper: Paper, said: { told: string[]; toldOther: string[] } = { told: [], toldOther: [] }): ToKeep {
  const quotes = [...new Set([shown, other].flatMap((g) => (g ? proofs(g, paper) : [])))].slice(0, 12);
  const ask: GraphAsk = { questions: [], marked: [], ...(quotes.length ? { quotes } : {}), ...(said.told.length ? { told: said.told } : {}), ...(other && said.toldOther.length ? { toldOther: said.toldOther } : {}) };
  return { recipe: asRead(shown.recipe, shown.data), rows: shown.data, ...(other ? { other: asRead(other.recipe, other.data), otherRows: other.data } : {}), ask };
}
