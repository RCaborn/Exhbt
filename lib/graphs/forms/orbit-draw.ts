import { answers, cap, fine, fitRows, footAxis, leftAxis, low, number, plural, r1, say, scale, set, ticks, titleOf, under, EDGE, LEAD } from "./kit";
import { joined, slim, specks, type P } from "./curve/shared";
import { fieldOf, step } from "./rates";
import { leftRoom } from "@/components/graphs/draw/plane";
import {
  areaDp,
  at,
  bends,
  darkRuns,
  restIsIt,
  dpOf,
  lead,
  lieOf,
  loopsOf,
  mainRun,
  on,
  parting,
  spotsOf,
  stretchOf,
  tracksOf,
  turnsOf,
  when,
  type Leg,
  type Lie,
  type Run,
} from "./orbit-lie";
import type { Scale } from "@/components/graphs/draw/scale";
import type { Box } from "@/components/graphs/draw/place";
import type { Layer, Line } from "@/components/graphs/draw/scene";
import type { Form, Graph, Mark, Scene, Shade } from "./types";

type Tone = Exclude<Shade, "ink">;

/* ---------------- where the ink is ---------------- */

/** Which small squares of the picture have a path over them, so that words can be set down where none is. */
class Ink {
  private readonly w: number;
  private readonly a: Uint16Array;
  private sum: Uint32Array | null = null;
  constructor(
    W: number,
    private readonly h: number,
  ) {
    this.w = Math.ceil(W / 4) + 2;
    this.h = Math.ceil(h / 4) + 2;
    this.a = new Uint16Array(this.w * this.h);
  }
  dot(x: number, y: number, r = 2): void {
    const x0 = Math.max(0, Math.floor((x - r) / 4)),
      x1 = Math.min(this.w - 1, Math.floor((x + r) / 4)),
      y0 = Math.max(0, Math.floor((y - r) / 4)),
      y1 = Math.min(this.h - 1, Math.floor((y + r) / 4));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) this.a[j * this.w + i] = 1;
    this.sum = null;
  }
  path(p: readonly P[], r = 2): void {
    p.forEach((q, k) => {
      const o = p[k - 1] ?? q,
        n = Math.ceil(Math.hypot(q[0] - o[0], q[1] - o[1]) / 3) || 1;
      for (let j = 1; j <= n; j++) this.dot(o[0] + ((q[0] - o[0]) * j) / n, o[1] + ((q[1] - o[1]) * j) / n, r);
    });
  }
  over(b: Box, pad = 0): number {
    if (!this.sum) {
      const s = (this.sum = new Uint32Array((this.w + 1) * (this.h + 1))),
        W = this.w + 1;
      for (let j = 0; j < this.h; j++)
        for (let i = 0; i < this.w; i++) s[(j + 1) * W + i + 1] = this.a[j * this.w + i]! + s[j * W + i + 1]! + s[(j + 1) * W + i]! - s[j * W + i]!;
    }
    const c = (v: number, m: number) => Math.max(0, Math.min(m, v)),
      x0 = c(Math.floor((b.x - pad) / 4), this.w),
      x1 = c(Math.floor((b.x + b.w + pad) / 4) + 1, this.w),
      y0 = c(Math.floor((b.y - pad) / 4), this.h),
      y1 = c(Math.floor((b.y + b.h + pad) / 4) + 1, this.h),
      W = this.w + 1,
      s = this.sum;
    return s[y1 * W + x1]! - s[y0 * W + x1]! - s[y1 * W + x0]! + s[y0 * W + x0]!;
  }
}
type Seg = readonly [number, number, number, number];
/** The thin lines drawn so far, for the next not to cross. */
const LEADS = new WeakMap<Scene, Seg[]>(),
  turn = (a: number, b: number, c: number, d: number, e: number, f: number) => Math.sign((c - a) * (f - b) - (d - b) * (e - a)),
  crossing = (a: Seg, b: Seg): boolean => turn(...a, b[0], b[1]) !== turn(...a, b[2], b[3]) && turn(...b, a[0], a[1]) !== turn(...b, a[2], a[3]);
type Put = {
  way?: P;
  /** How dear it is to stand off, and how far is too far. */ far?: number;
  layer?: Layer;
  pad?: number;
  /** Drawn back to its place with a thin line when it stands off it. */ lead?: boolean;
  /** Paths of others, which mustn't come between the words and their mark. */ past?: readonly (readonly P[])[];
  /** Marks a line back mustn't pass over. */ miss?: readonly P[];
  /** What the shorter wording costs. */ step?: number;
  /** What the last wording costs over that, where it leaves a number out. */ last?: number;
  /** How far off its place it needs a line back: a little more than its own height, unless said. */ off?: number;
};
/** Words set down where no path runs, as near their place as can be, and written there and then. The shorter wording goes only where the longer has no room. */
function put(
  s: Scene,
  { ink, soft, held }: Pick<Frame, "ink" | "soft" | "held">,
  ways: Line[][],
  to: { x: number; y: number; r: number },
  within: Box,
  o: Put = {},
): Box | null {
  if (!s.words) return null;
  let best: (Box & { k: number }) | null = null,
    least = Infinity;
  const most = o.far ?? 150,
    pad = o.pad ?? 4;
  ways.forEach((lines, k) => {
    const z = s.size(lines);
    if (z.w > within.w || z.h > within.h) return;
    const x0 = Math.max(within.x, to.x - most - z.w),
      x1 = Math.min(within.x + within.w - z.w, to.x + most),
      y0 = Math.max(within.y, to.y - most - z.h),
      y1 = Math.min(within.y + within.h - z.h, to.y + most);
    for (let y = y0; y <= y1 + 0.01; y += 4)
      for (let x = x0; x <= x1 + 0.01; x += 4) {
        const cx = Math.max(x, Math.min(x + z.w, to.x)),
          cy = Math.max(y, Math.min(y + z.h, to.y)),
          d = Math.hypot(cx - to.x, cy - to.y);
        if (d < to.r + 4 || d > most) continue;
        const mx = x + z.w / 2 - to.x,
          my = y + z.h / 2 - to.y,
          n = Math.hypot(mx, my) || 1,
          off = o.way ? 1 - (mx * o.way[0] + my * o.way[1]) / n : 0;
        let c =
          k * (o.step ?? 22) +
          (o.last && k === ways.length - 1 ? o.last : 0) +
          Math.max(0, d - to.r - 5) * (d > to.r + 20 ? 1.3 : 0.8) +
          (d > to.r + (o.off ?? 34) && o.lead !== false ? 14 : 0) +
          off * 16 -
          (Math.abs(mx) < 2 || Math.abs(my) < 2 ? 1.5 : 0);
        if (c >= least) continue;
        const b = { x, y, w: z.w, h: z.h };
        if (ink.over(b, pad) || held.some((q) => q.x < x + z.w + 7 && x < q.x + q.w + 7 && q.y < y + z.h + 3 && y < q.y + q.h + 3)) continue;
        c += Math.min(6, soft.over(b, 2) * 0.8);
        if (c >= least) continue;
        if (d > to.r + (o.off ?? 34))
          for (let j = 1; j < 9; j++)
            if (
              ink.over({ x: cx + ((to.x - cx) * j) / 10 - 1, y: cy + ((to.y - cy) * j) / 10 - 1, w: 2, h: 2 }) &&
              Math.hypot(((to.x - cx) * (10 - j)) / 10, ((to.y - cy) * (10 - j)) / 10) > to.r + 4
            )
              c += 14;
            else if (soft.over({ x: cx + ((to.x - cx) * j) / 10 - 2, y: cy + ((to.y - cy) * j) / 10 - 2, w: 4, h: 4 })) c += 8;
        let barred = false;
        if (d > to.r + (o.off ?? 34))
          for (let j = 0; j < 12; j++) {
            const lx = cx + ((to.x - cx) * j) / 12,
              ly = cy + ((to.y - cy) * j) / 12;
            if (held.some((q) => lx > q.x - 4 && lx < q.x + q.w + 4 && ly > q.y - 2 && ly < q.y + q.h + 2)) {
              barred = true;
              break;
            }
          }
        if (
          (d > to.r + (o.off ?? 34) && (LEADS.get(s) ?? []).some((l) => crossing(l, [cx, cy, to.x, to.y]))) ||
          (o.miss ?? []).some((m) => beyond({ x: m[0], y: m[1] }, [cx, cy], [to.x, to.y]) < 5)
        )
          barred = true;
        if (!barred && o.past?.some((w) => w.some((q, j) => j > 0 && crossing([...w[j - 1]!, ...q], [cx, cy, to.x, to.y])))) barred = true;
        if (!barred && c < least) {
          least = c;
          best = { ...b, k };
        }
      }
  });
  if (!best) return null;
  const b = best as Box & { k: number },
    cx = Math.max(b.x, Math.min(b.x + b.w, to.x)),
    cy = Math.max(b.y + 3, Math.min(b.y + b.h - 3, to.y)),
    d = Math.hypot(cx - to.x, cy - to.y),
    layer = o.layer ?? "finding",
    mid = b.x + b.w / 2;
  held.push(b);
  if (d > to.r + (o.off ?? 34) && o.lead !== false)
    (s.line(
      o.layer ? "guides" : "guides>finding",
      `M${r1(cx + ((to.x - cx) * 4) / d)} ${r1(cy + ((to.y - cy) * 4) / d)}L${r1(to.x + ((cx - to.x) * (to.r + 2)) / d)} ${r1(to.y + ((cy - to.y) * (to.r + 2)) / d)}`,
      "gx-lead",
    ),
      LEADS.set(s, [...(LEADS.get(s) ?? []), [cx, cy, to.x, to.y]]),
      ink.path(
        [
          [cx, cy],
          [to.x + ((cx - to.x) * (to.r + 3)) / d, to.y + ((cy - to.y) * (to.r + 3)) / d],
        ],
        1,
      ));
  // Words over their mark are centred on it, and beside it they keep to its side.
  const how = Math.abs(mid - to.x) < 6 ? ("middle" as const) : b.x + b.w <= to.x ? ("end" as const) : ("start" as const);
  s.write(layer, ways[b.k]!, how === "middle" ? mid : how === "end" ? b.x + b.w : b.x, b.y, how, { halo: true });
  return b;
}

