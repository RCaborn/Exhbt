import {
  answers,
  cap,
  EDGE,
  fine,
  finish,
  fitRows,
  footAxis,
  has,
  inside,
  kept,
  LEAD,
  leftAxis,
  low,
  made,
  near,
  number,
  numbers,
  portions,
  r1,
  say,
  scale,
  set,
  squash,
  tickSize,
  titleOf,
  under,
} from "./kit";
import { written } from "../written";
import type { Col } from "../table";
import type { Fault, Form, Graph, Offer, Scene, Table, Told, Vouched } from "./types";

/**
 * Two shares set one against the other, with the straight line they would keep to if they were equal, and how far each step stands off it.
 *   held   running shares: how much of the land the smallest farms hold between them, tenth by tenth. The line is where everybody holds the same.
 *   said   what a forecast or a model promised against how often it came true. The line is where it keeps its word.
 * On the recipe: `set.at` is the row the title is about, and `set.top` that it speaks of those with the most, who come last.
 */
const FORECAST = /\b(?:forecast|predicted|prediction|confidence|probability|promised|stated|expected|estimated chance|chance|said|bin|score)\b/i,
  CAME =
    /\b(?:observed|actual|happened|occurred|came true|correct|accuracy|right|true|hit rate|rained|positives?|events?|frequency|outcome|repaid|defaulted|won|share)\b/i,
  RUNNING = /^of\s|\b(?:share|cumulative|cum|running|proportion|percent|percentage|fraction)\b|%/i,
  SIZE = /^(?:n|count|counts|total|number|cases|days|forecasts|predictions|people|games|matches|loans|bets|questions|images|samples?)\b/i;
type Found = { kind: "held" | "said"; x: Col; y?: Col; hits?: Col; n?: Col; rows: number[]; kx: number; ky: number };
const tidy = (s: string) => squash(s.replace(/[_/]/g, " ")),
  top = (c: Col, rows: number[]) => Math.max(...rows.map((i) => c.num![i]!)),
  times = (c: Col, rows: number[]): number => {
    const m = top(c, rows);
    return c.unit === "%" || /%|per ?cent/i.test(c.name) ? 1 : m <= 1.0001 ? 100 : m <= 100.01 ? 1 : 0;
  };
