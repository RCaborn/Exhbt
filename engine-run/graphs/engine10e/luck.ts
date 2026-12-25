import type { PlotData } from "./recipe";

/**
 * "Could it be luck?" The sums, and nothing else: a page loads this file on the first press.
 *
 * If the light made no difference, any seedling's height could as well have come from either tray. So the trays are
 * dealt again a thousand times, and each deal's gap is put beside the real one. Everything is done in the readings' own whole
 * numbers (`v` as the graph keeps it), so a deal that comes out level with the real one is never lost to rounding.
 *
 * The seed is made from the readings, so a server's sentence and a browser's dots are always of the same thousand deals.
 */

/** What is kept on a recipe. The deals never are: they are dealt again from the rows whenever they are wanted. */
export type Luck = {
  /** labels: two groups of separate things. signs: the same things measured twice. partners: two measures of each thing. shares: how many of each group said yes. */
  way: "labels" | "signs" | "partners" | "shares";
  /** What is measured in each deal: what the graph draws. Shares have only the one. */
  as?: "median" | "mean" | "slope" | "r" | "rank";
  /** The two groups by name, the one the gap is taken from last. For partners, and where the groups are columns, the columns. */
  a: string;
  b: string;
  /** The column that says which group a row is in. Left out where `a` and `b` are columns themselves. */
  by?: string;
  /** For the same people listed once for each time: the column that says who. */
  who?: string;
  /** The column measured, or for shares the answers: a column of words, or the count and the whole it is out of. */
  y?: string[];
  /** For answers in words: the one that is counted. */
  yes?: string;
  /** For the same people measured twice, where nothing says that some of them had the second one first: the words then say that practice can change things too. */
  practice?: boolean;
  /** Whether the deals and the file allow it: on where fewer than 1 deal in 20 did as well. The student can switch it off. */
  shown: boolean;
  /** The student has read what a file can't show (`check` in luck-says.ts) and said that every row stands by itself. Only a person sets it, never this code. */
  apart?: boolean;
};
/** Whether a reader is offered it. No list of phrases finds every report that mentions in passing that some rows are the same person, so nobody is until the student has said they aren't. */
export const forReaders = (l?: Pick<Luck, "shown" | "apart">): boolean => l?.shown === true && l.apart === true;

/** The readings of one question, in whole numbers. `per` is how many of them make one of the graph's own units. */
export type Hand =
  | { way: "labels"; as: "median" | "mean"; a: number[]; b: number[]; per: number }
  | { way: "signs"; as: "median" | "mean"; d: number[]; per: number }
  | { way: "partners"; as: "slope" | "r" | "rank"; x: number[]; y: number[]; per: number }
  | { way: "shares"; a: [yes: number, asked: number]; b: [yes: number, asked: number] };

export type Dealt = {
  /** What really happened, in the graph's own units: b less a. */
  real: number;
  /** What each deal made, in the same units. */
  dealt: number[];
  /** How many deals were at least as big, in either direction. A tie counts. */
  as: number;
  /** Whether every way of dealing them is here once. */
  every: boolean;
};

export const DEALS = 1000;
/** Fewer than 1 in 20. */
export const rare = (d: Pick<Dealt, "as" | "dealt">): boolean => d.as * 20 < d.dealt.length;

/** The same stream of chance everywhere: 32-bit whole numbers only, which every browser does alike. */
function stream(numbers: number[][]) {
  let s = 0x9e3779b9;
  const mix = (n: number) => {
    s = Math.imul(s ^ n, 0x01000193);
    s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d);
    s ^= s >>> 13;
  };
  for (const l of numbers) {
    mix(l.length);
    for (const v of l) {
      mix(v | 0);
      mix(Math.floor(v / 4294967296));
    }
  }
  /** A whole number under n. */
  return (n: number): number => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}
const sum = (l: ArrayLike<number>): number => {
  let t = 0;
  for (let i = 0; i < l.length; i++) t += l[i]!;
  return t;
};
/** How many ways there are to choose k of n, or Infinity once there are too many to deal. */
function choose(n: number, k: number): number {
  let c = 1;
  for (let i = 1; i <= Math.min(k, n - k); i++) if ((c = (c * (n - i + 1)) / i) > 1e6) return Infinity;
  return Math.round(c);
}
/** Each value's place in order, twice over so that a tie's place is still whole. */
export function places(l: number[]): number[] {
  const at = l.map((_, i) => i).sort((p, q) => l[p]! - l[q]!),
    out = new Array<number>(l.length);
  for (let i = 0, j = 0; i < at.length; i = j) {
    while (j < at.length && l[at[j]!] === l[at[i]!]) j++;
    for (let k = i; k < j; k++) out[at[k]!] = i + j + 1;
  }
  return out;
}