/** Two rows of nearly one width, with no word cut. */
const two = (s: Scene, t: string, w: "b" | "r"): string[] =>
  fitRows(s, t, Math.max(s.m(t, s.tag, w) * 0.6, ...t.split(" ").map((q) => s.m(q, s.tag, w) + 2)), w, 2);

/* ---------------- paths and their direction ---------------- */

/** Readings far apart on a bend are joined by a bend through every one of them. */
function rounded(p: readonly P[], pull = 0.5): P[] {
  if (p.length < 3) return [...p];
  const out: P[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[i - 1] ?? p[i]!, p[i]!, p[i + 1]!, p[i + 2] ?? p[i + 1]!],
      long = Math.hypot(c[0] - b[0], c[1] - b[1]),
      k0 = pull * Math.min(1, long / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)),
      k1 = pull * Math.min(1, long / (Math.hypot(d[0] - c[0], d[1] - c[1]) || 1)),
      n = long > 60 ? 14 : long > 5 ? 6 : 2;
    for (let k = 0; k < n; k++) {
      const t = k / n,
        h1 = 2 * t ** 3 - 3 * t * t + 1,
        h2 = t ** 3 - 2 * t * t + t,
        h3 = -2 * t ** 3 + 3 * t * t,
        h4 = t ** 3 - t * t;
      const one = (j: 0 | 1) => h1 * b[j] + h2 * k0 * (c[j] - a[j]) + h3 * c[j] + h4 * k1 * (d[j] - b[j]);
      out.push([one(0), one(1)]);
    }
  }
  out.push(p.at(-1)!);
  return out;
}
const length = (p: readonly P[]): number => p.reduce((a, q, k) => (k ? a + Math.hypot(q[0] - p[k - 1]![0], q[1] - p[k - 1]![1]) : 0), 0);
/** The place so far along a path, and the way it runs there. */
function along(p: readonly P[], d: number): { x: number; y: number; a: number } | null {
  let left = d;
  for (let k = 1; k < p.length; k++) {
    const [a, b] = [p[k - 1]!, p[k]!],
      n = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (n && left <= n) {
      const back = p[Math.max(0, k - 2)]!,
        next = p[Math.min(p.length - 1, k + 1)]!;
      return { x: a[0] + ((b[0] - a[0]) * left) / n, y: a[1] + ((b[1] - a[1]) * left) / n, a: Math.atan2(next[1] - back[1], next[0] - back[0]) };
    }
    left -= n;
  }
  return null;
}
const chevron = (q: { x: number; y: number; a: number }, z: number): string => {
  const c = Math.cos(q.a),
    n = Math.sin(q.a),
    t = (f: number, w: number) => `${r1(q.x + c * f * z - n * w * z)} ${r1(q.y + n * f * z + c * w * z)}`;
  return `M${t(0.62, 0)}L${t(-0.5, 0.56)}L${t(-0.24, 0)}L${t(-0.5, -0.56)}z`;
};
/** How far a place is from a straight piece. */
const beyond = (q: { x: number; y: number }, a: P, b: P): number => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a[0] + t * dx - q.x, a[1] + t * dy - q.y);
};
/** Small arrowheads on a path, where there is room for one and none of another path's stands close. */
function heads(
  s: Scene,
  layer: Layer,
  shade: Tone,
  p: readonly P[],
  fr: readonly number[],
  taken: P[],
  z: number,
  others: readonly (readonly P[])[] = [],
): void {
  const long = length(p);
  if (long < z * 5) return;
  const d: string[] = [],
    crowded = (q: { x: number; y: number }) => others.some((o) => o.some((b, i) => i > 0 && beyond(q, o[i - 1]!, b) < z * 1.5));
  for (const f of fr) {
    let q = along(p, long * f);
    for (const v of [0.8, 0.6, 0.4]) if (q && others.length && crowded(q)) q = along(p, long * f * v);
    if (!q || (others.length && crowded(q)) || taken.some((t) => Math.hypot(t[0] - q.x, t[1] - q.y) < z * 2.2)) continue;
    taken.push([q.x, q.y]);
    d.push(chevron(q, z));
  }
  if (d.length) s.add(layer, `<path class="gx-dash gx-${shade}" d="${d.join("")}"/>`);
}
/** The page's own colour under a path, so that one path passes over another and arrows keep off it. */
const bed = (s: Scene, layer: Layer, p: readonly P[], w: number): void =>
  s.add(layer, `<path class="gx-l gx-fine gx-under" style="--w:${r1(w)}px" d="${joined(p)}"/>`);
const open = (s: Scene, layer: Layer, x: number, y: number, r: number): void => {
  s.add(
    layer,
    `<circle class="gx-under gx-fill" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 1.4)}"/><circle class="gx-ring" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/>`,
  );
};
const full = (s: Scene, layer: Layer, shade: Tone, x: number, y: number, r: number): void => s.marks(layer, shade, [[x, y]], r, { halo: true });

/* ---------------- the frame ---------------- */