function find(t: Table): Found | null {
  if (t.n < 5 || t.n > 60) return null;
  const cs = numbers(t, 5).filter((c) => t.n - c.gaps >= t.n * 0.8),
    all = (l: Col[]) => kept(t).filter((i) => l.every((c) => has(c, i))),
    sorted = (l: number[], c: Col) => [...l].sort((a, b) => c.num![a]! - c.num![b]!),
    up = (l: number[], c: Col) => l.every((i, k) => !k || c.num![i]! >= c.num![l[k - 1]!]! - 1e-9);
  const run = cs.filter((c) => RUNNING.test(tidy(c.name)) || c.unit === "%");
  if (run.length === 2 && cs.length <= 4) {
    const [x, y] = run as [Col, Col],
      rows = sorted(all([x, y]), x),
      kx = times(x, rows),
      ky = times(y, rows);
    if (rows.length >= 5 && kx && ky && up(rows, y)) {
      const X = rows.map((i) => x.num![i]! * kx),
        Y = rows.map((i) => y.num![i]! * ky);
      if (
        X.at(-1)! >= 99.5 &&
        Y.at(-1)! >= 99.5 &&
        X[0]! <= 25 &&
        Y[0]! <= X[0]! + 0.5 &&
        Y.every((v, k) => v <= X[k]! + 0.5) &&
        new Set(X).size === X.length &&
        !FORECAST.test(tidy(x.name))
      )
        return { kind: "held", x, y, rows, kx, ky };
    }
  }
  const x = cs.find((c) => FORECAST.test(tidy(c.name)) && !SIZE.test(tidy(c.name)));
  if (!x) return null;
  const rest = cs.filter((c) => c !== x),
    y = rest.find(
      (c) =>
        CAME.test(tidy(c.name)) && (c.unit === "%" || /%|\b(?:rate|share|accuracy|frequency|proportion|fraction|observed|actual)\b/i.test(c.name)),
    ),
    n = rest.find((c) => c !== y && SIZE.test(tidy(c.name)) && kept(t).every((i) => !has(c, i) || Number.isInteger(c.num![i]!))),
    hits = y ? undefined : rest.find((c) => c !== n && CAME.test(tidy(c.name)) && kept(t).every((i) => !has(c, i) || Number.isInteger(c.num![i]!)));
  if (!y && !(hits && n)) return null;
  const rows = sorted(all([x, ...(y ? [y] : [hits!, n!])]), x);
  if (rows.length < 5 || new Set(rows.map((i) => x.num![i])).size !== rows.length) return null;
  const kx = times(x, rows),
    ky = y ? times(y, rows) : 1;
  if (
    !kx ||
    !ky ||
    rows.some(
      (i) =>
        x.num![i]! * kx < 0 ||
        x.num![i]! * kx > 100.01 ||
        (y ? y.num![i]! * ky > 100.01 || y.num![i]! < 0 : hits!.num![i]! > n!.num![i]! || !n!.num![i]!),
    )
  )
    return null;
  if (top(x, rows) * kx - Math.min(...rows.map((i) => x.num![i]!)) * kx < 30) return null;
  return { kind: "said", x, ...(y ? { y } : { hits }), ...(n ? { n } : {}), rows, kx, ky };
}
const noun = (c: Col) =>
    low(
      squash(
        tidy(c.name)
          .replace(/\([^)]*\)|%/g, " ")
          .replace(/\b(?:cumulative|cum|running|total|share|proportion|percent(?:age)?|fraction)\b(?:\s+of)?(?:\s+(?:the|all)\b)?/gi, " "),
      ).replace(/^of\s/i, ""),
    ) || low(tidy(c.name)),
  headOf = (c: Col) =>
    cap(
      squash(
        tidy(c.name)
          .replace(/%(?= of\b)|^(?=of\s)/g, "share ")
          .replace(/\([^)]*\)|%/g, " "),
      ),
    );
