import { r1 } from "./kit";
import type { Layer, Shade } from "@/components/graphs/draw/scene";
import type { Scene } from "./types";

/**
 * Bundles of threads between named boxes: what an arrow is made of here. One thread stands for the same amount everywhere on the picture, so a thick
 * arrow is a strong one, and the dark threads can be followed from the first box to the last.
 */
export type Pt = { x: number; y: number };
/** A place along the way of cause (`u`) and across it (`v`): left to right on a laptop, top to bottom where the picture stands upright. */
export type Turn = (u: number, v: number) => Pt;
export const across: Turn = (u, v) => ({ x: u, y: v }),
  upright: Turn = (u, v) => ({ x: v, y: u });
const at = (p: Pt): string => `${r1(p.x)} ${r1(p.y)}`;

/** One thread through a row of stations, level at each of them. */
export function run(T: Turn, S: readonly { u: number; v: number }[]): string {
  let d = `M${at(T(S[0]!.u, S[0]!.v))}`;
  for (let k = 1; k < S.length; k++) {
    const a = S[k - 1]!,
      b = S[k]!,
      m = (b.u - a.u) * 0.5;
    d += Math.abs(a.v - b.v) < 0.05 ? `L${at(T(b.u, b.v))}` : `C${at(T(a.u + m, a.v))} ${at(T(b.u - m, b.v))} ${at(T(b.u, b.v))}`;
  }
  return d;
}
/** How far short of its box thread `j` of `n` ends, so that the whole bundle comes to a point. */
export const point = (j: number, n: number, pitch: number, deep = 11): number =>
  n < 2 ? 0 : (Math.abs(j - (n - 1) / 2) / ((n - 1) / 2)) * Math.min(deep, ((n - 1) / 2) * pitch * 0.8);
/** The head of an arrow: two strokes back from its point, a little wider than the bundle. */
export function head(T: Turn, u: number, v: number, half: number, deep = 11): string {
  const w = half + 4.5,
    k = Math.min(deep + 3, w * 0.95);
  return `M${at(T(u - k, v - w))}L${at(T(u, v))}L${at(T(u - k, v + w))}`;
}
/** Threads of one shade as one path, whole or broken into dashes where the thing itself is in doubt. */
export const threads = (s: Scene, layer: Layer, shade: Shade, d: string, width: number, broken = false): void => {
  if (d) s.add(layer, `<path class="gx-l gx-fine gx-s-${shade}${broken ? " gx-gap" : ""}" style="--w:${r1(width)}px" d="${d}"/>`);
};
/** An outlined box with round corners, the page showing inside it. */
export function box(s: Scene, layer: Layer, b: { x: number; y: number; w: number; h: number }, strong = false): void {
  const r = Math.min(10, b.h / 2, b.w / 2),
    d = `M${r1(b.x + r)} ${r1(b.y)}H${r1(b.x + b.w - r)}Q${r1(b.x + b.w)} ${r1(b.y)} ${r1(b.x + b.w)} ${r1(b.y + r)}V${r1(b.y + b.h - r)}Q${r1(b.x + b.w)} ${r1(b.y + b.h)} ${r1(b.x + b.w - r)} ${r1(b.y + b.h)}H${r1(b.x + r)}Q${r1(b.x)} ${r1(b.y + b.h)} ${r1(b.x)} ${r1(b.y + b.h - r)}V${r1(b.y + r)}Q${r1(b.x)} ${r1(b.y)} ${r1(b.x + r)} ${r1(b.y)}Z`;
  s.add(layer, `<path class="gx-open${strong ? " gx-l" : ""}" d="${d}"/>`);
}
/** The smallest round amount for one thread that keeps the busiest side of any box to `most` threads. */
export function perThread(top: number, most: number): number {
  if (!(top > 0)) return 1;
  const raw = top / most,
    p = 10 ** Math.floor(Math.log10(raw) + 1e-9);
  for (const k of [1, 2, 5, 10]) if (k * p >= raw * (1 - 1e-9)) return Number((k * p).toPrecision(3));
  return 10 * p;
}
/** The page showing through, where a number stands in its own arrow. */
export const patch = (s: Scene, layer: Layer, b: { x: number; y: number; w: number; h: number }): void =>
  s.add(layer, `<path class="gx-fill gx-under" d="M${r1(b.x)} ${r1(b.y)}H${r1(b.x + b.w)}V${r1(b.y + b.h)}H${r1(b.x)}Z"/>`);
/** The point a share of the way along a run, as `run` draws it. */
export function slot(T: Turn, S: readonly { u: number; v: number }[], t: number): Pt {
  const a = S[0]!,
    b = S.at(-1)!,
    u = a.u + (b.u - a.u) * t,
    k = Math.max(
      1,
      S.findIndex((q) => q.u >= u),
    ),
    p = S[k - 1]!,
    n = S[k]!,
    w = n.u - p.u || 1;
  if (Math.abs(p.v - n.v) < 0.05) return T(u, p.v);
  // The curve's place along the way isn't even in its own measure, so it is looked for.
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 20; i++) {
    const m = (lo + hi) / 2,
      x = p.u + w * (1.5 * m * (1 - m) ** 2 + 1.5 * m * m * (1 - m) + m ** 3);
    if (x < u) lo = m;
    else hi = m;
  }
  const m = (lo + hi) / 2;
  return T(u, p.v + (n.v - p.v) * (3 * m * m * (1 - m) + m ** 3));
}