type Frame = {
  x: Scale;
  y: Scale;
  left: number;
  right: number;
  top: number;
  foot: number;
  plot: Box;
  ink: Ink;
  /** Where words may lie, since what is there makes way for them. */ soft: Ink;
  held: Box[];
  marks: Mark[];
  taken: P[];
};
function frame(s: Scene, g: Graph, L: Lie): Frame {
  const z = s.tag,
    square = L.kind === "track",
    few = s.phone ? 3 : 4;
  const bx = L.bx,
    by = L.by;
  const wx = bx[1] - bx[0],
    wy = by[1] - by[0],
    tall = L.kind === "runs" && bx.join() === by.join();
  if (square) {
    const room = s.w - EDGE * 2,
      most = s.phone ? 380 : 430,
      k = Math.min((room - 8) / wx, most / wy),
      W = wx * k,
      H = wy * k,
      left = 4 + (s.phone ? (room - 8 - W) / 2 : 0),
      top = 6;
    const x = scale(bx[0], bx[1], left, left + W),
      y = scale(by[0], by[1], top + H, top);
    return {
      x,
      y,
      left,
      right: left + W,
      top,
      foot: top + H,
      plot: { x: 2, y: 0, w: s.w - EDGE - 2, h: H + 12 },
      ink: new Ink(s.w, H + 40),
      soft: new Ink(s.w, H + 40),
      held: [],
      marks: [],
      taken: [],
    };
  }
  const named1 =
      L.kind === "loop" && s.words && L.runs.length > 1 && L.runs.length < 7
        ? Math.min(110, Math.max(...L.runs.map((q) => s.m(q.name, s.tag, "b"))) + 14)
        : 0,
    xt = ticks(bx[0], bx[1], tall ? 3 : few + 1),
    yt = ticks(by[0], by[1], tall ? 3 : few),
    left = leftRoom(s, yt) + 4,
    W = Math.min(s.w - EDGE - left - 6 - named1, s.phone ? 400 : tall ? 540 : 640),
    H = W * (tall ? (s.phone ? 1 : 0.88) : s.phone ? 0.94 : 0.62),
    top = z * LEAD + 16,
    foot = top + H,
    right = left + W,
    x = scale(bx[0], bx[1], left, right),
    y = scale(by[0], by[1], foot, top);
  leftAxis(s, y, yt, left, right, axis(g, "y"), 0);
  s.h = footAxis(s, x, xt, foot, left, right, axis(g, "x"));
  for (const [v, e] of [
    [bx, "x"],
    [by, "y"],
  ] as const)
    if (v[0] < 0 && v[1] > 0)
      s.line("ground", e === "x" ? `M${r1(x(0))} ${r1(top)}V${r1(foot)}` : `M${r1(left)} ${r1(y(0))}H${r1(right)}`, "gx-grid");
  return {
    x,
    y,
    left,
    right,
    top,
    foot,
    plot: { x: left + 3, y: z * LEAD + 3, w: s.w - EDGE - left - 3, h: foot - 4 - z * LEAD - 3 },
    ink: new Ink(s.w, foot + 40),
    soft: new Ink(s.w, foot + 40),
    held: [],
    marks: [],
    taken: [],
  };
}
/** A scale's name, with what it is counted in where the column doesn't say and the write-up does. */
export const axis = (g: Graph, e: "x" | "y"): string => {
  const n = g.title(e),
    u = set(g, e === "x" ? "inX" : "inY", "") || set(g, "in", "");
  return u && !g.col(e)?.unit ? `${n}, ${u}` : n;
};
const pts = (F: Frame, r: Run): P[] => r.X.map((v, i): P => [F.x(v), F.y(r.Y[i]!)]);
/** Where the readings stand far enough apart to be told from one another, each is a dot on its path. */
const gapOf = (p: readonly P[]): number => {
  const d = p
    .slice(1)
    .map((q, k) => Math.hypot(q[0] - p[k]![0], q[1] - p[k]![1]))
    .sort((a, b) => a - b);
  return d[d.length >> 1] ?? 0;
};
const beads = (s: Scene, layer: Layer, shade: Tone, p: readonly P[], r: number, least = 5): boolean => {
  if (gapOf(p) < least) return false;
  specks(s, layer, shade, p, r, { hold: false });
  return true;
};
const answer = (F: Frame, r: Run, p: readonly P[], shade: Tone): void => {
  const step1 = Math.ceil(p.length / 700);
  p.forEach((q, i) => {
    if (i % step1 === 0 || i === p.length - 1) F.marks.push({ x: q[0], y: q[1], k: r.rows[i]!, shade });
  });
};
const loud = (g: Graph, t: string): boolean => {
  const n = t.replace(/[^\d.,]/g, "").replace(/[.,]$/, "");
  return !!n && new RegExp(`(?<![\\d.,])${n.replace(/\./g, "\\.")}(?![\\d]|[.,]\\d)`).test(titleOf(g));
};
/** A number large where it is the title's, and as large as its words where it isn't. */
const big = (s: Scene, g: Graph, text: string, test = text): Line =>
  loud(g, test) ? { text, weight: "f", size: s.phone ? 21 : 25 } : { text, weight: "b" };

/* ---------------- runs that settle, and where they part ---------------- */

