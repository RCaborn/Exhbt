import {
  average,
  CALM,
  dirOf,
  FEW,
  findRound,
  hourName,
  inside,
  monthName,
  saysMost,
  placeOf,
  pointOf,
  ROUND,
  settled,
  widthOf,
  wrapped,
  zones,
  zoneSaid,
  type Found,
  type Kind,
  type Zone,
} from "./clock-read";
import { buildNet, findNet, net, netOffers } from "./clock-net";
import { buildWheel, findWheel, wheel, wheelOffers } from "./clock-wheel";
import {
  answers,
  cap,
  colOf,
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
  headedOnce,
} from "./kit";
import type { Line } from "@/components/graphs/draw/scene";
import { written } from "../written";
import type { Col } from "../table";
import type { Fault, Form, Graph, Mark, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Directions, and anything else that comes round again: each case is a dot, stacked outward from a ring at the way it faces or the time it came. North, midnight
 * or January is at the top. `at` is the place on the round (degrees, hours, months), `n` how many a row stands for, `v` how hard the wind blew. `set.kind` is
 * which round it is, `set.ends` the stretch the title is about, for when a title names none.
 */
type Round = {
  kind: Kind;
  both: boolean;
  R: number;
  rows: { i: number; at: number; n: number; v: number | null }[];
  total: number;
  calm: number;
  who: string;
  one: string;
  verb: string;
  zones: Zone[];
  /** Only the winds of at least this much. */ over: number | null;
  avg: ReturnType<typeof average>;
  /** The write-up speaks of an average way. */ mean: boolean;
  /** The title does. */ lead: boolean;
};
const SPEED = /\b(?:knots|kts?|mph|m\/s|km\/h)(?![a-z])/i,
  AVERAGE = /\b(?:on average|averag\w+|mean|typical\w*)\b/i,
  OVER =
    /\b(?:over|above|more than|stronger than|at least|topp(?:ed|ing)|reach(?:ed|ing)?|exceed(?:ed|ing)?)\s(\d+(?:\.\d+)?)\s?(?:knots?|kts?|mph|m\/s|km\/h|metres (?:a|per) second)/i;
/** "Above 20 knots" leaves 20 out, and "at least 20" takes it in. */
const overIn = (t: string): number | undefined => {
  const m = OVER.exec(t);
  return m ? Number(m[1]) + (/^(?:at least|reach)/i.test(m[0]) ? 0 : 1e-6) : undefined;
};
const share = (rows: Round["rows"], kind: Kind, both: boolean) => {
  const of = rows.reduce((n, r) => n + r.n, 0);
  return (q: { a: number; b: number }) => ({ of, n: rows.reduce((n, r) => n + (inside(r.at, q, kind, both) ? r.n : 0), 0) });
};
/** What words say of the average, taken out of them before any stretch is looked for: "point north-east on average" speaks of one way, and of no eighth of the compass. */
function told(
  words: string,
  kind: Kind,
  both: boolean,
  rows: Round["rows"],
  /** Those settled on when the graph was made. An edit moves the counts, and never what the words were taken to mean. */ had: Zone[] = [],
): { zones: Zone[]; lead: boolean } {
  const all = zones(words, kind, both),
    S = share(rows, kind, both),
    avg = AVERAGE.exec(words);
  const by = avg ? all.filter((z) => z.one).sort((a, b) => Math.abs(a.at - avg.index) - Math.abs(b.at - avg.index))[0] : undefined;
  return {
    lead: !!avg,
    zones: ((l: Zone[]) =>
      had.length && l.length >= had.length && had.every((h, k) => h.said === l[k]!.said)
        ? l.slice(0, had.length).map((z, k) => ({ ...z, a: had[k]!.a, b: had[k]!.b }))
        : pair(l, S, words))(all.filter((z) => z !== by).slice(0, 2)),
  };
}
/** The first two stretches words speak of. Two directions set against each other are each as wide as the other. */
const pair = (l: Zone[], S: ReturnType<typeof share>, words: string): Zone[] => {
  const [a, b] = l;
  if (!a) return [];
  const x = settled(a, S, b && a.at < b.at && saysMost(words.slice(b.at)) && !saysMost(words.slice(0, b.at)) ? words.slice(0, b.at) : words);
  if (!b) return [x];
  const many =
      a.one && b.one
        ? /\b(\d+(?:\.\d+)?|twice|three|four|five|six|seven|eight|nine|ten) ?(?:times|\u00d7)?\b[^.]*\b(?:as|than)\b/i.exec(words)?.[1]
        : undefined,
    want =
      many === undefined
        ? NaN
        : /twice/i.test(many)
          ? 2
          : Number(many) || 1 + ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"].indexOf(many.toLowerCase()) + 1;
  // "Five times as many north as south" holds for one of the widths the words can have.
  if (want > 1)
    for (let k = -1; k < a.also.length; k++) {
      const p = k < 0 ? a : { ...a, a: a.also[k]![0], b: a.also[k]![1] },
        r = k < 0 ? b : { ...b, a: b.also[k]?.[0] ?? b.a, b: b.also[k]?.[1] ?? b.b },
        c = S(r).n;
      if (c && Math.abs(S(p).n / c - want) <= 0.5) return [p, r];
    }
  const k = a.one && b.one ? a.also.findIndex(([p, r]) => p === x.a && r === x.b) : -2;
  const y = k >= 0 && b.also[k] ? { ...b, a: b.also[k]![0], b: b.also[k]![1] } : k === -1 ? b : settled(b, S, words);
  return y.a === x.a && y.b === x.b ? [y] /* Said twice, in two ways. */ : [x, y];
};
function roundOf(g: Graph, /** By what was settled when it was made, whatever the title says. */ bare = false): Round {
  const asked = set(g, "kind", "compass"),
    kind = (asked in ROUND ? asked : "compass") as Kind,
    both = set(g, "both", false),
    A = g.val("at"),
    N = g.val("n"),
    V = g.val("v"),
    many = !!g.col("n"),
    speed = !!g.col("v"),
    rows = A.flatMap((at, i) => {
      const n = many ? Math.max(0, Math.round(N[i] ?? 0)) : 1;
      return at === null || !n ? [] : [{ i, at: wrapped(at, ROUND[kind]), n, v: speed ? (V[i] ?? null) : null }];
    });
  const calm = speed ? A.reduce((n: number, at, i) => n + (at === null && V[i] !== null ? 1 : 0), 0) : 0,
    t = bare ? "" : titleOf(g),
    ends = set(g, "ends", [] as number[]),
    said = set(g, "said", [] as string[]),
    kepts: Zone[] = said.flatMap((s, k) =>
      ends[2 * k + 1] === undefined ? [] : [{ a: ends[2 * k]!, b: ends[2 * k + 1]!, said: s, at: 0, also: [] }],
    );
  const q = told(t, kind, both, rows, kepts),
    lead = q.lead || (!t && set(g, "lead", false)),
    over = speed ? (overIn(t) ?? (t ? NaN : set(g, "over", NaN))) : NaN;
  return {
    kind,
    both,
    R: ROUND[kind],
    rows,
    total: rows.reduce((n, r) => n + r.n, 0) + calm,
    calm,
    who: g.r.names.rows || "cases",
    one: g.r.names.row || "case",
    verb: set(g, "verb", ""),
    zones: q.zones.length ? q.zones : lead ? [] : kepts,
    over: Number.isFinite(over) ? over : null,
    avg: average(
      rows.map((r) => r.at),
      rows.map((r) => r.n),
      ROUND[kind],
      both,
    ),
    mean: set(g, "mean", false) || lead,
    lead,
  };
}
const within = (q: Round, z: Zone | undefined, r: Round["rows"][number]): boolean =>
    (!z || inside(r.at, z, q.kind, q.both)) && (q.over === null || (r.v ?? 0) >= q.over),
  countIn = (q: Round, z: Zone | undefined): number => q.rows.reduce((n, r) => n + (within(q, z, r) ? r.n : 0), 0);
/** An eighth of the compass either side of the average, for a title about the average itself. */
const nearby = (q: Round): Zone => ({ a: wrapped(q.avg.at - q.R / 8, q.R), b: wrapped(q.avg.at + q.R / 8, q.R), said: "", at: 0, also: [] });
const lit = (q: Round): ((r: Round["rows"][number]) => boolean) => {
  const z = q.zones[0] ?? (q.over !== null ? undefined : nearby(q));
  return (r) => within(q, z, r);
};
/** What a stretch is called: by its own point where it is an eighth round one, and by its two ends otherwise. */
const called = (q: { kind: Kind; both: boolean }, z: Zone): string => {
  if (q.kind !== "compass" || /^between.*\d/.test(z.said) || q.both) return zoneSaid(z, q.kind);
  const w = widthOf(z, "compass");
  const ends = /^between ([a-z-]+) and ([a-z-]+)$/.exec(z.said);
  if (ends && pointOf(z.a, 16) !== ends[1]) return `${ends[1]} to ${ends[2]}`;
  return w <= 45 ? z.said : `between ${pointOf(z.a, 16)} and ${pointOf(z.b, 16)}`;
};
/** Beside its own dots a stretch is said shorter, with what they do there. */
const label = (q: Round, z: Zone, wind: boolean): string => {
  const t = called(q, z);
  return q.kind === "hour"
    ? t.replace(/^between (.+) and /, "$1 to ")
    : q.kind === "month"
      ? cap(t.replace(/^(?:from|in) /, ""))
      : wind
        ? `from ${t}`
        : `${q.verb} ${t}`;
};
const pc = (a: number, b: number): number => (b ? (100 * a) / b : 0);
const exact = (q: Round, g: Graph, i: number): string => {
  const at = g.val("at")[i];
  if (at === null || at === undefined) return "calm";
  if (q.kind === "compass") {
    const p = set(g, "points", 0);
    return p
      ? pointOf(at, 16)
      : q.both
        ? `${number(at, g.col("at")?.dp ?? 0)}\u00b0, ${pointOf(at)} to ${pointOf(at + 180)}`
        : `${number(at, g.col("at")?.dp ?? 0)}\u00b0, ${pointOf(at)}`;
  }
  return q.kind === "hour" ? (set(g, "step", 0) ? `${hourName(at)} to ${hourName(at + set(g, "step", 1))}` : hourName(at)) : monthName(at);
};
/** The round in its plain parts, for facts and for the table: eight or sixteen points, 24 hours, 12 months. */
function parts(q: Round, of16: boolean): { name: string; z: Zone; n: number }[] {
  const z = (a: number, b: number, said: string): Zone => ({ a: wrapped(a, q.R), b, said, at: 0, also: [] }),
    k = q.kind === "compass" ? (of16 ? 16 : 8) : q.R,
    w = q.R / k;
  return Array.from({ length: q.both ? k / 2 : k }, (_, i) => {
    const half = q.kind === "compass" ? w / 2 : 0,
      name =
        q.kind === "compass"
          ? q.both
            ? `${pointOf(i * w, 16)} to ${pointOf(i * w + 180, 16)}`
            : pointOf(i * w, 16)
          : q.kind === "hour"
            ? `${hourName(i)} to ${hourName(i + 1)}`
            : monthName(i),
      p = z(i * w - half, (i + 1) * w - half, name);
    return {
      name,
      z: p,
      n: q.rows.reduce((n, r) => {
        const d = wrapped(r.at - p.a, q.both ? q.R / 2 : q.R);
        return n + (d < w - 1e-9 ? r.n : 0);
      }, 0),
    };
  });
}
const CORNERS: [number, number, string][] = [
  [0, 90, "between north and east"],
  [90, 180, "between east and south"],
  [180, 270, "between south and west"],
  [270, 0, "between west and north"],
  [270, 90, "north half"],
  [90, 270, "south half"],
  [0, 180, "east half"],
  [180, 0, "west half"],
];

/* ---------------- where the dots stand ---------------- */

type Dot = { x: number; y: number; /** The first of its rows, or -1 minus the part it stands for. */ k: number; hot: boolean };
type Dial = { r0: number; r: number; pts: Dot[]; /** The most records a dot stands for. */ each: number; far: number };
const EACH = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1e3, 2e3, 5e3, 1e4, 1e5, 1e6];
/** Columns of single dots where there are few enough, each as near its own place as a dot is wide; otherwise each part of the round is filled from the ring outward. */
function dial(q: Round, far: number, o: { step: number; points: number; most: number; fat: number }): Dial {
  const hot = lit(q),
    pol = (th: number, r: number): [number, number] => [Math.sin(th) * r, -Math.cos(th) * r],
    T = (2 * Math.PI) / q.R,
    N = q.rows.reduce((n, r) => n + r.n, 0) * (q.both ? 2 : 1),
    each = EACH.find((k) => N / k <= o.most) ?? Math.ceil(N / o.most);
  const ways = q.rows.flatMap((r) => [{ ...r, hot: hot(r) }, ...(q.both ? [{ ...r, at: wrapped(r.at + q.R / 2, q.R), hot: hot(r) }] : [])]),
    grid = q.kind === "compass" ? [10, 5].find((k) => ways.every((r) => r.at % k === 0)) : undefined;
  const fine1 =
      o.points || o.step || each > 1 ? [] : q.kind === "compass" ? (grid ? [360 / grid] : [64, 48]) : q.kind === "hour" ? [96, 72, 48] : [48, 36],
    close = q.zones[0]?.b,
    end = {
      has: (at: number) => close !== undefined && (at === wrapped(close, q.R) || (q.both && at === wrapped(close + q.R / 2, q.R))),
    }; /* A stretch takes in the way it ends on, and those stand on its side of the line. */
  for (const cols of fine1) {
    const w = q.R / cols,
      mid = grid ? 0 : 0.5,
      col = (at: number) =>
        grid ? Math.round(at / w) % cols : Math.floor((at - (q.kind === "compass" && end.has(at) ? 1e-6 : 0)) / w + 1e-9) % cols,
      by = new Map<number, typeof ways>();
    for (const r of ways) {
      const c = wrapped(col(r.at), cols),
        l = by.get(c) ?? [];
      for (let k = 0; k < r.n; k++) l.push(r);
      by.set(c, l);
    }
    const tall = Math.max(0, ...[...by.values()].map((l) => l.length)),
      p = Math.min(o.fat, far / (cols / 2 / Math.PI + tall));
    const r0 = (cols * p) / 2 / Math.PI;
    if (p < 4.4 || r0 < far * 0.52 || tall > 9) continue;
    return {
      r0,
      r: p * 0.42,
      each: 1,
      far: r0 + tall * p,
      pts: [...by].flatMap(([c, l]) =>
        [...l]
          .sort((a, b) => (l[0]?.v !== null ? (a.v ?? 0) - (b.v ?? 0) : Number(b.hot) - Number(a.hot)) || a.at - b.at)
          .map((r, k) => {
            const [x, y] = pol((c + mid) * w * T, r0 + (k + 0.6) * p);
            return { x, y, k: r.i, hot: r.hot };
          }),
      ),
    };
  }
  // Filled parts: a ring of dots takes as many as it has room for, so that a part's size says how many it holds.
  const ends = q.zones.flatMap((z) => [z.a, z.b]),
    meets = (k: number) =>
      ends.every((v) => {
        const d = (v * k) / q.R;
        return Math.abs(d - Math.round(d)) < 1e-6;
      }),
    cut = o.points || (q.kind === "compass" ? (grid ? 36 : ([16, 24, 36, 32].find(meets) ?? 16)) : q.kind === "hour" ? 24 / (o.step || 1) : 12),
    w = q.R / cut,
    off = q.kind === "compass" && (o.points || grid) ? 0.5 : 0,
    by = Array.from({ length: cut }, () => [] as typeof ways);
  for (const r of ways) {
    const l = by[wrapped(Math.floor((r.at - (!off && q.kind === "compass" && end.has(r.at) ? 1e-6 : 0)) / w + off + 1e-9), cut)]!;
    for (let k = 0; k < r.n; k++) l.push(r);
  }
  const sorted = by.map((l) => [...l].sort((a, b) => (l[0]?.v !== null ? (a.v ?? 0) - (b.v ?? 0) : Number(b.hot) - Number(a.hot) || a.at - b.at))),
    few = sorted.map((l) => (each === 1 ? l : l.filter((_, k) => k % each === Math.floor(each / 2) || (l.length < each && k === 0)))),
    r0 = far * (q.kind === "month" ? 0.5 : 0.42),
    room = (p: number, l: number) => Math.max(1, Math.floor(((r0 + (l + 0.6) * p) * w * T * (cut > 24 ? 1 : 0.88)) / p)),
    levels = (p: number, m: number) => {
      let l = 0,
        left = m;
      while (left > 0) left -= room(p, l++);
      return l;
    };
  let p = o.fat;
  const top = Math.max(1, ...few.map((l) => l.length));
  while (p > 1.6 && r0 + levels(p, top) * p > far) p -= 0.1;
  return {
    r0,
    r: p * 0.42,
    each,
    far: r0 + levels(p, top) * p,
    pts: few.flatMap((l, c) => {
      const out: Dot[] = [];
      let k = 0;
      for (let e = 0; k < l.length; e++) {
        const m = Math.min(room(p, e), l.length - k),
          r = r0 + (e + 0.6) * p;
        for (let j = 0; j < m; j++, k++) {
          const [x, y] = pol((c + 0.5 - off) * w * T + ((j - (m - 1) / 2) * p) / r, r);
          out.push({ x, y, k: l[k]!.i, hot: l[k]!.hot });
        }
      }
      return out;
    }),
  };
}
const shape = (g: Graph, phone: boolean, fat: number) => ({ step: set(g, "step", 0), points: set(g, "points", 0), most: phone ? 460 : 800, fat });
const arc = (r: number, a: number, b: number, cx: number, cy: number): string => {
  const n = Math.max(2, Math.ceil(((b - a) / (2 * Math.PI)) * 90));
  return `M${Array.from({ length: n + 1 }, (_, k) => {
    const t = a + ((b - a) * k) / n;
    return `${r1(cx + Math.sin(t) * r)} ${r1(cy - Math.cos(t) * r)}`;
  }).join("L")}`;
};

