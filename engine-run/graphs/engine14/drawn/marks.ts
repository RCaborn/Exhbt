/**
 * The shapes inside a graph's box sorted into grid, key, bars, markers, lines, short strokes and what can't be explained.
 */
import type { Axis, Box, Mark, Marks, Pt, Run, Shape, Shapes } from "./types";
import { keyTitle, legendOf } from "./legend";
import { markerShape } from "./markers";
import { whole } from "./words";
import { boxOf, cut, cx, cy, inside, near, overlap, uniq } from "./small";

export function marksOf(F: Box, sh: Shapes, runs: Run[], used: Set<Run>, X: Axis | null, Y: Axis | null): Marks {
  const blockers: string[] = [],
    [pool0, rules] = within(F, sh, X, Y, blockers);
  const legend = legendOf(F, sh, runs, used, blockers),
    pool = legend ? withoutKey(pool0, legend, used) : pool0;
  if (legend) wholeNames(legend, runs, used);
  const head = legend ? keyTitle(legend, sh, runs, used) : undefined;
  if (head) used.add(head);
  return { pool, legend, ...(head ? { keyTitle: head.str } : {}), rules, notes: [], blockers, ...sorted(pool) };
}

/** The names in a key can be set in pieces, as titles can: a letter in another font, a small number under the line. */
function wholeNames(legend: NonNullable<Marks["legend"]>, runs: Run[], used: Set<Run>) {
  const longer = whole(runs.filter((r) => r.flat && (!used.has(r) || legend.some((e) => e.t === r)))),
    names = legend.map((e) => {
      const r = longer.find((w) => w.of?.includes(e.t));
      return r && legend.filter((o) => r.of!.includes(o.t)).length === 1 ? r : null;
    }),
    said = legend.map((e, i) => names[i]?.str ?? e.name);
  if (new Set(said).size < said.length) return;
  legend.forEach((e, i) => {
    e.name = said[i]!;
    names[i]?.of!.forEach((r) => used.add(r));
  });
}

