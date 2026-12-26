import {
  answers,
  around,
  cap,
  date,
  dateTicks,
  finish,
  footAxis,
  leftAxis,
  low,
  made,
  number,
  plainDp,
  r1,
  say,
  scale,
  set,
  squash,
  ticks,
  titleOf,
  under,
  EDGE,
  LEAD,
} from "./kit";
import { fieldsIn, limitOf, type Found, type Side } from "./field-read";
import { lineAt, type Chain } from "./lines-of";
import { headingUnit, normaliseUnit, plainName } from "../num";
import { leftRoom, tickSize } from "@/components/graphs/draw/plane";
import { scaleName } from "@/components/graphs/draw/text";
import type { Scale, Tick } from "@/components/graphs/draw/scale";
import type { Line } from "@/components/graphs/draw/scene";
import type { Fault, Form, Graph, Mark, Material, Offer, Scene, Shade, Sheet, Table, Told, Made, Vouched } from "./types";

/**
 * A value read at places on a floor, a plate or a slope, or along two scales at once: temperature by depth and month, loudness by pitch and time, a yield by two
 * settings. A dot for each reading, in one of five sizes, true to scale where both sides are lengths; the line where the readings pass the value the write-up sets
 * them against, and what share lies on each side of it. With no such value the highest or the lowest is ringed and named. A list of arrows is drawn as arrows.
 *
 * On the recipe: `x` and `y` are the sides and `v` the reading (`u`, `w` how far an arrow goes each way). `set.limit` is the value the line stands for, `set.place`
 * that it is to scale, `set.down` that nought is at the top, `set.xFrom` and `set.yFrom` what stands at nought, `set.xKind` and `set.xNames` what the steps are.
 */
const STEPS = 5,
  NAMED = 40;
type End = "x" | "y";
type Lay = {
  X: number[];
  Y: number[];
  /** The row of the data at each crossing, -1 where there is none. */ id: number[][];
  V: (number | null)[][];
  /** Rows with a reading. */ on: number[];
  gaps: number[];
  mid: Record<End, number>;
  ends: Record<End, [number, number]>;
  log: Record<End, boolean>;
  grid: boolean;
};
const LAID = new WeakMap<Graph, Lay>();
const kind = (g: Graph, e: End) => set(g, `${e}Kind`, "n") as Side["kind"],
  from = (g: Graph, e: End): string => set(g, `${e}From`, ""),
  limit = (g: Graph): number | null => (typeof g.r.set?.limit === "number" ? g.r.set.limit : null),
  unitOf = (g: Graph) => g.col("v")?.unit,
  arrows = (g: Graph) => !!g.col("u"),
  place = (g: Graph) => set(g, "place", false),
  ones = (g: Graph): string => set(g, "ones", "readings"),
  thing = (g: Graph): string => set(g, "thing", "");
const middle = (d: number[]): number => {
    const s = [...d].sort((a, b) => a - b);
    return s[s.length >> 1] ?? 1;
  },
  steps = (L: readonly number[]): number[] => L.slice(1).map((v, i) => v - L[i]!);

/** Arrows whose two parts are not one thing in one unit: hares a year and lynx a year. They have a direction on the picture and no speed. */
const mixed = (g: Graph) => arrows(g) && !(place(g) || (g.col("u")?.unit && g.col("u")?.unit === g.col("w")?.unit));
function layOf(g: Graph): Lay {
  const had = LAID.get(g);
  if (had) return had;
  const x = g.val("x"),
    y = g.val("y"),
    v = g.val("v"),
    rows = Array.from({ length: g.n }, (_, i) => i).filter((i) => x[i] !== null && y[i] !== null),
    level = (q: (number | null)[]) => [...new Set(rows.map((i) => q[i]!))].sort((a, b) => a - b),
    X = level(x),
    Y = level(y),
    grid = set<string>(g, "way", "square") !== "loose" && !arrows(g),
    xi = new Map(X.map((q, i) => [q, i])),
    yi = new Map(Y.map((q, i) => [q, i])),
    id = grid ? Y.map(() => X.map(() => -1)) : [],
    V = grid ? Y.map(() => X.map((): number | null => null)) : [];
  if (grid)
    for (const i of rows) {
      id[yi.get(y[i]!)!]![xi.get(x[i]!)!] = i;
      V[yi.get(y[i]!)!]![xi.get(x[i]!)!] = v[i]!;
    }
  const log = { x: false, y: false },
    mid = { x: 1, y: 1 },
    ends = { x: [0, 1] as [number, number], y: [0, 1] as [number, number] };
  for (const [e, L] of [
    ["x", X],
    ["y", Y],
  ] as const) {
    if (!L.length) continue;
    const d = steps(L),
      a = L[0]!,
      b = L.at(-1)!,
      p = grid ? middle(d) : (b - a) / Math.max(1, Math.sqrt(rows.length));
    log[e] =
      !place(g) &&
      kind(g, e) === "n" &&
      L.length > 3 &&
      a > 0 &&
      b / a >= 20 &&
      steps(L.map(Math.log)).every((q, _, all) => q < 2.5 * middle(all) && q > middle(all) / 2.5);
    mid[e] = d.length ? p : 1;
    const even = arrows(g) && d.length > 2 && L.length <= Math.sqrt(rows.length) * 2.5;
    // Readings taken in the middle of equal squares fill the floor out to its walls.
    const edge = (k: number) => (Math.abs(k) < p * 0.02 ? 0 : k);
    ends[e] = log[e]
      ? [a / Math.sqrt(L[1]! / a), b * Math.sqrt(b / L.at(-2)!)]
      : grid || even
        ? [edge(a - (d[0] ?? 1) / 2), b + (d.at(-1) ?? 1) / 2]
        : [a >= 0 && a < (b - a) * 0.15 && from(g, e) ? 0 : a - (b - a) * 0.03, b + (b - a) * 0.03];
  }
  const l: Lay = { X, Y, id, V, on: rows.filter((i) => v[i] !== null), gaps: rows.filter((i) => v[i] === null), mid, ends, log, grid };
  LAID.set(g, l);
  return l;
}

/* ---------------- the five sizes ---------------- */

const NICE = [1, 2, 5],
  nearest = (v: number) => {
    const p = 10 ** Math.floor(Math.log10(v) + 1e-9),
      k = v / p;
    return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * p;
  };
/** Four round numbers at most that cut the readings in five, the line's own value always one of them. */
function cutsOf(g: Graph): number[] {
  const l = layOf(g),
    v = g.val("v"),
    all = l.on.map((i) => v[i]!).sort((a, b) => a - b);
  if (all.length < 2) return [];
  const lo =
      all.length > 900 && limit(g) === null
        ? all[Math.floor(all.length * 0.62)]! /* the hush behind a song is one size, and what stands out of it has the rest */
        : all[0]!,
    hi = all.at(-1)!,
    L = limit(g),
    inside = (x: number) => x > lo && x < hi;
  if (hi <= lo) return [];
  const has = L !== null && inside(L);
  if (lo > 0 && hi / lo > 8 && all[all.length >> 1]! < lo + (hi - lo) * 0.35) {
    let c: number[] = [];
    for (let p = Math.floor(Math.log10(lo)); p <= Math.log10(hi); p++) for (const k of NICE) c.push(k * 10 ** p);
    c = c.filter(inside);
    if (has) c = [...c.filter((x) => Math.abs(Math.log(x / L!)) > 0.35), L!].sort((a, b) => a - b);
    while (c.length > STEPS - 1) {
      const d = c.map((x, i) =>
        x === L
          ? Infinity
          : Math.min(
              i ? Math.log(x / c[i - 1]!) : Infinity,
              i + 1 < c.length ? Math.log(c[i + 1]! / x) : Infinity,
              i ? Infinity : Math.log(x / lo) + 0.4,
              i + 1 < c.length ? Infinity : Math.log(hi / x) + 0.4,
            ),
      );
      c.splice(d.indexOf(Math.min(...d)), 1);
    }
    if (c.length > 1) return c;
  }
  if (!has && all.length > 40) {
    const q = (k: number) => all[Math.floor((all.length - 1) * k)]!,
      st = nearest((q(0.95) - q(0.05)) / 3),
      mids = Math.round(q(0.5) / st),
      c = [-1, 0, 1, 2].map((k) => Number(((mids + k) * st).toPrecision(10))).filter(inside),
      usual = (hi - lo) / 5;
    if (st < usual * 0.55 && c.length > 2) return c;
  } /* most of it is much the same and a few places stand far out: the steps go where the readings are */
  const at0 = has ? L! : 0;
  for (let s = nearest((hi - lo) / 12); s < (hi - lo) * 10; s = nearest(s * 2.2)) {
    const c: number[] = [],
      a = Math.ceil((lo - at0) / s),
      b = Math.floor((hi - at0) / s);
    if (b - a > 7) continue;
    for (let k = a; k <= b; k++) {
      const x = Number((at0 + k * s).toPrecision(10));
      if ((inside(x) && x - lo > (hi - lo) * 0.02 && hi - x > (hi - lo) * 0.02) || (k === 0 && has)) c.push(x);
    }
    if (c.length > STEPS + 1) continue;
    while (c.length >= STEPS) {
      const under = all.filter((x) => x < c[0]!).length,
        over = all.filter((x) => x >= c.at(-1)!).length;
      if (c.at(-1) === L || (c[0] !== L && under < over)) c.shift();
      else c.pop();
    }
    return c;
  }
  return has ? [L!] : [(lo + hi) / 2];
}
const classOf = (c: readonly number[], v: number): number => {
  let k = 0;
  while (k < c.length && v >= c[k]!) k++;
  return k + (STEPS - 1 - c.length) * (k === 0 ? 0 : 1);
};
const dpOf = (g: Graph): number => {
  const l = layOf(g),
    v = g.val("v");
  return plainDp(
    l.on.map((i) => v[i]!),
    g.col("v")?.dp ?? 0,
  );
};
const shown = (g: Graph, v: number, dp = dpOf(g)): string => say(v, dp, unitOf(g)),
  own = (g: Graph, v: number): string => shown(g, v, g.col("v")?.dp ?? 0),
  edgeSaid = (g: Graph): string => say(limit(g)!, set(g, "limitDp", 0), unitOf(g));
const least = (v: number): number => {
  let d = 0;
  while (d < 4 && Math.abs(v * 10 ** d - Math.round(v * 10 ** d)) > 1e-6) d++;
  return d;
};

/* ---------------- where it is, in words ---------------- */

