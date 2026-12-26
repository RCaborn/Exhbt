import { besideLines, cast, turnedRound, widest, type Cast, type Named, type Placed } from "./naming";
import { pairSpots, sideBySide, steps, stepTicks } from "./pairs";
import { cutOff, measured, middleSaid, namedPlaces, spoiled, enoughDp } from "./spots";
import {
  beside,
  wordsFor,
  cap,
  colOf,
  dark,
  fine,
  finish,
  fitRows,
  footAxis,
  has,
  kept,
  leftAxis,
  low,
  made as column,
  groups,
  near,
  nice,
  number,
  r1,
  say,
  scale,
  set,
  short,
  tickSize,
  ticks,
  titleOf,
  under,
  word,
  EDGE,
  LEAD,
  plural,
  inTitle,
} from "../kit";
import { thingsIn } from "../things";
import { decadeTicks, logTicks } from "@/components/graphs/draw/scale";
import { nameRoom, leftRoom } from "@/components/graphs/draw/plane";
import { normaliseUnit, plainName } from "../../num";
import {
  answers,
  against,
  binned,
  agrees,
  alikeUnits,
  bare,
  clearing,
  clockOf,
  clockTicks,
  clockUnit,
  inWords,
  joined,
  mean,
  measures,
  NOT_X,
  outOf,
  pin,
  runs,
  saysOf,
  specks,
  splitBy,
  spoken,
  spread,
  strays,
  thinned,
  told,
  windowed,
  wordsBy,
  type Kind,
  type P,
  type Say,
} from "./shared";
import type { Box } from "@/components/graphs/draw/place";
import { written } from "../../written";
import type { Col } from "../../table";
import { centreSaid } from "../../centre";
import type { Graph, Material, Offer, Scene, Table, Vouched } from "../types";

/**
 * One reading along another that runs on: stress against stretch, a spectrum, a titration, voltage and current, a dose and its response. Every reading is a dot. The
 * points the write-up names are found in the readings and marked, each only where the write-up's number and the reading's agree.
 */
const ALONG =
    /\b(?:wave ?lengths?|wave ?numbers?|frequency|freq|strain|stretch|extension|elongation|displacement|deflection|volume|titrant|titre|added|voltage|potential|bias|current|dose|conc|concentration|log ?conc|dilution|temperature|temp|depth|distance|height|angle|two theta|2 ?theta|2\u03b8|theta|raman shift|shift|m\/z|mz|field|pressure|load|force|speed|rpm|time|elapsed|position|radius|ph|energy|mass|flow|humidity|light|intensity|substrate|epochs?|iterations?|x)\b/i,
  DOSE = /\b(?:dose|conc\w*|dilution|inhibitor|agonist|substrate)\b/i;

/** Where a title sets one curve against another by name, the rest go grey, so that the two it speaks of are told apart from one that crosses them. Where it names them all, the one the others are held against goes grey: the reference, the control. */
const YARD = /\b(?:reference|controls?|placebo|standard|blank|untreated|baseline)\b/i;
function asideOf(g: Graph): Set<number> {
  const held = castOf(g);
  if (held) return new Set(held.rest);
  const C = curvesOf(g),
    hot = leadOf(g);
  if (C.length < 3 || C.length > 6 || hot.length !== 1) return new Set();
  const T = ` ${titleOf(g)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")} `,
    set1 = C.filter((c) => hot.includes(c.k) || (c.name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [" "]).every((w) => T.includes(` ${w} `)));
  const rest =
    set1.length > 1 && set1.length < C.length ? C.filter((c) => !set1.includes(c)) : C.filter((c) => YARD.test(c.name) && !hot.includes(c.k));
  return new Set(rest.map((c) => c.k));
}

/* ---------------- a bar pulled until it breaks ---------------- */

type Bar = { area: number; long: number; how: string };
/** The size of the bar, from the lines over the table or from the write-up: its width and thickness or its diameter, and the length the stretch was measured over. All in mm. */
function barOf(t: Table, m: Material): Bar | null {
  const from = [...(t.over ?? []), ...m.sentences.map((q) => q.text)],
    find = (re: RegExp, back?: RegExp): number | null => {
      for (const l of from) {
        const q = re.exec(l) ?? back?.exec(l);
        if (q) return Number(q[1]) * (/cm/i.test(q[2] ?? "mm") ? 10 : 1);
      }
      return null;
    };
  const N = "(\\d+(?:\\.\\d+)?)\\s*,?\\s*(mm|cm)?",
    w = find(new RegExp(`\\bwidth\\b[^\\d]{0,12}${N}`, "i"), new RegExp(`${N} wide\\b`, "i")),
    h = find(new RegExp(`\\bthick(?:ness)?\\b[^\\d]{0,12}${N}`, "i"), new RegExp(`${N} thick\\b`, "i")),
    d = find(new RegExp(`\\bdiameter\\b[^\\d]{0,12}${N}`, "i"), new RegExp(`${N}(?: in)? diameter\\b`, "i")),
    long = find(new RegExp(`\\bgau?ge(?: length)?\\b[^\\d]{0,12}${N}`, "i"), new RegExp(`${N} gau?ge\\b`, "i"));
  const area = w && h ? w * h : d ? (Math.PI * d * d) / 4 : null;
  return area && long ? { area, long, how: w && h ? `${number(w, 2)} mm by ${number(h, 2)} mm` : `${number(d!, 2)} mm across` } : null;
}
const NEWTONS: Record<string, number> = { kN: 1000, N: 1, kn: 1000, n: 1 };

/* ---------------- the points a write-up names ---------------- */

/** One marked point, as it is kept on the recipe: which one it is, whether its height or its place is the number, the decimals and the words. Where it stands is found again each time. */
type Mark = { kind: string; at?: number; axis: "x" | "y"; dp: number; words: string; of: number };
type Found = Mark & { i: number; x: number; y: number; key: string };
const pack = (q: Mark): string => [q.kind, q.at ?? "", q.axis, q.dp, q.of, q.words].join("|");
const marksOf = (g: Graph): Mark[] =>
  set<string[]>(g, "pins", []).map((t) => {
    const [kind, at, axis, dp, of, ...words] = t.split("|");
    return { kind: kind!, ...(at ? { at: Number(at) } : {}), axis: axis as "x" | "y", dp: Number(dp), of: Number(of), words: words.join("|") };
  });

type Curve = {
  k: number;
  name: string;
  rows: number[];
  X: number[];
  Y: number[];
  /** Its line joins the middle reading at each place, because the write-up does. */ mid?: boolean;
};
const CURVES = new WeakMap<Graph, Curve[]>();
/** Each curve's readings along it, without the ones left out. */
function curvesOf(g: Graph): Curve[] {
  const had = CURVES.get(g);
  if (had) return had;
  const X = g.val("x"),
    Y = g.val("y"),
    by = g.col("name"),
    out = outOf(g),
    all: Curve[] = (by?.levels ?? [""]).map((name, k) => ({ k, name, rows: [], X: [], Y: [], ...(set(g, "mid", false) ? { mid: true } : {}) }));
  for (let i = 0; i < g.n; i++) {
    const x = X[i],
      y = Y[i];
    if (x === null || x === undefined || y === null || y === undefined || out.has(i)) continue;
    const c = all[by ? (by.v![i] ?? 0) : 0]!;
    c.rows.push(i);
    c.X.push(x);
    c.Y.push(y);
  }
  const res = all.filter((c) => c.rows.length);
  CURVES.set(g, res);
  return res;
}
/** The straight part a bar starts with: its slope and where it meets nothing, from the readings between a tenth and a half of the highest. */
function straight(X: readonly number[], Y: readonly number[]): { b: number; a: number } | null {
  const top = Math.max(...Y),
    q: P[] = [];
  for (let i = 0; i < Y.length && Y[i]! <= top * 0.5; i++) if (Y[i]! >= top * 0.1) q.push([X[i]!, Y[i]!]);
  return q.length < 5 ? null : fit(q);
}
export function fit(q: readonly P[]): { b: number; a: number; r2: number } | null {
  const mx = mean(q.map((p) => p[0])),
    my = mean(q.map((p) => p[1])),
    sxx = q.reduce((n, p) => n + (p[0] - mx) ** 2, 0),
    sxy = q.reduce((n, p) => n + (p[0] - mx) * (p[1] - my), 0),
    syy = q.reduce((n, p) => n + (p[1] - my) ** 2, 0);
  if (!sxx) return null;
  const b = sxy / sxx;
  return { b, a: my - b * mx, r2: syy ? (sxy * sxy) / (sxx * syy) : 0 };
}
const middle = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b),
    k = s.length >> 1;
  return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
};
/** Readings taken twice at one place count as their average there, or as their median where the write-up's own numbers are medians, so that a curve is one line. */
type At = { x: number; y: number; i: number };
const THROUGH = new WeakMap<Curve, At[]>();
function through(c: Curve): At[] {
  const had = THROUGH.get(c);
  if (had) return had;
  const by = new Map<number, number[]>();
  c.X.forEach((x, k) => (by.get(x) ?? by.set(x, []).get(x)!).push(k));
  const res =
    by.size === c.X.length
      ? c.X.map((x, k) => ({ x, y: c.Y[k]!, i: c.rows[k]! }))
      : [...by.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([x, ks]) => ({ x, y: (c.mid ? middle : mean)(ks.map((k) => c.Y[k]!)), i: c.rows[ks[0]!]! }));
  THROUGH.set(c, res);
  return res;
}

/** Where one kind of point stands on a curve. Null where the curve has none. */
/** Whether a line ends lower than it began. */
const falls1 = (c: Curve): boolean => {
  const T = through(c);
  return T.length > 1 && T.at(-1)!.y < T[0]!.y;
};
function place(c: Curve, kind: string, at?: number): { i: number; x: number; y: number } | null {
  const T = through(c),
    n = T.length,
    best = (f: (k: number) => number, from = 0, to = n - 1) => {
      let b = -1,
        v = -Infinity;
      for (let k = from; k <= to; k++)
        if (f(k) > v) {
          v = f(k);
          b = k;
        }
      return b < 0 ? null : T[b]!;
    };
  if (!n) return null;
  if (kind === "max") return best((k) => T[k]!.y);
  if (kind === "min") return best((k) => -T[k]!.y);
  if (kind === "end") return T[n - 1]!;
  if (kind === "start") return T[0]!;
  if (kind === "proof") {
    const s = straight(c.X, c.Y);
    if (!s) return null;
    const from = T.findIndex((q) => q.y > Math.max(...c.Y) * 0.5),
      k = T.findIndex((q, j) => j > from && q.y <= s.b * (q.x - (at ?? 0.2)) + s.a);
    return k < 0 ? null : T[k]!;
  }
  if (kind === "steep") {
    const q = T.slice(1).flatMap((p, k) =>
        p.x !== T[k]!.x ? [{ k: k + 1, x: (p.x + T[k]!.x) / 2, v: Math.abs((p.y - T[k]!.y) / (p.x - T[k]!.x)) }] : [],
      ),
      j = q.reduce((b, p, k) => (p.v > q[b]!.v ? k : b), 0),
      m0 = q[j];
    if (!m0) return null;
    const [l, r] = [q[j - 1], q[j + 1]],
      bend = l && r ? l.v - 2 * m0.v + r.v : 0,
      by = bend ? Math.max(-0.5, Math.min(0.5, (l!.v - r!.v) / (2 * bend))) : 0,
      x = m0.x + (by * ((r ?? m0).x - (l ?? m0).x)) / 2,
      u = T[m0.k - 1]!,
      w = T[m0.k]!;
    return { i: w.i, x, y: u.y + ((x - u.x) / (w.x - u.x)) * (w.y - u.y) };
  }
  if (kind === "half" && at === 1) {
    const q = bent(c);
    return q
      ? {
          i: T.reduce((a, b) => (Math.abs(Math.log((b.x || 1e-12) / q.k)) < Math.abs(Math.log((a.x || 1e-12) / q.k)) ? b : a)).i,
          x: q.k,
          y: (q.lo + q.hi) / 2,
        }
      : null;
  }
  if (kind === "half") {
    const lo = mean(T.slice(0, Math.max(1, Math.round(n * 0.1))).map((q) => q.y)),
      hi = mean(T.slice(-Math.max(1, Math.round(n * 0.1))).map((q) => q.y)),
      half = (lo + hi) / 2;
    for (let k = 1; k < n; k++) {
      const a = T[k - 1]!,
        b = T[k]!;
      if ((a.y - half) * (b.y - half) <= 0 && a.y !== b.y) {
        const f = (half - a.y) / (b.y - a.y),
          log = a.x > 0 && b.x > 0 && Math.abs(b.x / a.x) > 1.5;
        return { i: b.i, x: log ? a.x * (b.x / a.x) ** f : a.x + f * (b.x - a.x), y: half };
      }
    }
    return null;
  }
  if (kind === "zero") {
    for (let k = 1; k < n; k++) {
      const a = T[k - 1]!,
        b = T[k]!;
      if (a.y * b.y <= 0 && a.y !== b.y) return { i: b.i, x: a.x + ((0 - a.y) / (b.y - a.y)) * (b.x - a.x), y: 0 };
    }
    return null;
  }
  if (kind === "row") {
    const k = c.rows.indexOf(at ?? -1);
    return k < 0 ? null : { i: at!, x: c.X[k]!, y: c.Y[k]! };
  }
  if (kind === "level" && at !== undefined) {
    for (let k = 1; k < n; k++) {
      const a = T[k - 1]!,
        b = T[k]!;
      if ((a.y - at) * (b.y - at) <= 0 && a.y !== b.y) {
        const f = (at - a.y) / (b.y - a.y);
        return { i: b.i, x: a.x > 0 && b.x > 0 ? a.x * (b.x / a.x) ** f : a.x + f * (b.x - a.x), y: at };
      }
    }
    return null;
  }
  if (kind === "knee" && at) {
    const top = Math.max(...c.Y),
      k = T.findIndex((q) => q.y >= top * at);
    return k < 0 ? null : T[k]!;
  }
  if (at === undefined) return null;
  const near1 = best((k) => -Math.abs(T[k]!.x - at))!;
  if (kind === "at") return near1;
  const w = Math.abs(T[n - 1]!.x - T[0]!.x) * 0.015,
    from = T.findIndex((q) => Math.abs(q.x - at) <= w),
    to = n - 1 - [...T].reverse().findIndex((q) => Math.abs(q.x - at) <= w);
  if (from < 0) return null;
  const p = kind === "top" ? best((k) => T[k]!.y, from, to) : best((k) => -T[k]!.y, from, to),
    j = p ? T.indexOf(p) : -1,
    sign = kind === "top" ? 1 : -1;
  // A peak is higher than what lies a little to either side of it: a point on a slope is none.
  const past = [T[Math.max(0, from - (to - from + 1))]!, T[Math.min(n - 1, to + (to - from + 1))]!];
  return p && past.every((q) => sign * (p.y - q.y) >= 0) && j > 0 && j < n - 1 ? p : null;
}
type Bent = { lo: number; hi: number; k: number; n: number };
/** The fit is the slow part and comes out the same for the same readings, so the last few are kept: a page draws one graph at several widths, and again under a finger. */
const BENT = new Map<string, Bent | null>(),
  sigmoid = (q: Bent, x: number): number => q.lo + (q.hi - q.lo) / (1 + (x / q.k) ** q.n);
