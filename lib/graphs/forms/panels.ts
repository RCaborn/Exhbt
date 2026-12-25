import { dateShow, type DateShow } from "@/components/graphs/draw/text";
import {
  about,
  answers,
  cap,
  colOf,
  date,
  EDGE,
  fine,
  finish,
  fitRows,
  groups,
  has,
  kept,
  LEAD,
  low,
  made,
  mean,
  nice,
  number,
  plural,
  r1,
  say,
  sayCol,
  scale,
  set,
  short,
  ticks,
  upright,
  wrap,
  type Raw,
} from "./kit";
import { levelsFor, same } from "./match";
import type { Copied, Form, Graph, Made, Offer, Paper, Scene, Shade, Table, Told } from "./types";
import type { Col } from "../table";

/**
 * Three to twelve groups, each in a small picture of its own, all on the same scales, with every group pale behind each.
 *   run    a line for each group, first to last, and the number each run came to: how long it lasted, where it ended, its highest
 *   steps  a line for each group along named steps, with the steps the finding is about picked out on every one
 *   cloud  a cloud for each group
 */
const MOST = 12,
  ROWS = 6000;
type Mk = { x: number; y: number; k: number; shade: Shade };
type P = {
  name: string;
  is: number[];
  x: number[];
  y: number[];
  /** When the run ended, where the file says so after the last reading: "off". */ end?: number;
};
type Stat = "span" | "last" | "max" | "min" | "mean" | "change" | "none";
const SAID: Record<Stat, string> = {
  span: "lasted length from start to end",
  last: "last end final reached ended",
  max: "highest most peak top",
  min: "lowest least",
  mean: "average mean",
  change: "change rise fall grew dropped more less",
  none: "",
};
const statOf = (q: { x: number[]; y: number[]; end?: number }, s: Stat): number => {
  const { x, y, end } = q;
  return !y.length
    ? NaN
    : s === "span"
      ? (end ?? x.at(-1)!) - x[0]!
      : s === "last"
        ? y.at(-1)!
        : s === "max"
          ? Math.max(...y)
          : s === "min"
            ? Math.min(...y)
            : s === "mean"
              ? mean(y)
              : s === "change"
                ? y.at(-1)! - y[0]!
                : NaN;
};
const partsOf = (g: Graph): P[] => {
  const N = g.col("name"),
    X = g.val("x"),
    Y = g.val("y"),
    out: P[] = (N?.levels ?? []).map((name) => ({ name, is: [], x: [], y: [] }));
  (N?.v ?? []).forEach((k, i) => {
    const x = X[i],
      y = Y[i];
    if (k !== null && x !== null && x !== undefined && y !== null && y !== undefined) {
      out[k]!.is.push(i);
      out[k]!.x.push(x);
      out[k]!.y.push(y);
    } else if (k !== null && x !== null && x !== undefined) out[k]!.end = x;
  });
  return out.filter((q) => q.is.length);
};
const readings = (g: Graph) => partsOf(g).reduce((n, q) => n + q.is.length, 0);
const as = (g: Graph) => set<string>(g, "as", "run"),
  stat = (g: Graph) => set<string>(g, "stat", "none") as Stat,
  stepsOf = (g: Graph) => set<string[]>(g, "steps", []),
  picks = (g: Graph) => set<number[]>(g, "picks", []),
  unitOf = (g: Graph) => g.col("y")?.unit,
  dpOf = (g: Graph) => g.col("y")?.dp ?? 0;
const statUnit = (g: Graph) => (stat(g) === "span" ? g.col("x")?.unit : unitOf(g)),
  statDp = (g: Graph) => set(g, "dp", stat(g) === "span" ? (g.col("x")?.dp ?? 0) : dpOf(g)),
  valueSaid = (g: Graph, q: P, s = stat(g)) => {
    const v = statOf(q, s);
    return `${s === "change" && v > 0 ? "+" : ""}${say(v, statDp(g), statUnit(g))}`;
  };
/** A step is called what the write-up calls it: March, where the file has Mar. */
const stepName = (g: Graph, k: number): string => {
  const j = picks(g).indexOf(k);
  return set<string[]>(g, "called", [])[j] ?? stepsOf(g)[k] ?? "";
};
const xSaid = (g: Graph, v: number): string => {
  const st = stepsOf(g);
  return st.length
    ? (st[Math.round(v)] ?? "")
    : g.r.set?.grain
      ? date(v, set<string>(g, "grain", "day") as DateShow)
      : years(g)
        ? String(v)
        : say(v, Math.min(g.col("x")?.dp ?? 0, needs(v)), /^[£$€]/.test(g.col("x")?.unit ?? "") ? g.col("x")!.unit : undefined);
};
const years = (g: Graph) => /\byears?\b/i.test(g.name("x")) && (g.val("x") as (number | null)[]).every((v) => v === null || (v >= 1000 && v <= 2200));
/** The decimals a number needs: 0, and 2.5. */
const needs = (v: number) => {
  for (let d = 0; d < 4; d++) if (Math.abs(v * 10 ** d - Math.round(v * 10 ** d)) < 1e-6) return d;
  return 4;
};
/** The one year every date stands in, which is then said once. */
const yearOf = (g: Graph): string => {
  if (!g.r.set?.grain || !/^(?:day|month)$/.test(set<string>(g, "grain", ""))) return "";
  const y = new Set((g.val("x") as (number | null)[]).flatMap((v) => (v === null ? [] : [new Date(v * 864e5).getUTCFullYear()])));
  return y.size === 1 ? String([...y][0]) : "";
};

/** "Pump 1, open" as one run of words, so that a title's "Pump 1" is known for a name. */
const plainly = (n: string) => n.replace(/[,;:()]/g, "");

/* ---------------- which tables ---------------- */

const RUNS =
  /\b(?:time|date|day|week|month|year|hour|minute|second|age|depth|distance|dose|temp(?:erature)?|length|height|session|round|step|stage|lap|cycle|frame|epoch|level)s?\b/i;
