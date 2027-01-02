/**
 * The boxes on a page that could be a plot area: clips, rectangles, sets of grid lines and axis lines.
 */
import type { Box, Frame, Seg, Segs, Shape, Shapes } from "./types";
import { boxOf, clusters, median, near } from "./small";

/** Level and upright strokes, thin filled boxes among them. */
export function segsOf(shapes: Shape[]): Segs {
  const v: Seg[] = [],
    h: Seg[] = [];
  const add = (x0: number, y0: number, x1: number, y1: number, s: Shape) => {
    const o = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), s };
    if (near(x0, x1, 0.15) && o.y1 - o.y0 > 0.8) v.push({ ...o, at: (x0 + x1) / 2, len: o.y1 - o.y0 });
    else if (near(y0, y1, 0.15) && o.x1 - o.x0 > 0.8) h.push({ ...o, at: (y0 + y1) / 2, len: o.x1 - o.x0 });
  };
  for (const s of shapes) {
    if (s.pts.length === 2 && s.stroke) add(...s.pts[0], ...s.pts[1], s);
    else if (s.rect && s.fill && Math.min(s.w, s.h) < 1.6 && Math.max(s.w, s.h) > 2.5) {
      // a thin filled rectangle used as a line
      const cx = (s.box[0] + s.box[2]) / 2,
        cy = (s.box[1] + s.box[3]) / 2;
      if (s.w < s.h) add(cx, s.box[1], cx, s.box[3], s);
      else add(s.box[0], cy, s.box[2], cy, s);
    } else if (!s.closed && s.stroke && s.pts.length <= 5 && s.w > 40 && s.h > 40 && !s.curved)
      // an L or U drawn in one go
      for (let i = 1; i < s.pts.length; i++) add(...s.pts[i - 1], ...s.pts[i], s);
  }
  return { v, h };
}
export function framesOf(sh: Shapes, segs: Segs, page: { w: number; h: number }): Frame[] {
  const out: Frame[] = [],
    W = page.w,
    H = page.h;
  const push = (b: Box, why: string) => {
    if (b[2] - b[0] < 36 || b[3] - b[1] < 36) return;
    const f = out.find((o) => o.box.every((v, i) => near(v, b[i], 1.2)));
    if (f) {
      f.why.add(why);
      return;
    }
    out.push({ box: b, why: new Set([why]) });
  };
  for (const c of sh.clips) if (!(c[2] - c[0] > 0.97 * W && c[3] - c[1] > 0.97 * H)) push(c, "clip");
  for (const s of sh.shapes) if (s.rect && s.w > 36 && s.h > 36 && !(s.w > 0.97 * W && s.h > 0.97 * H)) push(s.box, "rect");
  const fam = (list: Seg[], lo: "x0" | "y0", hi: "x1" | "y1") => {
    const m = new Map<string, Seg[]>();
    for (const s of list)
      if (s.len > 36) {
        const k = Math.round(s[lo]) + ":" + Math.round(s[hi]);
        if (!m.has(k)) m.set(k, []);
        m.get(k)!.push(s);
      }
    return [...m.values()].filter(
      (g) =>
        clusters(
          g.map((q) => q.at),
          0.5,
        ).length >= 3,
    );
  };
  const hs = fam(segs.h, "x0", "x1"),
    vs = fam(segs.v, "y0", "y1");
  const span = (g: Seg[]) => [Math.min(...g.map((q) => q.at)), Math.max(...g.map((q) => q.at))];
  for (const g of hs) {
    const [a, b] = span(g),
      x0 = median(g.map((q) => q.x0)),
      x1 = median(g.map((q) => q.x1));
    const axis = segs.v.filter((q) => q.len > 36 && q.at > x0 - 1.5 && q.at < x1 + 1.5 && q.y0 < a + 1.5 && q.y1 > b - 1.5 && q.len < (b - a) * 1.5);
    push([x0, Math.min(a, ...axis.map((q) => q.y0)), x1, Math.max(b, ...axis.map((q) => q.y1))], "grid");
  }
  for (const g of vs) {
    const [a, b] = span(g),
      y0 = median(g.map((q) => q.y0)),
      y1 = median(g.map((q) => q.y1));
    const axis = segs.h.filter((q) => q.len > 36 && q.at > y0 - 1.5 && q.at < y1 + 1.5 && q.x0 < a + 1.5 && q.x1 > b - 1.5 && q.len < (b - a) * 1.5);
    push([Math.min(a, ...axis.map((q) => q.x0)), y0, Math.max(b, ...axis.map((q) => q.x1)), y1], "grid");
  }
  const LV = segs.v.filter((q) => q.len > 36).slice(0, 400),
    LH = segs.h.filter((q) => q.len > 36).slice(0, 400);
  if (LV.length * LH.length < 40000)
    for (const a of LV)
      for (const b of LH)
        if ((near(a.at, b.x0, 18) || near(a.at, b.x1, 18)) && (near(b.at, a.y0, 18) || near(b.at, a.y1, 18)))
          push([Math.min(a.at, b.x0), Math.min(b.at, a.y0), Math.max(b.x1, a.at), Math.max(a.y1, b.at)], "spines");
  // one axis line with ticks and nothing else (R's barplot and hist): the box is the line by whatever is drawn beside it
  const spines = [...LV.map((s) => ({ ...s, vert: true })), ...LH.map((s) => ({ ...s, vert: false }))];
  for (const s of spines) {
    const t = (s.vert ? segs.h : segs.v).filter(
      (q) =>
        q.len < 14 &&
        q.at > (s.vert ? s.y0 : s.x0) - 0.6 &&
        q.at < (s.vert ? s.y1 : s.x1) + 0.6 &&
        (s.vert ? q.x0 < s.at + 0.6 && q.x1 > s.at - 0.6 : q.y0 < s.at + 0.6 && q.y1 > s.at - 0.6),
    );
    if (
      clusters(
        t.map((q) => q.at),
        0.5,
      ).length < 3
    )
      continue;
    const near2 = sh.shapes.filter(
      (q) =>
        (q.w > 3 || q.h > 3) &&
        q.pts.length > 2 &&
        (s.vert
          ? q.box[0] > s.at - 1 && q.box[1] > s.y0 - 0.15 * s.len && q.box[3] < s.y1 + 0.3 * s.len
          : q.box[1] > s.at - 1 && q.box[0] > s.x0 - 0.15 * s.len && q.box[2] < s.x1 + 0.3 * s.len),
    );
    if (!near2.length) continue;
    const b = boxOf(
      near2.flatMap((q) => [
        [q.box[0], q.box[1]],
        [q.box[2], q.box[3]],
      ]),
    );
    push(
      s.vert
        ? [Math.min(b[0], s.at), Math.min(s.y0, b[1]), b[2], Math.max(s.y1, b[3])]
        : [Math.min(s.x0, b[0]), Math.min(b[1], s.at), Math.max(s.x1, b[2]), b[3]],
      "axis line",
    );
  }
  return out;
}
