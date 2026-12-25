/**
 * Box plots: a box from the lower to the upper quarter, a line across it at the middle, and a line out of each end.
 *
 * Every box in the graph must have all its parts, or the graph isn't a box plot. A box's least and most are the furthest marks drawn for it,
 * a loose dot or the end of its line.
 */
import type { Axis, Box, BoxLot, Boxes, Graph, Mark, Marks, Pt, Shape } from "./types";
import { lum, median, near, uniq } from "./small";

type Edge = 0 | 1 | 2 | 3;

export function boxesOf(M: Marks, F: Box, X: Axis | null, Y: Axis | null, g: Graph): Boxes | null {
  if (!M.bars.length || !M.bits.length) return null;
  for (const vert of [true, false]) {
    const val = vert ? Y : X,
      name = vert ? X : Y;
    if (!val?.fit || val.fit.scale === "date" || !(name?.fit || name?.cats)) continue;
    const found = laid(M, vert);
    if (!found) continue;
    return named(found, M, vert, name, F, g);
  }
  return null;
}

type Found = { s: Shape; at: number; five: [number, number, number, number, number]; dots: number; arms: [number, number]; loose: number[] };

/** Every box with its five places along the scale, or null when any of them lacks a part. What was used is taken out of `M`. */
function laid(M: Marks, vert: boolean): Found[] | null {
  const lo = (vert ? 1 : 0) as Edge,
    hi = (vert ? 3 : 2) as Edge,
    a = (vert ? 0 : 1) as Edge,
    z = (vert ? 2 : 3) as Edge,
    mid = (s: { box: Box }) => (s.box[a] + s.box[z]) / 2,
    far = (s: { box: Box }) => s.box[hi] - s.box[lo],
    wide = (s: { box: Box }) => s.box[z] - s.box[a];
  const across = M.bits.filter((b) => far(b) < 0.15),
    along = M.bits.filter((b) => wide(b) < 0.15),
    dots = M.unexplained.filter((b) => far(b) < 0.05 && wide(b) < 0.05),
    spent = new Set<object>(),
    out: Found[] = [];
  // R fills a box and draws its edge again after the middle line
  const once = M.bars.filter((s, i) => {
    const first = M.bars.findIndex((o) => o.box.every((v, k) => near(v, s.box[k], 0.1)));
    if (first < i) spent.add(s);
    return first === i;
  });
  for (const s of once) {
    const at = mid(s),
      w = wide(s),
      [q1, q3] = [s.box[lo], s.box[hi]];
    const middle = across.filter((b) => near(mid(b), at, 0.4) && near(wide(b), w, 0.06 * w + 0.8) && b.box[lo] > q1 - 0.4 && b.box[lo] < q3 + 0.4);
    if (!middle.length) return null;
    // a cap as wide as the box can stand on its edge; the middle is the one inside, or the thickest
    const inner = middle.filter((b) => b.box[lo] > q1 + 0.4 && b.box[lo] < q3 - 0.4),
      line = inner.length ? inner : middle;
    const spots = uniq(line.map((b) => Math.round(b.box[lo] * 5)));
    if (spots.length > 1) return null;
    const end = (edge: number, out: 1 | -1): number | null => {
      const arm = along.filter((b) => near(mid(b), at, 0.4) && near(out > 0 ? b.box[lo] : b.box[hi], edge, 0.5)),
        tip = arm.length ? (out > 0 ? Math.max(...arm.map((b) => b.box[hi])) : Math.min(...arm.map((b) => b.box[lo]))) : edge;
      // no line out: the furthest reading is the quarter itself, which shows as a cap or a line of no length on the edge
      const caps = across.filter((b) => near(mid(b), at, 0.4) && near(b.box[lo], tip, 0.5) && wide(b) <= w + 0.8 && !line.includes(b)),
        none = dots.filter((b) => near(mid(b), at, 0.4) && near(b.box[lo], edge, 0.5));
      if (!arm.length && !caps.length && !none.length) return null;
      [...arm, ...caps, ...none].forEach((b) => spent.add(b));
      return tip;
    };
    const low = end(q1, -1),
      high = end(q3, 1);
    if (low === null || high === null) return null;
    line.forEach((b) => spent.add(b));
    spent.add(s);
    out.push({ s, at, five: [low, q1, line[0].box[lo], q3, high], dots: 0, arms: [low, high], loose: [] });
  }
  // the loose dots beyond a box's lines
  const beyond = (m: Mark) =>
    out.find((b) => near(m.c[a ? 1 : 0], b.at, 0.5) && (m.c[lo ? 1 : 0] > b.five[4] + 0.3 || m.c[lo ? 1 : 0] < b.five[0] - 0.3));
  const loose = M.marks.map((m) => [m, beyond(m)] as const);
  for (const [m, b] of loose) {
    if (!b) continue;
    spent.add(m);
    b.dots++;
    b.loose.push(m.c[lo ? 1 : 0]);
  }
  const ends = out.map((b) => b.five);
  for (const [m, b] of loose) {
    if (!b) continue;
    const v = m.c[lo ? 1 : 0],
      five = ends[out.indexOf(b)];
    b.five = [Math.min(b.five[0], v), five[1], five[2], five[3], Math.max(b.five[4], v)];
  }
  // one mark in the middle of every box, all alike, is an average or the like; the graph rarely says which
  const inner = M.marks.filter((m) => !spent.has(m)),
    home = inner.map((m) => out.findIndex((b) => near(m.c[a ? 1 : 0], b.at, 0.5) && m.c[lo ? 1 : 0] > b.five[0] && m.c[lo ? 1 : 0] < b.five[4]));
  const alike = uniq(inner.map((m) => [m.shape, m.s.fill, m.s.stroke].join())).length === 1;
  if (out.length > 1 && inner.length === out.length && alike && !home.includes(-1) && uniq(home).length === out.length) {
    inner.forEach((m) => spent.add(m));
    M.notes.push("a mark in each box isn't read");
  }
  // Boxes can be made wider for more readings.
  const widths = out.map((b) => wide(b.s));
  if (Math.min(...widths) < 0.9 * Math.max(...widths)) M.notes.push("the boxes differ in width");
  M.bars = M.bars.filter((s) => !spent.has(s));
  M.bits = M.bits.filter((s) => !spent.has(s));
  M.marks = M.marks.filter((s) => !spent.has(s));
  M.unexplained = M.unexplained.filter((s) => !spent.has(s));
  return out;
}

