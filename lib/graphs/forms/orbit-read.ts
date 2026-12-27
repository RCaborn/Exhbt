import { cap, has, kept, low, sayCol, squash } from "./kit";
import { plainName, yearOf } from "../num";
import { written } from "../written";
import type { Material, Table } from "./types";
import type { Col } from "../table";

/**
 * Two measures that move together, found in a table: runs that settle somewhere, a loop gone round once, a loop gone round again and again, a path through the
 * years, a track over the ground. An offer says "this works", so every kind asks for two things: an order the rows really have, and a write-up that speaks of
 * the pair together. The one exception is a loop with no clock beside it, which comes back the way it went and can be nothing else.
 */
export type Kind = "runs" | "loop" | "round" | "path" | "track";
/** One reading: which run it is of, how far along, where it stands. */
export type Pt = { x: number; y: number; t: number | null; run: string; leg: string };
/** A start with no path of its own, and how it ended. */
export type From = { x: number; y: number; to: string };
export type Found = {
  kind: Kind;
  pts: Pt[];
  x: Col;
  y: Col;
  t?: Col;
  by?: Col;
  leg?: Col;
  /** The readings are timed by the calendar, and each has its year. */ years: boolean;
  /** "x1, y1, x2, y2": the runs stand side by side. */ wide?: boolean;
  starts: From[];
  /** The file the starts came from, where that is another. */ startsIn?: string;
  /** Runs whose paths aren't drawn, only their starts. */ folded: number;
  thinned: number;
};

const STRONG =
  /\b(?:phase (?:plane|portrait|space|diagram|plot)|trajector(?:y|ies)|limit cycles?|(?:resting|fixed|stationary|equilibrium|saddle) points?|steady states?|nullclines?|attractors?|basins? of|saddle|hysteresis|hysteretic|(?:pv|p-v|p\u2013v|b-h|b\u2013h|j-v|indicator|pressure[-\u2013 ]volume) (?:loops?|diagrams?|cycles?|curves?)|voltammogra\w*|voltammetry|phillips curve|connected scatter|orbits?|spirals?|loops?|(?:goes|go|went|going|runs?|ran|moves?|moved) (?:a)?round (?:and round|in|clockwise|anticlockwise|the same)|(?:anti)?clockwise|counter-?clockwise|(?:plot(?:s|ted|ting)?|dr[ae]w(?:s|n|ing)?|graph(?:s|ed)?|put|set)\b[^.\n]{0,60}? against (?:each other|one another)|round and round|lissajous)\b/i;
const TRACKED =
  /\b(?:tracks?|tracked|tracking|routes?|paths?|walk(?:ed|s)?|wander\w*|forag\w*|flight|throws?|thrown|trajector\w+|travel\w*|moved|crawl\w*|swam|roam\w*|journeys?|steps)\b/i;
const TIME =
    /^(?:t|time|elapsed|steps?|days?|hours?|hrs?|weeks?|months?|years?|yrs?|season|generations?|ticks?|frames?|seconds?|secs?|minutes?|mins?|date|quarter|when)\b/i,
  RUN =
    /\b(?:run|sample|specimen|trial|test|cell|start|path|line|batch|replicate|rep|series|model|cycle|scan|animal|ant|bird|fox|track|throw|band|ball|player|walker|ids?)\b/i;
const LEGS =
  /^(?:un)?load(?:ing|ed)?$|^(?:de)?magneti[sz]\w*$|^(?:dis)?charg\w*$|^(?:heat|cool|warm|stretch|relax|contract|compress|expan[ds]|inflat|deflat|releas|pull|push|fill|empty|squash|squeez|bend|unbend|inhal|exhal|inspir|expir|breath|swell|shrink|wet|dry|adsor|desor|absor)\w*$|^(?:up|down|out|back|forwards?|backwards?|reverse|return|there|going (?:up|down|out|back)|intake|power|exhaust|induction|combustion|ignition|rising|falling|upstroke|downstroke|anodic|cathodic|oxidation|reduction|outward|inward|adding|removing|on the way \w+)\b.*$/i;
/** What is set along the bottom by custom: what is done to a thing, and up the side what comes of it. */
const ALONG =
  /\b(?:strain|extension|displacement|stretch|elongation|volume|potential|voltage|volts|field|distance|angle|position|deflection|depth|prey|hares?|rabbits?|mice|unemployment|income|gdp|earnings|discharge|flow)\b|^(?:v|h|e|x)$/i;