function build(t: Table, f: Found, told: Told, text: string): ReturnType<Form["fromFile"]> {
  const { rows, x, y, hits, n, kx, ky } = f,
    X = rows.map((i) => x.num![i]! * kx),
    Y = rows.map((i) => (y ? y.num![i]! * ky : (100 * hits!.num![i]!) / n!.num![i]!)),
    dp = (c: Col | undefined, k: number) => (c ? Math.max(0, c.dp - (k === 100 ? 2 : 0)) : 1),
    W = [
      ...written(told.title)
        .filter((w) => !w.unit || w.unit === "%")
        .map((w) => (w.v < 1 && w.v > 0 ? w.v * 100 : w.v)),
      ...portions(told.title).flatMap((p) => [10, 20, 25, 30, 33, 40, 50, 60, 66, 70, 75, 80, 90].filter((v) => p.holds(v))),
    ],
    is = (a: number) => W.some((w) => Math.abs(w - a) < 0.51),
    held = f.kind === "held";
  let at = -1,
    high = false,
    best = 0;
  X.forEach((v, k) => {
    if (held && (v < 0.5 || v > 99.5)) return;
    const lowSide = (is(v) ? 1 : 0) + (is(Y[k]!) ? 1.1 : 0),
      highSide = held ? (is(100 - v) ? 1 : 0) + (is(100 - Y[k]!) ? 1.1 : 0) : 0;
    for (const [q, h] of [
      [lowSide, false],
      [highSide, true],
    ] as const) {
      const v1 = q + (q && h === /\b(?:top|largest|richest|biggest|most|highest)\b/i.test(told.title) ? 0.5 : 0);
      if (v1 > best) {
        best = v1;
        at = k;
        high = h;
      }
    }
  });
  if (at < 0) {
    const gap = X.map((v, k) => Math.abs(v - Y[k]!) * (held || !n ? 1 : Math.sqrt(n.num![rows[k]!]!)));
    at = gap.indexOf(Math.max(...gap));
    high = held;
  }
  const names: Record<string, string> = held
    ? { x: headOf(x), y: headOf(y!), who: noun(x), what: noun(y!), row: "step", rows: "steps" }
    : {
        x: headOf(x),
        y:
          told.measure && /\b(?:rain|right|true|correct|happen|came|came true|repaid|won)/i.test(told.measure)
            ? cap(told.measure.replace(/,\s*%$/, ""))
            : hits
              ? `How often: ${inside(headOf(hits))}`
              : headOf(y!),
        n: n ? (/^(?:n|count|counts|number|total)$/i.test(headOf(n)) ? "Cases" : headOf(n)) : "Cases",
        row: "step",
        rows: "steps",
      };
  return finish(
    evens,
    {
      t,
      data: {
        rows: rows.length,
        cols: [
          made("x", X, dp(x, kx), "%"),
          made("y", Y, y ? dp(y, ky) : 1, "%"),
          ...(n && !held
            ? [
                made(
                  "n",
                  rows.map((i) => n.num![i]!),
                  0,
                ),
              ]
            : []),
        ],
      },
      names,
      y: ["y"],
      set: { as: f.kind, at, ...(high ? { top: true } : {}) },
    },
    told,
    text,
  );
}
type Dot = { i: number; x: number; y: number; n: number };
const dotsOf = (g: Graph): Dot[] => {
  const x = g.val("x"),
    y = g.val("y"),
    n = g.val("n");
  return x.flatMap((v, i) =>
    v === null || y[i] === null || y[i] === undefined
      ? []
      : [{ i, x: Math.max(0, Math.min(100, v)), y: Math.max(0, Math.min(100, y[i]!)), n: Math.max(0, n[i] ?? 1) }],
  );
};
const held = (g: Graph) => set<string>(g, "as", "held") === "held",
  pc = (v: number) => say(v, Math.abs(v - Math.round(v)) < 0.05 || (v >= 10 && v <= 90) ? 0 : 1, "%"),
  one = (g: Graph, D = dotsOf(g)) => D.find((d) => d.i === set(g, "at", 0)) ?? D[0],
  highOf = (g: Graph) => set(g, "top", false);
/** Twice the room between the curve and the line: nought where all hold the same, near 1 where one holds nearly all. */
const gini = (D: Dot[]) => {
    const P = [{ x: 0, y: 0 }, ...D, { x: 100, y: 100 }];
    return 1 - P.slice(1).reduce((a, p, k) => a + ((p.x - P[k]!.x) * (p.y + P[k]!.y)) / 1e4, 0);
  },
  lean = (D: Dot[]) => {
    const n = D.reduce((a, d) => a + d.n, 0) || 1;
    return D.reduce((a, d) => a + d.n * (d.y - d.x), 0) / n;
  },
  off = (D: Dot[]) => {
    const n = D.reduce((a, d) => a + d.n, 0) || 1;
    return D.reduce((a, d) => a + d.n * Math.abs(d.y - d.x), 0) / n;
  };
const finding = (g: Graph, d: Dot): [string, string] =>
  held(g)
    ? highOf(g)
      ? [pc(100 - d.y), `of ${g.name("what")} with the top ${pc(100 - d.x)} of ${g.name("who")}`]
      : [pc(d.y), `of ${g.name("what")} with the bottom ${pc(d.x)} of ${g.name("who")}`]
    : [pc(d.y), `of the time it said ${pc(d.x)}`];

