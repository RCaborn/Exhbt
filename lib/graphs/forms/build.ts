import * as cross from "./build-cross";
import * as sway from "./build-sway";
import * as way from "./build-way";
import { set } from "./kit";
import type { Part } from "./build-types";
import type { Form, Graph } from "./types";

/** From one total to another by the steps between, what moves a result most, and where two totals cross. */
const PARTS: Record<string, Part> = { way, cross, sway };
const of = (g: Graph): Part => PARTS[set(g, "view", "way")] ?? way;
export const build: Form = {
  id: "build",
  offers: (t, m) =>
    Object.values(PARTS)
      .flatMap((p) => p.offers(t, m))
      .slice(0, 1),
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      p = PARTS[String(o.set?.view ?? "way")];
    return t && p ? p.fromFile(build, t, told, m) : { miss: "no such table", ask: "Which table has the two totals and the steps between them?" };
  },
  /** The steps were copied out as if they were a plain list, or the two totals as plain lines: the table they came from is drawn whole. */
  fromCopied(p, paper) {
    for (const t of paper.m.tables)
      for (const q of Object.values(PARTS))
        if (q.holds(t, paper.m, p))
          return q.fromFile(
            build,
            t,
            {
              title: p.title,
              strong: p.strong,
              measure: p.measure,
              rowIs: p.rowIs,
              rowsAre: p.rowsAre,
              ...(p.note ? { note: p.note } : {}),
              ...(p.tested ? { tested: p.tested } : {}),
            },
            paper.m,
          );
    return null;
  },
  facts: (g) => of(g).facts(g),
  draw: (s, g) => of(g).draw(s, build, g),
  tile: (s, g) => of(g).tile(s, build, g),
  count: (g, short) => of(g).count(g, short),
  speak: (g) => of(g).speak(g),
  table: (g) => of(g).table(g),
  press: (g, k) => of(g).press(g, k),
  own: (g) => of(g).own(g),
  means: (g, a) => of(g).means(g, a),
};