const EAST = /^(?:x|east(?:ing|ings)?|across|x pos(?:ition)?|pos(?:ition)? x)$/i,
  NORTH = /^(?:y|north(?:ing|ings)?|along|up|height|y pos(?:ition)?|pos(?:ition)? y)$/i,
  GROUND = /^(?:mm|cm|m|km|ft|in|px|pixels?|miles?|yards?)$/i;
const NOT = /^(?:id|no\.?|#|index|row|n|reps?|replicate|trial|rank|lat(?:itude)?|lon(?:g(?:itude)?)?)$/i,
  bareName = (c: Col): string => squash(plainName(c.name).replace(/[_.]+/g, " "));

export const textOf = (m: Material): string => m.wrote ?? m.text;
const number = (t: Table): Col[] =>
  t.cols.filter((c) => !c.made && !!c.num && c.type !== "date" && !c.errorOf && t.n - c.gaps >= 3 && !NOT.test(bareName(c)));
/** Whether a column only ever goes up, down each run. */
const climbs = (c: Col, sets: readonly number[][]): boolean => sets.every((r) => r.every((i, k) => !k || c.num![i]! > c.num![r[k - 1]!]!));
/** The rows in stretches, one for each value of a column, where a value never comes back once it has gone. */
function stretches(c: Col, rows: readonly number[]): Map<string, number[]> | null {
  const by = new Map<string, number[]>();
  let last = "";
  for (const i of rows) {
    const k = c.raw[i] ?? "";
    if (!k) return null;
    if (k !== last && by.has(k)) return null;
    (by.get(k) ?? by.set(k, []).get(k)!).push(i);
    last = k;
  }
  return by;
}
const years = (c: Col, rows: readonly number[]): boolean =>
  c.type === "date"
    ? c.grain === "year"
    : rows.every((i) => {
        const v = c.num![i]!;
        return Number.isInteger(v) && v >= 1500 && v <= 2100;
      }) && rows.length > 3;

/* ---------------- the shape of a path ---------------- */

type Q = readonly [number, number];
export type Shape = {
  /** How far one reading is from the next, beside how far any two are: near 1 for a cloud with no order. */ jump: number;
  /** Times round its own middle, less than nothing for clockwise. */ turns: number;
  /** The start and the end stand together. */ shut: boolean;
  /** The stretches along which x runs one way: from, to, and up or down. */ legs: { a: number; b: number; up: boolean }[];
  /** It has all but stopped by its last tenth. */ still: boolean;
};
export function shapeOf(p: readonly Q[], wx: number, wy: number): Shape {
  const n = p.length,
    X = p.map((q) => q[0] / (wx || 1)),
    Y = p.map((q) => q[1] / (wy || 1)),
    d = (a: number, b: number) => Math.hypot(X[a]! - X[b]!, Y[a]! - Y[b]!),
    size = Math.hypot(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)) || 1;
  let go = 0;
  for (let i = 1; i < n; i++) go += d(i, i - 1);
  let any = 0,
    k = 0;
  for (let i = 0; i < n; i += Math.max(1, n >> 5))
    for (let j = i + 1; j < n; j += Math.max(1, n >> 5)) {
      any += d(i, j);
      k++;
    }
  const cx = (Math.max(...X) + Math.min(...X)) / 2,
    cy = (Math.max(...Y) + Math.min(...Y)) / 2;
  let turn = 0;
  for (let i = 1; i < n; i++) {
    let a = Math.atan2(Y[i]! - cy, X[i]! - cx) - Math.atan2(Y[i - 1]! - cy, X[i - 1]! - cx);
    if (a > Math.PI) a -= 2 * Math.PI;
    if (a < -Math.PI) a += 2 * Math.PI;
    turn += a;
  }
  // A turn of x counts once it has come back a seventh of the way across: less is a wobble of the reading.
  const span = Math.max(...X) - Math.min(...X),
    least = span / 7,
    legs: Shape["legs"] = [];
  let from = 0,
    far = 0,
    way = 0;
  for (let i = 1; i < n; i++) {
    const move = X[i]! - X[far]!;
    if (!way) {
      if (Math.abs(X[i]! - X[from]!) > least) {
        way = Math.sign(X[i]! - X[from]!);
        far = i;
      } else if (Math.abs(X[i]! - X[from]!) > Math.abs(X[far]! - X[from]!)) far = i;
      continue;
    }
    if (move * way >= 0) far = i;
    else if (-move * way > least) {
      legs.push({ a: from, b: far, up: way > 0 });
      from = far;
      far = i;
      way = -way;
    }
  }
  if (way) legs.push({ a: from, b: n - 1, up: way > 0 });
  return {
    jump: k ? go / Math.max(1, n - 1) / (any / k || 1) : 1,
    turns: turn / (2 * Math.PI),
    shut: d(0, n - 1) < 0.16 * size,
    legs,
    still: n > 5 && d(Math.floor((n - 1) * 0.9), n - 1) < 0.05 * size,
  };
}

