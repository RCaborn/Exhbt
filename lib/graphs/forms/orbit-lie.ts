import { cap, low, number, set, titleOf, word } from "./kit";
import { slim, type P } from "./curve/shared";
import { dated } from "@/components/graphs/draw/text";
import { laidOut, NEAR, type Rest, type Start } from "./rates";
import { shapeOf, type Kind } from "./orbit-read";
import type { Graph } from "./types";

/** What a finished graph of `orbit` holds, worked out from its rows each time: the runs, where they end, the legs of a loop, how often it went round, and the numbers a title could give. */
export type Run = {
  k: number;
  name: string;
  rows: number[];
  X: number[];
  Y: number[];
  T: (number | null)[];
  /** Which of the ends it comes to, or -1. */ end: number;
};
export type End = {
  x: number;
  y: number;
  name: string;
  /** The name as it goes on in a sentence: a file's own names keep their capitals. */ said: string;
  /** Runs of the file that come to it. */ runs: number;
  /** Starts that come to it, and out of how many: counted in the file, worked out by the write-up's equations, or the write-up's own number. */ starts?: number;
};
export type Leg = { a: number; b: number; up: boolean; name: string };
export type Loop = {
  run: Run;
  up?: Leg;
  down?: Leg;
  legs: Leg[];
  /** The area shut in, and what the way out took, in the unit of set.area. */ area?: number;
  out?: number;
  /** The widest the two ways stand apart, up the side. */ gap?: { x: number; lo: number; hi: number };
};
export type Lie = {
  kind: Kind;
  runs: Run[];
  ends: End[];
  bx: P;
  by: P;
  /** Starts in the file. */ starts: { x: number; y: number; end: number; i: number; to: string }[];
  /** Starts by the equations. */ grid: Start[];
  rests: (Rest & { end: number })[];
  edge: P[];
  of?: number;
  /** Starts that come to none of the ends. */ stay?: number;
  from?: "file" | "eq" | "told";
};
export const kindOf = (g: Graph): Kind => set<string>(g, "kind", "runs") as Kind;
const LIE = new WeakMap<Graph, Lie>();

const nice2 = (v: number): number => {
  const p = 10 ** Math.floor(Math.log10(v)),
    q = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((k) => k * p >= v * 0.999)!;
  return Number((q * p).toPrecision(6));
};
/** Each scale's ends. Two amounts of one kind share theirs, from nothing; a height and a speed have their own, and can go below it. */
function boxes(X: readonly number[], Y: readonly number[], kind: Kind): [P, P] {
  const ends = (v: readonly number[]): P => v.reduce<P>((a, q) => [Math.min(a[0], q), Math.max(a[1], q)], [Infinity, -Infinity]),
    [x0, x1] = ends(X),
    [y0, y1] = ends(Y);
  if (!X.length)
    return [
      [0, 1],
      [0, 1],
    ];
  if (kind === "runs") {
    const most = Math.max(x1, y1, 1e-9);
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
  }
  if (kind === "track") {
    const p = Math.max(x1 - x0, y1 - y0, 1e-9) * 0.03;
    return [
      [x0 - p, x1 + p],
      [y0 - p, y1 + p],
    ];
  }
  const own = ([a, b]: P): P => {
    const w = b - a || Math.abs(b) || 1;
    return a >= 0 && a < b * 0.4 ? [0, b + w * 0.04] : [a - w * 0.05, b + w * 0.05];
  };
  return [own([x0, x1]), own([y0, y1])];
}
export const at = (v: number, dp = 1): string => number(v, Math.abs(v - Math.round(v)) < 0.005 ? 0 : dp);
/** Decimals to print a measure with: enough to tell its readings apart. */
export const dpOf = (g: Graph, part: "x" | "y"): number => {
  const v = g.val(part).filter((q): q is number => q !== null),
    w = v.length ? Math.max(...v) - Math.min(...v) : 1;
  return Math.min(g.col(part)?.dp ?? 0, w >= 100 ? 0 : w >= 8 ? 1 : w >= 0.8 ? 2 : 3);
};

