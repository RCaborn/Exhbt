/**
 * Lines that run through readings: which markers sit on them, pieces of one line, arrows, and shaded areas.
 */
import type { Box, Line, Lot, Pt, Work } from "./types";
import { boxOf, inside, near, standsOn, uniq } from "./small";

/** An end of a line on the top or bottom edge of the axes. */
export const onEdgeOf =
  ([, Y0, , Y1]: Box) =>
  (p: Pt) =>
    near(p[1], Y0, 0.06) || near(p[1], Y1, 0.06);

/**
 * The middle of a triangle's box isn't where its reading stands: that hangs on the program. The corners of the line through the
 * markers say where. Where every marker is off by the same small step, and more than a hair, the readings go to the corners.
 */
function toCorners(s: Lot, all: Pt[], onLine: (p: Pt) => boolean) {
  const r = 0.4 * (s.size ?? 0),
    [a, b] = [s.at[0]!, s.at.at(-1)!];
  if (!r || all.length < s.at.length || all.length > 2000 || s.at.every(onLine)) return;
  for (const p of all) {
    const dx = p[0] - a[0],
      dy = p[1] - a[1];
    if (Math.abs(dx) > r || Math.abs(dy) > r || !onLine([b[0] + dx, b[1] + dy])) continue;
    if (!s.at.every((c) => onLine([c[0] + dx, c[1] + dy]))) continue;
    s.at = s.at.map((c) => [c[0] + dx, c[1] + dy] as Pt);
    return;
  }
}

/** Error bars through the corners of a line that has no markers: an upright stroke of its own colour on every corner, that runs out both ways, with or without caps. */
function barsOn(s: Lot, { M }: Work) {
  const own = M.unexplained.filter((b) => "stroke" in b && b.stroke === s.colour),
    through = s.at.map((c) => own.find(({ box }) => box[2] - box[0] < 0.15 && near(box[0], c[0], 0.4) && box[1] < c[1] - 0.2 && box[3] > c[1] + 0.2));
  if (s.at.length < 2 || !through.every((b) => b)) return;
  s.ey = through.map((b) => [b!.box[1], b!.box[3]]);
  const cap = ({ box }: { box: Box }) =>
    box[3] - box[1] < 0.15 && s.at.some((c, i) => near((box[0] + box[2]) / 2, c[0], 0.5) && s.ey![i]!.some((y) => near(y, box[1], 0.5)));
  M.unexplained = M.unexplained.filter((b) => !through.includes(b as (typeof own)[number]) && !(own.includes(b as (typeof own)[number]) && cap(b)));
}