/** The ring, its parts and its names; the stretch the title is about dark along it. */
function ground(s: Scene, q: Round, D: Dial, cx: number, cy: number): void {
  const T = (2 * Math.PI) / q.R,
    at = (v: number, r: number): [number, number] => [cx + Math.sin(v * T) * r, cy - Math.cos(v * T) * r],
    tick = (v: number, len: number) => {
      const [a, b] = at(v, D.r0),
        [c, d] = at(v, D.r0 - len);
      return `M${r1(a)} ${r1(b)}L${r1(c)} ${r1(d)}`;
    };
  s.line("ground", arc(D.r0, 0, 2 * Math.PI, cx, cy), "gx-axis");
  const n = q.kind === "compass" ? 16 : q.R,
    big = q.kind === "compass" ? 4 : q.kind === "hour" ? 6 : 1;
  s.line("ground", Array.from({ length: n }, (_, k) => tick((k * q.R) / n, k % big ? 3.5 : 7)).join(""), "gx-tick");
  if (!s.words) return;
  const z = s.phone ? 14 : 15,
    name = (v0: number, text: string, bold = false) => {
      const W = s.m(text, z, bold ? "b" : "r"),
        gap = wrapped(q.avg.at - v0 + q.R / 2, q.R) - q.R / 2,
        near = D.r0 - 16,
        by = (W / 2 + 10 - Math.abs(gap * T) * near) / near / T,
        v =
          showsMean(q) && !q.both && q.avg.r * D.r0 > D.r0 - 34 && by > 0
            ? v0 - (gap < 0 ? -1 : 1) * by
            : v0; /* The arrow comes this far, so the name makes way for it. */
      const out = 9 + Math.abs(Math.sin(v * T)) * (W / 2) + Math.abs(Math.cos(v * T)) * (z * 0.55) + (v === v0 ? 0 : 5),
        [x, y] = at(v, D.r0 - out);
      s.write(
        "ground",
        [{ text, size: z, tick: true, ...(bold ? { weight: "b" as const } : { tone: "muted" as const }) }],
        x,
        y - z * LEADING,
        "middle",
        { halo: true },
      );
    };
  if (q.kind === "compass") {
    // A small ring has room for one letter, and north is the one that sets the others.
    for (const [k, t] of ["N", "E", "S", "W"].entries()) if (D.r0 > 40 || (!k && D.r0 > 24)) name(k * 90, t, !k);
  } else if (q.kind === "hour") {
    if (D.r0 > 62) for (const h of [0, 6, 12, 18]) name(h, hourName(h));
  } else if (D.r0 > 40) {
    const wide = D.r0 * 0.82 * T > s.m("May", z, "r") + 7;
    for (let k = 0; k < 12; k += wide ? 1 : 3) name(k + 0.5, monthName(k, true));
  }
}
const LEADING = 0.62;
/** The average as an arrow from the middle: it would reach the ring if every one of them went the same way. */
function arrow(s: Scene, q: Round, D: Dial, cx: number, cy: number, width: number): void {
  const T = (2 * Math.PI) / q.R,
    draw = (at: number) => {
      const L = Math.max(10, D.r0 * Math.min(1, q.avg.r)),
        u = [Math.sin(at * T), -Math.cos(at * T)] as const,
        x = cx + u[0] * L,
        y = cy + u[1] * L,
        h = Math.min(11, L * 0.34),
        wing = (a: number) => {
          const c = Math.cos(a),
            d = Math.sin(a);
          return `M${r1(x)} ${r1(y)}L${r1(x - h * (u[0] * c - u[1] * d))} ${r1(y - h * (u[1] * c + u[0] * d))}`;
        };
      return `M${r1(cx)} ${r1(cy)}L${r1(x)} ${r1(y)}${wing(0.5)}${wing(-0.5)}`;
    };
  fine(s, "guides>guides", q.lead ? "strong" : "ink", draw(q.avg.at) + (q.both ? draw(q.avg.at + q.R / 2) : ""), width);
  s.add("guides", `<circle class="gx-ink gx-fill" cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(width * 1.3)}"/>`);
}
const showsMean = (q: Round): boolean => q.mean && q.avg.n > 2 && (q.lead || q.avg.p < 0.05);
/** How closely they agree, in words, from how far the arrow gets to the ring. */
const agreed = (q: Round): string => {
  const r = q.avg.r;
  return r >= 0.8 ? "very close together" : r >= 0.5 ? "fairly close together" : r >= 0.25 ? "loosely together" : "widely spread";
};
const meanSaid = (q: Round): string =>
  q.kind === "compass"
    ? q.both
      ? `${number(q.avg.at)}\u00b0 to ${number(q.avg.at + 180)}\u00b0`
      : `${number(q.avg.at)}\u00b0`
    : q.kind === "hour"
      ? hourName(Math.round(q.avg.at * 12) / 12)
      : monthName(q.avg.at);

