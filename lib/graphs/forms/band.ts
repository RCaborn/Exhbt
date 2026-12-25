import {
  an,
  answers,
  beside,
  cap,
  dark,
  EDGE,
  fine,
  finish,
  fitRows,
  footAxis,
  groups,
  has,
  kept,
  LEAD,
  leftAxis,
  low,
  made,
  namer,
  nice,
  number,
  numbers,
  plainDp,
  r1,
  say,
  scale,
  set,
  squash,
  tickSize,
  ticks,
  dateTicks,
  titleOf,
  under,
  type Raw,
} from "./kit";
import { date } from "@/components/graphs/draw/text";
import { asPercent, eventOf, isCoded, measureOf, percentOf, rangeOf } from "./band-event";
import type { Col } from "../table";
import type { Fault, Form, Graph, Material, Offer, Scene, Table, Told, Vouched } from "./types";

/**
 * A middle value along a clock or a scale, with how low and how high it could be or did go at each step: an average with the lowest and the highest, a
 * median with its quartiles, an estimate with its limits. Each step is a dot on a fine upright line from low to high, and the dots are joined. Up to three
 * groups share the picture. Where the words set one stretch of years against another, each stretch has its own average drawn over it and printed.
 *
 * On the recipe: `set.a` and `set.b` are the years two stretches run from and to, `set.as` and `set.bs` what the words call them, `set.at` the one row the title is about,
 * `set.half` what a line reaches each side ("standard error"), `set.months` that the steps are the months of a year.
 */