const level = (g: Graph) => low(/\b(?:confidence|probability|chance|score)\b/i.exec(g.name("x"))?.[0] ?? "forecast").toLowerCase();
/** The dots after the picked one, where the finding is what the top ones hold: the line up through them is that share. */
const climb = (g: Graph, D: Dot[], hot: Dot | undefined): Dot[] => (hot && held(g) && highOf(g) ? D.filter((d) => d.x > hot.x) : []);
function paint(s: Scene, g: Graph, D: Dot[], x: (v: number) => number, y: (v: number) => number, k: number): (d: Dot) => number {
  const hot = one(g, D),
    big = Math.sqrt(Math.max(1, ...D.map((d) => d.n))),
    sized = !!g.col("n"),
    rad = (d: Dot) => (sized ? (2 + 6.5 * (Math.sqrt(d.n) / big)) * k : (D.length > 25 ? 2.6 : 4.4) * k);
  s.line("guides", `M${r1(x(0))} ${r1(y(0))}L${r1(x(100))} ${r1(y(100))}`, "gx-axis gx-guide");
  const stem = (l: Dot[]) =>
    l
      .filter((d) => Math.abs(d.x - d.y) > 0.3)
      .map((d) => `M${r1(x(d.x))} ${r1(y(d.x))}V${r1(y(d.y))}`)
      .join("");
  fine(s, "marks", "soft", stem(D.filter((d) => d !== hot)), 1.5 * k);
  fine(s, "groups", "soft", D.map((d, i) => `${i ? "L" : "M"}${r1(x(d.x))} ${r1(y(d.y))}`).join(""), 1.5 * k);
  // What the top ones hold is the climb from their dot to the whole, so that is what is picked out. The dot alone stands for everybody else's share.
  const top = climb(g, D, hot);
  if (hot && top.length) {
    fine(s, "marks", "soft", stem([hot]), 1.5 * k);
    fine(s, "finding>groups", "strong", [hot, ...top].map((d, i) => `${i ? "L" : "M"}${r1(x(d.x))} ${r1(y(d.y))}`).join(""), 2.8 * k);
  } else if (hot) fine(s, "finding", "strong", stem([hot]), 2.4 * k);
  const by = new Map<number, [number, number][]>();
  for (const d of D) if (d !== hot) by.set(Number(r1(rad(d))), [...(by.get(Number(r1(rad(d)))) ?? []), [x(d.x), y(d.y)]]);
  for (const [r, l] of by) s.marks("marks", "soft", l, r, { halo: true });
  if (hot) s.marks("finding", "strong", [[x(hot.x), y(hot.y)]], rad(hot) * 1.15, { halo: true });
  return rad;
}
function draw(s: Scene, g: Graph): void {
  const D = dotsOf(g),
    z = s.tag,
    sz = tickSize(s),
    hot = one(g, D);
  if (!hot || D.length < 2) {
    s.h = 60;
    return;
  }
  const T = (s.phone ? [0, 25, 50, 75, 100] : [0, 20, 40, 60, 80, 100]).map((v) => ({ v, text: `${v}%` })),
    left = Math.ceil(s.m("100%", sz, "r")) + 12,
    side = Math.min(s.w - EDGE - left - 8, s.phone ? 400 : 390),
    right = left + side,
    over = fitRows(s, g.name("y"), s.w, "r", 2).length * sz * LEAD + 14,
    foot = over + side * (s.phone ? 0.92 : 0.86),
    x = scale(0, 100, left, right),
    y = scale(0, 100, foot, over);
  leftAxis(s, y, T, left, right, g.name("y"), 0, { grid: true });
  const rad = paint(s, g, D, x, y, s.phone ? 0.85 : 1);
  for (const d of D) {
    const a = y(d.x),
      b = y(d.y);
    for (let v = Math.min(a, b); v <= Math.max(a, b) + 0.1; v += 6) s.room.dot(x(d.x), v);
    s.room.dot(x(d.x), b);
    s.room.hold({ x: x(d.x) - rad(d), y: Math.min(a, b) - rad(d), w: 2 * rad(d), h: Math.abs(a - b) + 2 * rad(d) }, "mark");
  }
  for (let v = 0; v <= 100; v += 2) s.room.dot(x(v), y(v));
  D.slice(1).forEach((d, k) => s.room.line([x(D[k]!.x), y(D[k]!.y)], [x(d.x), y(d.y)], 1, true));
  // The finding stands beside its own dot on the side away from the line, or out to the right of a laptop's plot.
  const [n, words] = finding(g, hot),
    low1 = hot.y <= hot.x,
    wide = s.w - EDGE - right > 150,
    big = s.phone ? 24 : 30,
    box = (m: number) => [{ text: n, size: big, weight: "f" as const }, ...fitRows(s, words, m, "r", 4).map((text) => ({ text }))];
  let put = false;
  const spots = (q: { w: number; h: number }): [number, number][] => {
    const side1 = low1 ? 1 : -1,
      by = (dx: number, dy: number, cy: number): [number, number] => [side1 > 0 ? x(hot.x) + dx : x(hot.x) - dx - q.w, cy + dy - q.h / 2],
      out: [number, number][] = [];
    for (const dy of [0, 12, 24]) for (const dx of [12, 20, 30]) out.push(by(rad(hot) + dx, side1 * dy, y(hot.y)));
    for (const dy of [0, 14, 28, 44])
      for (const dx of [10, 18, 30]) out.push([side1 > 0 ? x(hot.x) - dx - q.w : x(hot.x) + dx, y(hot.x) - side1 * (q.h / 2 + dy) - q.h / 2]);
    const h1 = side1 > 0 ? over : foot - 4 - q.h,
      v = side1 > 0 ? y(0) - (h1 + q.h) : foot - h1,
      reach = (v / (foot - over)) * side;
    if (y(hot.x) > h1 && y(hot.x) < h1 + q.h) out.push([side1 > 0 ? left + reach - 14 - q.w : left + reach + 14, h1]);
    return out;
  };
  // Beside its own dot, away from the line, or else at the other end of its stem, where the plot is empty.
  for (const m of s.phone ? [130, 104, 90, 190] : [190, 150, 120, 280]) {
    if (put) break;
    const l = box(m),
      q = s.size(l);
    for (const [xx, yy] of spots(q)) {
      if (
        xx < left + 4 ||
        xx + q.w > (wide ? s.w - EDGE : right) ||
        yy < over - 6 ||
        yy + q.h > foot - 3 ||
        !s.room.clear({ x: xx - 3, y: yy, w: q.w + 6, h: q.h })
      )
        continue;
      s.write("finding", l, xx, yy, "start", { halo: true });
      put = true;
      const gap = low1 ? x(hot.x) - xx - q.w : xx - x(hot.x);
      if (climb(g, D, hot).length) {
        // Its words stand over the line where nothing below it has room for them. The climb ends in the corner, and that end can be reached without crossing the line.
        const from = xx + s.m(n, big, "f") + 7;
        if (xx + q.w <= x(hot.x))
          s.line("guides>finding", `M${r1(from)} ${r1(yy + big * 0.62)}L${r1(right - rad(D[D.length - 1]!) - 4)} ${r1(y(100) + 2)}`, "gx-lead");
      } else if (gap > 40 && y(hot.x) > yy && y(hot.x) < yy + q.h)
        s.line("guides>finding", `M${r1(x(hot.x) - (low1 ? 4 : -4))} ${r1(y(hot.x))}H${r1(low1 ? xx + q.w + 5 : xx - 5)}`, "gx-lead");
      break;
    }
  }
  if (!put)
    put = near(
      s,
      "finding",
      `${n} ${words}`,
      { x: x(hot.x), y: y(hot.y), r: rad(hot) + 2 },
      { x: left + 4, y: over, w: (wide ? s.w - EDGE : right) - left - 4, h: foot - over - 4 },
      { bold: true, far: 260 },
    );
  if (!put) under(s, `${n} ${words}.`);
  const name = held(g) ? "Equal shares" : "As often as said";
  const named = (low1 ? [62, 46, 32, 22] : [58, 72, 40]).some((on) =>
    near(
      s,
      "guides",
      name,
      { x: x(on), y: y(on), r: 2 },
      low1
        ? { x: left + 4, y: over, w: x(on) - left - 8, h: y(on) - over - 6 }
        : { x: x(on) + 6, y: y(on) + 6, w: right - x(on) - 6, h: foot - y(on) - 10 },
      { far: 70, max: s.phone ? 90 : 150 },
    ),
  );
  if (!named) under(s, "The straight line is where the two are equal.", true);
  s.h = footAxis(s, x, T, foot, left, right, g.name("x"), {});
  answers(
    s,
    evens,
    g,
    D.map((d) => ({ x: x(d.x), y: y(d.y), k: d.i, shade: d === hot ? ("strong" as const) : ("soft" as const) })),
    [hot.i],
  );
  void z;
}
export const evens: Form = {
  id: "evens",
  offers(t) {
    const f = find(t);
    return f
      ? [
          {
            form: "evens",
            table: t.id,
            parts: { x: f.x.name, ...(f.y ? { y: f.y.name } : { hits: f.hits!.name }), ...(f.n ? { n: f.n.name } : {}) },
            says:
              f.kind === "held"
                ? "running shares against the line where all have the same"
                : "how often each forecast came true, against the line where it keeps its word",
          } satisfies Offer,
        ]
      : [];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t);
    return t && f ? build(t, f, told, m.text) : { miss: "no two shares to set against each other" };
  },
  facts(g) {
    const D = dotsOf(g),
      hot = one(g, D),
      out: Vouched[] = [],
      put = (key: string, value: number, says: string) => out.push({ key, value, dp: 1, unit: "%", says });
    if (!hot) return [];
    if (held(g)) {
      const who = g.name("who"),
        what = g.name("what"),
        side = (d: Dot, id: string) => {
          put(`y${id}`, d.y, `${what} bottom smallest poorest least ${who}`);
          put(`x${id}`, d.x, `${who} bottom smallest poorest least`);
          put(`ry${id}`, 100 - d.y, `${what} top largest richest most ${who}`);
          put(`rx${id}`, 100 - d.x, `${who} top largest richest most`);
        };
      if (highOf(g)) {
        put("ry", 100 - hot.y, `${what} top largest richest held most`);
        put("rx", 100 - hot.x, `${who} top largest richest`);
        put("y", hot.y, `${what} the rest`);
        put("x", hot.x, `${who} the rest`);
      } else side(hot, "");
      for (const d of D) if (d !== hot) side(d, `:${d.i}`);
      out.push({ key: "gini", value: gini(D), dp: 2, says: "gini coefficient index" });
      return out;
    }
    put("y", hot.y, "came true happened of the time right");
    put("x", hot.x, "when said forecast promised");
    put("gap", Math.abs(hot.y - hot.x), "points off out");
    for (const d of D)
      if (d !== hot) {
        put(`y:${d.i}`, d.y, `came true at ${pc(d.x)}`);
        put(`x:${d.i}`, d.x, "when said forecast");
      }
    put(
      "lean",
      Math.abs(lean(D)),
      `points on average the model forecast ${lean(D) < 0 ? "overestimated overconfident too high" : "underestimated underconfident too low"}`,
    );
    put("off", off(D), "points out on average");
    if (g.col("n")) out.push({ key: "n", value: D.reduce((a, d) => a + d.n, 0), dp: 0, says: `${low(g.name("n"))} in all` });
    return out;
  },
  draw,
  tile(s, g) {
    const D = dotsOf(g),
      H = s.tall ?? s.w * 0.75;
    s.h = H;
    if (D.length < 2) return;
    const side = Math.min(s.w, H) - 16,
      l = (s.w - side) / 2,
      x = scale(0, 100, l, l + side),
      y = scale(0, 100, H - 8, 8);
    s.line("ground", `M${r1(l)} 8V${r1(H - 8)}H${r1(l + side)}`, "gx-frame");
    paint(s, g, D, x, y, 0.75);
    const hot = one(g, D);
    answers(
      s,
      evens,
      g,
      D.map((d) => ({ x: x(d.x), y: y(d.y), k: d.i, shade: d === hot ? ("strong" as const) : ("soft" as const) })),
      hot ? [hot.i] : [],
    );
  },
  count(g, b) {
    return held(g)
      ? b
        ? "Each dot is the share so far."
        : `Each dot is the share so far, adding ${g.name("who")} from the least.`
      : g.col("n")
        ? b
          ? `A bigger dot has more ${low(g.name("n"))}.`
          : `Each dot is one level of ${level(g)}, bigger where it has more ${low(g.name("n"))}.`
        : `Each dot is one level of ${level(g)}.`;
  },
  speak(g) {
    const D = dotsOf(g),
      hot = one(g, D);
    if (!hot) return "No shares are left.";
    const [n, w] = finding(g, hot);
    return `${n} ${w}. ${held(g) ? `If all had the same it would be ${pc(highOf(g) ? 100 - hot.x : hot.x)}. The Gini index is ${number(gini(D), 2)}.` : `On average it was ${number(Math.abs(lean(D)), 1)} points too ${lean(D) < 0 ? "high" : "low"}.`}`;
  },
  table(g) {
    const D = dotsOf(g),
      hot = one(g, D),
      n = g.col("n");
    return {
      heads: [g.name("x"), g.name("y"), ...(n ? [g.name("n")] : [])],
      rows: [...(hot ? [[...finding(g, hot).reverse(), ...(n ? [""] : [])]] : []), ...D.map((d) => [pc(d.x), pc(d.y), ...(n ? [number(d.n)] : [])])],
    };
  },
  press(g, k) {
    const D = dotsOf(g),
      d = D.find((q) => q.i === k)!;
    return {
      title: held(g) ? `Bottom ${pc(d.x)} of ${g.name("who")}` : `It said ${pc(d.x)}`,
      rows: [
        {
          shade: d === one(g, D) ? ("strong" as const) : ("soft" as const),
          text: held(g) ? `${pc(d.y)} of ${g.name("what")}` : `Came true ${say(d.y, 1, "%")} of the time`,
        },
        ...(g.col("n") ? [{ text: `${number(d.n)} ${low(g.name("n"))}` }] : []),
      ],
    };
  },
  own(g) {
    const D = dotsOf(g),
      hot = one(g, D);
    if (!hot || D.length < 5) return "No shares are left to draw";
    const w = (a: string, b: string) => (a.split(/\s+/).length <= 12 ? a : b);
    if (held(g))
      return highOf(g)
        ? w(
            `The top ${pc(100 - hot.x)} of ${g.name("who")} have ${pc(100 - hot.y)} of ${g.name("what")}`,
            `The top ${pc(100 - hot.x)} have ${pc(100 - hot.y)}`,
          )
        : w(`The bottom ${pc(hot.x)} of ${g.name("who")} have ${pc(hot.y)} of ${g.name("what")}`, `The bottom ${pc(hot.x)} have ${pc(hot.y)}`);
    return `When it said ${pc(hot.x)}, it came true ${pc(hot.y)} of the time`;
  },
  means(g, q): Fault[] {
    const D = dotsOf(g),
      hot = one(g, D),
      t = q.title ?? titleOf(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (!hot || D.length < 5) return [{ rule: "M7", what: "fewer than five steps" }];
    if (g.r.origin === "code") return t === evens.own(g) ? [] : bad("the shares have changed since this title was worked out");
    if (held(g)) {
      const e = gini(D);
      if (/\b(?:unequal|uneven\w*|inequality|concentrated|a few|dominat\w*)\b/i.test(t) && e < 0.15) return bad("they are shared almost evenly");
      if (/\b(?:evenly|equally|equal|fairly)\b/i.test(t) && !/\b(?:un|not|n[o'\u2019]t|less|more)\b/i.test(t) && e > 0.25)
        return bad("they are shared far from evenly");
      return [];
    }
    const l = lean(D);
    if (
      /\b(?:over-?(?:confident|promis\w*|estimat\w*|stat\w*)|promis\w+ (?:more|too much)|too (?:confident|optimistic|sure|high)|cried wolf)\b/i.test(
        t,
      ) &&
      l >= -1
    )
      return bad("on average it promised no more than came");
    if (/\b(?:under-?(?:confident|estimat\w*|stat\w*)|too (?:cautious|low|modest))\b/i.test(t) && l <= 1)
      return bad("on average it didn't promise too little");
    if (
      /\b(?:well[- ]calibrated|kept its word|reliable|can be trusted|honest|came true as often)\b/i.test(t) &&
      !/\b(?:not|n[o'\u2019]t|un\w*|less)\b/i.test(t) &&
      off(D) > 6
    )
      return bad("it was out by more than six points on average");
    return [];
  },
};