/** The columns a run could go along, likeliest first: dates, then steps with an order, then numbers whose heading says so. */
const alongs = (t: Table): Col[] => {
  const c = t.cols.filter(
    (q) =>
      !!q.num && (q.type === "date" || q.type === "order" || ((q.type === "number" || q.type === "group") && RUNS.test(`${q.name} ${q.say ?? ""}`))),
  );
  return c.sort((a, b) => (a.type === "date" ? 0 : a.type === "order" ? 1 : 2) - (b.type === "date" ? 0 : b.type === "order" ? 1 : 2));
};
type Runs = { is: number[][]; x: number[][]; ends?: (number | null)[]; elapsed?: "min" | "h" | "days"; steps?: string[]; up: boolean };
/** Every group's rows along `X`, or null where a group has too few. `up` says each place comes once in a group, so a line may join them. */
function along(t: Table, G: Col, X: Col, Y: Col, at: number[], least = 4): Runs | null {
  const is: number[][] = at.map(() => []);
  for (const i of kept(t)) {
    const k = at.indexOf(G.lv![i]!);
    if (k >= 0 && has(X, i) && has(Y, i)) is[k]!.push(i);
  }
  if (is.some((l) => l.length < least) || is.reduce((a, l) => a + l.length, 0) > ROWS) return null;
  for (const l of is) l.sort((a, b) => X.num![a]! - X.num![b]! || a - b);
  const ties = is.reduce((n, l) => n + l.filter((i, k) => k && X.num![i]! <= X.num![l[k - 1]!]!).length, 0),
    up = ties <= is.reduce((n, l) => n + l.length, 0) * 0.05; /* a logger that wrote one minute twice */
  let x = is.map((l) => l.map((i) => X.num![i]!)),
    elapsed: Runs["elapsed"];
  // Runs made one after another, each with its own clock: they are laid over each other from where each began.
  if (X.type === "date" && up) {
    const s = x.map((l) => [l[0]!, l.at(-1)!] as const),
      over = s.reduce((n, [a, b], i) => n + s.filter(([c, d], j) => j > i && a < d && c < b).length, 0);
    if (!over) {
      const day = Math.max(...s.map(([a, b]) => b - a));
      elapsed = day > 3 ? "days" : day > 0.5 ? "h" : "min";
      const k = elapsed === "days" ? 1 : elapsed === "h" ? 24 : 1440;
      x = x.map((l) => l.map((v) => Math.round((v - l[0]!) * k * 100) / 100));
    }
  }
  // "off" on the line after the last reading is when it ended.
  const ends = up
      ? is.map((l, k) => {
          const last = X.num![l.at(-1)!]!,
            off = kept(t)
              .filter((i) => G.lv![i] === at[k] && has(X, i) && !has(Y, i) && X.num![i]! > last && /[a-z]/i.test(Y.raw[i] ?? ""))
              .map((i) => X.num![i]!);
          return off.length ? Math.min(...off) : null;
        })
      : [],
    unit = elapsed === "days" ? 1 : elapsed === "h" ? 24 : 1440;
  const steps = X.type === "order" && X.levels ? X.levels : undefined;
  return {
    is,
    x,
    up,
    ...(ends.some((e) => e !== null)
      ? { ends: ends.map((e, k) => (e === null ? null : elapsed ? Math.round((e - X.num![is[k]![0]!]!) * unit * 100) / 100 : e)) }
      : {}),
    ...(elapsed ? { elapsed } : {}),
    ...(steps ? { steps } : {}),
  };
}
/** A run goes somewhere: what comes next is nearer than any other reading of it would be. Marks in the order people handed them in go nowhere. */
const runs = (r: Runs, Y: Col): boolean => {
  const v = r.is.flatMap((l) => {
    const y = l.map((i) => Y.num![i]!),
      m = mean(y),
      sd = Math.sqrt(mean(y.map((q) => (q - m) ** 2)));
    return sd ? [mean(y.slice(1).map((q, k) => Math.abs(q - y[k]!))) / sd] : [];
  });
  return v.length >= r.is.length / 2 && mean(v) < 0.8;
};
/** The groups were all measured at the same few places. */
const shared = (r: Runs): boolean => {
  const all = new Set(r.x.flat());
  return all.size >= 4 && all.size <= 30 && r.x.every((l) => new Set(l).size >= all.size * 0.7);
};
/** The number columns there are to draw, the one the words are about first. "Light" is what a lux meter reads. */
function measured(t: Table, words: string, not: (Col | undefined)[], runs?: (y: Col) => Runs | null): Col[] {
  const W = `${words} `.toLowerCase(),
    extra: [RegExp, RegExp][] = [
      [/\blux\b|\blx\b|bright/i, /\blight|bright/],
      [/\bv(?:olt\w*)?\b/i, /volt|battery|charge/],
      [/\b(?:temp|deg ?c)\w*/i, /warm|cold|heat|hot|cool|temper/],
      [/\bhr|bpm|pulse/i, /heart|pulse/],
      [/\bco2\b/i, /air|carbon/],
      [/\bdb\b/i, /noise|loud|sound/],
    ];
  return t.cols
    .filter((c) => c.num && !not.includes(c) && c.type === "number")
    .map((c) => {
      const h = `${c.name} ${c.say ?? ""} ${c.unit ?? ""}`,
        own = sayCol(t, c.name)
          .toLowerCase()
          .split(/[^a-z]+/)
          .filter((w) => w.length > 2 && W.includes(w.slice(0, 6))).length,
        r = runs?.(c),
        lean = r
          ? mean(
              r.is.map((l) => {
                const v = l.map((i) => c.num![i]!),
                  hi = Math.max(...v),
                  lo = Math.min(...v);
                return hi > lo ? Math.abs(v.at(-1)! - v[0]!) / (hi - lo) : 0;
              }),
            )
          : 0;
      return { c, n: own * 2 + (extra.some(([a, b]) => a.test(h) && b.test(W)) ? 1.5 : 0) + lean };
    })
    .sort((a, b) => b.n - a.n)
    .map((q) => q.c);
}
/** The names of `G` that the copied rows are, in their order: "Run 4, fridge" is 4 of a column called Run. */
function groupsFor(t: Table, names: string[]): { G: Col; at: number[] } | null {
  for (const G of t.cols) {
    if (!G.levels || !G.lv || G.made || G.levels.length < names.length || G.levels.length > 60) continue;
    const plain = levelsFor(G, names);
    if (plain) return { G, at: plain };
    const head = low(sayCol(t, G.name)),
      n = names.map((q) => {
        const m = new RegExp(`^(?:${head.replace(/[^a-z ]/g, "")}|no\\.?|#)?\\s*([\\w.]+)\\b`, "i").exec(q)?.[1];
        return m ? G.levels!.findIndex((l) => l.toLowerCase() === m.toLowerCase()) : -1;
      });
    if (
      /[a-z]/.test(head) &&
      n.every((k) => k >= 0) &&
      new Set(n).size === n.length &&
      names.every((q) => q.toLowerCase().startsWith(head) || G.levels!.includes(q))
    )
      return { G, at: n };
  }
  return null;
}