type Row = { i: number; k: number; x: number; m: number; lo: number; hi: number };
type Found = { x: Col; mid: Col; lo?: Col; hi?: Col; half?: Col; who?: Col; rows: number[]; X: number[]; months?: true; years?: true };
const tidy = (s: string) => squash(s.replace(/[(),*/:_]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2")),
  LOW =
    /\b(?:low(?:er|est)?|min(?:imum)?|lcl|lci|lwr|q1|p ?(?:0?5|10|25)|(?:5|10|25|2\.5) ?(?:th|%)|least|coldest|shortest|smallest|pessimistic)(?:$|\b|(?=\s))/i,
  HIGH =
    /\b(?:high(?:er|est)?|max(?:imum)?|upper|ucl|uci|upr|q3|p ?(?:75|90|95)|(?:75|90|95|97\.5) ?(?:th|%)|most|hottest|longest|largest|optimistic)(?:$|\b|(?=\s))/i,
  MID = /\b(?:mean|average|avg|median|middle|central|estimated?|best|expected|fit|p ?50|50 ?(?:th|%))(?:$|\b|(?=\s))/i,
  HALF = /\b(?:s\.?e\.?m?|s\.?d\.?|std|stdev|standard (?:error|deviation)|margin(?: of error)?|error)\b/i,
  COUNT = /^(?:n|no|id|count|number|samples?|sample size|row|index|rank)$/i,
  PRICE = /\b(?:open|opening|close|closing)\b/i;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  monthOf = (s: string) =>
    /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?$/i.test(
      s.trim(),
    )
      ? MONTHS.indexOf(s.trim().slice(0, 3).toLowerCase())
      : -1;
function find(t: Table): Found | null {
  if (t.n < 6 || t.n > 1200) return null;
  const cs = numbers(t, 6),
    nm = (c: Col) => tidy(c.name);
  if (cs.filter((c) => PRICE.test(nm(c))).length > 1) return null;
  const lo = cs.find((c) => LOW.test(nm(c)) && !MID.test(nm(c)) && !HIGH.test(nm(c))),
    hi = cs.find((c) => HIGH.test(nm(c)) && !MID.test(nm(c)) && c !== lo && !LOW.test(nm(c))),
    half =
      lo && hi
        ? undefined
        : cs.find(
            (c) => (HALF.test(nm(c)) && !MID.test(nm(c))) || (HALF.test(nm(c)) && cs.some((q) => q !== c && MID.test(nm(q)) && !HALF.test(nm(q)))),
          );
  if (!(lo && hi) && !half) return null;
  const month = t.cols.find((c) => !c.made && c.raw.length === t.n && c.raw.every((r) => monthOf(r ?? "") >= 0)),
    used = [lo, hi, half],
    xc =
      month ??
      t.cols.find((c) => c.type === "date") ??
      cs.find(
        (c) =>
          !used.includes(c) &&
          !COUNT.test(nm(c)) &&
          !MID.test(nm(c)) &&
          (c.type === "number" || c.type === "order" || c.type === "group") &&
          new Set(c.raw).size >= 5,
      );
  if (!xc) return null;
  const yearly = !month && kept(t).every((i) => /^(?:1[5-9]|20|21)\d\d$/.test((xc.raw[i] ?? "").trim())),
    xs = month ? xc.raw.map((r) => monthOf(r)) : yearly ? xc.raw.map(Number) : xc.num!;
  const name = namer(t);
  if (name && name !== xc) return null;
  const who = t.cols.find((c) => !c.made && c !== xc && c.type === "group" && !c.num && new Set(c.raw).size <= 3 && new Set(c.raw).size > 1),
    rest = cs.filter((c) => c !== xc && !used.includes(c) && !COUNT.test(nm(c)));
  const holds = (m: Col) => {
    const is = kept(t).filter((i) => (month || has(xc, i)) && has(m, i) && (half ? has(half, i) && half.num![i]! >= 0 : has(lo!, i) && has(hi!, i)));
    if (is.length < 6 || is.length < t.n * 0.8) return null;
    if (!half && is.filter((i) => lo!.num![i]! <= m.num![i]! + 1e-9 && m.num![i]! <= hi!.num![i]! + 1e-9).length < is.length * 0.97) return null;
    return is;
  };
  const mids = rest.filter((m) => holds(m)),
    mid = mids.find((c) => MID.test(nm(c))) ?? (mids.length === 1 && !half ? mids[0] : undefined);
  if (!mid || (half && rest.length > 1 && !MID.test(nm(mid)))) return null;
  const rows = holds(mid)!,
    key = (i: number) => `${who?.raw[i] ?? ""}|${xs[i]}`;
  if (new Set(rows.map(key)).size !== rows.length) return null;
  const G = [...new Set(rows.map((i) => who?.raw[i] ?? ""))];
  if (G.some((w) => new Set(rows.filter((i) => (who?.raw[i] ?? "") === w).map((i) => xs[i])).size < 5)) return null;
  if (lo && new Set(rows.map((i) => lo.num![i])).size < 3 && new Set(rows.map((i) => hi!.num![i])).size < 3) return null;
  const units = [mid, lo, hi, half].filter((c): c is Col => !!c).map((c) => c.unit ?? "");
  if (new Set(units.filter(Boolean)).size > 1) return null;
  return {
    x: xc,
    mid,
    ...(half ? { half } : { lo, hi }),
    ...(who ? { who } : {}),
    rows: [...rows].sort((a, b) => xs[a]! - xs[b]!),
    X: xs as number[],
    ...(month ? { months: true as const } : {}),
    ...(yearly ? { years: true as const } : {}),
  };
}

/* ---------------- stretches of years ---------------- */

type Stretch = { a: number; b: number; as: string; at: number };
const N: Record<string, number> = { five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30, three: 3, four: 4, six: 6, seven: 7, eight: 8, nine: 9 };
function stretches(t: string, lo: number, hi: number): Stretch[] {
  const out: Stretch[] = [],
    put = (a: number, b: number, as: string, at: number) => {
      if (b >= lo && a <= hi && b > a && !(a <= lo && b >= hi)) out.push({ a: Math.max(a, lo), b: Math.min(b, hi), as, at });
    };
  for (const q of t.matchAll(/\b((?:19|20)\d)0s\b/g)) put(Number(q[1]) * 10, Number(q[1]) * 10 + 9, `the ${q[0]}`, q.index);
  for (const q of t.matchAll(/\bthe (last|past|latest|first) (\d+|[a-z]+) years\b/gi)) {
    const n = N[q[2]!.toLowerCase()] ?? Number(q[2]);
    if (!(n > 1)) continue;
    if (/first/i.test(q[1]!)) put(lo, lo + n - 1, `the first ${q[2]} years`, q.index);
    else put(hi - n + 1, hi, `the last ${q[2]} years`, q.index);
  }
  for (const q of t.matchAll(/\b(last|past) decade\b/gi)) put(hi - 9, hi, "the last ten years", q.index);
  for (const q of t.matchAll(/\b((?:19|20)\d\d)(?:\s?[-\u2013]\s?|\s(?:to|and)\s)((?:19|20)\d\d)\b/g))
    put(Number(q[1]), Number(q[2]), `${q[1]} to ${q[2]}`, q.index);
  return out;
}
const PEAK = /\b(?:peak\w*|highest|record|hottest|warmest|largest|biggest|busiest|the most|at its (?:height|most)|topped out)\b/i,
  TROUGH = /\b(?:lowest|bottom\w*|coldest|smallest|quietest|the least|the fewest)\b/i;

function build(t: Table, f: Found, told: Told, m: Material): ReturnType<Form["fromFile"]> {
  const { rows, X, mid, lo, hi, half, who, x } = f,
    text = m.wrote ?? m.text,
    event =
      !who && !f.years && !f.months
        ? eventOf(
            x,
            rows.map((i) => X[i]!),
          )
        : null,
    range = rangeOf(lo, hi, text),
    rate =
      lo && hi && event && !mid.unit
        ? asPercent(
            text,
            rows.map((i) => mid.num![i]!),
            rows.flatMap((i) => [lo.num![i]!, hi.num![i]!]).filter(Number.isFinite),
            event.first,
          )
        : null,
    drawn = (v: number) => (rate === null ? v : percentOf(v)),
    years = !!f.years,
    isDate = x.type === "date" && !years,
    dp = rate ?? Math.max(mid.dp, lo?.dp ?? 0, hi?.dp ?? 0, half?.dp ?? 0),
    unit = rate === null ? (mid.unit ?? lo?.unit) : "%",
    M = rows.map((i) => drawn(mid.num![i]!)),
    bare = (c: Col) => low(squash(c.name.replace(/\([^)]*\)/g, " ").replace(/_/g, " "))),
    first = X[rows[0]!]!,
    last = X[rows.at(-1)!]!;
  const st = years && !who ? stretches(told.title, first, last) : [],
    more =
      years && !who
        ? squash(m.text)
            .split(/(?<=[.!?])\s+(?=[A-Z\d])/)
            .map((s) => stretches(s, first, last))
            .filter((s) => s.length >= 2 && (!st.length || st.some((p) => s.some((q) => q.a === p.a && q.b === p.b))))[0]
        : undefined,
    two = (st.length >= 2 ? st : (more ?? []))
      .filter((q, k, l) => l.findIndex((p) => p.a === q.a && p.b === q.b) === k)
      .slice(0, 2)
      .sort((p, q) => p.a - q.a),
    apart = two.length === 2 && two[0]!.b < two[1]!.a && (st.length > 0 || !/\d/.test(told.title)) ? two : [];
  const top = PEAK.test(told.title) ? 1 : TROUGH.test(told.title) ? -1 : 0,
    at = !apart.length && top && !who ? M.reduce((k, v, i) => (top * v > top * M[k]! ? i : k), 0) : -1,
    sure = !!half && /\bs\.?e\b|\bsem\b|error/i.test(tidy(half.name)),
    halfSaid = half ? (/margin/i.test(half.name) ? "margin of error" : sure ? "standard error" : "standard deviation") : "";
  const names: Raw["names"] = {
    x: f.months ? "Month" : cap(squash(x.name.replace(/\([^)]*\)/g, " ").replace(/_/g, " "))),
    mid: isCoded(mid) ? "Estimate" : cap(bare(mid)),
    ...(lo && hi
      ? range
        ? { lo: `Low end of the ${range}`, hi: `High end of the ${range}` }
        : { lo: cap(bare(lo)), hi: cap(bare(hi)) }
      : { lo: `${cap(halfSaid)} below`, hi: `${cap(halfSaid)} above` }),
    measure: isCoded(mid)
      ? measureOf(text, told.measure, rate !== null)
      : told.measure && !/^(?:mean|average|median|value)$/i.test(told.measure)
        ? cap(told.measure.replace(/,\s*[^,]{1,12}$/, ""))
        : cap(bare(mid)),
    ...(!unit && /\(([^)]{2,24})\)/.test(mid.name) ? { of: /\(([^)]{2,24})\)/.exec(mid.name)![1]! } : {}),
    row: "step",
    rows: "steps",
    ...(who ? { name: cap(bare(who)) } : {}),
  };
  const data = {
    rows: rows.length,
    cols: [
      ...(who
        ? [
            groups(
              "name",
              rows.map((i) => squash(who.raw[i] ?? "")),
            ),
          ]
        : []),
      isDate
        ? { name: "x", type: "date" as const, v: rows.map((i) => Math.round(X[i]!)) }
        : made(
            "x",
            rows.map((i) => X[i]!),
            f.months || years ? 0 : x.dp,
            years ? undefined : x.unit,
          ),
      made("mid", M, dp, unit),
      made(
        "lo",
        rows.map((i, k) => (half ? M[k]! - half.num![i]! : drawn(lo!.num![i]!))),
        dp,
        unit,
      ),
      made(
        "hi",
        rows.map((i, k) => (half ? M[k]! + half.num![i]! : drawn(hi!.num![i]!))),
        dp,
        unit,
      ),
    ],
  };
  return finish(
    band,
    {
      t,
      data,
      names,
      y: ["mid"],
      set: {
        ...(apart.length ? { a: [apart[0]!.a, apart[0]!.b], b: [apart[1]!.a, apart[1]!.b], as: apart[0]!.as, bs: apart[1]!.as } : {}),
        ...(at >= 0 ? { at } : {}),
        ...(half ? { half: halfSaid } : {}),
        ...(f.months ? { months: true } : {}),
        ...(years ? { years: true } : {}),
        ...(range ? { range } : {}),
        ...(event ? { first: event.first, event: event.at, step: event.step, even: event.even } : {}),
      },
      notes: rate === null ? [] : ["The file has the estimates on a log scale. They are drawn as the percentages the write-up gives."],
    },
    told,
    m.text,
  );
}