type Rect = { x: number; y: number; w: number; h: number };
/** Clear of every dot, of the ring and of the words already placed: as near the way it speaks of as it can be, in the dial's own measure from its middle. */
function clearOf(D: Dial, had: Rect[], size: { w: number; h: number }, th: number, half: number, x0: number, x1: number): Rect | null {
  let best: Rect | null = null,
    cost = Infinity;
  for (let turn = 0; turn <= 1.5; turn += 0.07)
    for (const sign of turn ? [1, -1] : [1])
      for (let r = D.r0; r < D.far + 190; r += 6) {
        const c = r + turn * 40 + Math.max(0, turn - half) * 260;
        if (c >= cost) break;
        const a = th + sign * turn,
          px = Math.sin(a) * r,
          py = -Math.cos(a) * r,
          b: Rect = {
            w: size.w,
            h: size.h,
            x: Math.max(x0, Math.min(x1 - size.w, px - (Math.sin(a) > 0.25 ? 0 : Math.sin(a) < -0.25 ? size.w : size.w / 2))),
            y: py - (Math.cos(a) > 0.25 ? size.h : Math.cos(a) < -0.25 ? 0 : size.h / 2),
          };
        const nx = Math.max(b.x, Math.min(0, b.x + b.w)),
          ny = Math.max(b.y, Math.min(0, b.y + b.h));
        if (
          Math.hypot(nx, ny) < D.r0 + 8 ||
          D.pts.some((p) => p.x > b.x - D.r - 8 && p.x < b.x + b.w + D.r + 8 && p.y > b.y - D.r - 5 && p.y < b.y + b.h + D.r + 5) ||
          had.some((h) => h.x < b.x + b.w + 12 && h.x + h.w > b.x - 12 && h.y < b.y + b.h + 8 && h.y + h.h > b.y - 8)
        )
          continue;
        best = b;
        cost = c;
      }
  return best;
}
const strongSaid = (q: Round, g: Graph): string => {
  const v = Math.round(q.over! * 1000) / 1000,
    u = g.col("v")?.unit;
  return `${q.over === v ? "at least" : "above"} ${number(v, v % 1 ? 1 : 0)}${u ? ` ${u}` : ""}`;
};
/** How many there are to be a part of: all of them, or the strong winds alone. */
const outOf = (q: Round): number => (q.over === null ? q.total : countIn(q, undefined));
/** The words beside the stretch the title is about, its number printed large. */
function blocks(s: Scene, g: Graph, q: Round): { lines: Line[]; th: number; half: number }[] {
  const T = (2 * Math.PI) / q.R,
    big = s.phone ? 21 : 25,
    of = number(outOf(q)),
    t = titleOf(g),
    max = s.phone ? 166 : 180,
    rows = (text: string, muted = false): Line[] => {
      const out = fitRows(s, text.replace(/(\d) (am|pm)\b/g, "$1\u00a0$2"), max, "r", 3);
      return out.map((text) => ({ text, ...(muted ? { tone: "muted" as const } : {}) }));
    };
  const middle = (z: Zone) => {
      const m = z.a + widthOf(z, q.kind) / 2;
      return (q.both && Math.cos(m * T) < -0.01 ? m + q.R / 2 : m) * T;
    },
    loud = q.over !== null ? `${q.who} ${strongSaid(q, g)}, ` : "";
  if (q.lead && !q.zones.length) {
    const n = q.rows.reduce((k, r) => k + (lit(q)(r) ? r.n : 0), 0);
    return [
      {
        lines: [
          { text: `${number(n)} of ${of}`, weight: "b" },
          ...rows(
            q.kind === "compass"
              ? "within 45\u00b0 of the average"
              : q.kind === "hour"
                ? "within 3 hours of the average"
                : "within six weeks of the average",
          ),
        ],
        th: q.avg.at * T,
        half: 0.7,
      },
    ];
  }
  if (!q.zones.length) {
    const n = countIn(q, undefined);
    return q.over === null
      ? []
      : [
          {
            lines: [{ text: `${number(n)} of ${number(q.total)}`, size: big, weight: "f" }, ...rows(loud.replace(/, $/, ""))],
            th:
              average(
                q.rows.filter((r) => within(q, undefined, r)).map((r) => r.at),
                q.rows.filter((r) => within(q, undefined, r)).map((r) => r.n),
                q.R,
                q.both,
              ).at * T,
            half: 0.5,
          },
        ];
  }
  return q.zones.map((z, k) => {
    const n = countIn(q, z),
      p = Math.round(pc(n, outOf(q))),
      share =
        (q.total > 999 && widthOf(z, q.kind) > q.R / 8) ||
        (new RegExp(`\\b${p}(?:\\.\\d+)?\\s?(?:%|per cent)`).test(t) && !new RegExp(`\\b${number(n)}\\b`).test(t));
    return {
      lines: [
        share
          ? { text: `${p}%`, ...(k ? { weight: "b" as const } : { size: big, weight: "f" as const }) }
          : { text: k ? number(n) : `${n ? number(n) : "None"} of ${of}`, ...(k ? { weight: "b" as const } : { size: big, weight: "f" as const }) },
        ...rows(`${loud}${label(q, z, set(g, "wind", false))}`, !!k),
      ],
      th: middle(z),
      half: Math.min(1.2, (widthOf(z, q.kind) * T) / 2),
    };
  });
}