export function lieOf(g: Graph): Lie {
  const had = LIE.get(g);
  if (had) return had;
  const X = g.val("x"),
    Y = g.val("y"),
    T = g.val("t"),
    to = g.col("to"),
    kind = kindOf(g),
    by = g.col("name"),
    lone = (i: number) => !!to && to.v![i] !== null && to.v![i] !== undefined,
    here = Array.from({ length: g.n }, (_, i) => i).filter((i) => X[i] !== null && Y[i] !== null && X[i] !== undefined && Y[i] !== undefined);
  const runs = (by?.levels ?? [""]).flatMap((name, k): Run[] => {
    const rows = here.filter((i) => !lone(i) && (!by || by.v![i] === k));
    return rows.length > 1
      ? [{ k, name, rows, X: rows.map((i) => X[i]!), Y: rows.map((i) => Y[i]!), T: rows.map((i) => T[i] ?? null), end: -1 }]
      : [];
  });
  const [bx, by1] = boxes(
      here.map((i) => X[i]!),
      here.map((i) => Y[i]!),
      kind,
    ),
    wx = bx[1] - bx[0] || 1,
    wy = by1[1] - by1[0] || 1,
    far = (x: number, y: number) => Math.hypot(x / wx, y / wy),
    ends: End[] = [],
    put = (x: number, y: number): number => {
      let k = ends.findIndex((e) => far(e.x - x, e.y - y) < NEAR);
      if (k < 0) {
        ends.push({ x, y, name: "", said: "", runs: 0 });
        k = ends.length - 1;
      }
      return k;
    };
  // A run has come to rest where it hardly moves over its last tenth.
  if (kind === "runs")
    for (const r of runs) {
      const n = r.X.length,
        a = Math.min(n - 2, Math.floor(n * 0.9)),
        x = r.X[n - 1]!,
        y = r.Y[n - 1]!;
      if (n > 5 && Math.max(...r.X.slice(a).map((v, i) => far(v - x, r.Y[a + i]! - y))) < NEAR) {
        r.end = put(x, y);
        ends[r.end]!.runs++;
      }
    }
  // Starts of the file are of the end that the runs which began beside them came to.
  const names = to?.levels ?? [],
    near = names.map((_, k) => {
      const n = ends.map(() => 0);
      for (const r of runs) {
        if (r.end < 0) continue;
        let best = -1,
          least = Infinity;
        for (const i of here)
          if (lone(i)) {
            const d = far(X[i]! - r.X[0]!, Y[i]! - r.Y[0]!);
            if (d < least) {
              least = d;
              best = to!.v![i]!;
            }
          }
        if (best === k) n[r.end]!++;
      }
      const m = Math.max(0, ...n);
      return m ? n.indexOf(m) : -1;
    });
  for (const [k, n] of names.entries())
    if (near[k]! < 0 || near.indexOf(near[k]!) !== k) {
      const q = here.filter((i) => to!.v![i] === k);
      if (!q.length) continue;
      const said = low(n),
        one = [low(g.name("x")), low(g.name("y"))].map((w) => said.includes(w.split(" ")[0]!)),
        e = ends.findIndex(
          (e, j) => !near.some((v, i) => v === j && i !== k) && (one[0] && !one[1] ? e.y / wy < 0.05 : one[1] && !one[0] ? e.x / wx < 0.05 : false),
        );
      near[k] = e;
    }
  const starts = here.filter(lone).map((i) => ({ x: X[i]!, y: Y[i]!, end: near[to!.v![i]!] ?? -1, i, to: names[to!.v![i]!]! })),
    side = set(g, "side", 15),
    eq = set<string[]>(g, "eq", []),
    laid = laidOut(eq, bx, by1, ends, side),
    told = set<number[]>(g, "rests", []),
    alive = bx[0] === 0 && by1[0] === 0 && set(g, "alive", false),
    nil = 0.03,
    nx = g.name("x"),
    ny = g.name("y");
  ends.forEach((e, k) => {
    const own = names.findIndex((_, i) => near[i] === k),
      oneX = e.y / wy <= nil,
      oneY = e.x / wx <= nil;
    e.name =
      own >= 0 && starts.length
        ? cap(names[own]!)
        : alive
          ? oneX && oneY
            ? "Neither left"
            : oneX
              ? set(g, "aloneX", "") || `Only ${low(nx)}`
              : oneY
                ? set(g, "aloneY", "") || `Only ${low(ny)}`
                : "Both"
          : ends.length > 1
            ? `${at(e.x, dpOf(g, "x"))}, ${at(e.y, dpOf(g, "y"))}`
            : set(g, "rest", "");
    e.said = own >= 0 && starts.length ? names[own]! : low(e.name);
  });
  const L: Lie = { kind, runs, ends, bx, by: by1, starts, grid: laid.grid, rests: [], edge: laid.edge };
  // How many starts come to each end: from the file's own list, by the equations where the write-up gives the same count, or as the write-up gives it.
  const count = (n: number[], of: number, from: Lie["from"]) => {
    ends.forEach((e, k) => {
      e.starts = n[k]!;
    });
    L.of = of;
    L.stay = of - n.reduce((a, b) => a + b, 0);
    L.from = from;
  };
  if (starts.length && ends.length)
    count(
      ends.map((_, k) => starts.filter((q) => q.end === k).length),
      starts.length,
      "file",
    );
  else if (laid.grid.length && set(g, "counted", false))
    count(
      ends.map((_, k) => laid.grid.filter((q) => q.end === k).length),
      laid.grid.length,
      "eq",
    );
  else {
    const q = set<number[]>(g, "told", []),
      n = ends.map((e) => (e.y / wy <= nil && e.x / wx > nil ? q[0] : e.x / wx <= nil && e.y / wy > nil ? q[1] : undefined));
    if (q.length === 3 && n.length === 2 && n.every((v) => v !== undefined)) count(n as number[], q[2]!, "told");
  }
  // Where things rest: found from the equations, or as the write-up gives them. One that runs come close to and leave for different ends is where they part.
  const spots: Rest[] = laid.rests.length
    ? laid.rests
    : told.length
      ? Array.from({ length: told.length / 2 }, (_, k) => ({ x: told[2 * k]!, y: told[2 * k + 1]!, saddle: false }))
      : [];
  L.rests = spots.map((q) => {
    const end = ends.findIndex((e) => far(e.x - q.x, e.y - q.y) < NEAR),
      by2 = new Set(runs.filter((r) => r.end >= 0 && r.X.some((x, i) => far(x - q.x, r.Y[i]! - q.y) < 0.3)).map((r) => r.end));
    return {
      ...q,
      end,
      saddle:
        end < 0 &&
        by2.size > 1 &&
        (laid.rests.length ? q.saddle && q.x / wx > NEAR && q.y / wy > NEAR : (q.x / wx > NEAR && q.y / wy > NEAR) || !alive),
    };
  });
  LIE.set(g, L);
  return L;
}
/** The balance between the ends, where runs part. */
export const parting = (L: Lie) => (L.ends.length > 1 ? L.rests.find((r) => r.saddle) : undefined);