const SHORT: [RegExp, string][] = [
  [/^freq(?=\b|_)/i, "Frequency"],
  [/^temp(?=\b|_)/i, "Temperature"],
  [/^conc(?=\b|_)/i, "Concentration"],
  [/^alt(?=\b|_)/i, "Altitude"],
  [/^vel(?=\b|_)/i, "Velocity"],
  [/^dist(?=\b|_)/i, "Distance"],
  [/^pos(?=\b|_)/i, "Position"],
  [/^elev(?=\b|_)/i, "Elevation"],
  [/^volt(?=\b|_)/i, "Voltage"],
  [/^wavelen(?=\b|_)/i, "Wavelength"],
];
/** A heading written short as the word it stands for, and whether it is a code nobody could read. */
const whole = (n: string): string => cap(SHORT.reduce((q, [re, w]) => q.replace(re, w), squash(n))),
  coded = (n: string): boolean =>
    /[_\d]|[A-Z]{2}[a-z]|[a-z][A-Z]|^[A-Z]{2,}\b|^T ?(?:min|max|mean)$|^[A-Z][a-z]?$/.test(n) ||
    /^(?:sigma\b.*|t ?(?:min|max)|val|values?|readings?|z|v|levels?)$/i.test(n);
const nameOf = (g: Graph, e: End): string => (g.name(e) === e || (/^[xyz]$/i.test(g.name(e)) && place(g)) ? "" : scaleName(g.name(e))),
  clock = (m: number): string => `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, "0")}`;
/** One step of a side, bare: "4.75 m", "Aug", "14:30", "B". */
function stepSaid(g: Graph, e: End, v: number): string {
  const k = kind(g, e),
    names = set<string[]>(g, `${e}Names`, []),
    l = layOf(g);
  if (k === "month") return MONTHS[((v % 12) + 12) % 12]!;
  if (names.length) return names[(e === "x" ? l.X : l.Y).indexOf(v)] ?? "";
  return k === "date" ? date(v, "day") : k === "clock" ? clock(v) : say(v, g.col(e)?.dp ?? 0, g.col(e)?.unit);
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** The same in a sentence: "4.75 m from the window wall", "depth 5 m", "in August". */
function atSaid(g: Graph, e: End, v: number): string {
  const s = stepSaid(g, e, v),
    k = kind(g, e),
    f = from(g, e),
    n = low(nameOf(g, e));
  if (k === "month") return `in ${LONG[((v % 12) + 12) % 12]}`;
  if (k === "date" || k === "clock") return `${k === "date" ? "on" : "at"} ${s}`;
  if (k === "letter") return `row ${s}`;
  if (f) return `${s} from the ${f}`;
  if (!n && place(g) && k === "n" && !wells(g))
    return Math.min(...(e === "x" ? layOf(g).X : layOf(g).Y).slice(0, 1)) < 0
      ? `${e} ${s}`
      : `${s} ${e === "x" ? "across" : set(g, "down", false) ? "down" : "up"}`;
  if (/^depth\b/.test(n)) return `${s} deep`;
  if (/^(?:height|altitude|elevation)\b/.test(n)) return `${s} up`;
  return n && !/^[xy]$/.test(n) && n.split(" ").length < 4 ? `${n} ${s}` : g.col(e)?.unit ? s : `${n || (e === "x" ? "column" : "row")} ${s}`;
}
const wells = (g: Graph) => set(g, "wells", false),
  spot = (g: Graph, i: number): string => {
    const x = g.val("x")[i]!,
      y = g.val("y")[i]!;
    return wells(g) ? `${stepSaid(g, "y", y)}${stepSaid(g, "x", x)}` : `${atSaid(g, "x", x)}, ${atSaid(g, "y", y)}`;
  };
const what = (g: Graph): string => {
  const n = low(scaleName(g.name("v")).replace(/\s*\([^)]*\)|,.*$/g, ""));
  return n === "v" ? "" : n.replace(/ (?:at|in|on|by|per|of the|over the) .*$/, "");
};

/* ---------------- what was found ---------------- */

const DOWN =
    /\b(?:lowest|least|coldest|coolest|darkest|dimmest|quietest|weakest|smallest|slowest|thinnest|shallowest|minimum|driest|worst|fewest)\b/i,
  UP =
    /\b(?:highest|most|hottest|warmest|brightest|loudest|strongest|largest|biggest|fastest|thickest|deepest|maximum|peak\w*|wettest|best|greatest|top)\b/i,
  UNDER =
    /\b(?:under|below|less than|too (?:dark|cold|dim|quiet|dry|weak|low|thin)|never reach\w*|short of|doesn't reach|don't reach|frost\w*|froze|freez\w*|icy|starv\w*|dead zone|no oxygen)\b/i;
type Sides = {
  L: number;
  over: number[];
  under: number[];
  n: number;
  /** The dark side: the one the title is about, which is the higher one unless the title speaks of a few that fall short. */ low: boolean;
};
function sidesOf(g: Graph): Sides | null {
  const L = limit(g),
    l = layOf(g),
    v = g.val("v");
  if (L === null || !l.on.length) return null;
  const over = l.on.filter((i) => v[i]! >= L),
    below = l.on.filter((i) => v[i]! < L);
  return { L, over, under: below, n: l.on.length, low: UNDER.test(titleOf(g)) && below.length > 0 && below.length < l.on.length * 0.4 };
}
/** The reading the picture rings: the highest, or the lowest where the title speaks of it. */
function peakOf(g: Graph): number | null {
  const l = layOf(g),
    v = g.val("v"),
    t = titleOf(g),
    down = DOWN.test(t) && !UP.test(t),
    all = [...l.on].sort((a, b) => (down ? v[a]! - v[b]! : v[b]! - v[a]!));
  return all[0] ?? null;
}
/** The average along each step of a side, in order. */
const along = (g: Graph, e: End): { at: number; mean: number; lo: number; hi: number; rows: number[] }[] => {
  const l = layOf(g),
    q = g.val(e),
    v = g.val("v");
  if (!l.grid) return [];
  return (e === "x" ? l.X : l.Y).flatMap((at, k) => {
    const rows = (e === "x" ? l.id.map((r) => r[k]!) : l.id[k]!).filter((i) => i >= 0 && v[i] !== null && q[i] !== null),
      a = rows.map((i) => v[i]!);
    return a.length ? [{ at, mean: a.reduce((s, x) => s + x, 0) / a.length, lo: Math.min(...a), hi: Math.max(...a), rows }] : [];
  });
};
/** Where the average along a side passes the line, once and for good: the first step on its far side. */
function crossOf(g: Graph): { e: End; at: number; falls: boolean } | null {
  const L = limit(g);
  if (L === null || (!place(g) && !/depth|height|altitude|distance/i.test(`${nameOf(g, "y")} ${nameOf(g, "x")}`))) return null;
  for (const e of ["y", "x"] as const) {
    const a = along(g, e);
    if (a.length < 5 || kind(g, e) !== "n") continue;
    const up = a.map((q) => q.mean >= L - 1e-9 * Math.abs(L)),
      turns = up.slice(1).flatMap((u, i) => (u !== up[i] ? [i + 1] : []));
    if (turns.length === 1 && Math.min(turns[0]!, a.length - turns[0]!) > 1) return { e, at: a[turns[0]!]!.at, falls: up[0]! };
  }
  return null;
}
/** The dark ones. */
function hotOf(g: Graph): Set<number> {
  const s = sidesOf(g);
  if (s) return new Set(s.low ? s.under : s.over);
  const c = cutsOf(g),
    v = g.val("v"),
    l = layOf(g),
    p = peakOf(g);
  if (p === null) return new Set();
  const k = classOf(c, v[p]!),
    wide = l.on.length > 900 && k > 2 ? 1 : 0;
  if (mixed(g)) return new Set();
  return new Set(
    l.on.filter((i) => {
      const q = classOf(c, v[i]!);
      return q === k || (wide && q === k - 1);
    }),
  );
}
/** Whether larger dots stand for lower readings: where the title is about the low side, that side is the one to see. */
const flipped = (g: Graph): boolean =>
    limit(g) === null ? !mixed(g) && !arrows(g) && DOWN.test(titleOf(g)) && !UP.test(titleOf(g)) : !!sidesOf(g)?.low,
  sizeAt = (g: Graph, k: number): number => (flipped(g) ? STEPS - 1 - k : k);
const lineOf = (g: Graph): Chain[] => {
  const l = layOf(g),
    L = limit(g);
  return L === null || !l.grid || l.X.length < 5 || l.Y.length < 5 ? [] : outward(g, l, L);
};
/** Each reading stands for its own square, as it is drawn, so the line runs on to the edges. */
function outward(g: Graph, l: Lay, L: number): Chain[] {
  const pad = <T,>(q: readonly T[]): T[] => [q[0]!, ...q, q.at(-1)!],
    X = [l.ends.x[0], ...l.X, l.ends.x[1]],
    Y = [l.ends.y[0], ...l.Y, l.ends.y[1]];
  return lineAt(X, Y, pad(l.V.map(pad)), L);
}

/* ---------------- from the files ---------------- */

const text = (m: Material): string => m.wrote ?? m.text;
const FLOOR =
  /\b(?:the|this|our|whole|a) (floor|room|studio|plate|wall|roof|slope|field|plot|garden|hall|car park|classroom|lab|warehouse|site|panel|sheet|bed|yard|pitch|pond|bank|bench|desk|greenhouse|table|court|lawn|screen|page|lake)\b/gi;
function wholeOf(f: Found, m: Material): string {
  if (f.wells) return "wells";
  if (!f.place || f.way === "loose") return "";
  const t = new Map<string, number>();
  for (const q of `${text(m)}`.matchAll(FLOOR)) t.set(q[1]!.toLowerCase(), (t.get(q[1]!.toLowerCase()) ?? 0) + 1);
  if (t.has("floor") || t.has("room") || t.has("studio") || t.has("classroom") || t.has("hall")) return "floor";
  return [...t].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}
const least1 = (v: readonly number[]): number => v.reduce((a, b) => Math.min(a, b), Infinity),
  values = (f: Found): number[] => f.cells.flatMap((c) => (c[2] === null ? [] : [c[2]])),
  brief = (s: string, n: number): string => {
    const w = low(s).split(/\s+/);
    return (w.length > n ? w.slice(0, n) : w).join(" ").replace(/\s(?:of|the|a|in|at|on|and|for|to|by|with|from|per)$/, "");
  };
