/**
 * The markers of a graph gathered into sets by shape and colour.
 */
import type { Mark, Pt, Shape, Work } from "./types";
import { lum, median, near, uniq } from "./small";

export function markerSets(w: Work) {
  const {
    F: [X0, Y0, X1, Y1],
    g,
    M,
    series,
  } = w;
  const dataMarks: Mark[] = [];
  for (const m of M.marks) {
    const [x, y] = m.c;
    if (x < X0 - 1 || x > X1 + 1 || y < Y0 - 1 || y > Y1 + 1) {
      w.off++;
      continue;
    }
    dataMarks.push(m);
  }
  const key = (m: Mark) => [m.shape, m.s.fill ?? "-", m.s.stroke ?? "-"].join("|");
  let mg = new Map<string, Mark[]>();
  for (const m of dataMarks) {
    const k = key(m);
    if (!mg.has(k)) mg.set(k, []);
    mg.get(k)!.push(m);
  }
  const legendN = M.legend?.length ?? 0;
  if (mg.size > 6 && mg.size > legendN && uniq(M.lines.map((l) => l.stroke)).length < 3) {
    // coloured by a third value
    const by = new Map<string, Mark[]>();
    for (const m of dataMarks) {
      if (!by.has(m.shape)) by.set(m.shape, []);
      by.get(m.shape)!.push(m);
    }
    mg = by;
    g.notes.push("points are coloured by another value, which isn't read");
    g.manyColours = true;
  }
  const colourOf = (s: Shape) => (s.fill && s.fill !== "none" && lum(s.fill) < 0.97 ? s.fill : (s.stroke ?? s.fill));
  for (const [, list] of mg)
    series.push({
      kind: "points",
      colour: g.manyColours ? null : colourOf(list[0].s),
      shape: list[0].shape,
      size: median(list.map((m) => Math.max(m.s.w, m.s.h))),
      at: list.map((m) => m.c),
      sizes: uniq(list.map((m) => Math.round(Math.max(m.s.w, m.s.h) * 4))).length,
      seq: list[0].s.seq,
    });
  if (series.some((s) => s.sizes! > 3 && s.at.length > 6)) g.notes.push("points differ in size; the sizes aren't read");

  for (let i = series.length - 1; i > 0; i--) {
    const s = series[i],
      t = series
        .slice(0, i)
        .find((q) => q.at.length === s.at.length && s.at.length > 1 && q.colour === s.colour && shared(q.at, s.at, 0.1) === q.at.length);
    if (t && t.colour === s.colour) series.splice(i, 1);
  }
  // an asterisk is a + and an x in one place
  for (let i = series.length - 1; i >= 0; i--) {
    const s = series[i];
    if (s.shape !== "plus" && s.shape !== "cross") continue;
    const t = series.find(
      (q) =>
        q !== s &&
        q.colour === s.colour &&
        (q.shape === "plus" || q.shape === "cross") &&
        q.at.length >= s.at.length &&
        s.at.length > 1 &&
        shared(s.at, q.at, 0.15) >= 0.95 * s.at.length,
    );
    if (t) {
      t.shape = "star or cross";
      series.splice(i, 1);
    }
  }
  // tiles, not markers: squares that touch one another in both directions
  for (const s of series)
    if (s.shape === "square" && s.at.length > 24) {
      const some = s.at.length > 600 ? s.at.filter((_, i) => i % Math.ceil(s.at.length / 300) === 0) : s.at,
        touch = (k: 0 | 1) =>
          some.filter((p) => s.at.some((q) => near(q[1 - k], p[1 - k], 0.1) && q[k] > p[k] + 0.1 && q[k] - p[k] < s.size! * 1.35)).length;
      if (touch(0) > 0.5 * some.length && touch(1) > 0.5 * some.length) g.blockers.push("a grid of coloured tiles; its values are in the colours");
    }
}

/** How many of `a`'s points have one of `b`'s within `tol`. */
function shared(a: Pt[], b: Pt[], tol: number) {
  const m = new Map<string, Pt[]>(),
    k = (x: number, y: number) => x + "," + y;
  for (const p of b) {
    const q = k(Math.floor(p[0]), Math.floor(p[1]));
    if (!m.has(q)) m.set(q, []);
    m.get(q)!.push(p);
  }
  let n = 0;
  for (const p of a) {
    let ok = false;
    for (let i = Math.floor(p[0] - tol); i <= Math.floor(p[0] + tol) && !ok; i++)
      for (let j = Math.floor(p[1] - tol); j <= Math.floor(p[1] + tol) && !ok; j++)
        ok = (m.get(k(i, j)) ?? []).some((q) => near(q[0], p[0], tol) && near(q[1], p[1], tol));
    if (ok) n++;
  }
  return n;
}