const round: Omit<Form, "id" | "offers" | "fromFile"> = {
  facts(g) {
    const q = roundOf(g),
      who = q.who,
      z0 = q.zones[0],
      out: Vouched[] = [],
      both = (key: string, n: number, says: string, of = q.total, whole = "all") => {
        out.push({ key, value: n, dp: 0, says, of, whole }, { key: `${key}%`, value: pc(n, of), dp: 1, unit: "%", says });
      },
      [of, whole] = q.over !== null && z0 ? [outOf(q), "strong"] : [q.total, "all"];
    q.zones.forEach((z, k) => both(k ? "in2" : "in", countIn(q, z), `${who} ${q.verb} ${called(q, z)} ${z.said} there came`, of, whole));
    if (!z0 && q.over !== null) both("in", countIn(q, undefined), `${who} at least over above strong`);
    out.push({ key: "all", value: q.total, dp: 0, says: `${who} in all altogether looked at measured recorded` });
    if (q.zones[1]) {
      const b = countIn(q, q.zones[1]);
      if (b) out.push({ key: "times", value: countIn(q, z0) / b, dp: 1, says: `times as many ${called(q, z0!)} than ${called(q, q.zones[1])}` });
    }
    if (q.kind === "compass") {
      out.push({ key: "mean", value: q.avg.at, dp: 0, unit: "\u00b0", says: "average mean direction bearing on average" });
      if (q.both) out.push({ key: "mean2", value: q.avg.at + 180, dp: 0, unit: "\u00b0", says: "average mean direction the other end" });
    }
    out.push({ key: "agree", value: q.avg.r, dp: 2, says: "mean resultant length how closely they agree strength" });
    {
      const n = q.rows.reduce((k, r) => k + (inside(r.at, nearby(q), q.kind, q.both) ? r.n : 0), 0);
      both("near", n, `${who} within 45\u00b0 of the average close to it`);
    }
    if (z0) both("rest", of - countIn(q, z0), `${who} the rest others elsewhere outside any other way`, of, whole);
    if (q.calm) both("calm", q.calm, `${who} calm still no wind`);
    if (g.col("v")) {
      const v = q.rows.map((r) => r.v ?? 0),
        u = g.col("v")!.unit;
      if (v.length)
        out.push(
          { key: "top", value: Math.max(...v), dp: 1, ...(u ? { unit: u } : {}), says: "strongest wind highest speed gust" },
          { key: "speed", value: v.reduce((a, b) => a + b, 0) / q.total, dp: 1, ...(u ? { unit: u } : {}), says: "average wind speed mean" },
        );
      if (q.over !== null) {
        out.push({ key: "over", value: Math.round(q.over * 1000) / 1000, dp: 1, ...(u ? { unit: u } : {}), says: "at least over above limit" });
        both("strong", countIn(q, undefined), `${who} over above from anywhere in all`);
      }
    }
    if (z0 && /\d/.test(z0.said) && q.kind === "compass")
      out.push(
        { key: "from", value: z0.a, dp: 0, unit: "\u00b0", says: "between from" },
        { key: "to", value: z0.b, dp: 0, unit: "\u00b0", says: "and to" },
      );
    for (const p of parts(q, set<number>(g, "points", 0) === 16)) both(`part:${p.name}`, p.n, `${who} ${p.name}`);
    if (q.kind === "compass" && !q.both)
      for (const [a, b, said] of CORNERS) both(`side:${said}`, share(q.rows, "compass", false)({ a, b }).n, `${who} ${said}`);
    return out;
  },
  draw(s, g) {
    const q = roundOf(g),
      o = shape(g, s.phone, s.phone ? 11 : 13),
      W = s.phone ? s.w - 6 : 420,
      H = s.phone ? 330 : 400,
      box = (d: Dial) => {
        const x = d.pts.map((p) => p.x).concat(-d.r0, d.r0),
          y = d.pts.map((p) => p.y).concat(-d.r0, d.r0);
        return { l: Math.min(...x) - d.r, r: Math.max(...x) + d.r, h: Math.max(...y) - Math.min(...y) + 2 * d.r };
      };
    let far = s.phone ? 175 : 235,
      D = dial(q, far, o),
      e = box(D);
    while (far > 90 && (e.r - e.l > W || e.h > H)) {
      far -= 4;
      D = dial(q, far, o);
      e = box(D);
    }
    const mid = s.phone ? s.w / 2 - (e.l + e.r) / 2 : s.w / 2,
      B = s.words ? blocks(s, g, q) : [],
      had: Rect[] = [],
      lay = B.map((b) => {
        const size = s.size(b.lines),
          r = clearOf(D, had, size, b.th, b.half, (s.phone ? 2 : 20) - mid, s.w - mid - (s.phone ? EDGE : 20));
        if (r) had.push(r);
        return { ...b, r };
      });
    const out = D.pts.concat(
        [
          [0, -D.r0],
          [0, D.r0],
          [D.r0, 0],
          [-D.r0, 0],
        ].map(([x, y]) => ({ x: x!, y: y!, k: 0, hot: false })),
      ),
      x0 = Math.min(...out.map((p) => p.x - D.r), ...had.map((r) => r.x)),
      x1 = Math.max(...out.map((p) => p.x + D.r), ...had.map((r) => r.x + r.w)),
      y0 = Math.min(...out.map((p) => p.y - D.r), ...had.map((r) => r.y)),
      y1 = Math.max(...out.map((p) => p.y + D.r), ...had.map((r) => r.y + r.h));
    const cx = s.phone ? mid : Math.max(-x0 + 2, Math.min(s.w - x1 - EDGE, mid - (x0 + x1) / 2)),
      cy = s.head + 4 - y0;
    paint(s, g, q, D, cx, cy);
    s.h = cy + y1 + 6;
    for (const [k, b] of lay.entries()) {
      if (!b.r) {
        under(s, `${b.lines.map((l) => l.text).join(" ")}.`);
        continue;
      }
      const right = b.r.x + b.r.w / 2,
        [x, how] =
          right > D.r0 * 0.35 && b.r.x > -10
            ? [b.r.x, "start" as const]
            : right < -D.r0 * 0.35 && b.r.x + b.r.w < 10
              ? [b.r.x + b.r.w, "end" as const]
              : right > 0 && s.phone
                ? [b.r.x + b.r.w, "end" as const]
                : right < 0 && s.phone
                  ? [b.r.x, "start" as const]
                  : [right, "middle" as const];
      s.write(k ? "groups>finding" : "finding", b.lines, cx + x, cy + b.r.y, how, { halo: true });
    }
    if (s.words) middle(s, q, D, cx, cy, set(g, "agree", false));
    for (const t of notes(q, g, D)) under(s, t, true);
  },
  tile(s, g) {
    const H = s.tall ?? s.w * 0.75,
      q = roundOf(g),
      at = (far: number) => {
        const D = dial(q, far, { ...shape(g, true, 12), most: 260 }),
          x = D.pts.map((p) => p.x).concat(-D.r0, D.r0),
          y = D.pts.map((p) => p.y).concat(-D.r0, D.r0);
        return { D, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) };
      };
    let far = H * 0.75,
      f = at(far);
    while (far > 30 && (f.y1 - f.y0 > H - 16 || f.x1 - f.x0 > s.w - 16)) {
      far -= 3;
      f = at(far);
    }
    s.h = H;
    paint(s, g, q, { ...f.D, r: f.D.r * 1.08 }, s.w / 2 - (f.x0 + f.x1) / 2, H / 2 - (f.y0 + f.y1) / 2);
  },
  count(g, brief) {
    const q = roundOf(g),
      k = EACH.find((e) => (q.total * (q.both ? 2 : 1)) / e <= 800) ?? 1,
      wind = set(g, "wind", false),
      where =
        q.kind === "compass"
          ? wind
            ? "standing where the wind came from"
            : k > 1
              ? `standing the way they ${q.verb}`
              : `standing the way it ${single(q.verb)}`
          : `standing at ${k > 1 ? "their" : "its"} time of ${q.kind === "hour" ? "day" : "year"}`,
      an = `${/^(?:[aeiou]|hour)/i.test(q.one) ? "an" : "a"} ${q.one}`;
    if (q.both)
      return `${brief ? "" : `${number(q.total)} ${q.who}. `}${k > 1 ? `Each dot is ${number(k)} ${q.who}` : `Each ${q.one} is two dots`}, one at each end of its line.`;
    const dot = k > 1 ? `Each dot is ${number(k)} ${q.who}` : `Each dot is ${an}`;
    return brief
      ? `${dot}, ${where}.`
      : `${number(q.total)} ${q.who}. ${dot}, ${where}${g.col("v") ? (wind ? "; further out, it blew harder" : "; the faster ones further out") : ""}.`;
  },
  speak(g) {
    const q = roundOf(g),
      P = parts(q, false)
        .filter((p) => p.n)
        .sort((a, b) => b.n - a.n),
      z = q.zones.map((x) => `${number(countIn(q, x))} of ${number(outOf(q))} ${q.over !== null ? `${strongSaid(q, g)}, ` : ""}${called(q, x)}`);
    return `${[
      ...z,
      ...(showsMean(q)
        ? [
            `On average ${meanSaid(q)}${set(g, "agree", false) ? `, ${agreed(q)}` : ""}${q.lead && !q.zones.length && q.kind === "compass" ? ", and those picked out are within 45\u00b0 of it" : ""}`,
          ]
        : []),
      ...(q.calm ? [`${number(q.calm)} calm`] : []),
      `Most often ${
        P.slice(0, 3)
          .map((p) => `${p.name}, ${number(p.n)}`)
          .join("; ") || "nowhere"
      }`,
      `${number(q.rows.reduce((n, r) => n + (lit(q)(r) ? r.n : 0), 0))} of ${number(q.total)} ${q.who} are picked out`,
    ].join(". ")}.`;
  },
  table(g) {
    const q = roundOf(g),
      where = cap(low(g.r.names.at ?? "Direction"));
    if (q.rows.length <= 60 && !g.col("n"))
      return {
        heads: [cap(q.one), where, ...(g.col("v") ? [g.name("v")] : [])],
        rows: g.val("at").map((_, i) => [word(g, "name", i) || number(i + 1), exact(q, g, i), ...(g.col("v") ? [g.print("v", i)] : [])]),
      };
    const rows = parts(q, set<number>(g, "points", 0) === 16).map((p) => [cap(p.name), number(p.n), `${number(pc(p.n, q.total))}%`]);
    return { heads: [where, cap(q.who), "Share"], rows: [...rows, ...(q.calm ? [["Calm", number(q.calm), `${number(pc(q.calm, q.total))}%`]] : [])] };
  },
  press(g, k) {
    const q = roundOf(g),
      r = q.rows.find((x) => x.i === k),
      hot = !!r && lit(q)(r),
      shade: Shade = hot ? "strong" : "soft",
      more = g.data.cols
        .filter((c) => (c.name === "v" || /^e\d$/.test(c.name)) && c.v?.[k] !== null && c.v?.[k] !== undefined)
        .map((c) => ({ text: headedOnce(g.name(c.name), g.print(c.name, k)) })),
      n = g.col("n") ? (g.val("n")[k] ?? 0) : 0;
    return g.col("n")
      ? { title: cap(exact(q, g, k)), rows: [{ shade, text: `${number(n)} of ${number(q.total)} ${q.who}` }] }
      : { title: word(g, "name", k) || cap(q.one), rows: [{ shade, text: cap(exact(q, g, k)) }, ...more] };
  },
  own(g) {
    const q = roundOf(g, true),
      z = q.zones[0],
      who = q.who,
      n = number(z ? countIn(q, z) : countIn(q, undefined)),
      all = number(q.total),
      wind = set(g, "wind", false),
      eight = Math.abs(wrapped(q.avg.at + 22.5, 45) - 22.5) <= 15 ? 8 : 16;
    if (!q.total) return `No ${who} to show`;
    if (q.over !== null)
      return z
        ? `${n} of ${number(outOf(q))} ${who} ${strongSaid(q, g)} ${wind ? "came from" : q.verb} ${called(q, z)}`
        : `${n} of ${all} ${who} were ${strongSaid(q, g)}`;
    if (z)
      return wind
        ? `The wind came from ${called(q, z)} in ${n} of ${all} ${who}`
        : q.kind === "month"
          ? `${cap(called(q, z).replace(/^(?:from|in) /, ""))} had ${n} of the ${all} ${who}`
          : `${n} of ${all} ${who} ${q.verb} ${called(q, z)}`;
    return q.kind === "compass"
      ? wind
        ? `On average the wind came from the ${pointOf(q.avg.at, eight)}`
        : `On average the ${who} ${q.verb} ${q.both ? `${pointOf(q.avg.at, eight)} to ${pointOf(q.avg.at + 180, eight)}` : pointOf(q.avg.at, eight)}`
      : `On average the ${who} came ${q.kind === "hour" ? "at" : "in"} ${meanSaid(q)}`;
  },
  means(g, a) {
    return judge(g, a.title ?? titleOf(g));
  },
};
/** Planes and lines in rock stand on a net of their own (clock-net.ts). */
const of = (g: Graph) => {
  const k = set<string>(g, "kind", "compass");
  return k === "net" ? net : k === "wheel" ? wheel : round;
};
export const clock: Form = {
  id: "clock",
  offers(t, m) {
    const radar = findWheel(t, m);
    if (radar) return [wheelOffers(radar, t)];
    const rock = findNet(t, m),
      round = findRound(t, m)
        .slice(0, 2)
        .map(
          (f): Offer => ({
            form: "clock",
            table: t.id,
            parts: { at: f.col.name, ...(f.n ? { n: f.n.name } : {}), ...(f.speed ? { v: f.speed.name } : {}) },
            set: { kind: f.kind },
            says: offerSaid(f, t, m),
          }),
        );
    return !rock
      ? round
      : /\b(?:plung\w+|steep\w*|stereo\w+|fold(?:s|ed|ing)?|dip\w*\b[^.]{0,40}(?:gentl\w+|\d\u00b0|north|south|east|west|degrees|vertical))/i.test(
            m.wrote ?? m.text,
          )
        ? [netOffers(rock, t), ...round]
        : [...round, netOffers(rock, t)];
  },
  fromFile(o, given, m) {
    const t = m.tables.find((q) => q.id === o.table),
      rock = t && o.set?.kind === "net" ? findNet(t, m) : null;
    if (t && rock) return buildNet(clock, rock, t, given, m);
    const radar = t && o.set?.kind === "wheel" ? findWheel(t, m) : null;
    if (t && radar) return buildWheel(clock, radar, t, given, m.wrote ?? m.text);
    const f = t && findRound(t, m).find((q) => q.col.name === o.parts.at);
    return t && f ? build(f, t, given, m) : { miss: "no directions or times to stand round a ring" };
  },
  facts: (g) => of(g).facts(g),
  draw: (s, g) => of(g).draw(s, g),
  tile: (s, g) => of(g).tile(s, g),
  count: (g, brief) => of(g).count(g, brief),
  speak: (g) => of(g).speak(g),
  table: (g) => of(g).table(g),
  press: (g, k) => of(g).press(g, k),
  own: (g) => of(g).own(g),
  means: (g, a) => of(g).means(g, a),
};
const single = (v: string): string => (/^(?:face|point|head)$/.test(v) ? `${v}s` : v === "run" ? "runs" : v);

