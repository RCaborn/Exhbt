import type { P } from "./shared";

/**
 * The curves a write-up says it fitted, worked out again from the readings. Each family is one shape with a few numbers in it, and each has the ways people
 * fit it: a straight line through the logs, the same with the large counts trusted more, or the curve itself by least squares. Which of them the student
 * used is settled by whose numbers come back (fitted.ts). Nothing here knows of a table or a word.
 */
export const FAMILIES = ["straight", "exp", "arr", "power", "quad", "sat", "sig", "log", "rise", "filt"] as const;
export type Family = (typeof FAMILIES)[number];
/** `par` holds the family's own numbers by name, `r2` is on the scale it was fitted on and `plain` on the readings' own. */
export type Curve = { fn: (x: number) => number; par: Record<string, number>; r2: number; plain: number; how: string };

/** The gas constant, J/(mol K), and nought degrees Celsius in kelvin. */
export const GAS = 8.314,
  ZERO = 273.15;
export const kelvin = (c: number, already: boolean): number => (already ? c : c + ZERO);

const avg = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / (v.length || 1);
export function r2Of(pts: readonly P[], fn: (x: number) => number): number {
  const m = avg(pts.map((p) => p[1]));
  let a = 0,
    b = 0;
  for (const [x, y] of pts) {
    a += (y - fn(x)) ** 2;
    b += (y - m) ** 2;
  }
  return b ? 1 - a / b : 0;
}
/** The weighted straight line. */
function line(X: readonly number[], Y: readonly number[], W?: readonly number[]): { a: number; b: number; r2: number } | null {
  const w = W ?? X.map(() => 1),
    s = w.reduce((a, b) => a + b, 0),
    mx = X.reduce((n, x, i) => n + w[i]! * x, 0) / s,
    my = Y.reduce((n, y, i) => n + w[i]! * y, 0) / s;
  let xx = 0,
    xy = 0,
    yy = 0;
  X.forEach((x, i) => {
    xx += w[i]! * (x - mx) ** 2;
    xy += w[i]! * (x - mx) * (Y[i]! - my);
    yy += w[i]! * (Y[i]! - my) ** 2;
  });
  if (!(xx > 0)) return null;
  const b = xy / xx;
  return { a: my - b * mx, b, r2: yy ? (xy * xy) / (xx * yy) : 0 };
}
/** A small set of equations solved by elimination. Null where they have no one answer. */
function solve(A: number[][], v: number[]): number[] | null {
  const n = v.length,
    M = A.map((r, i) => [...r, v[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    if (!(Math.abs(M[p]![c]!) > 1e-300)) return null;
    [M[c], M[p]] = [M[p]!, M[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = M[r]![c]! / M[c]![c]!;
      for (let q = c; q <= n; q++) M[r]![q]! -= k * M[c]![q]!;
    }
  }
  const out = M.map((r, i) => r[n]! / r[i]!);
  return out.every(Number.isFinite) ? out : null;
}
/** Least squares for a shape that isn't a line in its numbers: steps that shorten themselves whenever one makes things worse (Levenberg and Marquardt). */
function search(pts: readonly P[], fn: (x: number, q: readonly number[]) => number, from: readonly number[]): number[] | null {
  let q = [...from],
    damp = 1e-2;
  const cost = (p: readonly number[]) => pts.reduce((n, [x, y]) => n + (y - fn(x, p)) ** 2, 0);
  let now = cost(q);
  if (!Number.isFinite(now)) return null;
  for (let turn = 0; turn < 200; turn++) {
    const n = q.length,
      J = pts.map(([x]) =>
        q.map((v, k) => {
          const h = Math.abs(v) * 1e-6 || 1e-8,
            p = [...q];
          p[k] = v + h;
          return (fn(x, p) - fn(x, q)) / h;
        }),
      ),
      A = q.map((_, a) => q.map((_, b) => J.reduce((s, r) => s + r[a]! * r[b]!, 0))),
      g = q.map((_, a) => J.reduce((s, r, i) => s + r[a]! * (pts[i]![1] - fn(pts[i]![0], q)), 0));
    let moved = false;
    for (let t = 0; t < 12; t++) {
      const d = solve(
        A.map((r, a) => r.map((v, b) => (a === b ? v * (1 + damp) + 1e-300 : v))),
        g,
      );
      if (d) {
        const p = q.map((v, k) => v + d[k]!),
          c = cost(p);
        if (Number.isFinite(c) && c <= now) {
          const small = now - c <= 1e-13 * (now || 1);
          q = p;
          now = c;
          damp = Math.max(damp / 8, 1e-12);
          moved = !small;
          break;
        }
      }
      damp *= 6;
    }
    if (!moved || n === 0) break;
  }
  return q.every(Number.isFinite) ? q : null;
}
const curve = (pts: readonly P[], fn: (x: number) => number, par: Record<string, number>, how: string, r2?: number): Curve[] => {
  const plain = r2Of(pts, fn);
  return Object.values(par).every(Number.isFinite) && Number.isFinite(plain) ? [{ fn, par, r2: r2 ?? plain, plain, how }] : [];
};

/** Every way of fitting one family to the readings, the usual one first. `kelvins` says the temperatures already are. */
export function fits(f: Family, pts: readonly P[], kelvins = false): Curve[] {
  if (pts.length < (f === "straight" ? 4 : 5)) return [];
  const X = pts.map((p) => p[0]),
    Y = pts.map((p) => p[1]),
    kinds = new Set(X).size,
    up = Y.every((y) => y > 0),
    right = X.every((x) => x > 0);
  if (kinds < (f === "sig" || f === "quad" ? 4 : f === "straight" ? 3 : 4)) return [];
  if (f === "straight") {
    const l = line(X, Y);
    if (!l) return [];
    const xx = X.reduce((n, x) => n + x * x, 0),
      b0 = xx ? X.reduce((n, x, i) => n + x * Y[i]!, 0) / xx : 0;
    return [
      ...curve(pts, (x) => l.a + l.b * x, { a: l.a, b: l.b, r: Math.sign(l.b) * Math.sqrt(l.r2) }, "ols", l.r2),
      ...curve(pts, (x) => b0 * x, { a: 0, b: b0 }, "nought"),
    ];
  }
  if (f === "log") {
    if (!right) return [];
    const l = line(X.map(Math.log), Y);
    return l ? curve(pts, (x) => l.a + l.b * Math.log(x), { a: l.a, b: l.b }, "ols", l.r2) : [];
  }
  if (f === "power") {
    if (!right || !up) return [];
    const l = line(X.map(Math.log), Y.map(Math.log));
    if (!l) return [];
    const n = search(pts, (x, q) => q[0]! * x ** q[1]!, [Math.exp(l.a), l.b]);
    return [
      ...curve(pts, (x) => Math.exp(l.a) * x ** l.b, { a: Math.exp(l.a), n: l.b }, "logs", l.r2),
      ...(n ? curve(pts, (x) => n[0]! * x ** n[1]!, { a: n[0]!, n: n[1]! }, "curve") : []),
    ];
  }
  if (f === "arr") {
    if (!up) return [];
    const T = X.map((x) => 1 / kelvin(x, kelvins));
    if (T.some((t) => !(t > 0))) return [];
    const l = line(T, Y.map(Math.log));
    if (!l) return [];
    const n = X.length,
      sxx = T.reduce((s, t) => s + (t - avg(T)) ** 2, 0),
      left = T.reduce((s, t, i) => s + (Math.log(Y[i]!) - l.a - l.b * t) ** 2, 0),
      se = Math.sqrt(left / (n - 2) / sxx);
    return curve(
      pts,
      (x) => Math.exp(l.a + l.b / kelvin(x, kelvins)),
      { a: l.a, b: l.b, ea: (-l.b * GAS) / 1000, se: (se * GAS) / 1000 },
      "logs",
      l.r2,
    );
  }
  if (f === "exp") {
    if (!up) return [];
    const L = Y.map(Math.log),
      one = (W: number[] | undefined, how: string): Curve[] => {
        const l = line(X, L, W);
        return l && l.b ? curve(pts, (x) => Math.exp(l.a + l.b * x), { a: Math.exp(l.a), k: -l.b }, how, l.r2) : [];
      },
      first = one(undefined, "logs"),
      s = first[0]?.par,
      n = s ? search(pts, (x, q) => q[0]! * Math.exp(-q[1]! * x), [s.a!, s.k!]) : null;
    return [...first, ...one(Y, "counts"), ...(n ? curve(pts, (x) => n[0]! * Math.exp(-n[1]! * x), { a: n[0]!, k: n[1]! }, "curve") : [])];
  }
  if (f === "quad") {
    const m = avg(X),
      w = Math.max(...X) - Math.min(...X),
      U = X.map((x) => (x - m) / w),
      S = (p: number) => U.reduce((n, u) => n + u ** p, 0),
      T = (p: number) => U.reduce((n, u, i) => n + u ** p * Y[i]!, 0),
      q = solve(
        [
          [S(0), S(1), S(2)],
          [S(1), S(2), S(3)],
          [S(2), S(3), S(4)],
        ],
        [T(0), T(1), T(2)],
      );
    if (!q) return [];
    const c = q[2]! / w ** 2,
      b = q[1]! / w - 2 * c * m,
      a = q[0]! - (q[1]! * m) / w + c * m * m,
      at = -b / (2 * c);
    return curve(pts, (x) => a + b * x + c * x * x, { a, b, c, at, top: a + b * at + c * at * at }, "ols");
  }
  const top = Math.max(...Y),
    low = Math.min(...Y),
    half = (v: number): number => {
      const s = [...pts].sort((p, q) => Math.abs(p[1] - v) - Math.abs(q[1] - v));
      return s[0]?.[0] || 1;
    };
  if (f === "sat") {
    if (X.some((x) => x < 0) || top <= 0) return [];
    const fn = (x: number, q: readonly number[]) => (q[0]! * x) / (q[1]! + x),
      n = [half(top / 2), Math.max(...X)].map((k) => search(pts, fn, [top * 1.1, k])).find((q) => q && q[1]! > 0),
      out = n ? curve(pts, (x) => fn(x, n), { top: n[0]!, km: n[1]! }, "curve") : [];
    // The straightened plots: one over each other, and the amount over the rate.
    const on = pts.filter(([x, y]) => x > 0 && y > 0),
      lb =
        on.length > 3
          ? line(
              on.map(([x]) => 1 / x),
              on.map(([, y]) => 1 / y),
            )
          : null,
      hw =
        on.length > 3
          ? line(
              on.map(([x]) => x),
              on.map(([x, y]) => x / y),
            )
          : null;
    if (lb && lb.a > 0) out.push(...curve(pts, (x) => fn(x, [1 / lb.a, lb.b / lb.a]), { top: 1 / lb.a, km: lb.b / lb.a }, "turned", lb.r2));
    if (hw && hw.b > 0) out.push(...curve(pts, (x) => fn(x, [1 / hw.b, hw.a / hw.b]), { top: 1 / hw.b, km: hw.a / hw.b }, "over", hw.r2));
    return out;
  }
  if (f === "rise") {
    if (X.some((x) => x < 0)) return [];
    const fn = (x: number, q: readonly number[]) => q[0]! * (1 - Math.exp(-x / q[1]!)),
      n = search(pts, fn, [top * 1.05, half(top * 0.63)]);
    return n && n[1]! > 0 ? curve(pts, (x) => fn(x, n), { top: n[0]!, tau: n[1]! }, "curve") : [];
  }
  if (f === "sig") {
    const down = avg(Y.slice(0, Math.ceil(Y.length / 3))) > avg(Y.slice(-Math.ceil(Y.length / 3))) === X[0]! < X.at(-1)!,
      out: Curve[] = [],
      mid = half((top + low) / 2);
    if (right || X.every((x) => x >= 0)) {
      const dose = (x: number, t: number, b: number, e: number, h: number) => (x <= 0 ? (h > 0 ? b : t) : b + (t - b) / (1 + (e / x) ** h)),
        h0 = down ? -1.2 : 1.2,
        ends = top > 1.5 ? 100 : 1;
      const four = search(pts, (x, q) => dose(x, q[0]!, q[1]!, Math.abs(q[2]!), q[3]!), [top, low, mid, h0]);
      if (four && Math.abs(four[2]!) > 0)
        out.push(
          ...curve(
            pts,
            (x) => dose(x, four[0]!, four[1]!, Math.abs(four[2]!), four[3]!),
            { top: four[0]!, low: four[1]!, mid: Math.abs(four[2]!), hill: Math.abs(four[3]!) },
            "four",
          ),
        );
      const three = search(pts, (x, q) => dose(x, q[0]!, 0, Math.abs(q[1]!), q[2]!), [top, mid, h0]);
      if (three)
        out.push(
          ...curve(
            pts,
            (x) => dose(x, three[0]!, 0, Math.abs(three[1]!), three[2]!),
            { top: three[0]!, low: 0, mid: Math.abs(three[1]!), hill: Math.abs(three[2]!) },
            "three",
          ),
        );
      if (top <= ends * 1.1) {
        const two = search(pts, (x, q) => dose(x, ends, 0, Math.abs(q[0]!), q[1]!), [mid, h0]);
        if (two)
          out.push(
            ...curve(
              pts,
              (x) => dose(x, ends, 0, Math.abs(two[0]!), two[1]!),
              { top: ends, low: 0, mid: Math.abs(two[0]!), hill: Math.abs(two[1]!) },
              "two",
            ),
          );
      }
    }
    // Growth to a ceiling along a clock.
    const span = Math.max(...X) - Math.min(...X),
      g = search(pts, (x, q) => q[0]! / (1 + Math.exp(-q[1]! * (x - q[2]!))), [top * 1.02, ((down ? -1 : 1) * 6) / span, mid]);
    if (g)
      out.push(...curve(pts, (x) => g[0]! / (1 + Math.exp(-g[1]! * (x - g[2]!))), { top: g[0]!, low: 0, mid: g[2]!, rate: Math.abs(g[1]!) }, "grow"));
    return out;
  }
  return [];
}
/** The gain of a low-pass filter in decibels: second order from its natural frequency and Q, first order from its cut-off alone (Q left out). */
export const filter = (f0: number, q?: number): ((f: number) => number) =>
  q ? (f) => -10 * Math.log10((1 - (f / f0) ** 2) ** 2 + (f / f0 / q) ** 2) : (f) => -10 * Math.log10(1 + (f / f0) ** 2);
/** Where a curve first comes down (or up) through a height, halving the step until it is found. Null when it never does. */
export function crossing(fn: (x: number) => number, y: number, a: number, b: number): number | null {
  const n = 240,
    at = (k: number) => a * (b / a) ** (k / n);
  for (let k = 0; k < n; k++) {
    let l = at(k),
      h = at(k + 1);
    if ((fn(l) - y) * (fn(h) - y) > 0) continue;
    for (let t = 0; t < 50; t++) {
      const m = (l + h) / 2;
      if ((fn(l) - y) * (fn(m) - y) <= 0) h = m;
      else l = m;
    }
    return (l + h) / 2;
  }
  return null;
}
