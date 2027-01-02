import { isAngle, dirOf, FEW, inside, pointOf, saysMost, settled, widthOf, wrapped, zones, type Zone } from "./clock-read";
import {
  answers,
  cap,
  dots,
  EDGE,
  fine,
  finish,
  fitRows,
  groups,
  has,
  kept,
  low,
  made,
  number,
  plural,
  r1,
  sayCol,
  set,
  squash,
  titleOf,
  under,
  word,
} from "./kit";
import type { Line } from "@/components/graphs/draw/scene";
import { written } from "../written";
import type { Col } from "../table";
import type { Fault, Form, Graph, Mark, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Planes and lines measured in rock, on an equal-area net: the lower half of a ball seen from above, north at the top. A plane is the dot where its own upright
 * would leave the ball, so a level bed is in the middle and an upright one at the rim, opposite the way it dips. A line is the dot it points at.
 * The rows hold `at`, the way it dips or plunges, and `dip`, how steeply; `set` is the group it was put in, where the file says.
 */
const rad = Math.PI / 180;
type V = [number, number, number];
/** East, north and down, for a line that goes down at `plunge` towards `trend`. */
export const vector = (trend: number, plunge: number): V => [
  Math.sin(trend * rad) * Math.cos(plunge * rad),
  Math.cos(trend * rad) * Math.cos(plunge * rad),
  Math.sin(plunge * rad),
];
export const lineOf = ([x, y, z]: V): { trend: number; plunge: number } => {
  const s = z < 0 ? -1 : 1,
    n = Math.hypot(x, y, z) || 1;
  return { trend: wrapped(Math.atan2(s * x, s * y) / rad, 360), plunge: Math.asin(Math.min(1, (s * z) / n)) / rad };
};
/** Where a line leaves the lower half, on a ring one across: equal areas of the ball take equal areas of the net. */
export const project = (trend: number, plunge: number): [number, number] => {
  const r = Math.SQRT2 * Math.sin(((90 - plunge) / 2) * rad);
  return [r * Math.sin(trend * rad), -r * Math.cos(trend * rad)];
};
/** The three ways the lines lie, the commonest first, each with its share: how a mean plane and a fold's axis are worked out. */
export function axes(l: readonly V[]): { v: V; share: number }[] {
  const A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => l.reduce((n, v) => n + v[i]! * v[j]!, 0) / Math.max(1, l.length))),
    E = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
  for (let turn = 0; turn < 60; turn++) {
    const [p, q] = (
      [
        [0, 1],
        [0, 2],
        [1, 2],
      ] as const
    ).reduce((a, b) => (Math.abs(A[b[0]]![b[1]]!) > Math.abs(A[a[0]]![a[1]]!) ? b : a));
    if (Math.abs(A[p]![q]!) < 1e-13) break;
    const th = 0.5 * Math.atan2(2 * A[p]![q]!, A[q]![q]! - A[p]![p]!),
      c = Math.cos(th),
      s = Math.sin(th);
    for (let k = 0; k < 3; k++) {
      const a = A[k]![p]!,
        b = A[k]![q]!;
      A[k]![p] = c * a - s * b;
      A[k]![q] = s * a + c * b;
    }
    for (let k = 0; k < 3; k++) {
      const a = A[p]![k]!,
        b = A[q]![k]!;
      A[p]![k] = c * a - s * b;
      A[q]![k] = s * a + c * b;
    }
    for (let k = 0; k < 3; k++) {
      const a = E[k]![p]!,
        b = E[k]![q]!;
      E[k]![p] = c * a - s * b;
      E[k]![q] = s * a + c * b;
    }
  }
  return [0, 1, 2].map((k) => ({ v: [E[0]![k]!, E[1]![k]!, E[2]![k]!] as V, share: A[k]![k]! })).sort((a, b) => b.share - a.share);
}

/* ---------------- reading a table ---------------- */

type Lie = { at: number; dip: number };
export type NetFound = {
  a: Col;
  d?: Col;
  side?: Col;
  lines: boolean;
  strike: boolean;
  /** Taken to dip to the right of the strike, since the file says nothing else. */ right: boolean;
  set?: Col;
};
const DIP = /\b(?:dip|plunge|inclination)\b/i,
  DIPWAY = /\bdip[ _-]?(?:dir\w*|azi\w*|bearing|towards|way)\b/i,
  STRIKE = /\bstrike\b/i,
  TREND = /\b(?:trend|plunge[ _](?:dir\w*|azi\w*|bearing)|azimuth|bearing)\b/i;
const steep = (raw: string): { dip: number; to: number | null } | null => {
  const m = /^(\d{1,2}(?:\.\d+)?)\s?\u00b0?\s*([NSEW]{1,3})?$/i.exec(raw.trim());
  return m && Number(m[1]) <= 90 ? { dip: Number(m[1]), to: m[2] ? (dirOf(m[2])?.at ?? null) : null } : null;
};
/** "045/30", "045/30 SE" and "30/120", by which half has three figures. */
const both = (raw: string): { at: number; dip: number; to: number | null } | null => {
  const m = /^([NS]\s?\d{1,2}\s?\u00b0?\s?[EW]|\d{1,3})\s?\u00b0?\s*[/,|\u2192-]\s*(\d{1,3})\s?\u00b0?\s*([NSEW]{1,3})?$/i.exec(raw.trim());
  if (!m) return null;
  const flip = /^\d{1,2}$/.test(m[1]!) && m[2]!.length === 3,
    a = dirOf(flip ? m[2]! : m[1]!)?.at,
    d = Number(flip ? m[1] : m[2]);
  return a === undefined || d > 90 ? null : { at: a, dip: d, to: m[3] ? (dirOf(m[3])?.at ?? null) : null };
};
/** Which way one row lies, or null for a gap. */
export function lieOf(f: NetFound, i: number): Lie | null {
  const p = f.d
    ? (() => {
        const a = dirOf(f.a.raw[i] ?? "")?.at,
          d = steep(f.d!.raw[i] ?? "");
        return a === undefined || !d ? null : { at: a, dip: d.dip, to: d.to ?? (f.side ? (dirOf(f.side.raw[i] ?? "")?.at ?? null) : null) };
      })()
    : both(f.a.raw[i] ?? "");
  if (!p) return null;
  if (!f.strike) return { at: p.at, dip: p.dip };
  const right = wrapped(p.at + 90, 360),
    left = wrapped(p.at - 90, 360),
    off = (a: number) => Math.abs(wrapped(a - p.to! + 180, 360) - 180);
  return { at: p.to === null || off(right) <= off(left) ? right : left, dip: p.dip };
}
const ROCK =
  /\b(?:dips?|dipp(?:ed|ing)|plung\w+|strikes?|stereonets?|stereograph\w*|folds?|folded|bedding|beds|joints?|limbs?|foliation|cleavage|lineations?|faults?|slickenlines?|poles?)\b/i;
