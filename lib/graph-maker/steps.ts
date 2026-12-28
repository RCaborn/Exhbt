import { z } from "zod";
import type { Checked } from "@/components/graphs/draw";
import { asRead } from "../graph-as-read";
import { checkGraph } from "../graph-check";
import { aboutTitle, titleBears, type GraphAsk } from "../graph-recipe";
import { fitEye, fitPaper, fitReason, fitTitle, PICTURE, type TitleAsk } from "../graph-wire";
import { looseNumbers, quotesFor } from "../graph-words";
import { FOUND_ASK, planOf, type Paper } from "../graphs";
import { AskedSchema, type AskedPlan } from "../graphs/asked";
import { among } from "../graphs/asked-among";
import { askedPaper } from "../graphs/asked-paper";
import { askedGraph, candidates, chosen, eyeAsk, printed, type Candidate } from "../graphs/eye";
import { EyeSchema, type EyeQuestion } from "../graphs/eye-ask";
import { mainOf, MainSchema } from "../graphs/main-ask";
import type { InFile } from "../graphs/read";
import { faulted, letterOf, newTitle, PickSchema, printsNew, TitleSchema, type TitleAnswer } from "../graphs/title-ask";
import { marksKey, retitled } from "../graphs/title-last";
import { detailsOf } from "./private";

/**
 * The browser's half of making a graph (decision 0046), as steps that take and give plain data: set out the paper, draw
 * what a plan asks for, take the picture that Haiku's two answers leave (GraphAnswered, lib/graph-wire.ts), and draw it once more under a title that says better what it shows. The files stay here. It runs in a worker (./worker.ts), or on the
 * page where no worker will start (./open.ts), and in the tests as it is. A worker can't put a drawing on a canvas, so the
 * pictures themselves are taken by the page (./photo.ts).
 */

type Graph = { recipe: unknown; rows?: unknown };
/** What POST /api/exhbts/[id]/graph is sent, but for the section's id. */
export type ToKeep = Graph & { other?: unknown; otherRows?: unknown; ask: GraphAsk };
/** The finished pictures of a plan, with what is asked about them; or why there are none, for the one second try; or that nothing proves the finding. */
export type Pictures = { shown: { letter: string; g: Checked }[]; question: EyeQuestion } | { cant: string } | { none: true };
export type Choice = { graph: ToKeep } | { cant: string; /** It was right, and went back once for the row it picks out (lib/graphs/asked-among.ts). */ stands?: boolean };
/** The picture that was taken, under one title or two, with what is asked about them (lib/graphs/title-ask.ts). */
export type Reading = { shown: { letter: string; g: Checked }[]; question: TitleAsk };

/** The one thing to ask the person when there is no graph. */
export { FOUND_ASK };
/** Said to Haiku where our own code broke on its plan: it can't know why, and another plan may do. */
const BROKE = "This plan couldn't be drawn. Ask for a simpler picture of the same finding";
/** Said where every picture of a plan would print somebody's own details (./private.ts). It names none of them. */
const NAMES = "This graph would print people's email addresses, phone numbers or student numbers, so it can't be drawn. Ask for one that names nobody that way: groups, or how many there are";

/** The two answers about a plan's pictures. */
const SeenSchema = z.object({ look: EyeSchema, main: MainSchema });
/** A plan's pictures that were looked at: the plan, what was drawn, what the engine said to the student about it, a line each, and what was seen. */
type Round = { plan: AskedPlan; list: readonly Candidate[]; lines: readonly string[] } & z.infer<typeof SeenSchema>;
/** A picture as it is kept, with what its student is told of it. */
type Kept = { g: Checked; told: string[] };
/** The picture that is taken and the next one that is right, with the plan they are of. */
type Taken = { plan: AskedPlan; shown: Kept; other?: Kept };