/* ---------------- asking a finished graph ---------------- */

const rowsOf = (g: Graph): Row[] => {
  const x = g.val("x"),
    m = g.val("mid"),
    lo = g.val("lo"),
    hi = g.val("hi"),
    n = g.col("name")?.v;
  return x.flatMap((v, i) =>
    v === null || m[i] === null || m[i] === undefined
      ? []
      : [{ i, k: n?.[i] ?? 0, x: v, m: m[i]!, lo: Math.min(m[i]!, lo[i] ?? m[i]!), hi: Math.max(m[i]!, hi[i] ?? m[i]!) }],
  );
};
const kindsOf = (g: Graph) => g.col("name")?.levels ?? [],
  leadOf = (g: Graph, R = rowsOf(g)): number => {
    const d = dark(g)
      .map((i) => R.find((r) => r.i === i)?.k)
      .filter((k): k is number => k !== undefined);
    return d[0] ?? Math.max(0, kindsOf(g).length - 1);
  };
const unitOf = (g: Graph) => g.col("mid")?.unit,
  dpOf = (g: Graph) => g.col("mid")?.dp ?? 0,
  avg = (R: Row[]) => R.reduce((a, r) => a + r.m, 0) / Math.max(1, R.length),
  dpSaid = (g: Graph) =>
    plainDp(
      rowsOf(g).map((r) => r.m),
      dpOf(g),
    ),
  val = (g: Graph, v: number, dp = dpSaid(g)) => say(v, dp, unitOf(g));
const xSaid = (g: Graph, v: number, full = false): string =>
    set(g, "months", false)
      ? ((full
          ? ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][v]
          : cap(MONTHS[v] ?? "")) ?? "")
      : g.col("x")?.type === "date"
        ? date(v, "day")
        : set(g, "years", false)
          ? String(v)
          : say(v, g.col("x")?.dp ?? 0, g.col("x")?.unit),
  xNamed = (g: Graph, v: number) =>
    g.col("x")?.type === "date" || set(g, "months", false) || set(g, "years", false) || g.col("x")?.unit
      ? xSaid(g, v, true)
      : `${low(g.name("x"))} ${xSaid(g, v)}`,
  onX = (g: Graph) => (g.col("x")?.type === "date" ? "on" : set(g, "years", false) || set(g, "months", false) ? "in" : "at");
type Two = { A: Row[]; B: Row[]; a: number; b: number; as: string; bs: string };
const twoOf = (g: Graph, R = rowsOf(g)): Two | null => {
  const p = set<number[]>(g, "a", []),
    q = set<number[]>(g, "b", []);
  if (p.length < 2 || q.length < 2) return null;
  const A = R.filter((r) => r.x >= p[0]! && r.x <= p[1]!),
    B = R.filter((r) => r.x >= q[0]! && r.x <= q[1]!);
  return A.length > 1 && B.length > 1 ? { A, B, a: avg(A), b: avg(B), as: set<string>(g, "as", ""), bs: set<string>(g, "bs", "") } : null;
};
/** The first step from the event on, and the last: what "at first" and "in the end" are of an event study. */
const eventIn = (g: Graph, R: Row[]) => {
  const a = R.find((r) => r.i === set(g, "first", -1)),
    b = R.at(-1);
  return a && b && a !== b ? { a, b, at: set<string>(g, "event", "start"), step: set<string>(g, "step", "step"), even: set(g, "even", true) } : null;
};
const eventSaid = (E: { a: Row; at: string; step: string; even: boolean }, r: Row) =>
  r !== E.a ? `${number(r.x, 0)} ${E.step}s on` : E.even ? `first ${E.step}` : `at the ${E.at}`;