const LAIN =
  /\b(?:dips?|strikes?|plunges?|trends?|bedding|beds?|cleavage|foliation|lineations?|orientations?|attitudes?|planes?|poles?|joints?|faults?|limbs?|S[012])\b/i;
export function findNet(t: Table, m: Material): NetFound | null {
  if (t.n < 6) return null;
  const text = m.wrote ?? m.text;
  if (!ROCK.test(text)) return null;
  const own = t.cols.filter((c) => !c.made && isAngle(c)),
    name = (c: Col) => `${c.name} ${c.say ?? ""}`.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2"),
    rows = kept(t),
    most = (c: Col, ok: (raw: string) => boolean) => {
      const l = rows.map((i) => (c.raw[i] ?? "").trim()).filter(Boolean);
      return l.length >= 6 && l.filter(ok).length >= l.length * 0.95;
    },
    away = (c: Col) => most(c, (r) => dirOf(r) !== null);
  const set1 = (skip: (Col | undefined)[]) =>
    own.find((c) => !skip.includes(c) && !c.num && c.levels && c.levels.length >= 2 && c.levels.length <= 8) ??
    own.find(
      (c) =>
        !skip.includes(c) &&
        /\b(?:set|group|limb|family)\b/i.test(name(c)) &&
        !!c.num &&
        new Set(rows.map((i) => c.raw[i]?.trim())).size <= 8 &&
        new Set(rows.map((i) => c.raw[i]?.trim())).size >= 2,
    );
  const to = own.find((c) => DIPWAY.test(name(c)) && away(c)),
    dip = own.find((c) => c !== to && !DIPWAY.test(name(c)) && DIP.test(name(c)) && most(c, (r) => steep(r) !== null)),
    strike = own.find((c) => STRIKE.test(name(c)) && away(c)),
    lines = !!dip && /\bplunge\b/i.test(name(dip)),
    trend = own.find((c) => c !== dip && TREND.test(name(c)) && away(c));
  if (dip) {
    const letters = !!strike && rows.some((i) => steep(dip.raw[i] ?? "")?.to !== null && steep(dip.raw[i] ?? "")),
      points = to && rows.every((i) => !to.raw[i]?.trim() || !/\d/.test(to.raw[i]!));
    if (lines) return trend ? { a: trend, d: dip, lines: true, strike: false, right: false, set: set1([trend, dip]) } : null;
    if (to && !(points && strike)) return { a: to, d: dip, lines: false, strike: false, right: false, set: set1([to, dip, strike]) };
    if (strike)
      return { a: strike, d: dip, ...(to ? { side: to } : {}), lines: false, strike: true, right: !letters && !to, set: set1([strike, dip, to]) };
  }
  // The two in one column: "045/30".
  const one = own.find(
    (c) =>
      most(c, (r) => both(r) !== null) &&
      (LAIN.test(name(c)) || most(c, (r) => /(?:^|\D)\d{3}(?:\D|$)|[NSEW]/i.test(r))) /* "9/49" is nine out of forty-nine */,
  );
  if (!one) return null;
  const n = name(one),
    about = `${n} ${text}`,
    line = /\b(?:plunge|trend|lineation)\b/i.test(n),
    isStrike =
      /\bstrike\b/i.test(n) ||
      (!line &&
        !DIPWAY.test(about) &&
        !/\bdip\s?\/\s?dip\b/i.test(about) &&
        (rows.some((i) => both(one.raw[i] ?? "")?.to !== null && both(one.raw[i] ?? "")) || /\bstrike\b/i.test(text)));
  return {
    a: one,
    lines: line,
    strike: isStrike,
    right: isStrike && !rows.some((i) => both(one.raw[i] ?? "")?.to !== null && both(one.raw[i] ?? "")),
    set: set1([one]),
  };
}

/* ---------------- the picture's own numbers ---------------- */

type Steep = { a: number; b: number; said: string; also: [number, number][] };
/** "Steeply", "gently", "more than 60°": how far over. */
function steeps(t: string): Steep | null {
  const over = /\b(?:more than|over|above|at least|steeper than)\s(\d{1,2})\s?(?:\u00b0|degrees)/i.exec(t),
    less = /\b(?:less than|under|below|at most|shallower than)\s(\d{1,2})\s?(?:\u00b0|degrees)/i.exec(t),
    two = /\bbetween (\d{1,2})\s?\u00b0? and (\d{1,2})\s?(?:\u00b0|degrees)/i.exec(t);
  if (over) return { a: Number(over[1]), b: 90, said: `at more than ${over[1]}\u00b0`, also: [] };
  if (less) return { a: 0, b: Number(less[1]), said: `at less than ${less[1]}\u00b0`, also: [] };
  if (two && Number(two[2]) <= 90) return { a: Number(two[1]), b: Number(two[2]), said: `at ${two[1]} to ${two[2]}\u00b0`, also: [] };
  if (/\b(?:vertical\w*|upright)\b/i.test(t))
    return {
      a: 75,
      b: 90,
      said: "nearly upright",
      also: [
        [80, 90],
        [70, 90],
      ],
    };
  if (/\bsteep(?:ly)?\b/i.test(t))
    return {
      a: 60,
      b: 90,
      said: "steeply",
      also: [
        [45, 90],
        [70, 90],
        [50, 90],
      ],
    };
  if (/\b(?:gentl[ey]\w*|shallow(?:ly)?|low[- ]angle)\b/i.test(t))
    return {
      a: 0,
      b: 30,
      said: "gently",
      also: [
        [0, 45],
        [0, 20],
        [0, 35],
      ],
    };
  if (/\b(?:flat(?:-lying)?|horizontal\w*|(?:near(?:ly)?|almost|close to) level)\b/i.test(t))
    return {
      a: 0,
      b: 10,
      said: "nearly level",
      also: [
        [0, 15],
        [0, 20],
      ],
    };
  return null;
}
type Row = { i: number; at: number; dip: number; set: string };
type Net = {
  rows: Row[];
  lines: boolean;
  who: string;
  one: string;
  sets: { name: string; rows: Row[]; at: number; dip: number }[];
  named: string[];
  zone: Zone | null;
  /** The title speaks of the strike and not of the dip. */ strike: boolean;
  tilt: Steep | null;
  fold: { trend: number; plunge: number; v: V } | null;
  lead: boolean;
  hot: (r: Row) => boolean;
  t: string;
};
const AVERAGE = /\b(?:on average|averag\w+|mean)\b/i,
  FOLD = /\b(?:folds?|folded|fold axis|hinge|syncline|anticline|plung\w+)\b/i,
  ANGLE = /\b(?:right angles?|perpendicular|at \d+\u00b0 to (?:each other|one another)|conjugate)\b/i,
  STEEPER = /\b(?:steeper|shallower|flatter|gentler|more steeply|more gently)\b/i;
