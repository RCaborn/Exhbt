import {
  cap,
  colOf,
  finish,
  fine,
  footAxis,
  has,
  kept,
  leftAxis,
  low,
  made as column,
  groups,
  number,
  r1,
  scale,
  set,
  ticks,
  titleOf,
  EDGE,
  LEAD,
} from "../kit";
import { leftRoom } from "@/components/graphs/draw/plane";
import { plainName } from "../../num";
import { answers, specks, bare, joined, measures, pin, saysOf, slim, splitBy, wordsBy, type Kind, type P } from "./shared";
import type { Col } from "../../table";
import type { Graph, Material, Offer, Scene, Table, Vouched } from "../types";

/**
 * Two things that change together, one against the other: each run a path from where it starts to where it ends. Where the write-up gives the equations and the runs in
 * the file bear them out, a small arrow for every start on a grid says which way things go from there, and its shade says how it ends.
 */
const SPOKEN =
    /\b(?:phase (?:plane|portrait|space|diagram)|trajector\w+|equilibri\w+|resting points?|steady states?|fixed points?|stationary points?|limit cycles?|attractors?|saddle|nullclines?)\b|\bd[a-z]\s?\/\s?dt\b/i,
  TIME = /^(?:t|time|step|day|days|hours?|weeks?|years?|generation|tick)\b/i;

/* ---------------- the equations ---------------- */