/** One question set up: how many deals there are, what really happened, and the next deal. All in whole numbers, `per` of them to one unit. */
type Table = { n: number; every: boolean; per: number; real: number; next: (k: number) => number };

/** The groups' names dealt again among the things, each group as large as it was. */
function labels(h: Extract<Hand, { way: "labels" }>): Table {
  const all = [...h.a, ...h.b],
    N = all.length,
    na = h.a.length,
    nb = N - na,
    // In order from the start, so that a deal's two medians are found in one walk along them.
    at = all.map((_, i) => i).sort((p, q) => all[p]! - all[q]! || p - q),
    low = all[at[0]!] ?? 0,
    v = Float64Array.from(at, (i) => all[i]! - low),
    T = sum(v),
    // The smaller group is the one that is picked.
    few = Math.min(na, nb),
    flip = few === na ? 1 : -1,
    inIt = new Uint8Array(N),
    mids = [
      [(few - 1) >> 1, few >> 1],
      [(N - few - 1) >> 1, (N - few) >> 1],
    ];
  /** What the many come to less what the few do, for the hand that is marked in `inIt`. */
  const gap = (): number => {
    if (h.as === "mean") {
      let s = 0;
      for (let i = 0; i < N; i++) if (inIt[i]) s += v[i]!;
      return few * T - N * s;
    }
    const seen = [0, 0],
      two = [0, 0];
    for (let i = 0; i < N; i++) {
      const g = inIt[i] ? 0 : 1,
        k = seen[g]!++;
      if (k === mids[g]![0]) two[g]! += v[i]!;
      if (k === mids[g]![1]) two[g]! += v[i]!;
    }
    return two[1]! - two[0]!;
  };
  at.forEach((i, k) => (inIt[k] = i < na === (flip === 1) ? 1 : 0));
  const real = flip * gap(),
    ways = choose(N, few),
    every = ways < DEALS,
    hand = Array.from({ length: N }, (_, i) => i),
    pick = stream([h.a, h.b]);
  return {
    n: every ? ways : DEALS,
    every,
    per: h.per * (h.as === "mean" ? na * nb : 2),
    real,
    next: (k) => {
      inIt.fill(0);
      if (every) {
        // The k-th choice of `few` out of N, in order.
        for (let i = 0, left = few, r = k; left; i++) {
          const c = choose(N - i - 1, left - 1);
          if (r < c) {
            inIt[i] = 1;
            left--;
          } else r -= c;
        }
      } else
        for (let i = 0; i < few; i++) {
          const j = i + pick(N - i),
            t = hand[i]!;
          hand[i] = hand[j]!;
          hand[j] = t;
          inIt[hand[i]!] = 1;
        }
      return flip * gap();
    },
  };
}
/** Each change keeps its size, and a coin says which way it goes. */
function signs(h: Extract<Hand, { way: "signs" }>): Table {
  const n = h.d.length,
    size = Float64Array.from(h.d, Math.abs).sort(),
    none = size.findIndex((v) => v > 0),
    moved = none < 0 ? 0 : n - none,
    every = 2 ** moved < DEALS,
    down = new Uint8Array(n),
    two = [(n - 1) >> 1, n >> 1];
  /** The middle change: those that go down are counted from the largest of them, and the rest from the smallest. */
  const middle = (): number => {
    let m = 0,
      t = 0;
    if (h.as === "mean") {
      for (let i = 0; i < n; i++) t += down[i] ? -size[i]! : size[i]!;
      return t;
    }
    for (let i = 0; i < n; i++) m += down[i]!;
    for (let i = 0, d = 0, u = 0; i < n; i++) {
      const k = down[i] ? m - 1 - d++ : m + u++;
      if (k === two[0]) t += down[i] ? -size[i]! : size[i]!;
      if (k === two[1]) t += down[i] ? -size[i]! : size[i]!;
    }
    return t;
  };
  const toss = stream([h.d]),
    s = [...h.d].sort((p, q) => p - q);
  return {
    n: every ? 2 ** moved : DEALS,
    every,
    per: h.per * (h.as === "mean" ? n : 2),
    real: h.as === "mean" ? sum(s) : s[two[0]!]! + s[two[1]!]!,
    next: (k) => {
      for (let i = n - moved; i < n; i++) down[i] = every ? (k >> (i - n + moved)) & 1 : toss(2);
      return middle();
    },
  };
}
/** One measure handed out again among the things. The slope and the r go up and down together, so a deal is as big by one when it is by the other. */
function partners(h: Extract<Hand, { way: "partners" }>): Table {
  const by = (l: number[]) => {
      const m = l.reduce((p, q) => Math.min(p, q), Infinity);
      return Float64Array.from(l, (v) => v - m);
    },
    x = by(h.as === "rank" ? places(h.x) : h.x),
    y = by(h.as === "rank" ? places(h.y) : h.y),
    n = x.length,
    Sx = sum(x),
    Sy = sum(y),
    square = (l: Float64Array, t: number) => n * sum(l.map((v) => v * v)) - t * t,
    of1 = () => {
      let t = 0;
      for (let i = 0; i < n; i++) t += x[i]! * y[i]!;
      return n * t - Sx * Sy;
    },
    real = of1(),
    pick = stream([h.x, h.y]);
  return {
    n: DEALS,
    every: false,
    per: h.as === "slope" ? h.per * square(x, Sx) : Math.sqrt(square(x, Sx)) * Math.sqrt(square(y, Sy)),
    real,
    next: () => {
      for (let i = n - 1; i > 0; i--) {
        const j = pick(i + 1),
          t = y[i]!;
        y[i] = y[j]!;
        y[j] = t;
      }
      return of1();
    },
  };
}
/** The yes answers dealt again among everybody who was asked. */
function shares(h: Extract<Hand, { way: "shares" }>): Table {
  const [ka, na] = h.a,
    [kb, nb] = h.b,
    N = na + nb,
    K = ka + kb,
    gap = (a: number) => K * na - a * N,
    ways = choose(N, K),
    every = ways < DEALS,
    pick = stream([h.a, h.b]),
    /* How many of the yes answers fell in the first group, for each way of dealing them. */ list: number[] = [];
  if (every) for (let a = Math.max(0, K - nb); a <= Math.min(K, na); a++) for (let c = choose(na, a) * choose(nb, K - a); c--; ) list.push(a);
  return {
    n: every ? ways : DEALS,
    every,
    per: (na * nb) / 100,
    real: gap(ka),
    next: (k) => {
      if (every) return gap(list[k]!);
      let a = 0;
      for (let i = 0; i < K; i++) if (pick(N - i) < na - a) a++;
      return gap(a);
    },
  };
}