const poleOf = (lines: boolean, r: Lie): V => (lines ? vector(r.at, r.dip) : vector(r.at + 180, 90 - r.dip));
/** The middle one of them: lines and uprights go both ways, so theirs is no ordinary average. */
const middleOf = (lines: boolean, l: readonly Lie[]): Lie => {
  const m = lineOf(axes(l.map((r) => poleOf(lines, r)))[0]!.v);
  return lines ? { at: m.trend, dip: m.plunge } : { at: wrapped(m.trend + 180, 360), dip: 90 - m.plunge };
};
const hit = (t: string, name: string): number => {
  const [, a, b] = /^([A-Za-z]+) (\w{1,2})$/.exec(name) ?? [],
    m = a
      ? new RegExp(`\\b${a}s? (?:\\w{1,2}(?:, and |, | and | or ))*${b}\\b`, "i").exec(t) /* "sets 1 and 2" */
      : new RegExp(
          `\\b${squash(name)
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            .replace(/ /g, "[ -]")}s?\\b`,
          "i",
        ).exec(t);
  return m ? m.index : -1;
};
const wayOf = (strike: boolean, r: Lie): number => (strike ? r.at - 90 : r.at),
  zoneOf = (t: string, strike: boolean): Zone | null =>
    zones(t.replace(/\bbetween \d{1,2}\s?\u00b0? and \d{1,2}\s?(?:\u00b0|degrees)/gi, ""), "compass", strike)[0] ?? null;
function netOf(g: Graph, /** By what was settled when it was made, whatever the title says. */ bare = false): Net {
  const lines = set(g, "lines", false),
    A = g.val("at"),
    D = g.val("dip"),
    rows = A.flatMap((at, i): Row[] =>
      at === null || D[i] === null || D[i] === undefined
        ? []
        : [{ i, at: wrapped(at, 360), dip: Math.max(0, Math.min(90, D[i]!)), set: word(g, "set", i) }],
    ),
    t = bare ? "" : titleOf(g),
    names = [...new Set(rows.map((r) => r.set).filter(Boolean))];
  const sets = names.map((name) => {
      const l = rows.filter((r) => r.set === name);
      return { name, rows: l, ...middleOf(lines, l) };
    }),
    said = names
      .map((n) => ({ n, at: hit(t, n) }))
      .filter((x) => x.at >= 0)
      .sort((a, b) => a.at - b.at)
      .map((x) => x.n),
    kept0 = set(g, "sets", [] as string[]).filter((n) => names.includes(n));
  const S = axes(rows.map((r) => poleOf(lines, r))),
    bent = !lines && rows.length >= 8 && set(g, "fold", false) && S[2]!.share < 0.1 && S[1]!.share > 0.08,
    foldSaid = bent && (t ? FOLD.test(t) && !said.length : set(g, "lead", false)),
    ends = set(g, "ends", [] as number[]),
    strike = t ? !lines && /\b(?:strikes?|striking|run|runs)\b/i.test(t) && !/\bdip/i.test(t) : set(g, "strike", false);
  const share = (l: Row[]) => (q: { a: number; b: number }) => ({
      of: l.length,
      n: l.filter((r) => inside(wayOf(strike, r), q, "compass", strike)).length,
    }),
    z1 = foldSaid ? null : zoneOf(t, strike),
    old = ends.length > 1 && set(g, "way", "") ? { a: ends[0]!, b: ends[1]!, said: set(g, "way", ""), at: 0, also: [], one: true as const } : null,
    z0 = !z1 ? null : old && old.said === z1.said ? old : settled(z1, share(rows), t),
    s1 = foldSaid ? null : steeps(t),
    tiltSaid = set(g, "tilt", ""),
    s0: Steep | null = s1 && s1.said === tiltSaid && ends.length > 3 ? { ...s1, a: ends[2]!, b: ends[3]! } : s1,
    own = !z0 && !s0 && !said.length && !foldSaid;
  const named = said.length ? said : own ? kept0 : [],
    zone = z0 ?? (own && !kept0.length ? old : null),
    tilt = s0 ?? (own && !kept0.length && tiltSaid && ends.length > 3 ? { a: ends[2]!, b: ends[3]!, said: tiltSaid, also: [] } : null),
    dark = ANGLE.test(t) ? named : named.slice(0, 1);
  return {
    rows,
    lines,
    who: g.r.names.rows || "planes",
    one: g.r.names.row || "plane",
    sets,
    named,
    zone,
    strike,
    tilt,
    fold: bent ? { ...lineOf(S[2]!.v), v: S[2]!.v } : null,
    lead: foldSaid || (own && set(g, "lead", false) && bent),
    t,
    hot: (r) =>
      foldSaid || (own && set(g, "lead", false) && bent)
        ? false
        : dark.length
          ? dark.includes(r.set)
          : (!zone || inside(wayOf(strike, r), zone, "compass", strike)) && (!tilt || (r.dip >= tilt.a && r.dip <= tilt.b)),
  };
}
const does = (q: Net): string => (q.strike ? "strike" : q.lines ? "plunge" : "dip"),
  to = (a: number): string => `to the ${pointOf(a)}`;
