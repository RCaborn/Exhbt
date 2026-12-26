/**
 * Lines, joins between markers, and error bars with their caps.
 */
import type { End, Lot, Pt, Shape, Work } from "./types";
import { cx, cy, near, uniq } from "./small";

export function strokesOf(w: Work) {
  const { F, g, M, series, barInfo, lineS, errs, ends } = w,
    [X0, Y0, X1, Y1] = F,
    W = X1 - X0,
    H = Y1 - Y0;
  for (const s of M.lines) {
    if (Math.max(s.w, s.h) < 4 && s.pts.length < 6) {
      M.unexplained.push(s);
      continue;
    }
    lineS.push({ colour: s.stroke, dash: s.dash, pts: s.pts, curved: s.curved, dev: s.dev, anchors: s.anchors, seq: s.seq, subs: s.subs, lw: s.lw });
  }
  const loose: Shape[] = [];
  const barMids = barInfo?.mids ?? [];
  for (const b of M.bits) {
    const v = b.w < 0.15,
      h = b.h < 0.15;
    if ((v || h) && !(v && h)) {
      errs.push(b);
      continue;
    }
    loose.push(b);
  }
  const joinsTwo = (b: Shape, s: Lot) => {
    const [p, q] = b.pts,
      L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    let n = 0;
    for (const c of s.at) {
      const t = ((c[0] - p[0]) * (q[0] - p[0]) + (c[1] - p[1]) * (q[1] - p[1])) / L,
        d = Math.abs((c[0] - p[0]) * (q[1] - p[1]) - (c[1] - p[1]) * (q[0] - p[0])) / L,
        r = s.size! * 1.6 + 5;
      if (d < 0.7 && ((t > -r && t < 1.5) || (t > L - 1.5 && t < L + r))) n++;
    }
    return n >= 2;
  };
  const stray: Shape[] = [];
  for (const b of loose) {
    const s = series.find((q) => q.colour === b.stroke && joinsTwo(b, q)) ?? series.find((q) => joinsTwo(b, q));
    if (s && Math.hypot(b.w, b.h) < 0.6 * Math.hypot(W, H)) {
      (s.joins ??= []).push(b);
      continue;
    }
    stray.push(b);
  }
  for (const s of series)
    if (s.joins) {
      if (s.joins.length >= Math.max(1, 0.5 * (s.at.length - 1))) s.kind = "line";
      else stray.push(...s.joins);
    }
  // error bars: a vertical (or sideways) stroke through a marker or a bar's end, with caps
  const caps: Shape[] = [];
  for (const b of errs) {
    const v = b.w < 0.15;
    let hit = false;
    if (
      series.some(
        (s) =>
          s.at.filter((c) =>
            v
              ? near(c[0], cx(b), 0.4) && c[1] >= b.box[1] - 0.6 && c[1] <= b.box[3] + 0.6
              : near(c[1], cy(b), 0.4) && c[0] >= b.box[0] - 0.6 && c[0] <= b.box[2] + 0.6,
          ).length > 2,
      )
    ) {
      caps.push(b);
      continue;
    } // a level line with readings on it
    // Where two sets stand at one place a bar can run over both their marks. It belongs to the one of its own colour, or else to the one nearest its middle.
    const through = series.flatMap((s) =>
      s.at.flatMap((c, i) =>
        (
          v
            ? near(c[0], cx(b), 0.4) && c[1] >= b.box[1] - 0.6 && c[1] <= b.box[3] + 0.6
            : near(c[1], cy(b), 0.4) && c[0] >= b.box[0] - 0.6 && c[0] <= b.box[2] + 0.6
        )
          ? [{ s, i, own: b.stroke !== null && s.colour === b.stroke, off: Math.abs(v ? c[1] - cy(b) : c[0] - cx(b)) }]
          : [],
      ),
    );
    const its = through.some((q) => q.own) ? through.filter((q) => q.own) : through,
      to = its.reduce<(typeof its)[number] | null>((a, q) => (a && (a.s === q.s || a.off <= q.off) ? a : q), null);
    if (to) {
      const k = v ? "ey" : "ex",
        [lo, hi] = v ? [b.box[1], b.box[3]] : [b.box[0], b.box[2]],
        slot = (to.s[k] ??= [])[to.i];
      to.s[k]![to.i] = slot ? [Math.min(slot[0], lo), Math.max(slot[1], hi)] : [lo, hi];
      hit = true;
    }
    if (!hit && barInfo)
      for (const m of barMids)
        if (
          m.vert === v &&
          near(m.at, v ? cx(b) : cy(b), 0.6) &&
          (v ? b.box[1] <= m.end + 0.6 && b.box[3] >= m.end - 0.6 : b.box[0] <= m.end + 0.6 && b.box[2] >= m.end - 0.6)
        ) {
          m.err = m.err
            ? [Math.min(m.err[0], v ? b.box[1] : b.box[0]), Math.max(m.err[1], v ? b.box[3] : b.box[2])]
            : v
              ? [b.box[1], b.box[3]]
              : [b.box[0], b.box[2]];
          hit = true;
          break;
        }
    if (!hit) caps.push(b);
  }
  {
    // short upright and level strokes that meet end to end away from any marker are a step line drawn in pieces
    const V = errs.filter((b) => b.w < 0.15),
      L = errs.filter((b) => b.h < 0.15);
    let meet = 0;
    for (const v of V)
      for (const l of L)
        for (const x of [l.box[0], l.box[2]]) for (const y of [v.box[1], v.box[3]]) if (near(x, cx(v), 0.12) && near(y, cy(l), 0.12)) meet++;
    if (meet >= 3) g.blockers.push("lines at right angles meet in the graph, so they may be steps or guides");
    for (const s of series)
      for (const [k, e0, i] of [
        ["ey", Y0, 1],
        ["ex", X0, 0],
      ] as const)
        if (s[k]) {
          const e = s[k]!.flatMap((q, j): [[number, number], Pt][] => (q ? [[q, s.at[j]]] : []));
          const foot = e.length > 2 ? e[0][0][0] : e0;
          if (
            e.length &&
            (e.every(([q]) => near(q[0], e0, 1.2)) ||
              (e.every(([q]) => near(q[0], foot, 0.3)) && uniq(e.map(([, c]) => Math.round(c[i] * 5))).length > 0)) &&
            e.every(([q, c]) => near(q[1], c[i], 1.2) && q[1] - q[0] > 1)
          ) {
            delete s[k];
            g.notes.push("lines from the axis up to the points aren't error bars, so they're left out");
            continue;
          }
          // a stem goes from one level, up or down, to its point; every stem of the graph stands on that level
          const long = e.reduce((a, b) => (b[0][1] - b[0][0] > a[0][1] - a[0][0] ? b : a)),
            level = Math.abs(long[0][0] - long[1][i]) > Math.abs(long[0][1] - long[1][i]) ? long[0][0] : long[0][1];
          if (
            e.length > 2 &&
            long[0][1] - long[0][0] > 4 &&
            uniq(e.map(([, c]) => Math.round(c[i]))).length > 2 &&
            e.every(([q, c]) => (near(q[0], level, 0.3) && near(q[1], c[i], 1.2)) || (near(q[1], level, 0.3) && near(q[0], c[i], 1.2)))
          ) {
            delete s[k];
            g.notes.push("lines from the axis up to the points aren't error bars, so they're left out");
          }
        }
  }
  {
    const tips = series.flatMap((s) => [
      ...(s.ey ?? []).flatMap((e, i) => (e ? e.map((v) => [s.at[i][0], v, s] as const) : [])),
      ...(s.ex ?? []).flatMap((e, i) => (e ? e.map((v) => [v, s.at[i][1], s] as const) : [])),
    ]);
    if (tips.length > 3)
      for (const s of series)
        if (
          s.at.length < 400 &&
          s.at.filter((c) => tips.some((t) => t[2] !== s && near(t[0], c[0], 0.6) && near(t[1], c[1], 1.2))).length > 0.7 * s.at.length
        )
          g.blockers.push("a set of marks sits on the ends of the error bars, so it isn't data");
  }
  for (const s of series)
    for (const k of ["ey", "ex"] as const)
      if (s[k]) {
        const n = s[k].filter(Boolean).length;
        if (n < 0.5 * s.at.length && s.at.length > 3)
          g.blockers.push("a few marks have lines through them and most don't, so they may not be error bars");
      }
  for (const s of series) {
    (s.ey ?? []).forEach((e, i) => e && ends.push([s.at[i][0], e[0], 1, s], [s.at[i][0], e[1], 1, s]));
    (s.ex ?? []).forEach((e, i) => e && ends.push([e[0], s.at[i][1], 0, s], [e[1], s.at[i][1], 0, s]));
  }
  for (const m of barMids) if (m.err) ends.push(...m.err.map((e) => (m.vert ? [m.at, e, 1] : [e, m.at, 0]) as End));
  for (const b of caps) {
    const flat = b.h < 0.15;
    if (Math.max(b.w, b.h) < 26 && ends.some(([x, y, vert]) => !!vert === flat && near(cx(b), x, 0.5) && near(cy(b), y, 0.5))) continue;
    // a part-width rule at the bars' base, or a leader, or something we can't name
    if (flat && barInfo && near(cy(b), barInfo.basePx, 0.8)) continue;
    stray.push(b);
  }
  for (const b of stray) {
    if (Math.hypot(b.w, b.h) > 0.25 * Math.hypot(W, H) || b.w > 0.3 * W)
      lineS.push({ colour: b.stroke, dash: b.dash, pts: b.pts, curved: 0, seq: b.seq, subs: 1, lw: b.lw, two: true });
    else M.unexplained.push(b);
  }
}