/** The deals a hundred at a time, so that a phone can draw between them: `for (const d of dealing(hand)) await a moment;` gives the finished pile last. */
export function* dealing(h: Hand): Generator<Dealt> {
  const t = h.way === "labels" ? labels(h) : h.way === "signs" ? signs(h) : h.way === "partners" ? partners(h) : shares(h),
    // Whole numbers under this are told apart to the last one. Past it, a hair's breadth is a tie.
    bar = Math.abs(t.real) * (1 - 1e-12),
    out: Dealt = { real: t.real / t.per, dealt: [], as: 0, every: t.every };
  for (let k = 0; k < t.n; k++) {
    const v = t.next(k);
    if (Math.abs(v) >= bar) out.as++;
    out.dealt.push(v / t.per);
    if (k % 100 === 99 && k < t.n - 1) yield out;
  }
  yield out;
}
export function dealt(h: Hand): Dealt {
  let last: Dealt | undefined;
  for (const d of dealing(h)) last = d;
  return last!;
}
/** Whether a pile's dot is one of those that did as well. */
export const asBig = (d: Dealt, k: number): boolean => Math.abs(d.dealt[k]!) >= Math.abs(d.real) * (1 - 1e-9);

/** The readings a graph's question is about, out of its own rows. Null where they are no longer there. */
export function handOf(l: Luck, data: PlotData): Hand | null {
  const col = (n?: string) => data.cols.find((c) => c.name === n),
    y = col(l.y?.[0]),
    by = col(l.by),
    rows = Array.from({ length: data.rows }, (_, i) => i),
    of2 = (n: string) => rows.filter((i) => by?.levels?.[by.v?.[i] ?? -1] === n),
    got = (v: (number | null | undefined)[]) => v.filter((q): q is number => typeof q === "number");
  if (l.way === "shares") {
    const whole = col(l.y?.[1]),
      group = (n: string): [number, number] => {
        const at = of2(n).filter((i) => typeof y?.v?.[i] === "number");
        return whole
          ? [sum(at.map((i) => y!.v![i]!)) / 10 ** (y!.dp ?? 0), sum(at.map((i) => whole.v?.[i] ?? 0)) / 10 ** (whole.dp ?? 0)]
          : [at.filter((i) => y!.levels?.[y!.v![i]!] === l.yes).length, at.length];
      },
      a = group(l.a),
      b = group(l.b);
    return [a, b].every(([k, n]) => Number.isInteger(k) && Number.isInteger(n) && k >= 0 && k <= n && n > 0) ? { way: "shares", a, b } : null;
  }
  const A = col(l.a),
    B = col(l.b);
  if (l.way === "signs" && by) {
    // A row for each person and time: each person's two are put side by side.
    const who = col(l.who),
      two = new Map<number, (number | null)[]>();
    for (const i of rows) {
      const id = who?.v?.[i],
        k = by.v?.[i] ?? -1,
        at = by.levels?.[k] === l.a ? 0 : by.levels?.[k] === l.b ? 1 : -1,
        v = y?.v?.[i];
      if (typeof id !== "number" || at < 0 || typeof v !== "number") continue;
      if (!two.has(id)) two.set(id, [null, null]);
      // The same person twice at one time: these are no pairs.
      if (two.get(id)![at] !== null) return null;
      two.get(id)![at] = v;
    }
    const l2 = whole([...two.values()].filter((p) => p[0] !== null && p[1] !== null) as number[][], y?.dp);
    return l2.v.length ? { way: "signs", as: l.as === "mean" ? "mean" : "median", d: l2.v.map((p) => p[1]! - p[0]!), per: l2.per } : null;
  }
  if (l.way === "labels") {
    const a = got(by ? of2(l.a).map((i) => y?.v?.[i]) : (A?.v ?? [])),
      b = got(by ? of2(l.b).map((i) => y?.v?.[i]) : (B?.v ?? [])),
      w = whole([a, b], (by ? y : A)?.dp);
    return a.length && b.length ? { way: "labels", as: l.as === "mean" ? "mean" : "median", a: w.v[0]!, b: w.v[1]!, per: w.per } : null;
  }
  const both = rows.filter((i) => typeof A?.v?.[i] === "number" && typeof B?.v?.[i] === "number"),
    a = whole([both.map((i) => A!.v![i]!)], A?.dp),
    b = whole([both.map((i) => B!.v![i]!)], B?.dp);
  if (!both.length) return null;
  if (l.way === "partners")
    return { way: "partners", as: l.as === "r" || l.as === "rank" ? l.as : "slope", x: a.v[0]!, y: b.v[0]!, per: b.per / a.per };
  const per = Math.max(a.per, b.per);
  return {
    way: "signs",
    as: l.as === "mean" ? "mean" : "median",
    d: b.v[0]!.map((v, i) => Math.round(v * (per / b.per)) - Math.round(a.v[0]![i]! * (per / a.per))),
    per,
  };
}
/** Readings as whole numbers. A time kept in minutes (7 min 40.7 s is 7.678333) is whole in seconds, and a sum of two of them has to come out level with itself. */
function whole(l: number[][], dp = 0): { v: number[][]; per: number } {
  const by = [1, 60, 3600].find((k) => l.every((q) => q.every((v) => Math.abs(v * k - Math.round(v * k)) < 0.001 * k))) ?? 1000;
  return { v: l.map((q) => q.map((v) => Math.round(v * by))), per: by * 10 ** dp };
}
/** What a press on a dot says: "Deal 417: 4 mm". */
export const dot = (k: number, v: number, dp: number, unit = ""): string => `Deal ${(k + 1).toLocaleString("en-GB")}: ${amount(v, dp, unit)}`;
export const amount = (v: number, dp: number, unit = ""): string => {
  const t = Math.abs(v).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp }),
    sign = v < 0 && Number(t.replace(/,/g, "")) !== 0 ? "\u2212" : "";
  return `${sign}${/^[\u00a3$\u20ac]/.test(unit) ? unit : ""}${t}${!unit || /^[\u00a3$\u20ac]/.test(unit) ? "" : unit === "%" || unit === "\u00b0" ? unit : `\u00a0${unit}`}`;
};
