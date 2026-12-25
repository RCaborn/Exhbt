import { set } from "./kit";
import { line } from "./curve/line";
import { plane } from "./curve/plane";
import { roc } from "./curve/roc";
import { fit } from "./curve/fit";
import { copiedFit, fitted, unfitted } from "./curve/fitted";
import { tilted } from "./curve/tilt";
import { tracks } from "./curve/tracks";
import { against, type Kind } from "./curve/shared";
import type { Form, Graph } from "./types";

const KINDS: Record<string, Kind> = { fit, fitted, roc, plane, tracks, line };
const of = (g: Graph): Kind => KINDS[set(g, "kind", "line")] ?? line;
const NONE = "No readings are left to draw.";
const ask = <T,>(g: Graph, what: (k: Kind) => T, none: T): T => {
  const k = of(g);
  return k.gone?.(g) ? none : what(k);
};

/** One reading along another that runs on, and up to four of them on one clock or one depth. What they share, and which picture is which, is in curve/shared.ts. */
export const curve: Form = {
  id: "curve",
  // Two measures the write-up sets one against the other come before the same two along a clock.
  offers: (t, m) => {
    const all = Object.values(KINDS).flatMap((k) => k.offers(t, m)),
      pair = all.find((o) => o.set?.kind === "line" && o.parts.y !== undefined && against(o.parts.y, o.parts.x!, m));
    return [
      ...(pair && all.some((o) => o.set?.kind === "tracks") ? [pair] : []),
      ...all.filter((o) => o !== pair || !all.some((q) => q.set?.kind === "tracks")),
    ].slice(0, 3);
  },
  fromFile: (o, told, m) => {
    const q = (KINDS[String(o.set?.kind)] ?? line).made(curve, o, told, m),
      miss = "g" in q && o.set?.kind !== "fitted" ? unfitted(m) : null;
    return miss && "g" in q ? { g: { ...q.g, recipe: { ...q.g.recipe, misses: [...q.g.recipe.misses, miss] } } } : q;
  },
  fromCopied: (p, paper) => copiedFit(curve, p, paper),
  facts: (g) => ask(g, (k) => k.facts(g), []),
  draw: (s, g) => of(g).draw(curve, s, g),
  tile: (s, g) => of(g).tile(curve, s, g),
  count: (g, short) => ask(g, (k) => k.count(g, short), NONE),
  speak: (g) => ask(g, (k) => k.speak(g), NONE),
  table: (g) => ask(g, (k) => k.table(g), { heads: [g.name("x") || "Reading"], rows: [] }),
  press: (g, k) => of(g).press(g, k),
  own: (g) => ask(g, (k) => k.own(g), "No readings are left"),
  means: (g, a) => ask(g, (k) => [...k.means(g, a), ...tilted(g, a)].slice(0, 1), [{ rule: "M7", what: "no readings are left to draw" }]),
};
