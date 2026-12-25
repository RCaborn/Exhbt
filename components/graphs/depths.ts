import { stagesOf, type Stage } from "@/lib/graphs/stages";
import { saysOf, type Says } from "@/lib/graphs/luck-says";
import { luckOffered } from "@/lib/graph-recipe";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { Checked } from "./draw";
import { checked, keep, lineWidths, lookOf, WIDTHS } from "./drawn";

/**
 * What a graph can say when a reader asks more of it (decision 0057): "How it was done", its stages with a line of words
 * each, and "Could it be luck?", the words round the pile. All of it is worked out here, where the page is made, and goes
 * to the browser as text. This file brings every form of graph and the engine's words with it, so a reader's page never
 * loads it: the server calls it (components/exhbt/project-dress.tsx), and the editor fetches it for "See as a visitor".
 */
export type DealtWords = Omit<Says, "check" | "press">;
export type Depths = {
  /** Two to four stages, the last of them the finished picture. */
  how?: Stage[];
  /** Only where the student has let readers ask, and the browser can have the rows. */
  luck?: DealtWords;
};

/** The words round the pile for one graph, whoever may read them: the student's sheet has them before anyone is offered the question. */
export function luckWords(graph: Checked): (DealtWords & { check: string }) | null {
  const says = saysOf(graph);
  if (!says) return null;
  const { press: _made, ...words } = says;
  void _made; // The browser makes that sentence itself (`dot`, lib/graphs/luck.ts).
  return words;
}

/**
 * `line` is the drawing at the end of a story's steps, which has widths of its own. `rowsUrl` is null for a graph whose
 * rows a browser can't have, and then there is nothing to deal. Undefined when the graph has nothing more to say; anything
 * that goes wrong here costs the buttons and never the graph.
 */
export const depthsOf = (recipe: unknown, rows: unknown, theme: PortfolioTheme, { line = false, rowsUrl }: { line?: boolean; rowsUrl?: string | null } = {}): Depths | undefined =>
  keep(`depths ${line} ${rowsUrl === null} ${theme.id}`, recipe, rows, () => {
    const graph = checked(recipe, rows);
    if (!graph) return undefined;
    const how = tried(() => stagesOf(graph, line ? lineWidths(theme) : WIDTHS, lookOf(theme))) ?? [];
    const own = luckOffered(graph.recipe) && rowsUrl !== null ? tried(() => luckWords(graph)) : null;
    if (!how.length && !own) return undefined;
    const { check: _theirs, ...luck } = own ?? { check: "" };
    void _theirs; // What only the student can answer is asked in their sheet, and nowhere else.
    return { ...(how.length ? { how } : {}), ...(own ? { luck: luck as DealtWords } : {}) };
  });

function tried<T>(make: () => T): T | null {
  try {
    return make();
  } catch (e) {
    console.error("graph depths not made", (e as Error).message);
    return null;
  }
}
