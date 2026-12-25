import { r1 } from "./kit";
import { slim, wordsBy, type P } from "./curve/shared";
import type { Material } from "./types";

/**
 * The equations a write-up gives for how two things change together, "dx/dt = x(3 \u2212 x \u2212 2y)", read as sums and never believed until the runs in the file move as
 * they say. With them comes what the ten runs in a file can't show: which way things go from any start, where they rest, and the line between one end and the other.
 */
export type Field = (x: number, y: number) => [number, number];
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
export function fieldOf(eq: readonly string[]): Field | null {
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
export function equations(m: Material): string[] | null {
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
export const step = (f: Field, x: number, y: number, h: number): P => {
  const [a1, b1] = f(x, y),
    [a2, b2] = f(x + (a1 * h) / 2, y + (b1 * h) / 2),
    [a3, b3] = f(x + (a2 * h) / 2, y + (b2 * h) / 2),
    [a4, b4] = f(x + a3 * h, y + b3 * h);
  return [x + (h * (a1 + 2 * a2 + 2 * a3 + a4)) / 6, y + (h * (b1 + 2 * b2 + 2 * b3 + b4)) / 6];
};
/** Where a start ends up: followed until it hardly moves, or gives up. */
export function follow(f: Field, x: number, y: number, size: number): P | null {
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
/** The equations, where the runs in the file bear them out: each step of the file against the rate half way along it. Turned round where the file's first measure is the second letter. */
export function borneOut(
  eq: string[],
  X: readonly number[],
  Y: readonly number[],
  T: readonly number[],
  who: readonly string[] | null,
): string[] | null {
  const off = (f1: Field, turn: boolean): number => {
      const e: number[] = [];
      for (let k = 1; k < X.length; k++) {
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
  if (Math.min(same, turned) > 0.1) return null;
  return turned < same ? [eq[1]!, eq[0]!, eq[3]!, eq[2]!, ...eq.slice(4)] : eq;
}

/** Where things rest, and whether what comes near is turned away along one line and drawn in along another. */
export type Rest = { x: number; y: number; saddle: boolean };
export type Start = { x: number; y: number; dx: number; dy: number; end: number };
export type Laid = { grid: Start[]; rests: Rest[]; edge: P[] };
const GRIDS = new Map<string, Laid>();
/** How near two places are to be one, with each scale from nothing to one. */
export const NEAR = 0.05;
/** A square of starts, `side` by `side`, each followed to its end; the places where nothing changes; and the line that parts the starts of one end from those of the other. */
export function laidOut(eq: readonly string[], bx: P, by1: P, ends: readonly { x: number; y: number }[], side: number): Laid {
  const field = fieldOf(eq),
    wx = bx[1] - bx[0],
    wy = by1[1] - by1[0],
    near = NEAR;
  if (!field || !ends.length || bx[0] !== 0 || by1[0] !== 0) return { grid: [], rests: [], edge: [] };
  const key = `${eq.join("|")}|${side}|${bx.join()}|${by1.join()}|${ends.map((e) => `${r1(e.x)},${r1(e.y)}`).join()}`,
    had = GRIDS.get(key);
  if (had) return had;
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
  const grid: Start[] = [];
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
  const laid: Laid = {
    grid,
    rests: rests.map((r) => ({ ...r, x: r.x * wx, y: r.y * wy })),
    edge: slim(
      edge.filter((q) => q[0] >= 0 && q[1] >= 0 && q[0] <= 1 && q[1] <= 1),
      0.002,
    ).map((q): P => [q[0] * wx, q[1] * wy]),
  };
  if (GRIDS.size > 30) GRIDS.clear();
  GRIDS.set(key, laid);
  return laid;
}