export function graphSteps() {
  let paper: Paper | null = null;
  let plan: AskedPlan | null = null;
  let list: Candidate[] = [];
  let lines: readonly string[] = [];
  const rounds: Round[] = [];
  /** What the first plan's picture didn't hold of the project's result. The next plan's pictures are held against it as well (lib/graphs/main-ask.ts). */
  let lacked: readonly string[] = [];
  let details: ReturnType<typeof detailsOf> | null = null;
  /** The paper of a look, which is the same for every picture. */
  let looked = "";
  let taken: Taken | null = null;
  /** The same under the title somebody would print in place of the first, until it is picked. */
  let mended: { taken: Taken; read: TitleAnswer; letter: "A" | "B" } | null = null;
  const reading = (graphs: readonly Checked[]): Reading | null => {
    const shown = graphs.map((g, i) => ({ letter: PICTURE.letters[i]!, g }));
    const question = fitTitle(graphs.length > 1 ? "pick" : "title", { pictures: shown.map(({ letter, g }) => ({ letter, words: printed(g) })), paper: looked });
    return question && { shown, question };
  };
  /** This picture under another title, with nothing round it that wasn't there when it was looked at; or null where that title can't stand over it. */
  const under = async (title: string, { g: was, told }: Kept, of: AskedPlan): Promise<Kept | null> => {
    const came = await retitled(paper!.m, paper!, of, was, title);
    if ("cant" in came) return null;
    const { hushed } = was.recipe, { recipe, data } = came.shown.g;
    const g = withNothingNew(was, sayable({ recipe: hushed ? { ...recipe, hushed } : recipe, data }, paper!), true);
    return g && !details?.shown(g) && !turnedAway(g, paper!)
      ? // Whoever wrote the new title may have kept a number that code put right in the old one. Nothing was put right this time, and the student still has to hear that their two numbers differ.
        { g, told: [...new Set([...told.filter((l) => aboutTitle(l) && titleBears(l, title)), ...toldOn({ g, told: came.shown.told }, came.lines)])].slice(0, TOLD.most) }
      : null;
  };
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
      plan = null;
      const read = AskedSchema.safeParse(answer);
      if (!paper || !read.success) return { cant: "The answer wasn't a whole plan" };
      plan = read.data;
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
        const seen = list.length ? fitEye({ ...questionOf(plan, paper, list), lacked }) : null;
        if (seen) {
          looked = seen.paper;
          return { shown: list.map(({ letter, g }) => ({ letter, g })), question: seen };
        }
      } catch (e) {
        console.error("a plan couldn't be drawn", (e as Error)?.message);
        cant = BROKE;
      }
      list = [];
      return { cant: details?.said(cant) ? BROKE : fitReason(cant) };
    },
    /** The picture that shows what the project found, as the page keeps it, with the next one that does beside it; or the one reason there is none. */
    choose(answer: unknown): Choice {
      const seen = SeenSchema.safeParse(answer);
      if (!paper || !plan || !seen.success || !list.length) return { cant: "The pictures weren't looked at" };
      const round = { plan, list, lines, ...seen.data };
      rounds.push(round);
      const took = take(round, paper);
      if ("cant" in took) {
        lacked = took.lacks ?? [];
        // A look that named something the picture lacks, or something untrue in it, turned it away. One that is right at the last word and still picks out such a row went back for that alone.
        const right = took.lacks ? null : take(round, paper, true);
        return { cant: took.cant, ...(right && !("cant" in right) && among(right.shown.g) !== null && { stands: true }) };
      }
      taken = took;
      return { graph: keepable(took, paper) };
    },
    /**
     * For when no better plan is to come. The second reader calls some pictures "a piece" and names nothing that they lack, and such a one stands now
     * (chosen, lib/graphs/eye.ts): one of the second plan's, or else of the first's. Both plans may have drawn the same graph, and then two looks were had of it.
     * It stands only where neither turned it away.
     */
    last(): ToKeep | null {
      for (const round of [...rounds].reverse()) {
        const list = round.list.filter((c) => rounds.every((r) => r.list.every((d) => marksKey(d.g) !== marksKey(c.g) || passes(r, d.letter, r === round))));
        const took = list.length ? take({ ...round, list }, paper!, true) : null;
        if (!took || "cant" in took) continue;
        taken = took;
        return keepable(took, paper!);
      }
      return null;
    },
    /** The picture that was taken, to have its title read by somebody who sees it (lib/graphs/title-ask.ts). */
    title: (): Reading | null => taken && reading([taken.shown.g]),
    /**
     * That picture under the title it has and the one its reader would print. Null where the title stays: nobody would change it, or the new one can't stand over the
     * picture. It goes the whole way again that the plan's own title went, and no line comes back that was taken off.
     */
    async retitle(answer: unknown): Promise<Reading | null> {
      mended = null;
      const read = TitleSchema.safeParse(answer);
      if (!taken || !read.success) return null;
      const { plan: of, shown, other } = taken, title = newTitle(read.data, printed(shown.g).title);
      if (!title || details?.said(title)) return null;
      const now = await under(title, shown, of);
      if (!now) return null;
      const letter = letterOf(title), both = reading(letter === "A" ? [now.g, shown.g] : [shown.g, now.g]);
      // Nobody has seen the picture beside it under the new title, and that may be true of the one and beside the matter over the other. So it keeps the title it was looked at under, and goes where something was wrong with that.
      if (both) mended = { taken: { plan: of, shown: now, ...(other && !faulted(read.data) ? { other } : {}) }, read: read.data, letter };
      return both;
    },
    /** The graph under the new title, or null where the second reader left the old one. */
    pick(answer: unknown): ToKeep | null {
      const picked = PickSchema.safeParse(answer);
      return mended && picked.success && printsNew(mended.read, picked.data, mended.letter) ? keepable(mended.taken, paper!) : null;
    },
  };
}
export type GraphSteps = ReturnType<typeof graphSteps>;

