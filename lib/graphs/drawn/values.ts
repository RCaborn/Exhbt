/**
 * From places on the page to the numbers of each set.
 */
import type { BarMid, Box, Pt, Series, Span, Work } from "./types";
import { onEdgeOf } from "./lines";
import { inside, median, near, sig, uniq } from "./small";

const nice = <T,>(v: T) => (typeof v === "number" ? sig(v, 12) : v) as T;

export function valuesOf(w: Work) {
  const { F, X, Y, vx, vy, g, series, barInfo, off, cutLine } = w,
    [X0, Y0, X1, Y1] = F,
    onEdge = onEdgeOf(F);
  let clipped = off + cutLine;
  const cat = X?.cats && !X.fit ? X.cats : null,
    catGap = cat ? median(cat.slice(1).map((c, i) => c.pos - cat[i].pos)) : 0;
  for (const s of series) {
    if (s.two) {
      const c = clipTo(s.at, F);
      if (!c) continue;
      s.at = c;
    }
    const inn: [Pt, number][] = [],
      o: Series = { name: s.name ?? null, kind: s.kind, colour: s.colour };
    if (s.shape) o.shape = s.shape;
    if (s.dash) Object.assign(o, { dashed: true, dash: s.dash });
    if (s.bare && s.pieces && !s.two) {
      // a line cut at the edge of the axes ends where it was cut, not at a reading
      const tk = Y?.ticks?.map((t) => t.pos) ?? [],
        cutAt = new Set<Pt>(),
        n = s.pieces.length;
      s.pieces.forEach((p, k) =>
        [p[0], p[p.length - 1]].forEach((q, e) => {
          for (const edge of [Y0, Y1])
            if (near(q[1], edge, 0.06) && ((n > 1 && !(k === 0 && e === 0) && !(k === n - 1 && e === 1)) || !tk.some((t) => near(t, edge, 0.3))))
              cutAt.add(q);
        }),
      );
      if (n === 1 && !cutAt.size && s.at.length > 3 && !(vy && nice(vy(s.at[0][1])) === 0))
        for (const q of [s.at[0], s.at[s.at.length - 1]])
          if (onEdge(q)) {
            const rest = s.at.filter((o) => o !== q),
              gaps = rest.slice(1).map((o, i) => o[0] - rest[i][0]),
              gm = median(gaps),
              next = Math.abs(q[0] - (q === s.at[0] ? rest[0] : rest[rest.length - 1])[0]);
            if (vy && nice(vy(q[1])) === 0) continue;
            if (gaps.every((o) => near(o, gm, 0.02 * Math.abs(gm) + 0.05))) {
              if (!near(next, Math.abs(gm), 0.02 * Math.abs(gm) + 0.05)) cutAt.add(q);
            } else g.blockers.push("a line ends on the edge of the axes and may be cut off there");
          }
      if (cutAt.size) {
        s.at = s.at.filter((q) => !cutAt.has(q));
        clipped += Math.max(1, Math.floor(cutAt.size / 2));
      }
    }
    s.at.forEach((p, i) => {
      if (p[0] < X0 - 0.8 || p[0] > X1 + 0.8 || p[1] < Y0 - 0.8 || p[1] > Y1 + 0.8) {
        if (s.bare) clipped++;
      } else inn.push([p, i]);
    });
    if (!inn.length) {
      if (s.name) g.blockers.push(`"${s.name}" is drawn outside the axes`);
      continue;
    }
    if (cat && vy) {
      const c = inn.map(([p]) => {
        const q = cat.reduce((b, k) => (Math.abs(k.pos - p[0]) < Math.abs(b.pos - p[0]) ? k : b));
        return { q, d: Math.abs(q.pos - p[0]), p };
      });
      const good = c.filter((k) => k.d < Math.max(0.6, 0.02 * catGap));
      const take = (list: typeof c) => {
        o.points = list.map((k) => [k.q.name, nice(vy(k.p[1]))]);
        o.at = list.map((k) => k.p);
      };
      if (good.length === c.length && uniq(c.map((k) => k.q.name)).length === c.length) take(c);
      else if (
        s.kind === "line" &&
        (s.curved || s.smoothed || s.at.length > 5 * cat.length) &&
        uniq(good.map((k) => k.q.name)).length === good.length &&
        good.length >= cat.length &&
        good.length >= 3
      ) {
        take(good);
        o.smoothed = true;
        o.way = c.map((k) => k.p);
      } else if (good.length === c.length)
        take(c); // several readings under one name
      else g.blockers.push("points don't line up with the names on the x axis");
      if (o.points && uniq(good.map((k) => k.q.name)).length < cat.length && s.kind === "line")
        g.notes.push(`${s.name ?? "a line"} has no reading for some names`);
    } else if (vx && vy) {
      const steps = s.bare && !s.two ? stepOf(s.at) : null;
      if (steps?.some((t, i) => i && !near(t[0], steps[i - 1][1], 0.3)))
        g.blockers.push("a line goes up and down too finely to tell its steps from its readings");
      if (steps) {
        o.kind = "steps";
        o.steps = steps.map((t) => [nice(vx(t[0])), nice(vx(t[1])), nice(vy(t[2]))]);
        o.at = steps.map((t) => [(t[0] + t[1]) / 2, t[2]]);
      } else {
        o.points = inn.map(([p]) => [nice(vx(p[0])), nice(vy(p[1]))]);
        o.at = inn.map(([p]) => p);
        if (s.bare && (s.curved || s.at.length > 120)) {
          o.kind = "curve";
          o.about = "the shape of the line; the file doesn't show which places on it were readings";
        } else if (s.bare && s.at.length > 12 && dense(s.at)) {
          o.kind = "curve";
          o.about = "the line was smoothed or has very many readings, so single readings can't be told apart";
        }
        if (s.two || (s.bare && !s.curved && sameSlope(s.at) && series.some((q) => q.shape && q.kind === "points"))) {
          o.kind = "straight line";
          // only its two ends say anything
          const by = [...o.points.keys()].sort((a, b) => o.at![a][0] - o.at![b][0] || o.at![a][1] - o.at![b][1]),
            two = [by[0], by[by.length - 1]];
          if (by.length > 2) {
            o.points = two.map((i) => o.points![i]);
            o.at = two.map((i) => o.at![i]);
          }
        }
      }
    }
    for (const k of ["ey", "ex"] as const)
      if (s[k]) {
        const v = k === "ey" ? vy : vx;
        if (!v) continue;
        o[k === "ey" ? "errorY" : "errorX"] = inn.map(([, i]) => (s[k]![i] ? (s[k]![i]!.map((q) => nice(v(q))) as Span) : null));
        if (k === "ey" || !s.ey)
          o.ends = inn.map(([p, i]) => (s[k]![i] ? (s[k]![i]!.map((q): Pt => (k === "ey" ? [p[0], q] : [q, p[1]])) as [Pt, Pt]) : null));
      }
    if (s.smoothed) o.smoothed = true;
    if (s.smoothed && s.path?.length === 1 && !o.way && s.path[0]!.length > s.at.length)
      o.way = s.path[0]!.filter((p) => inside([p[0], p[1], p[0], p[1]], F, 0.5));
    if (inn.length === s.at.length && o.points?.length === s.at.length) s.out = o;
    else if (o.points) {
      s.at = inn.map(([p]) => p);
      if (o.points.length === s.at.length) s.out = o;
    }
    if (o.points?.length || o.steps?.length) g.series.push(o);
  }
  if (barInfo ? !barInfo.vert : w.boxInfo && !w.boxInfo.vert) g.sideways = true;
  if (barInfo)
    for (const s of barInfo.series) {
      const o: Series = { name: s.name ?? null, kind: barInfo.hist ? "histogram" : "bars", colour: s.colour };
      if (barInfo.hist) o.bins = s.out.map((b) => [nice(b.a!), nice(b.b!), nice(b.v)]);
      else o.bars = s.out.map((b) => [nice(b.k), nice(b.v)]);
      const e = s.out.map((b) => (b.m?.err ? (b.m.err.map((q) => nice((barInfo.vert ? vy! : vx!)(q))) as Span) : null));
      const spot = (m: BarMid, v: number): Pt => (m.vert ? [m.at, v] : [v, m.at]);
      o.at = s.out.map((b) => spot(b.m, b.m.end));
      if (e.some(Boolean)) {
        o.error = e;
        o.ends = s.out.map((b) => (b.m.err ? [spot(b.m, b.m.err[0]), spot(b.m, b.m.err[1])] : null));
      }
      g.series.push(o);
    }

  if (w.boxInfo) {
    const read = w.boxInfo.vert ? vy! : vx!;
    if (g.series.length || barInfo) g.blockers.push("other marks are drawn over the boxes");
    for (const s of w.boxInfo.series)
      g.series.push({
        name: s.name ?? null,
        kind: "boxes",
        colour: s.colour,
        boxes: s.fives.map((b) => [b.k, ...b.v.map((v) => nice(read(v)))] as [string, number, number, number, number, number]),
        fives: s.fives.map((b) => b.at),
        arms: s.fives.map((b) => b.arms),
        loose: s.fives.map((b) => b.loose),
      });
  }
  if (clipped) {
    g.offAxis = clipped;
    g.notes.push(
      `at least ${clipped} ${clipped > 1 ? "readings run" : "reading runs"} off the edge of the axes, so ${clipped > 1 ? "they are" : "it is"} left out`,
    );
  }
}

