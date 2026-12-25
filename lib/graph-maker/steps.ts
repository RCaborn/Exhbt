import { asRead } from "../graph-as-read";
import { quotesFor } from "../graph-words";
import type { GraphAsk } from "../graph-recipe";
import { askAgain, graphOf, lookAt, planOf, type Paper } from "../graphs";
import type { InFile } from "../graphs/read";
import type { Drawn } from "../graphs/plan";
import { fitLook, fitPaper } from "../graph-wire";

/**
 * The browser's half of making a graph (decision 0046), as steps that take and give plain data: set out the paper, say
 * what the follow-up asks, set out the second look, and draw. The files stay here. It runs in a worker (./worker.ts),
 * or on the page where no worker will start (./open.ts), and in the tests as it is.
 */

type Graph = { recipe: unknown; rows?: unknown };
/** What POST /api/exhbts/[id]/graph is sent, but for the section's id. */
export type ToKeep = Graph & { other?: unknown; otherRows?: unknown; ask: GraphAsk };
export type Made = { graph: ToKeep } | { graph: null; question: string | null };

export function graphSteps() {
  let paper: Paper | null = null;
  return {
    /** Reads the files. The paper to send, or null when there is no number in it, and then nothing is sent. */
    async paper(files: InFile[]): Promise<string | null> {
      const made = await planOf(files);
      paper = made.paper;
      // A second look will read the words, so the follow-up asks about shape and numbers alone.
      paper.looks = true;
      return fitPaper(made.user);
    },
    /** The one follow-up's words, or null when the first answer can stand. */
    again: (answer: unknown): string | null => paper && askAgain(answer, paper),
    /** The second look's message, or null when there are no words to check. */
    look(answer: unknown, second?: unknown): string | null {
      const look = paper && lookAt(paper, answer, second);
      return look ? fitLook(look.user) : null;
    },
    /** The graph the page shows first, with the other of its pair, or the one question when there is none. */
    draw(answer: unknown, second?: unknown, looked?: unknown): Made {
      if (!paper) return { graph: null, question: null };
      return keepable(graphOf(paper.m, paper, answer, second, looked), paper.text);
    },
  };
}
export type GraphSteps = ReturnType<typeof graphSteps>;

const short = (s: string, most: number) => (s.length <= most ? s : `${s.slice(0, most - 1).trimEnd()}…`);

function keepable({ every, plain, show, questions, first, marked }: Drawn, writeUp: string): Made {
  const [shown, other] = show === "every" ? [every, plain] : show === "plain" ? [plain, every] : [];
  if (!shown) return { graph: null, question: questions[0] ? short(questions[0], 300) : null };
  const quotes = [...new Set([shown, other].flatMap((g) => (g ? quotesFor(g.recipe, g.data, writeUp) : [])))].slice(0, 12);
  const ask: GraphAsk = {
    questions: questions.slice(0, 3).map((q) => short(q, 300)),
    ...(first ? { first: short(first, 300) } : {}),
    marked: (marked ?? []).slice(0, 12).map((w) => short(w, 120)),
    ...(quotes.length ? { quotes } : {}),
  };
  return { graph: { recipe: asRead(shown.recipe, shown.data), rows: shown.data, ...(other ? { other: asRead(other.recipe, other.data), otherRows: other.data } : {}), ask } };
}