type Way = {
  t: Table;
  G: Col;
  X: Col;
  Y: Col;
  at: number[];
  names: string[];
  r: Runs;
  stat: Stat;
  dp?: number;
  picks?: number[];
  called?: string[];
  line?: { v: number; name: string; on: "x" | "y" };
};
function put(w: Way, p: Told & { strong: string[] }, words: { y?: string; x?: string; row?: string; notes?: string[] }, text: string): Made {
  const { r, X, Y } = w,
    off = (w.stat === "span" ? (r.ends ?? []) : []).flatMap((e, k) => (e === null ? [] : [{ k, e }])),
    n = r.is.map((l) => l.length),
    flat = r.is.flat(),
    xdp = r.steps
      ? 0
      : r.elapsed
        ? [...r.x.flat(), ...off.map((o) => o.e)].every((v) => Number.isInteger(v))
          ? 0
          : 2
        : X.type === "date"
          ? 6
          : X.dp,
    row = w.t.rowName && !/^(?:row|name|reading)$/i.test(w.t.rowName) && w.t.rowName !== low(sayCol(w.t, w.G.name)) ? low(w.t.rowName) : "reading";
  const data = {
      rows: flat.length + off.length,
      cols: [
        groups("name", [...w.names.flatMap((q, k) => Array.from({ length: n[k]! }, () => q)), ...off.map((o) => w.names[o.k]!)], w.names),
        made("x", [...r.x.flat(), ...off.map((o) => o.e)], xdp, r.elapsed ?? X.unit),
        made("y", [...flat.map((i) => Y.num![i]!), ...off.map(() => null)], Y.dp, Y.unit),
      ],
    },
    date1 = !r.elapsed && X.type === "date";
  const names = {
      name: cap(sayCol(w.t, w.G.name)),
      x: words.x ?? (r.elapsed ? "Time since the start" : cap(sayCol(w.t, X.name))),
      y: words.y ?? cap(sayCol(w.t, Y.name)),
      row,
      rows: plural(row, 2),
    },
    q: Raw = {
      t: w.t,
      data,
      names,
      y: ["y"],
      notes: (words.notes ?? []).filter((q1) => /left out/.test(q1)),
      set: {
        as: r.up ? (w.picks?.length ? "steps" : "run") : "cloud",
        stat: r.up ? w.stat : "none",
        ...(w.dp !== undefined ? { dp: w.dp } : {}),
        ...(r.steps ? { steps: r.steps } : {}),
        ...(date1 ? { grain: dateShow(r.x.flat()) } : {}),
        ...(w.picks?.length ? { picks: w.picks, called: w.called ?? [] } : {}),
        ...(w.line ? { line: w.line.v, lineName: w.line.name, lineOn: w.line.on } : {}),
      },
    };
  return finish(panels, q, p, text);
}
const told = (p: Copied, names: string[]): Told => ({
  title: p.title,
  strong: about(names, p.title, p.strong),
  ...(p.note ? { note: p.note } : {}),
  measure: p.measure,
  rowIs: p.rowIs,
  rowsAre: p.rowsAre,
  ...(p.tested ? { tested: p.tested } : {}),
});

/** One number for each group, and each is what its own run came to. */
function came(p: Copied, paper: Paper): Made | null {
  const one = p.rows.every((r) => r.cells.length === 1)
    ? p.rows
    : p.rows.length === 1
      ? p.across.map((a, j) => ({ name: a.name, cells: [p.rows[0]!.cells[j] ?? null] }))
      : null;
  if (!one || one.length < 3 || one.length > MOST || one.some((r) => !r.cells[0])) return null;
  const words = `${p.measure} ${p.title}`;
  for (const t of paper.m.tables) {
    if (t.n < one.length * 4) continue;
    const q = groupsFor(
      t,
      one.map((r) => r.name),
    );
    if (!q) continue;
    for (const X of alongs(t)) {
      if (X === q.G) continue;
      const Ys = measured(t, words, [X, q.G], (y) => along(t, q.G, X, y, q.at));
      for (const Y of Ys) {
        const r = along(t, q.G, X, Y, q.at);
        if (!r?.up) continue;
        for (const s of ["span", "last", "max", "min", "change", "mean"] as const) {
          if (
            (s === "span" && r.steps) ||
            ((s === "mean" || !(X.type === "date" || RUNS.test(`${X.name} ${X.say ?? ""}`))) &&
              !runs(r, Y)) /* An average over marks in no order is shown better by where the marks lie. */
          )
            continue;
          const ok = one.every((row, k) => {
            const v = statOf(
              { x: r.x[k]!, y: r.is[k]!.map((i) => Y.num![i]!), ...(r.ends?.[k] !== null && r.ends?.[k] !== undefined ? { end: r.ends[k]! } : {}) },
              s,
            );
            return same(row.cells[0], v);
          });
          if (!ok) continue;
          const L = p.limit?.on === "values" && !p.limit.loose ? p.limit : undefined;
          return put(
            {
              t,
              ...q,
              X,
              Y,
              names: one.map((x) => x.name),
              r,
              stat: s,
              dp: Math.max(...one.map((x) => x.cells[0]!.dp)),
              ...(L ? { line: { v: L.v, name: L.name, on: s === "span" ? "x" : "y" } } : {}),
            },
            told(
              p,
              one.map((x) => x.name),
            ),
            { ...(s !== "span" && p.measure ? { y: cap(p.measure) } : {}) },
            paper.text,
          );
        }
      }
    }
  }
  return null;
}
/** The copied numbers are a few steps of a run the file has whole: January and July of twelve months, for each of four towns. */
function steps(p: Copied, paper: Paper): Made | null {
  if (p.rows.length < 1 || (p.across.length < 3 && p.rows.length < 3)) return null;
  for (const q of [
    p,
    {
      ...p,
      across: p.rows.map((r) => ({ name: r.name })),
      rows: p.across.map((c, j) => ({ name: c.name, cells: p.rows.map((r) => r.cells[j] ?? null) })),
    },
  ]) {
    const names = q.rows.map((r) => r.name),
      at = q.across.map((a) => a.name);
    if (names.length < 3 || names.length > MOST || at.length > 4 || at.some((x) => !x)) continue;
    for (const t of paper.m.tables)
      for (const X of alongs(t)) {
        if (!X.levels || !X.lv || X.levels.length < 6 || X.levels.length < at.length * 2.5) continue;
        const S = levelsFor(X, at);
        if (!S) continue;
        for (const G of t.cols) {
          if (!G.levels || !G.lv || G === X) continue;
          const K = levelsFor(G, names);
          if (!K) continue;
          for (const Y of t.cols.filter((c) => c.type === "number" && c.num)) {
            const r = along(t, G, X, Y, K, 6);
            if (!r?.up || !r.steps) continue;
            const ok = q.rows.every((row, k) =>
              row.cells.every((c, j) => {
                const i = r.is[k]!.find((x) => X.lv![x] === S[j]);
                return !c || (i !== undefined && same(c, Y.num![i]!));
              }),
            );
            if (!ok) continue;
            // A run along steps stands at the step's own place, whatever number the file gives it.
            r.x = r.is.map((l) => l.map((i) => X.lv![i]!));
            const strong = about(at, p.title, p.strong),
              first = S.filter((_, j) => strong.includes(at[j]!)),
              order = first.length ? [...first, ...S.filter((k) => !first.includes(k))] : S;
            return put(
              {
                t,
                G,
                X,
                Y,
                at: K,
                names,
                r,
                stat: "none",
                dp: Math.max(...q.rows.flatMap((x) => x.cells.map((c) => c?.dp ?? 0))),
                picks: order,
                called: order.map((k) => at[S.indexOf(k)]!),
              },
              { ...told(p, names), strong: [] },
              {
                ...(p.measure
                  ? {
                      y: cap(
                        p.measure.replace(
                          new RegExp(`,? (?:in|for|of|during) ${at.map((x) => x.replace(/[^\w ]/g, "")).join("(?: and |, ?| or )")}$`, "i"),
                          "",
                        ),
                      ),
                    }
                  : {}),
              },
              paper.text,
            );
          }
        }
      }
  }
  return null;
}
/** "About half the readings passed the limit" is a count of readings, and no line shows a count: means.ts makes a whole of it (M11). */
const COUNTS =
  /\b(?:half|most|a third|a quarter|two thirds|three quarters|few|hardly any|\d+(?:\.\d+)? ?%|\d+ (?:of|out of|in) (?:the |all )?\d+)\s+(?:of\s+)?(?:the\s+|all\s+|its\s+)?[a-z]/i;