/** "dip steeply to the north-west". */
const told = (q: Net): string => {
  const z = q.zone;
  return [
    does(q),
    q.tilt?.said,
    z
      ? /^between/.test(z.said) || q.strike
        ? z.said
        : widthOf(z, "compass") <= 45
          ? `to the ${z.said}`
          : `between ${pointOf(z.a, 16)} and ${pointOf(z.b, 16)}`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
};
const hots = (q: Net): Row[] => q.rows.filter(q.hot);
const pc = (a: number, b: number): number => (b ? (100 * a) / b : 0);
/** How far one mean plane is from another. */
const between = (q: Net): number | null => {
  const [a, b] = q.named.map((n) => q.sets.find((s) => s.name === n)!);
  if (!a || !b) return null;
  const u = poleOf(q.lines, a),
    v = poleOf(q.lines, b);
  return Math.acos(Math.min(1, Math.abs(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) / rad;
};

/* ---------------- drawing ---------------- */

type Rect = { x: number; y: number; w: number; h: number };
type Laid = { R: number; r: number; pts: { x: number; y: number; k: number; hot: boolean; set: string }[] };
/** Each at its own place; those that would hide one another stand side by side, never more than two dots off. */
function lay(q: Net, R: number, fat: number): Laid {
  const pts = q.rows.map((x) => {
      const l = lineOf(poleOf(q.lines, x)),
        [a, b] = project(l.trend, l.plunge);
      return { x: a * R, y: b * R, a: a * R, b: b * R, k: x.i, hot: q.hot(x), set: x.set };
    }),
    near = 0.15 * R,
    thick =
      pts.length > 1500
        ? pts.length / 6
        : Math.max(1, ...pts.map((p) => pts.reduce((n, o) => n + (Math.hypot(p.x - o.x, p.y - o.y) < near ? 1 : 0), 0))),
    r = Math.max(1.5, Math.min(fat, near * Math.sqrt(0.75 / thick))); /* so small that where they lie thickest there is room for all of them */
  if (pts.length <= 700)
    for (let n = 0; n < 24; n++) {
      let moved = false;
      for (let i = 0; i < pts.length; i++)
        for (let j = 0; j < i; j++) {
          const p = pts[i]!,
            o = pts[j]!;
          let dx = p.x - o.x,
            dy = p.y - o.y;
          const gap = 2 * r + 0.8;
          if (Math.abs(dx) >= gap || Math.abs(dy) >= gap) continue;
          let d = Math.hypot(dx, dy);
          if (d >= gap) continue;
          if (d < 1e-6) {
            const a = i * 2.4;
            dx = Math.cos(a);
            dy = Math.sin(a);
            d = 1;
          }
          const by = (gap - (d === 1 && dx * dx + dy * dy < 1.001 ? 0 : d)) / 2 / d;
          p.x += dx * by;
          p.y += dy * by;
          o.x -= dx * by;
          o.y -= dy * by;
          moved = true;
        }
      for (const p of pts) {
        const d = Math.hypot(p.x - p.a, p.y - p.b),
          most = 4 * r;
        if (d > most) {
          p.x = p.a + ((p.x - p.a) * most) / d;
          p.y = p.b + ((p.y - p.b) * most) / d;
        }
        const e = Math.hypot(p.x, p.y);
        if (e > R) {
          p.x *= R / e;
          p.y *= R / e;
        }
      }
      if (!moved) break;
    }
  return { R, r, pts };
}
/** The curve a plane cuts on the net, from the upright to it. */
const curve = (v: V, R: number): [number, number][] => {
  const flat = Math.hypot(v[0], v[1]) || 1,
    a: V = Math.hypot(v[0], v[1]) < 1e-6 ? [1, 0, 0] : [v[1] / flat, -v[0] / flat, 0],
    c: V = [v[1] * a[2] - v[2] * a[1], v[2] * a[0] - v[0] * a[2], v[0] * a[1] - v[1] * a[0]],
    b = (c[2] < 0 ? c.map((x) => -x) : c) as V;
  return Array.from({ length: 61 }, (_, k) => {
    const w = (k / 60) * Math.PI,
      l = lineOf([0, 1, 2].map((i) => a[i]! * Math.cos(w) + b[i]! * Math.sin(w)) as V);
    /* at the rim a line is level and its two ends are the same line: keep the end the curve started from */ const [x, y] =
      k === 0 || k === 60 ? project(Math.atan2((k ? -1 : 1) * a[0], (k ? -1 : 1) * a[1]) / rad, 0) : project(l.trend, l.plunge);
    return [x * R, y * R];
  });
};
const drawn = (pts: [number, number][], cx: number, cy: number): string => `M${pts.map(([x, y]) => `${r1(cx + x)} ${r1(cy + y)}`).join("L")}`;
/** The clear place nearest to some dots: all inside the ring or all outside it, on no dot, no curve and no other words. */
function clear(
  D: Laid,
  size: { w: number; h: number },
  at: [number, number],
  own: { x: number; y: number }[],
  had: Rect[],
  line: [number, number][],
  x0: number,
  x1: number,
): Rect | null {
  let best: Rect | null = null,
    cost = Infinity;
  const far = D.R + 60,
    step = 7;
  for (let x = Math.max(x0, -far - size.w); x + size.w <= x1; x += step)
    for (let y = -far; y + size.h <= far; y += step) {
      const nx = Math.max(x, Math.min(0, x + size.w)),
        ny = Math.max(y, Math.min(0, y + size.h)),
        out = Math.hypot(nx, ny) >= D.R + 7,
        inn = Math.hypot(Math.max(Math.abs(x), Math.abs(x + size.w)), Math.max(Math.abs(y), Math.abs(y + size.h))) <= D.R - 6;
      if (!out && !inn) continue;
      const reach = (p: { x: number; y: number }) =>
          Math.hypot(p.x - Math.max(x, Math.min(p.x, x + size.w)), p.y - Math.max(y, Math.min(p.y, y + size.h))),
        c = Math.min(...own.map(reach)) * 1.6 + reach({ x: at[0], y: at[1] }) + (inn ? 0 : 6);
      if (c >= cost) continue;
      if (
        D.pts.some((p) => reach(p) < D.r + 6) ||
        line.some(([a, b]) => reach({ x: a, y: b }) < 7) ||
        had.some((h) => h.x < x + size.w + 8 && h.x + h.w > x - 8 && h.y < y + size.h + 6 && h.y + h.h > y - 6)
      )
        continue;
      best = { x, y, w: size.w, h: size.h };
      cost = c;
    }
  return best;
}
function ground(s: Scene, D: Laid, cx: number, cy: number): void {
  const R = D.R,
    circle = (r: number) =>
      `M${Array.from({ length: 91 }, (_, k) => `${r1(cx + Math.sin((k * Math.PI) / 45) * r)} ${r1(cy - Math.cos((k * Math.PI) / 45) * r)}`).join("L")}`;
  s.line("ground", circle(project(0, 60)[1] * -R) + circle(project(0, 30)[1] * -R), "gx-grid");
  s.line("ground", circle(R), "gx-axis");
  s.line(
    "ground",
    Array.from({ length: 12 }, (_, k) => {
      const a = k * 30 * rad,
        l = k % 3 ? 4 : 7;
      return `M${r1(cx + Math.sin(a) * R)} ${r1(cy - Math.cos(a) * R)}L${r1(cx + Math.sin(a) * (R + l))} ${r1(cy - Math.cos(a) * (R + l))}`;
    }).join(""),
    "gx-tick",
  );
  for (let k = 0; k < 48; k++) s.room.dot(cx + Math.sin((k * Math.PI) / 24) * R, cy - Math.cos((k * Math.PI) / 24) * R, 0.5);
}
function paint(s: Scene, g: Graph, q: Net, D: Laid, cx: number, cy: number): void {
  ground(s, D, cx, cy);
  const P = (hot: boolean) => D.pts.filter((p) => p.hot === hot).map((p): [number, number] => [cx + p.x, cy + p.y]);
  dots(s, "marks", "soft", P(false), D.r);
  dots(s, "finding", "strong", P(true), D.r);
  if (q.fold && q.lead) {
    fine(s, "guides>finding", "strong", drawn(curve(q.fold.v, D.R), cx, cy), s.words ? 2 : 1.6);
    const [x, y] = project(q.fold.trend, q.fold.plunge),
      a = cx + x * D.R,
      b = cy + y * D.R,
      k = s.words ? 9.5 : 7;
    s.add(
      "finding",
      `<path class="gx-strong gx-fill" d="M${r1(a)} ${r1(b - k)}L${r1(a + k)} ${r1(b)}L${r1(a)} ${r1(b + k)}L${r1(a - k)} ${r1(b)}Z"/>`,
    );
    s.room.dot(a, b, k);
  }
  const marks: Mark[] = D.pts.map((p) => ({ x: cx + p.x, y: cy + p.y, k: p.k, shade: p.hot ? "strong" : "soft" }));
  answers(
    s,
    net as Form /* only its `press` is asked */,
    g,
    marks,
    D.pts.filter((p) => p.hot).map((p) => p.k),
  );
}
const mean = (l: { x: number; y: number }[]): [number, number] => [
  l.reduce((n, p) => n + p.x, 0) / l.length,
  l.reduce((n, p) => n + p.y, 0) / l.length,
];
/** The dots that lie nearest each other: a set of upright planes stands at both ends of the ring, and its name goes to the larger end. */
const cluster = (l: { x: number; y: number }[], R: number) => {
  let best = l,
    n = 0;
  for (const p of l) {
    const k = l.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) < R * 0.45);
    if (k.length > n) {
      n = k.length;
      best = k;
    }
  }
  return best;
};
type Block = { lines: Line[]; pts: { x: number; y: number }[]; layer: "finding" | "groups" };
function blocks(s: Scene, q: Net, D: Laid): Block[] {
  const big = s.phone ? 21 : 25,
    rows = (t: string, muted = false): Line[] =>
      fitRows(s, t, s.phone ? 130 : 160, "r", 3).map((text) => ({ text, ...(muted ? { tone: "muted" as const } : {}) })),
    out: Block[] = [],
    H = D.pts.filter((p) => p.hot),
    l = hots(q),
    n = q.rows.length;
  if (q.fold && q.lead) {
    const [x, y] = project(q.fold.trend, q.fold.plunge);
    return [
      {
        lines: [{ text: `${number(q.fold.plunge)}\u00b0`, size: big, weight: "f" }, ...rows(`fold axis, plunging ${to(q.fold.trend)}`)],
        pts: [{ x: x * D.R, y: y * D.R }],
        layer: "finding",
      },
    ];
  }
  if (q.named.length) {
    const dark = q.named.filter((k) => q.rows.some((r) => r.set === k && q.hot(r)));
    for (const x of [...q.sets].sort((a, b) => Number(dark.includes(b.name)) - Number(dark.includes(a.name)) || b.rows.length - a.rows.length)) {
      const hot = dark.includes(x.name),
        pts = cluster(
          D.pts.filter((p) => p.set === x.name),
          D.R,
        );
      if (hot || out.length < 4)
        out.push({
          lines: hot
            ? [
                { text: cap(x.name), size: s.phone ? 17 : 19, weight: "f" },
                ...rows(`${number(x.rows.length)}, averaging ${number(x.dip)}\u00b0 ${to(x.at)}`),
              ]
            : [
                { text: cap(x.name), weight: "b" },
                { text: `${number(x.dip)}\u00b0 ${pointOf(x.at)}`, tone: "muted" },
              ],
          pts,
          layer: hot ? "finding" : "groups",
        });
    }
    return out;
  }
  const all = middleOf(q.lines, q.rows),
    mid = AVERAGE.test(q.t) && !q.tilt && written(q.t).some((w) => Math.abs(w.v - all.dip) <= 0.5);
  if (H.length)
    out.push({
      lines: mid
        ? [{ text: `${number(all.dip)}\u00b0`, size: big, weight: "f" }, ...rows(`average ${does(q)}, ${to(all.at)}`)]
        : [{ text: `${number(l.length)} of ${number(n)}`, size: big, weight: "f" }, ...rows(told(q))],
      pts: cluster(H, D.R),
      layer: "finding",
    });
  return out;
}

export function netOffers(f: NetFound, t: Table): Offer {
  return {
    form: "clock",
    table: t.id,
    parts: { at: f.a.name, ...(f.d ? { dip: f.d.name } : {}), ...(f.set ? { set: f.set.name } : {}) },
    set: { kind: "net" },
    says: `how each ${f.lines ? "line" : "plane"} lies in the rock, on a stereonet${f.set ? ", by set" : ""}`,
  };
}
export const net: Omit<Form, "id" | "offers" | "fromFile"> = {
  facts(g) {
    const q = netOf(g),
      l = hots(q),
      n = q.rows.length,
      v = does(q),
      out: Vouched[] = [],
      share = (key: string, k: number, says: string) => {
        out.push({ key, value: k, dp: 0, says, of: n, whole: "all" }, { key: `${key}%`, value: pc(k, n), dp: 1, unit: "%", says });
      };
    if (!n) return out;
    if (l.length) share("in", l.length, `${q.who} ${told(q)}`);
    out.push({ key: "all", value: n, dp: 0, says: `${q.who} in all altogether measured readings` });
    const all = middleOf(q.lines, q.rows),
      deg = (key: string, value: number, says: string) => out.push({ key, value, dp: 0, unit: "\u00b0", says });
    if (l.length) {
      const m = middleOf(q.lines, l);
      deg("dip", m.dip, `average mean ${v} ${told(q)}`);
      deg("way", m.at, `average mean direction ${v} towards`);
    }
    deg("dip0", all.dip, `average mean ${v} of all`);
    deg("way0", all.at, `average mean direction of all`);
    if (q.fold) {
      deg("plunge", q.fold.plunge, "fold axis plunges plunge hinge");
      deg("trend", q.fold.trend, "fold axis trends trend towards hinge");
    }
    const turn = between(q);
    if (turn !== null) deg("angle", turn, "angle between the two sets to each other");
    for (const x of q.sets) {
      share(`set:${x.name}`, x.rows.length, x.name);
      deg(`dip:${x.name}`, x.dip, `${x.name} average mean ${v}`);
      deg(`way:${x.name}`, x.at, `${x.name} average direction towards`);
    }
    if (q.tilt) {
      deg("from", q.tilt.a, "more than over above steeper between");
      deg("to", q.tilt.b, "less than under below shallower and");
    }
    for (let k = 0; k < 8; k++)
      share(`part:${pointOf(k * 45)}`, q.rows.filter((r) => Math.round(r.at / 45) % 8 === k).length, `${q.who} ${v} ${pointOf(k * 45)}`);
    return out;
  },
  draw(s, g) {
    page(s, g);
  },
  tile(s, g) {
    const H = s.tall ?? s.w * 0.75,
      R = Math.min(H, s.w) / 2 - 8,
      q = netOf(g);
    s.h = H;
    paint(s, g, q, lay(q, R, 5), s.w / 2, H / 2);
  },
  count(g, brief) {
    const q = netOf(g),
      an = `${/^[aeiou]/i.test(q.one) ? "an" : "a"} ${q.one}`;
    return `${brief ? "" : `${number(q.rows.length)} ${q.who}. `}Each dot is ${an}, ${q.lines ? "the way it points; level ones at the rim." : "opposite the way it slopes; upright ones at the rim."}`;
  },
  speak(g) {
    const q = netOf(g),
      l = hots(q),
      m = l.length ? middleOf(q.lines, l) : null,
      s = q.sets
        .filter(() => q.sets.length > 1)
        .map((x) => `${cap(x.name)}, ${number(x.rows.length)}, ${number(x.dip)}\u00b0 ${to(x.at)} on average`);
    return `${[...(q.fold && q.lead ? [`The fold axis worked out from ${number(q.rows.length)} ${q.who} plunges ${number(q.fold.plunge)}\u00b0 ${to(q.fold.trend)}, ${number(q.fold.trend)}\u00b0`] : []), ...(l.length ? [`${number(l.length)} of ${number(q.rows.length)} ${q.who} ${q.named.length ? "are picked out" : told(q)}`] : []), ...(m ? [`Those picked out ${does(q) === "strike" ? "dip" : does(q)} ${number(m.dip)}\u00b0 ${to(m.at)} on average`] : []), ...s].join(". ")}.`;
  },
  table(g) {
    const q = netOf(g),
      W = q.lines ? ["Plunge", "Trend"] : ["Dip", "Dips towards"],
      many = q.sets.length > 1;
    if (q.rows.length <= 60)
      return {
        heads: [cap(q.one), ...(many ? [g.name("set")] : []), ...W],
        rows: q.rows.map((r) => [
          word(g, "name", r.i) || number(r.i + 1),
          ...(many ? [cap(r.set)] : []),
          `${number(r.dip)}\u00b0`,
          `${number(r.at)}\u00b0, ${pointOf(r.at)}`,
        ]),
      };
    return many
      ? {
          heads: [g.name("set"), cap(q.who), `Average ${low(W[0]!)}`, W[1]!],
          rows: q.sets.map((x) => [cap(x.name), number(x.rows.length), `${number(x.dip)}\u00b0`, `${number(x.at)}\u00b0, ${pointOf(x.at)}`]),
        }
      : {
          heads: [W[1]!, cap(q.who), `Average ${low(W[0]!)}`],
          rows: Array.from({ length: 8 }, (_, k) => {
            const l = q.rows.filter((r) => Math.round(r.at / 45) % 8 === k);
            return [cap(pointOf(k * 45)), number(l.length), l.length ? `${number(middleOf(q.lines, l).dip)}\u00b0` : ""];
          }),
        };
  },
  press(g, k) {
    const q = netOf(g),
      r = q.rows.find((x) => x.i === k),
      shade: Shade = r && q.hot(r) ? "strong" : "soft";
    return {
      title: word(g, "name", k) || cap(q.one),
      rows: r
        ? [
            {
              shade,
              text: `${q.lines ? "Plunges" : "Dips"} ${number(r.dip, g.col("dip")?.dp ?? 0)}\u00b0 ${to(r.at)} (${number(r.at, g.col("at")?.dp ?? 0)}\u00b0)`,
            },
            ...(r.set ? [{ text: `${g.name("set")}: ${r.set}` }] : []),
          ]
        : [],
    };
  },
  own(g) {
    const q = netOf(g, true),
      l = hots(q);
    if (!q.rows.length) return `No ${q.who} to show`;
    if (q.fold && q.lead) return `The fold plunges ${number(q.fold.plunge)}\u00b0 ${to(q.fold.trend)}`;
    const x = q.sets.find((k) => k.name === (q.named[0] ?? set(g, "sets", [] as string[])[0]));
    if (x) return `${cap(x.name)} ${does(q)}s ${number(x.dip)}\u00b0 ${to(x.at)} on average`;
    return `${number(l.length)} of ${number(q.rows.length)} ${q.who} ${told(q)}`;
  },
  means(g, a) {
    return judge(g, a.title ?? titleOf(g));
  },
};
function page(s: Scene, g: Graph): void {
  const q = netOf(g),
    z = s.phone ? 14 : 15,
    pad = 27,
    R = s.phone ? Math.min(150, s.w / 2 - pad) : 185,
    D = lay(q, R, s.phone ? 4.6 : 5.6),
    line = q.fold && q.lead ? curve(q.fold.v, R) : [],
    pole = q.fold && q.lead ? [project(q.fold.trend, q.fold.plunge)].map(([x, y]) => [x * R, y * R] as [number, number]) : [],
    had: Rect[] = [
      ...pole.map(([x, y]) => ({ x: x - 12, y: y - 12, w: 24, h: 24 })),
      { x: -10, y: -R - 29, w: 20, h: 24 },
      { x: -10, y: R + 5, w: 20, h: 24 },
      { x: R + 7, y: -10, w: 22, h: 20 },
      { x: -R - 29, y: -10, w: 22, h: 20 },
    ];
  const B = (s.words ? blocks(s, q, D) : []).map((b) => {
    const size = s.size(b.lines),
      r = clear(D, size, mean(b.pts), b.pts, had, line, (s.phone ? 2 : 10) - s.w / 2, s.w / 2 - (s.phone ? EDGE : 10));
    if (r) had.push(r);
    return { ...b, r };
  });
  const top = Math.min(...had.map((r) => r.y)),
    low1 = Math.max(...had.map((r) => r.y + r.h)),
    cx = s.w / 2,
    cy = s.head + 4 - top;
  paint(s, g, q, D, cx, cy);
  s.h = cy + low1 + 6;
  if (s.words)
    for (const [k, [x, y]] of (
      [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ] as const
    ).entries())
      s.write(
        "ground",
        [{ text: "NESW"[k]!, size: z, tick: true, ...(k ? { tone: "muted" as const } : { weight: "b" as const }) }],
        cx + x * (R + 18),
        cy + y * (R + 18) - z * 0.62,
        "middle",
      );
  for (const b of B) {
    if (!b.r) {
      under(s, `${b.lines.map((l) => l.text).join(" ")}.`);
      continue;
    }
    const m = mean(b.pts)[0],
      mid = b.r.x + b.r.w / 2,
      how = mid < m - 24 ? ("end" as const) : mid > m + 24 ? ("start" as const) : ("middle" as const);
    s.write(b.layer, b.lines, cx + (how === "end" ? b.r.x + b.r.w : how === "start" ? b.r.x : mid), cy + b.r.y, how, { halo: true });
  }
  under(
    s,
    `This is a stereonet: the lower half of a ball seen from above, drawn so that equal areas stay equal. ${q.lines ? "Each dot is where the line would leave the ball." : "Each dot is where a line at right angles to the plane would leave the ball (its pole)."}`,
    true,
  );
  if (q.fold && q.lead) under(s, "The curve runs through the dots, and the fold's axis stands at right angles to it.", true);
  if (set(g, "right", false)) under(s, "Each plane was taken to dip to the right of its strike, since the table doesn't say which side.", true);
}

/* ---------------- whether the words are borne out ---------------- */

function judge(g: Graph, t: string): Fault[] {
  const q = netOf(g),
    fault = (what: string, rule: Fault["rule"] = "M11"): Fault[] => [{ rule, what }],
    n = q.rows.length,
    l = hots(q),
    v = does(q);
  if (n < 5) return [{ rule: "M7", what: "too few to stand on a net" }];
  const turn = (a: number, b: number) => Math.abs(wrapped(a - b + 180, 360) - 180),
    tiltOk = (d: number, st: Steep) => [[st.a, st.b] as [number, number], ...st.also].some(([a, b]) => d >= a - 0.5 && d <= b + 0.5),
    degs = written(t)
      .filter((w) => w.unit === "\u00b0" || /^\s?degrees/i.test(t.slice(w.end)))
      .map((w) => w.v);
  const angle = between(q);
  if (ANGLE.test(t)) {
    if (angle === null)
      return [
        {
          rule: "M5",
          what: "the title sets two sets against each other, and nothing says which is which",
          ask: "Which set does each plane belong to?",
        },
      ];
    if (/\b(?:right angles?|perpendicular)\b/i.test(t) && angle < 75)
      return fault(`the two sets are ${number(angle)}\u00b0 apart, which is no right angle`);
    return [];
  }
  if (!q.lines && FOLD.test(t) && !q.named.length) {
    if (!q.fold) return fault("the planes lie on no curve that would give a fold an axis");
    const z = zoneOf(t, false),
      st = steeps(t);
    if (z && turn(z.a + widthOf(z, "compass") / 2, q.fold.trend) > Math.max(30, widthOf(z, "compass") / 2))
      return fault(`the title has the fold plunge elsewhere than ${to(q.fold.trend)}`);
    if (st && !tiltOk(q.fold.plunge, st)) return fault(`the fold plunges ${number(q.fold.plunge)}\u00b0, which is not ${st.said}`);
    if (degs.length && !degs.some((d) => Math.abs(d - q.fold!.plunge) <= 2 || turn(d, q.fold!.trend) <= 3))
      return fault(`the fold's axis comes to ${number(q.fold.plunge)}\u00b0 towards ${number(q.fold.trend)}\u00b0`);
    return [];
  }
  if (STEEPER.test(t)) {
    const [a, b] = q.named.map((k) => q.sets.find((x) => x.name === k)!),
      up = /\b(?:steeper|more steeply)\b/i.test(t);
    if (!a) return fault("the title says which is steeper, and names no set", "M5");
    const rest = b ?? {
      dip: middleOf(
        q.lines,
        q.rows.filter((r) => r.set !== a.name),
      ).dip,
    };
    return (up ? a.dip > rest.dip + 1 : a.dip < rest.dip - 1)
      ? []
      : fault(`${a.name} ${v}s ${number(a.dip)}\u00b0 on average, against ${number(rest.dip)}\u00b0`);
  }
  if (q.named.length) {
    const x = q.sets.find((k) => k.name === q.named[0])!,
      z = zoneOf(t, q.strike),
      st = steeps(t);
    if (
      (z && !x.rows.some((r) => inside(wayOf(q.strike, r), z, "compass", q.strike))) ||
      (z &&
        turn(z.a + widthOf(z, "compass") / 2, wayOf(q.strike, x)) > 35 &&
        !(q.strike && turn(z.a + widthOf(z, "compass") / 2 + 180, wayOf(true, x)) <= 35))
    )
      return fault(`${x.name} ${v}s ${to(wayOf(q.strike, x))} on average`);
    if (st && !tiltOk(x.dip, st)) return fault(`${x.name} ${v}s ${number(x.dip)}\u00b0 on average, which is not ${st.said}`);
    return z || st || degs.length || /\b(?:set|group|limb|cluster|most|scatter|spread|plane|only|\d)/i.test(t)
      ? []
      : fault("the title says nothing of how they lie", "M5");
  }
  if (!q.zone && !q.tilt) return fault("the title says nothing of which way they lie, or how steeply", "M5");
  if (!/\b(?:dip|plung|strik|tilt|lean|slop|incline|run|steep|vertical|upright|horizontal|flat|gentl|shallow|towards|point)\w*/i.test(t))
    return fault("the title says nothing of how they lie", "M5");
  const part = l.length / n;
  if (!l.length && !FEW.test(t) && !/\b(?:no|none)\b/i.test(t)) return fault(`none of them ${told(q)}`);
  if (FEW.test(t) && part > 0.25) return fault(`the title says few, and ${number(100 * part)}% ${told(q)}`);
  if ((saysMost(t) || !/\d|\b(?:half|third|quarter|some|few|one|two|three|more)\b/i.test(t)) && !FEW.test(t) && part <= 0.5)
    return fault(`the title speaks for them all, and ${number(100 * part)}% ${told(q)}`);
  if (AVERAGE.test(t) && degs.length) {
    const all = middleOf(q.lines, q.rows),
      m = l.length ? middleOf(q.lines, l) : all;
    if (!degs.some((d) => Math.abs(d - all.dip) <= 1.5 || Math.abs(d - m.dip) <= 1.5 || turn(d, all.at) <= 3 || turn(d, m.at) <= 3))
      return fault(`on average they ${v} ${number(all.dip)}\u00b0 ${to(all.at)}`);
  }
  return [];
}

/* ---------------- taking the rows ---------------- */

export function buildNet(form: Form, f: NetFound, t: Table, given: Told, m: Material): ReturnType<Form["fromFile"]> {
  const text = m.wrote ?? m.text,
    all = kept(t),
    lies = all.map((i) => lieOf(f, i)),
    rows = all.filter((_, k) => lies[k]),
    lie = lies.filter((x): x is Lie => !!x),
    gone = all.length - rows.length;
  if (rows.length < 5) return { miss: "too few planes or lines with both their numbers" };
  const setName = f.set ? low(sayCol(t, f.set.name)) : "",
    level = (i: number) => {
      const c = f.set!,
        w = squash((c.levels && c.lv && has(c, i) ? c.levels[c.lv[i]!] : c.raw[i]) ?? "");
      return !w
        ? null
        : /^(?:\d+|[A-Za-z])$/.test(w)
          ? `${/^(?:set|group|limb|family)/.test(setName) ? setName.split(" ")[0] : /\bset\b/.test(setName) ? "set" : setName} ${w}`
          : w;
    },
    sets = f.set ? rows.map(level) : [],
    names0 = [...new Set(sets.filter((w): w is string => !!w))],
    rowsAre = squash(given.rowsAre || (t.rowName && !/^(?:row|id|n|no)$/i.test(t.rowName) ? plural(t.rowName, 2) : f.lines ? "lines" : "planes")),
    rowIs = squash(given.rowIs || (/s$/.test(rowsAre) ? rowsAre.slice(0, -1) : rowsAre));
  const id = t.cols.find(
      (c) =>
        !c.made &&
        c !== f.a &&
        c !== f.d &&
        c !== f.set &&
        (c.type === "label" || (c.type === "order" && !c.num)) &&
        new Set(rows.map((i) => c.raw[i])).size === rows.length &&
        rows.every((i) => (c.raw[i] ?? "").length < 14 && (c.raw[i] ?? "").trim()),
    ),
    dpA = f.d ? Math.min(1, f.a.num ? f.a.dp : 0) : 0,
    dpD = f.d ? Math.min(1, f.d.num ? f.d.dp : 0) : 0;
  const T = given.title,
    strike = !f.lines && /\b(?:strikes?|striking|run|runs)\b/i.test(T) && !/\bdip/i.test(T),
    L = lie.map((x, i): Row => ({ ...x, i, set: "" })),
    fits = (st: Steep): Steep => {
      const nums = written(T),
        of = L.length,
        n = (a: number, b: number) => L.filter((r) => r.dip >= a && r.dip <= b).length,
        ok = (a: number, b: number) =>
          (nums.some((w) => w.v === n(a, b) && w.unit !== "\u00b0") ? 4 : 0) + (!FEW.test(T) && n(a, b) > of / 2 ? 1 : 0);
      let best: [number, number] = [st.a, st.b],
        top = ok(...best);
      for (const p of st.also)
        if (ok(...p) > top) {
          best = p;
          top = ok(...p);
        }
      return { ...st, a: best[0], b: best[1] };
    };
  const fold = !f.lines && FOLD.test(`${T} ${text}`),
    S = axes(L.map((r) => poleOf(f.lines, r))),
    bent = fold && rows.length >= 8 && S[2]!.share < 0.1 && S[1]!.share > 0.08,
    z = zoneOf(T, strike),
    st0 = steeps(T),
    st = st0 ? fits(st0) : null,
    share = (q: { a: number; b: number }) => {
      const l = L.filter((r) => !st || (r.dip >= st.a && r.dip <= st.b));
      return { of: L.length, n: l.filter((r) => inside(wayOf(strike, r), q, "compass", strike)).length };
    };
  const named = names0.filter((n) => given.strong.some((x) => squash(x).toLowerCase() === n.toLowerCase()) || hit(T, n) >= 0),
    best = (): Zone => {
      let top = -1,
        w: Zone | null = null;
      for (let k = 0; k < 8; k++) {
        const n = L.filter((r) => inside(wayOf(strike, r), { a: wrapped(k * 45 - 45, 360), b: wrapped(k * 45 + 45, 360) }, "compass", strike)).length;
        if (n > top) {
          top = n;
          w = { a: wrapped(k * 45 - 45, 360), b: wrapped(k * 45 + 45, 360), said: pointOf(k * 45), at: 0, also: [], one: true };
        }
      }
      return w!;
    };
  const lead = bent && FOLD.test(`${T}${z || st || named.length ? "" : text}`),
    way0 = z ? settled(z, share, T) : null,
    meant = way0 ? share(way0).n : st ? L.filter((r) => r.dip >= st.a && r.dip <= st.b).length : 0,
    off =
      (!!z || !!st) &&
      !named.length &&
      !lead &&
      meant < L.length * 0.2 &&
      !FEW.test(T) /* so few that the title is wrong: what most of them do stands ready */,
    tilt = off ? null : st,
    way = off || (!z && !st && !named.length && !lead) ? best() : way0;
  const data = {
    rows: rows.length,
    cols: [
      made(
        "at",
        lie.map((x) => x.at),
        dpA,
        "\u00b0",
      ),
      made(
        "dip",
        lie.map((x) => x.dip),
        dpD,
        "\u00b0",
      ),
      ...(f.set && names0.length > 1 ? [groups("set", sets)] : []),
      ...(id && rows.length <= 400
        ? [
            groups(
              "name",
              rows.map((i) => squash(id.raw[i] ?? "")),
            ),
          ]
        : []),
    ],
  };
  return finish(
    form,
    {
      t,
      data,
      names: {
        at: f.lines ? "Trend" : "Dips towards",
        dip: f.lines ? "Plunge" : "Dip",
        ...(f.set && names0.length > 1 ? { set: cap(sayCol(t, f.set.name)), sets: names0.join(", ") } : {}),
        ...(id && rows.length <= 400 ? { name: cap(sayCol(t, id.name)) } : {}),
        row: rowIs,
        rows: rowsAre,
      },
      y: ["at", "dip"],
      by: f.set && names0.length > 1 ? "set" : "name",
      set: {
        kind: "net",
        ...(f.lines ? { lines: true } : {}),
        ends: way || tilt ? [way?.a ?? 0, way?.b ?? 0, ...(tilt ? [tilt.a, tilt.b] : [])] : [],
        ...(way ? { way: way.said } : {}),
        ...(tilt ? { tilt: tilt.said } : {}),
        ...(strike ? { strike: true } : {}),
        ...(named.length ? { sets: named } : {}),
        ...(bent ? { fold: true } : {}),
        ...(lead ? { lead: true } : {}),
        ...(f.right ? { right: true } : {}),
      },
      notes: gone ? [`${number(gone)} with a gap ${gone === 1 ? "is" : "are"} left out.`] : [],
    },
    given,
    text,
  );
}