/* ---------------- what the title is about ---------------- */

const stemIn = (t: string, w: string): boolean =>
  w.length > 2 &&
  new RegExp(
    `(?<![\\p{L}])${low(w)
      .split(/[\s,]+/)[0]!
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/s$/, "")}`,
    "iu",
  ).test(t);
/** The end drawn dark: the first the title names, or the one the first run comes to. */
export function lead(g: Graph): number {
  const L = lieOf(g),
    t = titleOf(g),
    own = L.ends
      .map((e, k) => {
        const n = e.name.replace(/^(?:Only|Just) /, ""),
          i =
            /^(?:Both|Neither)/.test(e.name) || /^\W*\d/.test(e.name) || !stemIn(t, n)
              ? Infinity
              : t.toLowerCase().indexOf(low(n).split(/\s+/)[0]!.replace(/s$/, ""));
        return { k, i };
      })
      .filter((q) => q.i < Infinity)
      .sort((a, b) => a.i - b.i)[0];
  if (own) return own.k;
  if (L.starts.length) for (const q of L.starts) if (q.end >= 0 && stemIn(t, q.to)) return q.end;
  return Math.max(0, L.runs[0]?.end ?? 0);
}
/** The runs drawn dark: those the title names, those that come to its end, or the only one. */
/** "Only one of 144 starts kept both": the title is about the one place where neither wins, so that place and its number are the ones picked out, and neither side is. */
export function restIsIt(g: Graph): boolean {
  const L = lieOf(g);
  return !!L.stay && !!L.of && L.stay <= L.of * 0.02 && aboutRest(titleOf(g), L.stay, L.of);
}
const FEW = ["", "one", "two", "three", "four", "five"];
export const aboutRest = (title: string, stay: number, of: number): boolean => {
  const few = `(?<![\\p{L}\\d.,]|but )(?:${stay}${FEW[stay] ? `|${FEW[stay]}` : ""}${stay === 1 ? "|a single" : ""})`,
    all = `(?:the |all |my |our )?(?:${of}|${of.toLocaleString("en-GB")})(?![\\d.])`;
  return (
    new RegExp(`${few}(?: \\p{L}+)? (?:of|in|out of) ${all}|^(?:out )?of ${all}(?: \\p{L}+)?,? (?:just |only )?${few}(?![\\p{L}\\d])`, "iu").test(
      title,
    ) && /\b(?:both|either|neither|stay\w*|surviv\w*|coexist\w*|together|side by side|balanc\w*)\b/i.test(title)
  );
};
export function darkRuns(g: Graph): Set<number> {
  if (restIsIt(g)) return new Set();
  const L = lieOf(g),
    want = g.r.strongs ?? [],
    num = (n: string) => /^\D*(\d+|[A-H])$/.exec(n)?.[1],
    named = L.runs.filter((r) => want.includes(r.name) || want.some((w) => num(w) !== undefined && num(w) === num(r.name)));
  if (named.length) return new Set(named.map((r) => r.k));
  if (L.kind === "runs" && L.ends.length) {
    const e = lead(g);
    return new Set(L.runs.filter((r) => r.end === e).map((r) => r.k));
  }
  if (L.kind === "track" && L.runs.length > 1) {
    const long = tracksOf(g),
      by = [...long].sort((a, b) => b.long - a.long);
    if (/\b(?:wander\w*|longe(?:st|r)|furthe(?:st|r)|farthe(?:st|r)|roundabout|detour\w*|most)\b/i.test(titleOf(g))) return new Set([by[0]!.run.k]);
    return new Set(L.runs.length < 5 ? L.runs.map((r) => r.k) : [by[0]!.run.k]);
  }
  return new Set(
    L.runs.length === 1 || L.kind === "loop" || L.kind === "path"
      ? L.runs.slice(0, 1).map((r) => r.k)
      : L.kind === "runs"
        ? L.runs.map((r) => r.k)
        : [],
  );
}