/** A run as it is drawn: its own readings, and between two of them the way the equations go, where the write-up's are borne out. */
function traced(g: Graph, F: Frame, L: Lie, r: Run): P[] {
  const f = fieldOf(set<string[]>(g, "eq", [])),
    p = pts(F, r);
  if (r.X.length > 400) return p;
  if (!f) return rounded(p);
  const out: P[] = [];
  r.X.forEach((x0, i) => {
    const y0 = r.Y[i]!,
      a = r.T[i],
      b = r.T[i + 1];
    out.push([F.x(x0), F.y(y0)]);
    if (typeof a !== "number" || typeof b !== "number") return;
    const mine: P[] = [],
      h = (b - a) / 5;
    let q: P = [x0, y0];
    for (let k = 1; k < 5; k++) {
      q = step(f, q[0], q[1], h);
      mine.push([F.x(q[0]), F.y(q[1])]);
    }
    q = step(f, q[0], q[1], h);
    if (Math.hypot((q[0] - r.X[i + 1]!) / (L.bx[1] - L.bx[0]), (q[1] - r.Y[i + 1]!) / (L.by[1] - L.by[0])) < 0.01) out.push(...mine);
  });
  return out;
}
function drawRuns(s: Scene, g: Graph, L: Lie, F: Frame): void {
  const own = restIsIt(g),
    first = own ? -1 : lead(g),
    dark = darkRuns(g),
    field = L.grid.length > 0,
    order = [...L.runs].sort((a, b) => Number(dark.has(a.k)) - Number(dark.has(b.k))),
    Z = s.phone ? 4.6 : 5.4,
    W = field ? (s.phone ? 2 : 2.3) : s.phone ? 1.7 : 2,
    ways = new Map(order.map((r) => [r.k, slim(traced(g, F, L, r), 0.12)]));
  for (const p of ways.values()) F.ink.path(p);
  for (const r of order) {
    const p = pts(F, r);
    F.ink.dot(p[0]![0], p[0]![1], 5);
  }
  const edge = L.edge.map((q): P => [F.x(q[0]), F.y(q[1])]);
  F.soft.path(edge, 1);
  L.ends.forEach((e) => {
    if (e.runs) F.ink.dot(F.x(e.x), F.y(e.y), 8);
  });
  L.rests.forEach((q) => {
    if (q.end < 0) F.ink.dot(F.x(q.x), F.y(q.y), q.saddle ? 7 : 4);
  });
  // Words first: the field of arrows or dots under them leaves them room.
  const mid = parting(L);
  if (own && mid)
    put(
      s,
      F,
      [
        [
          { text: `${number(L.stay!)} of ${number(L.of!)}`, weight: "f", size: s.phone ? 21 : 25 },
          { text: set(g, "alive", false) ? "kept both" : "stayed put", weight: "b" },
        ],
      ],
      { x: F.x(mid.x), y: F.y(mid.y), r: 10 },
      F.plot,
      { way: [0.6, 0.8], far: 220, pad: s.phone ? 0 : 4 },
    );
  const each = new Map(L.ends.map((e, k) => [k, e] as const));
  for (const [k, e] of [...each].sort((a, b) => Number(b[0] === first) - Number(a[0] === first))) {
    if (!e.runs) continue;
    const px = F.x(e.x),
      py = F.y(e.y),
      n = e.starts !== undefined ? e.starts : e.runs,
      of = e.starts !== undefined ? L.of! : L.runs.length,
      noun = e.starts !== undefined ? "starts" : set(g, "ones", "runs"),
      one = L.ends.length === 1,
      count: Line[] =
        one && !e.starts
          ? []
          : [
              loud(g, number(n))
                ? { ...big(s, g, number(n)) }
                : { text: `${number(n)} of ${number(of)}${g.brief ? "" : ` ${noun}`}`, ...(k === first ? {} : { tone: "muted" as const }) },
            ],
      name = e.name ? [{ text: e.name, weight: "b" as const }] : one ? [{ text: `All ${L.runs.length} end here`, weight: "b" as const }] : [],
      rows = e.name.includes(" ") ? two(s, e.name, "b").map((text) => ({ text, weight: "b" as const })) : name,
      first1 = count[0]?.weight === "f";
    const both = first1
      ? [
          [...count, ...name],
          [...count, ...rows],
        ]
      : [
          [...name, ...count],
          [...rows, ...count],
          ...(count.length && name.length ? [[{ text: `${name[0]!.text}, ${count[0]!.text}`, weight: "b" as const }]] : []),
          ...(name.length ? [name] : []),
        ];
    put(s, F, both, { x: px, y: py, r: s.phone ? 6 : 7 }, F.plot, {
      way: px > (F.left + F.right) / 2 ? [0.8, -0.6] : [0.8, -0.6],
      far: 200,
      last: name.length && count.length ? 120 : 0,
    });
  }
  if (mid && !own) {
    const px = F.x(mid.x),
      py = F.y(mid.y),
      alive = set(g, "alive", false),
      stay = L.stay && L.stay > 0 && L.stay <= (L.of ?? 0) * 0.02 ? L.stay : 0,
      name = alive ? "Both, but never for long" : "Paths part here",
      count: Line[] = stay ? [{ text: `${number(stay)} of ${number(L.of!)}` }] : [],
      a: Line[] = [{ text: name, weight: "b" }],
      b: Line[] = two(s, name, "b").map((text) => ({ text, weight: "b" }));
    put(
      s,
      F,
      [
        [...a, ...count],
        [...b, ...count],
        ...(stay && loud(g, number(L.of!)) ? [[{ text: `Both, ${number(stay)} of ${number(L.of!)}`, weight: "b" as const }]] : []),
        a,
        b,
      ],
      { x: px, y: py, r: 8 },
      F.plot,
      { way: [0.6, 0.8], far: 220, pad: s.phone ? 0 : 4 },
    );
  }
  if (field) {
    const long = ((F.right - F.left) / set(g, "side", 15)) * 0.5,
      z = Math.min(3, long * 0.36),
      clear = (x0: number, y0: number, x1: number, y1: number) =>
        !F.held.some(
          (h) => h.x - 5 < Math.max(x0, x1) && Math.min(x0, x1) < h.x + h.w + 5 && h.y - 3 < Math.max(y0, y1) && Math.min(y0, y1) < h.y + h.h + 3,
        ) && [0, 0.2, 0.4, 0.6, 0.8, 1].every((v) => !F.ink.over({ x: x0 + (x1 - x0) * v - 0.5, y: y0 + (y1 - y0) * v - 0.5, w: 1, h: 1 }, 1.6)),
      draw = (q: Lie["grid"][number]): string => {
        const n = Math.hypot(q.dx, q.dy);
        if (!n) return "";
        const a = q.dx / n,
          b = -q.dy / n,
          x0 = F.x(q.x) - (a * long) / 2,
          y0 = F.y(q.y) - (b * long) / 2,
          x1 = x0 + a * long,
          y1 = y0 + b * long;
        return clear(x0, y0, x1, y1)
          ? `M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}M${r1(x1 - z * (a + b * 0.7))} ${r1(y1 - z * (b - a * 0.7))}L${r1(x1)} ${r1(y1)}L${r1(x1 - z * (a - b * 0.7))} ${r1(y1 - z * (b + a * 0.7))}`
          : "";
      };
    for (const on of [false, true])
      fine(
        s,
        "marks",
        on ? "strong" : "soft",
        L.grid
          .filter((q) => q.end >= 0 && (q.end === first) === on)
          .map(draw)
          .join(""),
        s.phone ? 0.95 : 1.1,
      );
  }
  if (L.starts.length) {
    const r = Math.max(1.5, Math.min(s.phone ? 2.4 : 3, ((F.right - F.left) / Math.sqrt(L.starts.length)) * 0.11));
    const under = (q: { x: number; y: number }) =>
        F.held.some((h) => F.x(q.x) > h.x - r - 3 && F.x(q.x) < h.x + h.w + r + 3 && F.y(q.y) > h.y - r - 2 && F.y(q.y) < h.y + h.h + r + 2),
      shown = L.starts.filter((q) => !under(q));
    for (const on of [false, true])
      specks(
        s,
        "marks",
        on ? "strong" : "soft",
        shown.filter((q) => (q.end === first) === on).map((q): P => [F.x(q.x), F.y(q.y)]),
        r,
        { hold: false },
      );
    for (const q of shown) F.marks.push({ x: F.x(q.x), y: F.y(q.y), k: q.i, shade: q.end === first ? "strong" : "soft" });
  }
  if (edge.length > 1) {
    const parts: P[][] = [[]];
    edge.forEach((b, k) => {
      const a = edge[Math.max(0, k - 1)]!,
        n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1;
      for (let j = k ? 1 : n; j <= n; j++) {
        const p: P = [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n];
        if (F.held.some((c) => p[0] > c.x - 5 && p[0] < c.x + c.w + 5 && p[1] > c.y - 3 && p[1] < c.y + c.h + 3)) {
          if (parts.at(-1)!.length) parts.push([]);
        } else parts.at(-1)!.push(p);
      }
    });
    for (const q of parts) if (q.length > 1) s.line("guides", joined(slim(q, 0.1)), "gx-guide gx-dots");
  }
  for (const r of order) {
    const on = dark.has(r.k),
      shade: Tone = on ? "strong" : r.end < 0 && L.ends.length ? "quiet" : "soft",
      layer: Layer = on ? "finding" : "groups>marks",
      way = ways.get(r.k)!,
      p = pts(F, r);
    if (!L.starts.length && L.ends.length > 1) bed(s, layer, way, W + (field ? 3 : 2.4));
    fine(s, layer, shade, joined(way), on ? W * 1.12 : W);
    if (!field && !L.starts.length && g.n <= 360) beads(s, layer, shade, p, W * 1.05);
    answer(F, r, p, shade);
  }
  for (const r of order) {
    const way = ways.get(r.k)!,
      on = dark.has(r.k);
    heads(
      s,
      on ? "finding>marks" : "groups>marks",
      on ? "strong" : r.end < 0 && L.ends.length ? "quiet" : "soft",
      way,
      length(way) > 220 ? [0.3, 0.62] : [0.45],
      F.taken,
      Z,
      L.ends.length > 1 ? [...ways].filter(([k]) => k !== r.k).map(([, w]) => w) : [],
    );
  }
  for (const r of order) {
    const p = pts(F, r)[0]!;
    open(s, dark.has(r.k) ? "finding>marks" : "groups>marks", p[0], p[1], s.phone ? 2.9 : 3.3);
  }
  L.ends.forEach((e, k) => {
    if (e.runs) full(s, "finding", k === first ? "strong" : "soft", F.x(e.x), F.y(e.y), s.phone ? 6 : 7);
  });
  if (own && mid) s.marks("finding", "strong", [[F.x(mid.x), F.y(mid.y)]], s.phone ? 7 : 8, { halo: true });
  for (const q of L.rests) if (q.end < 0 && !(own && q.saddle)) open(s, "finding", F.x(q.x), F.y(q.y), q.saddle ? (s.phone ? 5.4 : 6.4) : 2.6);
}

