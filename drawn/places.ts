/**
 * From places in the reader's own page points to fractions of the page as a person sees it, counted from its top left corner.
 */
import type { Box, Graph, Matrix, Pt, Run } from "./types";
import { ap, boxOf, inside, mul, uniq } from "./small";

const back = (m: Matrix): Matrix => {
  const d = m[0] * m[3] - m[1] * m[2];
  return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d];
};
/** The page upright: its own turn taken in, and its corner at nought. */
export const upright = (view: number[], rotate: number): Matrix => {
  const [x0, y0, x1, y1] = view,
    r = ((rotate % 360) + 360) % 360;
  return r === 90 ? [0, -1, 1, 0, -y0, x1] : r === 180 ? [-1, 0, 0, -1, x1, y1] : r === 270 ? [0, 1, -1, 0, y1, -x0] : [1, 0, 0, 1, -x0, -y0];
};

/** The box of a graph with the words that belong to it: its labels, titles and key. */
export function wholeOf(F: Box, g: Graph, labels: Run[], runs: Run[]): Box {
  const near = [F[0] - 80, F[1] - 80, F[2] + 200, F[3] + 60] as Box,
    far = (r: Run) => Math.max(0, F[0] - r.box[2], r.box[0] - F[2]) + Math.max(0, F[1] - r.box[3], r.box[1] - F[3]),
    said = uniq([g.xLabel, g.yLabel, g.title, g.keyTitle, ...(g.legend ?? [])].filter((s): s is string => !!s));
  // the same words can stand by another graph on the page, so the nearest are meant
  const own = [
    ...labels,
    ...said.flatMap((s) => {
      const all = runs.filter((r) => r.str === s && inside(r.box, near, 0)).sort((x, y) => far(x) - far(y));
      return all.slice(0, 1);
    }),
  ];
  return boxOf(
    [F, ...own.map((r) => r.box)].flatMap((b): Pt[] => [
      [b[0], b[1]],
      [b[2], b[3]],
    ]),
  );
}

/** Puts a graph's places into fractions of the page as it is shown. `base` is the matrix the page was read with, which may have turned it once more. */
export function placed(g: Graph, base: Matrix, view: number[], rotate: number) {
  const side = Math.abs(rotate % 180) === 90,
    w = side ? view[3] - view[1] : view[2] - view[0],
    h = side ? view[2] - view[0] : view[3] - view[1],
    m = mul(upright(view, rotate), back(base)),
    round = (v: number) => Math.round(v * 1e5) / 1e5,
    to = (p: Pt): Pt => {
      const q = ap(m, p[0], p[1]);
      return [round(q[0] / w), round(1 - q[1] / h)];
    };
  g.wide = round(w / h);
  const F = g.box as Box,
    own = (p: Pt): Pt => [round((p[0] - F[0]) / (F[2] - F[0])), round(1 - (p[1] - F[1]) / (F[3] - F[1]))];
  g.shape = round((F[2] - F[0]) / (F[3] - F[1]));
  if (g.x?.spots) g.x.spots = g.x.spots.map((v) => own([v, F[1]])[0]);
  if (g.y?.spots) g.y.spots = g.y.spots.map((v) => own([F[0], v])[1]);
  if (g.whole) {
    const b = g.whole;
    g.whole = boxOf([to([b[0], b[1]]), to([b[2], b[3]])]);
  }
  if (g.words) g.words = g.words.map((q) => ({ ...q, at: own(q.at) }));
  for (const s of g.series) {
    s.own = {
      ...(s.at ? { at: s.at.map(own) } : {}),
      ...(s.arms ? { arms: s.arms.map(([p, q]): [Pt, Pt] => [own(p), own(q)]) } : {}),
      ...(s.loose ? { loose: s.loose.map((l) => l.map(own)) } : {}),
      ...(s.way ? { way: s.way.map(own) } : {}),
      ...(s.fives ? { fives: s.fives.map((b) => b.map(own)) } : {}),
      ...(s.ends ? { ends: s.ends.map((e): [Pt, Pt] | null => e && [own(e[0]), own(e[1])]) } : {}),
    };
    delete s.arms;
    delete s.loose;
    delete s.way;
    if (s.at) s.at = s.at.map(to);
    if (s.fives) s.fives = s.fives.map((b) => b.map(to));
    if (s.ends) s.ends = s.ends.map((e) => e && [to(e[0]), to(e[1])]);
  }
}
