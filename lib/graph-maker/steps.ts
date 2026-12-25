import type { Checked } from "@/components/graphs/draw";
import { asRead } from "../graph-as-read";
import { EyeSchema, type EyeQuestion } from "../graph-eye";
import type { GraphAsk } from "../graph-recipe";
import { fitEye, fitPaper, fitReason } from "../graph-wire";
import { quotesFor } from "../graph-words";
import { FOUND_ASK, planOf, type Paper } from "../graphs";
import { AskedSchema } from "../graphs/asked";
import { askedPaper } from "../graphs/asked-paper";
import { askedGraph, candidates, chosen, eyeAsk, printed, type Candidate } from "../graphs/eye";
import type { InFile } from "../graphs/read";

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

export function graphSteps() {
  let paper: Paper | null = null;
  let list: Candidate[] = [];
  return {
    /** Reads the files. The paper to send, or null when there is no number in it, and then nothing is sent. */
    async paper(files: InFile[]): Promise<string | null> {
      paper = (await planOf(files)).paper;
      return fitPaper(askedPaper(paper.m));
    },
    /** The plan drawn exactly as it was asked for, and the same numbers in other ways: at most four pictures. */
    async pictures(answer: unknown): Promise<Pictures> {
      list = [];
      const read = AskedSchema.safeParse(answer);
      if (!paper || !read.success) return { cant: "The answer wasn't a whole plan" };
      const plan = read.data;
      if (plan.kind === "none") return { none: true };
      let cant = "Nothing was drawn";
      try {
        const asked = await askedGraph(paper.m, paper, plan);
        if ("cant" in asked) cant = asked.cant;
        list = candidates(paper.m, paper, plan, asked);
        const seen = list.length ? fitEye(questionOf(plan, paper, list)) : null;
        if (seen) return { shown: list.map(({ letter, g }) => ({ letter, g })), question: seen };
      } catch (e) {
        console.error("a plan couldn't be drawn", (e as Error)?.message);
        cant = BROKE;
      }
      list = [];
      return { cant: fitReason(cant) };
    },
    /** The picture Haiku chose, as the page keeps it, with the next one it called right beside it; or the one reason it took none. */
    choose(answer: unknown): Choice {
      const read = EyeSchema.safeParse(answer);
      if (!paper || !read.success || !list.length) return { cant: "The pictures weren't looked at" };
      const took = chosen(list, read.data);
      if ("cant" in took) return { cant: fitReason(took.cant) };
      const clean = (letter: string) => read.data.pictures.some((p) => p.letter.trim().toUpperCase().endsWith(letter) && p.shows === "yes" && !p.untrue.length);
      return { graph: keepable(took.g, list.find((c) => c.letter !== took.letter && clean(c.letter))?.g, paper.text) };
    },
  };
}
export type GraphSteps = ReturnType<typeof graphSteps>;

/** What is asked about these pictures. The paper is the engine's own choice of it, which is the last part of its message. */
function questionOf(plan: { finding: string; proof: string } & Parameters<typeof eyeAsk>[0], paper: Paper, list: readonly Candidate[]): EyeQuestion {
  const last = eyeAsk(plan, paper, list).parts.at(-1);
  return { finding: plan.finding, proof: plan.proof, pictures: list.map(({ letter, g }) => ({ letter, words: printed(g) })), paper: last && "text" in last ? last.text : "" };
}

function keepable(shown: Checked, other: Checked | undefined, writeUp: string): ToKeep {
  const quotes = [...new Set([shown, other].flatMap((g) => (g ? quotesFor(g.recipe, g.data, writeUp) : [])))].slice(0, 12);
  const ask: GraphAsk = { questions: [], marked: [], ...(quotes.length ? { quotes } : {}) };
  return { recipe: asRead(shown.recipe, shown.data), rows: shown.data, ...(other ? { other: asRead(other.recipe, other.data), otherRows: other.data } : {}), ask };
}
