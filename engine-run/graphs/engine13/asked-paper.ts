import type { Settled } from "./card";
import { paperOf } from "./paper";
import type { Material } from "./read-all";

/** What Haiku is sent to plan a graph from: the write-up, the small tables, a card for each long file, and last the special pictures code can draw, by the codes that `also` names. No numbers code worked out. Each table that code can read row by row has its mark, T1, whether it is typed out or on a card. */
export function askedPaper(m: Material | Settled): string {
  return paperOf(m, { marks: true }).user.replace(/\nFacts, worked out by code[\s\S]*?(?=\n<\/long_files>)/, "");
}