/** Whether a look left this picture standing for the last word: it holds the project's result, or a piece of it with nothing named that it lacks, and nothing on it is untrue. `own`: an untrue line of its own can still be taken off (chosen). */
function passes({ look, main }: Round, letter: string, own: boolean): boolean {
  const tells = mainOf(main, letter), saw = look.pictures.find((p) => p.letter.trim().toUpperCase().endsWith(letter));
  return !!tells && !!saw && saw.shows !== "no" && (own || !saw.untrue.length) && (tells.shows === "main" || (tells.shows === "piece" && !tells.lacks.some((s) => s.trim())));
}

function take({ plan, list, lines, look, main }: Round, paper: Paper, last = false): Taken | { cant: string; lacks?: readonly string[] } {
  const took = asLookedAt(list, look, main, last);
  if ("cant" in took) return { cant: fitReason(took.cant), lacks: took.lacks };
  const why = turnedAway(took.g, paper);
  if (why) return { cant: fitReason(why) };
  const right = (letter: string) => mainOf(main, letter)?.shows === "main" && look.pictures.some((p) => p.letter.trim().toUpperCase().endsWith(letter) && p.shows === "yes" && !p.untrue.length);
  const other = list.find((c) => c.letter !== took.letter && right(c.letter));
  return { plan, shown: { g: took.g, told: toldOn(took, lines) }, ...(other ? { other: { g: other.g, told: toldOn(other, lines) } } : {}) };
}
/** What the student is told of a picture. The engine keeps a line about the title with the picture drawn as asked, and every picture stands under that title: whichever is on show says it. */
function toldOn(c: { g: Checked; told?: string }, lines: readonly string[]): string[] {
  const own = toldOf(c.told, lines), title = printed(c.g).title;
  return [...lines.filter((l) => aboutTitle(l) && titleBears(l, title) && !own.includes(l)).map(fitTold).filter(Boolean), ...own].slice(0, TOLD.most);
}

/**
 * The engine's choice (chosen, lib/graphs/eye.ts), with no line on it that Haiku wasn't shown. A line it called untrue is taken
 * off there, and the graph may then say the same thing in other words somewhere else: "One line per reading." came back as "42
 * readings, one line each". So whatever is new round the picture goes as well, and where that can't be done the next picture is taken.
 */
function asLookedAt(list: readonly Candidate[], look: Round["look"], main: Round["main"], last: boolean): ReturnType<typeof chosen> {
  let left = list, first: ReturnType<typeof chosen> | null = null;
  for (;;) {
    const took = chosen(left, look, main, last);
    if ("cant" in took) return first ?? took;
    const g = withNothingNew(left.find((c) => c.letter === took.letter)!.g, took.g);
    if (g) return { ...took, g };
    first ??= { cant: `The picture says "${took.off[0]}", which the source doesn't bear out, and it can't be drawn without saying so.` };
    left = left.filter((c) => c.letter !== took.letter);
  }
}
const sentences = (l: readonly string[]) => l.flatMap((s) => s.split(/(?<=[.!?])\s+/));
/** `retitled`: another title is all that may be new. */
function withNothingNew(looked: Checked, now: Checked, retitled = false): Checked | null {
  const was = printed(looked), round = new Set(sentences([...was.over, ...was.under, ...was.behind])), all = new Set([...round, ...was.on]);
  let g = now;
  for (let i = 0; i < 6; i++) {
    const p = printed(g), fresh = sentences([...p.over, ...p.under, ...p.behind]).filter((s) => !round.has(s));
    if (!fresh.length) return (retitled || p.title === was.title) && p.on.every((s) => all.has(s)) ? g : null;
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

function keepable({ shown, other }: Taken, paper: Paper): ToKeep {
  const quotes = [...new Set([shown, other].flatMap((k) => (k ? proofs(k.g, paper) : [])))].slice(0, 12);
  const ask: GraphAsk = { questions: [], marked: [], ...(quotes.length ? { quotes } : {}), ...(shown.told.length ? { told: shown.told } : {}), ...(other?.told.length ? { toldOther: other.told } : {}) };
  const kept = ({ g }: Kept) => asRead(g.recipe, g.data);
  return { recipe: kept(shown), rows: shown.g.data, ...(other ? { other: kept(other), otherRows: other.g.data } : {}), ask };
}
