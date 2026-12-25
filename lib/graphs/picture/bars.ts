import { DARK, maskOf, type Layers } from "./ink";
import { blobs, far, light, median, type Picture, type Rgb } from "./pixels";

/** The bars of one ink, standing up. (A picture of lying bars is turned first.) Every edge is measured to a part of a pixel. */
export type Bar = { set: number; l: number; r: number; t: number; b: number };

/** Where one colour gives way to the next along a stretch of rows, or the middle of the outline drawn between them. */
function edge(p: Picture, xs: number[], y: number, up: Rgb | null): number {
  const row = (r: number): Rgb => [0, 1, 2].map((k) => median(xs.map((x) => p.at(x, r)[k]!))) as Rgb,
    end = Math.round(y) + 4;
  // A thick outline can fill the first rows of the look. It starts where the outline does.
  let from = end - 8;
  if (!up) while (from > end - 14 && light(row(from)) < Math.min(light(row(from - 4)), light(row(end))) - 38) from--;
  const rows = Array.from({ length: end - from + 1 }, (_, k) => row(from + k)),
    A = up ?? rows[0]!,
    C = rows[rows.length - 1]!,
    u = C.map((v, i) => v - A[i]!),
    n = u.reduce((s, v) => s + v * v, 0) || 1;
  let sum = 0,
    at = 0,
    ink = 0;
  const dark = Math.min(light(A), light(C)) - 38;
  rows.slice(1, -1).forEach((c, k) => {
    const s = Math.max(0, Math.min(1, u.reduce((q, v, i) => q + v * (c[i]! - A[i]!), 0) / n)),
      off = Math.hypot(...c.map((v, i) => v - A[i]! - s * u[i]!));
    sum += s;
    if (light(c) < dark || (off > 60 && light(c) < Math.min(light(A), light(C)))) {
      ink += off + 1;
      at += (off + 1) * (from + 1 + k + 0.5);
    }
  });
  if (ink) return at / ink;
  return end - sum;
}

/** The colours of one bar's columns may be crossed by a thin error bar, so its edges are read from the columns where nothing crosses. */
const columns = (l: number, r: number): number[] => {
  const w = r - l,
    a = Math.ceil(l + w * 0.12),
    b = Math.max(a + 1, Math.floor(r - w * 0.12)),
    step = Math.max(1, Math.floor((b - a) / 24)),
    out: number[] = [];
  for (let x = a; x < b; x += step) out.push(x);
  return out;
};

export function barsOf(p: Picture, q: Layers, set: number): Bar[] {
  const m = maskOf(q, set, 0.5),
    { w, h } = q;
  // A grid line or an error bar's end drawn across a bar leaves a gap a few rows deep. It is closed when the bar goes on below it.
  for (let x = 0; x < w; x++) {
    let last = -9;
    for (let y = 0; y < h; y++) {
      const i = y * w + x;
      if (!m[i]) continue;
      if (y - last > 1 && y - last <= 5) {
        let own = true;
        for (let k = last + 1; k < y; k++) if (q.who[k * w + x] && q.who[k * w + x] !== DARK && q.who[k * w + x] !== set) own = false;
        if (own) for (let k = last + 1; k < y; k++) m[k * w + x] = 1;
      }
      last = y;
    }
  }
  const out: Bar[] = [];
  for (const b of blobs(m, w, h)) {
    if (b.r - b.l < 4 || b.n < 8) continue;
    // The top and the bottom of every column: a run of columns that share both is one bar.
    const top = new Int32Array(b.r - b.l).fill(-1),
      foot = new Int32Array(b.r - b.l).fill(-1);
    for (const i of b.at) {
      const x = (i % w) - b.l,
        y = Math.floor(i / w);
      if (top[x]! < 0 || y < top[x]!) top[x] = y;
      if (y + 1 > foot[x]!) foot[x] = y + 1;
    }
    const runs: { l: number; r: number; t: number; b: number }[] = [];
    for (let x = 0; x < top.length; x++) {
      const z = runs[runs.length - 1];
      if (z && Math.abs(top[x]! - z.t) <= 1 && Math.abs(foot[x]! - z.b) <= 1) z.r = x + 1;
      else runs.push({ l: x, r: x + 1, t: top[x]!, b: foot[x]! });
    }
    // An error bar in the bar's own ink stands on it as a few thin strokes, where a taller bar between two others would be full.
    const strokes = (l: number, r: number, t: number, foot2: number) => {
      let high = t,
        n = 0;
      for (let x = l; x < r; x++) {
        if (top[x]! < 0 || top[x]! > t + 2 || Math.abs(foot[x]! - foot2) > 2) return false;
        high = Math.min(high, top[x]!);
      }
      for (let y = high; y < t - 1; y++) for (let x = b.l + l; x < b.l + r; x++) n += m[y * w + x]!;
      return t - high > 3 && n < (t - high) * (r - l) * 0.5;
    };
    // Columns cut short by a thin upright line (an error bar) belong to the bars beside them.
    const wide = runs.filter((z) => z.r - z.l >= 3 && z.b - z.t >= 1),
      joined: typeof wide = [];
    for (const z of wide) {
      // The notch a thick error bar leaves is wide enough to look like a bar itself; the bar goes on at the same height beyond it.
      const k = joined.findLastIndex(
        (y) =>
          Math.abs(z.t - y.t) <= 2 &&
          Math.abs(z.b - y.b) <= 2 &&
          (z.l - y.r <= Math.max(6, (b.r - b.l) * 0.08, Math.min(z.r - z.l, y.r - y.l) * 0.5) || strokes(y.r, z.l, z.t, z.b)),
      );
      if (k < 0) joined.push({ ...z });
      else {
        joined[k]!.r = z.r;
        joined.length = k + 1;
      }
    }
    // The outline drawn round another set's bars is no bar of this one: it is hollow.
    const filled = (z: (typeof joined)[number]) => {
      let n = 0;
      for (let y = z.t; y < z.b; y++) for (let x = b.l + z.l; x < b.l + z.r; x++) n += m[y * w + x]!;
      return n >= (z.r - z.l) * (z.b - z.t) * 0.6;
    };
    for (const z of joined) if (filled(z)) out.push({ set, l: b.l + z.l, r: b.l + z.r, t: z.t, b: z.b });
  }
  return out.map((b) => {
    const xs = columns(b.l, b.r);
    if (b.b - b.t < 6) return b;
    return { ...b, t: edge(p, xs, b.t, null), b: 2 * b.b - edge2(p, xs, b.b) };
  });
}
/** The lower edge, read the same way with the picture's rows in the other order. */
function edge2(p: Picture, xs: number[], y: number): number {
  const over = { at: (x: number, r: number) => p.at(x, Math.round(2 * y) - 1 - r) } as Picture;
  return edge(over, xs, y, null);
}

