import { saysOf, type Says } from "@/lib/graphs/luck-says";
import type { Checked } from "./draw";

/** The words round the pile of "Could it be luck?" (decision 0057). The browser makes the sentence for each dot itself (`dot`, lib/graphs/luck.ts). */
export type DealtWords = Omit<Says, "check" | "press">;

/** All of them for one graph, with what is asked of the student alone, or null where there is nothing to deal. */
export function luckWords(graph: Checked): (DealtWords & Pick<Says, "check">) | null {
  const says = saysOf(graph);
  if (!says) return null;
  const { press: _made, ...words } = says;
  void _made;
  return words;
}
