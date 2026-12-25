/**
 * Naming a small shape: a circle, a square, a triangle, a cross.
 */
import type { Mark, Pt, Shape } from "./types";
import { cx, cy, near } from "./small";

/** Names a small shape, with the point it marks, or null when it isn't a marker anyone uses. */
export function markerShape(s: Shape): Omit<Mark, "s"> | null {
  const { w, h, pts } = s,
    big = Math.max(w, h),
    c: Pt = [cx(s), cy(s)];
  if (big > 60 || big < 0.4) return null;
  if (!s.closed && !s.fill) return null;
  if (s.curved >= 3) {
    if (near(w, h, 0.06 * big + 0.1) && round(s, c)) return { shape: "circle", c };
    return big < 14 && Math.min(w, h) > 0.4 * big && oval(s, c) ? { shape: "circle", c } : null;
  }
  if (s.curved) return null;
  if (pts.length > 6 && near(w, h, 0.08 * big + 0.1) && round(s, c)) return { shape: "circle", c }; // a many-sided circle
  if (big > 26) return null;
  const P = dedupe(pts);
  if (P.length === 4) {
    if (s.rect) return near(w, h, 0.12 * big + 0.1) ? { shape: "square", c } : null;
    const onSide = P.filter((p) => near(p[0], c[0], 0.08 * big) || near(p[1], c[1], 0.08 * big)).length;
    return onSide === 4 ? { shape: "diamond", c } : null;
  }
  if (P.length === 3) {
    const flatEdge = (
      [
        [1, 0],
        [0, 1],
      ] as const
    )
      .flatMap(([a, k]) =>
        [0, 1, 2].map((i) => {
          const p = P[i],
            q = P[(i + 1) % 3],
            r = P[(i + 2) % 3];
          return near(p[a], q[a], 0.03 * big + 0.03) && near(r[k], (p[k] + q[k]) / 2, 0.05 * big + 0.03);
        }),
      )
      .some(Boolean);
    if (!flatEdge) return null;
    const sides = P.map((p, i) => Math.hypot(p[0] - P[(i + 1) % 3][0], p[1] - P[(i + 1) % 3][1])),
      eq = near(Math.min(...sides), Math.max(...sides), 0.03 * big);
    return { shape: "triangle", c: eq ? [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3] : c };
  }
  if ([8, 10, 12].includes(P.length) && near(w, h, 0.12 * big + 0.1))
    return { shape: "star or cross", c: P.length === 10 ? [P.reduce((a, p) => a + p[0], 0) / 10, P.reduce((a, p) => a + p[1], 0) / 10] : c };
  return null;
}
/** A plain stroke: two ends, or a straight run in a few pieces, as the line beside a word in a key often is. */
export const isStroke = (s: Shape) => s.pts.length === 2 || (!s.closed && !s.curved && s.pts.length <= 5 && Math.min(s.w, s.h) < 0.2);
const dedupe = (p: Pt[]) =>
  p.filter((q, i) => {
    const o = p[(i + 1) % p.length];
    return Math.hypot(q[0] - o[0], q[1] - o[1]) > 0.02;
  });
/** A circle stretched when the page was laid out. */
function oval(s: Shape, c: Pt) {
  const a = s.w / 2,
    b = s.h / 2;
  return s.pts.every((p) => near(Math.hypot((p[0] - c[0]) / a, (p[1] - c[1]) / b), 1, 0.06));
}
function round(s: Shape, c: Pt) {
  const r = s.pts.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])),
    m = Math.max(...r);
  return Math.min(...r) > 0.9 * m;
}
/** Which cross two strokes make. */
export const crossShape = (ks: Shape[]) => (ks.some((k) => k.w < 0.15 || k.h < 0.15) ? "plus" : "cross");