const colourOf = (s: Shape) => (s.fill && lum(s.fill) < 0.97 ? s.fill : (s.stroke ?? s.fill));

/** The boxes under the names on the axis; two colours under one name are two sets, named by the key. */
function named(found: Found[], M: Marks, vert: boolean, axis: Axis, F: Box, g: Graph): Boxes | null {
  const fail = (m: string) => {
    g.blockers.push(m);
    return null;
  };
  const names = axis.cats ?? axis.ticks.map((t) => ({ name: t.str, pos: t.pos })),
    gap = median(names.slice(1).map((c, i) => Math.abs(c.pos - names[i].pos))) || (vert ? F[2] - F[0] : F[3] - F[1]);
  // numbers under boxes are names: three doses stand evenly apart whatever they are
  axis.cats = names;
  axis.fit = null;
  const all = found.map((b) => {
    const slot = names.reduce((q, k) => (Math.abs(k.pos - b.at) < Math.abs(q.pos - b.at) ? k : q));
    return { ...b, slot, off: b.at - slot.pos };
  });
  const [e0, e1] = vert ? [F[1], F[3]] : [F[0], F[2]];
  if (all.some((b) => b.five[0] < e0 - 0.8 || b.five[4] > e1 + 0.8)) return fail("a box or its line runs off the edge of the axes");
  const alone = uniq(all.map((b) => b.slot)).length === all.length;
  if (alone && all.some((b) => Math.abs(b.off) > 0.12 * gap)) return fail("boxes don't line up with the names on the axis");
  const by = new Map<string | null, typeof all>();
  for (const b of all) {
    const k = alone ? null : colourOf(b.s);
    by.set(k, [...(by.get(k) ?? []), b]);
  }
  for (const [, l] of by) {
    if (uniq(l.map((b) => b.slot)).length < l.length) return fail("two boxes of one colour stand under one name");
    if (!alone && l.length > 1 && l.some((b) => !near(b.off, l[0].off, 0.06 * gap))) return fail("boxes don't line up with the names on the axis");
  }
  const loose = all.reduce((n, b) => n + b.dots, 0);
  if (loose) g.loose = loose;
  const sets: BoxLot[] = [...by].map(([colour, l]) => ({
    kind: "boxes",
    colour,
    fives: l
      .sort((p, q) => p.at - q.at)
      .map((b) => {
        const spot = (v: number): Pt => (vert ? [b.at, v] : [v, b.at]);
        return { k: b.slot.name, at: b.five.map(spot), v: b.five, arms: [spot(b.arms[0]), spot(b.arms[1])], loose: b.loose.map(spot) };
      }),
  }));
  return { vert, series: sets };
}
