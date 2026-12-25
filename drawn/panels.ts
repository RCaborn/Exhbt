/**
 * Several graphs in a row or a column can share one key, which stands beside one of them.
 */
import type { Axis, Box, Graph, Run } from "./types";
import { near } from "./small";
import { whole, wordsFor } from "./words";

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
      if (g.keyTitle) o.keyTitle = g.keyTitle;
      o.notes = o.notes.filter((n) => !n.startsWith("no legend was found"));
    }
    for (const n of g.missing ?? []) if (!met.has(n)) g.blockers.push(`the key "${n}" has no marks that match it`);
  }
}

type Panel = { g: Graph; c: { box: Box; X: Axis | null; Y: Axis | null } };
/** Panels of one size in rows and columns often have one title along the bottom and one up the side, for all of them. */
export function shareTitles(built: Panel[], runs: Run[]) {
  const left = new Set(built);
  for (const p of built) {
    if (!left.has(p)) continue;
    const size = (b: Box) => [b[2] - b[0], b[3] - b[1]],
      [w, h] = size(p.c.box),
      group = built.filter((o) => {
        const [a, b] = size(o.c.box);
        return left.has(o) && near(a, w, 1) && near(b, h, 1);
      });
    group.forEach((o) => left.delete(o));
    if (group.length < 2) continue;
    // one block of panels: each stands beside another with no more than a panel's width between
    const F = group.reduce<Box>(
        (a, { c: { box: b } }) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])],
        [1e9, 1e9, -1e9, -1e9],
      ),
      cols = new Set(group.map((o) => Math.round(o.c.box[0] / 3))).size,
      rows = new Set(group.map((o) => Math.round(o.c.box[1] / 3))).size;
    if (F[2] - F[0] > cols * w * 1.6 || F[3] - F[1] > rows * h * 1.8) continue;
    // a panel with a title of its own beside others with theirs shares nothing
    const mine = (k: "xLabel" | "yLabel") => new Set(group.map((o) => o.g[k]).filter(Boolean)).size;
    const said = wordsFor(
      F,
      { legend: group.flatMap((o) => o.g.legend ?? []) },
      { runs: group.flatMap((o) => o.c.X?.runs ?? []) },
      { runs: group.flatMap((o) => o.c.Y?.runs ?? []), side: "left" },
      runs,
      built.filter((o) => !group.includes(o)).map((o) => o.c.box),
    );
    // the title of them all stands at the middle of them all; one that stands to a side is for the panels there
    const aside = (title: string, k: 0 | 1) => {
      const r = whole(runs).find((q) => q.str === title);
      return !!r && Math.abs(r.mid[k] - (F[k] + F[k + 2]!) / 2) > 0.15 * (F[k + 2]! - F[k]!);
    };
    for (const o of group) {
      if (said.xLabel && mine("xLabel") <= 1 && !aside(said.xLabel, 0)) o.g.xLabel ??= said.xLabel;
      if (said.yLabel && mine("yLabel") <= 1 && !aside(said.yLabel, 1)) o.g.yLabel ??= said.yLabel;
    }
  }
}