/** "In the first month", and "at the jab". */
const eventAt = (E: Parameters<typeof eventSaid>[0]) => `${E.even ? "in the " : ""}${eventSaid(E, E.a)}`;
const each = (g: Graph) => {
  const E = set<string>(g, "step", "");
  if (E) return E;
  if (set(g, "months", false)) return "month";
  if (g.col("x")?.type === "date") {
    const D = [...new Set(rowsOf(g).map((r) => r.x))],
      gap =
        D.slice(1)
          .map((d, i) => d - D[i]!)
          .sort((a, b) => a - b)[D.length >> 1] ?? 0;
    return gap === 1 ? "day" : gap === 7 ? "week" : gap > 27 && gap < 32 ? "month" : "step";
  }
  const n = low(g.name("x")).split(" ").at(-1)!;
  return /^(?:year|month|week|day|hour|quarter|season|round|date|age|minute)$/.test(n) ? (n === "date" ? "day" : n) : "step";
};

/* ---------------- drawing ---------------- */

const upTo = (R: Row[], x: (r: Row) => number, y: (v: number) => number) =>
    R.filter((r) => r.hi > r.lo)
      .map((r) => `M${r1(x(r))} ${r1(y(r.lo))}V${r1(y(r.hi))}`)
      .join(""),
  path = (R: Row[], x: (r: Row) => number, y: (v: number) => number) => R.map((r, i) => `${i ? "L" : "M"}${r1(x(r))} ${r1(y(r.m))}`).join("");
