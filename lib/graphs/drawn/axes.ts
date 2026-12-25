/**
 * The labels on each side of a box, the ticks they stand at, and whether they are numbers, dates or names.
 */
import type { Axis, Box, Run, Segs, Sides } from "./types";
import { MINUS, parseDate, parseNumber } from "./labels";
import { fitScale } from "./scales";
import { clusters, median, near, overlap, uniq } from "./small";

/**
 * One side of a box. Works in "along" (the axis's own direction) and "away" (distance out from the box).
 * Returns { ticks:[{pos,str}], fit, from: "tick marks"|"grid lines"|"labels", cats } or null.
 */
export function sideOf(box: Box, side: keyof Sides, runs: Run[], segs: Segs): Axis | null {
  const isX = side === "bottom" || side === "top",
    lo = isX ? box[0] : box[1],
    hi = isX ? box[2] : box[3],
    size = hi - lo;
  const edge = side === "bottom" ? box[1] : side === "top" ? box[3] : side === "left" ? box[0] : box[2],
    out = side === "bottom" || side === "left" ? -1 : 1;
  const away = (p: number[]) => ((isX ? p[1] : p[0]) - edge) * out,
    al = (p: number[]) => (isX ? p[0] : p[1]);
  type Label = { r: Run; str: string; nearEdge: number; farEdge: number; slanted: boolean; at: number };
  const cand: Label[] = [],
    past: Pick<Label, "r" | "nearEdge" | "at">[] = [];
  for (const r of runs) {
    const c = [
        [r.box[0], r.box[1]],
        [r.box[2], r.box[3]],
      ],
      a = c.map(away),
      nearEdge = Math.min(...a),
      farEdge = Math.max(...a);
    if (nearEdge < -3 || nearEdge > 62) continue;
    const slanted = !r.flat && !r.upright;
    if (parseNumber(r.str) && !slanted) past.push({ r, nearEdge, at: al(r.mid) });
    const pts = isX ? (slanted ? [away(r.start) < away(r.end) ? r.start : r.end, r.mid] : [r.mid]) : [r.mid];
    if (al(pts[0]) < lo - 8 || al(pts[0]) > hi + 8) continue;
    cand.push({ r, str: r.str, nearEdge, farEdge, slanted, at: al(pts[0]) });
  }
  if (cand.length < 2) return null;
  // the row or column nearest the box
  const rows: Label[][] = [];
  for (const c of cand.sort((a, b) => a.nearEdge - b.nearEdge)) {
    const row = rows.find(
      (q) =>
        (isX && c.r.flat && q[0].r.flat
          ? near(q[0].r.y, c.r.y, 1.2)
          : isX
            ? near(q[0].nearEdge, c.nearEdge, 2.5)
            : near(q[0].nearEdge, c.nearEdge, 2.5) || near(q[0].r.mid[0], c.r.mid[0], 1.5)) &&
        near(q[0].r.fs, c.r.fs, 0.6) &&
        q[0].slanted === c.slanted,
    );
    if (row) row.push(c);
    else rows.push([c]);
  }
  const long = segsAlong(segs, isX, edge, out, lo, hi);
  const tries: Axis[] = [];
  for (const row of rows.slice(0, 5)) {
    if (row.length < 2) continue;
    row.sort((a, b) => a.at - b.at);
    const numeric = row.every((c) => parseNumber(c.str)),
      dated = !numeric && row.every((c) => Object.keys(parseDate(c.str)).length);
    const res: Omit<Axis, "ticks"> & { ticks: Axis["ticks"] | null } = {
      row,
      numeric,
      dated,
      cats: null,
      fit: null,
      from: null,
      ticks: null,
      runs: row.map((c) => c.r),
    };
    for (const [from, marks] of [
      ["tick marks", long.ticks],
      ["grid lines", long.grid],
    ] as const) {
      if (marks.length < row.length) continue;
      const t = row
        .map((c) => {
          const tol = Math.max(2.2, 0.32 * c.r.fs) * (c.slanted ? 2 : 1);
          const m = marks.reduce((b, q) => (Math.abs(q - c.at) < Math.abs(b - c.at) ? q : b), Infinity);
          return Math.abs(m - c.at) <= tol ? [{ pos: m, str: c.str }] : [];
        })
        .flat();
      if (t.length < row.length || uniq(t.map((q) => q.pos)).length !== t.length) continue;
      res.from = from;
      res.ticks = t;
      break;
    }
    if (!res.ticks) {
      res.from = "labels";
      res.ticks = row.map((c) => ({ pos: c.at, str: c.str }));
    }
    if ((numeric || dated) && row.length >= 3) {
      const tol = res.from === "labels" ? Math.max(0.8, 0.004 * size) : Math.max(0.3, 0.0015 * size);
      res.fit = fitScale(res.ticks, tol);
      if (!res.fit) res.misfit = true;
      if (numeric && res.fit && res.from === "tick marks" && long.long.length > 1) {
        const at = res.ticks.map((q) => q.pos),
          isLong = (p: number) => long.long.some((q) => near(p, q, 0.3));
        res.between = !at.some(isLong) && Math.abs(long.long.length - at.length) < 2;
      }
      if (numeric && res.fit?.scale === "linear") {
        const { k, c, unit } = res.fit,
          step = Math.abs(res.ticks[1]!.pos - res.ticks[0]!.pos);
        res.beyond = past.some(
          (q) =>
            (q.at < lo - 8 || q.at > hi + 8) &&
            (q.at < lo - step * 1.6 ? false : q.at < hi + step * 1.6) &&
            near(q.r.fs, row[0]!.r.fs, 0.3) &&
            (isX
              ? near(q.r.y, row[0]!.r.y, 1.2)
              : near(q.nearEdge, row[0]!.nearEdge, 2.5) || near(q.r.box[2], row[0]!.r.box[2], 1.5) || near(q.r.mid[0], row[0]!.r.mid[0], 1.5)) &&
            parseNumber(q.r.str)!.unit === (unit ?? "") &&
            Math.abs((parseNumber(q.r.str)!.v - c) / k - q.at) < 0.02 * step + 0.6,
        );
      }
    }
    if (!res.fit) {
      // names: evenly spaced labels (lines under the first are part of the same name)
      const names = row.map((c) => {
        let s = c.str;
        for (const o of rows)
          if (o !== row)
            for (const q of o)
              if (
                isX &&
                q.r.flat &&
                c.r.flat &&
                near(q.r.mid[0], c.r.mid[0], 1.5) &&
                q.nearEdge > c.nearEdge &&
                near(q.r.fs, c.r.fs, 0.03 * c.r.fs) &&
                q.nearEdge - c.nearEdge < 1.4 * c.r.fs &&
                o.length <= row.length
              )
                s += " " + q.str;
        return s;
      });
      const at = res.ticks.map((q) => q.pos),
        gaps = at.slice(1).map((v, i) => v - at[i]),
        gm = median(gaps);
      if (uniq(names).length === names.length && gaps.every((g) => near(g, gm, Math.max(1.5, 0.03 * gm))))
        res.cats = names.map((s, i) => ({ name: s, pos: at[i] }));
    }
    res.marks = long.ticks.length;
    res.grid = long.grid.length;
    res.touch = long.ticks;
    res.own = long.own;
    tries.push({ ...res, ticks: res.ticks });
  }
  if (!tries.length) return null;
  const score = (t: Axis) =>
    (t.fit ? 10 : 0) +
    (t.fit && t.from !== "labels" ? 5 : 0) +
    (t.cats && !t.fit ? 4 : 0) +
    (t.from !== "labels" ? 2 : 0) -
    tries.indexOf(t) * 1.1 +
    Math.min(t.row.length, 6) * 0.2;
  const best = tries.sort((a, b) => score(b) - score(a))[0];
  best.side = side;
  return best;
}
/** Tick marks touching an edge and grid lines crossing the box, as positions along the edge. */
export function segsAlong(segs: Segs, isX: boolean, edge: number, out: number, lo: number, hi: number) {
  const list = isX ? segs.v : segs.h,
    a0 = isX ? ("y0" as const) : ("x0" as const),
    a1 = isX ? ("y1" as const) : ("x1" as const),
    t: number[] = [],
    g: number[] = [];
  let on = 0;
  const lens: { at: number; len: number }[] = [];
  for (const s of list) {
    if (s.at < lo - 1.5 || s.at > hi + 1.5) continue;
    const near1 = Math.min(Math.abs(s[a0] - edge), Math.abs(s[a1] - edge));
    if (s.len < 14 && near1 < 0.6) on++;
    if (s.len < 14 && (near1 < 1.5 || (((s[a0] + s[a1]) / 2 - edge) * out > 0 && ((s[a0] + s[a1]) / 2 - edge) * out < 26))) {
      t.push(s.at);
      lens.push(s);
    } else if (s.len >= 36 && s[a0] <= edge + 2 && s[a1] >= edge - 2) g.push(s.at);
  }
  const u = (a: number[]) =>
    clusters(a, 0.12)
      .map((c) => c.v)
      .sort((p, q) => p - q);
  // where an axis has marks of two lengths, the long ones
  const top = Math.max(0, ...lens.map((q) => q.len)),
    long = lens.filter((q) => q.len > 0.8 * top),
    two = lens.some((q) => q.len < 0.67 * top);
  return { ticks: u(t), grid: u(g), own: on >= 3, long: two ? u(long.map((q) => q.at)) : [] };
}