function offers(t: Table, m: Material): Offer[] {
  return fieldsIn(t, m)
    .slice(0, 1)
    .map((f) => {
      const v = values(f),
        L = f.way === "arrows" ? null : limitOf(f, least1(v), -least1(v.map((q) => -q)), "", m),
        n = brief(coded(f.v.name) ? "" : whole(f.v.name).replace(/ (?:at|in|on|by|per|of the|over the) .*$/, ""), 3) || "the reading",
        on = wholeOf(f, m),
        sides = `${brief(whole(f.x.name), 2) || "one side"} and ${brief(whole(f.y.name), 2) || "the other"}`,
        tail = L ? `, the ${say(L.v, L.dp, f.v.unit)} line drawn` : "";
      return {
        form: "field" as const,
        table: t.id,
        parts: f.parts,
        set: { way: f.way },
        says:
          f.way === "arrows"
            ? f.place
              ? "which way it moves at each place, longer arrows for faster"
              : "which way both move from each place, an arrow for each"
            : f.wells
              ? `${n} in every well of the plate${tail}`
              : f.place
                ? `${n} at every place on the ${on || "plan"}, to scale${tail}`
                : `${n} by ${sides}, a dot for each${tail}`,
      };
    });
}
/** At most so many dots. A longer grid keeps the highest of each few that stand side by side, and says so. */
const MOST = 4600;
function folded(f: Found, nth: boolean): { cells: Found["cells"]; by: number } {
  const most = f.way === "arrows" ? 420 : MOST;
  if (f.cells.length <= most || f.way === "loose") return { cells: f.cells.slice(0, 6000), by: 1 };
  const X = [...new Set(f.cells.map((c) => c[0]))].sort((a, b) => a - b),
    Y = [...new Set(f.cells.map((c) => c[1]))].sort((a, b) => a - b);
  let kx = 1,
    ky = 1;
  while (Math.ceil(X.length / kx) * Math.ceil(Y.length / ky) > most)
    if (X.length / kx > 1.6 * (Y.length / ky)) kx++;
    else ky++;
  if (nth || f.way === "arrows") {
    const at = (L: number[], k: number) => new Set(L.filter((_, i) => i % k === k >> 1)),
      a = at(X, kx),
      b = at(Y, ky);
    return { cells: f.cells.filter((c) => a.has(c[0]) && b.has(c[1])), by: kx * ky };
  }
  const xi = new Map(X.map((q, i) => [q, Math.floor(i / kx)])),
    yi = new Map(Y.map((q, i) => [q, Math.floor(i / ky)])),
    box = new Map<string, Found["cells"][number]>();
  for (const c of f.cells) {
    const a = xi.get(c[0])! * kx,
      b = yi.get(c[1])! * ky,
      id = `${a}|${b}`,
      had = box.get(id);
    if (!had || (c[2] ?? -Infinity) > (had[2] ?? -Infinity))
      box.set(id, [X[Math.min(X.length - 1, a + (kx >> 1))]!, Y[Math.min(Y.length - 1, b + (ky >> 1))]!, c[2]]);
  }
  return { cells: [...box.values()], by: kx * ky };
}
const BAND =
    /\b(back|front|first|last|top|bottom|upper|lower|nearest|furthest|farthest)\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s?(metres?|centimetres?|millimetres?|m|cm|mm|km)\b/i,
  COUNT = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** The reading the note is about: the one at both numbers it gives, or in the row or column it names the one that stands furthest from those beside it. */