/** Lines too many to tell apart in one picture. The engine names at most five beside their ends. */
function many(p: Copied, paper: Paper): Made | null {
  if (
    p.kind !== "lines" ||
    p.rows.length < 6 ||
    p.rows.length > MOST ||
    p.across.length < 4 ||
    p.rows.some((r) => r.cells.filter(Boolean).length < 3)
  )
    return null;
  if (
    !p.title /* The rows already stand under words of their own, and these are the same numbers. */ ||
    (p.limit?.on === "values" && COUNTS.test(p.title))
  )
    return null;
  const named1 = about(
    p.rows.map((r) => r.name),
    p.title,
    p.strong,
  );
  if (named1.length && named1.length < 3) return null; // One line dark among the grey ones says it larger in one picture.
  const place = p.across.map((a, j) => a.at ?? j),
    names = p.rows.map((r) => r.name),
    dated =
      p.across.every((a) => a.at !== undefined && Number.isInteger(a.at)) &&
      place.every((v, j) => !j || v > place[j - 1]!) &&
      place.at(-1)! - place[0]! < 200,
    from = dated ? place[0]! : 0,
    cells = p.rows.flatMap((r, k) => r.cells.flatMap((c, j) => (c ? [{ k, x: dated ? place[j]! : j, v: c.v }] : []))),
    dp = Math.max(...p.rows.flatMap((r) => r.cells.map((c) => c?.dp ?? 0))),
    t = {
      id: "copied",
      from: p.from,
      notes: [],
    } as unknown as Table; /* The copied numbers stand by themselves: finish asks a table for its name and where it came from. */
  return finish(
    panels,
    {
      t,
      data: {
        rows: cells.length,
        cols: [
          groups(
            "name",
            cells.map((c) => names[c.k]!),
            names,
          ),
          made(
            "x",
            cells.map((c) => c.x - from),
            0,
          ),
          made(
            "y",
            cells.map((c) => c.v),
            dp,
            p.unit,
          ),
        ],
      },
      names: { name: cap(p.rowIs || "Group"), x: cap(p.acrossName || ""), y: cap(p.measure), row: "figure", rows: "figures" },
      y: ["y"],
      set: {
        as: "run",
        stat: "last",
        dp,
        steps: Array.from(
          { length: (dated ? place.at(-1)! - from : p.across.length - 1) + 1 },
          (_, i) => p.across[dated ? place.indexOf(i + from) : i]?.name ?? "",
        ),
        ...(p.limit?.on === "values" && !p.limit.loose ? { line: p.limit.v, lineName: p.limit.name, lineOn: "y" } : {}),
      },
    },
    told(p, names),
    paper.text,
  );
}

/* ---------------- drawing ---------------- */

const cut = (l: number[], most: number): number[] =>
  l.length <= most ? l : Array.from({ length: most }, (_, k) => l[Math.round((k * (l.length - 1)) / (most - 1))]!);
const lineOf = (q: P, X: (v: number) => number, Y: (v: number) => number, most = 400, gap = Infinity): string =>
  cut(
    q.is.map((_, k) => k),
    most,
  )
    .map(
      (k, n, all) =>
        `${(n && q.x[k]! - q.x[all[n - 1]!]! <= gap) || q.is.length > most /* thinned */ ? "L" : "M"}${r1(X(q.x[k]!))} ${r1(Y(q.y[k]!))}`,
    )
    .join("");
