import { set } from "./kit";
import { line } from "./curve/line";
import { plane } from "./curve/plane";
import { roc } from "./curve/roc";
import { fit } from "./curve/fit";
import { tracks } from "./curve/tracks";
import { against, type Kind } from "./curve/shared";
import type { Form, Graph } from "./types";

const KINDS: Record<string, Kind> = { fit, roc, plane, tracks, line };
const of = (g: Graph): Kind => KINDS[set(g, "kind", "line")] ?? line;

/** One reading along another that runs on, and up to four of them on one clock or one depth. What they share, and which picture is which, is in curve/shared.ts. */
export const curve: Form = {
  id: "curve",
  // Two measures the write-up sets one against the other come before the same two along a clock.
  offers: (t, m) => { const all = Object.values(KINDS).flatMap((k) => k.offers(t, m)), pair = all.find((o) => o.set?.kind === "line" && o.parts.y !== undefined && against(o.parts.y, o.parts.x!, m)); return [...(pair && all.some((o) => o.set?.kind === "tracks") ? [pair] : []), ...all.filter((o) => o !== pair || !all.some((q) => q.set?.kind === "tracks"))].slice(0, 3); },
  fromFile: (o, told, m) => (KINDS[String(o.set?.kind)] ?? line).made(curve, o, told, m),
  facts: (g) => of(g).facts(g), draw: (s, g) => of(g).draw(curve, s, g), tile: (s, g) => of(g).tile(curve, s, g), count: (g, short) => of(g).count(g, short), speak: (g) => of(g).speak(g),
  table: (g) => of(g).table(g), press: (g, k) => of(g).press(g, k), own: (g) => of(g).own(g), means: (g, a) => of(g).means(g, a),
};
