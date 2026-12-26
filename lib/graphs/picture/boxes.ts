import { far, median, type Picture, type Rgb } from "./pixels";

/** One box and its whiskers, in pixels down the picture. */
export type Whiskers = {
  x: number;
  l: number;
  r: number;
  low: number;
  q1: number;
  middle: number;
  q3: number;
  high: number;
  loose: { x: number; y: number }[];
  /** Some of its loose dots lie in a pile that can't be counted. */ crowded: boolean;
};

/**
 * Reads the box that stands about `x`. Its two upright sides run from one quarter to the other; the level strokes between them are its
 * edges and its middle line; the whiskers run out from it along its own middle, and what stands alone beyond them are loose dots. Lines and
 * box may be of any colour: a stroke is what differs from the box's own filling, and an edge what differs from both that and the ground.
 */
export function boxAt(p: Picture, x: number, gap: number, rows: [number, number], ground: Rgb): Whiskers | null {
  const [t, b] = [Math.max(1, Math.round(rows[0])), Math.min(p.h - 1, Math.round(rows[1]))],
    half = Math.floor(gap / 2),
    dark = (X: number, Y: number) => far(p.at(X, Y), ground) > 75;
  // Its sides: the outermost of the longest upright runs of ink on either side of the middle.
  const side = (from: number, to: number, out: 1 | -1) => {
    const all: { x: number; t: number; b: number }[] = [];
    for (let X = Math.max(1, Math.round(from)); X <= Math.min(p.w - 2, to); X++) {
      let s = -1;
      let best = { x: X, t: 0, b: 0 };
      for (let y = t; y <= b; y++) {
        const on = y < b && dark(X, y);
        if (on && s < 0) s = y;
        if (!on && s >= 0) {
          // The frame and the grid run the whole way; a box never does.
          if (y - s > best.b - best.t && y - s < (b - t) * 0.94) best = { x: X, t: s, b: y };
          s = -1;
        }
      }
      all.push(best);
    }
    const most = Math.max(0, ...all.map((q) => q.b - q.t)),
      long = all.filter((q) => q.b - q.t >= most - 2);
    return long.length ? long.reduce((m, q) => (out * q.x > out * m.x ? q : m)) : { x: -1, t: 0, b: 0 };
  };
  const L = side(x - half, x - Math.max(4, half * 0.12), -1),
    R = side(x + Math.max(4, half * 0.12), x + half, 1);
  if (L.x < 0 || R.x < 0 || Math.abs(L.t - R.t) > 2 || Math.abs(L.b - R.b) > 2 || L.b - L.t < 6) return null;
  const mid = (L.x + R.x + 1) / 2;
  if (Math.abs(mid - x) > gap * 0.3) return null;
  /** The level strokes in the box, off its middle so that a whisker can't join them. */
  const xs: number[] = [];
  for (let X = L.x + 4; X < R.x - 3; X++) if (Math.abs(X + 0.5 - mid) > 3) xs.push(X);
  if (xs.length < 4) return null;
  const row = (y: number): Rgb => [0, 1, 2].map((k) => median(xs.map((X) => p.at(X, y)[k]!))) as Rgb,
    inside = Array.from({ length: Math.max(1, L.b - L.t - 6) }, (_, k) => row(L.t + 3 + k)),
    fill = [0, 1, 2].map((k) => median(inside.map((c) => c[k]!))) as Rgb,
    stroke = (y0: number, y1: number, apart: (c: Rgb) => number) => {
      let s = 0,
        at = 0;
      for (let y = y0; y < y1; y++) {
        const v = Math.max(0, apart(row(y)) - 12);
        s += v;
        at += v * (y + 0.5);
      }
      return s > 25 ? at / s : NaN;
    },
    edge = (c: Rgb) => Math.min(far(c, ground), far(c, fill)),
    // With no outline the edge is where the filling begins, told by how full its first row is.
    bare = (y: number, dir: 1 | -1) => {
      let n = 0;
      for (let k = 0; k < 5; k++) n += Math.min(1, far(row(y + dir * k), ground) / (far(fill, ground) || 1));
      return dir === 1 ? y + 5 - n : y + 1 - 5 + n;
    },
    filled = far(fill, ground) > 75;
  let q3 = stroke(L.t - 2, L.t + 4, edge),
    q1 = stroke(L.b - 4, L.b + 2, edge);
  if (filled && (Number.isNaN(q3) || Number.isNaN(q1))) [q3, q1] = [bare(L.t - 2, 1), bare(L.b + 1, -1)];
  const lines: { y: number; strong: number }[] = [];
  let s = -1;
  for (let y = L.t + 3; y <= L.b - 3; y++) {
    const on = y < L.b - 3 && xs.filter((X) => far(p.at(X, y), fill) > 45).length > xs.length * 0.7;
    if (on && s < 0) s = y;
    if (!on && s >= 0) {
      lines.push({
        y: stroke(s - 1, y + 1, (c) => far(c, fill)),
        strong: Array.from({ length: y - s }, (_, k) => far(row(s + k), fill)).reduce((m, v) => m + v, 0),
      });
      s = -1;
    }
  }
  // A grid line may show through a box with no filling. The middle line is the one drawn most firmly by far.
  lines.sort((m, n) => n.strong - m.strong);
  const middle = lines[0]?.y ?? NaN;
  if (!lines.length || (lines[1] && lines[1].strong > lines[0]!.strong * 0.6)) return null;
  if ([q1, q3, middle].some(Number.isNaN)) return null;
  /** A level line that runs on past the box is the grid's. */
  const grid = (Y: number) => dark(L.x - 5, Y) && dark(R.x + 5, Y);
  // Whiskers may be dashed: a gap of up to eight pixels is one of its breaks.
  const out = (y: number, dir: 1 | -1) => {
    let end = y,
      gap2 = 0;
    // The box's own edge may be a few rows thick, and is no cap.
    let from = Math.round(y - 0.5) + dir;
    for (let k = 0; k < 8 && xs.filter((X) => dark(X, from)).length > xs.length * 0.5; k++) from += dir;
    for (let Y = from; Y > 0 && Y < p.h - 1 && gap2 <= 8; Y += dir) {
      const on = !grid(Y) && [-1, 0, 1].some((d) => dark(Math.floor(mid) + d, Y));
      if (!on) {
        gap2++;
        continue;
      }
      // Loose dots begin where the line has already ended in a cap.
      end = Y;
      gap2 = 0;
      const cap = Array.from({ length: 17 }, (_, k) => dark(Math.floor(mid) - 8 + k, Y)).filter(Boolean).length;
      if (cap >= 15) {
        let s2 = 0,
          at = 0;
        for (let q = Y - 2; q <= Y + 3; q++)
          for (const d of [-7, -6, -5, 5, 6, 7]) {
            const v = far(p.at(Math.floor(mid) + d, q), ground);
            if (v < 30) continue;
            s2 += v;
            at += v * (q + 0.5);
          }
        return { end: at / s2, cap: true };
      }
    }
    return { end: Math.abs(end - y) < 2 ? y : end + (dir === 1 ? 1 : 0), cap: false };
  };
  const up = out(q3, -1),
    down = out(q1, 1),
    loose: { x: number; y: number }[] = [];
  let crowded = false;
  // Loose dots: round marks near the box's own middle, past the whiskers.
  const seen = new Set<number>();
  for (let y = t; y < b; y++) {
    if (y > up.end - 3 && y < down.end + 3) continue;
    for (let X = Math.floor(mid - 7); X <= mid + 7; X++) {
      if (!dark(X, y) || seen.has(y * p.w + X)) continue;
      const at = [[X, y] as const];
      seen.add(y * p.w + X);
      let [l, r, u, d] = [X, X, y, y];
      for (let k = 0; k < at.length && k < 900; k++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const [q, w] = [at[k]![0] + dx, at[k]![1] + dy];
            if (q < 0 || w < 0 || q >= p.w || w >= p.h || !dark(q, w) || seen.has(w * p.w + q)) continue;
            seen.add(w * p.w + q);
            at.push([q, w]);
            [l, r, u, d] = [Math.min(l, q), Math.max(r, q), Math.min(u, w), Math.max(d, w)];
          }
      const [wide, tall] = [r - l + 1, d - u + 1];
      if (wide < 3 || wide > 24) continue;
      // Two that touch stand one above the other: the top of the one and the foot of the other are plain to see. A longer pile can't be told apart.
      if (tall > wide + 2) {
        if (tall > wide * 2.1) crowded = true;
        else loose.push({ x: (l + r + 1) / 2, y: u + wide / 2 }, { x: (l + r + 1) / 2, y: d + 1 - wide / 2 });
        continue;
      }
      if (wide > tall + 2) continue;
      loose.push({ x: (l + r + 1) / 2, y: (u + d + 1) / 2 });
    }
  }
  if ([up.end, down.end].some(Number.isNaN)) return null;
  return { x: mid, l: L.x, r: R.x + 1, low: down.end, q1, middle, q3, high: up.end, loose, crowded };
}