type Field = (x: number, y: number) => [number, number];
const FN: Record<string, (v: number) => number> = {
  exp: Math.exp,
  ln: Math.log,
  log: Math.log,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  tanh: Math.tanh,
  sqrt: Math.sqrt,
  abs: Math.abs,
};
type Expr = (v: Record<string, number>) => number;
/** "x(3 \u2212 x \u2212 2y)" as a sum to work out: letters are amounts, side by side they are multiplied, and nothing else is understood. Null where anything is left over. */
function parse(raw: string, known: ReadonlySet<string>): Expr | null {
  const s = raw
    .replace(/[\u2212\u2013]/g, "-")
    .replace(/[\u00d7\u00b7\u22c5]/g, "*")
    .replace(/\u00b2/g, "^2")
    .replace(/\u00b3/g, "^3")
    .replace(/\*\*/g, "^")
    .replace(/\s+/g, "");
  if (!s || s.length > 160) return null;
  let i = 0,
    bad = false;
  const sum = (): Expr => {
    let a = prod();
    while (s[i] === "+" || s[i] === "-") {
      const up = s[i++] === "+",
        l = a,
        r = prod();
      a = up ? (v) => l(v) + r(v) : (v) => l(v) - r(v);
    }
    return a;
  };
  const prod = (): Expr => {
    let a = sign();
    for (;;) {
      const c = s[i];
      if (c === "*") {
        i++;
        const l = a,
          r = sign();
        a = (v) => l(v) * r(v);
      } else if (c === "/") {
        i++;
        const l = a,
          r = sign();
        a = (v) => l(v) / r(v);
      } else if (c && /[a-z0-9.(\u03b1-\u03c9]/i.test(c)) {
        const l = a,
          r = power();
        a = (v) => l(v) * r(v);
      } else return a;
    }
  };
  const sign = (): Expr => {
    if (s[i] === "-") {
      i++;
      const r = sign();
      return (v) => -r(v);
    }
    if (s[i] === "+") i++;
    return power();
  };
  const power = (): Expr => {
    const b = atom();
    if (s[i] === "^") {
      i++;
      const e = sign();
      return (v) => b(v) ** e(v);
    }
    return b;
  };
  const atom = (): Expr => {
    const n = /^\d+(?:\.\d+)?|^\.\d+/.exec(s.slice(i));
    if (n) {
      i += n[0].length;
      const v = Number(n[0]);
      return () => v;
    }
    if (s[i] === "(") {
      i++;
      const e = sum();
      if (s[i] !== ")") bad = true;
      i++;
      return e;
    }
    const w = /^[a-z\u03b1-\u03c9]+/i.exec(s.slice(i))?.[0];
    if (w) {
      const f = Object.keys(FN).find((q) => w.startsWith(q) && s[i + q.length] === "(");
      if (f) {
        i += f.length + 1;
        const e = sum();
        if (s[i] !== ")") bad = true;
        i++;
        return (v) => FN[f]!(e(v));
      }
      const k = known.has(w) ? w : w[0]!;
      if (!known.has(k)) bad = true;
      i += k.length;
      return (v) => v[k]!;
    }
    bad = true;
    i++;
    return () => NaN;
  };
  const e = sum();
  return bad || i < s.length ? null : e;
}
const FIELDS = new Map<string, Field | null>();
/** The two rates as the write-up gives them, kept on the recipe as text: the letters, the sums, and the letters that stand for a fixed number. */
function fieldOf(eq: readonly string[]): Field | null {
  const key = eq.join("|");
  if (FIELDS.has(key)) return FIELDS.get(key)!;
  const [a, b, ea, eb, ...fixed] = eq,
    own = Object.fromEntries(fixed.map((q) => q.split("=")).map(([k, v]) => [k!, Number(v)])),
    known = new Set([a!, b!, ...Object.keys(own)]),
    fx = ea ? parse(ea, known) : null,
    fy = eb ? parse(eb, known) : null,
    res: Field | null =
      fx && fy
        ? (x, y) => {
            const v = { ...own, [a!]: x, [b!]: y };
            return [fx(v), fy(v)];
          }
        : null;
  if (FIELDS.size > 60) FIELDS.clear();
  FIELDS.set(key, res);
  return res;
}
function equations(m: Material): string[] | null {
  for (const text of [wordsBy(m), m.text]) {
    const q = [...text.matchAll(/\bd([a-z])\s?\/\s?dt\s?=\s?([^=\n;]+?)(?=\s*(?:,|;|\.(?:\s|$)|\n|$|\band\b\s*d[a-z]\s?\/|\bwhere\b|\bwith\b))/gi)],
      two = [...new Map(q.map((e) => [e[1]!, e[2]!.trim().replace(/[.,]$/, "")])).entries()].slice(0, 2);
    if (two.length < 2) continue;
    const fixed = [...text.matchAll(/(?<![\w/])([a-z\u03b1-\u03c9])\s?=\s?(-?\d+(?:\.\d+)?)(?![\w(])/gi)]
        .filter((e) => e[1] !== two[0]![0] && e[1] !== two[1]![0])
        .map((e) => `${e[1]}=${e[2]}`),
      eq = [two[0]![0], two[1]![0], two[0]![1], two[1]![1], ...new Set(fixed)];
    if (fieldOf(eq)) return eq;
  }
  return null;
}
const step = (f: Field, x: number, y: number, h: number): P => {
  const [a1, b1] = f(x, y),
    [a2, b2] = f(x + (a1 * h) / 2, y + (b1 * h) / 2),
    [a3, b3] = f(x + (a2 * h) / 2, y + (b2 * h) / 2),
    [a4, b4] = f(x + a3 * h, y + b3 * h);
  return [x + (h * (a1 + 2 * a2 + 2 * a3 + a4)) / 6, y + (h * (b1 + 2 * b2 + 2 * b3 + b4)) / 6];
};
/** Where a start ends up: followed until it hardly moves, or gives up. */
function follow(f: Field, x: number, y: number, size: number): P | null {
  let q: P = [x, y];
  for (let k = 0; k < 4000; k++) {
    const [a, b] = f(q[0], q[1]),
      v = Math.hypot(a, b);
    if (!Number.isFinite(v)) return null;
    if (v < size * 1e-6) return q;
    const h = Math.min(0.1, (size * 0.02) / v),
      n = step(f, q[0], q[1], Math.max(h, 0.002));
    if (!Number.isFinite(n[0]) || Math.hypot(n[0], n[1]) > size * 50) return null;
    q = n;
  }
  return q;
}

/* ---------------- asking the graph ---------------- */

type Run = { k: number; name: string; rows: number[]; X: number[]; Y: number[]; end: number };
type Rest = { x: number; y: number; saddle: boolean };
type Lie = {
  runs: Run[];
  /** Where runs end, the one the title is about first. */ ends: { x: number; y: number; name: string; runs: number }[];
  /** Each scale's two ends. */ bx: P;
  by: P;
  top: number;
  grid: { x: number; y: number; dx: number; dy: number; end: number }[];
  side: number;
  rests: Rest[];
  edge: P[];
  field: Field | null;
};
const LIE = new WeakMap<Graph, Lie>(),
  eqOf = (g: Graph) => set<string[]>(g, "eq", []);
type Laid = Pick<Lie, "grid" | "rests" | "edge">;
const GRIDS = new Map<string, Laid>();
function lieOf(g: Graph): Lie {
  const had = LIE.get(g);
  if (had) return had;
  const X = g.val("x"),
    Y = g.val("y"),
    by = g.col("name"),
    runs = (by?.levels ?? [""]).flatMap((name, k): Run[] => {
      const rows = Array.from({ length: g.n }, (_, i) => i).filter((i) => (!by || by.v![i] === k) && X[i] !== null && Y[i] !== null);
      return rows.length > 1 ? [{ k, name, rows, X: rows.map((i) => X[i]!), Y: rows.map((i) => Y[i]!), end: -1 }] : [];
    });
  const [bx, by1] = boxes(runs),
    top = Math.max(bx[1], by1[1]),
    wx = bx[1] - bx[0],
    wy = by1[1] - by1[0],
    far = (x: number, y: number) => Math.hypot(x / wx, y / wy),
    near = 0.05,
    ends: Lie["ends"] = [],
    put = (x: number, y: number): number => {
      let k = ends.findIndex((e) => far(e.x - x, e.y - y) < near);
      if (k < 0) {
        ends.push({ x, y, name: "", runs: 0 });
        k = ends.length - 1;
      }
      return k;
    };
  // A run has ended where it hardly moves over its last tenth.
  for (const r of runs) {
    const n = r.X.length,
      a = Math.floor(n * 0.9),
      x = r.X[n - 1]!,
      y = r.Y[n - 1]!;
    if (n > 5 && far(r.X[a]! - x, r.Y[a]! - y) < near) {
      r.end = put(x, y);
      ends[r.end]!.runs++;
    }
  }
  const field = fieldOf(eqOf(g)),
    side = Math.max(1, Math.min(60, set(g, "side", 15)));
  let laid: Laid = { grid: [], rests: [], edge: [] };
  if (field && ends.length && bx[0] === 0 && by1[0] === 0) {
    const key = `${eqOf(g).join("|")}|${side}|${bx.join()}|${by1.join()}|${ends.map((e) => `${r1(e.x)},${r1(e.y)}`).join()}`,
      had2 = GRIDS.get(key);
    if (had2) laid = had2;
    else {
      // Worked out with each scale from nothing to one, so that a few foxes and thousands of rabbits are followed alike.
      const F: Field = (x, y) => {
          const [a, b] = field(x * wx, y * wy);
          return [a / wx, b / wy];
        },
        rests: Rest[] = [],
        small = 1e-4,
        slopes = (x: number, y: number) => {
          const [a, b] = F(x, y),
            [ax, bx1] = F(x + small, y),
            [ay, by2] = F(x, y + small);
          return { a, b, A: (ax - a) / small, B: (ay - a) / small, C: (bx1 - b) / small, D: (by2 - b) / small };
        };
      for (let i = 0; i <= 8; i++)
        for (let j = 0; j <= 8; j++) {
          let x = i / 8,
            y = j / 8;
          for (let k = 0; k < 40; k++) {
            const { a, b, A, B, C, D } = slopes(x, y),
              det = A * D - B * C;
            if (!det || !Number.isFinite(det)) break;
            x -= (D * a - B * b) / det;
            y -= (A * b - C * a) / det;
          }
          const [a, b] = F(x, y);
          if (Math.hypot(a, b) < 1e-6 && x > -0.01 && y > -0.01 && x < 1.02 && y < 1.02 && !rests.some((r) => Math.hypot(r.x - x, r.y - y) < 0.01)) {
            const { A, B, C, D } = slopes(x, y);
            rests.push({ x: Math.abs(x) < 1e-6 ? 0 : x, y: Math.abs(y) < 1e-6 ? 0 : y, saddle: A * D - B * C < 0 });
          }
        }
      const grid: Lie["grid"] = [];
      for (let j = 1; j <= side; j++)
        for (let i = 1; i <= side; i++) {
          const x = i / side,
            y = j / side,
            to = follow(F, x, y, 1),
            [dx, dy] = F(x, y);
          grid.push({ x: x * wx, y: y * wy, dx, dy, end: to ? ends.findIndex((e) => Math.hypot(e.x / wx - to[0], e.y / wy - to[1]) < near) : -1 });
        }
      // The line between one end and the other runs back out of the resting point that lies between them.
      const mid = rests.find((r) => r.saddle && r.x > near && r.y > near),
        edge: P[] = [];
      if (mid && new Set(grid.map((q) => q.end)).size > 1) {
        const { A, B, C, D } = slopes(mid.x, mid.y),
          tr = A + D,
          root = Math.sqrt(Math.max(0, (tr * tr) / 4 - (A * D - B * C))),
          l = tr / 2 - root,
          v: P = Math.abs(B) > 1e-9 ? [B, l - A] : [l - D, C],
          n = Math.hypot(v[0], v[1]) || 1,
          back: Field = (x, y) => {
            const [p, q] = F(x, y);
            return [-p, -q];
          };
        for (const way1 of [-1, 1]) {
          let q: P = [mid.x + ((way1 * v[0]) / n) * 1e-3, mid.y + ((way1 * v[1]) / n) * 1e-3];
          const line: P[] = [];
          for (let k = 0; k < 3000; k++) {
            line.push(q);
            const sp = Math.hypot(...back(q[0], q[1]));
            if (
              !(sp > 1e-6) ||
              rests.some((r) => r !== mid && Math.hypot(r.x - q[0], r.y - q[1]) < 0.012) ||
              q[0] < 0 ||
              q[1] < 0 ||
              q[0] > 1.03 ||
              q[1] > 1.03
            )
              break;
            q = step(back, q[0], q[1], Math.min(0.05, 0.01 / sp));
          }
          edge.push(...(way1 < 0 ? line.reverse() : line));
        }
      }
      laid = {
        grid,
        rests: rests.map((r) => ({ ...r, x: r.x * wx, y: r.y * wy })),
        edge: slim(
          edge.filter((q) => q[0] >= 0 && q[1] >= 0 && q[0] <= 1 && q[1] <= 1),
          0.002,
        ).map((q): P => [q[0] * wx, q[1] * wy]),
      };
      if (GRIDS.size > 30) GRIDS.clear();
      GRIDS.set(key, laid);
    }
  }
  const nx = g.name("x"),
    ny = g.name("y"),
    none = bx[0] === 0 && by1[0] === 0 && set(g, "alive", false),
    nil = 0.03;
  for (const e of ends)
    e.name = !none
      ? ends.length > 1
        ? `Ends at ${at(e.x)}, ${at(e.y)}`
        : "All end here"
      : e.x / wx <= nil && e.y / wy <= nil
        ? "Neither left"
        : e.y / wy <= nil
          ? `Only ${low(nx)}`
          : e.x / wx <= nil
            ? `Only ${low(ny)}`
            : "Both";
  const res: Lie = { runs, ends, bx, by: by1, top, field, side, ...laid };
  LIE.set(g, res);
  return res;
}
/** The end of the scale: a round number no further off than it has to be. */
const nice2 = (v: number): number => {
  const p = 10 ** Math.floor(Math.log10(v)),
    q = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((k) => k * p >= v * 0.999)!;
  return Number((q * p).toPrecision(6));
};
/** A run as it is drawn: its own readings, and between two of them the way the equations go, where the write-up's are borne out. */
/** Readings far apart on a bend are joined by a bend through every one of them. */
function rounded(r: Run): P[] {
  const p = r.X.map((v, i): P => [v, r.Y[i]!]),
    out: P[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[i - 1] ?? p[i]!, p[i]!, p[i + 1]!, p[i + 2] ?? p[i + 1]!];
    for (let k = 0; k < 6; k++) {
      const t = k / 6,
        at1 = (j: 0 | 1) =>
          0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([at1(0), at1(1)]);
    }
  }
  out.push(p.at(-1)!);
  return out;
}
function traced(g: Graph, L: Lie, r: Run): P[] {
  const T = g.val("t"),
    f = L.field;
  if (r.X.length > 400) return r.X.map((v, i): P => [v, r.Y[i]!]);
  if (!f) return rounded(r);
  const out: P[] = [];
  r.X.forEach((x0, i) => {
    const y0 = r.Y[i]!,
      a = T[r.rows[i]!],
      b = T[r.rows[i + 1]!];
    out.push([x0, y0]);
    if (typeof a !== "number" || typeof b !== "number") return;
    const mine: P[] = [],
      h = (b - a) / 5;
    let q: P = [x0, y0];
    for (let k = 1; k < 5; k++) mine.push((q = step(f, q[0], q[1], h)));
    q = step(f, q[0], q[1], h);
    if (Math.hypot((q[0] - r.X[i + 1]!) / (L.bx[1] - L.bx[0]), (q[1] - r.Y[i + 1]!) / (L.by[1] - L.by[0])) < 0.01) out.push(...mine);
  });
  return out;
}
/** Each scale's ends. Two amounts of one kind share theirs, from nothing; a height and a speed have their own, and can go below it. */
function boxes(runs: readonly Run[]): [P, P] {
  const X = runs.flatMap((r) => r.X),
    Y = runs.flatMap((r) => r.Y),
    ends = (v: number[]): P => v.reduce<P>((a, q) => [Math.min(a[0], q), Math.max(a[1], q)], [Infinity, -Infinity]),
    [x0, x1] = ends(X),
    [y0, y1] = ends(Y),
    most = Math.max(x1, y1, 1e-9);
  if (x0 >= 0 && y0 >= 0)
    return x1 > most / 2.5 && y1 > most / 2.5
      ? [
          [0, nice2(most)],
          [0, nice2(most)],
        ]
      : [
          [0, nice2(x1 || 1)],
          [0, nice2(y1 || 1)],
        ];
  const own = (a: number, b: number): P => {
    const q = nice2(Math.max(Math.abs(a), Math.abs(b)) || 1);
    return a >= 0 ? [0, q] : [-nice2(-a), b > 0 ? nice2(b) : 0];
  };
  return [own(x0, x1), own(y0, y1)];
}
/** The end drawn dark: the one the title names, or the one the first run comes to. */
const lead = (g: Graph): number => {
  const L = lieOf(g),
    t = titleOf(g).toLowerCase(),
    k = L.ends.findIndex((e) => e.name !== "Both" && t.includes(low(e.name.replace(/^Only /, ""))));
  return k >= 0 ? k : Math.max(0, L.runs[0]?.end ?? 0);
};
/** Whether the counts on the grid are the write-up's own: only then are they anybody's to claim. */
const counted = (g: Graph) => set(g, "counted", false);
const at = (v: number, dp = 1) => number(v, Math.abs(v - Math.round(v)) < 0.005 ? 0 : dp);

/* ---------------- the form ---------------- */

type Way = { x: Col; y: Col; time?: Col; by?: Col };
function way(t: Table, m: Material): Way | null {
  if (!m.sentences.some((q) => SPOKEN.test(q.text))) return null;
  const split = splitBy(t, 40),
    cs = measures(t).filter((c) => c !== split?.col),
    time = cs.find((c) => TIME.test(plainName(c.name))),
    two = cs.filter((c) => c !== time);
  if (two.length !== 2 || kept(t).length < 20 || (!time && !split)) return null;
  const [x, y] = two as [Col, Col];
  return { x, y, ...(time ? { time } : {}), ...(split ? { by: split.col } : {}) };
}
/** "x is grey squirrels and y is red": what the write-up calls each, and the noun they share. */
function called(m: Material, eq: readonly string[] | null, cols: readonly [Col, Col]): [string, string] {
  const own = cols.map((c) => cap(plainName(c.name))) as [string, string];
  if (!eq) return own;
  const text = wordsBy(m),
    of = (v: string) =>
      new RegExp(
        `(?<![\\w/])${v}\\b (?:is|for|=|stands for|counts|means) (?:the |number of |population of )*([a-z][a-z ]{2,28}?)(?= and |,|\\.|;|\\)| where| with|$)`,
        "i",
      )
        .exec(text)?.[1]
        ?.trim(),
    a = of(eq[0]!),
    b = of(eq[1]!),
    fits = (w: string | undefined, c: Col) => !!w && w.toLowerCase().includes(plainName(c.name).toLowerCase().slice(0, 4));
  if (!fits(a, cols[0]) || !fits(b, cols[1])) return own;
  const noun = a!.split(" ").slice(1).join(" ");
  return [cap(a!), cap(noun && b!.split(" ").length === 1 ? `${b} ${noun}` : b!)];
}
export const plane: Kind = {
  offers(t, m) {
    const w = way(t, m);
    if (!w) return [];
    const n = (c: Col) => low(plainName(c.name));
    return [
      {
        form: "curve",
        table: t.id,
        parts: { x: w.x.name, y: w.y.name, ...(w.time ? { t: w.time.name } : {}), ...(w.by ? { name: w.by.name } : {}) },
        set: { kind: "plane" },
        says: `${n(w.y)} against ${n(w.x)}, each run a path from its start to where it ends`,
      } satisfies Offer,
    ];
  },
  made(f, o, words, m) {
    const t = m.tables.find((q) => q.id === o.table),
      x = t && colOf(t, o.parts.x),
      y = t && colOf(t, o.parts.y);
    if (!t || !x || !y) return { miss: "no such table" };
    const time = colOf(t, o.parts.t),
      by = colOf(t, o.parts.name),
      rows = kept(t)
        .filter((i) => has(x, i) && has(y, i) && (!time || has(time, i)))
        .slice(0, 6000),
      notes: string[] = [],
      S: NonNullable<Offer["set"]> = { ...o.set };
    const X = rows.map((i) => x.num![i]!),
      Y = rows.map((i) => y.num![i]!),
      T = time ? rows.map((i) => time.num![i]!) : null,
      who = by ? rows.map((i) => (by.num ? `${cap(plainName(by.name))} ${by.raw[i]}` : cap(by.raw[i]!))) : null;
    let eq = equations(m);
    // The equations are believed where the runs move as they say: each step of the file against the rate half way along it.
    if (eq && T) {
      const off = (f1: Field, turn: boolean): number => {
          const e: number[] = [];
          for (let k = 1; k < rows.length; k++) {
            const h = T[k]! - T[k - 1]!;
            if (h <= 0 || (who && who[k] !== who[k - 1])) continue;
            const [a, b] = turn ? [Y, X] : [X, Y],
              q = step(f1, a[k - 1]!, b[k - 1]!, h),
              long = Math.hypot(a[k]! - a[k - 1]!, b[k]! - b[k - 1]!);
            if (long > 1e-3) e.push(Math.hypot(q[0] - a[k]!, q[1] - b[k]!) / long);
          }
          e.sort((a, b) => a - b);
          return e.length > 5 ? e[Math.floor(e.length / 2)]! : Infinity;
        },
        f1 = fieldOf(eq)!,
        same = off(f1, false),
        turned = off(f1, true);
      if (Math.min(same, turned) > 0.1) eq = null;
      else if (turned < same) eq = [eq[1]!, eq[0]!, eq[3]!, eq[2]!, ...eq.slice(4)];
    } else eq = null;
    if (
      /\b(?:species|populations?|animals?|prey|predators?|competit\w+|coexist\w*|surviv\w*|extinct\w*|die[sd]? out|wins?|yeasts?|bacteria|cells|strains?|share)\b/i.test(
        wordsBy(m),
      )
    )
      S.alive = true;
    const [nx, ny] = called(m, eq, [x, y]),
      data = {
        rows: rows.length,
        cols: [
          column("x", X, x.dp, x.unit),
          column("y", Y, y.dp, y.unit),
          ...(T ? [column("t", T, time!.dp, time!.unit)] : []),
          ...(who ? [groups("name", who)] : []),
        ],
      },
      names = { x: nx, y: ny, row: "reading", rows: "readings", name: by ? cap(plainName(by.name)) : "Run" };
    if (eq) {
      S.eq = eq;
      const says = saysOf(m),
        sq = says.map((w) => w.v).find((v) => v >= 49 && v <= 900 && Number.isInteger(Math.sqrt(v)));
      S.side = sq ? Math.sqrt(sq) : 15;
      const L = lieOf(bare(S, data)),
        n = L.ends.map((_, k) => L.grid.filter((q) => q.end === k).length);
      if (sq && n.filter((v) => says.some((w) => w.v === v)).length >= Math.min(2, n.length)) S.counted = true;
      notes.push(`The arrows come from the equations in the write-up, which move as the ${number(new Set(who ?? []).size || 1, 0)} runs in the file do`);
    }
    return finish(f, { t, data, names, set: S, notes, y: ["x", "y"], ...(who ? { by: "name" } : {}) }, words, wordsBy(m));
  },
  facts(g) {
    const L = lieOf(g),
      first = lead(g),
      out: Vouched[] = [],
      order = L.ends.map((_, k) => k).sort((a, b) => Number(b === first) - Number(a === first));
    if (counted(g)) {
      for (const k of order)
        out.push({ key: `grid:${k}`, value: L.grid.filter((q) => q.end === k).length, dp: 0, says: `starts that end with ${low(L.ends[k]!.name)}` });
      out.push({ key: "starts", value: L.grid.length, dp: 0, says: "starts starting points in all" });
    }
    for (const k of order) {
      const e = L.ends[k]!;
      out.push(
        { key: `runs:${k}`, value: e.runs, dp: 0, says: `runs that end with ${low(e.name)}` },
        { key: `endX:${k}`, value: e.x, dp: g.col("x")?.dp ?? 1, says: `${low(g.name("x"))} at the end ${low(e.name)}` },
        { key: `endY:${k}`, value: e.y, dp: g.col("y")?.dp ?? 1, says: `${low(g.name("y"))} at the end ${low(e.name)}` },
      );
    }
    if (L.rests.length) out.push({ key: "rests", value: L.rests.length, dp: 0, says: "resting points equilibria" });
    L.runs
      .slice(0, 12)
      .forEach((r) =>
        out.push(
          { key: `fromX:${r.k}`, value: r.X[0]!, dp: g.col("x")?.dp ?? 1, says: `${low(g.name("x"))} at the start of ${r.name}` },
          { key: `fromY:${r.k}`, value: r.Y[0]!, dp: g.col("y")?.dp ?? 1, says: `${low(g.name("y"))} at the start of ${r.name}` },
        ),
      );
    out.push({ key: "runs", value: L.runs.length, dp: 0, says: "runs paths in all" }, { key: "rows", value: g.n, dp: 0, says: "readings in all" });
    return out;
  },
  draw(f, s, g) {
    const L = lieOf(g),
      first = lead(g),
      z = s.tag,
      big = s.phone ? 18 : 20,
      yt = ticks(L.by[0], L.by[1], 3),
      xt = ticks(L.bx[0], L.bx[1], 3),
      left = leftRoom(s, yt) + 4,
      apart = L.bx.join() !== L.by.join(),
      W = Math.min(s.w - EDGE - left - 4, s.phone ? 400 : apart ? 660 : 480),
      H = W * (s.phone ? 1 : apart ? 0.6 : 0.92),
      top = z * LEAD + 16,
      foot = top + H,
      right = left + W,
      x = scale(L.bx[0], L.bx[1], left, right),
      y = scale(L.by[0], L.by[1], foot, top),
      marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [],
      paths: P[] = [],
      shadeOf = (end: number) => (end === first ? ("strong" as const) : ("soft" as const));
    leftAxis(s, y, yt, left, right, g.title("y"), 0);
    s.h = footAxis(s, x, xt, foot, left, right, g.title("x"));
    if (L.grid.length) {
      const long = (W / L.side) * 0.5,
        head = Math.min(3, long * 0.36),
        arrow = (q: Lie["grid"][number]): string => {
          const n = Math.hypot(q.dx, q.dy);
          if (!n) return "";
          const a = q.dx / n,
            b = -q.dy / n,
            x0 = x(q.x) - (a * long) / 2,
            y0 = y(q.y) - (b * long) / 2,
            x1 = x0 + a * long,
            y1 = y0 + b * long;
          for (const v of [0, 0.5, 1]) s.room.dot(x0 + a * long * v, y0 + b * long * v, 1);
          return `M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}M${r1(x1 - head * (a + b * 0.7))} ${r1(y1 - head * (b - a * 0.7))}L${r1(x1)} ${r1(y1)}L${r1(x1 - head * (a - b * 0.7))} ${r1(y1 - head * (b + a * 0.7))}`;
        };
      for (const on of [false, true])
        fine(
          s,
          "marks",
          on && L.ends.length > 1 ? "strong" : "soft",
          L.grid
            .filter((q) => q.end >= 0 && (q.end === first) === on)
            .map(arrow)
            .join(""),
          s.phone ? 1 : 1.2,
        );
    }
    for (const r of [...L.runs].sort((a, b) => Number(a.end === first) - Number(b.end === first))) {
      const on = r.end === first,
        pts = r.X.map((v, i): P => [x(v), y(r.Y[i]!)]),
        way1 = slim(
          traced(g, L, r).map((q): P => [x(q[0]), y(q[1])]),
          0.15,
        ),
        shade = shadeOf(r.end);
      for (const [k, p] of way1.entries())
        if (k) {
          const o = way1[k - 1]!,
            n = Math.ceil(Math.hypot(p[0] - o[0], p[1] - o[1]) / 6) || 1;
          for (let j = 0; j < n; j++) paths.push([o[0] + ((p[0] - o[0]) * j) / n, o[1] + ((p[1] - o[1]) * j) / n]);
        }
      s.add(on ? "finding" : "groups", `<path class="gx-l gx-fine gx-under" style="--w:5px;--c:var(--g-ground)" d="${joined(way1)}"/>`);
      fine(s, on ? "finding" : "groups", shade, joined(way1), s.phone ? 2.2 : 2.6);
      for (const [k, p] of pts.entries()) {
        s.room.dot(p[0], p[1], 2);
        marks.push({ x: p[0], y: p[1], k: r.rows[k]!, shade });
      }
      if (!L.field && pts.length <= 80) specks(s, on ? "finding" : "groups", shade, pts, s.phone ? 1.8 : 2.2);
      pin(s, on ? "finding" : "groups", pts[0]![0], pts[0]![1], s.phone ? 3 : 3.4);
    }
    L.edge.forEach((q, k) => {
      const o = L.edge[k - 1];
      if (!o) return;
      const a: P = [x(o[0]), y(o[1])],
        b: P = [x(q[0]), y(q[1])],
        n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6) || 1;
      for (let j = 0; j <= n; j++) paths.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]);
    });
    // Where they end is named, and so is the balance that doesn't hold.
    const plot = { x: left + 4, y: top - 2, w: s.w - EDGE - left - 4, h: H - 4 };
    L.ends.forEach((e, k) => {
      if (!e.runs) return;
      const px = x(e.x),
        py = y(e.y),
        on = k === first,
        r = s.phone ? 6 : 7;
      s.marks("finding", shadeOf(k), [[px, py]], r, { halo: true });
      s.room.hold({ x: px - r, y: py - r, w: 2 * r, h: 2 * r }, "mark");
      const n = counted(g) ? [{ text: `${L.grid.filter((q) => q.end === k).length} starts` }] : [],
        words = e.name.split(" "),
        more = words.length > 2 && !/\d/.test(e.name),
        one = [{ text: e.name, weight: "f" as const, size: big }, ...n],
        two = [
          { text: words.slice(0, 2).join(" "), weight: "f" as const, size: big },
          { text: words.slice(2).join(" "), weight: "f" as const, size: big },
          ...n,
        ];
      plate(
        s,
        [
          one,
          ...(more ? [two] : []),
          ...(L.grid.length
            ? []
            : [
                [{ text: e.name, weight: "b" as const }, ...n],
                ...(more ? [two.map((q) => ("weight" in q ? { text: q.text, weight: "b" as const } : q))] : []),
              ]),
        ],
        px,
        py,
        r,
        plot,
        paths,
        on ? 1 : 0,
      );
    });
    const mid = L.rests.find((r) => r.saddle && r.x > L.bx[1] * 0.05 && r.y > L.by[1] * 0.05);
    if (mid) {
      const px = x(mid.x),
        py = y(mid.y);
      pin(s, "finding", px, py, s.phone ? 5 : 6);
      const both = L.ends.length > 1 && L.ends.every((e) => e.name !== "Both"),
        say1 = both ? ["Both, but never", "for long"] : ["A balance that", "never holds"];
      plate(s, [[{ text: say1.join(" ") }], say1.map((text) => ({ text }))], px, py, 7, plot, paths, 1);
    }
    // The line that parts them stops either side of any words on its way.
    const clear = HELD.get(s) ?? [],
      parts: P[][] = [[]];
    L.edge.forEach((q, k) => {
      const o = L.edge[Math.max(0, k - 1)]!,
        a: P = [x(o[0]), y(o[1])],
        b: P = [x(q[0]), y(q[1])],
        n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1;
      for (let j = k ? 1 : n; j <= n; j++) {
        const p: P = [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n];
        if (clear.some((c) => p[0] > c.x - 5 && p[0] < c.x + c.w + 5 && p[1] > c.y - 3 && p[1] < c.y + c.h + 3)) {
          if (parts.at(-1)!.length) parts.push([]);
        } else parts.at(-1)!.push(p);
      }
    });
    for (const q of parts) if (q.length > 1) s.line("guides", joined(slim(q, 0.1)), "gx-guide gx-dots");
    answers(s, f, g, marks, []);
  },
  tile(f, s, g) {
    const L = lieOf(g),
      first = lead(g),
      H = s.tall ?? s.w * 0.75,
      side = Math.min(H, s.w) - 16,
      x0 = (s.w - side) / 2,
      x = scale(L.bx[0], L.bx[1], x0, x0 + side),
      y = scale(L.by[0], L.by[1], 8 + side, 8),
      marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [];
    s.h = H;
    if (L.edge.length > 1) s.line("guides", joined(L.edge.map((q): P => [x(q[0]), y(q[1])])), "gx-guide");
    for (const r of [...L.runs].sort((a, b) => Number(a.end === first) - Number(b.end === first))) {
      const pts = r.X.map((v, i): P => [x(v), y(r.Y[i]!)]),
        shade = r.end === first ? ("strong" as const) : ("soft" as const);
      fine(
        s,
        r.end === first ? "finding" : "marks",
        shade,
        joined(
          slim(
            (L.field ? r.X.map((v, i): P => [v, r.Y[i]!]) : traced(g, L, r)).map((q): P => [x(q[0]), y(q[1])]),
            0.8,
          ),
        ),
        2,
      );
      pts.forEach((p, k) => {
        if (k % Math.max(1, Math.floor(pts.length / 12)) === 0) marks.push({ x: p[0], y: p[1], k: r.rows[k]!, shade });
      });
    }
    L.ends.forEach((e, k) => {
      if (e.runs) s.marks("finding", k === first ? "strong" : "soft", [[x(e.x), y(e.y)]], 5);
    });
    answers(s, f, g, marks, []);
  },
  count(g, brief) {
    const L = lieOf(g),
      e = L.ends[lead(g)],
      n = L.runs.length;
    return L.grid.length && e
      ? brief
        ? L.ends.length > 1
          ? `${L.grid.length} starts. Bold arrows end with ${low(e.name)}.`
          : `${L.grid.length} starts, and where each one goes.`
        : L.ends.length > 1
          ? `An arrow for each of ${L.grid.length} starts, bold where it ends with ${low(e.name)}. ${n} are followed all the way.`
          : `An arrow for each of ${L.grid.length} starts, and ${n} runs followed all the way from their open dots.`
      : `${n} runs, each from its open dot to where it ends.`;
  },
  speak(g) {
    const L = lieOf(g);
    return `${g.name("y")} against ${low(g.name("x"))}, ${L.runs.length} runs followed from start to end. ${L.ends.map((e, k) => `${e.runs} ${/^(?:Only|Neither|Both)/.test(e.name) ? `end with ${low(e.name)}, at` : "end at"} ${at(e.x)} and ${at(e.y)}${L.grid.length ? `, and so do ${L.grid.filter((q) => q.end === k).length} of ${L.grid.length} starts on a grid` : ""}`).join("; ")}.`;
  },
  table(g) {
    const L = lieOf(g),
      dx = Math.min(2, g.col("x")?.dp ?? 1),
      dy = Math.min(2, g.col("y")?.dp ?? 1);
    return {
      heads: [g.name("name"), `${g.name("x")} at the start`, `${g.name("y")} at the start`, `${g.name("x")} at the end`, `${g.name("y")} at the end`],
      rows: L.runs.slice(0, 40).map((r) => [r.name || "The run", number(r.X[0]!, dx), number(r.Y[0]!, dy), number(r.X.at(-1)!, dx), number(r.Y.at(-1)!, dy)]),
    };
  },
  press(g, k) {
    const L = lieOf(g),
      r = L.runs.find((q) => q.rows.includes(k))!,
      j = r.rows.indexOf(k),
      dx = Math.min(2, g.col("x")?.dp ?? 1),
      dy = Math.min(2, g.col("y")?.dp ?? 1),
      t = g.val("t")[k];
    return {
      title: `${r.name || "The run"}${t !== null && t !== undefined ? `, time ${number(t, g.col("t")?.dp ?? 0)}` : ""}`,
      rows: [
        { shade: r.end === lead(g) ? "strong" : "soft", text: `${g.name("x")} ${number(r.X[j]!, dx)}` },
        { text: `${g.name("y")} ${number(r.Y[j]!, dy)}` },
        { text: `Started at ${number(r.X[0]!, dx)} and ${number(r.Y[0]!, dy)}` },
      ],
    };
  },
  own(g) {
    const L = lieOf(g),
      one = L.ends.filter((e) => e.runs);
    return one.length > 1
      ? `Where it starts decides how it ends`
      : one.length
        ? `Every run ends in the same place`
        : `${g.name("x")} and ${low(g.name("y"))} go round and round`;
  },
  means(g) {
    const L = lieOf(g);
    return !L.runs.length || L.runs.every((r) => r.X.length < 5) ? [{ rule: "M7", what: "no run long enough to follow" }] : [];
  },
};
/** A name beside a place, on a piece of the page's own colour, since arrows lie everywhere under it. It covers as few arrows as it can, and a path only when it must. */
function plate(
  s: Scene,
  ways: { text: string; weight?: "f" | "b"; size?: number }[][],
  px: number,
  py: number,
  r: number,
  within: { x: number; y: number; w: number; h: number },
  paths: readonly P[],
  side: number,
): void {
  const pad = 4,
    held = HELD.get(s) ?? [];
  let best: { x: number; y: number; w: number; h: number; way: number } | null = null,
    least = Infinity;
  for (const [way, lines] of ways.entries()) {
    const z = s.size(lines);
    for (const dy of [0, 10, 20, 32, 46])
      for (const [a, b] of [
        [1, -1],
        [1, 1],
        [0, -1],
        [0, 1],
        [-1, -1],
        [-1, 1],
        [1, 0],
        [-1, 0],
      ] as P[]) {
        const q = {
          x: a > 0 ? px + r + 6 : a < 0 ? px - r - 6 - z.w : Math.max(within.x + pad, Math.min(within.x + within.w - z.w, px - z.w / 2)),
          y: b < 0 ? py - r - 6 - z.h - dy : b > 0 ? py + r + 6 + dy : py - z.h / 2,
          w: z.w,
          h: z.h,
          way,
        };
        if (
          (!b && dy) ||
          q.x < within.x + 2 ||
          q.x + q.w > within.x + within.w + 1 ||
          q.y < within.y ||
          q.y + q.h > within.y + within.h + 2 ||
          held.some((o) => o.x < q.x + q.w + 6 && q.x < o.x + o.w + 6 && o.y < q.y + q.h + 4 && q.y < o.y + o.h + 4)
        )
          continue;
        const c =
          40 * paths.filter((p) => p[0] > q.x - pad - 2 && p[0] < q.x + q.w + pad + 2 && p[1] > q.y - 3 && p[1] < q.y + q.h + 3).length +
          s.room.under(q) +
          dy * 0.4 +
          way * 6 +
          (side && a > 0 ? -4 : 0);
        if (c < least) {
          least = c;
          best = q;
        }
      }
  }
  // With no place close by that is clear, the nearest clear one has it, and a thin line back.
  for (const [mx, my] of [
    [9, 7],
    [5, 3],
  ] as P[])
    if (least >= 80) {
      for (const [way, lines] of ways.entries()) {
        const z = s.size(lines);
        for (let qy = within.y + 4; qy + z.h <= within.y + within.h; qy += 8)
          for (let qx = within.x + 6; qx + z.w <= within.x + within.w; qx += 10) {
            const q = { x: qx, y: qy, w: z.w, h: z.h, way },
              n = paths.filter((p) => p[0] > qx - mx && p[0] < qx + z.w + mx && p[1] > qy - my && p[1] < qy + z.h + my).length,
              d = Math.hypot(Math.max(qx - px, 0, px - qx - z.w), Math.max(qy - py, 0, py - qy - z.h));
            if (n || d < r + 6 || held.some((o) => o.x < qx + z.w + 6 && qx < o.x + o.w + 6 && o.y < qy + z.h + 4 && qy < o.y + o.h + 4)) continue;
            const c = 20 + d * 0.15 + way * 12 + s.room.under(q);
            if (c < least) {
              least = c;
              best = q;
            }
          }
      }
    }
  if (best) {
    const b = best,
      tx = Math.max(b.x, Math.min(b.x + b.w, px)),
      ty = Math.max(b.y, Math.min(b.y + b.h, py)),
      n = Math.hypot(tx - px, ty - py) || 1;
    if (n > r + 14)
      s.line(
        "finding",
        `M${r1(px + ((tx - px) / n) * (r + 3))} ${r1(py + ((ty - py) / n) * (r + 3))}L${r1(tx - ((tx - px) / n) * 5)} ${r1(ty - ((ty - py) / n) * 5)}`,
        "gx-lead",
      );
  }
  if (!best) return;
  const right = best.x + best.w <= px,
    lines = ways[best.way]!;
  s.add(
    "finding",
    `<rect class="gx-under gx-fill" x="${r1(best.x - pad)}" y="${r1(best.y - 2)}" width="${r1(best.w + 2 * pad)}" height="${r1(best.h + 4)}" rx="4"/>`,
  );
  s.write("finding", lines, right ? best.x + best.w : best.x, best.y, right ? "end" : "start");
  HELD.set(s, [...held, best]);
}
const HELD = new WeakMap<Scene, { x: number; y: number; w: number; h: number }[]>();
