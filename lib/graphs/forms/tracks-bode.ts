import { fittedIn, met } from "./curve/findfit";
import { crossing, filter } from "./curve/model";
import { yards } from "./curve/worked";
import { number, set } from "./kit";
import type { Strip } from "./tracks-say";
import type { Col, Table } from "../table";
import type { Graph, Material, Offer } from "./types";

/**
 * What a circuit did to a signal: how much of it came through, in decibels, and how far it was turned, over one scale of frequency. Where the write-up works the
 * filter out from its parts, the calculated curves are drawn behind the readings, and the two cut-offs are marked down through both.
 */
export type Bode = { gain: Col; from?: Col; phase: Col; vals: (number | null)[]; dp: number; note?: string; set: NonNullable<Offer["set"]> };
const deg = (r: number) => (r * 180) / Math.PI;
/** How far a filter turns what goes through it, in degrees. */
const turned = (f0: number, q: number, high: boolean) => (f: number) => {
  const u = f / f0,
    low = q ? -deg(Math.atan2(u / q, 1 - u * u)) : -deg(Math.atan(u));
  return high ? low + (q ? 180 : 90) : low;
};
export function bodeIn(t: Table, m: Material): Bode | null {
  const phase = t.cols.find((c) => !!c.num && !c.made && /\bphase\b/i.test(c.name.replace(/_/g, " "))),
    y = yards(t, m).find((q) => q.unit === "dB");
  if (!phase || !y || y.of.includes(phase)) return null;
  const f = fittedIn(m).find((q) => q.fam === "filt" && q.t === t),
    out: Bode = {
      gain: y.of[0]!,
      ...(y.of[1] ? { from: y.of[1] } : {}),
      phase,
      vals: y.vals,
      dp: y.dp,
      ...(y.note ? { note: y.note } : {}),
      set: {},
    };
  if (!f?.f0) return out;
  const q = f.q ?? 0,
    fn = turned(f.f0, q, !!f.high),
    X = f.x.num!,
    off = [...phase.num!].flatMap((v, i) => (Number.isNaN(v) || !(X[i]! > 0) ? [] : [Math.abs(v - fn(X[i]!))])).sort((a, b) => a - b);
  // The phase is drawn beside a calculated one only where the scope counted it the same way round.
  const same = (off[Math.floor(off.length / 2)] ?? 99) < 20;
  return { ...out, set: { f0: f.f0, q, flat: f.flat ?? 0, how: f.how, ...(f.high ? { high: true } : {}), ...(same ? { turn: true } : {}) } };
}
/** The calculated curve behind a strip, or null where there is none. */
export function calcOf(g: Graph, s: Strip): ((f: number) => number) | null {
  const f0 = set(g, "f0", 0),
    q = set(g, "q", 0),
    high = set(g, "high", false),
    gain = filter(f0, q || undefined);
  if (!f0 || s.k > 1) return null;
  return s.k === 0 ? (high ? (f) => gain((f0 * f0) / f) : gain) : set(g, "turn", false) ? turned(f0, q, high) : null;
}
/** Where the measured gain is 3 dB down from its flat part, and where the calculated one is. */
export function cutsOf(g: Graph): { cut: number | null; design: number; flat: number } | null {
  const f0 = set(g, "f0", 0),
    q = set(g, "q", 0),
    flat = set(g, "flat", 0),
    [X, Y] = [g.val("x"), g.val("m0")];
  if (!f0) return null;
  const c = q ? crossing(filter(f0, q), -3.0103, f0 / 50, f0 * 50) : f0,
    high = set(g, "high", false);
  return {
    cut: met(
      X.flatMap((x, i): [number, number][] => (x !== null && Y[i] !== null && Y[i] !== undefined ? [[x, Y[i]!]] : [])),
      flat - 3,
      set<string>(g, "how", "log") === "log",
    ),
    design: c === null ? f0 : high ? (f0 * f0) / c : c,
    flat,
  };
}
/** A frequency to four figures at most: "1,032 Hz". */
export const saidHz = (g: Graph, v: number): string => {
  const u = g.col("x")?.unit ?? "Hz";
  return `${number(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)} ${u}`;
};
export const CUT = /\bcut-?offs?\b|\bcorner\b|(?:-|\u2212|\u2013)?\s?3\s?dB\b/i;