/** More line than graph: vertices so close together that a smooth curve was drawn. */
function dense(p: Pt[]) {
  const d = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
  let turn = 0;
  for (let i = 2; i < p.length; i++) {
    const a = Math.atan2(p[i - 1][1] - p[i - 2][1], p[i - 1][0] - p[i - 2][0]),
      b = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]);
    let t = Math.abs(a - b);
    if (t > Math.PI) t = 2 * Math.PI - t;
    if (t < 0.35) turn++;
  }
  return median(d) < 7 && turn > 0.75 * (p.length - 2);
}
/** Right-angled all the way and at least three levels: a step line. */
function stepOf(p: Pt[]) {
  if (p.length < 6) return null;
  const out: [number, number, number][] = [];
  let jumps = 0;
  for (let i = 1; i < p.length; i++) {
    const dx = Math.abs(p[i][0] - p[i - 1][0]),
      dy = Math.abs(p[i][1] - p[i - 1][1]);
    if (dy > 0.05 && dx > 0.05) return null; // a slope
    if (dy > 0.05) {
      if (
        i > 1 &&
        Math.abs(p[i - 1][1] - p[i - 2][1]) > 0.05 &&
        Math.abs(p[i - 1][0] - p[i - 2][0]) <= 0.05 &&
        (p[i][1] - p[i - 1][1]) * (p[i - 1][1] - p[i - 2][1]) < 0
      )
        return null;
      jumps++;
      continue;
    } // up and straight back down is a spike, not a step
    if (dx > 0.05 && dy > 0.004) return null; // a curve that is nearly flat
    const l = out[out.length - 1];
    if (l && near(l[2], p[i][1], 0.004)) l[1] = p[i][0];
    else out.push([p[i - 1][0], p[i][0], p[i][1]]);
  }
  return out.length >= 3 && jumps >= 2 ? out : null;
}