type Paint = { X: (r: Row) => number; y: (v: number) => number; pitch: number };
function paint(s: Scene, g: Graph, R: Row[], K: number, lead: number, p: Paint): void {
  const wide = Math.min(2.2, Math.max(0.9, p.pitch * 0.28)),
    rad = Math.min(4, Math.max(1.5, p.pitch * 0.26));
  for (let k = 0; k < K; k++) {
    const M = R.filter((r) => r.k === k),
      on = k === lead;
    fine(s, "marks", on && K > 1 ? "strong" : "soft", upTo(M, p.X, p.y), K > 1 && on ? wide * 0.8 : wide);
  }
  for (const on of [false, true])
    for (let k = 0; k < K; k++)
      if ((k === lead) === on) {
        const M = R.filter((r) => r.k === k),
          sh = on ? ("strong" as const) : ("soft" as const);
        fine(s, on ? "finding>groups" : "groups", sh, path(M, p.X, p.y), 1.5);
        s.marks(
          on ? "finding>groups" : "groups",
          sh,
          M.map((r) => [p.X(r), p.y(r.m)] as [number, number]),
          rad,
          { halo: M.length < 40 },
        );
      }
}
function draw(s: Scene, g: Graph): void {
  const R = rowsOf(g),
    z = s.tag,
    sz = tickSize(s),
    big = s.phone ? 23 : 28,
    kinds = kindsOf(g),
    K = Math.max(1, kinds.length),
    lead = leadOf(g, R);
  if (R.length < 2) {
    s.h = 60;
    return;
  }
  const T2 = twoOf(g, R),
    E1 = eventIn(g, R),
    at = R.find((r) => r.i === set(g, "at", -1)),
    lo = Math.min(...R.map((r) => r.lo)),
    hi = Math.max(...R.map((r) => r.hi)),
    [L, H] = nice(lo > 0 && lo < hi * 0.3 ? 0 : lo, hi, 5),
    u = unitOf(g),
    Y = ticks(L, H, s.phone ? 4 : 5).map((t, i, A) => ({
      v: t.v,
      text: u && (/^[\u00a3$\u20ac%]/.test(u) || i === A.length - 1) ? say(t.v, /\.(\d+)/.exec(t.text)?.[1]?.length ?? 0, u) : t.text,
    }));
  const ends =
      K > 1
        ? kinds.map((n, k) => {
            const r = R.filter((q) => q.k === k).at(-1)!;
            return {
              k,
              r,
              lines: [
                { text: val(g, r.m), size: s.phone ? 17 : 20, weight: "f" as const },
                ...fitRows(s, n, s.phone ? 84 : 130, "b", 2).map((text) => ({ text, weight: "b" as const })),
              ],
            };
          })
        : [],
    margin = ends.length ? Math.max(...ends.map((e) => s.size(e.lines).w)) + 14 : 6,
    left = Math.ceil(Math.max(...Y.map((t) => s.m(t.text, sz, "r")))) + 12,
    right = s.w - EDGE - margin,
    name = g.r.names.of ? `${g.name("measure")}, ${g.r.names.of}` : g.name("measure"),
    over = fitRows(s, name, s.w, "r", 2).length * sz * LEAD + 12,
    tall = s.phone ? 205 : 260;
  const xs = R.map((r) => r.x),
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    steps = new Set(xs).size,
    x = scale(x0, x1, left + 10, right - 6),
    y0 = scale(L, H, tall, 0),
    pitch = (right - left - 16) / Math.max(1, steps - 1),
    nudge = K > 1 ? Math.min(4, pitch * 0.18) : 0,
    X = (r: Row) => x(r.x) + (r.k - (K - 1) / 2) * nudge;
  // Each label stands above whatever is under its words, and the plot starts as high up as the labels let it.
  type Label = { words: { text: string; size?: number; weight?: "f" }[]; at: number };
  const label = (v: string, under1: string, at1: number): Label => ({
      words: [{ text: v, size: big, weight: "f" }, ...fitRows(s, under1, (right - left) / 2 - 12, "r", 2).map((text) => ({ text }))],
      at: at1,
    }),
    labels: Label[] = T2
      ? (
          [
            [T2.A, T2.a, T2.as],
            [T2.B, T2.b, T2.bs],
          ] as const
        ).map(([P, v, as]) => label(val(g, v, dpOf(g)), `average, ${as}`, (X(P[0]!) + X(P.at(-1)!)) / 2))
      : at
        ? [label(val(g, at.m), xNamed(g, at.x), X(at))]
        : E1
          ? [E1.a, E1.b].map((r) => label(val(g, r.m, dpOf(g)), eventSaid(E1, r), X(r)))
          : K === 1
            ? [R[0]!, R.at(-1)!].map((r) => label(val(g, r.m), xNamed(g, r.x), X(r)))
            : [];
  // Beside an event the words of the first step stand clear of its line, and under the ranges where it fell.
  // What happened stands halfway from the last step before it to the first one after, however far apart the others are.
  const was = E1 ? R.filter((r) => r.x < E1.a.x).map((r) => r.x) : [],
    xe = E1 ? (was.length ? (x(E1.a.x) + x(Math.max(...was))) / 2 : x(E1.a.x) - pitch / 2) : 0,
    under2 = !!E1 && labels.length === 2 && E1.a.m < 0;
  const put = labels.map((l, j) => {
    const q = s.size(l.words),
      least = E1 && !j ? Math.max(left + 4, xe + 8) : left + 4,
      cx = Math.max(least + q.w / 2, Math.min(right - q.w / 2 + 4, l.at)),
      near1 = R.filter((r) => X(r) >= cx - q.w / 2 - 4 && X(r) <= cx + q.w / 2 + 4);
    return {
      ...l,
      cx,
      w: q.w,
      h: q.h,
      y: under2 && !j ? Math.max(0, ...near1.map((r) => y0(r.lo))) + 7 : Math.min(tall, ...near1.map((r) => y0(r.hi))) - 7 - q.h,
    };
  });
  // The line of no change is seen all the way: words that would lie over it stand past it.
  if (E1 && L < 0 && H > 0)
    put.forEach((p, j) => {
      const o = y0(0);
      if (p.y < o + 3 && p.y + p.h > o - 3) p.y = under2 && !j ? o + 5 : o - 5 - p.h;
    });
  if (E1 && put.length === 2 && !under2) {
    const [a, b] = [put[0]!, put[1]!];
    if (a.cx + a.w / 2 + 8 > b.cx - b.w / 2 && a.y < b.y + b.h && a.y + a.h > b.y) a.y = b.y - a.h - 4;
  }
  const top = over + Math.max(6, ...put.map((l) => -l.y)),
    base = top + tall,
    foot = base + (under2 ? Math.max(0, put[0]!.y + put[0]!.h - tall + 6) : 0),
    y = (v: number) => top + y0(v);
  leftAxis(s, scale(L, H, base, top), Y, left, s.w - EDGE - (ends.length ? margin : 0), name, 0, { grid: true });
  if (E1) {
    // Nothing changed is a level of its own, and what happened stands between the last step before it and the first after.
    if (L < 0 && H > 0) s.line("ground", `M${r1(left)} ${r1(y(0))}H${r1(right)}`, "gx-axis");
    s.line("guides", `M${r1(xe)} ${r1(top)}V${r1(foot)}`, "gx-guide");
    const w = [{ text: cap(E1.at), tone: "muted" as const }];
    const h = s.size(w).h,
      // Along its line, at whichever end the ranges beside it leave clear.
      wide = s.size(w).w + 12,
      by = R.filter((r) => X(r) < xe && X(r) > xe - wide - 3),
      lowest = Math.max(top, ...by.map((r) => y(r.lo)));
    if (foot - h - 4 > lowest) s.write("groups>guides", w, xe - 6, foot - h - 4, "end", { halo: true });
    else s.write("groups>guides", w, xe - 6, Math.max(top, Math.min(foot, ...by.map((r) => y(r.hi))) - h - 4), "end", { halo: true });
  }
  paint(s, g, R, K, lead, { X, y, pitch });
  for (const r of R) s.room.hold({ x: X(r) - 2, y: y(r.hi), w: 4, h: Math.max(4, y(r.lo) - y(r.hi)) }, "mark");
  if (T2)
    for (const [P, v] of [
      [T2.A, T2.a],
      [T2.B, T2.b],
    ] as const)
      fine(s, "finding>finding", "strong", `M${r1(X(P[0]!))} ${r1(y(v))}H${r1(X(P.at(-1)!))}`, 2.4);
  for (const l of put) s.write("finding", l.words, l.cx, top + l.y, "middle", { halo: true });
  if (at && put[0] && y(at.hi) - (top + put[0].y + put[0].h) > 14)
    s.line("guides>finding", `M${r1(X(at))} ${r1(top + put[0].y + put[0].h + 2)}V${r1(y(at.hi) - 3)}`, "gx-lead");
  // Of several groups each is named where its line ends, moved apart where they would touch.
  if (ends.length) {
    const E = ends.map((e) => ({ ...e, h: s.size(e.lines).h, y: y(e.r.m) })).sort((a, b) => a.y - b.y);
    for (let n = 0; n < 40; n++)
      for (let i = 1; i < E.length; i++) {
        const over1 = E[i - 1]!.y + E[i - 1]!.h / 2 + 5 - (E[i]!.y - E[i]!.h / 2);
        if (over1 > 0) {
          E[i]!.y += over1 / 2;
          E[i - 1]!.y -= over1 / 2;
        }
      }
    const push = Math.max(0, over - (E[0]!.y - E[0]!.h / 2));
    for (const e of E) beside(s, e.k === lead ? "finding>groups" : "groups", e.lines, right + 10, e.y + push);
  }
  const xt = set(g, "months", false)
    ? [...new Set(xs)].filter((_, i) => !s.phone || i % 2 === 0).map((v) => ({ v, text: xSaid(g, v) }))
    : g.col("x")?.type === "date"
      ? dateTicks(x0, x1, s.phone ? 4 : 7, x1 - x0 > 70 ? "month" : "day")
      : steps <= (s.phone ? 7 : 13)
        ? [...new Set(xs)].map((v) => ({ v, text: set(g, "years", false) ? String(v) : number(v, g.col("x")?.dp ?? 0) }))
        : ticks(x0, x1, s.phone ? 4 : 7)
            .filter((t) => t.v >= x0 && t.v <= x1)
            .map((t) => ({ v: t.v, text: set(g, "years", false) ? String(t.v) : t.text }));
  s.h = footAxis(
    s,
    x,
    // Where something happened is the one place that has to have its number.
    E1 ? xt.filter((t) => !t.v || Math.abs(x(t.v) - x(0)) > 24) : xt,
    foot,
    left,
    s.w - EDGE - (ends.length ? margin - 6 : 0),
    set(g, "years", false) || set(g, "months", false) || g.col("x")?.type === "date" ? "" : g.headed(g.name("x"), g.col("x")?.unit),
    {},
  );
  if (L > 0) under(s, `The scale starts at ${val(g, L, /\.(\d+)/.exec(Y[0]!.text)?.[1]?.length ?? 0)}, not zero.`, true);
  answers(
    s,
    band,
    g,
    R.map((r) => ({ x: X(r), y: y(r.m), k: r.i, shade: r.k === lead ? ("strong" as const) : ("soft" as const) })),
    at ? [at.i] : E1 ? [E1.a.i, E1.b.i] : R.filter((r) => r.k === lead).map((r) => r.i),
  );
}