/* ---------------- a loop gone round ---------------- */

function drawLoop(s: Scene, g: Graph, L: Lie, F: Frame): void {
  const dark = darkRuns(g),
    Q = loopsOf(g),
    order = [...Q].sort((a, b) => Number(dark.has(a.run.k)) - Number(dark.has(b.run.k))),
    W = s.phone ? 2 : 2.4,
    unit = set(g, "areaUnit", ""),
    z = s.phone ? 5 : 6;
  for (const q of Q) F.ink.path(rounded(pts(F, q.run)), 3);
  for (const q of order) {
    const on1 = dark.has(q.run.k),
      p = pts(F, q.run),
      cut = (l: Leg): P[] => rounded(p.slice(l.a, l.b + 1)),
      back = q.legs.at(-1),
      said = (n: string) => {
        const own1 = n.toLowerCase().split(" "),
          other =
            q.legs
              .map((l) => l.name)
              .find((m) => m && m !== n)
              ?.toLowerCase() ?? "",
          w = other.startsWith(own1[0]!) ? n.toLowerCase() : own1[0]!.slice(0, 6);
        return (
          titleOf(g)
            .toLowerCase()
            .split(/\s+/)
            .some((v) => v.startsWith(w)) ||
          (w.includes(" ") && titleOf(g).toLowerCase().includes(w))
        );
      },
      named = q.legs.filter((l) => l.name && said(l.name)),
      first1 = (l: Leg) => {
        const i = titleOf(g).toLowerCase().indexOf(l.name.toLowerCase());
        return i < 0 ? titleOf(g).toLowerCase().indexOf(l.name.toLowerCase().split(" ")[0]!.slice(0, 6)) : i;
      },
      hot = named.length
        ? named.length === q.legs.length
          ? [...named].sort((a, b) => first1(a) - first1(b)).slice(0, 1)
          : named
        : back
          ? [back]
          : [],
      tone = (l: Leg): Tone => (on1 && (Q.length > 1 || hot.includes(l)) ? "strong" : "soft");
    if (on1) {
      const lo = Math.max(F.left, Math.min(...p.map((a) => a[0]))),
        hi = Math.max(...p.map((a) => a[0])),
        gaps: [number, number, number][] = [],
        back1 = F.x.back;
      for (let px = lo + 3; px < hi - 1; px += s.phone ? 4.5 : 5) {
        const a = on(q, q.up, back1(px)),
          b = on(q, q.down, back1(px));
        if (a === null || b === null) continue;
        const [y0, y1] = [F.y(a), F.y(b)].sort((m, n) => m - n) as [number, number];
        if (y1 - y0 > 4 && q.area) gaps.push([px, y0 + 1.5, y1 - 1.5]);
      }
      // The area goes in the middle of what it is the size of.
      const mids = gaps.map(([x, a, b]) => [x, (a + b) / 2, b - a] as const),
        sum = mids.reduce((a, m) => a + m[2], 0) || 1,
        cx = mids.reduce((a, m) => a + m[0] * m[2], 0) / sum,
        mid = [...mids].sort((a, b) => Math.abs(a[0] - cx) - Math.abs(b[0] - cx))[0],
        to = { x: mid?.[0] ?? 0, y: mid?.[1] ?? 0, r: -8 };
      let box: Box | null = null;
      if (q.area && gaps.length && Q.length === 1) {
        const text = say(q.area, areaDp(q.area), unit),
          what = set(g, "areaIs", ""),
          n = q.out ? Math.round((q.area / q.out) * 100) : 0,
          share = !!n && loud(g, `${n}%`),
          head: Line = share ? big(s, g, `${n}%`) : big(s, g, text);
        box = put(s, F, [...(what && !g.brief ? [[head, { text: share ? `${what}, ${text}` : what }]] : []), [head]], to, F.plot, {
          far: 260,
          pad: 2,
          miss: p,
          off: mid ? mid[2] / 2 + 12 : 34,
        });
      }
      fine(
        s,
        "marks>finding",
        "soft",
        gaps
          .flatMap(([x, a, b]) => {
            const h = box && x > box.x - 5 && x < box.x + box.w + 5 ? box : null;
            return h && h.y < b && a < h.y + h.h
              ? [
                  [x, a, h.y - 3],
                  [x, h.y + h.h + 3, b],
                ]
              : [[x, a, b]];
          })
          .filter(([, a, b]) => b! - a! > 2)
          .map(([x, a, b]) => `M${r1(x!)} ${r1(a!)}V${r1(b!)}`)
          .join(""),
        0.9,
      );
    }
    const layer = (t: Tone): Layer => (t === "strong" ? "finding" : "groups>marks");
    for (const l of [...q.legs].sort((a, b) => Number(tone(a) === "strong") - Number(tone(b) === "strong"))) {
      const t = tone(l),
        way = cut(l);
      fine(s, layer(t), t, joined(way), t === "strong" ? W * 1.12 : W);
      beads(s, layer(t), t, p.slice(l.a, l.b + 1), W * 1.05);
      heads(s, t === "strong" ? "finding>marks" : "groups>marks", t, way, [0.5], F.taken, z);
    }
    q.run.rows.forEach((i, k) => {
      const st = Math.ceil(p.length / 700);
      if (k % st && k !== p.length - 1) return;
      const l = q.legs.find((m) => k >= m.a && k <= m.b);
      F.marks.push({ x: p[k]![0], y: p[k]![1], k: i, shade: l ? tone(l) : "soft" });
    });
    if (on1) {
      for (const l of q.legs.slice(-2))
        if (l.name) {
          const way = cut(l),
            m = along(way, length(way) * 0.5)!,
            c = [F.left + F.right, F.top + F.foot].map((v) => v / 2) as P,
            o = l === q.up ? q.down : q.up,
            here = F.x.back(m.x),
            a = on(q, l, here),
            b = on(q, o, here);
          put(s, F, [[{ text: l.name, weight: tone(l) === "strong" ? "b" : "r" }]], { x: m.x, y: m.y, r: 4 }, F.plot, {
            way: a !== null && b !== null ? [a > b ? -0.5 : 0.5, a > b ? -0.86 : 0.86] : [Math.sign(m.x - c[0]), Math.sign(m.y - c[1])],
            far: 120,
            layer: "finding>marks",
            lead: false,
          });
        }
      const want = set<string[]>(g, "spots", []);
      for (const q1 of spotsOf(g).filter((v) => want.includes(v.key))) {
        const x = F.x(q1.x),
          y = F.y(q1.y),
          text = q1.of === "x" ? say(q1.x, g.col("x")?.dp ?? 1, g.col("x")?.unit) : say(q1.y, dpOf(g, "y"), g.col("y")?.unit),
          none = q1.of === "y" ? [{ text: `with no ${low(g.name("x"))}` }] : [];
        open(s, "finding", x, y, s.phone ? 4 : 4.6);
        put(s, F, [[big(s, g, text), ...none], ...(none.length ? [[big(s, g, text)]] : [])], { x, y, r: 7 }, F.plot, {
          way: q1.key === "lo" ? [0, 1] : q1.key === "hi" ? [0, -1] : [-0.7, -0.7],
          far: 90,
        });
      }
    }
  }
  if (Q.length < 7 && Q.length > 1)
    for (const q of [...order].reverse()) {
      const on1 = dark.has(q.run.k),
        p = pts(F, q.run);
      const top = p.reduce((a, b) => (b[1] < a[1] ? b : a));
      const lost =
          q.area && q.out && /lost/.test(set(g, "areaIs", ""))
            ? `${number((q.area / q.out) * 100, 0)}% lost`
            : q.area
              ? say(q.area, areaDp(q.area), unit)
              : "",
        nm: Line = { text: q.run.name, weight: on1 ? "b" : "r" };
      put(
        s,
        F,
        [
          ...(lost && (on1 || !g.brief)
            ? [[nm, loud(g, lost.split(" ")[0]!) ? big(s, g, lost.split(" ")[0]!) : { text: lost, ...(on1 ? {} : { tone: "muted" as const }) }]]
            : []),
          [nm],
        ],
        { x: top[0], y: top[1], r: 4 },
        F.plot,
        { way: [1, 0], step: 90 },
      );
    }
}

