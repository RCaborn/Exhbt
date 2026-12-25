/**
 * Several graphs in a row or a column can share one key, which stands beside one of them.
 */
import type { Graph } from "./types";
import { near } from "./small";

const inLine = (a: Graph, b: Graph) =>
  (near(a.box[1], b.box[1], 1.5) && near(a.box[3], b.box[3], 1.5)) || (near(a.box[0], b.box[0], 1.5) && near(a.box[2], b.box[2], 1.5));

/** Gives the names of a key to the graphs beside it, and then says which of its names stand for nothing. */
export function shareKeys(graphs: Graph[]) {
  for (const g of graphs) {
    if (!g.keys) continue;
    const met = new Set<string>();
    for (const o of graphs) {
      if (o === g || o.keys || !inLine(o, g)) continue;
      const sets = o.series.filter((s) => !s.name && s.kind !== "straight line"),
        named = sets.map((s) => g.keys!.filter((k) => k.colours.includes(s.colour ?? null) && k.dashed === !!s.dashed));
      if (!sets.length || named.some((k) => k.length !== 1) || new Set(named.map((k) => k[0].name)).size < sets.length) continue;
      sets.forEach((s, i) => {
        s.name = named[i][0].name;
        met.add(s.name);
      });
      o.legend = sets.map((s) => s.name!);
      o.notes = o.notes.filter((n) => !n.startsWith("no legend was found"));
    }
    for (const n of g.missing ?? []) if (!met.has(n)) g.blockers.push(`the key "${n}" has no marks that match it`);
  }
}
