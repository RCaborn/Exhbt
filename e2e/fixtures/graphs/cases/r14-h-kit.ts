import { drawn, keeps, material, seen } from "./forms-kit";
import { is } from "@/e2e/graphs";
import { read } from "@/lib/graphs/forms/all";
import { graphOf } from "@/lib/graphs/graph5";
import { paperOf } from "@/lib/graphs/paper";
import type { Drawn } from "@/lib/graphs/plan";

/** What the tests of the faults that can be seen share. */
export { drawn, keeps, material, read, seen };
export type Rows = (string | number)[][];
/** A small project from end to end: its file, its write-up and an answer, as a student would get it. */
export async function whole(name: string, rows: Rows, report: string, answer: unknown): Promise<Drawn> {
  const m = await material(name, rows, report);
  return graphOf(m, paperOf(m).paper, answer);
}