export function linesOf(w: Work) {
  const { F, g, M, runs, used, series, lineS, off, arrows } = w,
    [X0, Y0, X1, Y1] = F,
    onEdge = onEdgeOf(F);
  // an arrow: a shaft whose end meets the tip of a small open or solid head. It points at something; it isn't data.
  const outside = (p: Pt) => p[1] < Y0 - 0.8 || p[1] > Y1 + 0.8 || p[0] < X0 - 0.8 || p[0] > X1 + 0.8;
  const tips = lineS.filter(
    (l) =>
      l.pts.length === 3 &&
      Math.max(
        ...boxOf(l.pts)
          .slice(2)
          .map((v, i) => v - boxOf(l.pts)[i]),
      ) < 16,
  );
  for (const t of tips) {
    const sh2 = lineS.find(
      (l) =>
        l !== t &&
        l.pts.length <= 3 &&
        l.colour === t.colour &&
        [l.pts[0], l.pts[l.pts.length - 1]].some((e) => Math.hypot(e[0] - t.pts[1][0], e[1] - t.pts[1][1]) < 3),
    );
    if (sh2) {
      arrows.push(t.pts, sh2.pts);
      lineS.splice(lineS.indexOf(t), 1);
      lineS.splice(lineS.indexOf(sh2), 1);
      g.notes.push("an arrow in the graph points at something and isn't read as data");
    } else {
      lineS.splice(lineS.indexOf(t), 1);
      M.unexplained.push({ box: boxOf(t.pts) });
    }
  }
  const wordsIn = runs.filter((q) => !used.has(q) && q.flat && inside(q.box, F, 1));
  for (const l of lineS)
    if (
      l.pts.length <= 3 &&
      wordsIn.some((w) =>
        [l.pts[0], l.pts[l.pts.length - 1]].some(
          ([x, y]) => x > w.box[0] - 0.8 * w.fs && x < w.box[2] + 0.8 * w.fs && y > w.box[1] - 0.8 * w.fs && y < w.box[3] + 0.8 * w.fs,
        ),
      )
    )
      g.blockers.push("a line that starts at some words could be a pointer or data");
  // one line cut into pieces by the top or bottom of the axes, each piece its own path
  lineS.sort((a, b) => a.seq - b.seq);
  for (let i = 1; i < lineS.length; i++) {
    const a = lineS[i - 1],
      b = lineS[i];
    if (
      a.colour === b.colour &&
      a.dash === b.dash &&
      near(a.lw, b.lw, 0.01) &&
      onEdge(a.pts[a.pts.length - 1]) &&
      onEdge(b.pts[0]) &&
      b.pts[0][0] > a.pts[a.pts.length - 1][0]
    ) {
      b.join = a.join ?? "j" + a.seq;
      a.join = b.join;
    }
  }
  // join a line to the markers that sit on it; broken pieces of one path are one series
  const byPath = new Map<string, Line & { pieces: Pt[][] }>();
  for (const l of lineS) {
    const k = l.join ?? (l.subs > 1 ? "p" + l.seq : "s" + l.seq + ":" + byPath.size);
    if (!byPath.has(k)) byPath.set(k, { ...l, pieces: [l.pts] });
    else byPath.get(k)!.pieces.push(l.pts);
  }
  for (const l of byPath.values()) {
    const all = l.pieces.flat(),
      onLine = standsOn(all, 0.35);
    let host: Lot | null = null;
    for (const s of series) {
      if (s.hostOf || s.at.length < 2) continue;
      // two lines on the same places are two sets with the same readings, unless one is the other drawn again
      if (s.bare && (s.colour !== l.colour || (s.dash || false) !== (l.dash || false))) continue;
      if (!s.bare) toCorners(s, all, onLine);
      if (all.length <= 2 || s.at.length < 0.3 * Math.min(all.length, 60)) continue;
      // no need to go on once more than one in twenty has missed
      let missed = 0;
      if (s.at.every((c) => onLine(c) || ++missed <= 0.05 * s.at.length) && s.at.length - missed >= 0.95 * s.at.length) {
        host = s;
        break;
      }
    }
    if (host) {
      host.kind = "line";
      host.hostOf = true;
      host.line = l.colour;
      host.dash = l.dash;
      const marked = standsOn(host.at, 0.35);
      const extra = all.filter(
        (p) =>
          p[0] > X0 - 1 && p[0] < X1 + 1 && p[1] > Y0 - 1 && p[1] < Y1 + 1 && !marked(p),
      ).length;
      if (extra) host.smoothed = true;
      host.path = l.pieces;
      const anch = l.anchors ?? all;
      const bare = anch.filter(
        (p) =>
          p[0] > X0 + 0.5 &&
          p[0] < X1 - 0.5 &&
          p[1] > Y0 + 0.5 &&
          p[1] < Y1 - 0.5 &&
          !marked(p),
      ).length;
      if (bare && anch.length < 60) g.blockers.push("a line has readings with no marker on them, so some may be hidden");
      const gone =
        l.pieces.length === 1 ? all.filter(outside).length : Math.ceil(l.pieces.flatMap((p) => [p[0], p[p.length - 1]]).filter(outside).length / 2);
      if (gone && !off) w.cutLine += gone;
      continue;
    }
    series.push({
      kind: "line",
      colour: l.colour,
      dash: l.dash,
      at: all,
      pieces: l.pieces,
      curved: l.curved,
      bare: true,
      two: all.length === 2,
      seq: l.seq,
      lw: l.lw,
      path: l.pieces,
      dev: l.dev,
    });
  }
  for (const s of series) if (s.bare && !s.two && !s.curved && s.pieces?.length === 1 && s.at.length <= 60) barsOn(s, w);

  series.forEach((q) => {
    if (q.bare && (q.dev ?? 0) > 0.8) g.blockers.push("a curve bends too much between its known points to trace");
  });
  {
    const sl = series
      .filter((q) => q.two && !q.name)
      .map((q) => ({ c: q.colour, a: Math.atan2(q.at[1][1] - q.at[0][1], q.at[1][0] - q.at[0][0]) }))
      .map((q) => ({ ...q, a: ((q.a % Math.PI) + Math.PI) % Math.PI }))
      .filter((q) => Math.min(q.a, Math.PI - q.a, Math.abs(q.a - Math.PI / 2)) > 0.03);
    if (sl.some((q) => sl.filter((o) => o.c === q.c && near(o.a, q.a, 0.01)).length > 2))
      g.blockers.push("sloping parallel lines, as in a 3-D graph");
  }
}

/** Shaded areas are counted, not read; an outline that may be part of a line is a reason to stop. */
export function areasOf(w: Work) {
  const { F, g, M, series } = w,
    [X0, Y0, X1, Y1] = F,
    W = X1 - X0,
    H = Y1 - Y0;
  for (const a of M.areas) {
    if (a.w < 0.12 * W && a.h < 0.12 * H) {
      M.unexplained.push(a);
      continue;
    }
    if (a.stroke && !a.fill && series.some((q) => (q.kind === "line" || q.bare) && (q.line ?? q.colour) === a.stroke))
      g.blockers.push("a closed outline in the graph may be part of a line");
    if (a.stroke && !a.fill && a.pts.length > 12) g.blockers.push("a closed line drawn over the graph isn't a shape we can read");
    g.area = (g.area ?? 0) + 1;
  }
  if (g.area) g.notes.push(`${g.area} shaded ${g.area > 1 ? "areas" : "area"} in the graph ${g.area > 1 ? "aren't" : "isn't"} read`);
}