/* ---------------- round and round ---------------- */

const many = (n: string): boolean => (/s$/.test(n.split(/[\s,]/)[0]!) && !/ss$/.test(n)) || /^(?:sheep|fish|deer|people|mice)$/i.test(n),
  verb = (n: string, up: boolean): string => `${n} ${up ? "rise" : "fall"}${many(n) ? "" : "s"}`;
const plain = (g: Graph, e: "x" | "y"): string =>
  g
    .name(e)
    .replace(/[,(].*$/, "")
    .trim();
function drawRound(s: Scene, g: Graph, L: Lie, F: Frame): void {
  const T = turnsOf(g),
    r = L.runs[0];
  if (!T || !r) return;
  const p = pts(F, r),
    W = s.phone ? 1.4 : 1.6,
    all = rounded(p);
  F.ink.path(all, 3);
  fine(s, "marks", "soft", joined(slim(all, 0.1)), W);
  beads(s, "marks", "soft", p, W * 1.2);
  const [a, b] = T.one,
    one = p.slice(a, b + 1),
    way = rounded(one);
  bed(s, "finding", way, W * 1.7 + 2.6);
  fine(s, "finding", "strong", joined(way), W * 1.7);
  beads(s, "finding", "strong", one, W * 1.7);
  heads(s, "finding", "strong", way, [0.14, 0.39, 0.64, 0.89], F.taken, s.phone ? 5.4 : 6.4);
  open(s, "finding", one[0]![0], one[0]![1], s.phone ? 3.4 : 4);
  p.forEach((q, i) => F.marks.push({ x: q[0], y: q[1], k: r.rows[i]!, shade: i >= a && i <= b ? "strong" : "soft" }));
  // What happens on each side of the turn, said where it happens.
  const X = p.map((q) => q[0]),
    Y = p.map((q) => q[1]),
    x0 = Math.min(...X),
    x1 = Math.max(...X),
    y0 = Math.min(...Y),
    y1 = Math.max(...Y),
    cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    side = (dx: number, dy: number): P => {
      let best: P = [cx, cy],
        top = -Infinity;
      const st = Math.max(1, Math.floor(way.length / 200));
      for (let i = 0; i < way.length; i += st) {
        const q = way[i]!,
          v =
            ((q[0] - cx) / (x1 - x0)) * dx +
            ((q[1] - cy) / (y1 - y0)) * dy -
            Math.abs(((q[0] - cx) / (x1 - x0)) * dy) * 0.9 -
            Math.abs(((q[1] - cy) / (y1 - y0)) * dx) * 0.9;
        if (v > top) {
          top = v;
          best = q;
        }
      }
      return best;
    };
  const nx = plain(g, "x"),
    ny = plain(g, "y"),
    tell: [string, P][] = T.anti
      ? [
          [verb(nx, true), [0, 1]],
          [verb(ny, true), [1, 0]],
          [verb(nx, false), [0, -1]],
          [verb(ny, false), [-1, 0]],
        ]
      : [
          [verb(nx, true), [0, -1]],
          [verb(ny, false), [1, 0]],
          [verb(nx, false), [0, 1]],
          [verb(ny, true), [-1, 0]],
        ];
  const t = titleOf(g).toLowerCase();
  tell.forEach(([text, d]) => {
    const q = side(d[0], d[1]),
      said = t.includes(text.toLowerCase());
    put(
      s,
      F,
      [
        [{ text, weight: said ? "b" : "r" }],
        two(s, text, said ? "b" : "r").map((w) => ({ text: w, weight: said ? ("b" as const) : ("r" as const) })),
      ],
      { x: q[0], y: q[1], r: 5 },
      F.plot,
      { way: d, far: 160, lead: false },
    );
  });
}

/* ---------------- a path through the years ---------------- */

function drawPath(s: Scene, g: Graph, L: Lie, F: Frame): void {
  const hold = darkRuns(g),
    r = mainRun(g);
  if (!r) return;
  const others = L.runs.filter((q) => q !== r);
  for (const o of others) {
    const q = pts(F, o),
      way0 = rounded(q, 0.42);
    F.ink.path(way0, 3);
    fine(s, "marks", hold.has(o.k) ? "strong" : "soft", joined(way0), s.phone ? 1.5 : 1.8);
    specks(s, "marks", hold.has(o.k) ? "strong" : "soft", q.slice(1, -1), s.phone ? 2 : 2.4, { hold: false });
    heads(s, "marks", hold.has(o.k) ? "strong" : "soft", way0, [0.5], F.taken, 5);
    answer(F, o, q, hold.has(o.k) ? "strong" : "soft");
  }
  const p = pts(F, r),
    S = L.runs.length > 1 ? null : stretchOf(g),
    Y = stretchOf(g),
    n = p.length,
    way = rounded(p, 0.42),
    W = s.phone ? 1.7 : 2,
    dot = s.phone ? 3 : 3.6;
  F.ink.path(way, 3);
  p.forEach((q) => F.ink.dot(q[0], q[1], dot));
  const cutAt = (a: number, b: number): P[] => rounded(p, 0.42).slice(indexOf(way, p[a]!), indexOf(way, p[b]!) + 1),
    hot = (i: number) => !S || (i >= S.a && i <= S.b);
  fine(s, "marks", S ? "soft" : "strong", joined(way), W);
  if (S) {
    const c = cutAt(S.a, S.b);
    bed(s, "finding", c, W * 1.6 + 2.4);
    fine(s, "finding", "strong", joined(c), W * 1.6);
    heads(s, "finding", "strong", c, [0.5], F.taken, s.phone ? 5.4 : 6.4);
    if (S.a > 0) heads(s, "marks", "soft", cutAt(0, S.a), [0.5], F.taken, 5);
    if (S.b < n - 1) heads(s, "marks", "soft", cutAt(S.b, n - 1), [0.35, 0.75], F.taken, 5);
  } else heads(s, "finding", "strong", way, [0.25, 0.5, 0.75], F.taken, 5.6);
  s.marks(
    "marks",
    S ? "soft" : "strong",
    p.filter((_, i) => i && i < n - 1 && !(S && hot(i))),
    dot,
  );
  if (S)
    s.marks(
      "finding",
      "strong",
      p.filter((_, i) => hot(i) && i && i < n - 1),
      dot * 1.1,
      { halo: length(p.slice(S.a, S.b + 1)) / Math.max(1, S.b - S.a) > dot * 5 },
    );
  open(s, "finding", p[0]![0], p[0]![1], dot + 0.2);
  full(s, "finding", hot(n - 1) ? "strong" : "soft", p[n - 1]![0], p[n - 1]![1], dot * 1.35);
  p.forEach((q, i) => F.marks.push({ x: q[0], y: q[1], k: r.rows[i]!, shade: hot(i) ? "strong" : "soft" }));
  // The years at the start, the end and the title's own, then at the turns while there is room.
  for (const o of L.runs)
    if (L.runs.length > 1) {
      const q = pts(F, o),
        a = q[0]!,
        b = q.at(-1)!;
      if (o !== r) {
        open(s, "groups>marks", a[0], a[1], dot * 0.9);
        full(s, "groups>marks", hold.has(o.k) ? "strong" : "soft", b[0], b[1], dot * 1.2);
      }
      F.ink.dot(b[0], b[1], 6);
    }
  for (const o of [r, ...others])
    if (L.runs.length > 1) {
      const b = pts(F, o).at(-1)!,
        when1 = when(g, o.rows.at(-1)!);
      const a = pts(F, o)[0]!,
        past = L.runs.filter((q) => q !== o).map((q) => rounded(pts(F, q), 0.42)),
        says: Line[][] = [[{ text: o.name, weight: "b" }, ...(o === r ? [{ text: when1 }] : [])], [{ text: o.name, weight: "b" }]],
        end = { x: b[0], y: b[1], r: dot + 2 };
      if (
        !put(s, F, says, end, F.plot, { way: [0.9, -0.4], far: 44, past }) &&
        !(o !== r && put(s, F, says.slice(1), { x: a[0], y: a[1], r: dot + 2 }, F.plot, { way: [-0.7, 0.7], far: 44, past }))
      )
        put(s, F, says, { ...end, r: 1 }, F.plot, { way: [0.9, -0.4], far: 120, off: dot + 26 });
    }
  const main = [...new Set([...(Y ? [Y.a, Y.b] : []), 0, ...(L.runs.length > 1 ? [] : [n - 1])])],
    rest = bends(r, L.bx[1] - L.bx[0], L.by[1] - L.by[0])
      .filter((i) => !main.includes(i))
      .slice(0, s.phone ? 3 : 6),
    cx = p.reduce((a, q) => a + q[0], 0) / n,
    cy = p.reduce((a, q) => a + q[1], 0) / n;
  for (const i of [...main, ...rest]) {
    const q = p[i]!,
      on1 = !!Y && (i === Y.a || i === Y.b) && (Y.both || (i !== 0 && i !== n - 1)),
      a = p[i - 1] ?? q,
      b = p[i + 1] ?? q,
      u: P = [q[0] - (a[0] + b[0]) / 2, q[1] - (a[1] + b[1]) / 2],
      m = Math.hypot(u[0], u[1]),
      way1: P = m > 2 ? [u[0] / m, u[1] / m] : [Math.sign(q[0] - cx) * 0.7, Math.sign(q[1] - cy) * 0.7],
      name = when(g, r.rows[i]!);
    put(
      s,
      F,
      [
        on1
          ? [{ text: name, weight: "f", size: s.phone ? 18 : 20 }]
          : [{ text: name, weight: main.includes(i) ? "b" : "r", ...(main.includes(i) ? {} : { tone: "muted" as const }) }],
      ],
      { x: q[0], y: q[1], r: dot + 1 },
      F.plot,
      { way: way1, far: main.includes(i) ? 90 : 26, pad: 1, lead: main.includes(i) },
    );
  }
}
const indexOf = (way: readonly P[], q: P): number => {
  let k = 0,
    d = Infinity;
  way.forEach((w, i) => {
    const e = Math.hypot(w[0] - q[0], w[1] - q[1]);
    if (e < d - 1e-6) {
      d = e;
      k = i;
    }
  });
  return k;
};

/* ---------------- over the ground ---------------- */

function drawTrack(s: Scene, g: Graph, L: Lie, F: Frame): void {
  const dark = darkRuns(g),
    one = L.runs.length === 1,
    T = tracksOf(g),
    W = s.phone ? 1.6 : 1.9,
    order = [...L.runs].sort((a, b) => Number(dark.has(a.k)) - Number(dark.has(b.k))),
    ways = new Map(order.map((r) => [r.k, r.X.length > 400 ? pts(F, r) : rounded(pts(F, r), 0.45)])),
    unit = g.col("x")?.unit,
    dotted = L.runs.every((r) => gapOf(pts(F, r)) >= 4);
  for (const q of ways.values()) F.ink.path(q, 3);
  // A length to measure by, and nothing else round it.
  const wide = L.bx[1] - L.bx[0],
    bar =
      [1, 2, 5]
        .flatMap((k) => [-2, -1, 0, 1, 2, 3, 4].map((p) => k * 10 ** p))
        .filter((v) => v <= wide * 0.24)
        .sort((a, b) => b - a)[0] ?? wide / 5,
    px = F.x(L.bx[0] + bar) - F.left,
    y1 = F.foot + 22;
  s.line("ground", `M${r1(F.left)} ${r1(y1 - 4)}v8M${r1(F.left)} ${r1(y1)}h${r1(px)}M${r1(F.left + px)} ${r1(y1 - 4)}v8`, "gx-axis");
  s.write("ground", [{ text: say(bar, bar < 1 ? 2 : 0, unit), tone: "muted", tick: true }], F.left + px + 9, y1 - s.tag * 0.66);
  s.h = y1 + s.tag;
  F.held.push({ x: F.left - 2, y: y1 - 8, w: px + 60, h: 18 });
  F.plot.h = Math.max(F.plot.h, y1 + s.tag - 4 - F.plot.y);
  for (const r of order) {
    const on1 = dark.has(r.k),
      t: Tone = on1 ? "strong" : "soft",
      layer: Layer = on1 ? "finding" : "marks",
      p = pts(F, r),
      way = ways.get(r.k)!;
    if (!one) bed(s, layer, way, W + 2.4);
    fine(s, layer, t, joined(way), on1 ? W : W * 0.9);
    if (dotted) beads(s, layer, t, p, W * 1.35, 0);
    heads(s, layer, t, way, length(way) > 500 ? [0.12, 0.37, 0.62, 0.87] : [0.3, 0.7], F.taken, s.phone ? 5 : 6);
    answer(F, r, p, t);
  }
  for (const r of order) {
    const p = pts(F, r),
      a = p[0]!,
      b = p.at(-1)!,
      on1 = dark.has(r.k);
    open(s, on1 ? "finding>marks" : "groups>marks", a[0], a[1], s.phone ? 3.6 : 4.2);
    full(s, on1 ? "finding" : "groups>marks", on1 ? "strong" : "soft", b[0], b[1], s.phone ? 4.2 : 5);
    F.ink.dot(a[0], a[1], 6);
    F.ink.dot(b[0], b[1], 6);
  }
  const c: P = [(F.left + F.right) / 2, (F.top + F.foot) / 2],
    out = (q: P): P => {
      const n = Math.hypot(q[0] - c[0], q[1] - c[1]) || 1;
      return [(q[0] - c[0]) / n, (q[1] - c[1]) / n];
    };
  if (one && set(g, "side1", false)) {
    const r = L.runs[0]!,
      p = pts(F, r),
      k = r.Y.indexOf(Math.max(...r.Y)),
      a = p[0]!,
      b = p.at(-1)!,
      c1 = g.col("y");
    if (k > 0 && k < p.length - 1) {
      const text = say(r.Y[k]!, c1?.dp ?? 1, c1?.unit);
      const box = put(s, F, [[big(s, g, text), { text: "at the top" }], [big(s, g, text)]], { x: p[k]![0], y: p[k]![1], r: 5 }, F.plot, {
        way: [0, 1],
        far: 60,
      });
      const low1 = F.y(Math.max(L.by[0], Math.min(0, Math.min(...r.Y)))),
        from = (box ? box.y + box.h : p[k]![1]) + 5;
      if (low1 > from + 12) s.line("guides", `M${r1(p[k]![0])} ${r1(from)}V${r1(low1)}`, "gx-guide gx-dots");
      if (L.by[0] <= 0) s.line("ground", `M${r1(F.left)} ${r1(low1)}H${r1(F.right)}`, "gx-axis");
    }
    put(s, F, [[{ text: "Start", weight: "b" }]], { x: a[0], y: a[1], r: 6 }, F.plot, { way: out(a) });
    put(s, F, [[{ text: "End", weight: "b" }]], { x: b[0], y: b[1], r: 7 }, F.plot, { way: out(b) });
    return;
  }
  if (one) {
    const r = L.runs[0]!,
      p = pts(F, r),
      t = T[0]!,
      a = p[0]!,
      b = p.at(-1)!,
      long = say(t.long, t.long >= 20 ? 0 : 1, unit),
      near = Math.hypot(a[0] - b[0], a[1] - b[1]) < 26;
    put(s, F, [[{ text: near ? "Start and end" : "Start", weight: "b" }]], { x: a[0], y: a[1], r: 6 }, F.plot, { way: out(a) });
    if (!near) put(s, F, [[{ text: "End", weight: "b" }]], { x: b[0], y: b[1], r: 7 }, F.plot, { way: out(b) });
    const m = r.X.map((x, i) => Math.hypot(x - r.X[0]!, r.Y[i]! - r.Y[0]!)),
      k = m.indexOf(Math.max(...m)),
      q = p[k]!;
    if (unit)
      put(s, F, [[big(s, g, long), { text: set(g, "went", "in all") }], [big(s, g, long)]], { x: q[0], y: q[1], r: 5 }, F.plot, {
        way: out(q),
        far: 200,
        lead: false,
      });
    return;
  }
  for (const r of order) {
    const t = T.find((q) => q.run.k === r.k)!,
      long1: Line[] = !unit
        ? []
        : loud(g, say(t.long, t.long >= 20 ? 0 : 1, unit))
          ? [big(s, g, say(t.long, t.long >= 20 ? 0 : 1, unit))]
          : [{ text: say(t.long, t.long >= 20 ? 0 : 1, unit), tone: "muted" }],
      p = pts(F, r),
      a = p[0]!;
    if (order.length > 6 && !dark.has(r.k)) continue;
    put(s, F, [[{ text: r.name, weight: "b" }, ...long1], [{ text: r.name, weight: "b" }]], { x: a[0], y: a[1], r: 5 }, F.plot, {
      way: out(a),
      step: 60,
    });
  }
}

/** The arrow keys start on the finding. */
const firstOf = (m: readonly Mark[]): number[] => {
  const q = m.find((v) => v.shade === "strong");
  return q ? [q.k] : [];
};
export function draw(f: Form, s: Scene, g: Graph): void {
  const L = lieOf(g);
  if (!L.runs.length) {
    s.h = 60;
    if (s.words) s.write("ground", [{ text: "No readings are left to draw", tone: "muted" }], 0, 16);
    return;
  }
  const F = frame(s, g, L),
    kind = L.kind;
  (kind === "loop" ? drawLoop : kind === "round" ? drawRound : kind === "path" ? drawPath : kind === "track" ? drawTrack : drawRuns)(s, g, L, F);
  if (kind === "runs" && L.grid.length) under(s, "Press any reading for where it stands and when.", true);
  answers(s, f, g, F.marks, firstOf(F.marks));
}
export function tile(f: Form, s: Scene, g: Graph): void {
  const L = lieOf(g),
    H = s.tall ?? s.w * 0.75;
  s.h = H;
  if (!L.runs.length) return;
  const X = L.runs.flatMap((r) => r.X),
    Y = L.runs.flatMap((r) => r.Y),
    pad = 10,
    dark = darkRuns(g),
    first = lead(g),
    box = (v: number[]): P => {
      const a = Math.min(...v),
        b = Math.max(...v);
      return a === b ? [a - 1, b + 1] : [a, b];
    };
  const bx = box([...X, ...L.starts.map((q) => q.x)]),
    by = box([...Y, ...L.starts.map((q) => q.y)]);
  let W = s.w - 2 * pad,
    h = H - 2 * pad;
  if (L.kind === "track") {
    const k = Math.min(W / (bx[1] - bx[0]), h / (by[1] - by[0]));
    W = (bx[1] - bx[0]) * k;
    h = (by[1] - by[0]) * k;
  }
  const x0 = (s.w - W) / 2,
    y0 = (H - h) / 2,
    x = scale(bx[0], bx[1], x0, x0 + W),
    y = scale(by[0], by[1], y0 + h, y0),
    marks: Mark[] = [],
    taken: P[] = [],
    S = L.kind === "path" ? stretchOf(g) : null,
    one = L.kind === "round" ? turnsOf(g)?.one : undefined,
    back = L.kind === "loop" ? loopsOf(g) : null,
    many1 = L.runs.reduce((a, r) => {
      const p = r.X.map((v, i): P => [x(v), y(r.Y[i]!)]);
      return a + slim(p.length > 400 ? p : rounded(p, 0.45), 0.5).length;
    }, 0),
    fine1 = many1 > 260 ? 1 : 0.5,
    w = s.w > 240 ? 2.6 : 2.1,
    line = (layer: Layer, t: Tone, p: P[], k = 1) => fine(s, layer, t, joined(slim(p.length > 400 ? p : rounded(p, 0.45), fine1)), w * k);
  if (L.edge.length > 1) s.line("guides", joined(L.edge.map((q): P => [x(q[0]), y(q[1])])), "gx-guide gx-dots");
  for (const on1 of [false, true])
    specks(
      s,
      "marks",
      on1 ? "strong" : "soft",
      L.starts.filter((q) => (q.end === first) === on1).map((q): P => [x(q.x), y(q.y)]),
      1.6,
      { hold: false },
    );
  for (const r of [...L.runs].sort((a, b) => Number(dark.has(a.k)) - Number(dark.has(b.k)))) {
    const p = r.X.map((v, i): P => [x(v), y(r.Y[i]!)]),
      t: Tone = dark.has(r.k) ? "strong" : "soft",
      part = S ? ([S.a, S.b] as const) : (one ?? null),
      q = back?.find((l) => l.run === r);
    if (q && q.legs.length && dark.has(r.k)) {
      const gaps: string[] = [];
      if (q.area)
        for (let px = x0 + 3; px < x0 + W; px += 6) {
          const a = on(q, q.up, x.back(px)),
            b = on(q, q.down, x.back(px));
          if (a !== null && b !== null) gaps.push(`M${r1(px)} ${r1(y(a))}V${r1(y(b))}`);
        }
      fine(s, "marks", "soft", gaps.join(""), 1);
      const m = q.legs.at(-1)!;
      line("marks", "soft", p.slice(0, m.a + 1));
      line("finding", "strong", p.slice(m.a, m.b + 1), 1.15);
    } else if (part) {
      line("marks", "soft", p, 0.8);
      line("finding", "strong", p.slice(part[0], part[1] + 1), 1.2);
      heads(s, "finding", "strong", p.slice(part[0], part[1] + 1), [0.5], taken, 7);
    } else line(t === "strong" ? "finding" : "marks", t, p, L.runs.length > 6 ? 0.9 : 1);
    p.forEach((a, i) => {
      if (i % Math.max(1, Math.floor(p.length / 14)) === 0) marks.push({ x: a[0], y: a[1], k: r.rows[i]!, shade: t });
    });
  }
  L.ends.forEach((e, k) => {
    if (e.runs) s.marks("finding", k === first ? "strong" : "soft", [[x(e.x), y(e.y)]], 5.4, { halo: true });
  });
  if (L.kind === "track")
    for (const r of L.runs) {
      full(s, "finding", dark.has(r.k) ? "strong" : "soft", x(r.X.at(-1)!), y(r.Y.at(-1)!), 4.6);
      open(s, "finding", x(r.X[0]!), y(r.Y[0]!), 3.6);
    }
  const mid = parting(L);
  if (mid) open(s, "finding", x(mid.x), y(mid.y), 4.6);
  answers(s, f, g, marks, firstOf(marks));
}