/** The shapes that belong to this graph, without its background, frame, grid and ticks; and the level and upright rules right across it. */
function within(F: Box, sh: Shapes, X: Axis | null, Y: Axis | null, blockers: string[]): [Shape[], Shape[]] {
  const ticksX = X?.ticks?.map((t) => t.pos) ?? [],
    ticksY = Y?.ticks?.map((t) => t.pos) ?? [],
    ends = (a: number, b: number, t: number[]) => t.length > 1 && near(a, Math.min(...t), 0.3) && near(b, Math.max(...t), 0.3);
  const [X0, Y0, X1, Y1] = F,
    W = X1 - X0,
    H = Y1 - Y0;
  const zone: Box = [X0 - 2, Y0 - 2, X1 + 2, Y1 + 2];
  let pool: Shape[] = [];
  for (const s of sh.shapes) {
    const b = s.clip ? cut(s.box, s.clip) : s.box;
    if (b[2] < b[0] || b[3] < b[1]) continue; // clipped away entirely
    if (s.pts.length > 2 && s.w < 0.01 && s.h < 0.01) continue; // a box of no size, which paints nothing (seaborn leaves one for each key)
    if (b[0] > zone[2] || b[2] < zone[0] || b[1] > zone[3] || b[3] < zone[1]) continue;
    const clippedToPlot = s.clip && inside(s.clip, F, 3);
    if (!clippedToPlot && !inside(s.box, F, 14)) continue; // belongs to something bigger
    if (s.box[0] > X1 - 0.6 || s.box[2] < X0 + 0.6 || s.box[1] > Y1 - 0.6 || s.box[3] < Y0 + 0.6) {
      if (!(near(s.box[1], Y0, 0.6) && s.h < 0.4) && !(s.rect && s.fill && near(s.box[1], Y0, 0.1) && s.h > 0.05) && !markerShape(s)) continue;
    } // wholly outside: a panel's title strip or the like
    // an error bar drawn from its foot through its middle to its head is one stroke
    const upright = !s.closed && s.stroke && !s.fill && s.pts.length > 2 && s.pts.length <= 5 && s.w < 0.05 && s.h > 0.5;
    pool.push(
      upright
        ? {
            ...s,
            pts: [
              [s.box[0], s.box[1]],
              [s.box[0], s.box[3]],
            ],
            subs: 1,
          }
        : s,
    );
  }
  // pictures inside the plot
  for (const im of sh.images) {
    const b = im.clip ? cut(im.box, im.clip) : im.box,
      a = overlap(b, F);
    if (b[2] > b[0] && b[3] > b[1] && a > 0.02 * W * H)
      blockers.push(
        im.shading ? "part of the graph is a colour blend, not separate marks" : "part of the graph is a picture, so its points can't be read",
      );
  }

  // backgrounds, frame, grid, ticks
  const rules: Shape[] = [];
  pool = pool.filter((s) => {
    if (s.w > 0.95 * W && s.h > 0.95 * H && (s.rect || s.pts.length <= 5)) return false;
    if (
      !s.fill &&
      s.pts.length <= 5 &&
      !(s.pts.length === 2 && s.w > 0.15 && s.h > 0.15) &&
      !s.curved &&
      s.pts.every((p, i) => {
        const q = s.pts[(i + 1) % s.pts.length];
        return [
          [0, X0],
          [0, X1],
          [1, Y0],
          [1, Y1],
        ].some(([k, e]) => near(p[k], e, 1.2) && near(q[k], e, 1.2));
      }) &&
      (s.w > 0.9 * W || s.h > 0.9 * H)
    )
      return false;
    if (
      s.pts.length === 2 &&
      s.stroke &&
      ((s.h < 0.15 && (near(s.box[1], Y0, 0.6) || near(s.box[1], Y1, 0.6)) && ends(s.box[0], s.box[2], ticksX)) ||
        (s.w < 0.15 && (near(s.box[0], X0, 0.6) || near(s.box[0], X1, 0.6)) && ends(s.box[1], s.box[3], ticksY)))
    )
      return false; // an axis line
    const thin = (s.pts.length === 2 && s.stroke) || (s.rect && s.fill && Math.min(s.w, s.h) < 1.6);
    if (thin && (((s.h < 0.2 || (s.rect && s.h < 1.6)) && s.w > 0.96 * W) || ((s.w < 0.2 || (s.rect && s.w < 1.6)) && s.h > 0.96 * H))) {
      rules.push(s);
      return false;
    }
    if (s.pts.length === 2 && (s.w < 0.15 || s.h < 0.15) && Math.max(s.w, s.h) < 14) {
      // tick on an edge
      const v = s.w < 0.15;
      if (
        v
          ? near(s.box[1], Y0, 1.5) || near(s.box[3], Y0, 1.5) || near(s.box[1], Y1, 1.5) || near(s.box[3], Y1, 1.5)
          : near(s.box[0], X0, 1.5) || near(s.box[2], X0, 1.5) || near(s.box[0], X1, 1.5) || near(s.box[2], X1, 1.5)
      )
        return false;
      if (!inside(s.box, F, 0.5)) return false;
    }
    return true;
  });

  // a shape filled in one command and outlined in the next is one mark
  const keep: Shape[] = [];
  for (const s of pool) {
    const p = keep[keep.length - 1];
    if (
      p &&
      p.pts.length === s.pts.length &&
      p.box.every((v, i) => near(v, s.box[i], 0.06)) &&
      ((p.fill && !p.stroke && s.stroke && !s.fill) || (s.fill && !s.stroke && p.stroke && !p.fill))
    ) {
      p.fill ??= s.fill;
      p.stroke ??= s.stroke;
      p.closed ||= s.closed;
      continue;
    }
    keep.push({ ...s });
  }
  return [keep, rules];
}

