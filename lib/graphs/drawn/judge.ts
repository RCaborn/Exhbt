/**
 * How sure the reading is, and whether it is good enough to show.
 */
import type { Axis, AxisSaid, Box, Graph } from "./types";
import { tidy } from "./scales";
import { sig, uniq } from "./small";

/** A graph less sure than this is "not sure". */
export const GATE = 0.75;

export function judge(g: Graph, F: Box, X: Axis | null, Y: Axis | null) {
  const axis = (A: Axis | null, len: number): AxisSaid | null => {
    if (!A) return null;
    if (A.fit)
      return {
        scale: A.fit.scale,
        ticks: A.ticks.length,
        from: A.from,
        missPt: sig(A.fit.resid, 2),
        missShare: sig(A.fit.resid / len, 2),
        unit: A.fit.unit || undefined,
        by: A.fit.by,
        inherited: A.inherited || undefined,
        min: null,
        max: null,
      };
    if (A.cats) return { scale: "category", names: A.cats.map((c) => c.name), spots: A.cats.map((c) => c.pos), from: A.from };
    return { scale: null };
  };
  const W = F[2] - F[0],
    H = F[3] - F[1];
  g.x = axis(X, W);
  g.y = axis(Y, H);
  if (X?.fit) {
    const r = tidy(X.fit, F[0], F[2]);
    g.x!.min = r(F[0]);
    g.x!.max = r(F[2]);
  }
  if (Y?.fit) {
    const r = tidy(Y.fit, F[1], F[3]);
    g.y!.min = r(F[1]);
    g.y!.max = r(F[3]);
  }
  for (const A of [g.x, g.y]) {
    const [a, b] = [A?.min, A?.max];
    if (typeof a !== "number" || typeof b !== "number") continue;
    // As fine as the stretch between them needs: a scale from 233,080 to 233,130 is told by its last figures.
    const n = 5 + Math.max(0, Math.min(8, Math.ceil(Math.log10(Math.max(Math.abs(a), Math.abs(b)) / Math.abs(b - a) || 1))));
    A!.min = sig(a, n);
    A!.max = sig(b, n);
  }
  for (const [A, n] of [
    [X, "x"],
    [Y, "y"],
  ] as const)
    if (A?.fit?.ambiguous) g.blockers.push(`the ${n} labels can be read two ways (${A.fit.scale} or ${A.fit.ambiguous})`);
  if (X?.fit?.coarse) g.notes.push("the x axis shows months, so dates are good to the month");
  if (!g.series.length && !g.blockers.length) g.blockers.push("no marks we can read");
  const n = g.series.reduce((a, s) => a + (s.points ?? s.bars ?? s.bins ?? s.steps ?? s.boxes ?? []).length, 0);
  if (g.series.length && n < 2 && !g.series[0].boxes) g.blockers.push("too few marks to be sure it's a graph");
  let c = 1;
  const why: string[] = [];
  for (const [A, len, nm] of [
    [X, W, "x"],
    [Y, H, "y"],
  ] as const)
    if (A?.fit) {
      if (A.from === "labels") {
        c *= 0.9;
        why.push(`${nm} axis has no tick marks or grid lines, so its scale comes from where the labels sit`);
      }
      if (A.ticks.length === 3) c *= 0.95;
      c *= 1 - Math.min(0.5, (A.fit.resid / len) * 40);
      if (A.inherited) c *= 0.95;
    } else c *= 0.97;
  if (!g.legend && g.series.length > 1) c *= 0.95;
  if (g.area) c *= 0.95;
  if (g.series.some((s) => s.kind === "curve")) c *= 0.95;
  if (g.offAxis) c *= 0.93;
  if (g.series.length > 1 && g.series.some((s) => s.kind === "points" && s.points!.length === 1 && !s.name))
    g.blockers.push("a mark on its own could be a pointer or a reading");
  if (g.series.length > 8) c *= 0.85;
  if (g.blockers.length) c = Math.min(c, 0.4) / g.blockers.length;
  g.confidence = sig(c, 2);
  g.why = why;
  g.blockers = uniq(g.blockers);
  g.notes = uniq(g.notes);
  g.status = g.blockers.length || c < GATE ? "not sure" : "read";
  delete g.unexplained;
  delete g.maybeKey;
  delete g.manyColours;
  delete g.keys;
  delete g.missing;
  delete g.area;
  delete g.total;
  return g;
}
