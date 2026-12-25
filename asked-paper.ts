import type { Settled } from "./card";
import { paperOf } from "./paper";
import type { Material } from "./read-all";

/** What Haiku is sent to plan a graph from: the write-up, the small tables, a card for each long file, and last the special pictures code can draw, by the codes that `also` names. No numbers code worked out. */
export function askedPaper(m: Material | Settled): string {
  return paperOf(m).user.replace(/\nFacts, worked out by code[\s\S]*?(?=\n<\/long_files>)/, "");
}