function paint(s: Scene, g: Graph, q: Round, D: Dial, cx: number, cy: number): void {
  const T = (2 * Math.PI) / q.R,
    points = set<number>(g, "points", 0),
    /* A stretch that ends in the middle of a point's own dots takes in all of them. */ pad = (z: Zone) =>
      points && Math.abs(((z.a * points) / 360) % 1) < 1e-6 ? 180 / points : 0;
  ground(s, q, D, cx, cy);
  const P = (hot: boolean) => D.pts.filter((p) => p.hot === hot).map((p): [number, number] => [cx + p.x, cy + p.y]);
  dots(s, "marks", "soft", P(false), D.r);
  dots(s, "finding", "strong", P(true), D.r);
  for (const [k, z] of (q.zones.length || !q.lead ? q.zones : [nearby(q)]).entries())
    for (const turn of q.both ? [0, q.R / 2] : [0])
      s.line(
        "finding>finding",
        arc(D.r0, (z.a + turn - pad(z)) * T, (z.a + turn + widthOf(z, q.kind) + pad(z)) * T, cx, cy),
        k ? "gx-run gx-ink" : "gx-run gx-span gx-s-strong",
      );
  if (showsMean(q)) arrow(s, q, D, cx, cy, s.words ? 1.8 : 1.5);
  // Every place on the ring keeps other words off it.
  for (let k = 0; k < 40; k++) s.room.dot(cx + Math.sin((k * Math.PI) / 20) * D.r0, cy - Math.cos((k * Math.PI) / 20) * D.r0, 0.5);
  const marks: Mark[] = D.pts.map((p) => ({ x: cx + p.x, y: cy + p.y, k: p.k, shade: p.hot ? "strong" : "soft" })),
    first = [...new Set(D.pts.filter((p) => p.hot).map((p) => p.k))];
  answers(s, clock, g, marks, first);
}
/** What stands inside the ring: the average beside its arrow, or how many had no direction. */
function middle(s: Scene, q: Round, D: Dial, cx: number, cy: number, agree: boolean): void {
  if (showsMean(q)) {
    const T = (2 * Math.PI) / q.R,
      big = q.lead && !q.zones.length,
      lines: Line[] = [
        { text: meanSaid(q), ...(big ? { size: s.phone ? 21 : 25, weight: "f" as const } : { weight: "b" as const }) },
        { text: "on average", ...(big ? {} : { tone: "muted" as const }) },
      ],
      th = (q.avg.at + (q.both ? q.R / 4 : q.R / 2)) * T;
    // Off the arrow, inside the ring and clear of the names along it; the third line only where all of it goes in.
    const fits = (ls: Line[]): [number, number] | null => {
      const z = s.size(ls),
        names = [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ].map(([a, b]) => ({ x: a! * (D.r0 - (q.kind === "hour" ? 30 : 16)), y: b! * (D.r0 - 16), w: q.kind === "hour" ? 28 : 12, h: 12 }));
      for (let turn = 0; turn <= 1.1; turn += 0.1)
        for (const sign of turn ? [1, -1] : [1])
          for (let r = D.r0 * 0.25; r < D.r0; r += 3) {
            const x = Math.sin(th + sign * turn) * r,
              y = -Math.cos(th + sign * turn) * r,
              l = x - z.w / 2,
              t = y - z.h / 2,
              near = Math.hypot(Math.max(l, Math.min(0, l + z.w)), Math.max(t, Math.min(0, t + z.h))),
              far = Math.hypot(Math.abs(x) + z.w / 2, Math.abs(y) + z.h / 2);
            if (near >= 9 && far <= D.r0 - 8 && names.every((n) => Math.abs(n.x - x) > n.w + z.w / 2 || Math.abs(n.y - y) > n.h + z.h / 2))
              return [x, y];
          }
      return null;
    };
    const full: Line[] = [...lines, { text: agreed(q), tone: "muted" as const }],
      at3 = agree ? fits(full) : null,
      [x, y] = at3 ?? fits(lines) ?? [Math.sin(th) * D.r0 * 0.36, -Math.cos(th) * D.r0 * 0.36],
      use = at3 ? full : lines;
    s.write("guides", use, cx + x, cy + y - s.size(use).h / 2, "middle", { halo: true });
  } else if (q.calm) {
    const lines: Line[] = [
      { text: number(q.calm), weight: "b" },
      { text: "calm", tone: "muted" },
    ];
    s.write("guides", lines, cx, cy - s.size(lines).h / 2, "middle");
  }
}
function notes(q: Round, g: Graph, D: Dial): string[] {
  const out: string[] = [];
  if (showsMean(q))
    out.push(
      `The average is worked out as a direction, so 350\u00b0 and 10\u00b0 average to 0\u00b0. The arrow would reach the ring if ${q.kind === "compass" ? "they all went one way" : "they all came at once"}; it goes ${number(pc(q.avg.r, 1))}% of the way (mean resultant length ${number(q.avg.r, 2)}).`.replace(
        /^The average is.*?0\u00b0\. /,
        q.kind === "compass" ? "$&" : "The average is worked out round the clock. ",
      ),
    );
  for (const z of q.zones)
    if (q.kind === "compass" && z.one && widthOf(z, "compass") <= 45 && !set<number>(g, "points", 0))
      out.push(`${cap(called(q, z))} here means within ${number(widthOf(z, "compass") / 2, widthOf(z, "compass") % 2 ? 1 : 0)}\u00b0 of it.`);
  if (D.each > 1) out.push(`Each dot stands for ${number(D.each)} ${q.who}.`);
  return out;
}