function ends(g: Graph, Q: P[]): { x: [number, number]; y: [number, number] } {
  const X = Q.flatMap((q) => (q.end === undefined ? q.x : [...q.x, q.end])),
    Y = Q.flatMap((q) => q.y),
    l = g.r.set?.line,
    on = set<string>(g, "lineOn", ""),
    min = (v: number[]) => v.reduce((a, b) => Math.min(a, b), Infinity),
    max = (v: number[]) => v.reduce((a, b) => Math.max(a, b), -Infinity);
  if (typeof l === "number") (on === "x" ? X : Y).push(l);
  const lo = min(Y),
    hi = max(Y),
    y = nice(lo > 0 && lo < hi * 0.5 ? 0 : lo, hi, 4);
  return { x: [min(X), max(X)], y };
}
/** Along named steps a line breaks where a step it should have is missing. */
const gapOf = (g: Graph): number => {
  if (!stepsOf(g).length) return Infinity;
  const d = partsOf(g)
    .flatMap((q) => q.x.slice(1).map((x, k) => x - q.x[k]!))
    .sort((a, b) => a - b);
  return d[Math.floor(d.length / 2)] ?? Infinity;
};
/** The dots of a cloud, or a line with its own dots where it has few enough places to show them. */
function own(
  s: Scene,
  g: Graph,
  q: P,
  X: (v: number) => number,
  Y: (v: number) => number,
  strong: boolean,
  marks: Mk[],
  rad: number,
  foot = 0,
): void {
  const shade = strong ? ("strong" as const) : ("soft" as const),
    pts = q.is.map((i, k) => ({ x: X(q.x[k]!), y: Y(q.y[k]!), k: i, shade })),
    layer = strong ? ("finding" as const) : ("marks" as const),
    xy = (l: typeof pts) => l.map((p): [number, number] => [p.x, p.y]);
  if (as(g) === "cloud") {
    s.marks(layer, shade, xy(pts), rad, { halo: false });
    marks.push(...pts);
    return;
  }
  fine(s, layer, shade, lineOf(q, X, Y, 400, gapOf(g)), strong ? 2.2 : 1.8);
  if (as(g) === "steps") {
    const pk = picks(g);
    s.marks("marks", "soft", xy(pts.filter((_, k) => pk.indexOf(q.x[k]!) > 0)), rad * 1.05, { halo: false });
    s.marks("finding", "strong", xy(pts.filter((_, k) => q.x[k] === pk[0])), rad * 1.5, { halo: true });
    marks.push(...pts.map((p, k) => (q.x[k] === pk[0] ? { ...p, shade: "strong" as const } : { ...p, shade: "soft" as const })));
    return;
  }
  // How long a run lasted is read off the scale along the foot, so its end is dropped there.
  if (stat(g) === "span") {
    const x = X(q.end ?? q.x.at(-1)!),
      end = pts.at(-1)!;
    fine(s, layer, shade, `M${r1(x)} ${r1(end.y)}V${r1(foot)}`, 1.1);
    s.marks(layer, shade, [[x, foot]], rad * 1.25, { halo: true });
    marks.push(
      ...cut(
        pts.map((_, k) => k),
        12,
      )
        .map((k) => pts[k]!)
        .filter((p) => p !== end),
      { ...end, x, y: foot },
    );
    return;
  }
  const last = stat(g) === "max" || stat(g) === "min" ? pts[q.y.indexOf(statOf(q, stat(g)))]! : pts.at(-1)!;
  if (pts.length <= 14) s.marks(layer, shade, xy(pts.filter((p) => p !== last)), rad * 0.72, { halo: false });
  s.marks(layer, shade, [[last.x, last.y]], rad * 1.25, { halo: true });
  marks.push(
    ...(pts.length <= 14
      ? pts
      : [
          ...cut(
            pts.map((_, k) => k),
            12,
          )
            .map((k) => pts[k]!)
            .filter((p) => p !== last),
          last,
        ]),
  );
}
function draw(s: Scene, g: Graph): void {
  const Q = partsOf(g),
    z = s.tag,
    big = s.phone ? 17 : 19,
    n = Q.length;
  if (!n) {
    s.h = 60;
    return;
  }
  const cols = s.phone ? 2 : n <= 3 ? n : n === 4 ? 4 : n <= 6 || n === 9 ? 3 : 4,
    rowsN = Math.ceil(n / cols),
    E = ends(g, Q),
    u = unitOf(g),
    sign = u && /^[£$€%°]/.test(u) ? u : undefined,
    ts = ticks(E.y[0], E.y[1], s.phone || rowsN > 2 ? 2 : 3),
    tick = (t: { v: number; text: string }) => (sign ? say(t.v, (t.text.split(".")[1] ?? "").length, sign) : t.text),
    left = Math.ceil(Math.max(...ts.map((t) => s.m(tick(t), z, "r")))) + 10,
    GAP = s.phone ? 16 : 22,
    W = (s.w - EDGE - left - GAP * (cols - 1)) / cols,
    H = s.phone ? 74 : rowsN > 2 ? 78 : rowsN === 2 ? 104 : 136,
    strongs = g.r.strongs ?? [],
    rad = s.phone ? 2.7 : 3.2,
    marks: Mk[] = [],
    first: number[] = [];
  const gap = gapOf(g),
    st = stat(g),
    pk = picks(g),
    steps1 = stepsOf(g),
    numbered = as(g) !== "cloud" && (st !== "none" || pk.length > 0),
    nameRows = Q.map((q) => fitRows(s, q.name, W, "b", 2)),
    rowNames = Array.from({ length: rowsN }, (_, r) => Math.max(...nameRows.slice(r * cols, r * cols + cols).map((l) => l.length)));
  const head = wrap(g.headed(g.name("y"), u), s.w - 8, z, "r", s.m);
  s.write(
    "ground",
    head.map((text) => ({ text, size: z, tone: "muted" as const })),
    0,
    0,
  );
  let y0 = head.length * z * LEAD + 10;
  const lineAt = g.r.set?.line,
    lineOn = set<string>(g, "lineOn", "");
  for (let r = 0; r < rowsN; r++) {
    const nameH = rowNames[r]! * z * LEAD,
      top = y0 + nameH + (numbered ? big * LEAD + 2 : 6),
      foot = top + H,
      Y = scale(E.y[0], E.y[1], foot, top + 5);
    for (const t of ts) s.write("ground", [{ text: tick(t), size: z, tone: "muted", tick: true }], left - 8, Y(t.v) - (z * LEAD) / 2, "end");
    for (let c = 0; c < cols && r * cols + c < n; c++) {
      const k = r * cols + c,
        q = Q[k]!,
        x0 = left + c * (W + GAP),
        x1 = x0 + W,
        pad = as(g) === "cloud" || steps1.length ? 6 : 1,
        X = scale(E.x[0], E.x[1], x0 + pad, x1 - 6),
        strong = strongs.length ? strongs.includes(q.name) : true;
      for (const t of ts) s.line("ground", `M${r1(x0)} ${r1(Y(t.v))}H${r1(x1)}`, "gx-grid");
      // Everybody else, pale: what this one is to be read against.
      if (as(g) === "cloud") {
        const all = Q.filter((o) => o !== q).flatMap((o) =>
          cut(
            o.is.map((_, i) => i),
            Math.max(8, Math.floor(700 / n)),
          ).map((i): [number, number] => [X(o.x[i]!), Y(o.y[i]!)]),
        );
        s.marks("marks", "quiet", all, rad * 0.62, { halo: false });
      } else
        fine(
          s,
          "ground",
          "quiet",
          Q.filter((o) => o !== q)
            .map((o) => lineOf(o, X, Y, 60, gap))
            .join(""),
          1,
        );
      own(s, g, q, X, Y, strong, marks, rad, foot);
      s.write(
        "groups>marks",
        nameRows[k]!.map((text) => ({ text, weight: "b" as const })),
        x0,
        y0 + nameH - nameRows[k]!.length * z * LEAD,
        "start",
      );
      if (numbered) {
        const v =
          st !== "none"
            ? valueSaid(g, q)
            : (() => {
                const i = q.x.indexOf(pk[0]!);
                return i < 0 ? "" : say(q.y[i]!, statDp(g), u);
              })();
        if (v) {
          const b = s.write(strong ? "finding>groups" : "groups", [{ text: v, size: big, weight: "f" }], x0, y0 + nameH, "start");
          const tail =
            k === 0 && !g.brief
              ? pk.length
                ? `in ${stepName(g, pk[0]!)}`
                : st === "max"
                  ? "highest"
                  : st === "min"
                    ? "lowest"
                    : st === "mean"
                      ? "average"
                      : st === "last"
                        ? "at the end"
                        : ""
              : "";
          if (tail && b.w + 8 + s.m(tail, z, "r") < W)
            s.write("groups", [{ text: tail, tone: "muted" }], x0 + b.w + 6, y0 + nameH + big * 0.66 - z * 0.62, "start");
        }
      }
      if (st !== "none" || !pk.length) first.push(...(strong ? [q.is.at(-1)!] : []));
      else first.push(...q.is.filter((_, i) => q.x[i] === pk[0]));
      if (typeof lineAt === "number") {
        if (lineOn === "x") upright(s, "guides", X(lineAt), top - 2, foot, "gx-guide gx-axis");
        else s.line("guides", `M${r1(x0)} ${r1(Y(lineAt))}H${r1(x1)}`, "gx-guide gx-axis");
      }
      s.line("ground", `M${r1(x0)} ${r1(foot)}H${r1(x1)}`, "gx-axis");
      // The ends of the run are named under the last picture of each column, and the line's own place between them where there is room.
      if (k + cols >= n) {
        const yr = yearOf(g),
          bare = (q2: string) => (yr ? q2.replace(` ${yr}`, "") : q2),
          a = bare(xSaid(g, E.x[0])),
          whole = steps1.length > 0 || !!g.r.set?.grain || new Set(q.x).size <= 14,
          t1 = ticks(E.x[0], E.x[1], 3).at(-1)!,
          b = whole ? bare(xSaid(g, E.x[1])) : t1.text,
          at = whole ? E.x[1] : t1.v,
          wa = s.m(a, z, "r"),
          wb = s.m(b, z, "r"),
          say1 = (text: string, x: number, how: "start" | "middle" | "end") =>
            s.write("ground", [{ text, size: z, tone: "muted", tick: true }], x, foot + 6, how);
        const mid =
          pk.length && steps1.length
            ? pk.map((v, j) => ({ v, text: steps1[v] ?? "", quiet: j > 0 }))
            : typeof lineAt === "number" && lineOn === "x"
              ? [{ v: lineAt, text: number(lineAt, 0), quiet: false }]
              : [];
        const taken: [number, number][] = [];
        for (const m of mid) {
          const w = s.m(m.text, z, "b") / 2,
            x = Math.max(x0 + w, Math.min(x1 - w, X(m.v)));
          if (taken.some(([p, q1]) => x + w > p && x - w < q1)) continue;
          s.write(
            m.v === lineAt ? "guides" : "guides>marks",
            [{ text: m.text, size: z, ...(m.quiet ? { tone: "muted" as const } : { weight: "b" as const }), tick: true }],
            x,
            foot + 6,
            "middle",
          );
          taken.push([x - w - 6, x + w + 6]);
        }
        const free = (l: number, h: number) => taken.every(([p, q1]) => h < p || l > q1),
          bx = Math.min(x1, X(at) + wb / 2);
        if (a && free(x0, x0 + wa)) {
          say1(a, x0, "start");
          taken.push([x0, x0 + wa + 8]);
        }
        if (b && a !== b && free(bx - wb, bx)) say1(b, bx, "end");
      }
    }
    y0 = foot + (r === rowsN - 1 ? 0 : s.phone ? 22 : 26);
    if (r < rowsN - 1 && n < (r + 2) * cols) y0 += z * 0.4;
  }
  const under1 = y0 + 6 + z * LEAD,
    says = [
      g.r.set?.grain
        ? yearOf(g)
        : steps1.length && (!g.name("x") || steps1.every((q) => /^[A-Za-z]/.test(q)))
          ? ""
          : g.headed(g.name("x"), g.col("x")?.unit),
      typeof lineAt === "number"
        ? `${cap(set<string>(g, "lineName", "Line"))}${/\d/.test(set<string>(g, "lineName", "")) ? "" : `, ${say(lineAt, needs(lineAt), lineOn === "x" ? g.col("x")?.unit : u)}`}`
        : "",
    ].filter(Boolean);
  let end = under1;
  if (says[0]) {
    const l = wrap(says[0]!, s.w - 8, z, "r", s.m);
    s.write(
      "ground",
      l.map((text) => ({ text, size: z, tone: "muted" as const })),
      s.w - EDGE,
      under1,
      "end",
    );
    end += l.length * z * LEAD;
  }
  if (says[1]) {
    const w = s.m(says[1]!, z, "r") + 24 + left,
      same1 = s.m(says[0] ?? "", z, "r") + w + 20 < s.w,
      y = same1 ? under1 : end;
    s.line("guides", `M${r1(left)} ${r1(y + z * 0.62)}h16`, "gx-guide gx-axis");
    s.write("guides", [{ text: says[1]! }], left + 22, y, "start");
    end = Math.max(end, y + z * LEAD);
  }
  s.h = end + 2;
  const shown = new Set(first);
  answers(s, panels, g, marks, [...shown]);
}