/** The S curve that a dose and its response make, by least squares: for each place and steepness the two levels follow from the readings, and the best pair is closed in on. */
export function bent(c: Curve): Bent | null {
  const key = `${c.X.join()}|${c.Y.join()}`;
  if (BENT.has(key)) return BENT.get(key)!;
  if (BENT.size >= 40) BENT.clear();
  const pts = c.X.map((x, k): P => [x, c.Y[k]!]),
    pos = c.X.filter((v) => v > 0);
  if (new Set(pos).size < 5) {
    BENT.set(key, null);
    return null;
  }
  let best: Bent | null = null,
    least = Infinity;
  const a = Math.log(Math.min(...pos)),
    b = Math.log(Math.max(...pos));
  const go = (lk: number, n: number) => {
    const k = Math.exp(lk),
      q = fit(pts.map(([x, y]): P => [1 / (1 + (x / k) ** n), y]));
    if (!q) return;
    const s = { lo: q.a, hi: q.a + q.b, k, n },
      e = pts.reduce((t, [x, y]) => t + (y - sigmoid(s, x)) ** 2, 0);
    if (e < least) {
      least = e;
      best = s;
    }
  };
  for (let i = 0; i <= 24; i++) for (const n of [0.4, 0.6, 0.8, 1, 1.3, 1.7, 2.3, 3.2, 5]) go(a + ((b - a) * i) / 24, n);
  let w = (b - a) / 24,
    v = 1.3;
  for (let turn = 0; turn < 26 && best; turn++) {
    const l = Math.log((best as Bent).k),
      n = (best as Bent).n;
    for (const i of [-1, -0.5, 0, 0.5, 1]) for (const j of [-1, -0.5, 0, 0.5, 1]) go(l + i * w, n * v ** j);
    w *= 0.7;
    v = 1 + (v - 1) * 0.7;
  }
  const y = c.Y,
    my = mean(y),
    all = y.reduce((t, q) => t + (q - my) ** 2, 0),
    out = best && all && least < all * 0.2 ? best : null;
  BENT.set(key, out);
  return out;
}
/** The S curve's own path from no dose to the most, where one was fitted and the half-way point is read from it. */
function swept(g: Graph, F: readonly Found[], c: Curve): P[] | null {
  const S = set(g, "dose", false) && !F.some((q) => q.kind === "half" && q.of === c.k && q.at === undefined) ? bent(c) : null;
  if (!S) return null;
  const l = Math.log(Math.min(...c.X.filter((v) => v > 0))),
    h = Math.log(Math.max(...c.X));
  return [
    ...(c.X.some((v) => v <= 0) ? [[0, sigmoid(S, 0)] as P] : []),
    ...Array.from({ length: 61 }, (_, k): P => {
      const v = Math.exp(l + ((h - l) * k) / 60);
      return [v, sigmoid(S, v)];
    }),
  ];
}
const FOUND = new WeakMap<Graph, Found[]>();
function foundOf(g: Graph): Found[] {
  const had = FOUND.get(g);
  if (had) return had;
  const C = curvesOf(g),
    res = marksOf(g).flatMap((q): Found[] => {
      const c = C.find((o) => o.k === q.of),
        p = c && place(c, q.kind, q.at);
      return p
        ? [{ ...q, ...p, key: `${q.kind}${q.at !== undefined && q.kind !== "proof" ? `:${q.at}` : ""}:${q.axis}${q.of ? `:${c.name}` : ""}` }]
        : [];
    });
  FOUND.set(g, res);
  return res;
}
const valueOf = (q: Found) => (q.axis === "x" ? q.x : q.y),
  unitOf = (g: Graph, axis: "x" | "y") => g.col(axis)?.unit,
  sayPin = (g: Graph, q: Found) => say(valueOf(q), q.dp, unitOf(g, q.axis)),
  /* Beside its mark a height needs no unit: the scale it stands on has said it. */ onIt = (g: Graph, q: Found) =>
    q.axis === "y" && unitOf(g, "y") !== "%" ? number(valueOf(q), q.dp) : sayPin(g, q);