/** 1e6, ×10^3 or +2.5e3 printed at the end of an axis changes every tick. */
export type Offset = { run: Run; mult?: number; odd?: string; word?: string };
export function offsetOf(box: Box, isX: boolean, runs: Run[], taken: Set<Run>): Offset | null {
  for (const r of runs) {
    if (taken.has(r) || !r.flat) continue;
    const okPlace = isX
      ? r.box[2] > box[2] - 60 && r.box[0] < box[2] + 30 && r.box[3] < box[1] && r.box[3] > box[1] - 45
      : r.box[0] > box[0] - 45 && r.box[0] < box[0] + 40 && r.box[1] > box[3] - 2 && r.box[1] < box[3] + 22;
    if (!okPlace) continue;
    const s = r.str.replace(MINUS, "-").replace(/\s/g, "");
    let m;
    if ((m = s.match(/^[×x]?1e([+-]?\d+)$/)) || (m = s.match(/^[×x]10\^([+-]?\d+)$/))) return { mult: 10 ** +m[1], run: r };
    if ((m = s.match(/^[·⋅∙•*]10\^\{?([+-]?\d+)\}?$/))) return { mult: 10 ** +m[1], run: r };
    if (/^[·⋅∙•*×]./.test(s)) return { odd: r.str, run: r };
    if (/^[×x]?1e[+-]?\d+[+-]/.test(s) || /^[+-]\d[\d.]*(e[+-]?\d+)?$/.test(s) || /^[×x]10/.test(s)) return { odd: r.str, run: r };
    if (/^\(?[×x]?\s?(thousands?|millions?|billions?)\)?$/i.test(r.str)) return { word: r.str, run: r };
  }
  return null;
}
/** Which side's labels to use. Numbers on the usual side that don't fit are never swapped for the far side's. */
export function pick(s: Sides): { X: Axis | null; Y: Axis | null } {
  const ok = (a: Axis | null) => a && (a.fit || a.cats),
    odd = (a: Axis | null) => a?.misfit && a.from !== "labels";
  const one = (a: Axis | null, b: Axis | null) =>
    ok(a) && !(a!.cats && !a!.fit && a!.misfit && b?.fit) ? a : ok(b) && b!.fit && !odd(a) ? b : (a ?? null);
  return { X: one(s.bottom, s.top), Y: one(s.left, s.right) };
}
/** Labels between two graphs belong to the nearer one. */
export function sortOut(cands: { box: Box; s: Sides; X: Axis | null; Y: Axis | null }[]) {
  const every = ["left", "right", "top", "bottom"] as const;
  const owners = new Map<Run, { d: number; side: string; box: Box; own?: boolean }>(),
    gap = (c: { box: Box }, side: string, rs: Run[]) =>
      Math.min(
        ...rs.map((r) =>
          side === "left"
            ? c.box[0] - r.box[2]
            : side === "right"
              ? r.box[0] - c.box[2]
              : side === "bottom"
                ? c.box[1] - r.box[3]
                : r.box[1] - c.box[3],
        ),
      );
  for (const c of cands)
    for (const side of every) {
      const a = c.s[side];
      if (!a) continue;
      for (const r of a.runs) {
        const d = Math.max(0, gap(c, side, a.runs)),
          o = owners.get(r);
        if (!o || (d < o.d - 0.5 && (a.own || !o.own)) || (a.own && !o.own && d < o.d + 8)) owners.set(r, { d, side, box: c.box, own: a.own });
      }
    }
  const flip = { left: "right", right: "left", top: "bottom", bottom: "top" };
  for (const c of cands) {
    let moved = false;
    for (const side of every) {
      const a = c.s[side];
      if (!a) continue;
      const d = Math.max(0, gap(c, side, a.runs));
      if (
        a.runs.some((r) => {
          const o = owners.get(r)!;
          return o.side === flip[side] && (o.d < d - 1.5 || (o.own && !a.own)) && overlap(o.box, c.box) === 0;
        })
      ) {
        c.s[side] = null;
        moved = true;
      }
    }
    if (moved) Object.assign(c, pick(c.s));
  }
}
