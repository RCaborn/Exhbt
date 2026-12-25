/**
 * Upright and sideways bars: plain, grouped, stacked, and the touching ones of a histogram.
 */
import type { Axis, BarMid, Bars, Box, Fit, Graph, Reader, Shape } from "./types";
import { clusters, cut, cx, cy, lum, median, near, sig, uniq } from "./small";

export function barsOf(bars: Shape[], F: Box, X: Axis | null, Y: Axis | null, vx: Reader | null, vy: Reader | null, g: Graph): Bars | null {
  const [X0, Y0, X1, Y1] = F,
    W = X1 - X0,
    H = Y1 - Y0;
  const real = bars.filter((b) => {
    // full-height or full-width bands behind the graph
    if (b.fa < 0.6 && (b.h > 0.97 * H || b.w > 0.97 * W)) {
      g.notes.push("a shaded band behind the graph isn't read");
      return false;
    }
    return true;
  });
  if (!real.length) return null;
  const seen = real.map((b) => cut(b.box, F));
  if (seen.every((b) => b[2] - b[0] > 0.97 * W) || seen.every((b) => b[3] - b[1] > 0.97 * H)) {
    g.blockers.push("boxes run right across the graph, so they aren't bars");
    return null;
  }
  const fail = (m: string) => {
    g.blockers.push(m);
    return null;
  };
  // stacked bars: chains of touching boxes with the same sides
  const cols = (vert: boolean) => {
    const m = new Map<string, Shape[]>();
    for (const b of real) {
      const k = vert ? Math.round(b.box[0] * 4) + ":" + Math.round(b.box[2] * 4) : Math.round(b.box[1] * 4) + ":" + Math.round(b.box[3] * 4);
      const kk =
        [...m.keys()].find((q) => {
          const [a, c] = q.split(":").map(Number),
            [d, e] = k.split(":").map(Number);
          return near(a, d, 1) && near(c, e, 1);
        }) ?? k;
      if (!m.has(kk)) m.set(kk, []);
      m.get(kk)!.push(b);
    }
    return [...m.values()];
  };
  const view = (vert: boolean) => {
    const lo = vert ? 1 : 0,
      hi = vert ? 3 : 2,
      val = vert ? Y : X,
      name = vert ? X : Y;
    if (!val?.fit || val.fit.scale === "date" || !(name?.fit || name?.cats)) return null;
    const zero = val.fit.scale === "linear" ? (0 - (val.fit.add ?? 0) - val.fit.c) / val.fit.k : null;
    const groups = cols(vert),
      stacked = groups.some((c) => c.length > 1);
    const edges = real.flatMap((b) => [b.box[lo], b.box[hi]]);
    const c = clusters(edges, 0.25),
      maxN = c[0].n;
    // the base: the edge most bars share; prefer nought when it's as common
    const base = c
      .filter((k) => k.n >= Math.min(maxN, groups.length) * 0.999)
      .sort((a, b) => (zero == null ? 0 : Math.abs(a.v - zero) - Math.abs(b.v - zero)))[0].v;
    const onBase = groups.filter((q) => q.some((b) => near(b.box[lo], base, 0.4) || near(b.box[hi], base, 0.4))).length / groups.length;
    const widths = groups.map((q) => (vert ? q[0].w : q[0].h)),
      even = Math.max(...widths) - Math.min(...widths) < 0.06 * Math.max(...widths) + 0.3;
    return { vert, lo, hi, base, zero, groups, stacked, onBase, even, val, name };
  };
  const vs = [view(true), view(false)].flatMap((v) => (v && v.onBase === 1 ? [v] : []));
  if (!vs.length) return fail("boxes in the graph don't share a starting line, so they aren't plain bars");
  let v = vs[0];
  if (vs.length === 2) {
    const s = (q: (typeof vs)[number]) =>
      (q.name.cats && !q.name.fit ? 4 : 0) +
      (q.even ? 2 : 0) +
      (q.zero != null && near(q.base, q.zero, 0.6) ? 2 : 0) +
      (q.vert ? 0.1 : 0) -
      (q.stacked ? 1 : 0);
    if (Math.abs(s(vs[0]) - s(vs[1])) < 0.5) return fail("the boxes could be upright or sideways bars");
    v = s(vs[0]) > s(vs[1]) ? vs[0] : vs[1];
  }
  const { vert, lo, hi, base, zero, groups, val, name } = v,
    read = (vert ? vy : vx) as (p: number) => number,
    f0 = vert ? Y0 : X0,
    f1 = vert ? Y1 : X1;
  // a table of coloured tiles stacks too: every box the same height, filling the plot
  if (v.stacked && real.length > 8) {
    const hs = real.map((b) => (vert ? b.h : b.w));
    if (Math.max(...hs) - Math.min(...hs) < 0.02 * Math.max(...hs) + 0.1) return fail("a grid of coloured tiles; its values are in the colours");
  }
  type Part = { b: Shape; from: number; to: number; level: number; mid: number; a: number; z: number; slot?: { name: string; pos: number } };
  const parts: Part[] = [],
    mids: BarMid[] = [];
  let gap0 = false,
    over = false;
  for (const q of groups) {
    const up = q.filter((b) => (b.box[lo] + b.box[hi]) / 2 >= base).sort((a, b) => a.box[lo] - b.box[lo]),
      dn = q.filter((b) => !up.includes(b)).sort((a, b) => b.box[hi] - a.box[hi]);
    for (const [list, s, e] of [
      [up, lo, hi],
      [dn, hi, lo],
    ] as const) {
      let at = base;
      list.forEach((b, i) => {
        if (!near(b.box[s], at, 0.45)) {
          if (i && list.every((o) => near(o.box[s], base, 0.45))) over = true;
          else gap0 = true;
        }
        parts.push({
          b,
          from: b.box[s],
          to: b.box[e],
          level: i,
          mid: vert ? cx(b) : cy(b),
          a: vert ? b.box[0] : b.box[1],
          z: vert ? b.box[2] : b.box[3],
        });
        at = b.box[e];
      });
    }
  }
  if (gap0) return fail("some boxes float, so they aren't plain bars");
  if (over) return fail("bars are drawn on top of one another");
  const cutOff = parts.filter((p) => p.to > f1 + 0.8 || p.to < f0 - 0.8);
  if (cutOff.length) return fail(`${cutOff.length} ${cutOff.length > 1 ? "bars run" : "bar runs"} off the edge of the axes`);
  const bv = read(base),
    range = Math.abs(read(f1) - read(f0));
  if (val.fit!.scale === "linear" && Math.abs(bv) > 0.01 * range) {
    // pieces that add up start at nought; tiles stand anywhere, and the ones at the edge are often cut
    if (v.stacked) return fail("stacked pieces that don't start at nought");
    if (near(base, f0, 1)) g.notes.push(`the bars start at ${sig(bv, 4)}, so their lengths can't be compared`);
    else return fail(`the bars start at ${sig(bv, 4)}, which is neither nought nor the edge of the graph`);
  } else if (zero != null && read(f0) > 0.01 * range && val.fit!.scale === "linear")
    g.notes.push(`the axis starts at ${sig(read(f0), 4)}, so the bars' lengths can't be compared`);
  // colours -> series
  const col = (b: Shape) => (b.fill && lum(b.fill) < 0.995 ? b.fill : (b.stroke ?? b.fill));
  const by = new Map<string | null | undefined, Part[]>();
  for (const p of parts) {
    const k = col(p.b);
    if (!by.has(k)) by.set(k, []);
    by.get(k)!.push(p);
  }
  let sets = [...by.entries()];
  const slot = (p: Part) => {
    if (name.cats && !name.fit) return name.cats.reduce((b, k) => (Math.abs(k.pos - p.mid) < Math.abs(b.pos - p.mid) ? k : b));
    return null;
  };
  // one bar per place in many colours is one set, coloured in
  if (sets.length > 1 && !v.stacked) {
    const sp = clusters(
        parts.map((p) => p.mid),
        0.3,
      ),
      names = name.cats && !name.fit ? parts.map((p) => slot(p)!.name) : null;
    const alone = names
      ? uniq(names).length === parts.length && parts.every((p) => near(p.mid, slot(p)!.pos, Math.max(1.2, 0.08 * (p.z - p.a))))
      : sp.length === parts.length && sets.every(([, l]) => l.length === 1);
    if (alone) {
      sets = [[null, parts]];
      g.notes.push("bars have different colours but are read as one set");
    }
  }
  // touching bars on a number axis are a histogram
  const sorted = [...parts].sort((a, b) => a.a - b.a),
    touch = sorted.slice(1).filter((p, i) => near(p.a, sorted[i].z, 0.02 * (p.z - p.a) + 0.15)).length;
  const hist = !!name.fit && sets.length === 1 && !v.stacked && parts.length > 2 && touch >= 0.6 * (parts.length - 1);
  if (name.fit && sets.length > 1 && !hist && !v.stacked) {
    // grouped bars round a number: use the group's middle
    const labels = name.ticks,
      gap = median(labels.slice(1).map((t, i) => Math.abs(t.pos - labels[i].pos)));
    name.cats = labels.map((t) => ({ name: t.str, pos: t.pos }));
    name.gapUsed = gap;
  }
  const useCats = name.cats && (!name.fit || name.gapUsed) && !hist;
  if (useCats) {
    const per = new Map<NonNullable<Part["slot"]>, Part[]>();
    for (const p of parts) {
      p.slot = name.cats!.reduce((b, k) => (Math.abs(k.pos - p.mid) < Math.abs(b.pos - p.mid) ? k : b));
      if (!per.has(p.slot)) per.set(p.slot, []);
      per.get(p.slot)!.push(p);
    }
    const gap = median(name.cats!.slice(1).map((c, i) => Math.abs(c.pos - name.cats![i].pos))),
      full = Math.max(...[...per.values()].map((l) => l.length));
    for (const [s, l] of per) {
      const m = (Math.min(...l.map((p) => p.a)) + Math.max(...l.map((p) => p.z))) / 2;
      if (l.length === full && Math.abs(m - s!.pos) > 0.12 * gap) return fail("bars don't line up with the names on the axis");
      if (Math.max(...l.map((p) => p.z)) - Math.min(...l.map((p) => p.a)) > gap * 1.05) return fail("there are more bars than names on the axis");
    }
    for (const [, l] of sets) {
      const n = l.map((p) => p.slot!.name);
      if (uniq(n).length !== n.length) return fail("a set has two bars under one name");
    }
    if (per.size < name.cats!.length)
      g.notes.push(`${name.cats!.length - per.size} of the names on the axis ${name.cats!.length - per.size > 1 ? "have" : "has"} no bar`);
  }
  const rn = name.fit ? (vert ? vx : vy) : null;
  const series = sets.map(([c, l]) => ({
    kind: "bars",
    colour: c,
    out: l
      .sort((a, b) => a.mid - b.mid)
      .map((p) => {
        const m = { vert, at: p.mid, end: p.to };
        if (!v.stacked) mids.push(m);
        return {
          k: useCats ? p.slot!.name : rn!(p.mid),
          a: rn ? rn(p.a) : null,
          b: rn ? rn(p.z) : null,
          v: p.level || v.stacked ? read(p.to) - read(p.from) : near(p.to, base, 0.02) && val.fit!.scale === "linear" ? bv : read(p.to),
          m,
        };
      }),
  }));
  if (name.fit && parts.length < 3 && !hist && uniq(parts.map((p) => col(p.b))).length > 1) return fail("too few boxes to be sure they're bars");
  if (v.stacked && val.fit!.scale === "log") return fail("stacked bars on a log axis");
  g.base = bv;
  if (v.stacked) g.pieces = true;
  if (v.stacked) g.notes.push("stacked bars: each value is the length of its own piece");
  return { series, hist, vert, mids, basePx: base };
}