/** The run the words are about: the first of the dark ones. */
export const mainRun = (g: Graph): Run | undefined => {
  const all = lieOf(g).runs,
    hold = darkRuns(g);
  return all.find((q) => hold.has(q.k)) ?? all[0];
};

/* ---------------- a loop ---------------- */

const LOOPS = new WeakMap<Graph, Loop[]>();
const across = (X: readonly number[], Y: readonly number[], l: Leg, x: number): number | null => {
  for (let i = l.a + 1; i <= l.b; i++) {
    const a = X[i - 1]!,
      b = X[i]!;
    if (((a <= x && x <= b) || (b <= x && x <= a)) && a !== b) return Y[i - 1]! + ((Y[i]! - Y[i - 1]!) * (x - a)) / (b - a);
  }
  return null;
};
/** The height of one way round at a place along the bottom. */
export const on = (q: Loop, l: Leg | undefined, x: number): number | null => (l ? across(q.run.X, q.run.Y, l, x) : null);
const under = (r: Run, l: Leg): number => {
  let a = 0;
  for (let i = l.a + 1; i <= l.b; i++) a += ((r.X[i]! - r.X[i - 1]!) * (r.Y[i]! + r.Y[i - 1]!)) / 2;
  return Math.abs(a);
};
export function loopsOf(g: Graph): Loop[] {
  const had = LOOPS.get(g);
  if (had) return had;
  const L = lieOf(g),
    k = set(g, "areaBy", 0),
    ways = set<string[]>(g, "ways", []),
    out = L.runs.map((run): Loop => {
      const s = shapeOf(
          run.X.map((x, i): P => [x, run.Y[i]!]),
          Math.max(...run.X) - Math.min(...run.X),
          Math.max(...run.Y) - Math.min(...run.Y),
        ),
        legs = s.legs.map((l): Leg => {
          const n = new Map<string, number>();
          for (let i = l.a; i <= l.b; i++) {
            const w = word(g, "leg", run.rows[i]!);
            if (w) n.set(w, (n.get(w) ?? 0) + 1);
          }
          const own = [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
          return { ...l, name: own ?? ways[l.up ? 0 : 1] ?? "" };
        });
      const last = legs.slice(-2),
        up = last.find((l) => l.up),
        down = last.find((l) => !l.up),
        q: Loop = { run, legs, ...(up ? { up } : {}), ...(down ? { down } : {}) };
      if (!up || !down) return q;
      const X = run.X.slice(last[0]!.a, last[1]!.b + 1),
        lo = Math.min(...X),
        hi = Math.max(...X);
      let best = 0;
      for (let i = 1; i < 40; i++) {
        const x = lo + ((hi - lo) * i) / 40,
          a = on(q, up, x),
          b = on(q, down, x);
        if (a !== null && b !== null && Math.abs(a - b) > best) {
          best = Math.abs(a - b);
          q.gap = { x, lo: Math.min(a, b), hi: Math.max(a, b) };
        }
      }
      if (k) {
        let a = 0;
        const n = X.length,
          from = last[0]!.a;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          a += run.X[from + i]! * run.Y[from + j]! - run.X[from + j]! * run.Y[from + i]!;
        }
        q.area = (Math.abs(a) / 2) * k;
        q.out = Math.max(under(run, up), under(run, down)) * k;
      }
      return q;
    });
  LOOPS.set(g, out);
  return out;
}
export const areaDp = (v: number): number => (v >= 100 ? 0 : v >= 10 ? 1 : v >= 1 ? 1 : v >= 0.1 ? 2 : 3);
export type Spot = { key: string; i: number; x: number; y: number; /** Which of the two measures its number is of. */ of: "x" | "y"; says: string };
/** The highest and the lowest reading of a sweep up and back, and what is left where the bottom scale passes nothing. */
export function spotsOf(g: Graph): Spot[] {
  const q = loopsOf(g).find((l) => darkRuns(g).has(l.run.k));
  if (!q) return [];
  const r = q.run,
    V = r.Y,
    hi = V.indexOf(Math.max(...V)),
    lo = V.indexOf(Math.min(...V)),
    out: Spot[] = [],
    cross = Math.min(...r.X) < 0 && Math.max(...r.X) > 0;
  if (hi < 0) return [];
  const inner = (i: number) => i > 0 && i < V.length - 1 && r.X[i] !== Math.max(...r.X) && r.X[i] !== Math.min(...r.X);
  if (inner(hi)) out.push({ key: "hi", i: hi, x: r.X[hi]!, y: V[hi]!, of: "x", says: "peak highest going up gives" });
  if (inner(lo) && Math.min(...V) < 0) out.push({ key: "lo", i: lo, x: r.X[lo]!, y: V[lo]!, of: "x", says: "peak lowest coming back takes" });
  if (cross)
    for (const l of [q.down, q.up]) {
      const y = on(q, l, 0);
      if (l && y !== null) {
        let i = l.a;
        for (let j = l.a; j <= l.b; j++) if (Math.abs(r.X[j]!) < Math.abs(r.X[i]!)) i = j;
        out.push({ key: l.up ? "zeroUp" : "zeroDown", i, x: 0, y, of: "y", says: `left at zero with no ${low(g.name("x"))}, still holds` });
      }
    }
  return out;
}

