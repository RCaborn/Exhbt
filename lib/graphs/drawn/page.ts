/**
 * One page: its shapes and words, the boxes that could be graphs, and each graph read.
 */
import type { Axis, Box, Frame, Graph, Run, Segs, Sides } from "./types";
import { pick, segsAlong, sideOf, sortOut } from "./axes";
import { fineOf } from "./fine";
import { framesOf, segsOf } from "./frames";
import { graphOf } from "./graph";
import { judge } from "./judge";
import { parseNumber } from "./labels";
import { shareKeys, shareTitles } from "./panels";
import { placed, upright, wholeOf } from "./places";
import { reader } from "./scales";
import { shapesOf, type Codes, type Ops } from "./shapes";
import { cut, near, overlap, sig } from "./small";
import { captionFor, runsOf, wordsFor } from "./words";

/** A page with more drawn shapes than this isn't read: it would take too long, and a graph like that is a cloud. */
const MOST = 20000;
/** With readings under nought, Excel leaves the names beside the line at nought, inside the graph. */
function atNought(box: Box, s: Sides, runs: Run[], segs: Segs) {
  for (const [side, val, k] of [
    ["bottom", s.left, 1],
    ["left", s.bottom, 0],
  ] as const) {
    if (s[side]?.fit || s[side]?.cats || s[side]?.misfit || val?.fit?.scale !== "linear" || val.from === "labels") continue;
    const nought = -val.fit.c / val.fit.k;
    if (nought < box[k] + 4 || nought > box[k + 2] - 4) continue;
    const at = sideOf(k ? [box[0], nought, box[2], box[3]] : [nought, box[1], box[2], box[3]], side, runs, segs);
    if (at?.cats && !at.fit) s[side] = at;
  }
}
/** What the reader asks of pdf.js's page. */
export type Page = {
  view: number[];
  rotate?: number;
  getOperatorList: () => Promise<Ops>;
  getTextContent: () => Promise<{ items: { str?: string; transform?: number[]; width?: number; fontName?: string; type?: string }[] }>;
  commonObjs: { get: (name: string) => { name?: string; missingFile?: boolean } | null };
  cleanup?: () => void;
};
export type PageRead = {
  graphs: Graph[];
  pictures: { page: number; box: number[]; wholePage: boolean }[];
  turned: number;
  unreadable?: boolean;
  tooMany?: number;
  flatText?: number;
  sidewaysText?: number;
  /** A graph whose own labels all lie on their side. */
  lying?: boolean;
  sideways?: number;
};
type Cand = { f: Frame; box: Box; X: Axis | null; Y: Axis | null; s: Sides; score: number };

