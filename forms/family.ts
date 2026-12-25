import { set } from "./kit";
import { between } from "./family/between";
import { halving } from "./family/halving";
import { parts } from "./family/parts";
import { pattern } from "./family/pattern";
import { powers } from "./family/powers";
import { standings } from "./family/standings";
import { starts } from "./family/starts";
import { runsOf, type Kin } from "./family/shared";
import type { Form, Graph } from "./types";

const KINDS: Record<string, Kin> = { standings, parts, powers, halving, starts, between, pattern };
const of = (g: Graph): Kin => KINDS[set(g, "kind", "standings")] ?? standings;
const NONE = "No readings are left to draw.";
const ask = <T>(g: Graph, what: (k: Kin) => T, none: T): T => (runsOf(g).length ? what(of(g)) : none);

/** Several things along steps that have an order, a line for each. Which picture of them is which is in family/shared.ts. */
export const family: Form = {
  id: "family",
  offers: (t, m) =>
    t.made
      ? []
      : Object.values(KINDS)
          .flatMap((k) => k.offers(t, m))
          .slice(0, 2),
  fromFile: (o, told, m) => (KINDS[String(o.set?.kind)] ?? standings).made(family, o, told, m),
  facts: (g) => ask(g, (k) => k.facts(g), []),
  draw: (s, g) => {
    if (runsOf(g).length) of(g).draw(family, s, g);
    else s.h = 60;
  },
  tile: (s, g) => {
    if (runsOf(g).length) of(g).tile(s, g);
    else s.h = s.tall ?? 60;
  },
  count: (g, short) => ask(g, (k) => k.count(g, short), NONE),
  speak: (g) => ask(g, (k) => k.speak(g), NONE),
  table: (g) => ask(g, (k) => k.table(g), { heads: [g.name("x") || "Reading"], rows: [] }),
  press: (g, k) => of(g).press(g, k),
  own: (g) => ask(g, (k) => k.own(g), "No readings are left"),
  means: (g, a) => ask(g, (k) => k.means(g, a).slice(0, 1), [{ rule: "M7", what: "no readings are left to draw" }]),
};