/** What a sentence calls a point, and how the picture says it. The order is the order they are looked for. */
const CUES: { kind: string; axis: "x" | "y"; re: RegExp; say: (w: Say) => string; only?: "bar"; at?: number }[] = [
  { kind: "proof", axis: "y", re: /\b(?:proof|yield\w*|offset)\b/i, say: () => "starts to give", only: "bar", at: 0.2 },
  {
    kind: "half",
    axis: "x",
    re: /\b(?:[IE]C ?50|LD ?50|EC\u2085\u2080|IC\u2085\u2080|half[- ]?(?:way|max\w*|the (?:full|maximum))|mid-?points?|K[dm]|pKa|melting (?:point|temperature)|T ?m)\b/i,
    say: () => "half way",
  },
  {
    kind: "steep",
    axis: "x",
    re: /\b(?:equivalence|end[- ]?point|steepest|inflection|neutrali[sz]\w*)\b/i,
    say: (w) => (/\bequivalence/i.test(w.s) ? "the equivalence point" : /end[- ]?point/i.test(w.s) ? "the end point" : "steepest here"),
  },
  { kind: "end", axis: "x", re: /\b(?:broke|breaks?|breaking|fractur\w+|snapped|failed|failure|ruptur\w+)\b/i, say: () => "broke" },
  {
    kind: "max",
    axis: "y",
    re: /\b(?:high(?:est)?|max\w*|peak\w*|strongest|greatest|largest|most|ultimate|top\w*|tensile strength|rose to|reach\w*|up to)\b/i,
    say: (w) => (/\b(?:tensile|strongest|strength|ultimate)\b/i.test(w.s) ? "at its strongest" : /\bpeak/i.test(w.s) ? "at its peak" : "highest"),
  },
  {
    kind: "max",
    axis: "x",
    re: /\b(?:peak\w*|max\w*|highest|\u03bb|lambda|absorb\w* most|strongest|resonan\w+|optim\w+|best)\b/i,
    say: (w) => (/\boptim|best\b/i.test(w.s) ? "the best" : "the peak"),
  },
  { kind: "min", axis: "y", re: /\b(?:lowest|min(?:im\w+)?|smallest|least|fell to|dropped to|down to)\b/i, say: () => "lowest" },
  { kind: "min", axis: "x", re: /\b(?:lowest|min(?:im\w+)?|dip\w*|trough|least)\b/i, say: () => "the lowest point" },
  { kind: "zero", axis: "x", re: /\b(?:cross\w*|zero|stopping|reverses?|open[- ]circuit|turn-?on|intercept)\b/i, say: () => "crosses zero" },
];
/** The words before a number that say what stands there: "the C=O stretch at 1,715" is "C=O stretch". */
const namedAt = (w: Say): string => {
  const q =
    /(?:^|[\s(])(?:the|a|an|its|and|one)\s+((?:[^\s,.;]+\s){0,3}?(?:peak|band|line|stretch|bend|shoulder|signal|dip|trough|step|jump))s?\s(?:was |is |sits |stood |shows |appeared )?(?:at|near|of|around)\s(?:about |around )?$/i.exec(
      w.s.slice(0, w.at),
    );
  return q ? low(q[1]!.replace(/^(?:strong|sharp|broad|main|clear|big|large|small|tall)\s+/i, "").trim()) : "";
};

/** A curve that only falls has its lowest reading where the readings stop, and that is no trough. */
const atEdge = (c: Curve, x: number): boolean => {
  const T = through(c);
  return x === T[0]!.x || x === T[T.length - 1]!.x;
};
/** Where a running share is cut into classes: "70%, from 12 parts, class A". */
const cutPins = (r: { cuts: [string, number, number][]; row: string; of: string }): Mark[] => {
  let n = 0;
  return r.cuts.map(([name, , count], k) => {
    n += count;
    return {
      kind: "at",
      at: n,
      axis: "y",
      dp: 0,
      words: `from ${number(n, 0)} ${r.row}s, ${
        k
          ? `${r.of ? `${r.of === "category" ? "categorie" : r.of}${r.of === "class" ? "es" : "s"} ` : ""}${r.cuts
              .slice(0, k + 1)
              .map((c) => c[0])
              .join(" and ")}`
          : `${r.of ? `${r.of} ` : ""}${name}`
      }`,
      of: 0,
    } as Mark;
  });
};
/** A reading the file gives in three figures or fewer is printed as the file has it: 3.58 and not the 3.6 of a passing remark. */
const brief = (v: number, dp: number): number =>
  Math.abs(v - Number(v.toFixed(dp))) < 1e-9 && number(v, dp).replace(/\D/g, "").replace(/^0+/, "").length <= 3 ? dp : 0;

function pinsFor(g: Graph, m: Material, o: { bar: boolean; title: string }): Mark[] {
  const C = curvesOf(g),
    says = saysOf(m),
    out: (Mark & { s: number; w: Say })[] = [],
    unit = (a: "x" | "y") => unitOf(g, a),
    add = (q: Mark, w: Say) => {
      const p = place(C.find((c) => c.k === q.of)!, q.kind, q.at);
      if (
        !p ||
        out.some((e) => {
          const r = place(C.find((c) => c.k === e.of)!, e.kind, e.at);
          return e.of === q.of && (e.kind === q.kind || (r && Math.abs(r.x - p.x) < 1e-9 && Math.abs(r.y - p.y) < 1e-9));
        })
      )
        return;
      out.push({ ...q, w, s: (o.title.includes(w.text) ? 0 : 20) + out.length });
    };
  // "5 to 60 minutes" is a place along the bottom, and never how high something stood.
  const astray = (w: Say, a: "x" | "y"): boolean => {
    const own = unit(a),
      other = unit(a === "x" ? "y" : "x");
    return !!w.unit && !!other && sameUnit(w.unit, other) && !sameUnit(w.unit, own);
  };
  // Where several curves are named, a sentence is about the one it names.
  const whose = (s: string): Curve[] => {
    if (C.length < 2) return C;
    const named = C.filter((c) => c.name.length > 1 && s.toLowerCase().includes(c.name.toLowerCase()));
    return named.length ? named : C.length <= 6 ? C : [];
  };
  for (const cue of CUES) {
    const have = new Set<number>();
    if (cue.only === "bar" && !o.bar) continue;
    for (const w of says) {
      if (
        !cue.re.test(w.s) ||
        !alikeUnits(w.unit, unit(cue.axis)) ||
        (!w.unit && unit(cue.axis) && /^[%\u00b0]/.test(unit(cue.axis)!)) ||
        astray(w, cue.axis) ||
        (/\bK[dm]\b/.test(w.s) && cue.kind === "half" && C.length > 1)
      )
        continue;
      let at = cue.at;
      const c = whose(w.s).find(
        (q) =>
          !have.has(q.k) &&
          (cue.kind === "half" && set(g, "dose", false) ? [1, undefined] : [cue.at]).some((a) => {
            const p = place(q, cue.kind, a);
            at = a;
            return (
              p &&
              !(cue.axis === "x" && ["max", "min"].includes(cue.kind) && !o.title.includes(w.text) && atEdge(q, p.x)) &&
              fits(cue.axis === "x" ? p.x : p.y, w, { ...cue, at: a }, q)
            );
          }),
      );
      if (!c) continue;
      // Between two readings the place is worked out finer than they are, so it is given finer where its own rounding would differ from the write-up's.
      const v = place(c, cue.kind, at)!.x,
        more = ["steep", "half", "zero"].includes(cue.kind) && number(v, w.dp) !== number(w.v, w.dp) ? 1 : 0;
      have.add(c.k);
      add(
        {
          kind: cue.kind,
          ...(at !== undefined ? { at } : {}),
          axis: cue.axis,
          dp: Math.max(w.dp + more, brief(cue.axis === "x" ? place(c, cue.kind, at)!.x : place(c, cue.kind, at)!.y, g.col(cue.axis)?.dp ?? 0)),
          words: o.bar && cue.kind === "max" ? "at its strongest" : cue.say(w),
          of: c.k,
        },
        w,
      );
      if (C.length < 2 || !["steep", "half", "zero"].includes(cue.kind)) break;
    }
  }
  // Curves set against each other by a number apiece: where each one starts, ends or stands highest.
  if (C.length > 1 && C.length <= 6 && !out.length) {
    const each = C.flatMap((c) => {
      for (const w of says) {
        if (
          !whose(w.s.slice(Math.max(0, w.at - 40), w.at + 40)).includes(c) ||
          (w.unit === undefined) !== !unit("y") ||
          !alikeUnits(w.unit, unit("y"))
        )
          continue;
        const kind = ["start", "end", "max"].find((k) => {
          const p = place(c, k);
          return (
            p &&
            agrees(p.y, w) &&
            C.filter((o) => {
              const r = place(o, k);
              return r && agrees(r.y, w);
            }).length === 1
          );
        });
        if (kind) return [{ c, w, kind }];
      }
      return [];
    });
    if (each.length > 1)
      for (const { c, w, kind } of each) {
        const p = place(c, kind)!;
        add({ kind, axis: "y", dp: w.dp, words: kind === "max" ? "highest" : `at ${say(p.x, tidyAt(g, p.x), unit("x"))}`, of: c.k }, w);
      }
  }
  // A place along the bottom that the write-up gives, with a peak or a dip in the readings there, or with the reading itself beside it.
  const xs = C.flatMap((c) => c.X),
    lo = Math.min(...xs),
    hi = Math.max(...xs);
  for (const w of says) {
    if (
      w.v < lo ||
      w.v > hi ||
      !alikeUnits(w.unit, unit("x")) ||
      /\b(?:calculated|theoretical|expected|predicted|design(?:ed)?)\b[^,;.]{0,40}$/i.test(w.s.slice(0, w.at))
    )
      continue;
    const words = namedAt(w);
    for (const c of whose(w.s)) {
      if (words || (/\b(?:peak|band|stretch|dip|signal|absor\w+|spike)/i.test(w.s) && w.unit !== undefined)) {
        const kind = ["top", "dip"].find((k) => {
          const p = place(c, k, w.v);
          return p && Math.abs(p.x - w.v) <= Math.max(0.5 * 10 ** -w.dp, (hi - lo) * 0.006);
        });
        if (kind) {
          add({ kind, at: w.v, axis: "x", dp: w.dp, words: words || (kind === "top" ? "a peak here" : "a dip here"), of: c.k }, w);
          break;
        }
      }
      if (w.unit === undefined || !unit("x") || !sameUnit(w.unit, unit("x"))) continue;
      const p = place(c, "at", w.v),
        y =
          p && Math.abs(p.x - w.v) <= (hi - lo) * 0.01
            ? says.find((q) => q.k === w.k && q !== w && alikeUnits(q.unit, unit("y")) && (q.unit !== undefined || !unit("y")) && agrees(p.y, q))
            : undefined;
      if (p && y) {
        add({ kind: "at", at: w.v, axis: "y", dp: y.dp, words: `at ${say(w.v, w.dp, unit("x"))}`, of: c.k }, y);
        if (C.length < 2) break;
      }
    }
  }
  // "At step 4 it is 12.5 while the other still holds 40.1": a place where one sentence gives each curve its own number says more than any curve's alone, whoever "it" is.
  const both: typeof out = [];
  if (C.length > 1 && C.length <= 3)
    for (const w of says) {
      if (
        both.length >= 3 ||
        w.v < lo ||
        w.v > hi ||
        both.some((e) => e.at === w.v) ||
        (w.unit === undefined) !== !unit("x") ||
        !alikeUnits(w.unit, unit("x"))
      )
        continue;
      const got = C.map((c) => {
        const p = place(c, "at", w.v);
        return p && Math.abs(p.x - w.v) <= (hi - lo) * 0.005
          ? says.find(
              (q) =>
                q.k === w.k &&
                q !== w &&
                (q.unit === undefined || (!!unit("y") && sameUnit(q.unit, unit("y")!))) &&
                q.text.replace(/\D/g, "").length >= 2 &&
                agrees(p.y, q),
            )
          : undefined;
      });
      if (!got.every(Boolean) || new Set(got).size < C.length) continue;
      // Curves that stand together there have nothing to be told apart by.
      const ys = got.map((q) => q!.v),
        top = Math.max(...C.flatMap((c) => c.Y)),
        low1 = Math.min(...C.flatMap((c) => c.Y));
      if (Math.max(...ys) - Math.min(...ys) < (top - low1) * 0.1) continue;
      C.forEach((c, i) =>
        both.push({ kind: "at", at: w.v, axis: "y", dp: got[i]!.dp, words: `at ${say(w.v, w.dp, unit("x"))}`, of: c.k, w: got[i]!, s: both.length }),
      );
    }
  if (both.length) out.splice(0, out.length, ...both);
  // Of several curves, a reading along the way says something only against another at the same place: the place where two stand furthest apart is kept, if that is a fair part of the height.
  if (C.length > 1 && !both.length) {
    const X1 = (q: Mark) => place(C.find((c) => c.k === q.of)!, q.kind, q.at)!,
      at = out.filter((q) => /^at [-\u2212]?\d/.test(q.words)),
      ys = C.flatMap((c) => c.Y),
      tall = ys.reduce((a, v) => Math.max(a, v), -Infinity) - ys.reduce((a, v) => Math.min(a, v), Infinity),
      how = (v: number | undefined): number => {
        const Y = at.filter((q) => X1(q).x === v).map((q) => X1(q).y);
        return Y.length < 2 ? -1 : Math.max(...Y) - Math.min(...Y);
      },
      best = [...new Set(at.map((q) => X1(q).x))].sort((p, q) => how(q) - how(p))[0];
    for (const q of at) if (!o.title.includes(q.w.text) && (X1(q).x !== best || how(best) < tall * 0.15)) out.splice(out.indexOf(q), 1);
  }
  return out
    .sort((a, b) => a.s - b.s)
    .slice(0, 4)
    .map(({ s: _s, w: _w, ...q }) => q);
}
const sameUnit = (a: string, b?: string): boolean => !!b && normaliseUnit(a).toLowerCase() === normaliseUnit(b).toLowerCase();
/** The write-up's number and the reading are one: at the precision it was written with, or for a place between two readings, as near as the readings are to each other. Half way is near the write-up's, or a top rate worked out from a fit gives another half than the readings do. */
const fits = (v: number, w: Say, cue: { kind: string; axis: string; at?: number }, c: Curve): boolean => {
  if (agrees(v, w)) return true;
  if (cue.kind === "half" && cue.at === 1) return Math.abs(v - w.v) <= Math.abs(v) * 0.05;
  if (!["steep", "half", "zero"].includes(cue.kind)) return false;
  if (cue.kind === "half" && Math.abs(v - w.v) > Math.abs(w.v) * 0.05) return false;
  const p = place(c, cue.kind),
    T = through(c),
    k = p ? T.findIndex((q) => q.i === p.i) : -1;
  return k > 0 && w.v >= Math.min(T[k - 1]!.x, T[k]!.x) - 1e-9 && w.v <= Math.max(T[k - 1]!.x, T[k]!.x) + 1e-9;
};

/* ---------------- a line the write-up holds it to ---------------- */

const MOST = /\b(?:no more than|at most|must not|mustn't|maximum allowed|limit|no higher than|under the)\b/i,
  LEAST = /\b(?:at least|need(?:s|ed)?|ask(?:s|ed)? for|must|minimum|requir\w+|spec\w*|target|no less than|design)\b/i;
function limitOf(g: Graph, m: Material, pins: readonly Mark[]): { v: number; dp: number; most: boolean } | null {
  const unit = unitOf(g, "y"),
    ys = curvesOf(g).flatMap((c) => c.Y),
    lo = Math.min(...ys),
    hi = Math.max(...ys);
  if (!unit) return null;
  const all = saysOf(m).filter(
    (w) =>
      (LEAST.test(w.s) || MOST.test(w.s)) &&
      w.unit &&
      sameUnit(w.unit, unit) &&
      w.v > lo &&
      w.v < hi * 1.25 &&
      !foundOf(g).some((p) => agrees(valueOf(p), w)),
  );
  // "At least 250 MPa proof and 290 MPa tensile": the one that is asked of the first marked point goes in.
  const w = all.sort(
    (a, b) => Number(/\b(?:proof|yield)/i.test(b.s.slice(b.end, b.end + 12))) - Number(/\b(?:proof|yield)/i.test(a.s.slice(a.end, a.end + 12))),
  )[0];
  return w && pins.length >= 0 ? { v: w.v, dp: w.dp, most: MOST.test(w.s) && !/\bat least\b/i.test(w.s) } : null;
}
const limit = (g: Graph): { v: number; dp: number; most: boolean } | null =>
  g.r.set && typeof g.r.set.limit === "number" ? { v: g.r.set.limit, dp: set(g, "limitDp", 0), most: set(g, "limitMost", false) } : null;
const limitSaid = (g: Graph): string => {
  const l = limit(g)!;
  return `${l.most ? "no more than" : "at least"} ${unitOf(g, "y") === "%" ? say(l.v, l.dp, "%") : number(l.v, l.dp)} ${l.most ? "allowed" : "needed"}`;
};

/** The place along the bottom the title turns on, "above about 160 Hz" or "after epoch 14", where nothing marked stands there already. It is the write-up's number, so it is a line across the picture and no point on the curve. */
function spotOf(g: Graph, m: Material, title: string, along: string): { v: number; dp: number } | null {
  const unit = unitOf(g, "x"),
    xs = curvesOf(g).flatMap((c) => c.X),
    lo = Math.min(...xs),
    hi = Math.max(...xs),
    name = low(along).split(" ").at(-1)!;
  if (unit && unitOf(g, "y") && sameUnit(unit, unitOf(g, "y"))) return null;
  const w = written(title).find((q) => {
    const before = title.slice(0, q.at);
    return (
      (q.unit ? !!unit && sameUnit(q.unit, unit) : !unit && new RegExp(`\\b${name}\\s$`, "i").test(before)) &&
      /\b(?:at|after|above|below|over|under|past|beyond|before|from|until|till|by|up to|once)\s(?:about\s|around\s|nearly\s|only\s|just\s|roughly\s)?(?:the\s)?(?:[a-z]+\s)?$/i.test(
        before,
      )
    );
  });
  if (
    !w ||
    w.v <= lo ||
    w.v >= hi ||
    !saysOf(m).some((q) => q.v === w.v && (!w.unit || (!!q.unit && sameUnit(q.unit, w.unit)))) ||
    foundOf(g).some((q) => q.axis === "x")
  )
    return null;
  return { v: w.v, dp: w.dp };
}
const spot = (g: Graph): { v: number; dp: number } | null =>
  g.r.set && typeof g.r.set.spot === "number" ? { v: g.r.set.spot, dp: set(g, "spotDp", 0) } : null;
/** Months counted from the year nought, so that a year is always twelve along. */
const monthSaid = (v: number): string =>
  `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][((Math.round(v) % 12) + 12) % 12]} ${Math.floor(Math.round(v) / 12)}`;
/** What a place along the bottom is called: a month by its name. */
const atX = (g: Graph, v: number, dp: number): string => (set(g, "months", false) ? monthSaid(v) : say(v, dp, unitOf(g, "x")));
/** The average of each curve before a line that stands across the picture, and after it. */
const halves = (g: Graph): { c: Curve; a: number; b: number }[] => {
  const p = set(g, "months", false) ? spot(g) : null;
  if (!p) return [];
  const N = g.col("n") ? g.val("n") : [];
  return curvesOf(g).flatMap((c) => {
    const y = (after: boolean): number => {
      let a = 0,
        n = 0;
      c.rows.forEach((i, k) => {
        if (c.X[k]! >= p.v !== after) return;
        const w = N[i] ?? 1;
        a += w * c.Y[k]!;
        n += w;
      });
      return a / n;
    };
    return Number.isFinite(y(false) + y(true)) ? [{ c, a: y(false), b: y(true) }] : [];
  });
};
const spotSaid = (g: Graph): string => {
  if (typeof g.r.set?.spotSaid === "string") return g.r.set.spotSaid;
  const p = spot(g)!,
    u = unitOf(g, "x");
  return u ? say(p.v, p.dp, u) : `${low(g.name("x"))} ${number(p.v, p.dp)}`;
};

/* ---------------- offers ---------------- */

type Way = { x: Col; ys: Col[]; by?: Col };
/** A thing's own number, 1, 2, 3 down the page under "Site" or "Sample": it says which one, and is no reading of it. */
const serial = (t: Table, c: Col): boolean => {
  const v = kept(t)
    .map((i) => c.num![i]!)
    .filter((q) => !Number.isNaN(q));
  return (
    c.dp === 0 &&
    !c.unit &&
    /^(?:the\s)?(?:site|sample|station|stop|point|plot|quadrat|transect|core|pit|hole|tree|house|home|street|ward|patient|participant|person|student|pupil|player|subject|case|record|entry|item|specimen|slide|plate|tube|well|cell|location|place|position|building|room|bed|farm|field|trial|test|run|trap|nest|box|pebble|stone|fossil|find|grave|page)(?:\s(?:no\.?|number|id|code|#))?$/i.test(
      plainName(c.name).trim(),
    ) &&
    v.length >= 4 &&
    v.every((q, k) => !k || q === v[k - 1]! + 1)
  );
};
/** "Titre 1" and "Titre 2" are two goes at one reading. */
const goes = (a: Col, b: Col): boolean => {
  const s = (c: Col) =>
    plainName(c.name)
      .toLowerCase()
      .replace(/\b(?:no\.?|rep(?:eat|licate)?|run|trial|go|attempt)\b|\d+|\b[a-c]\b/g, " ")
      .replace(/[^a-z]+/g, " ")
      .trim();
  return a !== b && s(a) !== "" && s(a) === s(b) && /\d|\b[a-c]\b/i.test(plainName(a.name)) && /\d|\b[a-c]\b/i.test(plainName(b.name));
};
/** How this table runs: what runs along, what was read there, and whose readings they are. */
function way(t: Table, m: Material): Way | null {
  // Eleven animals by mass and heat are eleven things, and no curve runs from one to the next.
  if (
    t.cols.some(
      (c) =>
        !c.made &&
        !c.num &&
        c.type === "label" &&
        kept(t).length === new Set(kept(t).map((i) => c.raw[i])).size &&
        kept(t).every((i) => /^[A-Za-z][a-z]{2,}(?:[ -][A-Za-z]+)*$/.test(c.raw[i]!)),
    )
  )
    return null;
  const cs = measures(t).filter((c) => !serial(t, c));
  if (cs.length < 2 || kept(t).length < 8) return null;
  const split = splitBy(t),
    sets = split?.sets ?? [kept(t)];
  // What the write-up sets one against the other, where the readings were taken one after the next.
  const ran = (x: Col) =>
    sets.every((q) => runs(x, q) !== 0) || cs.some((c) => /\b(?:time|elapsed|seconds?|minutes?|hours?)\b/i.test(plainName(c.name)));
  for (const x of cs)
    for (const y of cs)
      if (
        x !== y &&
        !goes(x, y) &&
        x !== split?.col &&
        y !== split?.col &&
        against(y.name, x.name, m) &&
        !thingsIn(t, x, m) &&
        ran(x) &&
        smooth(x, y, sets)
      )
        return { x, ys: [y], ...(split ? { by: split.col } : {}) };
  const xs = cs.filter((c) => {
      const n = plainName(c.name);
      return (
        c !== split?.col &&
        !cs.some((d) => goes(c, d)) &&
        (ALONG.test(n) || cmInverse(c)) &&
        !NOT_X.test(n) &&
        sets.every((q) => runs(c, q) !== 0 || new Set(q.map((i) => c.num![i])).size < q.length * 0.5) &&
        new Set(kept(t).map((i) => c.num![i])).size >= (DOSE.test(n) ? 5 : 8)
      );
    }),
    x = xs[0];
  // Runners down a list of finishers are thirty people. The line would join each to somebody they never met.
  if (!x || thingsIn(t, x, m)) return null;
  // Every x read at every y, as over a plate: a field, and drawn along one side it would be a thicket.
  const X = kept(t).map((i) => x.num![i]!),
    wideX = new Set(X).size;
  if (
    wideX < X.length &&
    cs.some((c) => {
      if (c === x || c === split?.col || /\b(?:rep\w*|runs?|trials?|repeats?|samples?|goes?|no|id)\b/i.test(plainName(c.name))) return false;
      const Y = kept(t).map((i) => c.num![i]!),
        n = new Set(Y).size;
      return n >= 3 && n * wideX === X.length && new Set(X.map((v, k) => `${v} ${Y[k]}`)).size === X.length;
    })
  )
    return null;
  const rest = cs.filter(
    (c) =>
      c !== x &&
      !/\b(?:time|elapsed|seconds?|minutes?|hours?|days?)\b/i.test(plainName(c.name)) &&
      c !== split?.col &&
      !xs.slice(0, 1).includes(c) &&
      smooth(x, c, sets),
  );
  if (!rest.length) return null;
  const said = [...rest].sort((a, b) => spoken(b, m) - spoken(a, m)),
    lead = said[0]!,
    one = rest.filter((c) => (c.unit ?? "") === (lead.unit ?? "") && within(c, lead)),
    wide = !split && one.length >= 2 && one.length <= 12 && one.length === rest.length;
  return { x, ys: wide ? one : [lead], ...(split ? { by: split.col } : {}) };
}
const span = (c: Col): number => {
  let a = Infinity,
    b = -Infinity;
  for (const v of c.num!)
    if (!Number.isNaN(v)) {
      a = Math.min(a, v);
      b = Math.max(b, v);
    }
  return b - a;
};
const within = (a: Col, b: Col): boolean => {
  const p = span(a),
    q = span(b);
  return a === b || (p > 0 && q > 0 && p / q < 30 && q / p < 30);
};
/** Whether the readings run on from one to the next, as a curve's do and a list of people's don't: a step is small beside the whole of them. */
function smooth(x: Col, y: Col, sets: readonly number[][]): boolean {
  const all = span(y) || 1,
    steps: number[] = [];
  for (const q of sets) {
    const by = new Map<number, number[]>();
    for (const i of q) if (has(x, i) && has(y, i)) (by.get(x.num![i]!) ?? by.set(x.num![i]!, []).get(x.num![i]!)!).push(y.num![i]!);
    const v = [...by.entries()].sort((a, b) => a[0] - b[0]).map((e) => mean(e[1]));
    for (let k = 1; k < v.length; k++) steps.push(Math.abs(v[k]! - v[k - 1]!));
  }
  steps.sort((a, b) => a - b);
  return steps.length >= 4 && steps[Math.floor(steps.length / 2)]! <= all * (steps.length < 14 ? 0.24 : 0.12);
}
/** A pull on a bar of known size, which is read as stress against stretch whatever clock ran beside it. */
export function force(t: Table, m: Material): { ext: Col; load: Col; bar: Bar } | null {
  const cs = measures(t),
    ext = cs.find((c) => /\b(?:extension|elongation|displacement|stroke|crosshead)\b/i.test(plainName(c.name)) && (c.unit === "mm" || !c.unit)),
    load = cs.find((c) => /\b(?:load|force)\b/i.test(plainName(c.name)) && NEWTONS[c.unit ?? ""]);
  if (!ext || !load || cs.some((c) => /\bstress\b/i.test(c.name))) return null;
  const bar = barOf(t, m);
  return bar && /\b(?:stress|MPa|tensile|proof|yield)\b/i.test(m.text) ? { ext, load, bar } : null;
}
function offers(t: Table, m: Material): Offer[] {
  const bar = force(t, m);
  if (bar)
    return [
      {
        form: "curve",
        table: t.id,
        parts: { x: bar.ext.name, y: bar.load.name },
        set: { kind: "line", area: bar.bar.area, long: bar.bar.long },
        says: "stress against stretch, every reading from the first pull to the break",
      },
    ];
  const w = way(t, m);
  if (!w) return [];
  const n = (c: Col) => low(wordsFor(c)),
    many = w.by ? `, a curve for each ${low(wordsFor(w.by))}` : w.ys.length > 1 ? `, ${w.ys.length} curves` : "";
  return [
    {
      form: "curve",
      table: t.id,
      parts: {
        x: w.x.name,
        ...(w.ys.length > 1 ? Object.fromEntries(w.ys.map((c, k) => [`y${k + 1}`, c.name])) : { y: w.ys[0]!.name }),
        ...(w.by ? { name: w.by.name } : {}),
      },
      set: { kind: "line" },
      says: `${w.ys.length > 1 ? "every reading" : n(w.ys[0]!)} along ${n(w.x)}, a dot for each${many}`,
    },
  ];
}

/** Wavenumbers, by their name or by their unit alone. */
const cmInverse = (x: Col): boolean =>
  /\bwave ?numbers?\b/i.test(x.name) || normaliseUnit(x.unit ?? "") === "cm-1" || normaliseUnit(x.name.trim()) === "cm-1";
/** The most readings kept. A longer file is thinned evenly, and the highest, the lowest and the two ends always stay. */
const MOST_ROWS = 5000;

export const line: Kind = {
  offers,
  made(f, o, words, m) {
    const t = m.tables.find((q) => q.id === o.table),
      x = t && colOf(t, o.parts.x);
    if (!t || !x) return { miss: "no such table" };
    const area = Number(o.set?.area) || 0,
      long = Number(o.set?.long) || 0,
      wide = Object.keys(o.parts).filter((k) => /^y\d+$/.test(k)),
      all = kept(t).filter((i) => has(x, i)),
      notes: string[] = [],
      names: Record<string, string> = { row: "reading", rows: "readings" };
    let rows: number[],
      X: number[],
      Y: (number | null)[],
      who: string[] | null = null,
      dpx = x.dp,
      dpy: number,
      // "Time (days)" holds a unit the reader of files leaves in the name, and without it nobody can tell how long the picture runs.
      ux = clockUnit(x) ?? /[([]\s*(days|weeks|months|years)\s*[)\]]\s*$/i.exec(x.name)?.[1]!.toLowerCase(),
      uy: string | undefined;
    if (area && long) {
      const load = colOf(t, o.parts.y)!,
        k = NEWTONS[load.unit ?? "N"]! / area;
      rows = all.filter((i) => has(load, i));
      X = rows.map((i) => (x.num![i]! / long) * 100);
      Y = rows.map((i) => load.num![i]! * k);
      dpx = 4;
      dpy = 2;
      ux = "%";
      uy = "MPa";
      names.x = "How far it had stretched";
      names.y = "Stress";
      notes.push(
        `Stress is the ${low(wordsFor(load))} over the bar's size, and stretch is the ${low(wordsFor(x))} over the ${number(long, 1)} mm it was measured on`,
      );
      // Once it has broken there is nothing left to pull: a fall to next to nothing that stays there.
      const top = Math.max(...(Y as number[])),
        at = Y.indexOf(top);
      let end = Y.length;
      while (end > at && Y[end - 1]! < top * 0.1) end--;
      if (end < Y.length) {
        notes.push(
          `${Y.length - end === 1 ? "One reading from after it broke isn't" : `${Y.length - end} readings from after it broke aren't`} drawn`,
        );
        rows = rows.slice(0, end);
        X = X.slice(0, end);
        Y = Y.slice(0, end);
      }
    } else if (wide.length) {
      const cs = wide.map((k) => colOf(t, o.parts[k])!);
      rows = cs.flatMap(() => all);
      X = rows.map((i) => x.num![i]!);
      Y = cs.flatMap((c) => all.map((i) => (has(c, i) ? c.num![i]! : null)));
      who = cs.flatMap((c) => all.map(() => cap(wordsFor(c))));
      dpy = Math.max(...cs.map((c) => c.dp));
      uy = cs[0]!.unit;
      names.x = cap(wordsFor(x));
      names.y = words.measure?.split(",")[0] || "Reading";
      const ok = Y.map((v) => v !== null);
      rows = rows.filter((_, k) => ok[k]);
      X = X.filter((_, k) => ok[k]);
      who = who.filter((_, k) => ok[k]);
      Y = Y.filter((v) => v !== null);
    } else {
      const y = colOf(t, o.parts.y)!,
        by = colOf(t, o.parts.name);
      rows = all.filter((i) => has(y, i));
      if (o.set?.runs) rows.sort((p, q) => x.num![p]! - x.num![q]!);
      X = rows.map((i) => x.num![i]!);
      Y = rows.map((i) => y.num![i]!);
      dpy = y.dp;
      uy = y.unit;
      names.x = cap(wordsFor(x));
      names.y = cap(wordsFor(y));
      const said = o.set?.say ? measured(words) : null;
      if (said) {
        names.y = said.name;
        uy = said.unit ?? uy;
      }
      if (/^bands?$/i.test(names.x) && /^k?Hz$/.test(ux ?? "")) names.x = "Frequency band";
      if (cmInverse(x)) ((names.x = "Wavenumber"), (ux = "cm\u207b\u00b9"));
      else if (!x.unit && ux) names.x = "Time";
      if (/^%? ?T(?:ransmittance)?(?:,? ?%)?$/i.test(y.name.trim())) {
        names.y = "Light let through";
        uy = "%";
      }
      if (by) {
        names.name = cap(wordsFor(by));
        who = rows.map((i) => {
          const r = by.raw[i]!;
          return /^\d+$/.test(r) && !(o.set?.now && /^(?:18|19|20)\d\d$/.test(r))
            ? `${cap(wordsFor(by).replace(/\s*(?:no\.?|number|id)$/i, ""))} ${r}`
            : r;
        });
      }
    }
    if (!who || new Set(who).size < 2) who = null;
    const out = who ? [] : strays(Y, m);
    if (out.length) notes.push(`${out.length === 1 ? "One false reading is" : `${out.length} false readings are`} left out`);
    const total = rows.length;
    if (rows.length > MOST_ROWS) {
      const step = rows.length / MOST_ROWS,
        ys = Y as number[],
        stay = new Set<number>([0, rows.length - 1, ys.indexOf(Math.max(...ys)), ys.indexOf(Math.min(...ys)), ...out]);
      for (let k = 0; k < MOST_ROWS; k++) stay.add(Math.floor(k * step));
      notes.push(`${number(stay.size, 0)} of the ${number(rows.length, 0)} readings are drawn, spread evenly along them`);
      const keep = [...stay].sort((a, b) => a - b);
      out.splice(0, out.length, ...out.map((i) => keep.indexOf(i)));
      X = keep.map((i) => X[i]!);
      Y = keep.map((i) => Y[i]!);
      if (who) who = keep.map((i) => who![i]!);
    }
    const data = {
        rows: X.length,
        cols: [
          column("x", X, dpx, ux),
          column("y", Y, dpy, uy),
          ...(who ? [groups("name", who)] : []),
          ...(o.set?.months && colOf(t, o.parts.n)
            ? [
                column(
                  "n",
                  rows.map((i) => colOf(t, o.parts.n)!.num![i]!),
                  0,
                ),
              ]
            : []),
        ],
      },
      pos = X.filter((v) => v > 0),
      dosed = DOSE.test(plainName(x.name)),
      least = pos.reduce((a, b) => Math.min(a, b), Infinity),
      logX =
        X.every((v) => v >= 0) &&
        (pos.reduce((a, b) => Math.max(a, b), 0) / least >= 100 || (!!o.set?.now && !!steps(X))) &&
        (pos.length === X.length || dosed) &&
        (dosed || /\b(?:freq\w*|hz)\b/i.test(`${plainName(x.name)} ${x.unit ?? ""}`)),
      back = cmInverse(x);
    /* Three readings or more at one place: the line is of their middles, and which middle is the write-up's to say. */ const again =
      !area && !!colOf(t, o.parts.y) && X.length >= new Set(X.map((v, i) => `${who?.[i] ?? ""}|${v}`)).size * 2.5;
    const told1 = Object.fromEntries(["months", "dots", "of", "many", "now"].flatMap((k) => (o.set?.[k] !== undefined ? [[k, o.set[k]!]] : []))),
      byHand = o.set?.months === true || Array.isArray(o.set?.cuts),
      litBy = colOf(t, o.parts.lit),
      lit = litBy ? rows.flatMap((i, k) => (litBy.raw[i] ? [k] : [])) : [];
    if (o.set?.months) names.x = "Month";
    if (Array.isArray(o.set?.cuts) && words.rowsAre) names.x = `${cap(low(words.rowsAre))}, the most first`;
    const base = {
      kind: "line",
      ...told1,
      ...(lit.length ? { lit, litSaid: litBy!.raw[rows[lit[0]!]!]! } : {}),
      ...(area ? { bar: true } : {}),
      ...(o.set?.runs ? { runs: true } : {}),
      ...(logX ? { log: true } : {}),
      ...(logX && dosed ? { dose: true } : {}),
      ...(back ? { back: true } : {}),
      ...(out.length ? { out } : {}),
      ...(total > X.length ? { total } : {}),
    } as Record<string, string | number | boolean | string[] | number[]>;
    const probe = (s: typeof base) => bare(s, data);
    const runs = colOf(t, o.parts.y)?.work?.runs;
    if (o.set?.runs && runs) {
      names.row = runs.row;
      names.rows = plural(runs.row, 2);
      notes.push(`${cap(plainName(colOf(t, o.parts.y)!.name))}: ${colOf(t, o.parts.y)!.made}`);
      const out1 = t.keep.filter(Boolean).length - rows.length;
      if (out1)
        notes.push(`${number(out1, 0)} ${out1 > 1 ? `${runs.row}s have` : `${runs.row} has`} no number and ${out1 > 1 ? "aren't" : "isn't"} counted`);
    }
    const whole = Y as number[],
      mid =
        again && (centreSaid(t, colOf(t, o.parts.y)!, [x, colOf(t, o.parts.name)], m.said, m.sentences) ?? middleSaid(X, whole, who, m)) === "median";
    if (mid) base.mid = true;
    const own = Array.isArray(o.set?.cuts)
        ? (o.set!.cuts as string[]).map((k) => ({
            kind: "at",
            at: Number(k),
            axis: "y" as const,
            dp: /\.\d/.test(words.title) ? 1 : 0,
            of: 0,
            words: `of ${o.set!.of} from ${k} ${words.rowsAre ? low(words.rowsAre) : o.set!.many}`,
          }))
        : area || wide.length || byHand
          ? []
          : o.set?.now && who
            ? pairSpots(X, whole, who, colOf(t, o.parts.from) ? rows.map((i) => colOf(t, o.parts.from)!.raw[i]!) : null, words, m, {
                median: mid,
                dp: dpy,
                unit: ux,
              })
            : [...cutOff(X, whole, uy, m), ...(who ? [] : namedPlaces(t, o, words, rows, X, dpy)), ...(who ? [] : spoiled(X, whole, who, m, dpy))],
      g0 = probe(base),
      pins =
        o.set?.runs && runs
          ? cutPins(runs)
          : [
              ...own,
              ...(byHand || (o.set?.now && own.length) ? [] : pinsFor(g0, m, { bar: !!area, title: words.title })).filter(
                (q) => !own.length || (q.at !== undefined && !own.some((e) => e.kind === "level") && !own.some((e) => e.at === q.at)),
              ),
            ].slice(0, o.set?.now ? 5 : 4),
      g1 = probe({ ...base, pins: pins.map(pack) }),
      lim = byHand ? null : limitOf(g1, m, pins),
      s = {
        ...base,
        ...(pins.length ? { pins: pins.map(pack) } : {}),
        ...(lim ? { limit: lim.v, limitDp: lim.dp, ...(lim.most ? { limitMost: true } : {}) } : {}),
      },
      here = area || own.some((q) => q.kind === "level") || byHand ? null : spotOf(g1, m, words.title, names.x ?? "");
    if (here) Object.assign(s, { spot: here.v, spotDp: here.dp });
    if (typeof o.set?.spot === "number") {
      const when = monthSaid(o.set.spot),
        n1 = words.note;
      Object.assign(s, {
        spot: o.set.spot,
        spotDp: 0,
        spotSaid:
          n1?.text && n1.text.length < 40 && [n1.on, n1.text].some((q) => q?.includes(when.split(" ")[0]!))
            ? n1.text.includes(when.split(" ")[0]!)
              ? n1.text
              : `${n1.text}, ${when}`
            : when,
      });
    }
    return finish(f, { t, data, names, set: s, notes, y: ["y"] }, words, wordsBy(m));
  },
  facts(g) {
    const C = curvesOf(g),
      F = foundOf(g),
      ux = unitOf(g, "x"),
      uy = unitOf(g, "y"),
      nx = inWords(g, "x"),
      ny = inWords(g, "y"),
      l = limit(g),
      of = (q: Found) => (C.length > 1 ? ` ${C.find((c) => c.k === q.of)?.name ?? ""}` : ""),
      dpx = g.col("x")?.dp ?? 0,
      dpy = g.col("y")?.dp ?? 0;
    const cue: Record<string, string> = {
      max: "highest strongest peak tensile most",
      min: "lowest smallest least",
      end: "broke at the end",
      start: "at the start",
      proof: "gives starts to give yield proof",
      steep: "equivalence end point",
      half: "half way IC50 EC50",
      zero: "crosses zero",
      top: "peak",
      dip: "dip",
    };
    return [
      ...F.map(
        (q): Vouched => ({
          key: q.key,
          value: valueOf(q),
          dp: q.axis === "x" ? dpx : dpy,
          unit: unitOf(g, q.axis),
          says: `${q.words} ${cue[q.kind] ?? ""}${of(q)} ${q.axis === "x" ? nx : ny}`,
        }),
      ),
      ...F.map(
        (q): Vouched => ({
          key: `${q.key}:other`,
          value: q.axis === "x" ? q.y : q.x,
          dp: q.axis === "x" ? dpy : dpx,
          unit: unitOf(g, q.axis === "x" ? "y" : "x"),
          says: `${q.words}${of(q)} ${q.axis === "x" ? ny : nx} there`,
        }),
      ),
      ...(l
        ? [{ key: "limit", value: l.v, dp: l.dp, unit: uy, says: `${l.most ? "limit allowed" : "needed needs required at least above over"} ${ny}` }]
        : []),
      ...C.slice(0, 20).flatMap((c): Vouched[] => {
        const a = place(c, "max")!,
          b = place(c, "min")!,
          e = place(c, "end")!,
          n = C.length > 1 ? ` ${c.name}` : "";
        return [
          { key: `most:${c.k}`, value: a.y, dp: dpy, unit: uy, says: `highest${n} ${ny}` },
          { key: `mostAt:${c.k}`, value: a.x, dp: dpx, unit: ux, says: `where it was highest${n} ${nx}` },
          { key: `least:${c.k}`, value: b.y, dp: dpy, unit: uy, says: `lowest${n} ${ny}` },
          { key: `last:${c.k}`, value: e.y, dp: dpy, unit: uy, says: `ended at${n} ${ny}` },
          { key: `lastAt:${c.k}`, value: e.x, dp: dpx, unit: ux, says: `the end${n} ${nx}` },
        ];
      }),
      ...halves(g).flatMap((h, _, H): Vouched[] => [
        { key: `before:${h.c.k}`, value: h.a, dp: halfDp(g), unit: uy, says: `average before ${h.c.name}` },
        { key: `after:${h.c.k}`, value: h.b, dp: halfDp(g), unit: uy, says: `average after ${h.c.name}` },
        { key: `moved:${h.c.k}`, value: h.b - h.a, dp: halfDp(g), unit: uy, says: `average rose fell change ${h.c.name}` },
        ...(H.length === 2 && h === H[0]
          ? [
              {
                key: "more",
                value: H[0]!.b - H[0]!.a - (H[1]!.b - H[1]!.a),
                dp: halfDp(g),
                unit: uy,
                says: "rose more than the other difference in differences",
              },
            ]
          : []),
      ]),
      ...(set<number[]>(g, "lit", []).length
        ? [
            { key: "lit", value: set<number[]>(g, "lit", []).length, dp: 0, says: `${set<string>(g, "litSaid", "")} dark` },
            { key: "litShare", value: litShare(g), dp: 0, unit: "%", says: `${set<string>(g, "litSaid", "")} share` },
          ]
        : []),
      { key: "rows", value: C.reduce((n, c) => n + c.rows.length, 0), dp: 0, says: "readings in all" },
      ...(C.length > 1 ? [{ key: "curves", value: C.length, dp: 0, says: `curves ${low(g.name("name"))}` }] : []),
    ];
  },
  draw(f, s, g) {
    const C = curvesOf(g),
      F = foundOf(g),
      z = s.tag,
      hot = leadOf(g),
      grey = asideOf(g),
      many = C.length > 1,
      title = titleOf(g),
      loud = (q: Found) =>
        title.includes(number(valueOf(q), q.dp)) ||
        (!F.some((p) => title.includes(number(valueOf(p), p.dp))) && q.kind !== "end" && q.kind !== "row"),
      l = limit(g),
      uy = unitOf(g, "y");
    const named = !many ? [] : C.length <= 6 ? C : C.filter((c) => hot.includes(c.k)).slice(0, 6),
      // Three lines or more whose numbers are all at their ends: each number stands with its line's name, where there is room for it.
      pinned = F.filter((q) => q.kind === "at"),
      ended =
        set(g, "now", "") !== "" &&
        C.length > 2 &&
        named.length === C.length &&
        pinned.length === C.length &&
        pinned.every((q) => q.x === Math.max(...C.flatMap((c) => c.X))),
      nameOf1 = (c: Curve): string => (ended ? `${c.name} ${onIt(g, pinned.find((q) => q.of === c.k)!)}` : g.brief ? short(c.name) : c.name),
      nameRow = (c: Curve) => fitRows(s, nameOf1(c), s.phone ? 96 : 150, hot.includes(c.k) ? "b" : "r", 2),
      nameW = named.length ? Math.max(...named.flatMap((c) => nameRow(c).map((q) => s.m(q, z, hot.includes(c.k) ? "b" : "r")))) + 16 : 0;
    const { y0, y1, yt } = high(g, l),
      over = nameRoom(s, g.title("y")),
      first = F.find((q) => q.kind === "max"),
      left = leftRoom(s, yt),
      crest = crests(s, g, named, left),
      told2 = typeof g.r.set?.spotSaid === "string" && s.words ? 24 : 0,
      top0 = over + told2 + Math.max(first ? (s.phone ? 40 : 46) : 10, crest ? crest.tall * z * LEAD + 14 : 0),
      two = crest ? null : duoOf(g, named, F, y1 - y0),
      onLine = two && !l && s.words ? namesOnLines(s, g, named, nameRow, two, { left, top: top0, right: s.w - 8, y0, y1 }) : null,
      plate = two && !l && !onLine && s.words ? plateOf(s, g, named, two) : null,
      right = s.w - (crest || onLine || plate ? 8 : Math.max(nameW, 8)),
      H = s.phone ? 236 : Math.min(330, (right - left) * 0.5),
      top = top0 + (plate?.tall ?? 0),
      foot = top + H,
      y = scale(y0, y1, foot, top),
      { x, xt, name: xn } = along(s, g, left + 2, right - 4);
    leftAxis(s, y, yt, left, right, g.title("y"), 0, { grid: true });
    s.h = footAxis(
      s,
      x,
      [...xt].sort((a, b) => x(a.v) - x(b.v)),
      foot,
      left,
      right,
      xn,
    );
    // The dots, light first and dark over them. Up to a few hundred of them are joined; past that they touch.
    const sorted = [...C].sort((a, b) => Number(hot.includes(a.k)) - Number(hot.includes(b.k)) || Number(grey.has(b.k)) - Number(grey.has(a.k))),
      n = Math.max(...C.map((c) => c.rows.length)),
      rad = n > 700 ? (s.phone ? 1.15 : 1.35) : n > 240 ? 1.5 : n > 90 ? 1.9 : n > 40 ? 2.4 : 3;
    // One thing measured twice: readings at one place that would hide each other stand side by side there.
    const beside1 = set(g, "now", "")
      ? sideBySide(
          C.flatMap((c) => c.rows.map((i, k) => ({ i, x: x(c.X[k]!), y: y(c.Y[k]!) }))),
          2 * rad + 0.5,
        )
      : null;
    let points = 0;
    for (const c of sorted) {
      const on = strongOf(g).includes(c.k),
        shade = set<number[]>(g, "lit", []).length
          ? ("soft" as const)
          : on
            ? ("strong" as const)
            : (many && C.length > 6) || grey.has(c.k)
              ? ("quiet" as const)
              : ("soft" as const),
        pts = c.rows.map((i, k): P => [x(c.X[k]!) + (beside1?.get(i) ?? 0), y(c.Y[k]!)]),
        T = through(c);
      points += pts.length;
      const S = swept(g, F, c);
      if (S) s.line("marks", joined(S.map((q): P => [x(q[0]), y(q[1])])), `gx-run gx-s-${shade}`);
      else if (c.rows.length <= 400) s.line("marks", joined(T.map((q) => [x(q.x), y(q.y)])), `gx-run gx-s-${shade}`);
      specks(s, "marks", shade, pts, on || !many ? rad : rad * 0.85);
      if (c.rows.length < 60) for (let k = 1; k < T.length; k++) s.room.line([x(T[k - 1]!.x), y(T[k - 1]!.y)], [x(T[k]!.x), y(T[k]!.y)], 1.5);
    }
    // Each one's name over its own peak, where they rise and fall one after another.
    if (crest) {
      const Y = (q: (typeof crest.at)[number]) => y(place(q.c, "max")!.y),
        step = (crest.tall / (crest.at.some((q) => q.up) ? 2 : 1)) * z * LEAD,
        high1 = Math.min(...crest.at.map(Y)) - 6;
      for (const q of crest.at) {
        const H1 = q.rows.length * z * LEAD,
          foot1 = q.up ? high1 - step - 3 : crest.at.some((r) => r.up) ? high1 : Y(q) - 6;
        if (foot1 < Y(q) - 14) s.line("groups>marks", `M${r1(q.px)} ${r1(foot1 + 2)}V${r1(Y(q) - 6)}`, "gx-lead");
        s.write(
          "groups>marks",
          q.rows.map((text) => ({ text, weight: hot.includes(q.c.k) ? ("b" as const) : ("r" as const) })),
          q.cx,
          foot1 - H1,
          "middle",
          { halo: true },
        );
      }
    }
    // Names where the curves end, each as near its own end as there is room.
    if (onLine) {
      for (const [k, c] of named.entries()) {
        const at = onLine[k]!;
        if (at.to) s.line("groups>marks", `M${r1(at.to[0][0])} ${r1(at.to[0][1])}L${r1(at.to[1][0])} ${r1(at.to[1][1])}`, "gx-lead");
        s.write(
          "groups>marks",
          nameRow(c).map((text) => ({ text, weight: hot.includes(c.k) ? ("b" as const) : ("r" as const) })),
          at.box.x,
          at.box.y,
          "start",
          { halo: true },
        );
      }
    } else if (plate) {
      plate.write(over + 2);
      if (plate.at !== null) {
        s.line("guides", `M${r1(x(plate.at))} ${r1(over + plate.tall - 4)}V${r1(foot)}`, "gx-dots");
        for (const c of named) {
          const q = through(c).find((p) => p.x === plate.at);
          if (q && hot.includes(c.k)) pin(s, "finding", x(q.x), y(q.y));
        }
      }
    } else if (named.length && !crest) {
      const ends = named.map((c) => {
          const e = place(c, "end")!;
          return [x(e.x), y(e.y)] as P;
        }),
        rows = named.map(nameRow),
        gaps = rows.map((q) => q.length * z * LEAD + 5),
        at = spread(
          ends.map((q) => q[1]),
          gaps,
          top + gaps[0]! / 2 - 6,
          foot + 4 - gaps.at(-1)! / 2,
        );
      named.forEach((c, k) => {
        const X0 = right + 12;
        if (Math.abs(at[k]! - ends[k]![1]) > 7 || ends[k]![0] < right - 12)
          s.line("groups>marks", `M${r1(ends[k]![0] + 4)} ${r1(ends[k]![1])}L${r1(X0 - 4)} ${r1(at[k]!)}`, "gx-lead");
        beside(
          s,
          "groups>marks",
          rows[k]!.map((text) => ({ text, weight: hot.includes(c.k) ? ("b" as const) : ("r" as const) })),
          X0,
          at[k]!,
        );
      });
    }
    const plot: Box = { x: left + 4, y: over - 2, w: Math.max(right, s.w - EDGE) - left - 4, h: foot - over - 2 },
      inset = s.words ? cramped(g, F) : null,
      rings = F.filter((q) => q !== inset?.q);
    for (const q of rings) if (!(set(g, "now", "") && q.kind === "at")) pin(s, "finding", x(q.x), y(q.y));
    // The words of the marked points before the limit's name: they have one place each, and a line has many.
    if (l) {
      s.room.line([left, y(l.v)], [right, y(l.v)], 1.5, true);
    }
    // Two numbers at one place are told apart by where they stand: the higher one's over it, the lower one's under it.
    const paired = (q: Found): boolean => set(g, "now", "") !== "" && q.kind === "at",
      lead1 = (q: Found): boolean => paired(q) && q.at === F.find((p) => p.kind === "at")?.at,
      under1 = (q: Found): boolean => paired(q) && F.some((p) => p !== q && p.kind === "at" && p.at === q.at && p.y > q.y);
    for (const q of rings) {
      if (ended && q.kind === "at") continue;
      const at = { x: x(q.x), y: y(q.y), r: 7 },
        up: [number, number] =
          q.kind === "min" || q.kind === "dip" || q.kind === "end" || under1(q)
            ? [0, 1]
            : q.kind === "max" || q.kind === "top" || paired(q)
              ? [0, -1]
              : [0.7, 0.7],
        box = s.callout(
          "finding",
          told(s, onIt(g, q), paired(q) ? "" : g.brief ? short(q.words) : q.words, set(g, "now", "") ? lead1(q) : loud(q)),
          at,
          plot,
          {
            far: 120,
            near: 4,
            prefer: up,
            only: true,
          },
        );
      if (!box && s.words)
        under(
          s,
          /^of /.test(q.words)
            ? `${sayPin(g, q)} ${q.words}.`
            : `${cap(paired(q) ? `${C.find((c) => c.k === q.of)?.name ?? ""}, ${q.words}` : q.words)}: ${sayPin(g, q)}`,
        );
    }
    // "Fell from 21.6 to 17.3": an end, a top or a low that the title gives, where no reading is marked.
    if (s.words)
      for (const c of C.slice(0, 20))
        for (const [key, kind] of [
          ["most", "max"],
          ["least", "min"],
          ["last", "end"],
        ] as const) {
          const q = inTitle(g, `${key}:${c.k}`) ? place(c, kind) : null;
          if (!q || F.some((p) => p.of === c.k && p.x === q.x && p.y === q.y)) continue;
          const text = say(q.y, g.col("y")?.dp ?? 0, uy);
          if (
            !near(s, "finding", "", { x: x(q.x), y: y(q.y), r: 5 }, plot, {
              big: text,
              far: 70,
              prefer: kind === "max" ? [0, -1] : kind === "min" ? [0, 1] : [-0.3, falls1(c) ? -1 : 1],
            }) &&
            !near(s, "finding", text, { x: x(q.x), y: y(q.y), r: 5 }, plot, { bold: true, far: 110 })
          )
            under(s, `${many ? `${c.name}, ` : ""}${kind === "max" ? "highest" : kind === "min" ? "lowest" : "at the end"}: ${text}`);
        }
    {
      const lit = new Set(set<number[]>(g, "lit", []));
      if (lit.size)
        specks(
          s,
          "finding",
          "strong",
          C.flatMap((c) => c.rows.flatMap((i, k): P[] => (lit.has(i) ? [[x(c.X[k]!), y(c.Y[k]!)]] : []))),
          Math.max(3.4, rad * 1.7),
        );
    }
    {
      const h = halves(g),
        dp = shownDp(g);
      if (h.length) under(s, `Average before and after: ${h.map((q) => `${low(q.c.name)} ${number(q.a, dp)} and ${number(q.b, dp)}`).join("; ")}`);
    }
    if (spot(g) && told2) {
      const v = x(spot(g)!.v),
        T1 = [{ text: spotSaid(g), weight: "b" as const }],
        w = s.size(T1).w,
        X0 = Math.max(left, Math.min(s.w - EDGE - w, v - w / 2));
      s.line("guides", `M${r1(v)} ${r1(top - 2)}V${r1(foot)}`, "gx-dots");
      s.write("guides", T1, X0, top - 24, "start", { halo: true });
    } else if (spot(g)) {
      const v = x(spot(g)!.v);
      s.line("guides", `M${r1(v)} ${r1(top)}V${r1(foot)}`, "gx-dots");
      s.room.line([v, top], [v, foot], 1.5, true);
      // Its name stands beside it, at whichever height is clear of the curve.
      const size = s.size([{ text: spotSaid(g), weight: "b" }]),
        tries = [0.9, 0.75, 0.6, 0.45, 0.3, 0.15, 0.02].flatMap((q) =>
          [v + 7, v - 7 - size.w].map((X) => ({ x: X, y: top + (foot - top - size.h) * q, w: size.w, h: size.h })),
        ),
        box = tries.find((b) => b.x > left && b.x + b.w < right && s.room.clear(b) && s.room.free(b));
      if (box) s.write("guides", [{ text: spotSaid(g), weight: "b" }], box.x, box.y, "start", { halo: true });
    }
    if (inset)
      closeUp(s, g, inset, { x: left + 14, y: top + 18, w: right - left - 22, h: foot - top - 30 }, [x(inset.q.x), y(inset.q.y)], loud(inset.q));
    if (l) {
      s.line("guides", `M${r1(left)} ${r1(y(l.v))}H${r1(right)}`, "gx-dots");
      const pts = Array.from({ length: 40 }, (_, k): P => [left + ((right - left) * (k + 1)) / 41, y(l.v)]);
      s.lineName(limitSaid(g), pts, plot);
    }
    const marks: { x: number; y: number; k: number; shade: "strong" | "soft" | "quiet" }[] = [],
      hits = new Set<number>();
    for (const c of sorted)
      c.rows.forEach((i, k) => {
        marks.push({
          x: x(c.X[k]!) + (beside1?.get(i) ?? 0),
          y: y(c.Y[k]!),
          k: i,
          shade: strongOf(g).includes(c.k) || !many ? "strong" : grey.has(c.k) ? "quiet" : "soft",
        });
        hits.add(i);
      });
    answers(
      s,
      f,
      g,
      marks,
      F.map((q) => q.i).filter((i) => hits.has(i)),
    );
    if (set(g, "bar", false) && F.some((q) => q.kind === "proof"))
      under(s, "The metal starts to give where the thin line meets the curve: the thin line is the straight part, moved along by 0.2%", true);
    if (!many && y0 > 0 && y0 > (y1 - y0) * 0.05)
      under(s, `The upright scale starts at ${say(yt[0]!.v, yt[0]!.text.split(".")[1]?.length ?? 0, uy)}, not zero`, true);
  },
  tile(f, s, g) {
    const C = curvesOf(g),
      F = foundOf(g),
      hot = strongOf(g),
      grey = asideOf(g),
      many = C.length > 1,
      H = s.tall ?? s.w * 0.75,
      l = limit(g),
      { y0, y1 } = high(g, l),
      pad = 9,
      x = along(s, g, pad, s.w - pad).x,
      y = scale(y0, y1, H - pad, pad + 4),
      marks: { x: number; y: number; k: number; shade: "strong" | "soft" | "quiet" }[] = [];
    s.h = H;
    for (const c of [...C].sort((a, b) => Number(hot.includes(a.k)) - Number(hot.includes(b.k)))) {
      const on = hot.includes(c.k) || !many,
        T = through(c),
        n = T.length,
        S = swept(g, F, c),
        pts = S
          ? S.map((q): P => [x(q[0]), y(q[1])])
          : n > 700
            ? binned(
                T.map((q): P => [x(q.x), y(q.y)]),
                2.5,
                0.5,
              )
            : thinned(
                T.map((q): P => [x(q.x), y(q.y)]),
                n > 200 ? 4 : 0.5,
                0.4,
              ),
        shade = on ? ("strong" as const) : grey.has(c.k) ? ("quiet" as const) : ("soft" as const);
      fine(s, on ? "finding" : "marks", shade, joined(pts), on ? 2.6 : 1.6);
      if (T.length <= 60)
        specks(
          s,
          on ? "finding" : "marks",
          shade,
          T.map((q): P => [x(q.x), y(q.y)]),
          on ? 3.2 : 2.2,
        );
      T.forEach((q) => marks.push({ x: x(q.x), y: y(q.y), k: q.i, shade }));
    }
    if (spot(g)) s.line("guides", `M${r1(x(spot(g)!.v))} ${pad}V${r1(H - pad)}`, "gx-dots");
    if (l) s.line("guides", `M${pad} ${r1(y(l.v))}H${r1(s.w - pad)}`, "gx-dots");
    for (const q of F.slice(0, 3)) pin(s, "finding", x(q.x), y(q.y), 5.5);
    const own = new Set(marks.map((q) => q.k));
    answers(
      s,
      f,
      g,
      marks,
      F.map((q) => q.i).filter((i) => own.has(i)),
    );
  },
  count(g, brief) {
    const C = curvesOf(g),
      n = C.reduce((a, c) => a + c.rows.length, 0),
      bar = set(g, "bar", false),
      all = set(g, "total", 0),
      many = C.length > 6 ? ` ${C.length} curves, the finding's named.` : "",
      dots = `${number(n, 0)}${all ? ` of ${number(all, 0)}` : ""} ${set(g, "runs", false) ? (g.r.names.rows ?? "readings") : "readings"}, one dot each`;
    const joins = C.some((c) => through(c).length < c.rows.length * 0.5)
      ? ` ${C.length > 1 ? "Lines join" : "The line joins"} the ${set(g, "mid", false) ? "medians" : "averages"}.`
      : "";
    const one1 = set<string>(g, "dots", ""),
      lit = set<number[]>(g, "lit", []);
    if (one1)
      return `${lit.length ? `The ${number(lit.length, 0)} bold dots (${set<string>(g, "litSaid", "")}) hold ${say(litShare(g), 0, "%")} of the ${set<string>(g, "of", "")}` : `Each dot is ${one1}`}.`;
    if (brief) return `${dots}.${joins || many}`;
    return C.length > 1
      ? `${dots}${C.length > 6 ? `, on ${C.length} curves` : ""}.${joins || (g.r.names.name ? ` Each curve is one ${low(g.name("name"))}.` : "")}`
      : `${dots}${bar ? ", from the first pull to the break" : ""}.${joins}`;
  },
  speak(g) {
    const C = curvesOf(g),
      F = foundOf(g),
      z = cramped(g, F),
      l = limit(g),
      pins = F.map(
        (q) =>
          `${set(g, "now", "") && q.kind === "at" ? `${C.find((c) => c.k === q.of)?.name ?? ""} ` : ""}${q.words}, ${say(q.axis === "x" ? q.x : q.y, q.dp, unitOf(g, q.axis))}`,
      ),
      ends = C.slice(0, 6).map((c) => {
        const a = place(c, "max")!,
          b = place(c, "end")!;
        return `${C.length > 1 ? `${c.name}: ` : ""}highest ${say(a.y, tidy(g, "y"), unitOf(g, "y"))} at ${atX(g, a.x, tidyAt(g, a.x))}, last ${say(b.y, tidy(g, "y"), unitOf(g, "y"))} at ${atX(g, b.x, tidyAt(g, b.x))}`;
      });
    return `${cap(inWords(g, "y"))} along ${inWords(g, "x")}, ${number(
      C.reduce((n, c) => n + c.rows.length, 0),
      0,
    )} readings. ${[...pins, ...ends].map(cap).join("; ")}${l ? `; ${limitSaid(g)}` : ""}${spot(g) ? `; a line at ${spotSaid(g)}` : ""}.${z ? ` ${closeSaid(g, z)} is drawn again, close up.` : ""}`;
  },
  table(g) {
    const C = curvesOf(g),
      F = foundOf(g),
      l = limit(g),
      many = C.length > 1,
      dy = tidy(g, "y"),
      row = (name: string, x: number, y: number, c?: Curve, px = tidyAt(g, x), py = dy): string[] => [
        name,
        ...(many ? [c?.name ?? ""] : []),
        atX(g, x, px),
        say(y, py, unitOf(g, "y")),
      ],
      total = C.reduce((n, c) => n + c.rows.length, 0),
      all = total <= 60;
    const pins = F.map((q) =>
        row(
          cap(q.words),
          q.x,
          q.y,
          C.find((c) => c.k === q.of),
          q.axis === "x" ? q.dp : tidyAt(g, q.x),
          q.axis === "y" ? q.dp : dy,
        ),
      ),
      own = all
        ? C.flatMap((c) => c.rows.map((_, k) => row(`Reading ${k + 1}`, c.X[k]!, c.Y[k]!, c, g.col("x")?.dp ?? 0, g.col("y")?.dp ?? 0)))
        : C.flatMap((c) => {
            const T = through(c);
            return [0, 0.25, 0.5, 0.75, 1]
              .map((q) => {
                const p = T[Math.round(q * (T.length - 1))]!;
                return row(
                  q === 0
                    ? "First reading"
                    : q === 1
                      ? "Last reading"
                      : q === 0.5
                        ? "Half way through"
                        : q < 0.5
                          ? "A quarter through"
                          : "Three quarters through",
                  p.x,
                  p.y,
                  c,
                );
              })
              .concat([row("Highest", place(c, "max")!.x, place(c, "max")!.y, c)]);
          });
    return {
      heads: ["", ...(many ? [g.name("name") || "Curve"] : []), g.name("x"), g.name("y")],
      rows: [
        ...pins,
        ...own,
        ...(l ? [[limitSaid(g).replace(/^./, (q) => q.toUpperCase()), ...(many ? [""] : []), "", say(l.v, l.dp, unitOf(g, "y"))]] : []),
      ],
    };
  },
  press(g, k) {
    const X = g.val("x")[k]!,
      Y = g.val("y")[k]!,
      q = foundOf(g).find((p) => p.i === k),
      many = curvesOf(g).length > 1;
    return {
      title: many ? word(g, "name", k) : q ? cap(q.words) : `${cap(inWords(g, "y"))} ${say(Y, tidy(g, "y"), unitOf(g, "y"))}`,
      rows: [
        { shade: "strong", text: `${cap(inWords(g, "y"))} ${say(Y, g.col("y")?.dp ?? 0, unitOf(g, "y"))}` },
        { text: set(g, "months", false) ? monthSaid(X) : `${cap(inWords(g, "x"))} ${say(X, g.col("x")?.dp ?? 0, unitOf(g, "x"))}` },
        ...(many && q ? [{ text: cap(q.words) }] : []),
      ],
    };
  },
  own(g) {
    const C = curvesOf(g),
      F = foundOf(g),
      hot = leadOf(g),
      c = C.find((q) => hot.includes(q.k)) ?? C[0]!,
      q = F.find((p) => p.axis === "y" && p.of === c.k) ?? F[0],
      a = place(c, "max")!,
      ny = cap(inWords(g, "y")),
      l = limit(g),
      who = C.length > 1 ? c.name : "";
    // "Yes peaked at 46" is about nothing. A curve called yes or no can't be what a title is about, so the title says what the picture's highest reading was.
    if (/^(?:y|yes|n|no|true|false)$/i.test(who.trim()))
      return `The highest ${inWords(g, "y")} was ${say(Math.max(...C.map((p) => place(p, "max")!.y)), tidy(g, "y"), unitOf(g, "y"))}`;
    if (q?.kind === "proof")
      return `It started to give at ${sayPin(g, q)}${l && !l.most ? (valueOf(q) >= l.v ? `, over the ${say(l.v, l.dp, unitOf(g, "y"))} needed` : `, short of the ${say(l.v, l.dp, unitOf(g, "y"))} needed`) : ""}`;
    if (q?.kind === "half") return `${who || ny} was half way at ${sayPin(g, q)}`;
    if (q?.kind === "steep") return `${ny} jumped at ${sayPin(g, q)}`;
    // A curve at its highest where it starts, or where it stops, has no peak: it went from one end to the other.
    const T = [...through(c)].sort((p, q) => p.x - q.x),
      [s, e] = [T[0]!, T.at(-1)!],
      span = Math.max(...T.map((p) => p.y)) - Math.min(...T.map((p) => p.y)),
      at = (p: { y: number }) => say(p.y, tidy(g, "y"), unitOf(g, "y"));
    if (T.length > 2 && Math.abs(s.y - e.y) > span * 0.8 && at(s) !== at(e))
      return `${who || ny} ${e.y > s.y ? "rose" : "fell"} from ${at(s)} to ${at(e)}`;
    return `${who || ny} peaked at ${at(a)}`;
  },
  means(g, a) {
    const C = curvesOf(g),
      t = a.title ?? titleOf(g),
      l = limit(g),
      F = foundOf(g);
    if (C.reduce((n, c) => n + c.rows.length, 0) < 8)
      return [{ rule: "M7", what: "too few readings for a curve", ask: "Do you have a file with every reading along the curve?" }];
    const passes = /\b(?:strong enough|pass(?:es|ed)?|meets?|met|enough|clears?|above|over|beats?)\b/i.test(t),
      fails = /\b(?:not strong enough|fail(?:s|ed)?|short of|below|too weak|misses|isn['\u2019]t)\b/i.test(t),
      q = F.find((p) => p.kind === "proof") ?? F.find((p) => p.axis === "y");
    if (l && !l.most && q && passes && !fails && valueOf(q) < l.v)
      return [{ rule: "M11", what: `the title says it is enough, and ${say(valueOf(q), q.dp)} is under the ${say(l.v, l.dp)} needed` }];
    if (l && !l.most && q && fails && !passes && valueOf(q) >= l.v)
      return [{ rule: "M11", what: `the title says it falls short, and ${say(valueOf(q), q.dp)} is over the ${say(l.v, l.dp)} needed` }];
    return [];
  },
};

/** The curves the title is about, by their place in the file. One alone is always the finding's. */
/** The two curves a title sets against each other, where their names at the far end would mislead. */
function duoOf(g: Graph, named: readonly Curve[], F: readonly Found[], high1: number): [Named, Named] | null {
  if (named.length < 2 || named.length > 4 || F.some((q) => q.kind !== "end") || g.r.set?.spotSaid) return null;
  const held = castOf(g),
    N = namedOf(g),
    of = (k: number) => N.find((c) => c.k === k)!,
    two: [Named, Named] | null = held ? [of(held.first), of(held.second)] : N.length === 2 ? [N[0]!, N[1]!] : null;
  return two && turnedRound(two[0], two[1], high1 * 0.055) ? two : null;
}
/** Where the curves leave no name room beside them, the names stand over the picture in the order the curves have where the two are furthest apart, each with a piece of its own line. Where the title says one came out higher or lower, each has its own number there. */
function plateOf(
  s: Scene,
  g: Graph,
  named: readonly Curve[],
  two: readonly [Named, Named],
): { tall: number; at: number | null; write: (y: number) => void } | null {
  const v = widest(two[0], two[1]),
    N = namedOf(g),
    read = (k: number) => N.find((c) => c.k === k)!.at.find((q) => q.x === v)?.y,
    level = /\b(?:than|above|below|higher|lower)\b/i.test(titleOf(g)) && named.every((c) => read(c.k) !== undefined),
    hot = leadOf(g),
    grey = asideOf(g),
    dp = shownDp(g),
    z = s.tag,
    big = s.phone ? 19 : 22,
    wide = 16,
    cells = [...named]
      .sort((a, b) => (read(b.k) ?? 0) - (read(a.k) ?? 0))
      .map((c) => {
        const on = hot.includes(c.k),
          name = g.brief ? short(c.name) : c.name,
          num = level ? say(read(c.k)!, dp) : "",
          w0 = on ? ("b" as const) : ("r" as const);
        return { c, on, name, num, w0, w: Math.max(wide + s.m(name, z, w0), num ? wide + s.m(num, on ? big : z, on ? "f" : "r") : 0) + 1 };
      }),
    gap = s.phone ? 14 : 26,
    rows: (typeof cells)[] = [[]];
  let x0 = 0;
  for (const q of cells) {
    if (x0 && x0 + q.w > s.w - EDGE) {
      rows.push([]);
      x0 = 0;
    }
    rows.at(-1)!.push(q);
    x0 += q.w + gap;
  }
  const said = level ? `${set(g, "mid", false) ? "medians" : "averages"} at ${atX(g, v, tidyAt(g, v))}` : "",
    lastW = rows.at(-1)!.reduce((n, q) => n + q.w + gap, 0),
    below = !!said && lastW + s.m(said, z, "r") > s.w - EDGE,
    one1 = z * LEAD + (level ? big * 1.12 : 0);
  if (rows.length > 3 || cells.some((q) => q.w > s.w - EDGE)) return null;
  return {
    tall: rows.length * (one1 + 6) + (below ? z * LEAD + 2 : 0) + 10,
    at: level ? v : null,
    write(y) {
      for (const [j, r] of rows.entries()) {
        let x1 = 0;
        const y1 = y + j * (one1 + 6);
        for (const q of r) {
          if (q.num)
            s.write(
              "groups>guides",
              [{ text: q.num, size: q.on ? big : z, weight: q.on ? "f" : "r" }],
              x1 + wide,
              q.on ? y1 : y1 + big * 1.12 - z * LEAD,
            );
          const y2 = y1 + (level ? big * 1.12 : 0);
          s.write("groups>marks", [{ text: q.name, weight: q.w0 }], x1 + wide, y2);
          s.line(
            "groups>marks",
            `M${r1(x1)} ${r1(y2 + z * 0.64)}h11`,
            `gx-run gx-s-${strongOf(g).includes(q.c.k) ? "strong" : grey.has(q.c.k) ? "quiet" : "soft"}`,
          );
          x1 += q.w + gap;
        }
      }
      if (said)
        s.write(
          "groups>guides",
          [{ text: said, tone: "muted" }],
          below ? 0 : lastW,
          below ? y + rows.length * (one1 + 6) - 2 : y + (rows.length - 1) * (one1 + 6) + one1 - z * LEAD,
        );
    },
  };
}
/** Each name by its own curve, near where the two stand furthest apart. Null where one of them has no clear place. In the order of `named`. */
function namesOnLines(
  s: Scene,
  g: Graph,
  named: readonly Curve[],
  rowsOf: (c: Curve) => string[],
  two: readonly [Named, Named],
  o: { left: number; top: number; right: number; y0: number; y1: number },
): Placed[] | null {
  const H = s.phone ? 236 : Math.min(330, (o.right - o.left) * 0.5),
    foot = o.top + H,
    y = scale(o.y0, o.y1, foot, o.top),
    { x } = along(s, g, o.left + 2, o.right - 4),
    hot = leadOf(g),
    C = curvesOf(g),
    order = [...named].sort((a, b) => Number(hot.includes(b.k)) - Number(hot.includes(a.k))),
    dots = C.flatMap((c) => c.rows.map((_, k): P => [x(c.X[k]!), y(c.Y[k]!)])),
    of = (c: Curve) => ({
      k: c.k,
      line: through(c).map((q): P => [x(q.x), y(q.y)]),
      ...(({ w, h }) => ({ w, h }))(s.size(rowsOf(c).map((text) => ({ text, weight: hot.includes(c.k) ? ("b" as const) : ("r" as const) })))),
    }),
    at = besideLines(
      order.map(of),
      dots,
      dots.length > 90 ? 1.9 : 3,
      { x: o.left + 4, y: o.top - 4, w: o.right - o.left - 6, h: H + 2 },
      x(widest(two[0], two[1])),
    );
  return at && named.map((c) => at.find((q) => q.k === c.k)!);
}
/** Three curves or more that peak one after another and end near the same height, such as seaweeds up a shore: their names go over the peaks, when each has room there. */
function crests(
  s: Scene,
  g: Graph,
  C: Curve[],
  left: number,
): { at: { c: Curve; rows: string[]; cx: number; /** Its row, from the bottom. */ up: number; px: number }[]; tall: number } | null {
  if (C.length < 3 || foundOf(g).some((q) => q.kind !== "end")) return null;
  const right = s.w - 8,
    x = along(s, g, left + 2, right - 4).x,
    all = C.flatMap((c) => c.Y),
    span = Math.max(...all) - Math.min(...all),
    ends = C.map((c) => place(c, "end")!.y).sort((a, b) => a - b),
    near = ends.filter((v, k) => ends.some((q, i) => i !== k && Math.abs(q - v) < span * 0.08)).length;
  if (near < C.length / 2) return null;
  const tops = C.map((c) => ({ c, px: x(place(c, "max")!.x) })).sort((a, b) => a.px - b.px),
    hot = leadOf(g);
  // In one row where there is room, or by turns in two, the upper ones with a thin line down to their peaks.
  for (const [max, steps, from] of [1, 2].flatMap((n) =>
    (s.phone ? [96, 80, 66, 54] : [150, 110, 84, 64]).flatMap((m) =>
      n < 2
        ? [[m, 1, 0]]
        : [
            [m, 2, 0],
            [m, 2, 1],
          ],
    ),
  ) as [number, number, number][]) {
    const edge = [left, left],
      at = tops.map(({ c, px }, k) => {
        const w0 = hot.includes(c.k) ? ("b" as const) : ("r" as const),
          rows = fitRows(s, g.brief ? short(c.name) : c.name, max, w0, 2),
          w = Math.max(...rows.map((q) => s.m(q, s.tag, w0))),
          cx = Math.min(right - w / 2, Math.max(left + w / 2 + (k ? 0 : 2), px)),
          up = (k + from) % steps,
          ok = w <= max && !rows.some((r) => r.endsWith("\u2026")) && cx - w / 2 >= edge[up]! && Math.abs(cx - px) <= w / 2 + 2;
        edge[up] = cx + w / 2 + 6;
        return { c, rows, cx, up, px, w, ok };
      });
    if (at.every((q) => q.ok && (!q.up || at.every((r) => r.up || Math.abs(r.cx - q.px) > r.w / 2 + 4))))
      return { at, tall: Math.max(...at.map((q) => q.rows.length)) * steps };
  }
  return null;
}
/** Which of them are drawn dark. Where the finding is about both of two curves, they would be one colour and nobody could tell whose dot is whose: the one the title says first is dark, and the other light. */
const namedOf = (g: Graph): Named[] => curvesOf(g).map((c) => ({ k: c.k, name: c.name, at: through(c) }));
const CAST = new WeakMap<Graph, { of: Cast | null }>();
const castOf = (g: Graph): Cast | null => {
  const had = CAST.get(g);
  if (had) return had.of;
  const ks = [...new Set(dark(g).map((i) => g.col("name")!.v![i]!))],
    of = ks.length === 2 && !set<number[]>(g, "lit", []).length ? cast(titleOf(g), namedOf(g), ks) : null;
  CAST.set(g, { of });
  return of;
};
const strongOf = (g: Graph): number[] => {
  const held = castOf(g);
  if (held) return [held.first];
  const hot = leadOf(g),
    C = curvesOf(g);
  if (C.length !== 2 || hot.length !== 2) return hot;
  const t = titleOf(g).toLowerCase(),
    at = (c: Curve) => {
      const n = t.indexOf(short(c.name).toLowerCase());
      return n < 0 ? Infinity : n;
    };
  return [at(C[1]!) < at(C[0]!) ? C[1]!.k : C[0]!.k];
};
const leadOf = (g: Graph): number[] => {
  const C = curvesOf(g);
  if (C.length < 2) return C.map((c) => c.k);
  const held = castOf(g);
  if (held) return [held.first, held.second];
  const rows = dark(g),
    ks = [...new Set(rows.map((i) => g.col("name")!.v![i]!))];
  return ks.length
    ? ks
    : /* Of a before and an after, the after. */ C.some((c) => c.name === set(g, "now", ""))
      ? C.filter((c) => c.name === set(g, "now", "")).map((c) => c.k)
      : /^(?:each|every|all|the \w+ (?:each|all))\b/i.test(titleOf(g))
        ? C.map((c) => c.k)
        : [C.reduce((a, b) => (Math.max(...b.Y) > Math.max(...a.Y) ? b : a)).k];
};
/** Decimals enough to read a scale's numbers by. */
const tidy = (g: Graph, part: "x" | "y"): number => {
  const c = curvesOf(g),
    v = c.flatMap((q) => (part === "x" ? q.X : q.Y)),
    big = v.reduce((a, b) => Math.max(a, Math.abs(b)), 0),
    own = g.col(part)?.dp ?? 0;
  return Math.min(own, big >= 100 ? 0 : big >= 10 ? 1 : big >= 1 ? 2 : 3);
};
/** The same along the bottom, where a scale that goes by times holds hundredths and hundreds both. */
const tidyAt = (g: Graph, v: number): number =>
  v === 0 ? 0 : set(g, "log", false) ? Math.min(g.col("x")?.dp ?? 0, v >= 100 || v === 0 ? 0 : v >= 10 ? 1 : v >= 1 ? 2 : 3) : tidy(g, "x");
/** The upright scale: from nothing where the readings come near it, and with the limit on it. */
function high(g: Graph, l: ReturnType<typeof limit>): { y0: number; y1: number; yt: { v: number; text: string }[] } {
  let lo = Infinity,
    hi = -Infinity;
  for (const c of curvesOf(g))
    for (const v of c.Y) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  if (l) {
    lo = Math.min(lo, l.v);
    hi = Math.max(hi, l.v);
  }
  if ((lo > 0 && lo < hi * 0.35) || (lo < 0 && lo > -hi * 0.02)) lo = 0;
  const [a, b] = nice(lo, hi, 4),
    t = ticks(a, b, 4);
  return {
    y0: a,
    y1: Math.max(hi + (hi - a) * 0.02, t.filter((q) => q.v <= hi + (hi - a) * 0.16).at(-1)!.v),
    yt: t.filter((q) => q.v <= hi + (hi - a) * 0.16),
  };
}
/** What runs along the bottom: by steps, by how many times more, or by a clock, and wavenumbers from high to low as they are always drawn. */
/** What the marked ones come to between them, where each step up the curve is one more of a list. */
/** Averages are given to a tenth, or finer where the readings are small. */
const shownDp = (g: Graph): number => {
  const H = halves(g),
    d = halfDp(g);
  return H.length === 2 ? enoughDp([H[0]!.a, H[0]!.b], [H[1]!.a, H[1]!.b], d) : d;
};
const halfDp = (g: Graph): number => {
  const m1 = Math.max(...curvesOf(g).flatMap((c) => c.Y.map(Math.abs)));
  return m1 >= 1000 ? 0 : m1 >= 10 ? 1 : 2;
};
const litShare = (g: Graph): number => {
  const X = g.val("x"),
    Y = g.val("y"),
    by = new Map(X.map((x, i) => [x, Y[i] ?? 0]));
  return set<number[]>(g, "lit", []).reduce((a, i) => a + (Y[i] ?? 0) - (by.get((X[i] ?? 0) - 1) ?? 0), 0);
};
function along(s: Scene, g: Graph, a: number, b: number): { x: ReturnType<typeof scale>; xt: { v: number; text: string }[]; name: string } {
  let lo = Infinity,
    hi = -Infinity,
    nil = false;
  for (const c of curvesOf(g))
    for (const v of c.X) {
      if (v <= 0 && set(g, "log", false)) {
        nil = true;
        continue;
      }
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  const unit = unitOf(g, "x"),
    n = s.phone ? 4 : 7,
    back = set(g, "back", false);
  if (set(g, "months", false)) {
    const by = [1, 2, 3, 6, 12, 24, 60, 120].find((q) => (hi - lo) / q <= n) ?? 240,
      xt: { v: number; text: string }[] = [];
    for (let v = Math.ceil(lo / by) * by; v <= hi; v += by) xt.push({ v, text: v % 12 ? monthSaid(v).slice(0, 3) : String(v / 12) });
    return { x: scale(lo, hi, a, b), xt, name: "" };
  }
  if (set(g, "log", false)) {
    /* No dose at all has a place of its own, a step to the left of the least. */ const none = lo / 4,
      x0 = scale(nil ? none * 0.85 : lo * 0.85, hi * 1.15, a, b, true);
    const own = set(g, "now", "") ? steps(curvesOf(g).flatMap((c) => c.X)) : null;
    if (own) return { x: x0, xt: stepTicks(own, x0, (t) => s.m(t, s.tag, "r")), name: g.title("x") };
    return {
      x: Object.assign((v: number) => x0(v > 0 ? v : none), x0),
      xt: [
        ...(nil ? [{ v: none, text: "0" }] : []),
        ...(Math.log10(hi / lo) > 4 ? decadeTicks(lo, hi).filter((t) => t.v >= lo * 0.8 && t.v <= hi * 1.2) : logTicks(lo * 0.85, hi * 1.15, n)),
      ],
      name: g.title("x"),
    };
  }
  if ((lo > 0 && lo < (hi - lo) * 0.12) || (lo < 0 && lo > -(hi - lo) * 0.01)) lo = Math.min(lo, 0);
  const c = clockOf(unit, hi - lo);
  if (c.by > 1) return { x: scale(lo, hi, a, b), xt: clockTicks(lo, hi, c, s.phone), name: "" };
  const all = ticks(lo, hi, n),
    gap = all.length > 1 ? all[1]!.v - all[0]!.v : 0,
    next = all.length ? all.at(-1)!.v + gap : hi;
  if (next - hi < (hi - lo) * 0.04) hi = next;
  const pc = unit === "%" || unit === "\u00b0";
  return {
    x: back ? scale(hi, lo, a, b) : scale(lo, hi, a, b),
    xt: ticks(lo, hi, n).map((t) => (pc ? { v: t.v, text: `${t.text}${unit}` } : t)),
    name: g.brief && set(g, "bar", false) ? "Stretch" : pc ? g.name("x") : g.title("x"),
  };
}

/** A marked point so near the start that the full picture can't show how the curve comes to it, and how far along its close-up runs. */
type Close = { q: Found; c: Curve; to: number };
function cramped(g: Graph, F: readonly Found[]): Close | null {
  if (set(g, "log", false) || set(g, "of", "")) return null;
  const all = curvesOf(g).flatMap((c) => [c.X.reduce((a, v) => Math.min(a, v), Infinity), c.X.reduce((a, v) => Math.max(a, v), -Infinity)]),
    wide = Math.max(...all) - Math.min(...all);
  for (const q of F) {
    if (q.kind === "max" || q.kind === "min" || q.kind === "end") continue;
    const c = curvesOf(g).find((o) => o.k === q.of)!,
      lo = c.X.reduce((a, v) => Math.min(a, v), Infinity);
    if (Math.abs(q.x - lo) > wide * 0.09) continue;
    // The point stands two fifths of the way across, which leaves room for its words after it, and the end is a round number.
    const raw = (q.x - lo) * 2.4,
      p = 10 ** Math.floor(Math.log10(raw || 1)),
      zero = lo < p * 0.05,
      to = (zero ? 0 : lo) + (Math.ceil(((zero ? raw + lo : raw) / p) * 2 - 0.2) / 2) * p;
    if (c.X.filter((v) => v <= to).length >= 12) return { q, c, to };
  }
  return null;
}
const closeSaid = (g: Graph, z: Close): string =>
  `The first ${say(z.to, Math.abs(z.to - Math.round(z.to)) < 1e-6 ? 0 : z.to < 0.1 ? 2 : 1, unitOf(g, "x"))}`;
function closeUp(s: Scene, g: Graph, near0: Close, within: Box, from: P, loud: boolean): void {
  const { q, c, to } = near0,
    b = clearing(
      s,
      within,
      s.phone
        ? [
            [196, 150],
            [180, 138],
            [172, 124],
            [164, 116],
          ]
        : [
            [300, 186],
            [276, 170],
            [256, 156],
            [236, 140],
            [210, 126],
          ],
      from,
    );
  if (!b) {
    s.room.hold({ x: from[0] - 6, y: from[1] - 6, w: 12, h: 12 }, "mark");
    pin(s, "finding", from[0], from[1]);
    near(s, "finding", q.words, { x: from[0], y: from[1], r: 7 }, { ...within, x: from[0] - 6 }, { big: onIt(g, q) });
    return;
  }
  const lo = c.X.reduce((a, v) => Math.min(a, v), 0);
  const z = tickSize(s),
    pts = c.X.map((v, k): P => [v, c.Y[k]!]).filter(([v]) => v <= to),
    y1 = Math.max(...pts.map((p) => p[1])),
    y0 = Math.min(0, ...pts.map((p) => p[1])),
    head = z * LEAD + 12,
    X = scale(lo, to, b.x + 14, b.x + b.w - 12),
    Y = scale(y0, y1, b.y + b.h - 12, b.y + head + 8);
  windowed(s, "guides", b);
  s.write("guides", [{ text: `${closeSaid(g, near0)}${g.brief ? "" : ", close up"}`, size: z, tone: "muted" }], b.x + 14, b.y + 9);
  // The dots of the close-up are held in a room of their own, so that its words keep clear of them and of nothing outside.
  specks(
    s,
    "guides",
    "strong",
    pts.map(([v, w]): P => [X(v), Y(w)]),
    s.phone ? 1.6 : 1.9,
  );
  const line1 = q.kind === "proof" ? straight(c.X, c.Y) : null;
  if (line1) {
    const x0 = q.at! - line1.a / line1.b,
      a: P = [X(x0), Y(0)],
      e: P = [X(q.x), Y(q.y)];
    s.line("finding", `M${r1(a[0])} ${r1(a[1])}L${r1(e[0])} ${r1(e[1])}`, "gx-lead");
    s.room.line(a, e, 2);
  }
  pin(s, "finding", X(q.x), Y(q.y));
  const words = told(s, onIt(g, q), q.words, loud)[0]!,
    size = s.size(words);
  if (X(q.x) + 5 + size.w < b.x + b.w - 6) s.write("finding", words, X(q.x) + 5, Y(q.y) + 11, "start", { halo: true });
  else
    s.callout(
      "finding",
      told(s, onIt(g, q), q.words, loud),
      { x: X(q.x), y: Y(q.y), r: 6 },
      { x: b.x + 6, y: b.y + head, w: b.w - 12, h: b.h - head - 4 },
      { far: 60, near: 3, prefer: [0.7, 0.7], only: true },
    );
  s.room.hold(b, "label");
}