export async function readPage(page: Page, pageNo: number, codes: Codes, turn = 0): Promise<PageRead> {
  const ops = await page.getOperatorList();
  const [vx0, vy0, vx1, vy1] = page.view,
    w = vx1 - vx0,
    h = vy1 - vy0,
    rot = ((((page.rotate ?? 0) + turn) % 360) + 360) % 360;
  const base = upright(page.view, rot);
  const pg = rot % 180 ? { w: h, h: w } : { w, h };
  const dots = new Set<string>();
  for (let i = 0; i < ops.fnArray.length; i++)
    if (ops.fnArray[i] === codes.OPS.setFont) {
      const n = ops.argsArray[i][0];
      if (!dots.has(n))
        try {
          if (/dingbats/i.test(page.commonObjs.get(n)?.name ?? "")) dots.add(n);
        } catch {
          /* not loaded */
        }
    }
  {
    // the same font when its name has been lost: a font that writes nothing on the page but single "l"s
    const only = new Map<string, { n: number; bad: boolean }>();
    let f = "";
    for (let i = 0; i < ops.fnArray.length; i++) {
      const o = ops.fnArray[i];
      if (o === codes.OPS.setFont) f = ops.argsArray[i][0];
      else if (o === codes.OPS.showText) {
        const gl = ops.argsArray[i][0].filter((c: unknown) => typeof c === "object" && c),
          e = only.get(f) ?? { n: 0, bad: false };
        if (gl.length !== 1 || gl[0].originalCharCode !== 108) e.bad = true;
        e.n++;
        only.set(f, e);
      }
    }
    for (const [n, e] of only)
      if (!e.bad && e.n > 2)
        try {
          if (page.commonObjs.get(n)?.missingFile) dots.add(n);
        } catch {
          /* not loaded */
        }
  }
  const sh = shapesOf(ops, codes, base, dots),
    out: PageRead = { graphs: [], pictures: [], turned: rot };
  for (const im of sh.images) {
    const b = im.clip ? cut(im.box, im.clip) : im.box;
    if (b && b[2] - b[0] > 90 && b[3] - b[1] > 60)
      out.pictures.push({ page: pageNo, box: b.map((v) => sig(v, 4)), wholePage: b[2] - b[0] > 0.9 * pg.w && b[3] - b[1] > 0.9 * pg.h });
  }
  if (sh.odd) out.unreadable = true;
  if (sh.shapes.length < 5) return out;
  if (sh.shapes.length > MOST) {
    out.tooMany = sh.shapes.length;
    return out;
  }
  const text = await page.getTextContent(),
    runs = runsOf(
      text.items.filter((t) => !dots.has(t.fontName!)),
      base,
      sh.signs,
    );
  if (runs.length < 3) return out;
  const segs = segsOf(sh.shapes),
    frames = framesOf(sh, segs, pg).slice(0, 400);
  // axes for every box
  const cands: Cand[] = [];
  for (const f of frames) {
    const side = (at: keyof Sides) => sideOf(f.box, at, runs, segs),
      s: Sides = { bottom: side("bottom"), left: side("left"), top: side("top"), right: side("right") };
    atNought(f.box, s, runs, segs);
    const { X, Y } = pick(s);
    cands.push({ f, box: f.box, X, Y, s, score: 0 });
  }
  sortOut(cands);
  // a box with no labels of its own can share a neighbour's, if its ticks or grid lines sit at the same places
  for (const c of cands)
    for (const [ax, i, j, isX] of [
      ["X", 0, 2, true],
      ["Y", 1, 3, false],
    ] as const) {
      if (
        c[ax]?.fit ||
        (c[ax]?.cats && c[ax].from !== "labels") ||
        (isX ? [c.s.bottom, c.s.top] : [c.s.left, c.s.right]).some((q) => q?.misfit && q.from !== "labels")
      )
        continue;
      const donor = cands
        .filter(
          (d) =>
            d !== c &&
            d[ax]?.fit &&
            !d[ax].inherited &&
            near(d.box[i], c.box[i], 0.6) &&
            near(d.box[j], c.box[j], 0.6) &&
            overlap(d.box, c.box) === 0,
        )
        .sort((a, b) =>
          isX ? Math.abs(a.box[1] - c.box[1]) - Math.abs(b.box[1] - c.box[1]) : Math.abs(a.box[0] - c.box[0]) - Math.abs(b.box[0] - c.box[0]),
        )[0];
      if (!donor) continue;
      const L = segsAlong(segs, isX, isX ? c.box[1] : c.box[0], -1, c.box[i], c.box[j]),
        want = donor[ax]!.ticks.map((t) => t.pos);
      if ([L.ticks, L.grid].some((m) => want.every((p) => m.some((q) => near(p, q, 0.3))))) c[ax] = { ...donor[ax]!, inherited: true, runs: [] };
    }
  const strong = (A: Axis | null) =>
    !A
      ? 0
      : A.fit
        ? (A.from === "labels" ? 3 : 6) + Math.min(A.ticks.length, 8) * 0.1
        : A.cats
          ? A.from === "labels"
            ? 1.2
            : 2
          : A.misfit && A.from !== "labels"
            ? 1.5
            : 0;
  for (const c of cands)
    c.score =
      strong(c.X) +
      strong(c.Y) +
      (c.f.why.has("clip") ? 0.5 : 0) +
      (c.f.why.has("grid") ? 0.3 : 0) +
      (c.f.why.has("axis line") ? -0.4 : 0) -
      (c.f.why.size === 1 && c.f.why.has("spines") ? 0.1 : 0) -
      (c.X?.beyond || c.Y?.beyond ? 1.5 : 0);
  // a graph needs a number axis with evidence behind it, and something on the other axis
  const good = cands.filter(
    (c) => (c.X?.fit || c.Y?.fit || (c.X?.misfit && c.X.from !== "labels") || (c.Y?.misfit && c.Y.from !== "labels")) && c.score >= 3.4,
  );
  good.sort((a, b) => b.score - a.score || (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]));
  const kept: Cand[] = [];
  const area = (b: Box) => (b[2] - b[0]) * (b[3] - b[1]);
  for (const c of good) {
    const clash = kept.find((k) => overlap(k.box, c.box) > 0.3 * Math.min(area(k.box), area(c.box)));
    if (clash) continue;
    const r = (c.box[2] - c.box[0]) / (c.box[3] - c.box[1]);
    if (r > 12 || r < 1 / 12) continue; // a colour bar
    kept.push(c);
  }
  const built: { g: Graph; c: Cand }[] = [];
  for (const c of kept) {
    const g = graphOf(c.box, c.X, c.Y, sh, runs, pageNo);
    if (!c.X?.fit && !c.X?.cats)
      g.blockers.push(c.X?.misfit ? "the numbers along the x axis don't fit an even or a log scale" : "no labels we can read along the x axis");
    if (!c.Y?.fit && !c.Y?.cats)
      g.blockers.push(c.Y?.misfit ? "the numbers up the y axis don't fit an even or a log scale" : "no labels we can read up the y axis");
    if (c.Y?.cats && !c.Y.fit && !g.series.some((s) => s.bars || s.boxes))
      g.blockers.push(c.Y.misfit ? "the numbers up the y axis don't fit an even or a log scale" : "the y axis has names, not numbers");
    if (c.X?.cats && c.X.misfit) g.notes.push("the numbers under the x axis aren't on an even scale, so they're used as names");
    for (const [A, n] of [
      [c.X, "x"],
      [c.Y, "y"],
    ] as const) {
      if (A?.between && !A.inherited) g.blockers.push(`the numbers along the ${n} axis stand between its long marks`);
      if (A?.beyond && !A.inherited) g.blockers.push(`the numbers of the ${n} axis run on past the box we found`);
    }
    if (c.box[0] < -0.05 * pg.w || c.box[2] > 1.05 * pg.w || c.box[1] < -0.05 * pg.h || c.box[3] > 1.05 * pg.h)
      g.blockers.push("the axes we found run off the page, so they may not be the graph's own");
    if (c.X?.from === "labels" && c.X.runs?.length && c.X.runs.every((q) => q.box[1] > c.box[3] - 1) && !c.X.inherited)
      g.blockers.push("the only numbers along x are above the graph with no tick marks, so they may be titles");
    // a second, different scale on the other side
    for (const [a, b, n] of [
      [c.s.left, c.s.right, "y"],
      [c.s.bottom, c.s.top, "x"],
    ] as const)
      if (
        a?.fit &&
        b?.fit &&
        (b.from !== "labels" || (b.ticks.length > 2 && Math.min(...b.runs.map((r) => (n === "y" ? r.box[0] - c.box[2] : r.box[1] - c.box[3]))) < 18))
      ) {
        const r1 = reader(a.fit),
          r2 = reader(b.fit),
          p = n === "y" ? c.box[1] : c.box[0],
          q = n === "y" ? c.box[3] : c.box[2];
        const same =
          a.fit.scale === b.fit.scale &&
          (a.fit.scale === "date" ||
            (Math.abs(+r1(p) - +r2(p)) < 0.01 * Math.abs(+r1(q) - +r1(p)) && Math.abs(+r1(q) - +r2(q)) < 0.01 * Math.abs(+r1(q) - +r1(p))));
        if (!same) g.blockers.push(`two ${n} axes with different scales, and nothing says which marks use which`);
      }
    built.push({ g, c });
  }
  shareKeys(built.map((b) => b.g));
  for (const { g, c } of built)
    Object.assign(
      g,
      wordsFor(
        c.box,
        g,
        c.X,
        c.Y,
        runs,
        kept.filter((o) => o !== c).map((o) => o.box),
      ),
    );
  shareTitles(built, runs);
  for (const { g, c } of built) {
    const own = [...(c.X?.runs ?? []), ...(c.Y?.runs ?? [])];
    // names and numbers can all be printed sideways on an upright graph (R's las = 3): a key that reads level says it stands the right way up
    if (own.length > 3 && own.every((r) => r.dx < 0.02) && !g.legend) {
      out.lying = true;
      g.blockers.push("the graph lies on its side");
    }
    g.caption = captionFor(c.box, runs);
    judge(g, c.box, c.X, c.Y);
    fineOf(
      g,
      c.X,
      c.Y,
      g.notes.some((n) => n.startsWith("stacked bars")),
    );
    g.whole = wholeOf(c.box, g, [...(c.X?.runs ?? []), ...(c.Y?.runs ?? [])], runs);
    const marked = g.series.length || g.blockers.some((b) => !/^no |don't fit/.test(b));
    if (!marked && !(c.X?.from !== "labels" && c.Y?.from !== "labels")) continue;
    if (!marked && !c.X?.fit && !c.Y?.fit) continue;
    out.graphs.push(g);
  }
  out.graphs.sort((a, b) => b.box[3] - a.box[3] || a.box[0] - b.box[0]);
  out.flatText = runs.filter((r) => r.flat).reduce((a, r) => a + r.str.length, 0);
  out.sidewaysText = runs.filter((r) => r.upright).reduce((a, r) => a + r.str.length, 0);
  out.sideways = runs.filter((r) => r.upright && parseNumber(r.str)).length;
  out.graphs.forEach((g) => placed(g, base, page.view, page.rotate ?? 0));
  return out;
}
