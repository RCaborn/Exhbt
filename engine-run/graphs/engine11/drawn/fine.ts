/**
 * How fine a reading is, and readings written no finer than that.
 *
 * A PDF gives a place to about a hundredth of a point (R writes two decimals), so a reading of 12.0004 on an axis where that much comes to 0.002
 * is 12. Each reading becomes the plainest number within that much of it; dates become whole days, hours or ten minutes where all of them can.
 */
import type { Axis, Fit, Graph, Series, Span } from "./types";
import { sig } from "./small";

type V = number | string;
/** What a place can be out by, in points. */
const outBy = (f: Fit) => Math.min(0.06, Math.max(0.012, 1.5 * f.resid));
const DAY = 864e5;

/** How far out a reading on this axis can be, in its own unit: days for dates, a share of itself on a scale of tens. */
const slack = (f: Fit): number => {
  const k = Math.abs(f.k) * outBy(f);
  return f.scale === "log" ? k * Math.LN10 : f.scale === "date" ? k * (f.by === "month" ? 30.4 : 1) : k * (f.mult ?? 1);
};

function plainer(all: V[], f: Fit, twice: boolean): (v: V) => V {
  const u = slack(f) * (twice ? 2 : 1);
  if (f.scale === "date") {
    const days = all.map((v) => Date.parse(String(v).length === 7 ? `${v}-01` : String(v).includes("T") ? `${v}Z` : String(v)) / DAY);
    if (f.by === "month" || days.some((d) => !Number.isFinite(d))) return (v) => v;
    const each = [1, 1 / 24, 1 / 144].find((s) => days.every((d) => Math.abs(d - Math.round(d / s) * s) <= Math.max(u, 1 / 1440)));
    if (!each) return (v) => v;
    return (v) => {
      const s = String(v),
        d = Date.parse(s.includes("T") ? `${s}Z` : s) / DAY;
      if (Math.abs(d - Math.round(d / each) * each) > Math.max(u, 1 / 1440)) return v;
      return new Date(Math.round((Math.round(d / each) * each * DAY) / 6e4) * 6e4).toISOString().slice(0, 16).replace("T00:00", "");
    };
  }
  if (f.scale === "log")
    return (v) => {
      if (typeof v !== "number") return v;
      for (let n = 1; n <= 6; n++) if (Math.abs(sig(v, n) - v) <= u * Math.abs(v)) return sig(v, n);
      return v;
    };
  if (!(u > 0)) return (v) => v;
  const least = Math.floor(Math.log10(u)),
    to = (v: number, p: number) => Number((Math.round(v / 10 ** p) * 10 ** p).toFixed(Math.max(0, -p))) || 0;
  return (v) => {
    if (typeof v !== "number") return v;
    for (let p = Math.floor(Math.log10(Math.max(Math.abs(v), u))) + 1; p > least; p--) if (Math.abs(to(v, p) - v) <= u) return to(v, p);
    return to(v, least);
  };
}

/** Rewrites a graph's readings no finer than its axes carry, and says how fine that is. */
export function fineOf(g: Graph, X: Axis | null, Y: Axis | null, stacked: boolean) {
  if (X?.fit) g.fine = { ...g.fine, x: sig(slack(X.fit), 2) };
  if (Y?.fit) g.fine = { ...g.fine, y: sig(slack(Y.fit), 2) };
  // bars and boxes read along x lie on their side: their names, or where they stand, are up the side
  const side = g.sideways,
    [N, U] = side ? [Y, X] : [X, Y],
    each = g.series.map((s) => cells(s)),
    n = N?.fit
      ? plainer(
          each.flatMap((c) => c.at),
          N.fit,
          false,
        )
      : (v: V) => v,
    u = U?.fit
      ? plainer(
          each.flatMap((c) => c.up),
          U.fit,
          stacked,
        )
      : (v: V) => v;
  const span = (l: Span[] | undefined, f: (v: V) => V) => l?.map((e): Span => e && [f(e[0]), f(e[1])]);
  for (const s of g.series) {
    if (s.points) s.points = s.points.map((p) => [n(p[0]), u(p[1])]);
    if (s.bars) s.bars = s.bars.map((p) => [n(p[0]), u(p[1])]);
    if (s.bins) s.bins = s.bins.map((p) => [n(p[0]), n(p[1]), u(p[2])]);
    if (s.steps) s.steps = s.steps.map((p) => [n(p[0]), n(p[1]), u(p[2])]);
    if (s.boxes) s.boxes = s.boxes.map(([k, ...v]) => [k, ...v.map((q) => u(q) as number)] as [string, number, number, number, number, number]);
    if (s.errorY) s.errorY = span(s.errorY, u);
    if (s.errorX) s.errorX = span(s.errorX, n);
    if (s.error) s.error = span(s.error, u);
  }
}
/** The readings of a set by the axis they are on. A curve's places are left out: they are where it was drawn, and stand on no step. */
function cells(s: Series): { at: V[]; up: V[] } {
  if (s.kind === "curve" || s.kind === "straight line") return { at: [], up: [] };
  const out = { at: [] as V[], up: [] as V[] };
  for (const p of s.points ?? s.bars ?? []) {
    out.at.push(p[0]);
    out.up.push(p[1]);
  }
  for (const p of [...(s.bins ?? []), ...(s.steps ?? [])]) {
    out.at.push(p[0], p[1]);
    out.up.push(p[2]);
  }
  for (const b of s.boxes ?? []) out.up.push(...b.slice(1));
  return out;
}