/** The same without the key and its box. */
function withoutKey(pool: Shape[], legend: NonNullable<Marks["legend"]>, used: Set<Run>): Shape[] {
  const keySeqs = new Set<string>();
  for (const e of legend) for (const k of e.keys) keySeqs.add(k.seq + ":" + k.box.join());
  const lb = boxOf(
    legend.flatMap((e): Pt[] => [
      [e.t.box[0], e.t.box[1]],
      [e.t.box[2], e.t.box[3]],
      ...e.keys.flatMap((k): Pt[] => [
        [k.box[0], k.box[1]],
        [k.box[2], k.box[3]],
      ]),
    ]),
  );
  const left = pool.filter((s) => {
    if (keySeqs.has(s.seq + ":" + s.box.join())) return false;
    if (s.closed && inside(lb, s.box, 2) && s.w < lb[2] - lb[0] + 60 && s.h < lb[3] - lb[1] + 60) return false; // the legend's own box
    return true;
  });
  legend.forEach((e) => used.add(e.t));
  return left;
}

/** What is left, by what it looks like. */
function sorted(pool: Shape[]): Omit<Marks, "pool" | "legend" | "rules" | "notes" | "blockers"> {
  const unexplained: Shape[] = [];
  const bars: Shape[] = [],
    marks: Mark[] = [],
    lines: Shape[] = [],
    bits: Shape[] = [],
    areas: Shape[] = [],
    multi = new Set(pool.filter((s) => s.subs > 1 && s.pts.length > 2 && !s.closed && s.stroke && !s.fill).map((s) => s.seq));
  for (const s of pool) {
    const ms = markerShape(s);
    if (s.rect && s.fill && Math.min(s.w, s.h) >= 0.4 && !(ms && ms.shape === "square" && Math.max(s.w, s.h) < 9)) {
      bars.push(s);
      continue;
    }
    if (s.rect && !s.fill && s.stroke && Math.max(s.w, s.h) > 10) {
      bars.push(s);
      continue;
    }
    if (s.rect && s.h < 0.4 && s.w > 2) {
      bars.push(s);
      continue;
    } // a bar of nought
    if (s.w < 0.05 && s.h < 0.05 && !s.fill) {
      unexplained.push(s);
      continue;
    } // a dot made of a line with no length
    if (ms) {
      marks.push({ s, ...ms });
      continue;
    }
    if (s.pts.length === 2 && s.stroke && !(s.subs > 1 && multi.has(s.seq))) {
      bits.push(s);
      continue;
    }
    if (s.fill && (s.closed || !s.stroke)) {
      areas.push(s);
      continue;
    }
    if (s.stroke && s.closed) {
      areas.push(s);
      continue;
    }
    if (s.stroke) {
      lines.push(s);
      continue;
    }
    unexplained.push(s);
  }

  if (bars.length)
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i];
      if (
        m.shape === "square" &&
        m.s.fill &&
        bars.some((b) => b.fill === m.s.fill && b.stroke === m.s.stroke && (near(b.box[1], m.s.box[1], 0.3) || near(b.box[0], m.s.box[0], 0.3)))
      ) {
        bars.push(m.s);
        marks.splice(i, 1);
      }
    }

  // + and x markers are two crossing strokes
  const cross: Mark[] = [];
  for (let i = 0; i < bits.length; i++) {
    const a = bits[i];
    if (a.used || Math.max(a.w, a.h) > 16) continue;
    for (let j = i + 1; j < Math.min(bits.length, i + 4); j++) {
      const b = bits[j];
      if (b.used || Math.max(b.w, b.h) > 16 || !near(cx(a), cx(b), 0.08) || !near(cy(a), cy(b), 0.08)) continue;
      const da = Math.atan2(a.pts[1][1] - a.pts[0][1], a.pts[1][0] - a.pts[0][0]),
        db = Math.atan2(b.pts[1][1] - b.pts[0][1], b.pts[1][0] - b.pts[0][0]);
      const la = Math.hypot(a.w, a.h),
        lb = Math.hypot(b.w, b.h);
      if (Math.abs(Math.sin(da - db)) < 0.9 || !near(la, lb, 0.15 * la)) continue;
      a.used = b.used = true;
      cross.push({ s: a, shape: a.w < 0.15 || a.h < 0.15 ? "plus" : "cross", c: [cx(a), cy(a)] });
      break;
    }
  }
  marks.push(...cross);
  const rest = bits.filter((b) => !b.used);
  return { bars, marks, lines, bits: rest, areas, unexplained };
}
