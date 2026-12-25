import type { Settled } from "./card";
import { paperOf } from "./paper";
import type { Material } from "./read-all";

/** What Haiku is sent to plan a graph from: the write-up, the small tables and a card for each long file. No pictures to choose from and no numbers code worked out. */
export function askedPaper(m: Material | Settled): string {
  return paperOf(m)
    .user.replace(/\n*<pictures>[\s\S]*?<\/pictures>/, "")
    .replace(/\nFacts, worked out by code[\s\S]*?(?=\n<\/long_files>)/, "");
}
