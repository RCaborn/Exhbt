import { BESIDE } from "./main-ask";
import { summed } from "./cuts";
import { factsOf } from "./facts";
import type { Settled } from "./card";
import type { Said } from "./text";
import type { Table } from "./table";

/** How many rows gave each answer, as a table of its own: what a column says when it is asked for by itself. Made the first time it is asked for. */
export function countsFor(m: Settled, t: Table, col: string): Table | null {
  const had = m.tables.find((q) => q.summary?.on === col && q.summary.from === t.id && /^Number of /.test(q.cols[1]!.name));
  if (had) return had;
  const c = t.cols.find((q) => q.name === col),
    made = c && summed(t, () => `T${m.tables.length + 1}`, m.said as Said[], col).find((q) => /^Number of /.test(q.cols[1]!.name));
  if (!made || made.n < 3) return null;
  m.tables.push(made);
  for (const f of factsOf({ tables: [made], parts: new Map(), pairs: new Map(), cuts: new Map() }, m.said)) {
    f.id = `F${m.facts.length + 1}`;
    m.facts.push(f);
  }
  return made;
}

/** A graph drawn exactly as it was asked for: the rules Haiku plans by, the shape of its plan, what it is sent, and the graph of a plan or why there is none. */
export { ASKED_RULES } from "./asked-rules";
export { AskedSchema, type AskedPlan } from "./asked-plan";
// `askedPaper` stands in asked-paper.ts: it needs the readers of files, and check.ts, which reads this file, has to do without them (test/doors.mts).
export { askedOf } from "./asked-draw";

/**
 * The next try. After the question and the answers so far, this is said when a plan's graph can't be drawn, when nobody could see the finding in it, or when it is true and
 * beside the matter (main-ask.ts). That last plan was a good one of the wrong thing, so it isn't told to change nothing that was right.
 */
export const askedAgain = (cant: string): string => {
  const why = cant.trim().replace(/(?<![.!?])$/, ".");
  return why.startsWith(BESIDE)
    ? `${why}\n\nPlan it again so that somebody who sees only the picture learns that result. Give it everything it has to be compared with, and where a number can't be drawn (a test's result, a fitted value), say it in the title. Answer with the whole object, every field of it.`
    : `That plan gave no graph, for this reason: ${why}\n\nPlan it again so that this is put right. Answer with the whole object, every field of it, and change nothing that was right. If the finding can't be shown without it, answer with the kind "none".`;
};
