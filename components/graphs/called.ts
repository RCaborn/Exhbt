import type { Graph } from "./draw/scene";
import type { Condition } from "./draw/slice";
import type { PlotData, Recipe } from "@/lib/graphs/recipe";

/** Whether a name already says the stretch its rows cover: "April to September" of "Apr to Sep". */
const says = (name: string, slice: string) => {
  const words = name.toLowerCase().split(/[^\p{L}\d.]+/u);
  return slice.toLowerCase().split(/[^\p{L}\d.]+/u).every((w) => !w || w === "to" || words.some((o) => (/\d/.test(w) ? o === w : o.startsWith(w))));
};

/**
 * The rows behind one of a graph's numbers, by the name the graph itself gives them: "Team nursing". Where they run
 * along a scale the stretch is said as well, "Team nursing, Apr to Sep", because a plain chart and a table have no scale
 * to show it. Names in no order have no stretch: twelve stalls as "Bread to Soap" would tell a reader nothing.
 */
export function rowsCalled(g: Graph, id: string, conds: readonly Condition[], slice: string, most = Infinity): string {
  const own = g.r.names[id], cols = conds.map((c) => g.col(c.col || g.r.x));
  if (!own) return slice;
  if (!slice || !cols.every((c) => c && c.type !== "group" && c.type !== "label") || says(own, slice)) return own;
  const both = `${own}, ${cols.some((c) => c!.type === "date") ? slice : slice[0]!.toLowerCase() + slice.slice(1)}`;
  return both.length <= most ? both : own;
}

/**
 * The name of a newer form's column, or null for one it keeps for itself: where a place stands on the map, the short
 * name of a borough. A second pair of dates goes by the first pair's names: "Planned start" and so "Actual start".
 */
export function partName(r: Recipe, col: string): string | null {
  const said = r.names[col]?.trim(), pair = /^b([01])$/.exec(col), [a, b, one] = pair ? [r.names.a, r.names.b, r.names[`a${pair[1]}`]] : [];
  return said || (a && b && one?.includes(a) ? one.replace(a, b) : null);
}
/** Columns a form works out for itself, which no file holds. */
const WORKED_OUT = new Set(["way"]);
/** The measured columns of a newer form that came out of the person's file, by name. */
export const partsRead = (r: Recipe, d: PlotData): string[] => d.cols.flatMap((c) => (c.v && !c.levels && !WORKED_OUT.has(c.name) ? (partName(r, c.name) ?? []) : []));