/* ---------------- round and round ---------------- */

export type Turns = {
  run: Run;
  /** Whole turns, and how long one takes. */ n: number;
  each: number | null;
  /** Against the clock. */ anti: boolean;
  /** The rows of one turn, from the readings it starts and ends at. */ one: [number, number];
};
export function turnsOf(g: Graph): Turns | null {
  const L = lieOf(g),
    r = L.runs[0];
  if (!r || r.X.length < 4) return null;
  const wx = L.bx[1] - L.bx[0],
    wy = L.by[1] - L.by[0],
    cx = (Math.max(...r.X) + Math.min(...r.X)) / 2,
    cy = (Math.max(...r.Y) + Math.min(...r.Y)) / 2,
    A = [0];
  for (let i = 1; i < r.X.length; i++) {
    let a = Math.atan2((r.Y[i]! - cy) / wy, (r.X[i]! - cx) / wx) - Math.atan2((r.Y[i - 1]! - cy) / wy, (r.X[i - 1]! - cx) / wx);
    if (a > Math.PI) a -= 2 * Math.PI;
    if (a < -Math.PI) a += 2 * Math.PI;
    A.push(A[i - 1]! + a);
  }
  const all = A.at(-1)! / (2 * Math.PI),
    way = Math.sign(all) || 1,
    n = Math.floor(Math.abs(all) + 0.08),
    hit = (k: number) => {
      const i = A.findIndex((a) => a * way >= k * 2 * Math.PI - 0.12);
      return i < 0 ? A.length - 1 : i;
    },
    whole = hit(n),
    t = r.T[whole],
    t0 = r.T[0],
    each = n > 0 && typeof t === "number" && typeof t0 === "number" ? (t - t0) / (Math.abs(A[whole]!) / (2 * Math.PI)) : null;
  return { run: r, n, each, anti: all > 0, one: [0, hit(1)] };
}