/** Bars that touch and are the same height run together. When every width is a whole number of the narrowest, they are parted again. */
export function parted(all: Bar[]): Bar[] {
  const one = Math.min(...all.map((b) => b.r - b.l)),
    n = all.map((b) => Math.round((b.r - b.l) / one));
  if (one < 5 || !n.some((k) => k > 1) || all.some((b, i) => Math.abs((b.r - b.l) / n[i]! - one) > Math.max(1.5, one * 0.08))) return all;
  return all.flatMap((b, i) =>
    Array.from({ length: n[i]! }, (_, k) => ({ ...b, l: b.l + ((b.r - b.l) * k) / n[i]!, r: b.l + ((b.r - b.l) * (k + 1)) / n[i]! })),
  );
}

/**
 * An error bar's ends above and below a place: a thin upright line through its middle, with or without a cap. null when nothing is there.
 * `skip` is how far the mark itself reaches (a dot's radius), `fill` the colour the line is drawn over when it stands on a bar, and `grid` the
 * colour of a grid line that runs up through the mark, which is no part of it.
 */
export function endsOf(
  p: Picture,
  x: number,
  y: number,
  skip: number,
  ground: Rgb,
  fill: Rgb | null,
  grid: Rgb | null = null,
): { top: number; foot: number; capped: boolean } | null {
  let caps = 0;
  const go = (dir: 1 | -1): number | null => {
    const under = dir === 1 && fill ? fill : ground,
      on = (X: number, Y: number) =>
        Y >= 0 && Y < p.h && far(p.at(X, Y), under) > 70 && !(fill && far(p.at(X, Y), fill) < 40) && !(grid && far(p.at(X, Y), grid) < 60);
    let far_: number | null = null;
    for (const X of [Math.floor(x), Math.floor(x) - 1, Math.floor(x) + 1]) {
      let Y = Math.floor(y + dir * (skip + 1.5)),
        gap = 0,
        end = Y;
      const start = Y;
      while (gap <= 1 && Y > 0 && Y < p.h - 1) {
        if (on(X, Y)) [end, gap] = [Y, 0];
        else gap++;
        Y += dir;
      }
      if (Math.abs(end - start) >= 2 && (far_ === null || dir * end > dir * far_)) far_ = end;
    }
    if (far_ === null) return null;
    // A cap is a short level stroke across the end: the end is the middle of its thickness.
    const across = (Y: number) => {
      let n = 0;
      for (let d = -5; d <= 5; d++) if (on(Math.floor(x) + d, Y)) n++;
      return n;
    };
    const rows: number[] = [];
    // Only the first wide rows from the end are the cap. Wide rows after a gap are the mark itself, which a short bar all but touches.
    for (let k = -1; k < 6 && (!rows.length || rows[rows.length - 1] === far_ - dir * (k - 1)); k++)
      if (across(far_ - dir * k) >= 7) rows.push(far_ - dir * k);
    if (!rows.length || rows.length > 5) return far_ + (dir === 1 ? 1 : 0);
    caps++;
    let s = 0,
      at = 0;
    for (const Y of [Math.min(...rows) - 1, ...rows, Math.max(...rows) + 1])
      for (const d of [-4, -3, 3, 4]) {
        const v = far(p.at(Math.floor(x) + d, Y), under);
        if (v < 25) continue;
        s += v;
        at += v * (Y + 0.5);
      }
    return s ? at / s : far_ + 0.5;
  };
  const top = go(-1),
    foot = go(1);
  return top === null && foot === null ? null : { top: top ?? NaN, foot: foot ?? NaN, capped: caps === 2 };
}