function oddOne(note: { text: string; on?: string; at?: string } | undefined, cells: Found["cells"]): number {
  if (!note?.text) return -1;
  const n = [...`${note.on ?? ""} ${note.at ?? ""}`.matchAll(/-?\d+(?:\.\d+)?/g)].map((q) => Number(q[0]));
  if (!n.length) return -1;
  const both = cells.findIndex((c) => c[2] !== null && n.length > 1 && n.includes(c[0]) && n.includes(c[1]) && c[0] !== c[1]);
  if (both >= 0) return both;
  let best = -1,
    far = 0;
  for (const [i, c] of cells.entries()) {
    if (c[2] === null || !(n.includes(c[1]) || n.includes(c[0]))) continue;
    const near = cells
        .filter((q) => q[2] !== null && q !== c && (q[1] === c[1] || q[0] === c[0]))
        .sort((a, b) => Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) - Math.abs(b[0] - c[0]) - Math.abs(b[1] - c[1]))
        .slice(0, 4),
      d = Math.abs(c[2] - near.reduce((s, q) => s + q[2]!, 0) / Math.max(1, near.length));
    if (d > far) {
      far = d;
      best = i;
    }
  }
  return best;
}
function fromFile(o: Offer, told: Told, m: Material): Made {
  const t = m.tables.find((q) => q.id === o.table),
    f = t && fieldsIn(t, m)[0];
  if (!t || !f) return { miss: "no such grid", ask: "Which file has the reading at each place?" };
  const every = values(f),
    arrow = f.way === "arrows";
  const [said = "", ...more] = (told.measure ?? "").split(/,\s*/),
    tail = /\(/.test(said) ? headingUnit(said) : { short: said, unit: undefined },
    unit =
      f.v.unit ??
      tail.unit ??
      more
        .map((q) => q.trim())
        .filter((q) => q.length < 8)
        .map((q) => headingUnit(`x (${q})`).unit)
        .find(Boolean),
    told0 = cap(squash(plainName(tail.short))),
    name = f.v.name && !(coded(f.v.name) && told0) ? whole(f.v.name) : told0 || "Reading",
    L = arrow ? null : limitOf({ ...f, v: { ...f.v, name, ...(unit ? { unit } : {}) } }, least1(every), -least1(every.map((q) => -q)), told.title, m),
    { cells, by } = folded(f, !!L),
    nth = by > 1 && (!!L || arrow);
  const band = BAND.exec(text(m)),
    wide = band && (Number(band[2]) || COUNT.indexOf(band[2]!.toLowerCase())),
    inY =
      wide &&
      normaliseUnit(
        band![3]!
          .replace(/^metres?$/i, "m")
          .replace(/^centimetres?$/i, "cm")
          .replace(/^millimetres?$/i, "mm"),
      ) === f.y.unit,
    far = /^(?:back|last|bottom|lower|furthest|farthest)$/i.test(band?.[1] ?? "");
  const on = arrow ? "" : wholeOf(f, m),
    rows = low(squash(told.rowsAre ?? "")),
    one = f.wells
      ? "wells"
      : f.way !== "square" &&
          by === 1 &&
          /^[a-z]+s$/.test(rows) &&
          !/^(?:rows|records|places|times|distances|depths|settings|values|lines|numbers)$/.test(rows)
        ? rows
        : /\b(?:finite element|simulat\w+|FEA|FEM|mesh|modell?ed|solver)\b/i.test(text(m))
          ? "points"
          : "readings",
    notes = [
      ...(nth
        ? [`One reading in every ${by} is drawn, evenly spaced, out of ${number(f.cells.length, 0)}.`]
        : by > 1
          ? [`Each dot is the highest of the ${by} readings that stand side by side there, ${number(f.cells.length, 0)} in all.`]
          : []),
    ];
  const side = (s: Side, e: End) => ({
      [`${e}Kind`]: s.kind,
      ...(s.from ? { [`${e}From`]: low(s.from) } : {}),
      ...(s.names && s.kind !== "month" ? { [`${e}Names`]: s.names } : {}),
    }),
    col = (k: 0 | 1, s: Side, e: End) =>
      made(
        e,
        cells.map((c) => c[k]),
        s.dp,
        s.unit,
      );
  const odd = oddOne(told.note, cells);
  // Out of the file's rows, a square goes row by row, as a person would read it.
  const data = {
    rows: cells.length,
    cols: [
      col(0, f.x, "x"),
      col(1, f.y, "y"),
      made(
        "v",
        cells.map((c) => c[2]),
        Math.min(f.v.dp, 6),
        unit,
      ),
      ...(arrow
        ? [
            made(
              "u",
              cells.map((c) => c[3] ?? 0),
              f.v.dp,
              f.place ? unit : undefined,
            ),
            made(
              "w",
              cells.map((c) => c[4] ?? 0),
              f.v.dp,
              f.place ? unit : undefined,
            ),
          ]
        : []),
    ],
  };
  return finish(
    field,
    {
      t,
      data,
      y: ["v"],
      names: {
        x: whole(f.x.name),
        y: whole(f.y.name),
        v: name,
        row: "reading",
        rows: one,
        ...(arrow ? { u: f.parts.u ?? "Along", w: f.parts.w ?? "Up" } : {}),
      },
      set: {
        way: f.way,
        ...(f.place ? { place: true } : {}),
        ...(f.down ? { down: true } : {}),
        ...(f.wells ? { wells: true } : {}),
        ...side(f.x, "x"),
        ...side(f.y, "y"),
        ones: one,
        ...(on ? { thing: on } : {}),
        ...(L ? { limit: L.v, limitDp: L.dp } : {}),
        ...(by > 1 ? { by, ...(nth ? { nth: true } : {}) } : {}),
        ...(odd >= 0 ? { odd } : {}),
        ...(inY ? { band: [far ? 1 : 0, wide!], bandSaid: band![0].toLowerCase() } : {}),
      },
      notes,
    },
    told,
    text(m),
  );
}

/* ---------------- numbers it can vouch for ---------------- */

const WHERE = (g: Graph) => (thing(g) ? `the ${thing(g)}` : ones(g));
function facts(g: Graph): Vouched[] {
  const l = layOf(g),
    v = g.val("v"),
    u = unitOf(g),
    dp = g.col("v")?.dp ?? 0,
    n = what(g),
    s = sidesOf(g),
    c = crossOf(g),
    all = l.on.map((i) => v[i]!),
    out: Vouched[] = [];
  if (!all.length || mixed(g)) return [{ key: "n", value: all.length, dp: 0, says: ones(g) }];
  const top = l.on.reduce((a, i) => (v[i]! > v[a]! ? i : a)),
    foot = l.on.reduce((a, i) => (v[i]! < v[a]! ? i : a)),
    mean = all.reduce((a, b) => a + b, 0) / all.length,
    pos = (i: number) => `${spot(g, i)}`,
    dpe = (e: End) => g.col(e)?.dp ?? 0;
  if (s)
    out.push(
      {
        key: "over",
        value: (100 * s.over.length) / s.n,
        dp: 0,
        unit: "%",
        says: `of ${WHERE(g)} gets reached reaches has at least over above ${edgeSaid(g)} or more enough`,
      },
      {
        key: "under",
        value: (100 * s.under.length) / s.n,
        dp: 0,
        unit: "%",
        says: `of ${WHERE(g)} stays under below less than short of never reaches ${edgeSaid(g)} too little`,
      },
      {
        key: "nover",
        value: s.over.length,
        dp: 0,
        unit: ones(g),
        of: s.n,
        whole: "n",
        says: `${ones(g)} reached at least over above ${edgeSaid(g)} or more`,
      },
      { key: "nunder", value: s.under.length, dp: 0, unit: ones(g), of: s.n, whole: "n", says: `${ones(g)} under below less than ${edgeSaid(g)}` },
      { key: "limit", value: s.L, dp: set(g, "limitDp", 0), unit: u, says: `the line limit guideline mark needed at least under over reach ${n}` },
    );
  if (c)
    out.push({
      key: `cross:${c.e}`,
      value: c.at,
      dp: dpe(c.e),
      unit: g.col(c.e)?.unit,
      says: `past beyond within deeper than ${atSaid(g, c.e, c.at)} the average falls under drops`,
    });
  const a = along(g, "y"),
    b = along(g, "x");
  if (s && a.length > 3 && kind(g, "y") === "n") {
    const bare = [...a].reverse().findIndex((q) => q.hi >= s.L),
      dry = bare > 0 ? a[a.length - bare]! : undefined,
      wet = a.findIndex((q) => q.lo < s.L);
    const last = bare > 0 ? a[a.length - bare - 1] : undefined,
      mid2 = (p?: { at: number }, q?: { at: number }) => (p && q && place(g) ? (p.at + q.at) / 2 : NaN),
      Y = (key: string, value: number | undefined, says: string, dp = dpe("y")) => {
        if (value !== undefined) out.push({ key: `${key}:y`, value, dp, unit: g.col("y")?.unit, says });
      },
      first1 = a.findIndex((q) => q.hi >= s.L),
      full = [...a].reverse().findIndex((q) => q.lo < s.L),
      whole1 = full > 0 ? a[a.length - full] : undefined;
    if (last) {
      Y("reach", last.at, `down to reached reaches as far as deepest furthest ${atSaid(g, "y", last.at)}`);
      Y("edge", mid2(last, dry), "within stayed only as far as", least(mid2(last, dry)));
    }
    if (whole1) {
      Y("clear", whole1.at, `from beyond past every reading all of ${atSaid(g, "y", whole1.at)}`);
      Y("safe", mid2(a[a.length - full - 1], whole1), "within stayed under only as far as", least(mid2(a[a.length - full - 1], whole1)));
    }
    if (first1 > 0) Y("start", a[first1]!.at, `from starts at first reached ${atSaid(g, "y", a[first1]!.at)}`);
    if (dry)
      out.push({
        key: "none:y",
        value: dry.at,
        dp: dpe("y"),
        unit: g.col("y")?.unit,
        says: `from beyond past ${atSaid(g, "y", dry.at)} nothing no reading reaches`,
      });
    if (wet > 0)
      out.push({
        key: "all:y",
        value: a[wet - 1]!.at,
        dp: dpe("y"),
        unit: g.col("y")?.unit,
        says: `within up to every reading all of ${atSaid(g, "y", a[wet - 1]!.at)}`,
      });
  }
  out.push(
    { key: "max", value: v[top]!, dp, unit: u, says: `highest most best top peak brightest hottest strongest up to ${n} ${pos(top)}` },
    { key: "min", value: v[foot]!, dp, unit: u, says: `lowest least darkest coldest weakest as little as ${n} ${pos(foot)}` },
    { key: "mean", value: mean, dp, unit: u, says: `average averaged mean ${n} overall whole ${WHERE(g)}` },
  );
  for (const [k, i] of [
    ["max", top],
    ["min", foot],
  ] as const)
    if (l.grid || arrows(g))
      for (const e of ["x", "y"] as const)
        if (["n", "clock"].includes(kind(g, e)))
          out.push({
            key: `${k}:${e}`,
            value: g.val(e)[i]!,
            dp: dpe(e),
            unit: g.col(e)?.unit,
            says: `${k === "max" ? "highest best peak most" : "lowest least"} ${atSaid(g, e, g.val(e)[i]!)}`,
          });
  const band = set<number[]>(g, "band", []);
  if (band.length === 2 && l.grid) {
    const [lo, hi] = l.ends.y,
      in1 = l.on.filter((i) => (band[0] ? g.val("y")[i]! > hi - band[1]! : g.val("y")[i]! < lo + band[1]!)),
      q = in1.map((i) => v[i]!);
    if (q.length)
      out.push({ key: "band", value: q.reduce((p, x) => p + x, 0) / q.length, dp, unit: u, says: `average ${set(g, "bandSaid", "")} averaged ${n}` });
  }
  for (const [e, L] of [
    ["y", a],
    ["x", b],
  ] as const)
    if (L.length <= 40)
      for (const q of L) {
        const at = `${atSaid(g, e, q.at)} ${stepSaid(g, e, q.at)}`;
        out.push(
          { key: `mean:${e}:${q.at}`, value: q.mean, dp, unit: u, says: `average ${n} ${at}` },
          { key: `max:${e}:${q.at}`, value: q.hi, dp, unit: u, says: `highest at most up to reached ${n} ${at}` },
          { key: `min:${e}:${q.at}`, value: q.lo, dp, unit: u, says: `lowest at least down to ${n} ${at}` },
        );
      }
  if (l.on.length <= 130)
    for (const i of l.on) out.push({ key: `at:${g.val("x")[i]}:${g.val("y")[i]}`, value: v[i]!, dp, unit: u, says: `${n} ${pos(i)}` });
  out.push({ key: "n", value: l.on.length, dp: 0, unit: ones(g), says: `${ones(g)} places points in all` });
  for (const e of ["x", "y"] as const)
    if (place(g) && l.grid && g.col(e)?.unit)
      out.push({ key: `size:${e}`, value: l.ends[e][1] - l.ends[e][0], dp: dpe(e), unit: g.col(e)?.unit, says: `wide long deep across ${WHERE(g)}` });
  // "Past 4.75 m from the glass" is where the line is crossed, so it moves with the readings: a comma keeps it from being read as the bare name of a row.
  const turns = [
      ...new Set(
        out
          .filter((f) => /^(cross|reach|edge|clear|safe|start|none|all):/.test(f.key) && Number.isFinite(f.value))
          .map((f) => say(f.value, f.dp ?? 0, f.unit)),
      ),
    ],
    bare = (t: string) => turns.reduce((q, w) => ` ${q} `.split(` ${w} `).join(` ${w}, `).trim(), t);
  // "Under 2% past 4.75 m": the title's 2% is the line, whichever row happens to have a reading of 2%, so the line answers to every word a row does.
  const near = [
    ...new Set(
      out
        .filter((f) => /^(mean|max|min|at|band)\b/.test(f.key))
        .flatMap((f) => f.says.split(" "))
        .filter((w) => !/\d/.test(w)),
    ),
  ].join(" ");
  return out
    .filter((f, i) => Number.isFinite(f.value) && out.findIndex((q) => q.key === f.key) === i)
    .map((f) => ({ ...f, says: bare(f.key === "limit" ? `${f.says} ${near}` : f.says) }));
}

/* ---------------- drawing ---------------- */

type Px = { x: Scale; y: Scale; l: number; t: number; r: number; b: number; pitch: number };
const mainKey = (g: Graph): string | undefined =>
  g.r.facts.find(
    (f) =>
      f.key &&
      f.key !== "limit" &&
      /* "2%" in a title is the line, also where one row averages 2% */ !(
        limit(g) !== null &&
        /^(mean|max|min|at|band)\b/.test(f.key) &&
        f.text === shown(g, limit(g)!)
      ) &&
      g.r.title.includes(`{${f.id}}`),
  )?.key;
const sizesOf = (p: number, few: boolean): number[] =>
  [0.09, 0.16, 0.25, 0.35, 0.46].map((k) =>
    Math.max(
      few ? 1.6 : 0.35,
      Math.min(k * p, [2.2, 4, 6.4, 9.2, 12.5][Math.round(k * 10 - 1 > 3 ? 4 : k < 0.12 ? 0 : k < 0.2 ? 1 : k < 0.3 ? 2 : k < 0.4 ? 3 : 4)]!),
    ),
  );
function pxOf(s: Scene, g: Graph, box: { l: number; r: number; t: number; h: number }): Px {
  const l = layOf(g),
    [x0, x1] = l.ends.x,
    [y0, y1] = l.ends.y,
    w = box.r - box.l;
  let W = w,
    H = box.h;
  if (place(g)) {
    const k = Math.min(w / (x1 - x0), box.h / (y1 - y0));
    W = k * (x1 - x0);
    H = k * (y1 - y0);
  }
  const L = box.l,
    t = box.t,
    b = t + H,
    r = L + W,
    x = scale(x0, x1, L, r, l.log.x),
    y = set(g, "down", false) ? scale(y0, y1, t, b, l.log.y) : scale(y0, y1, b, t, l.log.y);
  const gap = (S: readonly number[], q: Scale): number => {
    const d = S.slice(1)
      .map((v, i) => Math.abs(q(v) - q(S[i]!)))
      .sort((a, c) => a - c);
    return d.length ? Math.min(d[0]! * 1.7, d[d.length >> 1]!) : 40;
  };
  return { x, y, l: L, t, r, b, pitch: l.grid ? Math.min(gap(l.X, x), gap(l.Y, y)) : Math.sqrt((W * H) / Math.max(1, l.on.length)) * 0.8 };
}
/** The line with its corners rounded: it goes through the middle of each step and bends towards the crossing, so it says no more than the crossings do. */
function PATH(p: Px, c: Chain): string {
  const q = c.pts.map(([a, b]) => [p.x(a), p.y(b)] as const),
    mid = (a: readonly [number, number], b: readonly [number, number]) => `${r1((a[0] + b[0]) / 2)} ${r1((a[1] + b[1]) / 2)}`,
    at = (a: readonly [number, number]) => `${r1(a[0])} ${r1(a[1])}`;
  if (q.length < 3) return q.map((a, i) => `${i ? "L" : "M"}${at(a)}`).join("");
  if (c.closed) return `M${mid(q.at(-1)!, q[0]!)}${q.map((a, i) => `Q${at(a)} ${mid(a, q[(i + 1) % q.length]!)}`).join("")}Z`;
  return `M${at(q[0]!)}L${mid(q[0]!, q[1]!)}${q
    .slice(1, -1)
    .map((a, i) => `Q${at(a)} ${mid(a, q[i + 2]!)}`)
    .join("")}L${at(q.at(-1)!)}`;
}
/** The dots by their sizes, the light ones first. */
function paint(s: Scene, g: Graph, p: Px, bold = 1): void {
  const l = layOf(g),
    v = g.val("v"),
    X = g.val("x"),
    Y = g.val("y"),
    cuts = cutsOf(g),
    hot = hotOf(g),
    R = sizesOf(p.pitch, l.on.length < 900 && !s.tall),
    put = (on: boolean) => {
      for (let k = 0; k < STEPS; k++) {
        const q = l.on.filter((i) => hot.has(i) === on && classOf(cuts, v[i]!) === k);
        s.marks(
          on ? "finding" : "marks",
          on ? "strong" : "soft",
          q.map((i): [number, number] => [p.x(X[i]!), p.y(Y[i]!)]),
          Math.min(p.pitch * 0.49, R[sizeAt(g, k)]! * bold),
        );
      }
    };
  put(false);
  put(true);
}
/** One arrow for each reading, its middle on the place, as long as it is fast. */
function pointed(s: Scene, g: Graph, p: Px): void {
  const l = layOf(g),
    v = g.val("v"),
    X = g.val("x"),
    Y = g.val("y"),
    u = g.val("u"),
    w = g.val("w"),
    mix = mixed(g),
    gx = mix ? (p.r - p.l) / (l.ends.x[1] - l.ends.x[0]) : 1,
    gy = mix ? (p.b - p.t) / (l.ends.y[1] - l.ends.y[0]) : 1,
    go = (i: number) => (mix ? Math.sqrt(Math.hypot((u[i] ?? 0) * gx, (w[i] ?? 0) * gy)) : v[i]!),
    top = Math.max(...l.on.map(go), 1e-12),
    hot = hotOf(g),
    full = Math.min(p.pitch * 0.98, 46),
    flip = set(g, "down", false) ? 1 : -1,
    d = { strong: "", soft: "" };
  for (const i of l.on) {
    const len = (full * go(i)) / top,
      a = Math.atan2(flip * (w[i] ?? 0) * gy, (u[i] ?? 0) * gx),
      cx = p.x(X[i]!),
      cy = p.y(Y[i]!),
      c = Math.cos(a),
      q = Math.sin(a),
      x1 = cx + (c * len) / 2,
      y1 = cy + (q * len) / 2,
      h = Math.max(2, Math.min(6, len * 0.32)),
      wing = (t: number) => `${r1(x1 - h * Math.cos(a + t))} ${r1(y1 - h * Math.sin(a + t))}`;
    d[hot.has(i) ? "strong" : "soft"] +=
      len < 1.6
        ? `M${r1(cx)} ${r1(cy)}h.6`
        : `M${r1(cx - (c * len) / 2)} ${r1(cy - (q * len) / 2)}L${r1(x1)} ${r1(y1)}M${wing(0.5)}L${r1(x1)} ${r1(y1)}L${wing(-0.5)}`;
  }
  for (const k of ["soft", "strong"] as const) if (d[k]) s.line(k === "soft" ? "marks" : "finding", d[k], `gx-run gx-s-${k}`);
}
const rounded = (q: readonly (readonly [number, number])[]): string =>
  `M${r1(q[0]![0])} ${r1(q[0]![1])}${q
    .slice(1, -1)
    .map((a, i) => `Q${r1(a[0])} ${r1(a[1])} ${r1((a[0] + q[i + 2]![0]) / 2)} ${r1((a[1] + q[i + 2]![1]) / 2)}`)
    .join("")}L${r1(q.at(-1)![0])} ${r1(q.at(-1)![1])}`;
/** One way the arrows lead, followed a short step at a time from an open dot: each step goes the way the four arrows round it point, and stops where there are none. */
function pathOf(g: Graph): [number, number][] {
  const had = WAYS.get(g);
  if (had) return had;
  const l = layOf(g),
    nx = l.X.length,
    ny = l.Y.length,
    u = g.val("u"),
    w = g.val("w"),
    x = g.val("x"),
    y = g.val("y"),
    at = new Map(l.on.map((i) => [`${l.X.indexOf(x[i]!)}|${l.Y.indexOf(y[i]!)}`, i]));
  let best: [number, number][] = [],
    most = 0;
  if (nx > 4 && ny > 4 && l.on.length > nx * ny * 0.8) {
    const cell = (L: number[], q: number) => {
        let k = 0;
        while (k < L.length - 2 && q > L[k + 1]!) k++;
        return k;
      },
      W = l.X.at(-1)! - l.X[0]!,
      H = l.Y.at(-1)! - l.Y[0]!,
      flow = (a: number, b: number): [number, number] | null => {
        if (a < l.X[0]! || a > l.X.at(-1)! || b < l.Y[0]! || b > l.Y.at(-1)!) return null;
        const i = cell(l.X, a),
          j = cell(l.Y, b),
          s = (a - l.X[i]!) / (l.X[i + 1]! - l.X[i]!),
          t = (b - l.Y[j]!) / (l.Y[j + 1]! - l.Y[j]!),
          c = [
            [i, j, (1 - s) * (1 - t)],
            [i + 1, j, s * (1 - t)],
            [i, j + 1, (1 - s) * t],
            [i + 1, j + 1, s * t],
          ] as const;
        let p = 0,
          q = 0;
        for (const [m, n, k] of c) {
          const r = at.get(`${m}|${n}`);
          if (r === undefined) return null;
          p += k * u[r]!;
          q += k * w[r]!;
        }
        const len = Math.hypot(p / W, q / H);
        return len > 1e-9 ? [p / len, q / len] : null;
      };
    for (const fx of [0.2, 0.35, 0.5, 0.65, 0.8])
      for (const fy of [0.2, 0.35, 0.5, 0.65, 0.8]) {
        let a = l.X[0]! + fx * W,
          b = l.Y[0]! + fy * H;
        const h = 0.012,
          pts: [number, number][] = [[a, b]],
          a0 = a,
          b0 = b;
        let went = 0;
        for (let k = 0; k < 420; k++) {
          const f1 = flow(a, b);
          if (!f1) break;
          const f2 = flow(a + (f1[0] * h) / 2, b + (f1[1] * h) / 2);
          if (!f2) break;
          a += f2[0] * h;
          b += f2[1] * h;
          went += h;
          pts.push([a, b]);
          if (went > 0.3 && Math.hypot((a - a0) / W, (b - b0) / H) < h * 1.6) break;
        }
        // The longest way round that covers new ground: a path that spins on one spot is no picture of the whole.
        const seen = new Set(pts.map(([p, q]) => `${Math.floor(((p - l.X[0]!) / W) * 12)}|${Math.floor(((q - l.Y[0]!) / H) * 12)}`)).size;
        if (seen > most) {
          most = seen;
          best = pts;
        }
      }
  }
  if (most < 8) best = [];
  WAYS.set(g, best);
  return best;
}
const WAYS = new WeakMap<Graph, [number, number][]>();
function wander(s: Scene, g: Graph, p: Px): boolean {
  const q = pathOf(g);
  if (!q.length) return false;
  const at = q.map(([a, b]) => [p.x(a), p.y(b)] as const),
    few = at.filter((_, i) => i % 4 === 0 || i === at.length - 1),
    n = few.length;
  s.line("guides", rounded(few), "gx-run gx-s-ink");
  const e = few[n - 1]!,
    f = at[Math.max(0, at.length - 4)]!,
    t = Math.atan2(e[1] - f[1], e[0] - f[0]),
    wing = (d: number) => `${r1(e[0] - 8 * Math.cos(t + d))} ${r1(e[1] - 8 * Math.sin(t + d))}`;
  s.line("guides", `M${wing(0.5)}L${r1(e[0])} ${r1(e[1])}L${wing(-0.5)}`, "gx-run gx-s-ink");
  s.ring("finding", at[0]![0], at[0]![1], 4.5);
  return true;
}
/** The room's own edges, with the side that has a name drawn as a wall with glass in it: two lines close together. */
function walls(s: Scene, g: Graph, p: Px): void {
  s.line("ground", `M${r1(p.l)} ${r1(p.t)}H${r1(p.r)}V${r1(p.b)}H${r1(p.l)}Z`, "gx-axis");
  const f = from(g, "y");
  if (!place(g) || !f) return;
  const y = set(g, "down", false) ? p.t : p.b,
    out = set(g, "down", false) ? -1 : 1;
  s.line("ground", `M${r1(p.l)} ${r1(y)}H${r1(p.r)}`, "gx-run gx-s-ink");
  if (/window|glass|glaz/i.test(f)) s.line("ground", `M${r1(p.l)} ${r1(y + 4 * out)}H${r1(p.r)}`, "gx-axis");
}
function axisTicks(g: Graph, e: End, px: number, up = false): Tick[] {
  const l = layOf(g),
    k = kind(g, e),
    L = e === "x" ? l.X : l.Y,
    [a, b] = l.ends[e],
    u = g.col(e)?.unit;
  if (k === "month" || k === "letter" || set<string[]>(g, `${e}Names`, []).length || l.log[e] || wells(g) || (L.length <= (up ? 7 : 6) && l.grid)) {
    const T = L.map((v) => ({ v, text: k === "n" ? number(v, least(v)) : stepSaid(g, e, v) }));
    if (k === "n" && u && T.length) T.at(-1)!.text = say(L.at(-1)!, least(L.at(-1)!), u);
    return T;
  }
  if (k === "date") return dateTicks(a, b, px > 420 ? 7 : 4, b - a > 700 ? "year" : b - a > 75 ? "month" : "day");
  if (k === "clock") {
    const s = [30, 60, 120, 180, 240, 360].find((q) => (b - a) / q <= (px > 420 ? 9 : 5)) ?? 360,
      out: Tick[] = [];
    for (let v = Math.ceil(a / s) * s; v <= b; v += s) out.push({ v, text: clock(v) });
    return out;
  }
  let n = up ? Math.max(2, Math.min(6, Math.round(px / 46))) : px > 420 ? 7 : 5,
    T: Tick[] = [];
  for (let k = 0; k < 4 && T.length < 2; k++, n += 2) T = ticks(a, b, n).filter((t) => t.v >= a - 1e-9 && t.v <= b + 1e-9);
  const last = T.length - 1;
  return T.map((t, i) => ({
    v: t.v,
    text:
      u && (i === (up && !set(g, "down", false) ? last : last) || /^[%\u00b0]/.test(u))
        ? say(Number(t.text.replace(/,/g, "").replace("\u2212", "-")), (t.text.split(".")[1] ?? "").length, u)
        : t.text,
  }));
}
/** The words that stand beside the picture: what share is on each side of the line, the level the title names, or the best of it. */
type Say = { y: number; lines: Line[]; main: boolean; lead?: number };
const MARKED = /^(?:max|min)(?::[xy])?$/;
/** The rows a number of the title's stands for, a level or one reading, with a few words on what it is. */
function saidOf(g: Graph, key: string, p: Px, big: (t: string, main: boolean) => Line): Say | null {
  const v = g.val("v"),
    l = layOf(g),
    T = limit(g) === null ? "" : edgeSaid(g),
    [kind1, e, at] = key.split(":") as [string, string?, string?],
    f = facts(g).find((q) => q.key === key),
    Y = (y: number) => p.y(y);
  if (!f) return null;
  const level = (words: string): Say => ({
    y: Y(f.value),
    lead: Y(f.value),
    main: true,
    lines: [big(say(f.value, f.dp, f.unit), true), { text: words }],
  });
  if (MARKED.test(key)) {
    const k = l.on.reduce((a, i) => ((kind1 === "min" ? v[i]! < v[a]! : v[i]! > v[a]!) ? i : a)),
      y = Y(g.val("y")[k]!);
    return { y, lead: y, main: true, lines: [big(shown(g, v[k]!), true), { text: spot(g, k) }] };
  }
  if (kind1 === "cross" && e === "y") return level(`average ${crossOf(g)?.falls ? "under" : "reaches"} ${T}`);
  if (kind1 === "none") return level("none reach it from here");
  if (kind1 === "all") return level("all reach it up to here");
  if (kind1 === "clear" || kind1 === "safe") return level(sidesOf(g)?.low ? `none under ${T} past here` : "all reach it past here");
  if (kind1 === "reach" || kind1 === "edge") return level(`the ${/depth/i.test(nameOf(g, "y")) ? "deepest" : "furthest"} at ${T}`);
  if (kind1 === "start") return level(`the first ${T}`);
  if (["mean", "max", "min"].includes(kind1) && e && at !== undefined) {
    const where = atSaid(g, e as End, Number(at)),
      y = e === "y" ? Y(Number(at)) : p.t;
    return {
      y,
      ...(e === "y" ? { lead: y } : {}),
      main: true,
      // The lowest of the readings that far along is not the lowest of all.
      lines: [
        big(shown(g, f.value), true),
        {
          text:
            kind1 === "mean"
              ? `average, ${where}`
              : `${kind1 === "max" ? "the highest" : "the lowest"} ${/^(?:at|on|in)\b/.test(where) ? where : `at ${where}`}`,
        },
      ],
    };
  }
  if (kind1 === "at") {
    const y = Y(Number(at));
    return { y, lead: y, main: true, lines: [big(shown(g, f.value), true), { text: f.says.replace(what(g), "").trim() }] };
  }
  if (kind1 === "mean" || kind1 === "band")
    return {
      y: kind1 === "band" && set<number[]>(g, "band", [0])[0] ? p.b : p.t,
      main: true,
      lines: [big(shown(g, f.value), true), { text: kind1 === "band" ? `average, ${set(g, "bandSaid", "")}` : "average of all" }],
    };
  return null;
}
function sayings(s: Scene, g: Graph, p: Px): Say[] {
  const huge = s.phone ? 21 : 25,
    out: Say[] = [],
    S = sidesOf(g),
    c = crossOf(g),
    key = mainKey(g),
    Y = g.val("y"),
    mid = (q: number[]) => q.reduce((a, i) => a + p.y(Y[i]!), 0) / Math.max(1, q.length),
    big = (t: string, main: boolean): Line => ({ text: t, size: main ? huge : s.tag + 1, weight: main ? "f" : "b" });
  if (mixed(g)) return [];
  const own = key ? saidOf(g, key, p, big) : null;
  if (own && !/^n?(?:over|under)$/.test(key!)) out.push(own);
  if (arrows(g)) {
    const k = peakOf(g);
    return out.length || k === null
      ? out
      : [
          {
            y: p.y(Y[k]!),
            main: true,
            lead: p.y(Y[k]!),
            lines: [
              big(shown(g, g.val("v")[k]!), true),
              { text: DOWN.test(titleOf(g)) && !UP.test(titleOf(g)) ? "the slowest" : "the fastest", tone: "muted" },
            ],
          },
        ];
  }
  if (S) {
    const pct = (q: number[]) => (S.n >= 10 ? `${number((100 * q.length) / S.n, 0)}%` : `${q.length} of ${S.n}`),
      none = !out.length,
      less = none && (key === "under" || key === "nunder" || (!/^n?over$/.test(key ?? "") && S.low)),
      T = edgeSaid(g),
      part = (rows: number[], dot: "strong" | "soft", words: string, first: boolean): Say => ({
        y: mid(rows),
        main: none && first,
        lines: [big(pct(rows), none && first), { text: `${first && !g.brief ? `of ${WHERE(g)}, ` : ""}${words}`, dot }],
      });
    const over = part(S.over, S.low ? "soft" : "strong", `${T} or more`, !less),
      below = part(S.under, S.low ? "strong" : "soft", `under ${T}`, less);
    const both = [
      ...(S.over.length && !(g.brief && !none && S.low) ? [over] : []),
      ...(S.under.length && !(g.brief && !none && !S.low) ? [below] : []),
    ]; // Side by side in the picture, the one the title is about is said first.
    if (both.length > 1 && Math.abs(over.y - below.y) < 70) {
      const m = both.find((q) => q.main) ?? over,
        o = both.find((q) => q !== m)!;
      o.y = m.y + 71;
    }
    out.push(...both);
    if (c && c.e === "y" && !g.brief && none) {
      const q = saidOf(g, "cross:y", p, big);
      if (q) out.push({ ...q, main: false, lines: [big(q.lines[0]!.text, false), ...q.lines.slice(1)] });
    }
  } else if (!out.length) {
    const k = peakOf(g);
    if (k !== null) out.push({ y: p.y(Y[k]!), lead: p.y(Y[k]!), main: true, lines: [big(shown(g, g.val("v")[k]!), true), { text: spot(g, k) }] });
  }
  return out;
}
const ringed = (g: Graph): number | null => {
  const key = mainKey(g);
  return mixed(g) || arrows(g) || (limit(g) !== null && !(key && MARKED.test(key)))
    ? null
    : key && !MARKED.test(key)
      ? null
      : key
        ? layOf(g).on.reduce((a, i) => ((key.startsWith("min") ? g.val("v")[i]! < g.val("v")[a]! : g.val("v")[i]! > g.val("v")[a]!) ? i : a))
        : peakOf(g);
};
/** Whether each reading can be printed under its own dot: a few dozen, with room. */
const printed = (s: Scene, g: Graph, p: Px): boolean => {
  const l = layOf(g);
  if (!s.words || !l.grid || l.on.length > 64 || arrows(g)) return false;
  const z = s.tag - 1,
    w = Math.max(...l.on.map((i) => s.m(number(g.val("v")[i]!, dpOf(g)), z, "r"))),
    dx = Math.min(...steps(l.X).map((_, i) => Math.abs(p.x(l.X[i + 1]!) - p.x(l.X[i]!)))),
    dy = Math.min(...steps(l.Y).map((_, i) => Math.abs(p.y(l.Y[i + 1]!) - p.y(l.Y[i]!))));
  return dx > w + 8 && dy >= 39;
};
function draw(s: Scene, g: Graph): void {
  const l = layOf(g),
    z = tickSize(s),
    T = s.tag;
  if (!l.on.length) {
    s.h = 60;
    s.write("ground", [{ text: "No readings", tone: "muted" }], 0, 20);
    return;
  }
  const wallOf = place(g) ? from(g, "y") : "",
    yName = wallOf ? "" : nameOf(g, "y"),
    xName = from(g, "x") ? `From the ${from(g, "x")}` : nameOf(g, "x"),
    wall = wallOf ? cap(wallOf) : "",
    glass = /window|glass|glaz/i.test(wall) ? 4 : 0,
    down = set(g, "down", false),
    L = limit(g),
    C = lineOf(g),
    lineName = L === null ? "" : s.phone ? edgeSaid(g) : `${edgeSaid(g)} line`;
  // Where the line leaves the picture on the right is where its name goes; or over the top, or in the key.
  const ends = C.filter((c) => !c.closed && c.pts.length > 3).flatMap((c) => [c.pts[0]!, c.pts.at(-1)!]),
    [xLo, xHi] = l.ends.x,
    [yLo, yHi] = l.ends.y,
    near = (a: number, b: number, w: number) => Math.abs(a - b) < w * 1e-6,
    right = ends.filter((q) => near(q[0], xHi, xHi - xLo)),
    over = right.length || (wall && down) ? [] : ends.filter((q) => near(q[1], down ? yLo : yHi, yHi - yLo)),
    tab = right.length ? s.m(lineName, T, "b") + 12 : 6;
  const probe = axisTicks(g, "y", 300, true),
    left = leftRoom(s, probe) + 2,
    stack = s.w < 600,
    side = stack ? 0 : 158,
    first = sayings(s, g, { x: scale(0, 1, 0, 1), y: scale(0, 1, 0, 1), l: 0, t: 0, r: 0, b: 0, pitch: 1 }),
    space = s.w - EDGE;
  // A phone has the words over the picture, two abreast, and the one the title is about before the rest.
  let top = 4;
  if (stack && first.length) {
    let y = 0;
    const list = [...first].sort((a, b) => Number(b.main) - Number(a.main)),
      single = list.length !== 2 && list[0]!.main ? [list.shift()!] : [],
      block = (q: Say, x: number, w: number): number =>
        s.write(
          "finding",
          q.lines.flatMap((n) => fold(s, n, w)),
          x,
          y,
          "start",
        ).h,
      wide = (q: Say) => Math.max(...q.lines.map((n) => s.m(n.text, n.size ?? s.tag, n.weight ?? "r") + (n.dot ? 20 : 2)));
    for (const q of single) y += block(q, 0, space) + 8;
    if (list.length) {
      const w0 = Math.min(wide(list[0]!), space * (list.length > 1 ? 0.56 : 1)),
        h = block(list[0]!, 0, w0),
        h1 = list[1] ? block(list[1], w0 + 20, space - w0 - 20) : 0;
      y += Math.max(h, h1) + 8;
    }
    top = y + 8;
  }
  const nameTop = top;
  if (yName) top += z * LEAD + 10;
  if (wall && down) top += T * LEAD + 5 + 1.5 * glass;
  if (over.length) top += yName ? 4 : T * LEAD + 6;
  if (!yName && !wall && !over.length) top += 6;
  const W = space - left - side - (stack ? tab : tab - 6),
    ratio = (yHi - yLo) / (xHi - xLo),
    rows = l.Y.length,
    cols = l.X.length,
    tall = place(g)
      ? Math.min(s.phone ? 460 : 520, W * ratio)
      : l.grid
        ? Math.max(s.phone ? 200 : 230, Math.min(s.phone ? 330 : 420, rows * Math.min(46, W / Math.max(1, cols))))
        : W * 0.7,
    p = pxOf(s, g, { l: left, r: left + W, t: top, h: tall }),
    told = printed(s, g, p);
  if (wall) s.write("ground", [{ text: wall }], (p.l + p.r) / 2, down ? p.t - T * LEAD - 4 - glass : p.b + 4, "middle");
  walls(s, g, p);
  leftAxis(s, p.y, axisTicks(g, "y", p.b - p.t, true), p.l - 1, p.r, yName, nameTop);
  s.room.hold({ x: p.l, y: p.t, w: p.r - p.l, h: p.b - p.t }, "mark");
  const X = g.val("x"),
    Y = g.val("y"),
    V = g.val("v"),
    hot = hotOf(g);
  const led = arrows(g) && (pointed(s, g, p), wander(s, g, p));
  if (!arrows(g)) paint(s, g, told ? { ...p, y: up(p.y, 8), pitch: Math.min(p.pitch, 44) } : p);
  if (told)
    for (const i of l.on)
      s.write(
        hot.has(i) ? "finding" : "marks",
        [{ text: number(V[i]!, dpOf(g)), size: T - 1, tick: true, ...(hot.has(i) ? { weight: "b" } : { tone: "muted" }) }],
        p.x(X[i]!),
        p.y(Y[i]!) + 7,
        "middle",
      );
  if (l.gaps.length && l.grid && !told) {
    const a = Math.min(3.5, p.pitch * 0.16);
    s.line(
      "marks",
      l.gaps
        .map((i) => {
          const x = p.x(X[i]!),
            y = p.y(Y[i]!);
          return `M${r1(x - a)} ${r1(y - a)}l${r1(2 * a)} ${r1(2 * a)}M${r1(x + a)} ${r1(y - a)}l${r1(-2 * a)} ${r1(2 * a)}`;
        })
        .join(""),
      "gx-axis",
    );
  }
  let tabY: number | null = null,
    inKey = false;
  if (C.length && !told) {
    s.line("guides", C.map((c) => PATH(p, c)).join(""), "gx-run gx-s-ink");
    if (right.length) {
      tabY = Math.max(...right.map((q) => p.y(q[1])));
      s.line("guides", `M${r1(p.r)} ${r1(tabY)}H${r1(p.r + 5)}`, "gx-run gx-s-ink");
      s.write("guides", [{ text: lineName, weight: "b" }], p.r + 9, tabY - T * 0.62);
    } else if (over.length) {
      const x = Math.max(...over.map((q) => p.x(q[0]))),
        w = s.m(lineName, T, "b");
      s.line("guides", `M${r1(x)} ${r1(p.t)}V${r1(p.t - 5)}`, "gx-run gx-s-ink");
      s.write("guides", [{ text: lineName, weight: "b" }], Math.min(p.r - w / 2, x), p.t - 7 - T * LEAD, "middle");
    } else inKey = true;
  }
  const k = ringed(g),
    odd = set(g, "odd", -1),
    noted = odd >= 0 && V[odd] !== null && X[odd] !== undefined && !C.some((c) => c.closed && c.pts.length < 9) ? odd : null,
    ring = (i: number) =>
      s.ring(
        "finding",
        p.x(X[i]!),
        told ? up(p.y, 8)(Y[i]!) : p.y(Y[i]!),
        told ? Math.min(p.pitch * 0.32, 14) : Math.max(5, Math.min(p.pitch * 0.62, 17)),
      );
  if (k !== null) ring(k);
  if (noted !== null && noted !== k) ring(noted);
  // Laptop: the words stand at the right, each as near its own part of the picture as the others let it.
  if (!stack) {
    const x = p.r + tab + 10,
      room = space - x - 2,
      fit = (n: Line): Line => {
        const w = s.m(n.text, n.size ?? T, n.weight ?? "r");
        return n.weight === "f" && w > room - 8 ? { ...n, size: Math.floor(((n.size ?? T) * (room - 8)) / w) } : n;
      },
      gap = 14,
      sized = sayings(s, g, p)
        .map((q) => ({ ...q, lines: q.lines.flatMap((n) => fold(s, fit(n), room)) }))
        .map((q) => ({ ...q, h: s.size(q.lines).h })); // A flat picture has room for fewer: the one the title is about stays longest.
    while (sized.length > 1 && sized.reduce((a, q) => a + q.h + gap, -gap) > Math.max(p.b - p.t + 24, 60))
      sized.splice(
        sized.findLastIndex((q) => !q.main),
        1,
      );
    const list = sized.sort((a, b) => a.y - b.y);
    let y = p.t - 2;
    const at = list.map((q) => {
      const t = Math.max(y, q.y - (q.lead ? (q.lines[0]!.size ?? T) * 0.62 : q.h / 2));
      y = t + q.h + gap;
      return t;
    });
    let max = Math.max(p.b + 22, p.t + 40);
    for (let i = list.length - 1; i >= 0; i--) {
      at[i] = Math.min(at[i]!, Math.max(max - list[i]!.h, p.t - 2));
      max = at[i]! - gap;
    }
    list.forEach((q, i) => {
      s.write("finding", q.lines, x, at[i]!, "start");
      if (q.lead && !(tabY !== null && Math.abs(tabY - q.lead) < T * 1.3))
        s.line(
          "guides>finding",
          `M${r1(p.r + 3)} ${r1(q.lead)}H${r1(p.r + tab)}L${r1(x - 4)} ${r1(at[i]! + (q.lines[0]!.size ?? T) * 0.62)}`,
          "gx-lead",
        );
    });
  }
  let y = footAxis(s, p.x, axisTicks(g, "x", p.r - p.l), p.b, p.l, p.r, xName);
  if (!arrows(g)) y = key(s, g, p, y + 14, inKey ? `${edgeSaid(g)} line` : "");
  s.h = y + 2;
  const marks: Mark[] = l.on.map((i) => ({ x: p.x(X[i]!), y: told ? up(p.y, 8)(Y[i]!) : p.y(Y[i]!), k: i, shade: hot.has(i) ? "strong" : "soft" })),
    start = k !== null ? [k] : l.on.filter((i) => hot.has(i)).slice(0, 1);
  answers(s, field, g, marks, start);
  if (led) under(s, "The bold line is one path, followed from the open ring a short step at a time the way the arrows round it point.", true);
  if (C.length && !told) under(s, `The line runs between ${ones(g)} on either side of ${edgeSaid(g)}, nearer the one that is closer to it.`, true);
  if (l.grid && place(g) && !wells(g)) under(s, "The picture is to scale.", true);
}
const up = (y: Scale, by: number): Scale => ((v: number) => y(v) - by) as Scale;
/** One line of words in as many as it takes. */
const fold = (s: Scene, n: Line, max: number): Line[] => {
  const z = n.size ?? s.tag,
    w = n.weight ?? "r",
    room = max - (n.dot ? 16 : 0),
    out: string[] = [];
  let at = "";
  for (const q of n.text
    .replace(/(\d) (?=(?:\u00b0?[A-Za-z\u00b5]{1,4}(?:\/\w+)?|%)(?: |,|$))/g, "$1\u00a0")
    .replace(/\u00a0(or|and|to|in|at|the|of)\b/g, " $1")
    .split(" ")) {
    const next = at ? `${at} ${q}` : q;
    if (at && s.m(next, z, w) > room) {
      out.push(at);
      at = q;
    } else at = next;
  }
  out.push(at);
  return out.map((text, i) => ({ ...n, text, ...(i ? { dot: undefined } : {}) }));
};
/** What each size means: the dots with the numbers that part them, after the name of what was read. Where the line has no end to be named at, it is named here. */
function key(s: Scene, g: Graph, p: Px, y: number, line: string): number {
  if (!s.words) return y;
  const c = cutsOf(g);
  if (!c.length) return y;
  const z = tickSize(s),
    l = layOf(g),
    R = sizesOf(p.pitch, l.on.length < 900),
    v = g.val("v"),
    S = sidesOf(g),
    hot = hotOf(g),
    k0 = classOf(
      c,
      l.on.reduce((a, i) => Math.min(a, v[i]!), Infinity),
    ),
    ks = [k0, ...c.map((x) => classOf(c, x))],
    pop = Math.max(0, 4 - R[4]!),
    rad = (k: number) => R[sizeAt(g, k)]! + pop * 0.6,
    u = unitOf(g),
    sign = !!u && /^[%\u00b0]/.test(u) && !s.phone;
  const cut = c.map((x, i) => (i === c.length - 1 || sign ? say(x, least(x), u) : number(x, least(x)))),
    w = (t: string) => s.m(t, z, "r"),
    wide = ks.reduce((a, k) => a + 2 * rad(k), 0) + cut.reduce((a, t) => a + w(t) + 13, 0),
    name = cap(what(g)),
    H = Math.max(z, 2 * R[4]! + 2),
    space = s.w - EDGE;
  let x = p.l;
  const put = (t: string, cy: number, tick = false) => {
    s.write("ground", [{ text: t, size: z, tone: "muted", ...(tick ? { tick: true } : {}) }], x, cy - z * 0.62);
    x += w(t);
  };
  if (name) {
    const one = w(name) + 14 + wide;
    if (p.l + one <= space) {
      put(name, y + H / 2);
      x += 14;
    } else if (one <= space) {
      x = 0;
      put(name, y + H / 2);
      x += 14;
    } else {
      x = p.l + wide <= space ? p.l : 0;
      const at = x;
      put(name, y + z * 0.6);
      x = at;
      y += z * LEAD + 5;
    }
  } else if (p.l + wide > space) x = 0;
  const cy = y + H / 2;
  ks.forEach((k, i) => {
    const r = rad(k),
      on = S ? (S.low ? i === 0 || c[i - 1]! < S.L : i > 0 && c[i - 1]! >= S.L) : l.on.some((q) => hot.has(q) && classOf(c, v[q]!) === k);
    s.marks("ground", on ? "strong" : "soft", [[x + r, cy]], r, { sole: true });
    x += 2 * r + 6.5;
    if (i < c.length) {
      put(cut[i]!, cy, true);
      x += 6.5;
    }
  });
  let end = cy + H / 2;
  if (line) {
    const lw = s.m(line, s.tag, "b") + 28;
    let ly = cy;
    x += 12;
    if (x + lw > space) {
      x = p.l;
      ly = end + 8 + s.tag * 0.62;
      end = ly + s.tag * 0.7;
    }
    s.line("ground", `M${r1(x)} ${r1(ly)}h20`, "gx-run gx-s-ink");
    s.write("ground", [{ text: line, weight: "b" }], x + 26, ly - s.tag * 0.62);
  }
  return end;
}
/** What a tile shows of a field with too many readings to tell apart: the part round the peak or the marked spot, as many each way as stand five to the inch. */
function close(s: Scene, g: Graph): Graph {
  const l = layOf(g),
    H = s.tall ?? s.w * 0.75,
    least = 5.5;
  if (!l.grid || arrows(g) || l.on.length < 900) return g;
  const nx = Math.floor((s.w - 12) / least),
    ny = Math.floor((H - 12) / least);
  if (l.X.length <= nx * 1.25 && l.Y.length <= ny * 1.25) return g;
  const hot = hotOf(g),
    k = ringed(g) ?? peakOf(g),
    X = g.val("x"),
    Y = g.val("y"),
    at = (L: number[], v: number) => L.indexOf(v),
    is = k !== null ? [k] : [...hot],
    [a, n] = around(
      l.X.length,
      is.map((i) => at(l.X, X[i]!)),
      nx,
    ),
    [b, m] = around(
      l.Y.length,
      is.map((i) => at(l.Y, Y[i]!)),
      ny,
    ),
    keep = l.on.filter((i) => {
      const p = at(l.X, X[i]!),
        q = at(l.Y, Y[i]!);
      return p >= a && p < a + n && q >= b && q < b + m;
    });
  const cut = <T,>(L: T[][]): T[][] => L.slice(b, b + m).map((r) => r.slice(a, a + n)),
    side = (L: number[], from: number, many: number, e: End): [number, number] => {
      const P = L.slice(from, from + many),
        h = l.mid[e] / 2;
      return l.log[e] ? [P[0]!, P.at(-1)!] : [P[0]! - h, P.at(-1)! + h];
    };
  const part: Graph = Object.create(g);
  LAID.set(part, {
    ...l,
    X: l.X.slice(a, a + n),
    Y: l.Y.slice(b, b + m),
    id: cut(l.id),
    V: cut(l.V),
    on: keep,
    ends: { x: side(l.X, a, n, "x"), y: side(l.Y, b, m, "y") },
  });
  return part;
}
function tile(s: Scene, all: Graph): void {
  const g = close(s, all),
    l = layOf(g),
    H = s.tall ?? s.w * 0.75;
  s.h = H;
  if (!l.on.length) return;
  const [x0, x1] = l.ends.x,
    [y0, y1] = l.ends.y,
    pad = 6;
  let p = pxOf(s, g, { l: pad, r: s.w - pad, t: pad, h: H - 2 * pad });
  if (place(g)) {
    const k = Math.min((s.w - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0)),
      W = k * (x1 - x0),
      h = k * (y1 - y0);
    p = pxOf(s, g, { l: (s.w - W) / 2, r: (s.w + W) / 2, t: (H - h) / 2, h });
  }
  if (place(g)) s.line("ground", `M${r1(p.l)} ${r1(p.t)}H${r1(p.r)}V${r1(p.b)}H${r1(p.l)}Z`, "gx-axis");
  if (arrows(g)) {
    pointed(s, g, p);
    wander(s, g, p);
  } else paint(s, g, p, 1.06);
  const C = lineOf(g).filter((c) => c.pts.length > 5);
  if (C.length) {
    const d = C.map((c) => PATH(p, c)).join("");
    s.line("guides", d, "gx-run gx-s-ink");
  }
  const k = ringed(g);
  if (k !== null) s.ring("finding", p.x(g.val("x")[k]!), p.y(g.val("y")[k]!), Math.max(5, Math.min(p.pitch * 0.62, 14)));
  const hot = hotOf(g);
  answers(
    s,
    field,
    g,
    l.on.map((i) => ({ x: p.x(g.val("x")[i]!), y: p.y(g.val("y")[i]!), k: i, shade: hot.has(i) ? "strong" : ("soft" as Shade) })),
    [],
  );
}

/** A spot on the picture in the words of the readings: the nearest place that was read. */
const nearBy = (g: Graph, q: [number, number]): string => {
  const l = layOf(g),
    to = (L: number[], v: number) => L.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  return `${atSaid(g, "x", to(l.X, q[0]))}, ${atSaid(g, "y", to(l.Y, q[1]))}`;
};
/** How far an arrow goes one way: "+3.2 cm/s". */
const push = (g: Graph, e: "u" | "w", i: number): string => {
    const v = g.val(e)[i] ?? 0,
      c = g.col(e);
    return `${v > 0 ? "+" : ""}${say(v, Math.min(c?.dp ?? 2, 3), c?.unit)}`;
  },
  pushName = (g: Graph, e: "u" | "w"): string =>
    mixed(g) ? `Change in ${low(nameOf(g, e === "u" ? "x" : "y"))}` : e === "u" ? "Across" : set(g, "down", false) ? "Down" : "Up";

/* ---------------- the form ---------------- */

export const field: Form = {
  id: "field",
  offers,
  fromFile,
  facts,
  draw,
  tile,
  count(g, short) {
    const l = layOf(g),
      n = number(l.on.length, 0),
      o = ones(g),
      w = what(g),
      by = set(g, "by", 0);
    if (mixed(g))
      return short
        ? `${n} places, an arrow each.`
        : `${n} places. Each arrow points the way both ${pathOf(g).length ? "move from there, and the line follows them" : "move from there"}.`;
    if (arrows(g))
      return short ? `${n} arrows. Longer ones are faster.` : `${n} ${o}, an arrow each. It points the way things move, and longer is faster.`;
    if (by) return short ? `${n} dots, larger for higher readings.` : `Each dot is the highest of ${by} readings side by side. Larger is higher.`;
    const way = flipped(g) ? "lower" : "higher";
    return short
      ? `${n} ${o}, a dot each. Larger is ${way}.`
      : `${n} ${o}, one dot each. The larger the dot, the ${way} the ${w && w.split(" ").length < 4 ? w : "reading"}.`;
  },
  speak(g) {
    const S = sidesOf(g),
      c = crossOf(g),
      l = layOf(g),
      v = g.val("v");
    if (!l.on.length) return "No readings.";
    if (mixed(g))
      return `${number(l.on.length, 0)} places, with an arrow at each for the way ${low(nameOf(g, "x"))} and ${low(nameOf(g, "y"))} move from there.${pathOf(g).length ? ` One path is drawn: it starts at ${nearBy(g, pathOf(g)[0]!)} and ends near ${nearBy(g, pathOf(g).at(-1)!)}.` : ""}`;
    const top = l.on.reduce((a, i) => (v[i]! > v[a]! ? i : a)),
      foot = l.on.reduce((a, i) => (v[i]! < v[a]! ? i : a)),
      pct = (q: number[]) => (S!.n >= 10 ? `${number((100 * q.length) / S!.n, 0)}%` : `${q.length} of ${S!.n}`);
    return `${number(l.on.length, 0)} ${ones(g)}.${S ? ` ${pct(S.over)} of ${WHERE(g)} ${thing(g) && !wells(g) ? "is" : "are"} at ${edgeSaid(g)} or more and ${pct(S.under)} under it.` : ""}${c ? ` ${cap(atSaid(g, c.e, c.at))}, the average ${c.falls ? "falls under" : "reaches"} it.` : ""} The highest is ${shown(g, v[top]!)}, ${spot(g, top)}; the lowest is ${shown(g, v[foot]!)}, ${spot(g, foot)}.`;
  },
  table(g): Sheet {
    const l = layOf(g),
      v = g.val("v"),
      S = sidesOf(g),
      N = cap(what(g)) || "Reading";
    if (arrows(g))
      return {
        heads: ["Place", ...(mixed(g) ? [] : [N]), pushName(g, "u"), pushName(g, "w")],
        rows: l.on.slice(0, 200).map((i) => [cap(spot(g, i)), ...(mixed(g) ? [] : [own(g, v[i]!)]), push(g, "u", i), push(g, "w", i)]),
        more: Math.max(0, l.on.length - 200),
      };
    if (!l.grid || l.on.length <= NAMED)
      return {
        heads: ["Place", N],
        rows: [...l.on, ...l.gaps].slice(0, 200).map((i) => [cap(spot(g, i)), v[i] === null ? "No reading" : own(g, v[i]!)]),
        more: Math.max(0, l.on.length + l.gaps.length - 200),
      };
    const a = along(g, "y"),
      pct = (n: number, of: number) => `${number((100 * n) / of, 0)}%`;
    return {
      heads: [nameOf(g, "y") || "Row", "Average", "Lowest", "Highest", ...(S ? [`At ${edgeSaid(g)} or more`] : [])],
      rows: [
        ...(S
          ? [
              [
                `All ${number(S.n, 0)} ${ones(g)}`,
                own(g, l.on.reduce((q, i) => q + v[i]!, 0) / S.n),
                own(g, Math.min(...l.on.map((i) => v[i]!))),
                own(g, Math.max(...l.on.map((i) => v[i]!))),
                pct(S.over.length, S.n),
              ],
            ]
          : []),
        ...a
          .slice(0, 60)
          .map((q) => [
            stepSaid(g, "y", q.at),
            own(g, q.mean),
            own(g, q.lo),
            own(g, q.hi),
            ...(S ? [pct(q.rows.filter((i) => v[i]! >= S.L).length, q.rows.length)] : []),
          ]),
      ],
      more: Math.max(0, a.length - 60),
    };
  },
  press(g, k) {
    const v = g.val("v")[k]!,
      x = g.val("x")[k]!,
      y = g.val("y")[k]!,
      shade: Shade = hotOf(g).has(k) ? "strong" : "soft";
    if (mixed(g))
      return {
        title: cap(spot(g, k)),
        rows: [{ shade, text: `${pushName(g, "u")} ${push(g, "u", k)}` }, { text: `${pushName(g, "w")} ${push(g, "w", k)}` }],
      };
    return {
      title: own(g, v),
      rows: wells(g)
        ? [{ shade, text: `Well ${spot(g, k)}` }]
        : [
            { shade, text: cap(atSaid(g, "x", x)) },
            { text: cap(atSaid(g, "y", y)) },
            ...(set(g, "odd", -1) === k && g.r.note ? [{ text: cap(g.words(g.r.note)) }] : []),
          ],
    };
  },
  own(g) {
    const S = sidesOf(g),
      l = layOf(g),
      v = g.val("v");
    if (!l.on.length) return "No readings to show";
    if (mixed(g)) return `Which way ${low(nameOf(g, "x"))} and ${low(nameOf(g, "y"))} move from each place`;
    if (S && S.n >= 10) return `${number((100 * S.over.length) / S.n, 0)}% of ${WHERE(g)} reached ${edgeSaid(g)} or more`;
    const k = l.on.reduce((a, i) => (v[i]! > v[a]! ? i : a)),
      n = what(g),
      at = spot(g, k),
      head = arrows(g) ? `The fastest was ${shown(g, v[k]!)}` : `The highest ${n && n.split(" ").length < 4 ? n : "reading"} was ${shown(g, v[k]!)}`;
    return `${head}, ${at}`.split(/\s+/).length <= 12 ? `${head}, ${at}` : head;
  },
  means(g, a): Fault[] {
    const l = layOf(g),
      t = a.title ?? titleOf(g),
      S = sidesOf(g);
    if (l.on.length < 9) return [{ rule: "M7", what: "fewer than nine readings", ask: "Do you have a file with the reading at each place?" }];
    const v = g.val("v");
    if (Math.max(...l.on.map((i) => v[i]!)) <= Math.min(...l.on.map((i) => v[i]!))) return [{ rule: "M7", what: "every reading is the same" }];
    const used = g.r.facts.filter((f) => f.key && g.r.title.includes(`{${f.id}}`)),
      avg = /\b(?:average|averaged|mean|averages)\b/i.test(t),
      wrong = used.find((f) => avg && /^(?:at|max|min):/.test(f.key!) && f.key!.split(":").length > 2);
    if (wrong) return [{ rule: "M4", what: `the title gives ${wrong.text} as an average and no average here is that` }];
    if (S) {
      const share = (100 * S.over.length) / S.n,
        under = UNDER.test(t),
        clear = !/\b(?:average|mean|past|beyond|from|within|at|near|by)\b/i.test(t.replace(/\bat least\b/gi, ""));
      if (clear && /\b(?:most of|mostly|the majority)\b/i.test(t) && (under ? 100 - share : share) < 50)
        return [
          {
            rule: "M11",
            what: `the title says most of it is ${under ? "under" : "over"} ${edgeSaid(g)} and ${number(under ? 100 - share : share, 0)}% is`,
          },
        ];
      if (
        clear &&
        /\b(?:all of|every|everywhere|the whole)\b/i.test(t) &&
        !/\b(?:not|almost|nearly)\b/i.test(t) &&
        (under ? S.over.length : S.under.length)
      )
        return [{ rule: "M11", what: `the title speaks of all of it and some is on the other side of ${edgeSaid(g)}` }];
    }
    return [];
  },
};
