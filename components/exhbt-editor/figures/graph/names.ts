import type { PlotData, Recipe } from "@/lib/graphs/recipe";

/*
 * Which of a graph's columns take their names from one list. A network's links are from one of its people to another,
 * and the graph finds each of them by a place in the list of people, so a name added to one column or dropped from one
 * has to be added to or dropped from them all. Otherwise a link is drawn between two other people.
 */
const KIN: Record<string, readonly string[]> = {
  /** Its people, and who each link is from and to. */
  net: ["name", "from", "to"],
  /** Its branches, and the one each hangs from. */
  tree: ["name", "up"],
  /** Its things, at either end of an arrow. */
  path: ["from", "to"],
};
/** The columns whose names are the same list as this one's, this one among them. */
export function kinOf(r: Recipe | undefined, rows: PlotData, col: string): readonly string[] {
  // A list against itself: the word that was said, and the word that was heard.
  const kin = r?.form === "grid" ? (r.set?.same === true ? ["name", "across"] : []) : (KIN[r?.form ?? ""] ?? []);
  const lists = kin.map((n) => JSON.stringify(rows.cols.find((c) => c.name === n)?.levels));
  return kin.includes(col) && new Set(lists).size === 1 ? kin : [col];
}
/** The rows with this list of names in a column, and in each that shares it. */
export const named = (r: Recipe | undefined, rows: PlotData, col: string, levels: string[]): PlotData => {
  const kin = kinOf(r, rows, col);
  return { ...rows, cols: rows.cols.map((c) => (kin.includes(c.name) && c.levels ? { ...c, levels } : c)) };
};

/** A way through a path graph names each thing it passes, "Sleep, then mood", in the names of the things themselves. */
const THEN = ", then ";
/** The rows with one name changed everywhere it stands for the same thing. */
export function renamedIn(r: Recipe, rows: PlotData, col: string, k: number, to: string): PlotData {
  const list = rows.cols.find((c) => c.name === col)!.levels!, was = list[k]!, next = named(r, rows, col, list.map((l, i) => (i === k ? to : l)));
  if (r.form !== "path" || !kinOf(r, rows, col).includes("from")) return next;
  return { ...next, cols: next.cols.map((c) => (c.name === "via" && c.levels ? { ...c, levels: c.levels.map((l) => l.split(THEN).map((n) => (n === was ? to : n)).join(THEN)) } : c)) };
}