/** All its places on one sloping line, as a fitted line is when it was drawn with a hundred of them. */
function sameSlope(p: Pt[]): boolean {
  if (p.length < 3) return false;
  const a = p[0],
    b = p.reduce((q, o) => (Math.hypot(o[0] - a[0], o[1] - a[1]) > Math.hypot(q[0] - a[0], q[1] - a[1]) ? o : q)),
    L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return L > 1 && p.every((o) => Math.abs((o[0] - a[0]) * (b[1] - a[1]) - (o[1] - a[1]) * (b[0] - a[0])) / L < 0.06);
}

/** The part of a straight line inside the box. */
function clipTo([a, b]: Pt[], F: Box): Pt[] | null {
  let t0 = 0,
    t1 = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  for (const k of [0, 1])
    for (const [e, s] of [
      [F[k], -1],
      [F[k + 2], 1],
    ] as Pt[]) {
      const p = s * d[k],
        q = s * (e - a[k]);
      if (Math.abs(p) < 1e-9) {
        if (q < -0.8) return null;
      } else {
        const t = q / p;
        if (p < 0) t0 = Math.max(t0, t);
        else t1 = Math.min(t1, t);
      }
    }
  return t1 - t0 < 0.02 ? null : [t0, t1].map((t): Pt => [a[0] + t * d[0], a[1] + t * d[1]]);
}
