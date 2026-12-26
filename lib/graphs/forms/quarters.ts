import { CORNERS, cutOf, find, lineOf, other, pairOf, type Rung, type Said, type Spot, type Two } from "./quarters-read";
import {
  about,
  answers,
  cap,
  dots,
  fine,
  finish,
  groups,
  list,
  low,
  made,
  mean,
  median,
  number,
  plainScale,
  plural,
  r1,
  say,
  scale,
  set,
  short,
  squash,
  titleOf,
  under,
  word,
  wrap,
} from "./kit";
import { cuts, hit, type Box } from "@/components/graphs/draw/place";
import { written } from "../written";
import type { Line } from "@/components/graphs/draw/scene";
import type { Paper } from "../paper";
import type { Copied } from "../plan";
import type { Col } from "../table";
import type { Fault, Form, Graph, Made, Material, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Named things on two scales that are crossed on purpose, on a field divided where the scales are. The corner the title is about is outlined and its
 * things are dark, and each corner says in words what being there means. Scores of whole steps, as in a risk register, stand in squares, several to a
 * square and each with its name. Scores in between stand where they fall. Where the names don't fit, each thing has a number and the names stand under it.
 *
 * In the data: `name`, `x` and `y`. On the recipe: `set.pair` says which two scales these are, `cut` how the field is divided and `cx` and `cy` where, `line` the
 * least score the write-up counts as high (0 for none) and `op` how a score is made of the two.
 */
type D1 = { i: number; name: string; x: number; y: number };
type How = "said" | "mean" | "median" | "mid";
const X = (g: Graph) => g.r.names?.x ?? "Across",
  Y = (g: Graph) => g.r.names?.y ?? "Up",
  pairIs = (g: Graph) => pairOf(set(g, "pair", "risk" as string));
const things = (g: Graph): D1[] => {
  const x = g.val("x"),
    y = g.val("y");
  return Array.from({ length: g.n }, (_, i) => i).flatMap((i) =>
    x[i] === null || y[i] === null || x[i] === undefined || y[i] === undefined ? [] : [{ i, name: word(g, "name", i), x: x[i]!, y: y[i]! }],
  );
};
const range = (g: Graph, k: "xr" | "yr"): [number, number] => {
    const r = set(g, k, [0, 0] as number[]);
    return [r[0] ?? 0, r[1] ?? 0];
  },
  stepWords = (g: Graph, k: "xw" | "yw"): string[] => set(g, k, [] as string[]);
const cutsOf = (g: Graph, D = things(g)): { how: How; x: number; y: number } => {
  const how = set(g, "cut", "mid" as string) as How,
    v = (f: (q: number[]) => number) => ({ how, x: f(D.map((d) => d.x)), y: f(D.map((d) => d.y)) });
  return D.length && how === "mean" ? v(mean) : D.length && how === "median" ? v(median) : { how, x: set(g, "cx", 3), y: set(g, "cy", 3) };
};
/** In squares while every score is one of the steps, which an edit can end. */
const squared = (g: Graph, D: D1[]): boolean => {
  const a = range(g, "xr"),
    b = range(g, "yr");
  return (
    set(g, "cells", false) &&
    D.every((d) => Number.isInteger(d.x) && Number.isInteger(d.y) && d.x >= a[0] && d.x <= a[1] && d.y >= b[0] && d.y <= b[1])
  );
};
const scoreOf = (g: Graph): ((d: { x: number; y: number }) => number) => (set(g, "op", "" as string) === "+" ? (d) => d.x + d.y : (d) => d.x * d.y),
  sayX = (g: Graph, v: number) => say(v, g.col("x")?.dp ?? 0, g.col("x")?.unit),
  sayY = (g: Graph, v: number) => say(v, g.col("y")?.dp ?? 0, g.col("y")?.unit);

/* ---------------- what the title is about ---------------- */

/** The part of the field that is dark: a corner, a half, or every square at or over the line. */
type Part = { top: boolean; at: Spot; key: string };
const spotOf = (d: { x: number; y: number }, c: { x: number; y: number }): Spot => `${d.x > c.x ? "h" : "l"}${d.y > c.y ? "h" : "l"}` as Spot,
  fits = (a: Spot, b: Spot): boolean => (b[0] === "*" || a[0] === b[0]) && (b[1] === "*" || a[1] === b[1]);
/** The corner words put a thing in: "likely and serious", "important but done badly". */
function spoken(g: Graph, t: string): Spot {
  const p = pairIs(g);
  if (p.id === "both") {
    const word = (h: string) =>
        low(other(h))
          .split(/\s+/)
          .filter((w) => !/^(?:the|our|a|an|your)$/.test(w))
          .pop() ?? "",
      to = /\b(more|less) to (.+?)(?: than\b|[,.;]|$)/i.exec(t) ?? /\b(more|less)\b.*\bto (.+?) than\b/i.exec(t);
    if (to) {
      const up = to[2]!.toLowerCase().includes(word(Y(g))),
        across = to[2]!.toLowerCase().includes(word(X(g)));
      if (up !== across) return up === /more/i.test(to[1]!) ? "lh" : "hl";
    }
  }
  const one = (h: RegExp, l: RegExp) => {
    const a = h.test(t),
      b = l.test(t);
    return a === b ? "*" : a ? "h" : "l";
  };
  return `${one(p.xh, p.xl)}${one(p.yh, p.yl)}` as Spot;
}
const HIGH =
  /\b(?:high(?:est)?[- ](?:risks?|scoring|priority)|scor\w+|top risks?|biggest risks?|worst risks?|red|(?:is|are|was|were|rated) (?:very )?high)\b/i;
function partOf(g: Graph): Part {
  const D = things(g),
    c = cutsOf(g, D),
    t = titleOf(g),
    th = set(g, "line", 0),
    key = [...g.r.title.matchAll(/\{(F\d+)\}/g)].map((m) => g.fact(m[1])?.key ?? "").find((k) => /^(?:pct-)?(?:in|top)\b/.test(k)) ?? "",
    said = spoken(g, t),
    hot = pairIs(g).hot;
  if (/^(?:pct-)?top/.test(key)) return { top: true, at: hot, key };
  const at = /^(?:pct-)?in:(..)/.exec(key)?.[1] as Spot | undefined;
  if (at) return { top: false, at, key };
  if (th && HIGH.test(t)) return { top: true, at: hot, key };
  if (said !== "**") return { top: th > 0 && said === "hh", at: said, key };
  const names = ((L) => D.filter((d) => L.includes(d.name)))(named(g));
  if (names.length) {
    const n = CORNERS.map((q) => ({ q, n: names.filter((d) => spotOf(d, c) === q).length })).sort((a, b) => b.n - a.n)[0]!;
    if (th && names.every((d) => scoreOf(g)(d) >= th)) return { top: true, at: hot, key };
    return { top: false, at: n.q, key };
  }
  return { top: th > 0, at: hot, key };
}
const member = (g: Graph, p: Part, c = cutsOf(g)): ((d: { x: number; y: number }) => boolean) => {
  const th = set(g, "line", 0),
    s = scoreOf(g);
  return p.top ? (d) => s(d) >= th : (d) => fits(spotOf(d, c), p.at);
};
const saidOf = (g: Graph, at: Spot): Said => pairIs(g).say(at, X(g), Y(g)),
  COMMON =
    /^(?:that|this|with|without|from|them|they|their|than|most|more|less|high|highest|score[ds]?|scoring|risks?|hazards?|gives?|small|large|share|ideas?|likely|serious|important|down|over|into|matters?|good|badly?|well)$/;
/** The things a title speaks of, by a word of four letters or more that no other thing has, or by the whole of a short name. */
const told1 = new WeakMap<Graph, string[]>();
function named(g: Graph): string[] {
  const had = told1.get(g);
  if (had) return had;
  const is = speaks(g);
  told1.set(g, is);
  return is;
}
function speaks(g: Graph): string[] {
  const all = g.col("name")?.levels ?? [],
    cut = (t: string) =>
      t
        .toLowerCase()
        .split(/[^\p{L}\d]+/u)
        .filter(Boolean),
    T = cut(titleOf(g)),
    many = cut(`${g.many()} ${g.r.names.row ?? ""} ${X(g)} ${Y(g)}`),
    W = all.map((n) => cut(n).filter((w) => w.length > 3 && !COMMON.test(w) && !many.includes(w))),
    like = (a: string, b: string) => {
      const k = Math.max(4, Math.min(a.length, b.length) - (Math.min(a.length, b.length) > 5 ? 2 : 0));
      return a === b || (Math.abs(a.length - b.length) < 4 && a.length > 3 && b.length > 3 && a.slice(0, k) === b.slice(0, k));
    };
  return all.filter(
    (n, i) =>
      W[i]!.some((w) => !W.some((o, j) => j !== i && o.includes(w)) && T.some((t) => like(t, w))) ||
      ` ${T.join(" ")} `.includes(` ${cut(n).join(" ")} `),
  );
}

/* ---------------- from the files ---------------- */

const ROW: Record<string, string> = {
  risk: "risk",
  holders: "stakeholder",
  growth: "product",
  urgent: "task",
  effort: "idea",
  ease: "idea",
  worth: "option",
  both: "topic",
  deliver: "feature",
};
const oneOf = (q: Two, told: Told, t: Table): string => {
  for (const w of [told.rowIs, q.of, t.rowName]) {
    const s = low(squash((w ?? "").replace(/\b(?:name|title|description|event)s?\b(?=.*\S|$)/gi, " ").replace(/\([^)]*\)/g, " ")));
    if (s && s.split(" ").length <= 3 && !/^(?:rows?|names?|id|code|no|number|index|items?|what|ref|x|v\d*)$/i.test(s)) return s;
  }
  return ROW[q.pair.id] ?? "item";
};
const tidy = (n: string): string => {
  const s = squash(n).replace(/[.;,]$/, "");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
function build(q: Two, told: Told, t: Table, m: Material): Made {
  const text = m.wrote ?? m.text,
    cut = cutOf(q, text),
    line = lineOf(q, text),
    one = oneOf(q, told, t),
    many = squash(told.rowsAre ?? "") ? low(squash(told.rowsAre!)) : plural(one, 2),
    cells = q.x.steps && q.y.steps,
    op = line ? q.op || "x" : q.pair.id === "risk" && cells ? q.op : "",
    r = (v: Rung) => [v.lo, v.hi],
    late = q.things.some((d) => d.after);
  const data = {
      rows: q.things.length,
      cols: [
        groups(
          "name",
          q.things.map((d) => tidy(d.name)),
        ),
        made(
          "x",
          q.things.map((d) => d.x),
          q.x.dp,
          q.x.unit,
        ),
        made(
          "y",
          q.things.map((d) => d.y),
          q.y.dp,
          q.y.unit,
        ),
      ],
    },
    notes: string[] = [];
  if (q.gone.length)
    notes.push(
      `${q.gone.length > 3 ? `${q.gone.length} ${many}` : list(q.gone)} ${q.gone.length === 1 ? "has" : "have"} no score and ${q.gone.length === 1 ? "is" : "are"} left out.`,
    );
  if (q.each > 1) notes.push(`Each ${one}'s place is the average of its answers, about ${q.each} to each.`);
  if (q.before) notes.push(`These are the scores before anything was done about them.${late ? ` Press one for its scores afterwards.` : ""}`);
  if (line)
    notes.push(
      `${q.Y} ${op === "+" ? "plus" : "times"} ${low(q.X)} makes the score.${q.high === line && !new RegExp(`\\b${line}\\b`).test(text) ? ` The file calls those of ${line} and over high.` : ""}`,
    );
  return finish(
    quarters,
    {
      t,
      data,
      y: ["y", "x"],
      names: { name: cap(one), x: q.X, y: q.Y, row: one, rows: many },
      set: {
        pair: q.pair.id,
        cut: cut.how,
        cx: cut.x,
        cy: cut.y,
        line,
        op,
        cells,
        xr: r(q.x),
        yr: r(q.y),
        ...(q.x.words ? { xw: q.x.words } : {}),
        ...(q.y.words ? { yw: q.y.words } : {}),
        rated: q.x.rated && q.y.rated,
        ...(late ? { then: q.things.map((d) => (d.after ? `${low(q.X)} ${low(d.after[0])}, ${low(q.Y)} ${low(d.after[1])}` : "")) } : {}),
      },
      notes,
    },
    told,
    text,
  );
}

/**
 * The rows of an answer as a table of their own, where they are a set of things and each has the two scores that make four corners: how much it
 * matters and how well it is done. Five things or more; two or three are a comparison, and corners with two things in them are no map.
 */
function asTable(p: Copied, paper: Paper): Table | null {
  if (
    !["sides", "pairs", "dots"].includes(p.kind) ||
    p.across.length !== 2 ||
    p.rows.length < 5 ||
    p.rows.some((r) => r.cells.length !== 2 || r.cells.some((c) => !c || (!!c.bound && c.bound !== "~") || !!c.out))
  )
    return null;
  const base = paper.m.tables[0],
    n = p.rows.length;
  if (!base) return null;
  const num = (j: 0 | 1): Col => {
    const c = p.rows.map((r) => r.cells[j]!),
      dp = Math.max(...c.map((x) => x.dp));
    return {
      name: p.across[j]!.name,
      type: "number",
      raw: c.map((x) => x.v.toFixed(dp)),
      num: c.map((x) => x.v),
      dp,
      ...(p.unit ? { unit: p.unit } : {}),
    } as unknown as Col;
  };
  return {
    id: base.id,
    from: base.from,
    n,
    cols: [{ name: cap(p.rowIs || "name"), type: "label", raw: p.rows.map((r) => r.name) } as unknown as Col, num(0), num(1)],
    left: [],
    keep: new Uint8Array(n).fill(1),
    notes: [],
    rowName: p.rowIs,
    made: true,
  };
}

/* ---------------- how many words there is room for ---------------- */

const words = (ts: readonly string[]): number =>
    ts
      .join(" ")
      .split(/\s+/)
      .filter((w) => /[a-z]/i.test(w) && !/^[A-Z]{1,2}\d{1,3}$/.test(w)).length,
  LIMIT = 40,
  HOW = 5,
  ROWS = 16;
type Rungs = {
  count: string;
  /** Every corner says what it is, or only the dark one and the one across from it. */ corners: boolean | "none";
  /** What the line is, under the large number. */ score: boolean;
};
function saidOn(g: Graph, tight = g.brief): Rungs {
  const D = things(g),
    n = `${number(D.length, 0)} ${D.length === 1 ? (g.r.names.row ?? "thing") : g.many()}`,
    p = partOf(g),
    c = cutsOf(g, D),
    th = set(g, "line", 0),
    cells = squared(g, D),
    avg = c.how === "mean" ? " Lines mark the averages." : c.how === "median" ? " Half stand each side of a line." : "",
    score = p.top ? ` Bold ones score ${th} or more.` : "";
  const long = cells
      ? `${n}, each in the square of its two scores.`
      : `${n}, each placed by its two ${g.col("x")?.unit || g.col("y")?.unit ? "figures" : "scores"}.`,
    kind = g.col("x")?.unit || g.col("y")?.unit ? "figures" : "scores",
    plain = `${n}, placed by two ${kind}.`,
    own =
      HOW +
      words([
        titleOf(g),
        X(g),
        Y(g),
        ...(g.r.notes ?? []).filter((q) => /\bleft out\b/.test(q)),
        "of",
        saidOf(g, p.at).label,
        ...(D.length > ROWS ? ["more are named when pressed"] : []),
      ]),
    rest = (all: boolean | "none") =>
      (all === "none" ? 0 : 1) * words(CORNERS.filter((q) => q !== p.at && (all || q === cross(p.at))).map((q) => saidOf(g, q).label));
  const rungs: Rungs[] = [
    { count: long + (score || avg), corners: true, score: false },
    { count: long + avg, corners: true, score: false },
    { count: plain + avg, corners: true, score: false },
    { count: `${n}, a dot each.${avg}`, corners: true, score: false },
    { count: `${n}, a dot each.`, corners: true, score: false },
    { count: `${n}, a dot each.${avg}`, corners: false, score: false },
    { count: `${n}, a dot each.`, corners: false, score: false },
    { count: `${n}, a dot each.`, corners: "none", score: false },
  ];
  if (!tight) return rungs[0]!;
  return rungs.find((q) => own + words([q.count]) + rest(q.corners) <= LIMIT) ?? rungs.at(-1)!;
}
const cross = (a: Spot): Spot => `${a[0] === "h" ? "l" : a[0] === "l" ? "h" : "*"}${a[1] === "h" ? "l" : a[1] === "l" ? "h" : "*"}` as Spot;

/* ---------------- the drawing ---------------- */

type Field = { D: D1[]; hot: (d: D1) => boolean; part: Part; c: { how: How; x: number; y: number } };
const sets = new WeakMap<Graph, Field>();
const setOf = (g: Graph): Field => {
  const had = sets.get(g);
  if (had) return had;
  const is = setIn(g);
  sets.set(g, is);
  return is;
};
const setIn = (g: Graph): Field => {
  const D = things(g),
    c = cutsOf(g, D),
    part = partOf(g);
  return { D, hot: member(g, part, c), part, c };
};
/** The dark ones first, the worst or the best of them at the top, and the rest corner by corner. */
const order = (g: Graph, q: Field): D1[] => {
  const s = scoreOf(g),
    hot = pairIs(g).hot,
    rank = (d: D1) => (hot === "hh" ? s(d) : d.y - d.x),
    at = (d: D1) => (q.hot(d) ? -1 : CORNERS.indexOf(spotOf(d, q.c)));
  return [...q.D].sort((a, b) => at(a) - at(b) || rank(b) - rank(a) || a.i - b.i);
};
/** Up to sixteen things have their names on the picture: the dark ones, and then those nearest to being so. */
const shown = (g: Graph, q: Field): Set1 => {
  if (q.D.length <= ROWS) return new Set(q.D.map((d) => d.i));
  const s = scoreOf(g),
    hot = pairIs(g).hot,
    me = named(g),
    rank = (d: D1) => (me.includes(d.name) ? 1e6 : 0) + (q.hot(d) ? 1e5 : 0) + (hot === "hh" ? s(d) : d.y - d.x);
  return new Set(
    [...q.D]
      .sort((a, b) => rank(b) - rank(a) || a.i - b.i)
      .slice(0, ROWS)
      .map((d) => d.i),
  );
};
type Set1 = Set<number>;
const Z = (s: Scene) => s.tag - 1,
  H = 1.24;

function draw(s: Scene, g: Graph): void {
  const q = setOf(g);
  if (!q.D.length) {
    s.h = 40;
    return;
  }
  if (squared(g, q.D)) {
    const save = plan(s, g, q);
    squares(s, g, q, save);
  } else field(s, g, q);
  tell(s, g, q);
}
/** The room at the left for the upright scale's numbers and its name, which stands over them where it is short. */
function margin(s: Scene, g: Graph, ticks: readonly string[]): { L: number; yIn: boolean; xIn: boolean; tk: number } {
  const tk = s.phone ? 12 : 13,
    w = (t: string) => s.m(t, tk, "r"),
    most = s.phone ? 70 : 150,
    yIn = w(Y(g)) <= most,
    L = Math.ceil(Math.max(...ticks.map(w), yIn ? w(Y(g)) : 0)) + (s.phone ? 9 : 13);
  return { L, yIn, xIn: w(X(g)) <= L - 8, tk };
}
/** What each corner means, over and under the field, and how many are in the dark one. Gives the room taken over it. */
function corners(
  s: Scene,
  g: Graph,
  q: Field,
  o: { L: number; R: number; mid: number; /** Where the dark squares begin on the top row. */ from: number },
): { over: number; write: (T: number, B: number) => number } {
  const S = saidOn(g),
    big = s.phone ? 21 : 25,
    n = q.D.filter(q.hot).length,
    half = q.part.at.includes("*"),
    place = (half ? `${q.part.at[0] === "*" ? "l" : q.part.at[0]}${q.part.at[1] === "*" ? "h" : q.part.at[1]}` : q.part.at) as Spot,
    room = (c: Spot) => {
      const at = c[0] === "l" ? o.L : c === place ? o.from : o.mid;
      return { x: at, w: (c[0] === "l" ? (`h${c[1]}` === place ? o.from : o.mid) - 10 : o.R) - at };
    };
  const lines = (c: Spot): Line[] => {
    const me = c === place,
      w = room(c).w,
      t = me ? saidOf(g, q.part.at).label : S.corners === true || (!S.corners && c === cross(place)) ? saidOf(g, c).label : "";
    if (!t) return [];
    const L = wrap(t, w, s.tag, me ? "b" : "r", s.m).map(
      (text): Line => ({ text, weight: me ? "b" : "r", ...(me ? {} : { tone: "muted" as const }) }),
    );
    return me ? [{ text: `${n} of ${q.D.length}`, size: big, weight: "f" }, ...L] : L;
  };
  const all = CORNERS.map((c) => ({ c, l: s.words ? lines(c) : [], ...room(c) })),
    tall = (y: string) => Math.max(0, ...all.filter((a) => a.c[1] === y).map((a) => s.size(a.l).h));
  return {
    over: tall("h") + 8,
    write: (T, B) => {
      for (const a of all) if (a.l.length) s.write(a.c === place ? "finding" : "ground>guides", a.l, a.x, a.c[1] === "h" ? T - 8 - s.size(a.l).h : B);
      return B + tall("l");
    },
  };
}
/** The scales' own names. The upright one stands over its numbers, the other before its own, and each on a row to itself where it is too long. */
function scaleNames(s: Scene, g: Graph, M: ReturnType<typeof margin>, T: number, foot: number, R: number): number {
  const n = (t: string): Line[] => [{ text: t, size: M.tk, tone: "muted" }];
  if (M.yIn) s.write("ground", n(Y(g)), 0, T - M.tk * H - 5);
  if (M.xIn) {
    s.write("ground", n(X(g)), 0, foot);
    return foot + M.tk * H;
  }
  s.write("ground", n(X(g)), R, foot + M.tk * H + 1, "end");
  return foot + 2 * M.tk * H + 1;
}

/* ---------------- in squares ---------------- */

type Item = { d: D1; lines: string[]; h: number };
/** How the squares are filled: with names, where each fits its own, or with numbers and the names under them. */
type Plan = { names: boolean; at: Map<string, Item[]>; no: Map<number, number>; high: number[] };
const PAD = 11,
  NEXT = 9;
function plan(s: Scene, g: Graph, q: Field): Plan {
  const [x0, x1] = range(g, "xr"),
    [y0, y1] = range(g, "yr"),
    M = margin(s, g, stepTexts(g, "y")),
    cw = (s.w - 1 - M.L) / (x1 - x0 + 1),
    z = Z(s),
    O = order(g, q),
    no = numbered(g, q),
    at = new Map<string, Item[]>(),
    few = shown(g, q),
    w = cw - 2 * PAD - 15;
  let names = !s.phone && s.words;
  for (const d of O) {
    const bold = q.hot(d),
      l = few.has(d.i) ? wrap(d.name, w, z, bold ? "b" : "r", s.m) : [""];
    if (l.length > 4 || l.some((t) => s.m(t, z, bold ? "b" : "r") > w)) names = false;
    const k = `${d.x} ${d.y}`,
      L = at.get(k) ?? [];
    L.push({ d, lines: l, h: l.length * z * H });
    at.set(k, L);
  }
  const tallest = (y: number) =>
      Math.max(
        0,
        ...Array.from({ length: x1 - x0 + 1 }, (_, i) => at.get(`${x0 + i} ${y}`)).map((L) =>
          L ? L.reduce((n, t) => n + t.h, 0) + (L.length - 1) * NEXT + 2 * PAD : 0,
        ),
      ),
    least = s.phone ? 44 : 50;
  let high = Array.from({ length: y1 - y0 + 1 }, (_, i) => Math.max(least, tallest(y1 - i)));
  if (names && high.reduce((a, b) => a + b, 0) > Math.max(560, s.w * 0.95)) names = false;
  if (!names) {
    const per = perRow(s, cw);
    high = Array.from({ length: y1 - y0 + 1 }, (_, i) =>
      Math.max(least, ...Array.from({ length: x1 - x0 + 1 }, (_, j) => 14 + Math.ceil((at.get(`${x0 + j} ${y1 - i}`)?.length ?? 0) / per) * CHIP)),
    );
  }
  return { names, at, no, high };
}
const CHIP = 21,
  perRow = (s: Scene, cw: number): number => Math.max(1, Math.floor((cw - 8) / chipW(s))),
  chipW = (s: Scene): number => 13 + s.m("88", Z(s) - 1, "b") + 4;
const stepTexts = (g: Graph, k: "x" | "y"): string[] => {
  const [a, b] = range(g, `${k}r`),
    w = stepWords(g, `${k}w`);
  return Array.from({ length: b - a + 1 }, (_, i) => w[i] ?? String(a + i));
};

function squares(s: Scene, g: Graph, q: Field, P: Plan): void {
  const [x0, x1] = range(g, "xr"),
    [y0, y1] = range(g, "yr"),
    M = margin(
      s,
      g,
      stepTexts(g, "y").flatMap((t) => (s.phone ? t.split(" ") : [t])),
    ),
    R = s.w - 1,
    n = x1 - x0 + 1,
    m = y1 - y0 + 1,
    cw = (R - M.L) / n,
    left = (x: number) => M.L + (x - x0) * cw,
    xs = Array.from({ length: n }, (_, i) => x0 + i),
    ys = Array.from({ length: m }, (_, i) => y1 - i),
    inside1 = member(g, q.part, q.c),
    hot = (x: number, y: number) => inside1({ x, y });
  const top = xs.find((x) => hot(x, y1)) ?? xs.find((x) => ys.some((y) => hot(x, y))) ?? x0,
    firstRight = xs.find((x) => x > q.c.x) ?? x1,
    C = corners(s, g, q, { L: M.L, R, mid: left(firstRight), from: left(Math.max(top, q.part.at[0] === "l" ? x0 : top)) }),
    T = C.over + (M.yIn ? 0 : M.tk * H + 3),
    tops = P.high.reduce((a, h) => [...a, a.at(-1)! + h], [T]),
    B = tops.at(-1)!,
    topOf = (y: number) => tops[y1 - y]!;
  if (!M.yIn) s.write("ground", [{ text: Y(g), size: M.tk, tone: "muted" }], 0, 0);
  /* the ground */
  s.line(
    "ground",
    [...xs.slice(1).map((x) => `M${r1(left(x))} ${r1(T)}V${r1(B)}`), ...ys.slice(1).map((y) => `M${r1(M.L)} ${r1(topOf(y))}H${r1(R)}`)].join(""),
    "gx-grid",
  );
  fine(s, "ground", "quiet", `M${r1(M.L)} ${r1(T)}H${r1(R)}V${r1(B)}H${r1(M.L)}Z`, 1);
  const zz = M.tk;
  ys.forEach((y) => {
    const t = stepTexts(g, "y")[y - y0]!,
      L = (s.phone ? t.split(" ") : [t]).map((text): Line => ({ text, size: zz, tone: "muted", tick: true }));
    s.write("ground", L, M.L - 8, topOf(y) + (P.high[y1 - y]! - s.size(L).h) / 2, "end");
  });
  const foot = B + 7,
    tight = xs.some((x) => {
      const L = wrap(stepTexts(g, "x")[x - x0]!, cw - 4, zz, "r", s.m);
      return L.length > 2 || L.some((l) => s.m(l, zz, "r") > cw - 3);
    });
  xs.forEach((x) => {
    const t = stepTexts(g, "x")[x - x0]!,
      L = wrap(t, cw - 4, zz, "r", s.m),
      wide = tight;
    if (wide && x !== x0 && x !== x1) return;
    const lines = (wide ? [t] : L).map((text): Line => ({ text, size: zz, tone: "muted", tick: true }));
    if (wide) s.write("ground", lines, x === x0 ? M.L : R, foot, x === x0 ? "start" : "end");
    else s.write("ground", lines, left(x) + cw / 2, foot, "middle");
  });
  const two = !tight && xs.some((x) => wrap(stepTexts(g, "x")[x - x0]!, cw - 4, zz, "r", s.m).length > 1),
    end = scaleNames(s, g, M, T, foot, R) + (two ? zz * H : 0);
  /* the lines between the corners, and the dark ones' own outline */
  if (!q.part.top) {
    const yr = ys.filter((y) => y > q.c.y).at(-1)!;
    s.line("guides", `M${r1(left(firstRight))} ${r1(T)}V${r1(B)}M${r1(M.L)} ${r1(topOf(yr) + P.high[y1 - yr]!)}H${r1(R)}`, "gx-axis");
  }
  const seg: string[] = [],
    is = (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && hot(x, y);
  for (const x of xs)
    for (const y of ys) {
      if (!hot(x, y)) continue;
      const a = left(x),
        b = left(x + 1),
        u = topOf(y),
        v = u + P.high[y1 - y]!;
      if (!is(x, y + 1)) seg.push(`M${r1(a)} ${r1(u)}H${r1(b)}`);
      if (!is(x, y - 1)) seg.push(`M${r1(a)} ${r1(v)}H${r1(b)}`);
      if (!is(x - 1, y)) seg.push(`M${r1(a)} ${r1(u)}V${r1(v)}`);
      if (!is(x + 1, y)) seg.push(`M${r1(b)} ${r1(u)}V${r1(v)}`);
    }
  if (seg.length) s.line("finding", seg.join(""), "gx-arrow");
  /* the things */
  const rad = s.phone ? 4 : 4.6,
    z = Z(s),
    at = new Map<number, [number, number]>(),
    late: (() => void)[] = [],
    who = shown(g, q);
  for (const [k, L] of P.at) {
    const [x, y] = k.split(" ").map(Number) as [number, number],
      bx = left(x),
      by = topOf(y);
    if (P.names) {
      let yy = by + PAD;
      for (const t of L) {
        const px = bx + PAD + rad,
          dark = q.hot(t.d);
        at.set(t.d.i, [px, yy + (z * H) / 2]);
        if (t.lines[0]) {
          const top1 = yy;
          late.push(() =>
            s.write(
              dark ? "finding" : "groups",
              t.lines.map((text) => ({ text, size: z, weight: dark ? ("b" as const) : ("r" as const), row: true })),
              px + rad + 6,
              top1,
            ),
          );
        }
        yy += t.h + NEXT;
      }
    } else {
      const per = perRow(s, cw),
        w = chipW(s),
        rowsN = Math.ceil(L.length / per),
        y1s = by + (P.high[y1 - y]! - rowsN * CHIP) / 2;
      L.forEach((t, j) => {
        const row = Math.floor(j / per),
          inRow = Math.min(per, L.length - row * per),
          px = bx + (cw - inRow * w + 4) / 2 + (j % per) * w + rad,
          py = y1s + row * CHIP + CHIP / 2,
          dark = q.hot(t.d);
        at.set(t.d.i, [px, py]);
        if (who.has(t.d.i))
          late.push(() =>
            s.write(
              dark ? "finding>marks" : "groups>marks",
              [{ text: String(P.no.get(t.d.i)), size: z - 1, weight: dark ? "b" : "r" }],
              px + rad + 4,
              py - (z - 1) * 0.62,
            ),
          );
      });
    }
  }
  put(s, q, at, rad);
  for (const f of late) f();
  let y = C.write(T - (M.yIn ? 0 : 0), end + 5);
  if (!P.names) y = names(s, g, q, P.no, y + (s.phone ? 14 : 16));
  s.h = y + 4;
  answer(s, g, q, at);
}
function put(s: Scene, q: Field, at: Map<number, [number, number]>, rad: number): void {
  const xy = (L: D1[]) => L.map((d) => at.get(d.i)!),
    a = q.D.filter((d) => !q.hot(d)),
    b = q.D.filter(q.hot);
  if (a.length) dots(s, "marks", "soft", xy(a), rad);
  if (b.length) dots(s, "finding", "strong", xy(b), rad * 1.08);
}
const answer = (s: Scene, g: Graph, q: Field, at: Map<number, [number, number]>): void => {
  const O = order(g, q);
  answers(
    s,
    quarters,
    g,
    O.map((d) => ({ x: at.get(d.i)![0], y: at.get(d.i)![1], k: d.i, shade: q.hot(d) ? ("strong" as const) : ("soft" as const) })),
    O.filter(q.hot).map((d) => d.i),
  );
};
/** Those with a name on the picture, numbered from the first dark one. */
const numbered = (g: Graph, q: Field): Map<number, number> => {
  const who = shown(g, q);
  return new Map(
    order(g, q)
      .filter((d) => who.has(d.i))
      .map((d, i) => [d.i, i + 1]),
  );
};
/** The names by their numbers, the dark ones first. */
function names(s: Scene, g: Graph, q: Field, no: Map<number, number>, top: number): number {
  if (!s.words) return top;
  const z = Z(s),
    who = shown(g, q),
    O = order(g, q).filter((d) => who.has(d.i)),
    gap = 22,
    cols = s.w >= 480 && O.length > 4 ? 2 : 1,
    w = (s.w - gap * (cols - 1)) / cols,
    num = Math.max(...O.map((d) => s.m(String(no.get(d.i)), z, "b"))),
    per = Math.ceil(O.length / cols);
  let deep = top;
  for (let c = 0; c < cols; c++) {
    let y = top;
    const x = c * (w + gap);
    for (const d of O.slice(c * per, (c + 1) * per)) {
      const dark = q.hot(d),
        L = wrap(d.name, w - 14 - num - 10, z, dark ? "b" : "r", s.m);
      dots(s, dark ? "finding>marks" : "groups>marks", dark ? "strong" : "soft", [[x + 5, y + (z * H) / 2]], 4);
      s.write(dark ? "finding>marks" : "groups>marks", [{ text: String(no.get(d.i)), size: z, weight: dark ? "b" : "r" }], x + 15 + num, y, "end");
      s.write(
        dark ? "finding" : "groups",
        L.map((text) => ({ text, size: z, weight: dark ? ("b" as const) : ("r" as const), row: true })),
        x + 15 + num + 9,
        y,
      );
      y += L.length * z * H + 6;
    }
    deep = Math.max(deep, y);
  }
  return deep;
}

/* ---------------- where they fall ---------------- */

type Put = { d: D1; box: Box; lines: string[]; lead?: [number, number, number, number] };
function field(s: Scene, g: Graph, q: Field): void {
  const R = s.w - 1,
    dx = q.D.map((d) => d.x),
    dy = q.D.map((d) => d.y),
    ends = (V: number[], c: number, pad: number) => {
      const a = Math.min(...V, c),
        b = Math.max(...V, c),
        p = (b - a || 1) * pad;
      return [a - p, b + p] as const;
    },
    tall = s.phone ? Math.round(s.w * 0.92) : Math.round(Math.min(440, s.w * 0.64)),
    rad = s.phone ? 4.2 : 4.8,
    unit = (k: "x" | "y") => g.col(k)?.unit,
    O = order(g, q),
    no = numbered(g, q),
    want = O.filter((d) => no.has(d.i));
  /** Everything a place needs, with this much of the scale left clear at each side for names to stand in. */
  const geo = (pad: number) => {
    const [ya, yb] = ends(dy, q.c.y, 0.07),
      yt = plainScale(ya, yb, 0, 1, { n: 5, unit: unit("y") }).ticks,
      M = margin(
        s,
        g,
        yt.map((t) => t.text),
      ),
      L = M.L,
      [xa, xb] = ends(dx, q.c.x, pad),
      xs = plainScale(xa, xb, L, R, { n: s.phone ? 4 : 6, unit: unit("x") }).ticks.filter((t) => t.v >= xa && t.v <= xb),
      fx = scale(xa, xb, L, R),
      mid = fx(q.c.x),
      C = corners(s, g, q, { L, R, mid, from: q.part.at[0] === "h" ? mid : L }),
      T = C.over + (M.yIn ? 0 : M.tk * H + 3),
      B = T + tall,
      fy = scale(ya, yb, B, T),
      cy = fy(q.c.y);
    // Two in one place stand side by side.
    const at = new Map<number, [number, number]>(),
      here: D1[][] = [];
    for (const d of q.D) {
      const G = here.find((l) => l.some((o) => Math.hypot(fx(o.x) - fx(d.x), fy(o.y) - fy(d.y)) < 2 * rad));
      if (G) G.push(d);
      else here.push([d]);
    }
    for (const G of here) {
      const y = mean(G.map((d) => fy(d.y)));
      G.sort((a, b) => a.x - b.x).forEach((d, i) => {
        const half = ((G.length - 1) / 2) * (2 * rad + 2.5),
          x0 = Math.max(L + rad + half, Math.min(R - rad - half, mean(G.map((o) => fx(o.x)))));
        at.set(d.i, [G.length > 1 ? x0 - half + i * (2 * rad + 2.5) : fx(d.x), Math.max(T + rad, Math.min(B - rad, G.length > 1 ? y : fy(d.y)))]);
      });
    }
    return {
      L,
      M,
      C,
      T,
      B,
      fx,
      fy,
      mid,
      cy,
      at,
      inX: xs,
      inY: yt.filter((t) => t.v >= ya && t.v <= yb),
      F: { x: L + 3, y: T + 2, w: R - L - 6, h: B - T - 4 },
      walls: [
        [mid, T, mid, B],
        [L, cy, R, cy],
      ] as [number, number, number, number][],
      all: q.D.map((d) => at.get(d.i)!),
    };
  };
  let G = geo(0.07),
    named1: Put[] | null = null;
  if (s.words)
    for (const pad of s.phone ? [0.07] : [0.07, 0.14, 0.24]) {
      const t = geo(pad),
        full1 = place(
          s,
          want.map((d) => ({ d, forms: forms(s, d.name, q.hot(d), s.phone ? 104 : 150) })),
          t.at,
          t.all,
          t.F,
          t.walls,
          rad,
          s.phone ? 26 : 62,
        );
      if (full1 && (!s.phone || full1.filter((p) => p.lead).length <= 2)) {
        G = t;
        named1 = full1;
        break;
      }
    }
  const { L, M, C, T, B, fx, fy, mid, cy, at } = G,
    puts =
      named1 ??
      (s.words
        ? (place(
            s,
            want.map((d) => ({ d, forms: [[String(no.get(d.i))]] })),
            at,
            G.all,
            G.F,
            G.walls,
            rad,
            60,
          ) ?? [])
        : []);
  if (!M.yIn) s.write("ground", [{ text: Y(g), size: M.tk, tone: "muted" }], 0, 0);
  s.line(
    "ground",
    G.inX.map((t) => `M${r1(fx(t.v))} ${r1(T)}V${r1(B)}`).join("") + G.inY.map((t) => `M${r1(L)} ${r1(fy(t.v))}H${r1(R)}`).join(""),
    "gx-grid",
  );
  fine(s, "ground", "quiet", `M${r1(L)} ${r1(T)}H${r1(R)}V${r1(B)}H${r1(L)}Z`, 1);
  for (const t of G.inY) s.write("ground", [{ text: t.text, size: M.tk, tone: "muted", tick: true }], L - 8, fy(t.v) - M.tk * 0.62, "end");
  const foot = B + 7;
  for (const t of G.inX) {
    const w = s.m(t.text, M.tk, "r");
    s.write("ground", [{ text: t.text, size: M.tk, tone: "muted", tick: true }], Math.max(L + w / 2, Math.min(R - w / 2, fx(t.v))), foot, "middle");
  }
  const end = scaleNames(s, g, M, T, foot, R);
  s.line("guides", `M${r1(mid)} ${r1(T)}V${r1(B)}M${r1(L)} ${r1(cy)}H${r1(R)}`, "gx-axis");
  const a = q.part.at,
    bx = a[0] === "h" ? mid : L,
    bX = a[0] === "l" ? mid : R,
    by = a[1] === "l" ? cy : T,
    bY = a[1] === "h" ? cy : B;
  if (!q.part.top) s.line("finding", `M${r1(bx)} ${r1(by)}H${r1(bX)}V${r1(bY)}H${r1(bx)}Z`, "gx-arrow");
  put(s, q, at, rad);
  for (const p of puts) {
    const dark = q.hot(p.d),
      left = p.box.x + p.box.w < at.get(p.d.i)![0];
    if (p.lead)
      s.line(dark ? "finding>marks" : "groups>marks", `M${p.lead.slice(0, 2).map(r1).join(" ")}L${p.lead.slice(2).map(r1).join(" ")}`, "gx-lead");
    s.write(
      dark ? "finding>marks" : "groups>marks",
      p.lines.map((text) => ({ text, size: Z(s), weight: dark ? ("b" as const) : ("r" as const), ...(named1 ? { row: true } : {}) })),
      left ? p.box.x + p.box.w : p.box.x,
      p.box.y,
      left ? "end" : "start",
      { halo: true },
    );
  }
  let y = C.write(T, end + 5);
  if (!named1 && s.words) y = names(s, g, q, no, y + (s.phone ? 14 : 16));
  s.h = y + 4;
  answer(s, g, q, at);
}
/** A name on one row, on two and on three. */
const forms = (s: Scene, t: string, bold: boolean, max: number): string[][] => {
  const w = bold ? ("b" as const) : ("r" as const),
    z = Z(s),
    out = [[t], wrap(t, max, z, w, s.m), wrap(t, max * 0.66, z, w, s.m)].filter((l) => l.length <= 3);
  return out.filter((l, i) => out.findIndex((o) => o.length === l.length) === i && (l.length > 1 || s.m(l[0]!, z, w) < max * 1.7));
};
/** A place for every name beside its own dot, touching no other, or none at all. Those with the fewest places to go choose first. */
function place(
  s: Scene,
  L: { d: D1; forms: string[][] }[],
  at: Map<number, [number, number]>,
  all: [number, number][],
  F: Box,
  walls: readonly [number, number, number, number][],
  rad: number,
  far: number,
): Put[] | null {
  const z = Z(s),
    done: Put[] = [],
    leads: [number, number, number, number][] = [],
    clear = (b: Box, me: [number, number]) =>
      b.x >= F.x &&
      b.y >= F.y &&
      b.x + b.w <= F.x + F.w &&
      b.y + b.h <= F.y + F.h &&
      !walls.some((w) => cuts(...w, { x: b.x - 2, y: b.y + 1, w: b.w + 4, h: b.h - 2 })) &&
      !all.some((p) => p !== me && off(b, p) < Math.max(rad + 4, off(b, me) + 7)) &&
      !all.some((p) => p !== me && p[0] > b.x - rad - 3 && p[0] < b.x + b.w + rad + 3 && p[1] > b.y - rad && p[1] < b.y + b.h + rad) &&
      !done.some((q) => hit(q.box, b, 4)) &&
      !leads.some((l) => cuts(...l, { x: b.x - 2, y: b.y - 1, w: b.w + 4, h: b.h + 2 }));
  const spots = (it: { d: D1; forms: string[][] }): (Put & { cost: number })[] => {
    const me = at.get(it.d.i)!,
      [px, py] = me,
      out: (Put & { cost: number })[] = [];
    it.forms.forEach((lines, f) => {
      const w = Math.max(...lines.map((t) => s.m(t, z, "b"))) + 1,
        h = lines.length * z * H,
        g = rad + 5;
      for (const [bx, by, c] of [
        [px + g, py - h / 2, 0],
        [px - g - w, py - h / 2, 1],
        [px - w / 2, py - g - h + 3, 1.6],
        [px - w / 2, py + g - 3, 1.8],
        [px + rad, py - g - h + 4, 2.2],
        [px + rad, py + g - 4, 2.4],
        [px - w - rad, py - g - h + 4, 2.6],
        [px - w - rad, py + g - 4, 2.8],
      ] as const) {
        const box = { x: bx, y: by, w, h };
        if (clear(box, me)) out.push({ d: it.d, box, lines, cost: c + f * 1.2 });
      }
      for (let r = 20; r <= far; r += 9)
        for (let k = 0; k < 16; k++) {
          const u = Math.cos((k * Math.PI) / 8),
            v = Math.sin((k * Math.PI) / 8),
            cx = px + u * (r + w / 2),
            cy = py + v * (r + h / 2),
            box = { x: cx - w / 2, y: cy - h / 2, w, h };
          if (!clear(box, me)) continue;
          const ex = Math.max(box.x - 3, Math.min(box.x + w + 3, px)),
            ey = Math.max(box.y, Math.min(box.y + h, py)),
            n = Math.hypot(ex - px, ey - py);
          if (n < rad + 9) continue;
          const lead: [number, number, number, number] = [ex, ey, px + ((ex - px) * (rad + 3)) / n, py + ((ey - py) * (rad + 3)) / n];
          if (
            all.some((p) => p !== me && near(p, lead) < rad + 3) ||
            done.some((q) => cuts(...lead, { x: q.box.x - 2, y: q.box.y - 1, w: q.box.w + 4, h: q.box.h + 2 })) ||
            walls.some((wl) => crossing(lead, wl)) ||
            leads.some((l) => crossing(l, lead))
          )
            continue;
          out.push({ d: it.d, box, lines, lead, cost: 6 + r / 9 + f });
        }
    });
    return out.sort((a, b) => a.cost - b.cost);
  };
  const todo = [...L];
  while (todo.length) {
    const S = todo
      .map((it, k) => ({ k, o: spots(it) }))
      .sort((a, b) => Math.min(a.o.filter((q) => !q.lead).length, 9) - Math.min(b.o.filter((q) => !q.lead).length, 9) || a.o.length - b.o.length)[0]!;
    const best = S.o[0];
    if (!best) return null;
    done.push(best);
    if (best.lead) leads.push(best.lead);
    todo.splice(S.k, 1);
  }
  return done;
}
const off = (b: Box, p: [number, number]): number => Math.hypot(Math.max(b.x - p[0], 0, p[0] - b.x - b.w), Math.max(b.y - p[1], 0, p[1] - b.y - b.h));
const near = (p: [number, number], [a, b, c, d]: [number, number, number, number]): number => {
  const x = c - a,
    y = d - b,
    n = x * x + y * y || 1,
    k = Math.max(0, Math.min(1, ((p[0] - a) * x + (p[1] - b) * y) / n));
  return Math.hypot(p[0] - a - k * x, p[1] - b - k * y);
};
const crossing = (a: readonly [number, number, number, number], b: readonly [number, number, number, number]): boolean => {
  const o = (x0: number, y0: number, x1: number, y1: number, x: number, y: number) => Math.sign((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0));
  return o(...a, b[0], b[1]) !== o(...a, b[2], b[3]) && o(...b, a[0], a[1]) !== o(...b, a[2], a[3]);
};

/** What the reader must be told: who is named only on a press, and, behind the press, where the lines stand and why. */
function tell(s: Scene, g: Graph, q: Field): void {
  const n = q.D.length,
    rest = Math.max(0, n - ROWS);
  if (rest) under(s, `${rest} more ${rest === 1 ? "is" : "are"} named when pressed.`);
  if (!q.part.top)
    under(
      s,
      q.c.how === "mean"
        ? `The lines stand at the averages: ${sayAt(g, "x", q.c.x)} across and ${sayAt(g, "y", q.c.y)} up.`
        : q.c.how === "median"
          ? `The lines stand at the middle ${g.r.names.row ?? "one"} on each scale.`
          : q.c.how === "said"
            ? "The lines stand where the write-up puts them."
            : squared(g, q.D)
              ? `${steps(g, "x", q.c.x)} on the scale across and ${steps(g, "y", q.c.y)} on the upright one count as high.`
              : "The lines stand at the middle of each scale.",
      true,
    );
}
const sayAt = (g: Graph, k: "x" | "y", v: number): string => say(v, Math.min(2, (g.col(k)?.dp ?? 0) + 1), g.col(k)?.unit),
  steps = (g: Graph, k: "x" | "y", c: number): string => {
    const [a, b] = range(g, `${k}r`),
      T = stepTexts(g, k).filter((_, i) => a + i > c);
    return T.length > 2 ? `${T[0]} and over` : cap(list(T).replace(/ and /, " and ")) + (b < 0 ? "" : "");
  };

/* ---------------- the form ---------------- */

const nameCut = (n: string) => short(n).split(/\s+/).slice(0, 5).join(" ");
export const quarters: Form = {
  id: "quarters",
  offers(t, m) {
    const q = find(t, m);
    if (!q) return [];
    const one = oneOf(q, { title: "", strong: [] }, t);
    return [
      {
        form: "quarters",
        table: t.id,
        parts: q.from,
        set: { pair: q.pair.id },
        says: squash(`each ${one} by name, placed by ${low(q.X)} and ${low(q.Y)}, in four corners`)
          .split(" ")
          .slice(0, 14)
          .join(" "),
      },
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      q = t && find(t, m);
    return t && q ? build(q, told, t, m) : { miss: "no such table", ask: "Which two columns score each thing?" };
  },
  /** The two scores of every feature were copied side by side: each feature stands once, in its corner. */
  fromCopied(p, paper) {
    const t = asTable(p, paper),
      q = t && find(t, paper.m);
    if (!t || !q || q.things.length !== p.rows.length) return null;
    return build(
      q,
      {
        title: p.title,
        strong: p.strong,
        measure: p.measure,
        rowIs: p.rowIs,
        rowsAre: p.rowsAre,
        ...(p.note ? { note: { text: p.note.text, on: p.note.on } } : {}),
        ...(p.tested ? { tested: p.tested } : {}),
      },
      t,
      paper.m,
    );
  },
  facts(g) {
    const q = setOf(g),
      { D, c } = q,
      many = g.many(),
      out: Vouched[] = [],
      n = D.length,
      th = set(g, "line", 0),
      s = scoreOf(g),
      op = set(g, "op", "" as string);
    if (!n) return [{ key: "n", value: 0, dp: 0, says: `${many} in all` }];
    const tally = (key: string, v: number, says: string) => {
      out.push({ key, value: v, dp: 0, of: n, whole: "n", says });
      if (n > 4) out.push({ key: `pct-${key}`, value: (100 * v) / n, dp: 0, unit: "%", says });
    };
    if (th) tally("top", D.filter((d) => s(d) >= th).length, `${many} score ${th} or more high red likely and serious`);
    for (const at of [...CORNERS].sort((a, b) => Number(b === pairIs(g).hot) - Number(a === pairIs(g).hot)))
      tally(`in:${at}`, D.filter((d) => spotOf(d, c) === at).length, `${many} ${saidOf(g, at).label} ${saidOf(g, at).many}`);
    for (const at of ["h*", "l*", "*h", "*l"] as const)
      tally(`in:${at}`, D.filter((d) => fits(spotOf(d, c), at)).length, `${many} ${saidOf(g, at).label}`);
    out.push({ key: "n", value: n, dp: 0, says: `${many} in all` });
    if (th) out.push({ key: "line", value: th, dp: 0, says: "score of or more at least the line" });
    if (op || th) {
      for (const d of D) out.push({ key: `s:${d.i}`, value: s(d), dp: 0, says: `${d.name} scores score of` });
      const S = D.map(s);
      out.push(
        { key: "smax", value: Math.max(...S), dp: 0, says: "highest top score" },
        { key: "smin", value: Math.min(...S), dp: 0, says: "lowest score" },
      );
    }
    const dp = (k: "x" | "y") => g.col(k)?.dp ?? 0,
      u = (k: "x" | "y") => (g.col(k)?.unit ? { unit: g.col(k)!.unit! } : {});
    for (const d of D)
      out.push(
        { key: `y:${d.i}`, value: d.y, dp: dp("y"), ...u("y"), says: `${d.name} ${Y(g)}` },
        { key: `x:${d.i}`, value: d.x, dp: dp("x"), ...u("x"), says: `${d.name} ${X(g)}` },
      );
    if (set(g, "rated", false))
      for (const d of D)
        if (d.x !== d.y)
          out.push({
            key: `gap:${d.i}`,
            value: Math.abs(d.y - d.x),
            dp: Math.max(dp("x"), dp("y")),
            says: `${d.name} gap between points ${d.y > d.x ? "below short" : "above over"}`,
          });
    for (const k of ["x", "y"] as const) {
      const V = D.map((d) => d[k]),
        w = k === "x" ? X(g) : Y(g);
      out.push(
        { key: `mean:${k}`, value: mean(V), dp: Math.min(2, dp(k) + 1), ...u(k), says: `average ${w}` },
        { key: `max:${k}`, value: Math.max(...V), dp: dp(k), ...u(k), says: `highest ${w}` },
        { key: `min:${k}`, value: Math.min(...V), dp: dp(k), ...u(k), says: `lowest ${w}` },
      );
      const r = range(g, `${k}r`)[1];
      if (set(g, "rated", false)) out.push({ key: `of:${k}`, value: r, dp: 0, says: `out of ${w}` });
    }
    return out;
  },
  draw,
  tile(s, g) {
    const q = setOf(g),
      HH = s.tall ?? s.w * 0.75,
      p = 8;
    s.h = HH;
    if (!q.D.length) return;
    const L = p,
      R = s.w - p,
      T = p,
      B = HH - p,
      at = new Map<number, [number, number]>(),
      rad = Math.max(3, Math.min(5.2, s.w / 52));
    if (squared(g, q.D)) {
      const [x0, x1] = range(g, "xr"),
        [y0, y1] = range(g, "yr"),
        cw = (R - L) / (x1 - x0 + 1),
        ch = (B - T) / (y1 - y0 + 1),
        lx = (x: number) => L + (x - x0) * cw,
        ty = (y: number) => T + (y1 - y) * ch,
        xs = Array.from({ length: x1 - x0 + 1 }, (_, i) => x0 + i),
        ys = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i),
        hot = member(g, q.part, q.c),
        is = (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && hot({ x, y });
      s.line(
        "ground",
        xs
          .slice(1)
          .map((x) => `M${r1(lx(x))} ${r1(T)}V${r1(B)}`)
          .join("") +
          ys
            .slice(1)
            .map((y) => `M${r1(L)} ${r1(ty(y) + ch)}H${r1(R)}`)
            .join(""),
        "gx-grid",
      );
      fine(s, "ground", "quiet", `M${r1(L)} ${r1(T)}H${r1(R)}V${r1(B)}H${r1(L)}Z`, 1);
      const seg: string[] = [];
      for (const x of xs)
        for (const y of ys)
          if (is(x, y)) {
            const a = lx(x),
              b = a + cw,
              u = ty(y),
              v = u + ch;
            if (!is(x, y + 1)) seg.push(`M${r1(a)} ${r1(u)}H${r1(b)}`);
            if (!is(x, y - 1)) seg.push(`M${r1(a)} ${r1(v)}H${r1(b)}`);
            if (!is(x - 1, y)) seg.push(`M${r1(a)} ${r1(u)}V${r1(v)}`);
            if (!is(x + 1, y)) seg.push(`M${r1(b)} ${r1(u)}V${r1(v)}`);
          }
      if (seg.length) s.line("finding", seg.join(""), "gx-arrow");
      const here = new Map<string, D1[]>();
      for (const d of q.D) here.set(`${d.x} ${d.y}`, [...(here.get(`${d.x} ${d.y}`) ?? []), d]);
      const most = Math.max(...[...here.values()].map((l) => l.length)),
        per = Math.max(1, Math.min(3, Math.ceil(Math.sqrt(most)))),
        r = Math.min(rad, (ch / Math.ceil(most / per) - 2) / 2, (cw / per - 2) / 2);
      for (const G of here.values())
        G.forEach((d, i) => {
          const rows = Math.ceil(G.length / per),
            row = Math.floor(i / per),
            n = Math.min(per, G.length - row * per);
          at.set(d.i, [lx(d.x) + cw / 2 + ((i % per) - (n - 1) / 2) * (2 * r + 3.6), ty(d.y) + ch / 2 + (row - (rows - 1) / 2) * (2 * r + 3.6)]);
        });
      put(s, q, at, r);
    } else {
      const ends = (V: number[]) => {
          const a = Math.min(...V),
            b = Math.max(...V),
            w = (b - a || 1) * 0.08;
          return [a - w, b + w] as const;
        },
        [xa, xb] = ends([...q.D.map((d) => d.x), q.c.x]),
        [ya, yb] = ends([...q.D.map((d) => d.y), q.c.y]),
        fx = scale(xa, xb, L, R),
        fy = scale(ya, yb, B, T),
        mx = fx(q.c.x),
        my = fy(q.c.y),
        a = q.part.at,
        bx = a[0] === "h" ? mx : L,
        bX = a[0] === "l" ? mx : R,
        by = a[1] === "l" ? my : T,
        bY = a[1] === "h" ? my : B;
      fine(s, "ground", "quiet", `M${r1(L)} ${r1(T)}H${r1(R)}V${r1(B)}H${r1(L)}Z`, 1);
      s.line("guides", `M${r1(mx)} ${r1(T)}V${r1(B)}M${r1(L)} ${r1(my)}H${r1(R)}`, "gx-axis");
      if (!q.part.top) s.line("finding", `M${r1(bx)} ${r1(by)}H${r1(bX)}V${r1(bY)}H${r1(bx)}Z`, "gx-arrow");
      for (const d of q.D) at.set(d.i, [fx(d.x), fy(d.y)]);
      put(s, q, at, rad);
    }
    answer(s, g, q, at);
  },
  count: (g, brief) => saidOn(g, brief).count,
  speak(g) {
    const q = setOf(g),
      H = order(g, q).filter(q.hot),
      n = q.D.length;
    if (!n) return "There is nothing to draw.";
    const w = saidOf(g, q.part.at),
      th = set(g, "line", 0),
      who = H.length ? `: ${list(H.slice(0, 8).map((d) => d.name))}${H.length > 8 ? ` and ${H.length - 8} more` : ""}` : "";
    return `${H.length} of ${n} ${g.many()} ${H.length === 1 ? w.one : w.many}${q.part.top ? `, with a score of ${th} or more` : ""}${who}. ${cap(X(g))} runs across and ${low(Y(g))} runs up.`;
  },
  table(g) {
    const q = setOf(g),
      no = numbered(g, q),
      op = set(g, "op", "" as string),
      O = order(g, q);
    return {
      heads: [
        cap(g.r.names.row ?? "Thing"),
        X(g),
        Y(g),
        ...(op ? ["Score"] : []),
        "Corner",
        ...(set(g, "then", [] as string[]).length ? ["Afterwards"] : []),
        "Number on a small screen",
      ],
      rows: O.map((d) => [
        d.name,
        full(g, "x", d.x),
        full(g, "y", d.y),
        ...(op ? [number(scoreOf(g)(d), Math.max(g.col("x")?.dp ?? 0, g.col("y")?.dp ?? 0))] : []),
        saidOf(g, spotOf(d, q.c)).label,
        ...(set(g, "then", [] as string[]).length ? [set(g, "then", [] as string[])[d.i] ?? ""] : []),
        String(no.get(d.i) ?? ""),
      ]),
    };
  },
  press(g, k) {
    const q = setOf(g),
      d = q.D.find((x) => x.i === k)!,
      op = set(g, "op", "" as string);
    return {
      title: d.name,
      rows: [
        { shade: (q.hot(d) ? "strong" : "soft") as Shade, text: saidOf(g, spotOf(d, q.c)).label },
        { text: `${X(g)}: ${full(g, "x", d.x)}` },
        { text: `${Y(g)}: ${full(g, "y", d.y)}` },
        ...(op ? [{ text: `Score: ${number(d.x, 0)} ${op === "+" ? "+" : "\u00d7"} ${number(d.y, 0)} = ${number(scoreOf(g)(d), 0)}` }] : []),
        ...(set(g, "then", [] as string[])[d.i] ? [{ text: `Afterwards: ${set(g, "then", [] as string[])[d.i]}` }] : []),
      ],
    };
  },
  own(g) {
    const D = things(g),
      c = cutsOf(g, D),
      th = set(g, "line", 0),
      many = g.many(),
      one = g.r.names.row ?? "thing",
      hot = pairIs(g).hot,
      s = scoreOf(g);
    if (!D.length) return "Nothing to draw yet";
    const fit = (t: string) => t.split(/\s+/).length <= 12;
    if (th) {
      const n = D.filter((d) => s(d) >= th).length;
      return n ? `${n} of the ${D.length} ${many} ${n === 1 ? "scores" : "score"} ${th} or more` : `None of the ${many} scores ${th} or more`;
    }
    for (const at of [hot, ...CORNERS.filter((q) => q !== hot)]) {
      const H = D.filter((d) => spotOf(d, c) === at),
        w = saidOf(g, at);
      if (!H.length) continue;
      const t =
        H.length === 1
          ? [`${nameCut(H[0]!.name)} ${w.one}`, `1 of the ${D.length} ${many} ${w.one}`]
          : [`${H.length} of the ${D.length} ${many} ${w.many}`, `${H.length} of the ${D.length} ${many}: ${low(w.label)}`];
      const ok = t.find(fit);
      if (ok) return ok;
    }
    return `${D.length} ${many} on two scales`;
    void one;
  },
  means(g, a) {
    const q = setOf(g),
      { D, c, part } = q,
      t = a.title ?? titleOf(g),
      T = t.toLowerCase(),
      out: Fault[] = [],
      many = g.many();
    if (D.length < 4) return [{ rule: "M7", what: "fewer than four things have both scores", ask: "What are the two scores of each one?" }];
    const said = spoken(g, t),
      me = named(g),
      N = D.filter((d) => me.includes(d.name)),
      H = D.filter(q.hot),
      th = set(g, "line", 0),
      s = scoreOf(g),
      P = pairIs(g),
      no = /\b(?:none|no|never|neither|nobody|nothing)\b/.test(T),
      said2 = (d: D1) => fits(spotOf(d, c), said);
    // A count has to be of the corner the title's words are about.
    const at = /^(?:pct-)?in:(..)/.exec(part.key)?.[1];
    if (at && said !== "**" && at !== said)
      out.push({ rule: "M11", what: `the title's number is of those that are ${low(saidOf(g, at as Spot).label)}` });
    // "Six of the twelve" is a count of some part of the field, whatever else happens to be six.
    const count = /\{(F\d+)\}(?= (?:out )?of (?:the |all |its |our |their )?(?:\{|\d|[a-z]+))/.exec(g.r.title)?.[1],
      ck = count ? (g.fact(count)?.key ?? "") : "";
    if (ck && /^(?:[xys]|gap|mean|max|min|smax|smin|of):?/.test(ck)) out.push({ rule: "M4", what: "the title counts more or fewer than are there" });
    // The things it names have to be where it says.
    if (N.length && said !== "**" && !no && (P.id === "both" || !/\b(?:than|but not|while|whereas|unlike)\b/.test(T)) && !part.key)
      for (const d of N)
        if (!said2(d) && !(part.top && s(d) >= th))
          out.push({
            rule: "M11",
            what: `the title says ${d.name} ${saidOf(g, said).one}, and its place says ${low(saidOf(g, spotOf(d, c)).label)}`,
          });
    const W = (w: string) => new RegExp(`\\b(?:the )?(?:most|highest|top|biggest|greatest|worst|largest)\\b[^,.]{0,14}\\b(?:${w})`, "i"),
      first = N[0];
    if (first && N.length === 1) {
      /* "The biggest gain for little effort" is the biggest among those of little effort, and "easy and the most wanted" is the most wanted of all. */ const within =
          /\b(?:for|at|with|from|among|of) (?:a |the |those )?(?:little|low|small|high|big|less|few|easy|hard|cheap|unlikely|likely)/i.test(t),
        max = (k: "x" | "y") =>
          Math.max(...D.filter((d) => !within || fits(spotOf(d, c), (k === "y" ? `${said[0]}*` : `*${said[1]}`) as Spot)).map((d) => d[k])),
        over = (f: (d: D1) => number) => D.some((d) => f(d) > f(first));
      if (W("likel|likelihood|urgent|interest|satisf|effort").test(t) && first.x < max("x"))
        out.push({ rule: "M11", what: `${first.name} isn't the highest for ${low(X(g))}` });
      if (
        (W("serious|severe|important|powerful|influential|costly|impact|gain|value|benefit|matter|wanted|desirable|appeal").test(t) ||
          /\b(?:wanted|desired) (?:the )?most\b/i.test(t)) &&
        first.y < max("y")
      )
        out.push({ rule: "M11", what: `${first.name} isn't the highest for ${low(Y(g))}` });
      if (P.id === "risk" && /\b(?:biggest|top|worst|highest|greatest|main) (?:risk|hazard|threat|score|scoring)/i.test(t) && over(s))
        out.push({ rule: "M11", what: `another ${g.r.names.row ?? "one"} scores higher than ${first.name}` });
    }
    // "Most" is more than half, "all" is every one, and "no" is none.
    const S = D.filter(said === "**" ? q.hot : said2);
    if (!part.key && !N.length && (said !== "**" || (part.top && HIGH.test(t)))) {
      const L = said === "**" || (part.top && said === P.hot) ? H : S;
      if (/^(?:the )?(?:most|majority)\b|\bmost of\b|\bmajority\b/.test(T) && L.length * 2 <= D.length)
        out.push({ rule: "M11", what: `the title says most and ${L.length} of ${D.length} are` });
      if (/^(?:all|every|each)\b/.test(T) && L.length < D.length)
        out.push({ rule: "M11", what: `the title says all and ${L.length} of ${D.length} are` });
      if (no && L.length) out.push({ rule: "M11", what: `the title says none and ${L.length} ${L.length === 1 ? "is" : "are"}` });
      if (!no && !L.length) out.push({ rule: "M11", what: `nothing ${saidOf(g, said).one}` });
    }
    const from = t.slice(Math.max(0, t.search(/\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i))),
      of = part.key && !/%/.test(t) ? /\bof (?:the |all |its |our |their )?([a-z]+|\d+)\b/i.exec(from) : null,
      whole = of ? written(of[1]!)[0]?.v : undefined;
    if (whole !== undefined && whole !== D.length) out.push({ rule: "M4", what: `the title says out of ${whole} and there are ${D.length}` });
    if (!part.key && !N.length && said === "**" && !HIGH.test(t))
      out.push({ rule: "M7", what: `the title doesn't say where any of the ${many} stand`, ask: `Which ${many} matter most here, and why?` });
    return out;
  },
};
/** A score with its word where the scale has them: "4 of 5, likely". */
const full = (g: Graph, k: "x" | "y", v: number): string => {
  const [a, b] = range(g, `${k}r`),
    w = Number.isInteger(v) ? stepWords(g, `${k}w`)[v - a] : undefined;
  return set(g, "rated", false)
    ? `${say(v, g.col(k)?.dp ?? 0, g.col(k)?.unit)}${g.col(k)?.unit === "%" ? "" : ` of ${number(b, 0)}`}${w ? `, ${low(w)}` : ""}`
    : k === "x"
      ? sayX(g, v)
      : sayY(g, v);
};