/* ---------------- whether the words are borne out ---------------- */

function judge(g: Graph, t: string): Fault[] {
  const q = roundOf(g),
    W = ROUND[q.kind],
    z = q.zones[0],
    fault = (what: string, rule: Fault["rule"] = "M11"): Fault[] => [{ rule, what }];
  if (q.rows.length < 1 || q.total < 4)
    return [
      {
        rule: "M7",
        what: "nothing to stand round the ring",
        ask: `Which column says ${q.kind === "compass" ? "which way each of them faces" : "when each of them came"}?`,
      },
    ];
  const even =
    /\b(?:evenly|no (?:one |single |clear |main |preferred |particular )?(?:direction|way|season|time)|any (?:direction|way|time)|every (?:direction|way)|at random|all round)\b/i.test(
      t,
    );
  if (even && !/\b(?:not|n't|never|than|rather)\b/i.test(t) && q.avg.p < 0.01)
    return fault("the title says they went no way in particular, and they agree far too closely for that");
  if (even) return [];
  if (
    !zones(t, q.kind, q.both).length &&
    !AVERAGE.test(t) &&
    q.over === null &&
    !/\b(?:directions?|ways?|round|clock|compass|time of (?:day|year)|season\w*)\b/i.test(t) &&
    !(q.kind !== "compass" && /\b(?:when|late\w*|early|dark|dawn|dusk|daylight|months?|hours?|weather|cold\w*|warm\w*)\b/i.test(t)) &&
    !(
      q.kind === "compass" &&
      /\b(?:fac(?:e|es|ed|ing)|point(?:s|ed|ing)?|head(?:s|ed|ing)|aim\w*|blew|blows?|aligned?|lined up|leeward|windward|sheltered|sunny|shad(?:y|ed)|upwind|downwind|home)\b/i.test(
        t,
      )
    )
  )
    return fault("the title says nothing of which way or when", "M5");
  const deg = q.kind === "compass" && AVERAGE.test(t) ? written(t).filter((w) => w.unit === "\u00b0" || /^\s?degrees/i.test(t.slice(w.end))) : [],
    turn = (a: number) => {
      const d = wrapped(a - q.avg.at, q.both ? W / 2 : W);
      return Math.min(d, (q.both ? W / 2 : W) - d);
    };
  if (deg.length && !z && !deg.some((w) => turn(w.v) <= 1.5))
    return fault(`the title gives the average as ${deg[0]!.v}\u00b0, and worked out as a direction it is ${number(q.avg.at)}\u00b0`);
  if (q.lead && !z) {
    const said = zones(t, q.kind, q.both).filter((x) => x.one);
    if (said.length && !said.some((x) => turn(x.a + widthOf(x, q.kind) / 2) <= W / 10))
      return fault(`the title puts the average elsewhere than ${meanSaid(q)}`);
    if (q.avg.p > 0.05) return fault("they go so many ways that an average says nothing");
    return [];
  }
  if (!z) return [];
  const n = countIn(q, z),
    of = q.over === null ? q.total : countIn(q, undefined),
    part = of ? n / of : 0,
    fair = widthOf(z, q.kind) / W,
    low1 = FEW.test(t.slice(0, q.zones[1]?.at ?? t.length)),
    first = t.slice(0, q.zones[1]?.at ?? t.length);
  // A number that belongs to some other part of the round, which the title doesn't name, was only near enough by chance.
  const other = g.r.facts.find(
    (f) =>
      g.r.title.includes(`{${f.id}}`) &&
      /^(?:part|side|near)/.test(f.key ?? "") &&
      !t.toLowerCase().includes((f.key ?? "").replace(/^\w+:?|%$/g, "").toLowerCase() || "within"),
  );
  if (other && Math.abs(other.value - n) > 1e-9 && Math.abs(other.value - 100 * part) > 0.6)
    return fault(`${other.text} of them are not ${called(q, z)}`);
  if (!n && !low1 && !/\b(?:no|none|nobody|never)\b/i.test(t)) return fault(`none of them are ${called(q, z)}`);
  if (/\b(?:none|nobody|never)\b/i.test(first) && n) return fault(`${n} of them are ${called(q, z)}`);
  if (low1 && part > fair) return fault(`the title says few, and ${number(100 * part)}% are ${called(q, z)}`);
  if (saysMost(first) && !low1 && part <= 0.5) return fault(`the title says most, and ${number(100 * part)}% are ${called(q, z)}`);
  if (
    !low1 &&
    /\b(?:peak\w*|busiest|commonest|the most|most (?:often|common|likely|popular)|favour\w*|prefer\w*|more|main|usual\w*|tend\w*)\b/i.test(first) &&
    part <= fair * 1.05
  )
    return fault(`the title makes much of ${called(q, z)}, and no more are there than anywhere else`);
  if (/\b(?:peak\w*|busiest|commonest|the most|most (?:often|common|popular))\b/i.test(first) && z.one && !/\b(?:one|among) of\b/i.test(t)) {
    const w = widthOf(z, q.kind),
      S = share(q.rows, q.kind, q.both),
      top = parts(q, false).map((p) => S({ a: p.z.a + (widthOf(p.z, q.kind) - w) / 2, b: p.z.a + (widthOf(p.z, q.kind) + w) / 2 }).n);
    if (Math.max(...top) > n * 1.02 + 1) return fault(`more of them are elsewhere than ${called(q, z)}`);
  }
  const y = q.zones[1];
  if (y) {
    const b = countIn(q, y),
      few2 = FEW.test(t.slice(z.at)) || /\bonly\b/i.test(t.slice(z.at));
    if (few2 && b / of > widthOf(y, q.kind) / W) return fault(`the title says few, and ${b} are ${called(q, y)}`);
    if (/\b(?:more|times|twice)\b/i.test(first) && /\bthan|\bas\b/i.test(t) && n <= b) return fault("the title has the two the wrong way round");
  }
  return [];
}

/* ---------------- taking the rows ---------------- */

/** What they do, in the write-up's word: corries face, birds flew, streets run. */
function verbOf(f: Found, m: Material, words: string): string {
  if (f.kind !== "compass") return "came";
  const s = `${words}. ${m.wrote ?? m.text}`,
    near = [
      ...s.matchAll(
        /\b(faced|faces?|facing|point(?:s|ed|ing)?|head(?:s|ed|ing)?|flew|moved|travelled|went|r[ua]n|open(?:s|ed|ing)?)\b[^.]{0,40}\b(?:north|south|east|west)/gi,
      ),
    ].map((x) => x[1]!.toLowerCase()),
    h = `${f.col.name}`.replace(/_/g, " ");
  const w = f.both
    ? "run"
    : /\b(?:aspect|facing|faces)\b/i.test(h)
      ? "face"
      : (near[0] ?? (/\bheading|flight|travel|vanish/i.test(h) ? "headed" : "point"));
  return w === "faced" || w === "pointed"
    ? w
    : /^(?:facing|faces?)$/.test(w)
      ? "face"
      : /^point/.test(w)
        ? "point"
        : /^head/.test(w)
          ? "headed"
          : /^r[ua]n$/.test(w)
            ? "run"
            : /^open/.test(w)
              ? "face"
              : w;
}
const windy = (f: Found, m: Material): boolean =>
  f.kind === "compass" &&
  (/\bwind/i.test(f.col.name) ||
    (!!f.speed &&
      /\bwind|\bblew\b|\bgusts?\b/i.test(`${f.speed.name} ${m.wrote ?? m.text}`) &&
      !/\b(?:current|flow|swim|flight|travel)/i.test(f.col.name)) ||
    (/\bwinds? (?:came|blew|blow|from|direction)/i.test(m.wrote ?? m.text) && /^(?:dir(?:ection)?|wd)$/i.test(f.col.name.trim())));
function offerSaid(f: Found, t: Table, m: Material): string {
  const w = f.n
      ? low(sayCol(t, f.n.name))
      : low(
          t.rowName && !/^(?:ids?|n|nos?|rows?|numbers?|ref)$/i.test(t.rowName)
            ? /(?:deer|sheep|fish)$/i.test(t.rowName)
              ? t.rowName
              : plural(t.rowName, 2)
            : "cases",
        ),
    who = w.split(" ").length < 3 && !/^(?:rows?|n|no|count|freq)/.test(w) ? w : "cases";
  return f.kind === "compass"
    ? windy(f, m)
      ? "where the wind blew from, a dot for each reading round a compass"
      : `which way the ${who} ${verbOf(f, m, "")}, a dot each round a compass`
    : f.kind === "hour"
      ? `what time of day the ${who} came, a dot each round a 24-hour clock`
      : `what time of year the ${who} came, round the twelve months`;
}

/** The one kind of thing a title is about, where the file holds several: "Most hedgehogs came before midnight" from a log of cats, foxes and hedgehogs. Two of them make a comparison, and one ring of both would hide it. */
function only(t: Table, title: string, f: Found): { col: Col; level: number; name: string } | "two" | null {
  for (const c of t.cols) {
    if (c.made || c === f.col || c === f.speed || c === f.n || !c.levels || !c.lv || c.num || c.levels.length > 12) continue;
    const hit = c.levels
      .map((l, level) => ({ l: l.trim(), level }))
      .filter(
        ({ l }) =>
          /^[a-z][a-z' -]{2,28}$/i.test(l) &&
          !/^(?:yes|none|not .*|other|nothing|unknown|true|false|high|low|all|most|day|night|early|late)$/i.test(l) &&
          !dirOf(l) &&
          !zones(l, f.kind, f.both).length &&
          new RegExp(`\\b${l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:e?s)?\\b`, "i").test(title),
      );
    if (hit.length > 1) return "two";
    if (hit.length === 1) return { col: c, level: hit[0]!.level, name: low(hit[0]!.l) };
  }
  return null;
}
function build(f: Found, t: Table, given: Told, m: Material): ReturnType<Form["fromFile"]> {
  const one = only(t, given.title, f);
  if (one === "two") return { miss: "the title compares two kinds, and one ring holds them all together" };
  const text = m.wrote ?? m.text,
    wind = windy(f, m),
    whole = kept(t),
    rows0 = one ? whole.filter((i) => one.col.lv![i] === one.level) : whole,
    at0 = rows0.map((i) => (f.speed && has(f.speed, i) && f.speed.num![i] === 0 ? null : placeOf(f, i))),
    still = (k: number) =>
      (at0[k] === null && !!f.speed && has(f.speed, rows0[k]!) && CALM.test((f.col.raw[rows0[k]!] ?? "").trim() || "")) ||
      (at0[k] === null && !!f.speed && has(f.speed, rows0[k]!) && f.speed.num![rows0[k]!] === 0),
    keep = rows0.map((_, k) => k).filter((k) => at0[k] !== null || still(k)),
    rows = keep.map((k) => rows0[k]!),
    at = keep.map((k) => at0[k]!),
    gone = rows0.length - keep.length;
  if (keep.length < 4) return { miss: "too few with a place on the round" };
  const n = f.n ? rows.map((i) => (has(f.n!, i) ? f.n!.num![i]! : 0)) : rows.map(() => 1),
    mine = at.flatMap((v, k) => (v === null ? [] : [{ i: k, at: v, n: n[k]!, v: null }])),
    S = share(mine, f.kind, f.both),
    kind = one && /^[a-z]+$/.test(one.name) && new RegExp(`\\b${one.name}(?:e?s)\\b`, "i").test(given.title) ? plural(one.name, 2) : "",
    /* 330 clips of hedgehogs are not 330 hedgehogs */ of1 =
      kind &&
      given.rowIs &&
      given.rowsAre &&
      /^[a-z]+$/i.test(given.rowIs) &&
      !new RegExp(`\\b(?:${one!.name}|${low(sayCol(t, one!.col.name)).replace(/[^a-z ]/gi, "")}|animal|species|bird)s?\\b`, "i").test(given.rowIs)
        ? `${one!.name} `
        : "",
    rowsAre = squash(
      (of1 && `${of1}${given.rowsAre}`) ||
        kind ||
        given.rowsAre ||
        (f.n && !/^(?:n|no|count|freq\w*|total|tally|number)\b/i.test(f.n.name)
          ? low(sayCol(t, f.n.name))
          : t.rowName && !/^(?:row|id|n)$/i.test(t.rowName)
            ? plural(t.rowName, 2)
            : wind
              ? "readings"
              : "cases"),
    ),
    rowIs = squash(of1 ? `${of1}${given.rowIs}` : kind ? one!.name : given.rowIs || (/s$/.test(rowsAre) ? rowsAre.slice(0, -1) : rowsAre));
  const verb = verbOf(f, m, given.title),
    first = told(given.title, f.kind, f.both, mine),
    pick = (): Zone[] => {
      const z0 = first.zones[0],
        c0 = z0 ? S(z0) : null;
      if (
        (first.lead && !z0) ||
        (z0 &&
          (FEW.test(given.title) ||
            /\b(?:no|none|only|less|fewer)\b/i.test(given.title) ||
            c0!.n / Math.max(1, c0!.of) > widthOf(z0, f.kind) / ROUND[f.kind]))
      )
        return first.zones;
      const said = given.strong.flatMap((x) => zones(x, f.kind, f.both));
      if (said.length) return pair(said, S, text);
      // The write-up's own sentence whose number the rows bear out.
      const near = text
        .split(/(?<=[.!?])\s+|\n+/)
        .flatMap((x) => zones(x, f.kind, f.both).map((z) => ({ z: settled(z, S, x), x })))
        .filter(({ z, x }) => {
          const { n: a, of } = S(z);
          return (
            a > 2 &&
            a / of > widthOf(z, f.kind) / ROUND[f.kind] &&
            new RegExp(`\\b${number(a)}\\b|\\b${Math.round((100 * a) / of)}(?:\\.\\d)?\\s?(?:%|per cent)`).test(x)
          );
        });
      if (near.length) return [near[0]!.z];
      const R = ROUND[f.kind],
        w = R / 4,
        step = f.kind === "compass" ? 45 : 1;
      let best: Zone | null = null,
        top = -1;
      for (let a = 0; a < (f.both ? R / 2 : R); a += step) {
        const c = S({ a, b: wrapped(a + w, R) || R }).n;
        if (c > top) {
          top = c;
          best = { a, b: wrapped(a + w, R) || R, said: "", at: 0, also: [] };
        }
      }
      const z = best!;
      return [
        {
          ...z,
          said:
            f.kind === "compass"
              ? `between ${pointOf(z.a, 16)} and ${pointOf(z.b, 16)}`
              : f.kind === "hour"
                ? `between ${hourName(z.a)} and ${hourName(z.b)}`
                : `from ${monthName(z.a)} to ${monthName(z.b - 1)}`,
        },
      ];
    },
    Z = pick(),
    over = overIn(given.title) ?? NaN;
  const id = t.cols.find(
      (c) =>
        c !== f.col &&
        (c.type === "label" || (c.type === "order" && !c.num)) &&
        new Set(rows.map((i) => c.raw[i])).size === rows.length &&
        rows.every((i) => /\d/.test(c.raw[i] ?? "") && (c.raw[i] ?? "").length < 14),
    ),
    extras = f.n
      ? []
      : t.cols
          .filter((c) => !c.made && c !== one?.col && c !== f.col && c !== id && c !== f.speed && (c.type === "number" || c.type === "group"))
          .slice(0, 4),
    few = rows.length <= 400;
  const dp = f.kind === "compass" ? (f.points ? 1 : Math.min(1, f.col.dp)) : 2,
    data = {
      rows: rows.length,
      cols: [
        made("at", at, dp, f.kind === "compass" ? "\u00b0" : undefined),
        ...(f.n ? [made("n", n)] : []),
        ...(f.speed
          ? [
              made(
                "v",
                rows.map((i) => (has(f.speed!, i) ? f.speed!.num![i]! : null)),
                f.speed.dp,
                f.speed.unit ?? SPEED.exec(f.speed.name)?.[0] ?? SPEED.exec(OVER.exec(given.title)?.[0] ?? "")?.[0],
              ),
            ]
          : []),
        ...(id && few
          ? [
              groups(
                "name",
                rows.map((i) => squash(id.raw[i] ?? "")),
              ),
            ]
          : []),
        ...(few
          ? extras.map((c, k) =>
              c.levels && c.lv
                ? groups(
                    `e${k}`,
                    rows.map((i) => (has(c, i) ? c.levels![c.lv![i]!]! : null)),
                    c.levels,
                  )
                : made(
                    `e${k}`,
                    rows.map((i) => (has(c, i) ? c.num![i]! : null)),
                    c.dp,
                    c.unit,
                  ),
            )
          : []),
      ],
    };
  const names = {
    at: f.kind === "compass" ? cap(sayCol(t, f.col.name)) : f.kind === "hour" ? "Time of day" : "Time of year",
    ...(f.n ? { n: cap(rowsAre) } : {}),
    ...(f.speed ? { v: cap(sayCol(t, f.speed.name)) } : {}),
    ...(id && few ? { name: cap(sayCol(t, id.name)) } : {}),
    ...(few ? Object.fromEntries(extras.map((c, k) => [`e${k}`, cap(sayCol(t, c.name))])) : {}),
    row: rowIs,
    rows: rowsAre,
  };
  const mean = text
    .split(/(?<=[.!?])\s+|\n+/)
    .some(
      (x) =>
        (/\b(?:mean|average|resultant)\b/i.test(x) &&
          /\b(?:direction|bearing|aspect|orientation|azimuth|vector|resultant)\b/i.test(x) &&
          !/\bordinary average\b/i.test(x)) ||
        (f.kind === "hour" && /\b(?:mean|average) (?:time|hour|bed ?time)\b/i.test(x)),
    );
  return finish(
    clock,
    {
      t,
      data,
      names,
      y: ["at"],
      by: "name",
      set: {
        kind: f.kind,
        ...(f.both ? { both: true } : {}),
        ...(wind ? { wind: true } : {}),
        ...(f.points ? { points: f.points } : {}),
        ...(f.step ? { step: f.step } : {}),
        ends: Z.flatMap((z) => [z.a, z.b]),
        said: Z.map((z) => z.said),
        verb,
        ...(mean ? { mean: true } : {}),
        ...(mean && /\b(?:spread|tight\w*|scatter\w*|concentrat\w*|cluster\w*|resultant|agree\w*|dispers\w*|consistent\w*)\b/i.test(text)
          ? { agree: true }
          : {}),
        ...(first.lead ? { lead: true } : {}),
        ...(Number.isFinite(over) && f.speed ? { over } : {}),
      },
      notes: [
        ...(one ? [`Only the ${number(rows0.length)} ${kind ? rowsAre : `rows for ${one.name}`} are drawn, of ${number(whole.length)}.`] : []),
        ...(gone
          ? [
              `${number(gone)} ${gone === 1 ? rowIs : rowsAre} had no ${f.kind === "compass" ? "direction" : "time"} and ${gone === 1 ? "is" : "are"} left out.`,
            ]
          : []),
      ],
    },
    given,
    text,
  );
}
void colOf;