/* ---------------- over the ground ---------------- */

export type Track = { run: Run; long: number; straight: number; far: number; time: number | null };
export function tracksOf(g: Graph): Track[] {
  return lieOf(g).runs.map((run) => {
    let long = 0;
    const { X, Y, T } = run,
      n = X.length - 1;
    for (let i = 1; i <= n; i++) long += Math.hypot(X[i]! - X[i - 1]!, Y[i]! - Y[i - 1]!);
    return {
      run,
      long,
      straight: Math.hypot(X[n]! - X[0]!, Y[n]! - Y[0]!),
      far: Math.max(...X.map((x, i) => Math.hypot(x - X[0]!, Y[i]! - Y[0]!))),
      time: typeof T[n] === "number" && typeof T[0] === "number" ? T[n]! - T[0]! : null,
    };
  });
}

/* ---------------- through the years ---------------- */

export const when = (g: Graph, i: number): string => {
  const c = g.col("t"),
    v = c?.v?.[i];
  if (!c || v === null || v === undefined) return "";
  if (c.type === "date") return dated(c, i);
  return number(v / 10 ** (c.dp ?? 0), c.dp ?? 0).replace(set(g, "years", false) ? /,/g : /$^/, "");
};
export type Stretch = { a: number; b: number; /** The title gives both ends itself. */ both: boolean };
/** The stretch the title is about, as places along the run: "from 1973 to 1975", "after 2016", "until 1973". */
export function stretchOf(g: Graph): Stretch | null {
  const r = mainRun(g);
  if (!r || !g.col("t")) return null;
  const t = titleOf(g),
    W = r.rows.map((i) => when(g, i)),
    tens = /\b(\d{3}0)s\b/.exec(t),
    ten = tens ? W.flatMap((w, k) => (Number(w) >= Number(tens[1]) && Number(w) <= Number(tens[1]) + 10 ? [k] : [])) : [],
    found = [...t.matchAll(/(?<![\d.,])\d{4}(?![\d%s]|,\d)/g)].flatMap((m) => {
      const k = W.indexOf(m[0]);
      return k < 0 ? [] : [{ k, before: t.slice(0, m.index).toLowerCase() }];
    });
  if (!set(g, "years", false)) return null;
  if (ten.length > 1) return { a: ten[0]!, b: ten.at(-1)!, both: true };
  if (!found.length) return null;
  if (found.length > 1) {
    const K = found.map((q) => q.k);
    return { a: Math.min(...K), b: Math.max(...K), both: true };
  }
  const [q] = found as [{ k: number; before: string }];
  return /\b(?:until|till|up to|before|by)\s$/.test(q.before)
    ? { a: 0, b: q.k, both: false }
    : /\b(?:after|since|from)\s$/.test(q.before)
      ? { a: q.k, b: W.length - 1, both: false }
      : { a: Math.max(0, q.k - 1), b: q.k, both: false };
}
/** Readings where the path turns sharply, the sharpest first. */
export function bends(r: Run, wx: number, wy: number): number[] {
  const p = r.X.map((x, i): P => [x / wx, r.Y[i]! / wy]),
    kept = slim(p, 0.09);
  return kept
    .slice(1, -1)
    .map((q) => p.indexOf(q))
    .filter((i) => i > 0);
}
