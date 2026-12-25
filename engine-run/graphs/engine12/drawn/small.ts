/**
 * Small sums used all over the reader.
 */
import type { Box, Matrix, Pt, Shape } from "./types";

export const mul = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
export const ap = (m: Matrix, x: number, y: number): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const near = (a: number, b: number, t: number) => Math.abs(a - b) <= t;
export const median = (a: number[]) => {
  const s = [...a].sort((p, q) => p - q);
  return s.length ? s[s.length >> 1] : 0;
};
export const sig = (v: number, n = 6) => (v === 0 || !Number.isFinite(v) ? v : Number(v.toPrecision(n)));
export const uniq = <T,>(a: T[]) => [...new Set(a)];
/** Groups numbers that sit within `tol` of each other; returns [{v, n}] biggest first. */
export function clusters(values: number[], tol: number): { v: number; n: number }[] {
  const s = [...values].sort((a, b) => a - b),
    out: { last: number; sum: number; n: number }[] = [];
  for (const v of s) {
    const c = out[out.length - 1];
    if (c && v - c.last <= tol) {
      c.last = v;
      c.sum += v;
      c.n++;
    } else out.push({ last: v, sum: v, n: 1 });
  }
  return out.map((c) => ({ v: c.sum / c.n, n: c.n })).sort((a, b) => b.n - a.n);
}

/** The box round some places; there must be one at least. */
export function boxOf(p: Pt[]): Box {
  let a = Infinity,
    b = Infinity,
    c = -Infinity,
    d = -Infinity;
  for (const [x, y] of p) {
    if (x < a) a = x;
    if (x > c) c = x;
    if (y < b) b = y;
    if (y > d) d = y;
  }
  return [a, b, c, d];
}
/** What two boxes share. */
export const cut = <A extends Box | null, B extends Box | null>(a: A, b: B): A | B | Box =>
  !a ? b : !b ? a : [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
export const inside = (b: Box, f: Box, pad: number) => b[0] >= f[0] - pad && b[2] <= f[2] + pad && b[1] >= f[1] - pad && b[3] <= f[3] + pad;
export const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
/** How light a colour is: 0 black, 1 white. */
export const lum = (c: string | null | undefined) =>
  /^#[0-9a-f]{6}$/.test(c ?? "")
    ? (parseInt(c!.slice(1, 3), 16) * 0.299 + parseInt(c!.slice(3, 5), 16) * 0.587 + parseInt(c!.slice(5, 7), 16) * 0.114) / 255
    : 0;
type Boxed = { box: Box };
/** The middle of a shape, across and up. */
export const cx = (s: Boxed) => (s.box[0] + s.box[2]) / 2,
  cy = (s: Boxed) => (s.box[1] + s.box[3]) / 2;

/** Whether a place has one of these points within `r` of it, across and up. Thousands of points are asked thousands of times, so they are kept by place. */
export function standsOn(pts: Pt[], r: number): (p: Pt) => boolean {
  const cells = new Map<number, Pt[]>(),
    key = (i: number, j: number) => i * 1048576 + j,
    at = (v: number) => Math.floor(v / r);
  for (const p of pts) {
    const k = key(at(p[0]), at(p[1])),
      c = cells.get(k);
    if (c) c.push(p);
    else cells.set(k, [p]);
  }
  return (p) => {
    const i = at(p[0]),
      j = at(p[1]);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++) if (cells.get(key(a, b))?.some((q) => near(q[0], p[0], r) && near(q[1], p[1], r))) return true;
    return false;
  };
}