function spoken(g: Graph): string {
  const Q = partsOf(g),
    pk = picks(g);
  if (as(g) === "cloud") return `${Q.map((q) => `${q.name}, average ${say(mean(q.y), dpOf(g), unitOf(g))} from ${q.is.length}`).join("; ")}.`;
  if (pk.length)
    return `${pk
      .map(
        (k) =>
          `${stepName(g, k)}: ${Q.flatMap((q) => {
            const i = q.x.indexOf(k);
            return i < 0 ? [] : [`${q.name} ${say(q.y[i]!, statDp(g), unitOf(g))}`];
          }).join(", ")}`,
      )
      .join(". ")}.`;
  const st = stat(g) === "none" ? ("last" as Stat) : stat(g);
  return `${Q.map((q) => `${q.name}, ${valueSaid(g, q, st)}`).join("; ")}.`;
}
export const panels: Form = {
  id: "panels",
  offers(t) {
    const out: Offer[] = [];
    for (const G of t.cols) {
      if (out.length) break;
      if (G.made || !G.levels || !G.lv || (G.num && G.type !== "group") || G.levels.length < 4 || G.levels.length > MOST || t.n < G.levels.length * 5)
        continue;
      for (const X of alongs(t)) {
        if (X === G || out.length) continue;
        const at = G.levels.map((_, k) => k),
          Y = measured(t, "", [X, G], (y) => along(t, G, X, y, at, 5))[0],
          r = Y && along(t, G, X, Y, at, 5);
        if (!r || !(r.up ? runs(r, Y!) : X.type !== "date" && X.levels?.length !== 0 && shared(r))) continue;
        out.push({
          form: "panels",
          table: t.id,
          parts: { name: G.name, x: X.name, y: Y!.name },
          set: { stat: "last" },
          says: `${low(sayCol(t, Y!.name))} along ${low(sayCol(t, X.name))}, a small picture for each ${low(sayCol(t, G.name))}`,
        });
      }
    }
    return out;
  },
  fromFile(o, tell, m) {
    const t = m.tables.find((q) => q.id === o.table),
      G = t && colOf(t, o.parts.name),
      X = t && colOf(t, o.parts.x),
      Y = t && colOf(t, o.parts.y);
    if (!t || !G?.levels || !X?.num || !Y?.num) return { miss: "the columns aren't there" };
    const at = G.levels.map((_, k) => k),
      r = along(t, G, X, Y, at);
    if (!r) return { miss: "a group has too few readings" };
    if (r.steps) r.x = r.is.map((l) => l.map((i) => X.lv![i]!));
    return put(
      { t, G, X, Y, at, names: G.levels, r, stat: "last" },
      { ...tell, strong: about(G.levels, tell.title, tell.strong) },
      { notes: t.notes },
      m.text,
    );
  },
  fromCopied: (p, paper) => (["cloud", "dates", "whole"].includes(p.kind) ? null : (came(p, paper) ?? steps(p, paper) ?? many(p, paper))),
  facts(g) {
    const Q = partsOf(g),
      st = stat(g),
      rows = g.r.names.rows ?? "readings",
      pk = picks(g),
      S = stepsOf(g),
      u = unitOf(g),
      dp = dpOf(g),
      order = [st, "last", "max", "min", "change", "mean"].filter((q, i, l) => q !== "none" && l.indexOf(q) === i) as Stat[];
    if (as(g) === "cloud")
      return [
        ...Q.map((q) => ({ key: `mean:${q.name}`, value: mean(q.y), dp: dp + 1, unit: u, says: `average ${plainly(q.name)}` })),
        { key: "groups", value: Q.length, dp: 0, says: low(g.name("name")) },
        { key: "n", value: readings(g), dp: 0, says: `${rows} in all` },
      ];
    return [
      ...pk.flatMap((k) =>
        Q.flatMap((q) => {
          const i = q.x.indexOf(k);
          return i < 0 ? [] : [{ key: `at:${k}:${q.name}`, value: q.y[i]!, dp, unit: u, says: `${S[k] ?? ""} ${stepName(g, k)} ${plainly(q.name)}` }];
        }),
      ),
      ...order.flatMap((k) =>
        Q.map((q) => ({
          key: `${k}:${q.name}`,
          value: statOf(q, k),
          dp: k === "span" ? (g.col("x")?.dp ?? 0) : k === "mean" ? dp + 1 : dp,
          unit: k === "span" ? g.col("x")?.unit : u,
          says: `${SAID[k]} ${plainly(q.name)}`,
        })),
      ),
      { key: "groups", value: Q.length, dp: 0, says: `${low(g.name("name"))} ${plural(low(g.name("name")), 2)}` },
      { key: "n", value: readings(g), dp: 0, says: `${rows} in all` },
      ...(S.length || g.r.set?.grain
        ? S.flatMap((q, k) => (/^\d+$/.test(q) ? [{ key: `step:${k}`, value: Number(q), dp: 0, says: `${low(g.name("x"))} in by from since` }] : []))
        : Q[0]
          ? ends(g, Q).x.map((v, k) => ({
              key: `x${k}`,
              value: v,
              dp: g.col("x")?.dp ?? 0,
              unit: g.col("x")?.unit,
              says: `${low(g.name("x"))} after by from since`,
            }))
          : []),
      ...(typeof g.r.set?.line === "number"
        ? [
            ...(set<string>(g, "lineOn", "") === "x" && g.col("x")?.unit === "min"
              ? [{ key: "line:h", value: g.r.set.line / 60, dp: 1, unit: "h", says: "hours over past under limit target" }]
              : []),
            {
              key: "line",
              value: g.r.set.line,
              dp: 0,
              unit: set<string>(g, "lineOn", "") === "x" ? g.col("x")?.unit : u,
              says: `${set<string>(g, "lineName", "line")} over past under limit target`,
            },
          ]
        : []),
    ];
  },
  draw,
  tile(s, g) {
    const Q = partsOf(g),
      H = s.tall ?? s.w * 0.75;
    s.h = H;
    if (!Q.length) return;
    const n = Math.min(Q.length, s.w > 260 ? 12 : 6),
      cols = Q.length <= 4 ? 2 : 3,
      rowsN = Math.ceil(n / cols),
      GAP = 10,
      W = (s.w - 12 - GAP * (cols - 1)) / cols,
      h = (H - 12 - GAP * (rowsN - 1)) / rowsN,
      E = ends(g, Q),
      strongs = g.r.strongs ?? [],
      marks: Mk[] = [],
      first: number[] = [],
      pk0 = picks(g)[0];
    const room = Q.slice(0, n),
      named = Q.filter((q) => strongs.includes(q.name));
    if (named.length && !room.some((q) => named.includes(q))) room[n - 1] = named[0]!;
    room.forEach((q, k) => {
      const x0 = 6 + (k % cols) * (W + GAP),
        y0 = 6 + Math.floor(k / cols) * (h + GAP),
        X = scale(E.x[0], E.x[1], x0 + 2, x0 + W - 3),
        Y = scale(E.y[0], E.y[1], y0 + h - 2, y0 + 3),
        l = g.r.set?.line;
      if (as(g) !== "cloud")
        fine(
          s,
          "ground",
          "quiet",
          Q.filter((o) => o !== q)
            .map((o) => lineOf(o, X, Y, 24, gapOf(g)))
            .join(""),
          0.8,
        );
      else
        s.marks(
          "marks",
          "quiet",
          Q.filter((o) => o !== q).flatMap((o) =>
            cut(
              o.is.map((_, i) => i),
              8,
            ).map((i): [number, number] => [X(o.x[i]!), Y(o.y[i]!)]),
          ),
          1.2,
          { halo: false },
        );
      own(s, g, q, X, Y, strongs.length ? strongs.includes(q.name) : true, marks, 2.2, y0 + h);
      s.line("ground", `M${r1(x0)} ${r1(y0 + h)}H${r1(x0 + W)}`, "gx-axis");
      if (typeof l === "number")
        s.line(
          "guides",
          set<string>(g, "lineOn", "") === "x" ? `M${r1(X(l))} ${r1(y0)}V${r1(y0 + h)}` : `M${r1(x0)} ${r1(Y(l))}H${r1(x0 + W)}`,
          "gx-guide gx-axis",
        );
      first.push(...(pk0 !== undefined ? q.is.filter((_, i) => q.x[i] === pk0) : !strongs.length || strongs.includes(q.name) ? [q.is.at(-1)!] : []));
    });
    answers(s, panels, g, marks, first);
  },
  count(g, brief) {
    const n = partsOf(g).length,
      one = low(g.name("name"));
    return `${brief ? "" : `${number(readings(g))} ${g.r.names.rows ?? "readings"}, `}${brief ? "A" : "a"} picture for each of ${n} ${plural(one, n)}${brief ? "" : ", all on the same scales with the others pale behind"}.`;
  },
  speak(g) {
    const lim = g.r.set?.line,
      on = set<string>(g, "lineOn", ""),
      tail =
        typeof lim === "number"
          ? ` ${cap(set<string>(g, "lineName", "Line"))}: ${say(lim, needs(lim), on === "x" ? g.col("x")?.unit : unitOf(g))}.`
          : "";
    return spoken(g) + tail;
  },
  table(g) {
    const Q = partsOf(g),
      st = stat(g),
      S = stepsOf(g),
      xs = [...new Set(Q.flatMap((q) => q.x))].sort((a, b) => a - b),
      dp = Math.max(statDp(g), dpOf(g)),
      u = unitOf(g);
    if (as(g) !== "cloud" && xs.length <= 60)
      return {
        heads: [cap(g.name("x") || "Step"), ...Q.map((q) => q.name)],
        rows: [
          ...(st !== "none"
            ? [
                [
                  cap(
                    st === "span"
                      ? "how long"
                      : st === "last"
                        ? "at the end"
                        : st === "max"
                          ? "highest"
                          : st === "min"
                            ? "lowest"
                            : st === "mean"
                              ? "average"
                              : "change",
                  ),
                  ...Q.map((q) => valueSaid(g, q)),
                ],
              ]
            : []),
          ...xs.map((x) => [
            S.length ? (S[x] ?? "") : xSaid(g, x),
            ...Q.map((q) => {
              const i = q.x.indexOf(x);
              return i < 0 ? "" : say(q.y[i]!, picks(g).includes(x) ? statDp(g) : dpOf(g), u);
            }),
          ]),
        ],
      };
    void dp;
    const heads = [
      cap(g.name("name")),
      "Readings",
      ...(st !== "none" && as(g) !== "cloud" ? [cap(st === "span" ? "how long" : SAID[st].split(" ")[0]!)] : []),
      "First",
      "Last",
      "Lowest",
      "Highest",
      "Average",
    ];
    return {
      heads,
      rows: Q.map((q) => [
        q.name,
        number(q.is.length),
        ...(st !== "none" && as(g) !== "cloud" ? [valueSaid(g, q)] : []),
        say(q.y[0]!, dpOf(g), u),
        say(q.y.at(-1)!, dpOf(g), u),
        say(Math.min(...q.y), dpOf(g), u),
        say(Math.max(...q.y), dpOf(g), u),
        say(mean(q.y), dpOf(g), u),
      ]),
    };
  },
  press(g, k) {
    const Q = partsOf(g),
      q = Q.find((o) => o.is.includes(k)),
      i = q?.is.indexOf(k) ?? 0;
    return {
      title: q?.name ?? "",
      rows: q
        ? [
            { shade: "strong", text: `${g.name("y")} ${say(q.y[i]!, dpOf(g), unitOf(g))}` },
            {
              text: stepsOf(g).length
                ? xSaid(g, q.x[i]!)
                : g.r.set?.grain
                  ? xSaid(g, q.x[i]!)
                  : `${g.name("x")} ${say(q.x[i]!, g.col("x")?.dp ?? 0, g.col("x")?.unit)}`,
            },
            ...(stat(g) !== "none"
              ? [
                  {
                    text: `${valueSaid(g, q)} ${stat(g) === "span" ? "in all" : stat(g) === "last" ? "at the end" : stat(g) === "max" ? "at its highest" : stat(g) === "min" ? "at its lowest" : stat(g) === "mean" ? "on average" : "from first to last"}`,
                  },
                ]
              : []),
          ]
        : [],
    };
  },
  own(g) {
    const Q = partsOf(g),
      pk = picks(g),
      u = unitOf(g);
    if (!Q.length) return "Nothing to compare";
    if (pk.length) {
      const v = Q.flatMap((q) => {
        const i = q.x.indexOf(pk[0]!);
        return i < 0 ? [] : [q.y[i]!];
      });
      return v.length ? `${stepName(g, pk[0]!)} went from ${say(v[0]!, statDp(g), u)} to ${say(v.at(-1)!, statDp(g), u)}` : "Nothing to compare";
    }
    const st = (stat(g) === "none" ? "last" : stat(g)) as Stat,
      top = [...Q].sort((a, b) => statOf(b, st) - statOf(a, st))[0]!;
    if (as(g) === "cloud") {
      const t = [...Q].sort((a, b) => mean(b.y) - mean(a.y))[0]!;
      return `${t.name} had the highest average, ${say(mean(t.y), dpOf(g), u)}`;
    }
    return st === "span"
      ? `${short(top.name)} lasted longest, ${valueSaid(g, top, st)}`
      : `${short(top.name)} ${st === "last" ? "ended highest" : st === "change" ? "rose the most" : st === "mean" ? "had the highest average" : "went highest"}, at ${valueSaid(g, top, st)}`;
  },
  means(g) {
    return partsOf(g).length < 3 ? [{ rule: "M7", what: "too few groups to set side by side" }] : [];
  },
};
