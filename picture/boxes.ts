import { far, median, type Picture, type Rgb } from "./pixels";

/** One box and its whiskers, in pixels down the picture. */
export type Whiskers = { x: number; l: number; r: number; low: number; q1: number; middle: number; q3: number; high: number; loose: { x: number; y: number }[] };

/**
 * Reads the box that stands about `x`. Its two upright sides run from one quarter to the other; the level strokes between them are its
 * edges and its middle line; the whiskers run out from it along its own middle, and what stands alone beyond them are loose dots.
 */
export function boxAt(p: Picture, x: number, gap: number, rows: [number, number], ground: Rgb): Whiskers | null {
  const [t, b] = [Math.max(1, Math.round(rows[0])), Math.min(p.h - 1, Math.round(rows[1]))],
    half = Math.floor(gap / 2),
    dark = (X: number, Y: number) => far(p.at(X, Y), ground) > 130;
  // Its sides: the longest upright strokes on either side of the middle.
  const side = (from: number, to: number) => {
    let best = { x: -1, t: 0, b: 0 };
    for (let X = Math.max(1, Math.round(from)); X <= Math.min(p.w - 2, to); X++) {
      let s = -1;
      for (let y = t; y <= b; y++) {
        const on = y < b && dark(X, y);
        if (on && s < 0) s = y;
        if (!on && s >= 0) {
          if (y - s > best.b - best.t) best = { x: X, t: s, b: y };
          s = -1;
        }
      }
    }
    return best;
  };
  const L = side(x - half, x - Math.max(4, half * 0.12)),
    R = side(x + Math.max(4, half * 0.12), x + half);
  if (L.x < 0 || R.x < 0 || Math.abs(L.t - R.t) > 2 || Math.abs(L.b - R.b) > 2 || L.b - L.t < 6) return null;
  const mid = (L.x + R.x + 1) / 2;
  if (Math.abs(mid - x) > gap * 0.3) return null;
  /** The level strokes in the box, off its middle so that a whisker can't join them. */
  const xs: number[] = [];
  for (let X = L.x + 4; X < R.x - 3; X++) if (Math.abs(X + 0.5 - mid) > 3) xs.push(X);
  const depth = (y: number) => median(xs.map((X) => far(p.at(X, y), p.at(X, L.t + 5)))),
    stroke = (y0: number, y1: number) => {
      let s = 0,
        at = 0;
      for (let y = y0; y < y1; y++) {
        const c = median(xs.map((X) => 255 - Math.max(...p.at(X, y)))),
          v = Math.max(0, c - 110);
        s += v;
        at += v * (y + 0.5);
      }
      return s ? at / s : NaN;
    };
  void depth;
  const q3 = stroke(L.t - 2, L.t + 3),
    q1 = stroke(L.b - 3, L.b + 2);
  let middle = NaN,
    n = 0,
    s = -1;
  for (let y = L.t + 3; y <= L.b - 3; y++) {
    const on = y < L.b - 3 && xs.filter((X) => dark(X, y)).length > xs.length * 0.7;
    if (on && s < 0) s = y;
    if (!on && s >= 0) {
      n++;
      middle = stroke(s - 1, y + 1);
      s = -1;
    }
  }
  if (n !== 1 || Number.isNaN(q1) || Number.isNaN(q3)) return null;
  // Whiskers may be dashed: a gap of up to eight pixels is one of its breaks.
  const out = (y: number, dir: 1 | -1) => {
    let end = y,
      gap2 = 0;
    for (let Y = Math.round(y) + dir * 2; Y > 0 && Y < p.h - 1 && gap2 <= 8; Y += dir) {
      const on = [-1, 0, 1].some((d) => dark(Math.floor(mid) + d, Y));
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
      if (wide < 3 || wide > 24 || Math.abs(wide - tall) > 2) continue;
      loose.push({ x: (l + r + 1) / 2, y: (u + d + 1) / 2 });
    }
  }
  return { x: mid, l: L.x, r: R.x + 1, low: down.end, q1, middle, q3, high: up.end, loose };
}