const UP =
    /\b(?:rose|risen|rises|rising|grew|grown|grows|growing|climb\w*|increas\w*|higher|warmer|hotter|more|taller|heavier|faster|longer|dearer|up|gain\w*|jump\w*|warm(?:ed|ing))\b/i,
  DOWN =
    /\b(?:fell|fallen|falls|falling|drop\w*|declin\w*|decreas\w*|lower|cooler|colder|less|fewer|shorter|lighter|slower|cheaper|down|lost|shr[aiu]nk\w*|sank|cool(?:ed|ing))\b/i,
  NOT = /\b(?:no|not|never|n[o'\u2019]t|without|hardly|barely|until|then|before|but)\b/i;
export const band: Form = {
  id: "band",
  offers(t) {
    const f = find(t);
    if (!f) return [];
    const nm = (c: Col) =>
      low(squash(c.name.replace(/\([^)]*\)/g, " ")))
        .split(" ")
        .slice(0, 3)
        .join(" ");
    return [
      {
        form: "band",
        table: t.id,
        parts: {
          x: f.x.name,
          mid: f.mid.name,
          ...(f.lo ? { lo: f.lo.name, hi: f.hi!.name } : { half: f.half!.name }),
          ...(f.who ? { name: f.who.name } : {}),
        },
        says:
          eventOf(
            f.x,
            kept(t).map((i) => f.X[i]!),
          ) && !f.who
            ? "the estimate for each step before and after the start, with its range"
            : f.half
              ? `${nm(f.mid)} by ${nm(f.x)}, with its ${nm(f.half)} at each`
              : `${nm(f.mid)} by ${nm(f.x)}, with how low and high each went`,
      } satisfies Offer,
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t);
    return t && f ? build(t, f, told, m) : { miss: "no middle value with a low and a high for each step" };
  },
  facts(g) {
    const R = rowsOf(g);
    if (R.length < 2) return [];
    const u = unitOf(g),
      dp = dpOf(g),
      T = twoOf(g, R),
      out: Vouched[] = [],
      put = (key: string, value: number, says: string, unit = u, d = dp) => {
        if (Number.isFinite(value)) out.push({ key, value, dp: d, ...(unit ? { unit } : {}), says });
      },
      last = R.reduce((p, r) => (r.x > p.x ? r : p)),
      at = R.find((r) => r.i === set(g, "at", -1)),
      dated = g.col("x")?.type === "date",
      yearOf = (d: number) => new Date(d * 864e5).getUTCFullYear(),
      m = low(g.name("mid"));
    const ev = eventIn(g, R);
    if (ev) {
      const is = `${low(g.name("measure"))} ${eventSaid(ev, ev.a)} at first after ${ev.at}`;
      put("start", ev.a.m, is);
      put("startBy", Math.abs(ev.a.m), `${is} by fell cut rose`);
      put("startLo", ev.a.lo, `${is} ${low(g.name("lo"))}`);
      put("startHi", ev.a.hi, `${is} ${low(g.name("hi"))}`);
      put("lastBy", Math.abs(ev.b.m), `${low(g.name("measure"))} ${eventSaid(ev, ev.b)} by end last`);
    }
    if (T) {
      put("a", T.a, `average in ${T.as} from`);
      put("b", T.b, `average in ${T.bs} to`);
      put("ab", Math.abs(T.b - T.a), "by more less higher lower warmer cooler difference");
      if (T.a > 0) out.push({ key: "ab%", value: Math.abs((100 * (T.b - T.a)) / T.a), dp: 1, unit: "%", says: "by more less higher lower" });
    }
    const kinds = kindsOf(g),
      lead = leadOf(g, R),
      order = [lead, ...kinds.map((_, k) => k).filter((k) => k !== lead)];
    for (const k of order) {
      const M = R.filter((r) => r.k === k),
        a = M[0],
        b = M.at(-1);
      if (!a || !b) continue;
      const n = kinds[k] ? `${kinds[k]} ` : "",
        id = kinds[k] ? `:${kinds[k]}` : "";
      put(`last${id}`, b.m, `${n}to ended ${m} ${xNamed(g, b.x)}`);
      put(`first${id}`, a.m, `${n}from started ${m} ${xNamed(g, a.x)}`);
      put(`by${id}`, Math.abs(b.m - a.m), `${n}by change rose fell gained lost`);
      if (a.m > 0) {
        out.push({ key: `by%${id}`, value: Math.abs((100 * (b.m - a.m)) / a.m), dp: 1, unit: "%", says: `${n}by change rose fell` });
        out.push({ key: `times${id}`, value: Math.max(a.m, b.m) / Math.max(1e-9, Math.min(a.m, b.m)), dp: 1, says: `${n}times doubled trebled` });
      }
      const hi = M.reduce((p, r) => (r.m > p.m ? r : p)),
        lo = M.reduce((p, r) => (r.m < p.m ? r : p));
      put(`max${id}`, hi.m, `${n}highest peak ${m} ${xNamed(g, hi.x)}`);
      put(`min${id}`, lo.m, `${n}lowest ${m} ${xNamed(g, lo.x)}`);
      put(`lastLo${id}`, b.lo, `${n}${low(g.name("lo"))} ${xNamed(g, b.x)}`);
      put(`lastHi${id}`, b.hi, `${n}${low(g.name("hi"))} ${xNamed(g, b.x)}`);
    }
    if (kinds.length > 1) {
      const o = order.slice(0, 2).map((k) => R.filter((r) => r.k === k).at(-1));
      if (o[0] && o[1]) put("gap", Math.abs(o[0].m - o[1].m), `between them at the end more less than ${kinds[order[1]!]}`);
    }
    put("top", Math.max(...R.map((r) => r.hi)), `${low(g.name("hi"))} of all`);
    put("foot", Math.min(...R.map((r) => r.lo)), `${low(g.name("lo"))} of all`);
    if (at) put("xat", at.x, `${onX(g)} ${low(g.name("x"))} peak highest lowest`, g.col("x")?.unit, g.col("x")?.dp ?? 0);
    if (dated) {
      put("x1", yearOf(last.x), "to through in by year", "", 0);
      put("x0", yearOf(R[0]!.x), "from since in year", "", 0);
    } else if (!set(g, "months", false)) {
      put("x1", last.x, `to by over ${low(g.name("x"))}`, g.col("x")?.unit, g.col("x")?.dp ?? 0);
      put("x0", R[0]!.x, `from since ${low(g.name("x"))}`, g.col("x")?.unit, g.col("x")?.dp ?? 0);
    }
    out.push({ key: "n", value: new Set(R.map((r) => r.x)).size, dp: 0, says: `${each(g)}s in all over` });
    return out;
  },
  draw,
  tile(s, g) {
    const R = rowsOf(g),
      H = s.tall ?? s.w * 0.75;
    s.h = H;
    if (R.length < 2) return;
    const K = Math.max(1, kindsOf(g).length),
      lead = leadOf(g, R),
      xs = R.map((r) => r.x),
      x = scale(Math.min(...xs), Math.max(...xs), 10, s.w - 10),
      y = scale(Math.min(...R.map((r) => r.lo)), Math.max(...R.map((r) => r.hi)), H - 9, 9),
      pitch = (s.w - 20) / Math.max(1, new Set(xs).size - 1);
    paint(s, g, R, K, lead, { X: (r) => x(r.x), y, pitch });
    answers(
      s,
      band,
      g,
      R.map((r) => ({ x: x(r.x), y: y(r.m), k: r.i, shade: r.k === lead ? ("strong" as const) : ("soft" as const) })),
      R.filter((r) => r.k === lead).map((r) => r.i),
    );
  },
  count(g, brief) {
    const e = each(g),
      half = set<string>(g, "half", ""),
      m = low(g.name("mid"));
    return brief && set<string>(g, "range", "")
      ? `Each line is the ${set<string>(g, "range", "")} at ${set(g, "even", true) && e !== "step" ? `one ${e}` : "one check"}.`
      : brief
        ? `Each line is ${set(g, "even", true) ? an(e) : "a check"}, low to high.`
        : set<string>(g, "range", "")
          ? `Each dot is ${e === "step" || !set(g, "even", true) ? an(m) : `the ${e}\u2019s ${m}`}, its line the ${set<string>(g, "range", "")}.`
          : half
            ? `Each dot is ${e === "step" ? "an average" : `${an(e)}\u2019s average`}, its line a ${half} each side.`
            : `Each dot is ${e === "step" ? "one" : `${an(e)}\u2019s`} ${m}, its line from ${low(g.name("lo"))} to ${low(g.name("hi"))}.`;
  },
  speak(g) {
    const R = rowsOf(g),
      T = twoOf(g, R),
      kinds = kindsOf(g),
      at = R.find((r) => r.i === set(g, "at", -1)),
      E = eventIn(g, R);
    if (R.length < 2) return "No readings are left.";
    if (E && !T && !at)
      return `${g.name("measure")}: ${val(g, E.a.m, dpOf(g))} ${eventAt(E)}, somewhere from ${val(g, E.a.lo, dpOf(g))} to ${val(g, E.a.hi, dpOf(g))}, and ${val(g, E.b.m, dpOf(g))} ${eventSaid(E, E.b)}, from ${val(g, E.b.lo, dpOf(g))} to ${val(g, E.b.hi, dpOf(g))}.`;
    const ofK = (k: number) => {
      const M = R.filter((r) => r.k === k),
        a = M[0],
        b = M.at(-1);
      return a && b
        ? `${kinds[k] ? `${kinds[k]}: ` : ""}${val(g, a.m)} ${onX(g)} ${xNamed(g, a.x)}, ${val(g, b.m)} ${onX(g)} ${xNamed(g, b.x)}, that one from ${val(g, b.lo)} to ${val(g, b.hi)}`
        : "";
    };
    return `${T ? `The average was ${val(g, T.a, dpOf(g))} in ${T.as} and ${val(g, T.b, dpOf(g))} in ${T.bs}. ` : at ? `${val(g, at.m)} ${onX(g)} ${xNamed(g, at.x)}. ` : ""}${(kinds.length ? kinds.map((_, k) => ofK(k)) : [ofK(0)]).filter(Boolean).join("; ")}.`;
  },
  table(g) {
    const R = rowsOf(g),
      kinds = kindsOf(g),
      T = twoOf(g, R),
      at = set(g, "at", -1),
      ends = new Set(
        kinds.length
          ? kinds.flatMap((_, k) => {
              const M = R.filter((r) => r.k === k);
              return [M[0]?.i, M.at(-1)?.i];
            })
          : [R[0]?.i, R.at(-1)?.i],
      ),
      show = R.length <= 60 ? R : R.filter((r, i) => !(i % Math.ceil(R.length / 55)) || r.i === at || ends.has(r.i)),
      pad = kinds.length ? [""] : [];
    return {
      heads: [...(kinds.length ? [g.name("name")] : []), g.name("x"), g.name("mid"), g.name("lo"), g.name("hi")],
      rows: [
        ...(T
          ? [
              [...pad, cap(T.as), val(g, T.a, dpOf(g)), "", ""],
              [...pad, cap(T.bs), val(g, T.b, dpOf(g)), "", ""],
            ]
          : []),
        ...show.map((r) => [...(kinds.length ? [kinds[r.k]!] : []), xSaid(g, r.x, true), val(g, r.m), val(g, r.lo), val(g, r.hi)]),
      ],
    };
  },
  press(g, k) {
    const r = rowsOf(g).find((q) => q.i === k)!,
      kinds = kindsOf(g),
      E = eventIn(g, rowsOf(g));
    return {
      title: E
        ? r.x < E.a.x
          ? `${number(-r.x, 0)} ${E.step}${r.x === -1 ? "" : "s"} before`
          : cap(eventSaid(E, r))
        : `${kinds[r.k] ? `${kinds[r.k]}, ` : ""}${xNamed(g, r.x)}`,
      rows: [
        { shade: r.k === leadOf(g) ? ("strong" as const) : ("soft" as const), text: `${cap(g.name("mid"))} ${val(g, r.m, dpOf(g))}` },
        { text: `${val(g, r.lo, dpOf(g))} to ${val(g, r.hi, dpOf(g))}` },
      ],
    };
  },
  own(g) {
    const R = rowsOf(g),
      T = twoOf(g, R),
      kinds = kindsOf(g),
      lead = leadOf(g, R),
      M = R.filter((r) => r.k === lead),
      a = M[0],
      b = M.at(-1);
    if (!a || !b || R.length < 2) return "No readings are left";
    const w = (t: string, or: string) => (t.split(/\s+/).length <= 12 ? t : or);
    const E = eventIn(g, R);
    if (E && !T)
      return w(
        `It was ${val(g, E.a.m, dpOf(g))} ${eventAt(E)} and ${val(g, E.b.m, dpOf(g))} ${eventSaid(E, E.b)}`,
        `It went from ${val(g, E.a.m, dpOf(g))} to ${val(g, E.b.m, dpOf(g))}`,
      );
    if (T)
      return w(
        `It averaged ${val(g, T.a, dpOf(g))} in ${T.as} and ${val(g, T.b, dpOf(g))} in ${T.bs}`,
        `The average went from ${val(g, T.a, dpOf(g))} to ${val(g, T.b, dpOf(g))}`,
      );
    return w(`${kinds[lead] ?? cap(g.name("measure"))} went from ${val(g, a.m)} to ${val(g, b.m)}`, `It went from ${val(g, a.m)} to ${val(g, b.m)}`);
  },
  means(g, q): Fault[] {
    const R = rowsOf(g),
      t = q.title ?? titleOf(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (new Set(R.map((r) => r.x)).size < 5) return [{ rule: "M7", what: "fewer than five steps" }];
    if (g.r.origin === "code") return t === band.own(g) ? [] : bad("the readings have changed since this title was worked out");
    const T = twoOf(g, R),
      kinds = kindsOf(g),
      lead = leadOf(g, R),
      M = R.filter((r) => r.k === lead),
      at = R.find((r) => r.i === set(g, "at", -1));
    if (at) {
      const top = PEAK.test(t) ? 1 : -1;
      if (R.some((r) => top * r.m > top * at.m + 1e-9)) return bad("another step is further out than the one the title is about");
      return [];
    }
    const E = eventIn(g, R);
    if (E && !T) {
      const [a, b] = [Math.abs(E.a.m), Math.abs(E.b.m)],
        said = /\b(?:cut|cuts|reduc\w*|lower\w*|fell|fall\w*|drop\w*|declin\w*|decreas\w*|dip\w*)\b/i.test(t.split(/,| but | and /)[0]!)
          ? -1
          : /\b(?:rais\w*|boost\w*|increas\w*|rose|lifted|grew|jump\w*)\b/i.test(t.split(/,| but | and /)[0]!)
            ? 1
            : 0;
      if (said && !NOT.test(t.split(/,| but | and /)[0]!) && said * E.a.m < 0) return bad(`the first ${E.step} went the other way`);
      if (/\b(?:fade[ds]?|fading|wore off|recover\w*|temporary|short-lived|didn['\u2019]t last|bounced back)\b/i.test(t) && b >= a)
        return bad("it had not faded by the last step");
      if (/\b(?:lasted|lasting|persist\w*|permanent\w*|held|stayed)\b/i.test(t) && !NOT.test(t) && b < a / 2)
        return bad("by the last step most of it was gone");
      return [];
    }
    if (NOT.test(t)) return [];
    const u = UP.exec(t)?.index ?? -1,
      d = DOWN.exec(t)?.index ?? -1,
      way = u < 0 && d < 0 ? 0 : u >= 0 && (d < 0 || u < d) ? 1 : -1;
    if (!way) return [];
    const other = kinds.findIndex((n, k) => k !== lead && new RegExp(`\\bthan\\b.*${n.split(" ")[0]!.replace(/[^\w]/g, ".")}`, "i").test(t)),
      turned =
        T && /\bthan\b/i.test(t) && t.indexOf(T.as.replace(/^the /, "")) >= 0 && t.indexOf(T.as.replace(/^the /, "")) < t.search(/\bthan\b/i)
          ? -1
          : 1,
      by = T
        ? turned * (T.b - T.a)
        : other >= 0
          ? M.at(-1)!.m - R.filter((r) => r.k === other).at(-1)!.m
          : kinds.length > 1 && /\bthan\b/i.test(t)
            ? 0
            : M.at(-1)!.m - M[0]!.m;
    if (way * by < -1e-9) return bad(`the title says it went ${way > 0 ? "up" : "down"}, and it went the other way`);
    return [];
  },
};