/* ---------------- two columns out of several ---------------- */

const stem = (c: Col): string =>
    bareName(c)
      .toLowerCase()
      .split(/[^\p{L}\d]+/u)
      .find((w) => w.length > 2) ?? bareName(c).toLowerCase(),
  says = (s: string, w: string): number => {
    const q = w.length > 4 ? w.slice(0, Math.max(4, w.length - 2)) : w;
    return s.search(new RegExp(`(?<![\\p{L}\\d])${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "iu"));
  };
/** The write-up sets one against the other: "pressure against volume". 1 where the first named goes up the side, -1 where it goes along the bottom, 0 where it doesn't. */
function set2(m: Material, a: Col, b: Col): 1 | -1 | 0 {
  const A = stem(a),
    B = stem(b);
  for (const q of m.sentences) {
    const s = q.text,
      i = says(s, A),
      j = says(s, B);
    if (i < 0 || j < 0 || i === j) continue;
    const [f, l] = i < j ? [i, j] : [j, i];
    if (l - f < 70 && /\b(?:against|versus|vs\.?)\b|^\S*[-\u2013]$/.test(s.slice(f, l))) return i < j ? 1 : -1;
  }
  return 0;
}
/** One sentence has them move together, or one given up for the other. */
const together = (m: Material, a: Col, b: Col): boolean =>
  m.sentences.some(
    (q) =>
      says(q.text, stem(a)) >= 0 &&
      says(q.text, stem(b)) >= 0 &&
      /\b(?:trad(?:e|ed|ing)[- ]?offs?|traded|(?:rose|fell|moved?|move|rise|fall|climbed|grew|went up|went down) together|both (?:rose|fell|climbed|went up|went down|grew)|hand in hand|chas(?:e|es|ing)|lags? behind|follow(?:s|ed)? (?:it|them|each)|against (?:each other|one another))\b/i.test(
        q.text,
      ),
  );
type Pair = { x: Col; y: Col; ground: boolean; paired: boolean };
function pairOf(cols: Col[], m: Material): Pair | null {
  const e = cols.find((c) => EAST.test(bareName(c))),
    n = cols.find((c) => c !== e && NORTH.test(bareName(c)));
  if (e && n && (e.unit ?? "") === (n.unit ?? "") && (!e.unit || GROUND.test(e.unit)) && cols.filter((c) => c !== e && c !== n).length < 3)
    return { x: e, y: n, ground: true, paired: true };
  const all: (Pair & { w: number })[] = [];
  for (let i = 0; i < cols.length; i++)
    for (let j = i + 1; j < cols.length; j++) {
      const a = cols[i]!,
        b = cols[j]!,
        s = set2(m, a, b),
        k = together(m, a, b),
        turned = s === 1 || (s === 0 && ALONG.test(bareName(b)) && !ALONG.test(bareName(a)));
      all.push({ x: turned ? b : a, y: turned ? a : b, ground: false, paired: s !== 0 || k, w: (s ? 2 : 0) + (k ? 1 : 0) });
    }
  if (cols.length === 2) return all[0]!;
  const best = all.sort((a, b) => b.w - a.w)[0];
  return best && best.w > 0 ? best : null;
}
/** "x1, y1, x2, y2" and "ant A x, ant A y": the runs side by side, two columns each. */
function beside(t: Table): { name: string; x: Col; y: Col }[] | null {
  const by = new Map<string, Map<string, Col>>();
  for (const c of number(t)) {
    const n = squash(c.name.replace(/[_.]+/g, " ").replace(/\s*\([^)]*\)$/, "")),
      m = /^(.*?\D)\s*(\d+|[A-H])$/.exec(n) ?? /^(.*\S)\s+(\S+)$/.exec(n);
    if (!m) continue;
    const last = /^(?:x|y|\d+|[A-H])$/i.test(m[2]!),
      one = /^[xy]$/i.test(m[2]!) ? [m[2]!, m[1]!] : last ? [m[1]!, m[2]!] : null;
    if (!one) continue;
    const q = by.get(one[1]!.trim()) ?? by.set(one[1]!.trim(), new Map()).get(one[1]!.trim())!;
    q.set(one[0]!.trim().toLowerCase(), c);
  }
  const sets = [...by].filter(([, q]) => q.size === 2),
    what = [...(sets[0]?.[1].keys() ?? [])];
  if (sets.length < 2 || !sets.every(([, q]) => what.every((w) => q.has(w)))) return null;
  const flip = NORTH.test(what[0]!) || (!EAST.test(what[0]!) && ALONG.test(what[1]!) && !ALONG.test(what[0]!));
  return sets.map(([name, q]) => ({ name, x: q.get(what[flip ? 1 : 0]!)!, y: q.get(what[flip ? 0 : 1]!)! }));
}

/* ---------------- starts, and how each ended ---------------- */

/** Another table, or this one, with a line for every start: where it began on both measures, and the name of its end. */
export function startsOf(t: Table, x: Col, y: Col): { from: From[]; x: Col; y: Col } | null {
  const N = number(t),
    like = (c: Col): Col | undefined =>
      N.find((q) => says(q.name.replace(/[_.]+/g, " "), stem(c)) >= 0 && !/\b(?:end|final|last|finish)\b/i.test(q.name.replace(/[_.]+/g, " "))) ??
      (stem(c).length < 3 ? N.find((q) => new RegExp(`^(?:start\\W?)?${stem(c)}(?:0|\\W?start|\\W?0)?$`, "i").test(q.name)) : undefined),
    a = like(x),
    b = like(y);
  if (!a || !b || a === b) return null;
  const to = t.cols.find(
    (c) =>
      !c.made &&
      !c.num &&
      (c.type === "group" || c.type === "label") &&
      new Set(c.raw.filter(Boolean)).size <= 6 &&
      new Set(c.raw.filter(Boolean)).size > 1,
  );
  if (!to) return null;
  const rows = kept(t).filter((i) => has(a, i) && has(b, i) && to.raw[i]);
  return rows.length >= 9 && new Set(rows.map((i) => `${a.num![i]},${b.num![i]}`)).size > rows.length * 0.9
    ? { from: rows.map((i) => ({ x: a.num![i]!, y: b.num![i]!, to: squash(to.raw[i]!) })), x: a, y: b }
    : null;
}

/* ---------------- the whole reading ---------------- */

const MOST = 5800,
  DRAWN = 16;
const runName = (c: Col, raw: string): string =>
  (c.num && !c.levels) || /^\d+$|^[A-Za-z]$/.test(raw)
    ? `${cap(
        bareName(c)
          .replace(/\b(?:ids?|no|number)\b\.?/i, "")
          .trim() || "Run",
      )} ${raw}`
    : cap(squash(raw));
const at = (t: Col | undefined, i: number, year: boolean): number | null =>
  !t || !has(t, i) ? null : year && t.type === "date" ? yearOf(t.num![i]!) : t.num![i]!;

export function find(t: Table, m: Material): Found | null {
  if (t.n < 6) return null;
  const text = m.sentences.map((q) => q.text).join("\n"),
    strong = STRONG.test(text),
    tracked = TRACKED.test(text),
    rows = kept(t);
  const two = beside(t),
    flat =
      !!two &&
      [two[0]!.x, two[0]!.y].every((c, k) =>
        new RegExp(`(?:^|[ _.])${"xy"[k]}(?:[ _.]?(?:\\d+|[A-H]))?$`, "i").test(squash(c.name.replace(/\s*\([^)]*\)$/, ""))),
      );
  if (two && (strong || tracked)) {
    const clock = t.cols.find((c) => c.num && !c.made && TIME.test(bareName(c)) && !two.some((q) => q.x === c || q.y === c)),
      pts = two.flatMap((q) =>
        rows
          .filter((i) => has(q.x, i) && has(q.y, i))
          .map(
            (i): Pt => ({
              x: q.x.num![i]!,
              y: q.y.num![i]!,
              t: at(clock, i, false),
              run: `${/^\d+$|^[A-H]$/.test(q.name) ? "Run " : ""}${cap(q.name)}`,
              leg: "",
            }),
          ),
      );
    return finish({ x: two[0]!.x, y: two[0]!.y, ...(clock ? { t: clock } : {}), pts, wide: true, years: false }, m, {
      ground: flat || EAST.test(bareName(two[0]!.x)),
      strong,
      tracked,
      paired: false,
    });
  }
  // The columns that say whose a row is and which way things were going.
  const words = t.cols.filter((c) => !c.made && c.type !== "date" && c.type !== "other"),
    split = (c: Col, least: number): Map<string, number[]> | null => {
      const s = stretches(c, rows);
      return s && s.size > 1 && [...s.values()].filter((q) => q.length >= least).length >= Math.max(2, s.size * 0.8) ? s : null;
    };
  /** Two words, and along one measure the first always goes up and the second always comes down: they are the way out and the way back. */
  const ways = (c: Col): boolean => {
    const v = [...new Set(rows.map((i) => c.raw[i] ?? ""))];
    if (c.num || v.length !== 2 || v.includes("")) return false;
    const parts = v.map((w) => {
      const out: number[][] = [];
      rows.forEach((i, k) => {
        if (c.raw[i] !== w) return;
        if (k && c.raw[rows[k - 1]!] === w) out.at(-1)!.push(i);
        else out.push([i]);
      });
      return out;
    });
    return (
      parts[0]!.length === parts[1]!.length &&
      number(t).some((q) =>
        [1, -1].some((way) =>
          parts.every((p, j) => p.every((r) => r.length > 3 && r.every((i, k) => !k || (q.num![i]! - q.num![r[k - 1]!]!) * way * (j ? -1 : 1) > 0))),
        ),
      )
    );
  };
  const leg = words.find((c) => !c.num && c.raw.filter(Boolean).every((v) => LEGS.test(squash(v))) && new Set(c.raw).size > 1) ?? words.find(ways),
    byCol = words.find((c) => {
      if (c === leg) return false;
      const named = !c.num;
      if (!named && !RUN.test(bareName(c)) && c.type !== "group") return false;
      return split(c, named || RUN.test(bareName(c)) ? 3 : 6) !== null;
    }),
    sets = byCol ? [...split(byCol, 3)!].filter(([, r]) => r.length > 1) : [["", rows] as [string, number[]]];
  let N = number(t).filter((c) => c !== byCol && c !== leg);
  const dated = t.cols.find(
      (c) =>
        !c.made &&
        c.type === "date" &&
        climbs(
          c,
          sets.map((s) => s[1]),
        ),
    ),
    clock =
      dated ??
      N.find(
        (c) =>
          TIME.test(bareName(c)) &&
          climbs(
            c,
            sets.map((s) => s[1].filter((i) => has(c, i))),
          ),
      ) ??
      N.find(
        (c) =>
          years(c, rows) &&
          climbs(
            c,
            sets.map((s) => s[1]),
          ),
      );
  N = N.filter((c) => c !== clock && !(clock && TIME.test(bareName(c)) && !ALONG.test(bareName(c))) && new Set(c.raw).size > 3);
  if (N.length < 2 || N.length > 8) return null;
  const p = pairOf(N, m);
  if (!p) return null;
  const whole = rows.filter((i) => has(p.x, i) && has(p.y, i));
  if (whole.length < 6) return null;
  const year = !!clock && years(clock, whole);
  const pts = sets.flatMap(([raw, r]) =>
    r
      .filter((i) => has(p.x, i) && has(p.y, i))
      .map(
        (i): Pt => ({
          x: p.x.num![i]!,
          y: p.y.num![i]!,
          t: at(clock, i, year),
          run: byCol ? runName(byCol, raw) : "",
          leg: leg ? cap(squash(leg.raw[i] ?? "")) : "",
        }),
      ),
  );
  return finish({ x: p.x, y: p.y, ...(clock ? { t: clock } : {}), ...(byCol ? { by: byCol } : {}), ...(leg ? { leg } : {}), pts, years: year }, m, {
    ground: p.ground,
    strong,
    tracked,
    paired: p.paired,
    named: t.cols.some(
      (c) =>
        !c.made &&
        c !== byCol &&
        c !== leg &&
        c !== p.x &&
        c !== p.y &&
        (c.type === "label" || c.type === "order" || c.type === "group") &&
        !c.num &&
        new Set(whole.map((i) => c.raw[i])).size > whole.length * 0.8,
    ),
  });
}
type Half = Omit<Found, "kind" | "starts" | "folded" | "thinned">;
function finish(
  q: Half,
  m: Material,
  w: { ground: boolean; strong: boolean; tracked: boolean; paired: boolean; /** Every row has a name: ages, places, people. */ named?: boolean },
): Found | null {
  const X = q.pts.map((p) => p.x),
    Y = q.pts.map((p) => p.y),
    wx = Math.max(...X) - Math.min(...X),
    wy = Math.max(...Y) - Math.min(...Y);
  if (!(wx > 0) || !(wy > 0)) return null;
  const runs = new Map<string, Pt[]>();
  for (const p of q.pts) (runs.get(p.run) ?? runs.set(p.run, []).get(p.run)!).push(p);
  const S = [...runs.values()].map((r) =>
      shapeOf(
        r.map((p) => [p.x, p.y]),
        wx,
        wy,
      ),
    ),
    mid = (f: (s: Shape) => number) => S.map(f).sort((a, b) => a - b)[S.length >> 1]!,
    jump = mid((s) => s.jump),
    /* A way back is walked, reading by reading: ten periods and then the first again is the next person's row. */ loops =
      S.filter((s) => s.legs.length > 1 && s.legs.every((l) => l.b - l.a > 1)).length >= S.length * 0.6,
    n = q.pts.length / runs.size;
  let kind: Kind | null = null;
  if (w.ground) {
    const square = new Set(X).size <= Math.sqrt(X.length) * 1.6 && new Set(Y).size <= Math.sqrt(Y.length) * 1.6;
    kind = (w.tracked || w.strong) && !square && (q.t || q.wide || jump < 0.45) && n >= 5 ? "track" : null;
  } else if (runs.size > 1 && q.years && w.paired && runs.size <= 8 && n >= 3) kind = "path";
  else if (runs.size > 1)
    kind =
      loops && !q.t && jump < 0.62 && n >= 8
        ? "loop"
        : w.strong &&
            jump < 0.75 &&
            n >= 3 &&
            (q.t || q.leg || (S.some((s) => s.still || s.legs.length > 1) && S.filter((s) => s.still || s.legs.length > 1).length >= S.length * 0.4))
          ? loops && q.leg
            ? "loop"
            : "runs"
          : null;
  else if (!q.t) {
    // With no clock and no word for it, only a path that goes out once and comes all the way home is a loop, and never rows that each have a name of their own.
    const s = S[0]!,
      home = s.shut && s.legs.length === 2 && s.legs.every((l) => Math.abs(X[l.b]! - X[l.a]!) > wx * 0.85) && new Set(X).size >= n * 0.35;
    kind = loops && n >= 8 && (((w.strong || !!q.leg) && jump < 0.75) || (jump < 0.45 && home && !w.named)) ? "loop" : null;
  } else {
    const s = S[0]!;
    if (!(w.strong || w.paired) || q.pts.length < 6 || jump > 0.85) return null;
    kind =
      w.strong && s.still && n > 20
        ? "runs"
        : q.leg && loops
          ? "loop"
          : Math.abs(s.turns) >= 1.6 && jump < 0.8
            ? "round"
            : w.paired || q.years
              ? "path"
              : loops && s.shut
                ? "loop"
                : null;
  }
  if (!kind) return null;
  // Starts on a grid, in another table or as runs too many to follow.
  let starts: From[] = [],
    startsIn: string | undefined,
    folded = 0,
    pts = q.pts,
    thinned = 0;
  if (kind === "runs")
    for (const t of m.tables) {
      if (t.made) continue;
      const got = startsOf(t, q.x, q.y);
      if (got) {
        starts = got.from;
        startsIn = t.from.file;
        break;
      }
    }
  if (runs.size > DRAWN * 1.5 && kind !== "loop") {
    const names = [...runs.keys()],
      stay = new Set(Array.from({ length: DRAWN }, (_, k) => names[Math.round((k * (names.length - 1)) / (DRAWN - 1))]!));
    folded = names.length - stay.size;
    pts = pts.filter((p) => stay.has(p.run) || p === runs.get(p.run)![0] || p === runs.get(p.run)!.at(-1));
  }
  if (pts.length + starts.length > MOST) {
    const room = MOST - starts.length,
      step = Math.ceil(pts.length / room);
    thinned = pts.length;
    const ends = new Set([...runs.values()].flatMap((r) => [r[0]!, r.at(-1)!]));
    pts = pts.filter((p, i) => i % step === 0 || ends.has(p));
    if (pts.length > room) return null;
  }
  return { ...q, pts, kind, starts, ...(startsIn ? { startsIn } : {}), folded, thinned };
}

/* ---------------- what the write-up calls things ---------------- */

/** "x is grey squirrels and y is red", "red and grey squirrels", "V is the volume": what the write-up calls each measure, with the noun they share. */
export function called(m: Material, x: Col, y: Col, t: Table): [string, string] {
  const text = m.sentences.map((q) => q.text).join("\n"),
    own = [x, y].map((c) => cap(squash(sayCol(t, c.name).replace(/[_.]+/g, " ")).replace(/ ?\d+$/, ""))) as [string, string],
    [a, b] = own.map((n) => n.toLowerCase());
  const is = (w: string): string | undefined =>
    new RegExp(
      `(?<![\\w/])${w}\\b (?:is|=|stands for|means) (?:the |number of |population of )*([a-z][a-z ]{2,28}?)(?= and |,|\\.|;|\\)| where| with|$)`,
      "i",
    )
      .exec(text)?.[1]
      ?.trim();
  if (a!.length < 3 || b!.length < 3) {
    const p = is(own[0]),
      q = is(own[1]);
    if (p && q) {
      const noun = p.split(" ").slice(1).join(" ");
      return [cap(p), cap(noun && !q.includes(" ") && /s$/.test(noun) ? `${q} ${noun}` : q)];
    }
    return own;
  }
  if (!/\s/.test(a!) && !/\s/.test(b!)) {
    const s = new RegExp(`\\b(?:${a} and ${b}|${b} and ${a}) ([a-z]{3,}s)\\b`, "i").exec(text)?.[1];
    if (s && !/^(?:was|is|has|does|rates|levels|goes|moves|rises|falls)$/i.test(s)) return [`${own[0]} ${s}`, `${own[1]} ${s}`];
  }
  return own;
}
/** "Both in units of 10 per hectare": what the scales are counted in, where the columns don't say. */
export const countedIn = (m: Material): string => {
  const q = /\bin units of ([\w ]{3,34}?)(?= of |\.|,|;|\)|\n|$)/i.exec(m.text)?.[1];
  return q ? `units of ${squash(q)}` : "";
};

export type Rests = { x: number; y: number }[];
/** Places the write-up gives as resting points: "(0, 0), (3, 0), (0, 2) and (1, 1)", in a sentence that says things rest there, or beside one. */
export function restsIn(m: Material, bx: readonly [number, number], by: readonly [number, number]): Rests {
  const out: Rests = [],
    S = m.sentences.map((q) => q.text);
  S.forEach((s, k) => {
    if (
      ![S[k - 1] ?? "", s, S[k + 1] ?? ""].some((q) =>
        /\b(?:rest(?:ing|s)?|fixed|stationary|equilibri\w+|steady|saddle|balance|critical|stable|unstable) ?(?:points?|states?)?\b/i.test(q),
      )
    )
      return;
    for (const p of s.matchAll(/\(\s*([-\u2212]?\d+(?:\.\d+)?)\s*[,;]\s*([-\u2212]?\d+(?:\.\d+)?)\s*\)/g)) {
      const [a, b] = [p[1]!, p[2]!].map((v) => Number(v.replace("\u2212", "-"))) as [number, number];
      if (a >= bx[0] - 1e-9 && a <= bx[1] && b >= by[0] - 1e-9 && b <= by[1] && !out.some((q) => q.x === a && q.y === b)) out.push({ x: a, y: b });
    }
  });
  return out.length > 1 || /\b(?:resting|fixed|equilibrium|saddle|stationary) point|steady state/i.test(S.join("\n")) ? out : [];
}
const BY = "(?:only|alone|left|on (?:its|their) own)";
/** "Greys only", "reds alone": how the write-up says that one of the two is all there is. */
export function aloneIn(m: Material, name: string): string | null {
  const w = low(name).split(/\s+/)[0]!,
    q = new RegExp(`\\b(${w.replace(/[^\p{L}\d-]/gu, "")}(?:s|es)?(?: [a-z]{3,}s)? ${BY})\\b`, "iu").exec(m.sentences.map((s) => s.text).join("\n"));
  return q && w.length > 2 ? cap(squash(q[1]!)) : null;
}
/** The write-up's own count of starts for each end: "92 finished with greys only and 132 with reds only", out of 225. Null unless they come to the whole, give or take the one start that stays where it was put. */
export function toldCounts(m: Material, stems: readonly string[]): { n: number[]; of: number } | null {
  for (const text of [textOf(m), m.text]) {
    const S = text.split(/(?<=[.!?])\s+|\n+/),
      of = S.flatMap((s) => {
        const w = written(s);
        return w
          .filter(
            (q) =>
              q.v > 4 &&
              Number.isInteger(q.v) &&
              /^\s*(?:\w+\s){0,2}(?:starts?|starting (?:points?|values?|positions?|conditions?)|initial (?:conditions?|points?|values?)|runs|simulations?)\b/i.test(
                s.slice(q.end),
              ),
          )
          .map((q) => q.v);
      });
    if (!of.length) continue;
    const all = Math.max(...of);
    const n = stems.map((k) => {
      for (const s of S) {
        if (!new RegExp(`\\b${k}`, "i").test(s)) continue;
        const w = written(s).filter((q) => Number.isInteger(q.v) && q.v < all);
        for (const q of w) {
          const rest = s.slice(q.end),
            at1 = rest.search(new RegExp(`\\b${k}`, "i")),
            next = w.find((o) => o.at > q.at);
          if (at1 >= 0 && at1 < 48 && (!next || next.at > q.end + at1)) return q.v;
        }
      }
      return -1;
    });
    if (n.every((v) => v > 0) && new Set(n).size === n.length) {
      const sum = n.reduce((a, b) => a + b, 0);
      if (sum <= all && sum >= all - Math.max(1, all * 0.02)) return { n, of: all };
    }
  }
  return null;
}
/** What a column is counted in where its heading says so in words no list of units has: "Earnings (\u00a3 an hour)", "Speed (deg/s)", "Current / \u00b5A". */
export const countedBy = (c: Col): string => {
  if (c.unit) return "";
  const n = squash(c.name),
    q = /\(([^()]{1,24})\)$/.exec(n)?.[1] ?? /\S\s\/\s(\S{1,10})$/.exec(n)?.[1] ?? "";
  return /^(?:x|y|\d+|start|end)$/i.test(q) ? "" : q;
};
/** "Tracked each one in cm": the length a track is given in, where the headings don't say. */
export const groundIn = (m: Material): string => {
  const q = /\b(?:in|to the nearest) (mm|cm|m|km|millimetres|centimetres|metres|kilometres|pixels)\b(?! per)/i
    .exec(m.sentences.map((s) => s.text).join("\n"))?.[1]
    ?.toLowerCase();
  return q ? (({ millimetres: "mm", centimetres: "cm", metres: "m", kilometres: "km" } as Record<string, string>)[q] ?? q) : "";
};
const COUNT = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** "I filmed three ants": what the runs are, where the write-up counts as many of them. */
export function runsAre(m: Material, n: number): string {
  const q = new RegExp(`\\b(?:${n}|${COUNT[n] ?? n}) ([a-z]{3,14}s)\\b`, "i").exec(m.sentences.map((s) => s.text).join("\n"))?.[1]?.toLowerCase();
  return !q ||
    /^(?:times|years|days|hours|weeks|minutes|seconds|months|runs|readings|places|columns|others|heights|angles|starts|points|of|was|metres|percents?)$|ss$/.test(
      q,
    )
    ? ""
    : cap(q.replace(/ies$/, "y").replace(/s$/, ""));
}
