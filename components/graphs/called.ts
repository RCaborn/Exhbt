import type { Graph } from "./draw/scene";
import type { Condition } from "./draw/slice";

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
