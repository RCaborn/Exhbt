import { Clear, clockOf, clockTicks, nameLines, LONG } from "./along";
import { Graph } from "@/components/graphs/draw/scene";
import type { Recipe } from "../recipe";
import { PLOT_LIMITS } from "../limits";
import type { Col } from "../table";
import { date, day, month, type DateShow } from "@/components/graphs/draw/text";
import { isGap, parseDay } from "../num";
import {
  answers,
  around,
  beside,
  cap,
  cellNumber,
  colOf,
  dark as darkTwo,
  dateTicks,
  fine,
  finish,
  groups,
  has,
  kept,
  list,
  low,
  made,
  namer,
  namesOf,
  number,
  plural,
  r1,
  say,
  scale,
  set,
  short,
  span as spanned,
  squash,
  take,
  tickSize,
  titleOf,
  under,
  word,
  EDGE,
  LEAD,
} from "./kit";
import { copied } from "./stay";
import { BAND, CUT, END, START, timeAt, WHOLE } from "./two-ends";
import { ticks } from "@/components/graphs/draw/scale";
import type { Column, Form, Made, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Things with a start and an end: a plan against what happened, reigns, shifts, seasons, the coldest and the warmest a plant can stand. A row's marks run from its
 * start to its end, one dash for each day, week or year of it. With two sets the first is a thin line and the second the dashes under it.
 *
 * The picture's own columns are `a0` and `a1`, and `b0` and `b1` for a second set. `set.kind` says what they count in: "date" (days since 1970, the last one worked
 * too), "year", "month" (1 is January, 13 the January after), "clock" (hours from midnight, past 24 for a night) or "number". `set.plan` is true where the first set
 * is what was meant to happen, `set.until` is how far something not finished yet is known to have run, `set.week` that nothing falls on a weekend.
 */
type Kind = "date" | "year" | "month" | "clock" | "number";
type Row = {
  i: number;
  name: string;
  lane: number;
  a: [number, number];
  b?: [number, number];
  /** Started and with no end in the file. */ open: boolean;
  /** Planned, with nothing in the file for what happened. */ none: boolean;
};
const kindOf = (g: Graph): Kind => set<string>(g, "kind", "number") as Kind,
  two = (g: Graph) => !!g.col("b0"),
  planned = (g: Graph) => set(g, "plan", false),
  last1 = (g: Graph) => (kindOf(g) === "month" ? 1 : kindOf(g) !== "date" ? 0 : set<string>(g, "grain", "day") === "month" ? 30.4 : 1);
function rowsOf(g: Graph): Row[] {
  const [a0, a1, b0, b1] = ["a0", "a1", "b0", "b1"].map((n) => g.val(n)) as [
      (number | null)[],
      (number | null)[],
      (number | null)[],
      (number | null)[],
    ],
    said = set(g, "until", NaN),
    timed = /^(?:date|month|year)$/.test(kindOf(g)),
    until =
      Number.isFinite(said) || !two(g) || !timed ? said : Math.max(...[a0, a1, b0, b1].flatMap((v) => v.filter((x): x is number => x !== null))),
    lanes = new Map<string, number>(),
    names = Array.from({ length: g.n }, (_, i) => cap(word(g, "name", i)));
  const order = Array.from({ length: g.n }, (_, i) => i).filter((i) => a0[i] !== null && (a1[i] !== null || (!two(g) && Number.isFinite(until))));
  if (set(g, "sort", false)) order.sort((p, q) => a0[p]! - a0[q]! || (a1[p] ?? until) - (a1[q] ?? until));
  return order.map((i) => {
    const n = names[i]!;
    if (!lanes.has(n)) lanes.set(n, lanes.size);
    const B = two(g) && b0[i] !== null && b0[i] !== undefined && (b1[i] !== null || Number.isFinite(until));
    return {
      i,
      name: n,
      lane: lanes.get(n)!,
      a: [a0[i]!, a1[i] ?? Math.max(until, a0[i]! + (kindOf(g) === "year" ? 1 : 0))],
      ...(B ? { b: [b0[i]!, b1[i] ?? Math.max(until, b0[i]! + (kindOf(g) === "year" ? 1 : 0))] as [number, number] } : {}),
      open: two(g) ? B && (b1[i] === null || b1[i] === undefined) : a1[i] === null,
      none: two(g) && !B,
    };
  });
}
/** The rows the title names. The recipe keeps two of them, and a title that lists three or four by name is about them all. */
const dark = (g: Graph): number[] => {
  const two1 = darkTwo(g),
    t = ` ${titleOf(g)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")} `,
    by = (i: number) =>
      ` ${word(g, "name", i)
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()} `;
  if (two1.length < 2 || !two1.every((i) => t.includes(by(i)))) return two1;
  const all = Array.from({ length: g.n }, (_, i) => i).filter((i) => two1.includes(i) || (by(i).length > 4 && t.includes(by(i))));
  return all.length > 4 || all.length === g.n ? two1 : all;
};
/** One value the write-up holds every row against: "the heap's soil is pH 4.1", where the rows the title names are the ones that reach it and the others don't. */
const mark = (g: Graph): { v: number; dp: number; name: string } | null =>
  kindOf(g) === "number" && g.r.set && typeof g.r.set.mark === "number"
    ? { v: g.r.set.mark, dp: set(g, "markDp", 0), name: set<string>(g, "markName", "") }
    : null;
function markIn(g: Graph, text: string): { mark: number; markDp: number; markName?: string } | null {
  const R = rowsOf(g),
    hot = dark(g),
    t = titleOf(g),
    [lo, hi] = allOf(g, R);
  if (kindOf(g) !== "number" || two(g) || R.length < 3) return null;
  for (const m of text.matchAll(/(?<![\d.,\u2013-])(\d+(?:\.\d+)?)(?![\d%]|\.\d|,\d)/g)) {
    const v = Number(m[1]);
    if (v <= lo || v >= hi || R.some((r) => r.a.includes(v))) continue;
    const on = R.filter((r) => r.a[0] < v && r.a[1] > v);
    if (!on.length || on.length === R.length) continue;
    if (!(hot.length ? on.length === hot.length && on.every((r) => hot.includes(r.i)) : t.includes(m[1]!))) continue;
    const start = text.slice(Math.max(0, m.index - 60), m.index),
      name =
        /(?:^|[.;:\n]\s*|\b(?:and|but|because|since|as)\s)((?:The|Our|My|the|our|my)\s[\p{L}'\u2019 -]{3,24}?)\s(?:is|was|has|had|sits at|stood at|stands at|stays at)\s(?:an?\s)?(?:[\p{L}]+\s(?:of\s)?)?$/u.exec(
          start,
        )?.[1];
    return { mark: v, markDp: m[1]!.split(".")[1]?.length ?? 0, ...(name ? { markName: low(name).replace(/^(?:our|my) /, "the ") } : {}) };
  }
  return null;
}
/** The set a row's length is read from: what happened, where that is known. */
const main1 = (r: Row): [number, number] => r.b ?? r.a;
const weekday = (d: number): boolean => {
    const k = day(d).getUTCDay();
    return k > 0 && k < 6;
  },
  working = (a: number, b: number): number => {
    if (b < a) return -working(b, a);
    let n = 0;
    for (let d = Math.floor(a); d <= b && n < 20000; d++) if (weekday(d)) n++;
    return n;
  };
/** From one day to another in working days: from a Monday to the Monday after is five. */
const apart = (a: number, b: number): number => (b >= a ? working(a, b) - (weekday(a) ? 1 : 0) : -(working(b, a) - (weekday(b) ? 1 : 0)));
const UNIT: Record<Kind, string> = { date: "days", year: "years", month: "months", clock: "hours", number: "" };
const unitOf = (g: Graph): string => (kindOf(g) === "number" ? (g.col("a0")?.unit ?? "") : UNIT[kindOf(g)]),
  dpOf = (g: Graph) => Math.max(g.col("a0")?.dp ?? 0, g.col("a1")?.dp ?? 0);
/** How long, in the unit people would say it in. */
function long(g: Graph, n: number): { v: number; dp: number; unit: string } {
  const k = kindOf(g);
  if (k !== "date")
    return {
      v: n,
      dp: k === "clock" ? (n % 1 ? (Math.abs(n * 10 - Math.round(n * 10)) < 1e-6 ? 1 : 2) : 0) : k === "number" ? dpAt(g, n) : 0,
      unit: k === "number" ? unitOf(g) || set<string>(g, "in", "") : unitOf(g),
    };
  if (inWork(g)) return { v: n, dp: 0, unit: "working days" };
  const [v, unit] =
      n < 70 && show(g) === "day"
        ? [n, "days"]
        : n < 200 && show(g) === "day"
          ? [n / 7, "weeks"]
          : n < 1100
            ? [n / LONG.month!, "months"]
            : [n / LONG.year!, "years"],
    near = Math.abs(v - Math.round(v)) < 0.06;
  return { v, dp: unit === "years" && v < 20 && !near ? 1 : 0, unit };
}
const lengthSaid = (g: Graph, r: Row): string => longSaid(g, lenOf(g, r));
const longSaid = (g: Graph, n: number): string => {
  const q = long(g, n),
    v = number(q.v, q.dp);
  return kindOf(g) === "number" && unitOf(g)
    ? say(q.v, q.dp, q.unit)
    : !q.unit
      ? v
      : `${v} ${plural(q.unit.replace(/s$/, ""), Number(v.replace(/,/g, "")))}`;
};
const show = (g: Graph): DateShow => set<string>(g, "grain", "day") as DateShow,
  clock = (h: number): string => {
    const m = Math.round(h * 60) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  };
const dpAt = (g: Graph, ...v: number[]): number => {
  const d = dpOf(g);
  return /^[£$€]/.test(unitOf(g)) && v.some((x) => x % 1)
    ? d
    : Math.max(
        0,
        ...v.map((x) => {
          for (let k = 0; k < d; k++) if (Math.abs(x * 10 ** k - Math.round(x * 10 ** k)) < 1e-6) return k;
          return d;
        }),
      );
};
/** A row's length. Whole days are counted with the last one in, the way a job from Monday to Friday takes five, unless the title counted from one day to the other. */
const whole = (g: Graph): boolean => {
    const k = g.r.facts.map((f) => f.key ?? "");
    return (
      kindOf(g) === "month" ||
      set<string>(g, "grain", "") === "month" ||
      k.some((q) => q.startsWith("days:")) ||
      (set(g, "whole", false) && !k.some((q) => q.startsWith("long:")))
    );
  },
  lenOf = (g: Graph, r: Row, of = main1(r)): number => (inWork(g) ? working(of[0], of[1]) : of[1] - of[0] + (whole(g) ? last1(g) : 0));
/** Lengths are in working days where the title or the file counts in them. */
const inWork = (g: Graph): boolean => {
  const k = g.r.facts.map((f) => f.key ?? "");
  return kindOf(g) === "date" && (k.some((q) => q.startsWith("work:")) || (set(g, "work", false) && !k.some((q) => /^(?:long|days):/.test(q))));
};
const at1 = (g: Graph, v: number): string => {
  const k = kindOf(g);
  return k === "date"
    ? date(v, show(g))
    : k === "year"
      ? String(Math.round(v))
      : k === "month"
        ? month((((Math.round(v) - 1) % 12) + 12) % 12)
        : k === "clock"
          ? clock(v)
          : say(v, dpAt(g, v), unitOf(g));
};
/** "28 Oct to 8 Nov 2024": a year that both ends share is said once. */
function run(g: Graph, [a, b]: [number, number], open = false): string {
  const k = kindOf(g);
  if (k === "number")
    return dpAt(g, a) === dpAt(g, b) || /^[£$€]/.test(unitOf(g))
      ? spanned(a, b, dpAt(g, a, b), unitOf(g))
      : `${number(a, dpAt(g, a))} to ${say(b, dpAt(g, b), unitOf(g))}`;
  const x = at1(g, a),
    y = open ? "not finished" : at1(g, b);
  return open ? `${x}, ${y}` : `${/\s\d{4}$/.test(x) && x.slice(-4) === y.slice(-4) && k === "date" ? x.slice(0, -5) : x} to ${y}`;
}

/* ---------------- which tables fit ---------------- */

const LOW = /\b(?:min(?:imum)?|low(?:est|er)?|coldest|smallest|cheapest|from)\b/i,
  HIGH = /\b(?:max(?:imum)?|high(?:est)?|upper|hottest|warmest|largest|dearest|to)\b/i,
  SURE = /\b(?:c\.?i\.?|conf\w*|credible|interval|9\d(?:\.\d+)?\s?%|quartile|q[13])\b/i;
const PLAN =
    /\b(?:plan(?:ned)?|baseline|schedul(?:ed?)|target|forecast|expected|programmed?|due|estimated?|budget(?:ed)?|intended|original|proposed)\b/i,
  DONE = /\b(?:actual(?:ly)?|real|done|happened|as[\s-]built|achieved|outturn|as-run|observed)\b/i,
  LAST = /\b(?:duration|length|lasted|how long|time taken|days|weeks|months)\b/i;
const OPEN = /^(?:present|now|ongoing|current(?:ly)?|today|still\b.*|in progress|not (?:yet )?(?:finished|complete\w*)|to date|open|incumbent)$/i,
  plainHead = (s: string) => squash(s.replace(/_/g, " "));
const MONTHS = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?$/i,
  monthAt = (s: string): number | null => {
    const m = MONTHS.exec(s.trim())?.[1]?.toLowerCase();
    return m ? ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m) + 1 : null;
  };

/** One end of a span as code reads it, in the first way that fits every cell of the column. */
type Read = { kind: Kind; v: (number | null)[]; dp: number; unit?: string; grain?: string; /** Cells that say it is still going. */ open: boolean[] };
function readEnd(c: Col, rows: readonly number[]): Read | null {
  const raw = rows.map((i) => squash(c.raw[i] ?? "")),
    open = raw.map((r) => OPEN.test(r)),
    some = raw.map((r, k) => !open[k] && r !== "" && !isGap(r)),
    every = (f: (s: string, k: number) => number | null): (number | null)[] | null => {
      const v = raw.map((r, k) => (some[k] ? f(r, k) : null));
      return v.some((x) => x !== null) && v.every((x, k) => !some[k] || x !== null) ? v : null;
    };
  if (c.type === "date" && c.num) {
    const v = rows.map((i, k) => (some[k] && has(c, i) ? c.num![i]! : null));
    if (c.grain === "time" && v.every((x) => x === null || (x >= 10957 && x < 10959)))
      return { kind: "clock", v: v.map((x) => (x === null ? null : (x - 10957) * 24)), dp: 2, open };
    return c.grain === "year"
      ? { kind: "year", v: v.map((x) => (x === null ? null : day(x).getUTCFullYear())), dp: 0, open }
      : { kind: "date", v, dp: 0, grain: c.grain === "time" ? "day" : (c.grain ?? "day"), open };
  }
  const t = every(timeAt);
  if (t) return { kind: "clock", v: t, dp: 2, open };
  const m = every(monthAt);
  if (m) return { kind: "month", v: m, dp: 0, open };
  const y = every((s) =>
    /^(?:c\.?\s?)?\d{3,4}$/.test(s) && Number(s.replace(/\D/g, "")) >= 500 && Number(s.replace(/\D/g, "")) <= 2150
      ? Number(s.replace(/\D/g, ""))
      : null,
  );
  if (y && !c.unit) return { kind: "year", v: y, dp: 0, open };
  const d = every((s) => parseDay(s)?.d ?? null);
  if (d) return { kind: "date", v: d, dp: 0, grain: parseDay(raw.find((_, k) => some[k])!)!.grain, open };
  if (c.num && (c.type === "number" || (c.type === "order" && !c.levels)))
    return { kind: "number", v: rows.map((i) => (has(c, i) ? c.num![i]! : null)), dp: c.dp, ...(c.unit ? { unit: c.unit } : {}), open };
  const n = every((s) => cellNumber(s)?.v ?? null);
  return n ? { kind: "number", v: n, dp: 0, open } : null;
}

/** One column that holds both ends, "1702–1714", as two. */
function halves(c: Col): [Col, Col] | null {
  if ((c.num && c.type !== "order") || !WHOLE.test(plainHead(c.name)) || BAND.test(plainHead(c.name))) return null;
  const cut = c.raw.map((r) => {
    const m = CUT.exec(squash(r));
    return m ? [m[1] ?? m[3] ?? m[5] ?? m[7]!, (m[2] ?? m[4] ?? m[6] ?? m[8]!) + ""] : r && !isGap(r) ? null : ["", ""];
  });
  if (cut.some((x) => !x) || cut.filter((x) => x![0]).length < 3) return null;
  const make = (k: 0 | 1): Col =>
    ({
      ...c,
      name: `${c.name} ${k ? "end" : "start"}`,
      type: "label",
      raw: cut.map((x) => x![k]!),
      num: undefined,
      lv: undefined,
      levels: undefined,
    }) as Col;
  return [make(0), make(1)];
}
type Pair = { key: string; a: string; b?: string; /** A length to add to the start, and what it is in. */ dur?: string; both?: string };
type Found = { name: Col; pairs: Pair[]; kind: Kind; plan: boolean };
/** The columns that belong together, two by two: what is left of a heading without its "start" or "finish" says which set it is of. */
function pairsIn(t: Table): Found | null {
  const rows = kept(t);
  if (rows.length < 2 || rows.length > 400 || SURE.test(`${t.cols.map((c) => c.name).join(" ")} ${(t.over ?? []).join(" ")}`)) return null;
  const own = t.cols.filter((c) => !c.made && !c.errorOf),
    head = (c: Col) => plainHead(c.name).replace(/\s*[([][^)\]]*[)\]]/g, ""),
    key = (c: Col, re: RegExp) =>
      squash(
        head(c)
          .replace(re, " ")
          .replace(/\b(?:date|time|year|temp(?:erature)?|day)s?\b/gi, " "),
      ).toLowerCase();
  const name =
    namer(t) ??
    own.find((c) => (c.type === "label" || (c.type === "group" && !c.num)) && !START.test(head(c)) && !END.test(head(c)) && !halves(c)) ??
    null;
  if (!name) return null;
  const cs = own.filter((c) => c !== name && c.raw.length);
  const build = (S: RegExp, E: RegExp, ok: (r: Read) => boolean, alike = false): Pair[] => {
    const A = cs.filter((c) => S.test(head(c)) && !(E.test(head(c)) && !S.test(head(c).replace(E, "")))),
      B = cs.filter((c) => E.test(head(c)) && !A.includes(c)),
      out: Pair[] = [],
      used = new Set<Col>();
    for (const a of A) {
      const ka = key(a, S),
        b = B.find((q) => !used.has(q) && key(q, E) === ka) ?? (!alike && A.length === 1 && B.length === 1 ? B[0] : undefined);
      if (!b) {
        const L = cs.filter((c) => LAST.test(head(c)) && !!c.num && c !== a && !used.has(c)),
          q = L.find((c) => key(c, LAST) === ka) ?? (A.length === 1 && L.length === 1 ? L[0] : undefined),
          ra = q && readEnd(a, rows);
        if (q && ra?.kind === "date" && ra.grain === "day" && rows.every((i) => !has(q, i) || q.num![i]! >= 0)) {
          used.add(q);
          out.push({ key: ka, a: a.name, dur: q.name });
        }
        continue;
      }
      const x = readEnd(a, rows),
        y = readEnd(b, rows);
      if (!x || !y || x.kind !== y.kind || !ok(x)) continue;
      const bad = x.v.filter((v, k) => v !== null && y.v[k] !== null && y.v[k]! < v && x.kind !== "clock" && x.kind !== "month").length;
      if (bad > rows.length * 0.05) continue;
      used.add(b);
      out.push({ key: ka, a: a.name, b: b.name });
    }
    return out;
  };
  let P = build(START, END, (r) => r.kind !== "number");
  // "Plan st" and "Plan fin" are short for a start and a finish where there are days under both and the rest of the heading is the same. "Mill st" and "Back end" are two places.
  if (!P.length) P = build(/\b(?:strt|st|beg)\b/i, /\b(?:fin|fnsh|end)\b/i, (r) => r.kind === "date", true);
  if (!P.length) P = build(LOW, HIGH, (r) => r.kind === "number");
  if (!P.length) P = build(START, END, (r) => r.kind === "number" && cs.length <= 6);
  if (!P.length) {
    const c = cs.find((q) => {
      const h = halves(q);
      if (!h) return false;
      const [x, y] = [readEnd(h[0], rows), readEnd(h[1], rows)];
      return (
        !!x &&
        !!y &&
        x.kind === y.kind &&
        x.v.every((v, k) => v === null || y.v[k] === null || v <= y.v[k]! || x.kind === "clock" || x.kind === "month")
      );
    });
    if (c) P = [{ key: "", a: c.name, both: c.name }];
  }
  if (!P.length) return null;
  const k0 = P.map((p) => endsOf(t, p, rows)[0].kind),
    same = P.filter((_, i) => k0[i] === k0[0]),
    // "Pl st" beside "Act st" is the plan, and "pl" by itself is nothing.
    plan =
      same.find((p) => PLAN.test(p.key)) ??
      (same.some((p) => DONE.test(p.key) || /^act$/i.test(p.key)) ? same.find((p) => /^(?:pl|pln|plnd|sch|sched|tgt)$/i.test(p.key)) : undefined),
    done = same.find((p) => DONE.test(p.key)) ?? (plan ? same.find((p) => p !== plan) : undefined),
    use = plan && done ? [plan, done] : same.length === 2 ? same : same.slice(0, 1);
  return { name, pairs: use, kind: k0[0]!, plan: !!plan && !!done };
}
/** A set's two ends for the chosen rows. An end worked out of a length counts the first day as one of them. */
function endsOf(t: Table, p: Pair, rows: readonly number[]): [Read, Read] {
  if (p.both) {
    const h = halves(colOf(t, p.both)!)!;
    return [readEnd(h[0], rows)!, readEnd(h[1], rows)!];
  }
  const a = readEnd(colOf(t, p.a)!, rows)!;
  if (p.b) return [a, readEnd(colOf(t, p.b)!, rows)!];
  const c = colOf(t, p.dur!)!,
    h = plainHead(c.name),
    u = clockOf(h, c.unit) ?? "day",
    work = WORKING.test(h);
  return [
    a,
    {
      ...a,
      v: rows.map((i, k) => {
        const n = has(c, i) ? c.num![i]! : null,
          s = a.v[k];
        if (n === null || s === null || s === undefined) return null;
        if (!work) return s + Math.max(0, Math.round(n * (LONG[u] || 1)) - 1);
        let d = s,
          left = Math.round(n) - (weekday(s) ? 1 : 0);
        while (left > 0 && d - s < 9000) {
          d++;
          if (weekday(d)) left--;
        }
        return d;
      }),
    },
  ];
}
const WORKING = /\b(?:working|work|business|week)[\s_-]?days?\b/i;
const bothWays = (p: Pair): string => JSON.stringify(p);
function offers(t: Table): Offer[] {
  const f = pairsIn(t);
  if (!f) return [];
  const what = low(plainHead(f.name.name)),
    one = /^(?:name|item|row|id)$/i.test(what) ? "one" : what;
  const says = f.plan
    ? `each ${one}'s planned start and finish, over what happened`
    : f.pairs.length === 2
      ? `each ${one} from start to end, ${f.pairs.map((p) => p.key || "one set").join(" against ")}`
      : f.kind === "number"
        ? `each ${one} from its lowest to its highest`
        : `each ${one} from its start to its end`;
  return [
    {
      form: "spans",
      table: t.id,
      parts: { name: f.name.name },
      set: { kind: f.kind, pairs: f.pairs.map(bothWays), ...(f.plan ? { plan: true } : {}) },
      says,
    },
  ];
}

/* ---------------- taking the rows ---------------- */

const DATE =
  /\b(\d{1,2}(?:st|nd|rd|th)? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{4}|\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})\b/i;
/** How far a thing that isn't finished is known to have run: the day the file says it was brought up to, or the last date there is in it. */
function untilOf(t: Table, text: string, seen: number): { d: number; said: boolean } {
  const from = `${(t.over ?? []).join(" ")} ${t.caption ?? ""}`,
    a =
      DATE.exec(from)?.[1] ??
      new RegExp(`\\b(?:as of|as at|up to|updated(?: on)?|on site until|last visit\\w*(?: on)?)\\s${DATE.source}`, "i").exec(text)?.[1],
    d = a ? parseDay(a)?.d : undefined;
  return d !== undefined && d >= seen && d - seen < 400 ? { d, said: true } : { d: seen, said: false };
}
function start(o: Offer, told: Told, m: Material): Made {
  const t = m.tables.find((q) => q.id === o.table);
  if (!t) return { miss: "no such table" };
  const { pairs: raw, ...S0 } = { ...o.set } as Record<string, string | number | boolean | string[]>,
    S = S0 as NonNullable<Recipe["set"]>,
    P = (raw as string[]).map((p) => JSON.parse(p) as Pair),
    name = colOf(t, o.parts.name)!,
    text = m.wrote ?? m.text,
    notes: string[] = [],
    K = S.kind as Kind;
  const all = kept(t),
    E = P.map((p) => endsOf(t, p, all)),
    [A, B] = E,
    named = (i: number) => squash(name.raw[i] ?? ""),
    said = (rows: number[]) =>
      rows
        .slice(0, 4)
        .map((k) => cap(named(all[k]!)))
        .filter(Boolean);
  const wrap = (v: [Read, Read]) => {
    if (K === "clock") v[1].v = v[1].v.map((x, k) => (x !== null && v[0].v[k] !== null && x <= v[0].v[k]! ? x + 24 : x));
    if (K === "month") v[1].v = v[1].v.map((x, k) => (x !== null && v[0].v[k] !== null && x < v[0].v[k]! ? x + 12 : x));
  };
  E.forEach(wrap);
  const openA = E.length === 1 ? A![1].v.map((x, k) => x === null && A![0].v[k] !== null) : [],
    late = (r: Read[]) => Math.max(...r.flatMap((q) => q.v.filter((x): x is number => x !== null)));
  const turned = all.map((_, k) => k).filter((k) => E.some(([a, b]) => a.v[k] !== null && b.v[k] !== null && b.v[k]! < a.v[k]!)),
    ok = all
      .map((_, k) => k)
      .filter(
        (k) => !turned.includes(k) && named(all[k]!) && A![0].v[k] !== null && (A![1].v[k] !== null || (openA[k] && (K === "date" || K === "year"))),
      ),
    gone = all.map((_, k) => k).filter((k) => !ok.includes(k) && !turned.includes(k) && named(all[k]!));
  if (turned.length)
    notes.push(
      `${list(said(turned))} ${turned.length > 1 ? "end before they start" : "ends before it starts"} in the file, so ${turned.length > 1 ? "they aren't" : "it isn't"} drawn.`,
    );
  if (gone.length)
    notes.push(
      `${list(said(gone))} ${gone.length > 1 ? "have" : "has"} no start or no end in the file, so ${gone.length > 1 ? "they aren't" : "it isn't"} drawn.`,
    );
  const unfinished = E.at(-1)!,
    halfway = ok.filter((k) => unfinished[0].v[k] !== null && unfinished[1].v[k] === null);
  if (halfway.length && (K === "date" || K === "year")) {
    const u = K === "date" ? untilOf(t, text, late(E.flat())) : { d: late(E.flat()), said: false };
    S.until = u.d;
    notes.push(
      `${list(said(halfway))} ${halfway.length > 1 ? "have" : "has"} no end in the file, so ${halfway.length > 1 ? "their marks run" : "its marks run"} to ${K === "date" ? date(u.d, "day") : u.d}, ${u.said ? "the day the file was brought up to date" : `the last ${K === "date" ? "date" : "year"} in it`}.`,
    );
  }
  const grain = A![0].grain ?? "day";
  if (K === "date") {
    S.grain = grain;
    if (P.some((p) => p.dur)) S.whole = true;
    if (P.some((p) => p.dur && WORKING.test(p.dur))) S.work = true;
    const days = E.flat().flatMap((r) => ok.map((k) => r.v[k]).filter((x): x is number => x !== null && x !== undefined));
    if (
      grain === "day" &&
      days.length >= 10 &&
      days.every(weekday) &&
      !P.some((p) => /admi|discharg|arriv|depart|check|plant|sow|harvest|onset|opened|closed|born|died/i.test(`${p.a} ${p.b ?? ""}`))
    ) {
      S.week = true;
      S.whole = true;
    }
  }
  const starts = ok.map((k) => A![0].v[k]!),
    rises = starts.filter((v, i) => !i || v >= starts[i - 1]!).length;
  if (E.length === 1 && new Set(ok.map((k) => named(all[k]!))).size === ok.length && rises < starts.length * 0.8) {
    S.sort = true;
    notes.push(`The rows are in the order they ${K === "number" ? "begin along the scale" : "started"}.`);
  }
  const col = (n: string, r: Read): Column =>
      K === "date"
        ? { name: n, type: "date", v: ok.map((k) => r.v[k] ?? null) }
        : made(
            n,
            ok.map((k) => r.v[k] ?? null),
            r.dp,
            r.unit,
          ),
    rows = ok.map((k) => all[k]!),
    data = {
      rows: rows.length,
      cols: [groups("name", rows.map(named)), col("a0", A![0]), col("a1", A![1]), ...(B ? [col("b0", B[0]), col("b1", B[1])] : [])],
    };
  for (const c of t.cols
    .filter(
      (c) =>
        !c.made &&
        c !== name &&
        !P.some((p) => [p.a, p.b, p.dur, p.both].includes(c.name)) &&
        (c.type === "group" || c.type === "number" || (c.type === "label" && rows.length <= 60)),
    )
    .slice(0, 4))
    data.cols.push(...take(t, { [`x${data.cols.length}`]: c.name }, rows).cols.map((q) => q));
  const extra = Object.fromEntries(
    data.cols
      .slice(B ? 5 : 3)
      .map((q, j) => [
        q.name,
        t.cols.filter(
          (c) =>
            !c.made &&
            c !== name &&
            !P.some((p) => [p.a, p.b, p.dur, p.both].includes(c.name)) &&
            (c.type === "group" || c.type === "number" || (c.type === "label" && rows.length <= 60)),
        )[j]!.name,
      ]),
  );
  const headA = P[0]!,
    called = (p: Pair | undefined, plan: string, done: string, k: number) => (S.plan ? (k ? done : plan) : cap(p?.key || (k ? "Second" : "First"))),
    names: Record<string, string> = {
      name: cap(plainHead(name.name)),
      a: called(P[0], "Planned", "Actual", 0),
      ...(B ? { b: called(P[1], "Planned", "Actual", 1) } : {}),
      a0: cap(plainHead(headA.a)),
      a1: cap(plainHead(headA.b ?? headA.dur ?? headA.a)),
      ...namesOf(t, extra),
      row: told.rowIs || t.rowName || "row",
      rows: told.rowsAre || plural(told.rowIs || t.rowName || "row", 2),
      scale: K === "number" ? told.measure?.split(",")[0] || scaleWords(headA, plainHead) : "",
    };
  if (K === "number" && !data.cols[1]!.unit) {
    const u = clockOf(names.scale ?? "");
    if (u) S.in = `${u}s`;
  }
  const f = finish(spans, { t, data, names, set: S, notes, y: ["a0", "a1", ...(B ? ["b0", "b1"] : [])] }, told, text),
    line = K === "number" && "g" in f ? markIn(new Graph(f.g.recipe, f.g.data!), text) : null;
  return line && "g" in f ? { g: { ...f.g, recipe: { ...f.g.recipe, set: { ...f.g.recipe.set, ...line } } } } : f;
}
/** What a scale of numbers measures: the words both headings share, "Temperature", or the one column that held both. */
const scaleWords = (p: Pair, plain: (s: string) => string): string => {
  const a = plain(p.a).replace(/\s*[([][^)\]]*[)\]]/g, "");
  return cap(squash(p.both ? a : a.replace(LOW, " ")).toLowerCase()) || "Range";
};

/* ---------------- drawing ---------------- */

/** One dash: from where to where along the scale, before it is cut to the row's own ends. */
type Dash = { word: string; cells: (a: number, b: number) => [number, number][]; size: number };
/** Counted from the row's own start, so the dashes stand evenly, and a last bit shorter than half a dash is left off. */
const every =
  (step: number) =>
  (a: number, b: number): [number, number][] =>
    Array.from({ length: Math.min(4000, Math.max(1, Math.round((b - a) / step))) }, (_, k): [number, number] => [
      a + k * step,
      Math.min(b, a + (k + 1) * step),
    ]);
const calendar =
  (by: number) =>
  (a: number, b: number): [number, number][] => {
    const out: [number, number][] = [],
      d0 = day(a);
    let y = d0.getUTCFullYear(),
      m = by < 12 ? Math.floor(d0.getUTCMonth() / by) * by : 0;
    if (by >= 12) y = Math.floor(y / (by / 12)) * (by / 12);
    for (let n = 0; n < 4000; n++) {
      const p = Date.UTC(y, m, 1) / 864e5,
        q = Date.UTC(y, m + by, 1) / 864e5;
      if (p >= b) break;
      if (q > a) out.push([Math.max(a, p), Math.min(b, q)]);
      m += by;
    }
    return out;
  };
const working1 =
  (week: boolean) =>
  (a: number, b: number): [number, number][] => {
    const out: [number, number][] = [];
    if (!week) {
      for (let d = Math.floor(a); d < b; d++) if (weekday(d)) out.push([d, d + 1]);
      return out;
    }
    for (let w = Math.floor((a - 4) / 7) * 7 + 4; w < b; w += 7) {
      const p = Math.max(a, w),
        q = Math.min(b, w + 5);
      if (q > p) out.push([p, q]);
    }
    return out;
  };
/** The smallest stretch that still has room for a dash of its own: a day where there is room, else a week, a month, a year. */
function dashOf(g: Graph, px: number): Dash {
  const K = kindOf(g),
    wk = set(g, "week", false),
    grain = show(g),
    D: Dash[] =
      K === "date"
        ? [
            ...(grain === "day"
              ? [
                  wk ? { word: "weekday", cells: working1(false), size: 1 } : { word: "day", cells: every(1), size: 1 },
                  wk ? { word: "week", cells: working1(true), size: 5 } : { word: "week", cells: every(7), size: 7 },
                ]
              : []),
            ...(grain !== "year"
              ? [
                  { word: "month", cells: calendar(1), size: 30 },
                  { word: "quarter", cells: calendar(3), size: 91 },
                ]
              : []),
            { word: "year", cells: calendar(12), size: 365 },
            { word: "ten years", cells: calendar(120), size: 3650 },
          ]
        : K === "clock"
          ? [
              { word: "15 minutes", cells: every(0.25), size: 0.25 },
              { word: "30 minutes", cells: every(0.5), size: 0.5 },
              { word: "hour", cells: every(1), size: 1 },
            ]
          : K === "month"
            ? [{ word: "month", cells: every(1), size: 1 }]
            : [0.01, 0.1, 0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 5000, 10000, 100000, 1e6]
                .filter((k) => K !== "year" || (k >= 1 && k !== 2 && k !== 25 && k !== 250))
                .filter((k) => k >= 10 ** -dpOf(g) - 1e-9)
                .map((k) => ({
                  word:
                    K === "year"
                      ? k === 1
                        ? "year"
                        : `${k} years`
                      : unitOf(g) || !set<string>(g, "in", "")
                        ? say(k, k < 0.1 ? 2 : k < 1 ? 1 : 0, unitOf(g))
                        : longSaid(g, k),
                  cells: every(k),
                  size: k,
                }));
  return D.find((d) => d.size * px >= 2.05) ?? D.at(-1)!;
}
/** Dashes in one path: upright and fine while they stand close, and lying down where each has room to be a line of its own. */
function dashes(cells: readonly [number, number][], x: (v: number) => number, y: number, tall: number, pitch: number): { d: string; w: number } {
  const lying = pitch >= 8;
  return {
    w: lying ? 3.2 : Math.max(0.9, Math.min(2, pitch * 0.52)),
    d: cells
      .map(([a, b]) => {
        const p = x(a),
          q = x(b);
        if (!lying) return `M${r1((p + q) / 2)} ${r1(y - tall / 2)}v${r1(tall)}`;
        const gap = Math.min(1.6, (q - p) * 0.16);
        return `M${r1(p + gap)} ${r1(y)}H${r1(Math.max(q - gap, p + gap + 1.4))}`;
      })
      .join(""),
  };
}
/** Which of a late row's two numbers the title gives, and how it is said beside the row: "21 days", and then "late starting". */
function lateOf(g: Graph, r: Row): { from: number; to: number; first: boolean; said: string; tail: string } | null {
  if (!r.b) return null;
  const key = g.r.facts.find((f) => f.key?.endsWith(`:${r.name}`) && /^(?:start|end)w?:/.test(f.key))?.key,
    first = key ? key.startsWith("start") : r.open || (r.b[1] === r.a[1] && r.b[0] !== r.a[0]),
    k = first ? 0 : 1;
  if (r.open && !first) return null;
  const work = !!key && /w:/.test(key),
    n = work ? apart(r.a[k], r.b[k]) : r.b[k] - r.a[k],
    from = r.a[k],
    to = r.b[k];
  if (!n) return { from, to, first, said: planned(g) ? "on time" : "the same", tail: "" };
  return {
    from,
    to,
    first,
    said: work ? `${number(Math.abs(n), 0)} working ${plural("day", Math.abs(n))}` : daysOf(g, n),
    tail: `${planned(g) ? (n > 0 ? "late" : "early") : n > 0 ? "later" : "earlier"}${first ? (planned(g) ? " starting" : " to start") : planned(g) ? "" : " to end"}`,
  };
}
const allOf = (g: Graph, R: Row[]): [number, number] => {
  const V = R.flatMap((r) => [r.a[0], r.a[1] + last1(g), ...(r.b ? [r.b[0], r.b[1] + last1(g)] : [])]);
  return [Math.min(...V), Math.max(...V)];
};
/** What is past the plan's own finish, and what isn't. */
const past = (g: Graph, r: Row, cells: [number, number][]): [[number, number][], [number, number][]] => {
  const end = r.a[1] + last1(g) - 1e-9;
  return r.b && planned(g) ? [cells.filter((c) => c[0] < end), cells.filter((c) => c[0] >= end)] : [[], cells];
};
/** What stands at a row's end when there is one set: how long it ran, or where it starts and stops when the scale measures something else. */
const endSaid = (g: Graph, r: Row): string =>
  r.open
    ? "still going"
    : kindOf(g) === "number" || kindOf(g) === "month"
      ? run(g, r.a)
      : inWork(g) && !dark(g).includes(r.i)
        ? number(lenOf(g, r), 0)
        : lengthSaid(g, r);
/** The names there is room for in the forty words a page has: the title's own, what isn't finished, then as many of the others as fit, the shortest first. */
function namedRows(g: Graph, R: Row[]): Set<string> {
  const n = (t: string) =>
      t
        .replace(/(\d) \S{1,7}$/, "$1")
        .split(/\s+/)
        .filter((w) => /[a-z]/i.test(w)).length,
    hot = dark(g),
    H = R.filter((r) => hot.includes(r.i)),
    all = [...new Set(R.map((r) => r.name))],
    few = all.length <= PLOT_LIMITS.namedRows,
    quiet = R.filter((r) => !hot.includes(r.i));
  let room =
    40 -
    5 -
    n(titleOf(g)) -
    n(spans.count(g, g.brief)) -
    n(g.words(g.r.tested)) -
    1 -
    (kindOf(g) === "number" ? n(g.name("scale")) : 0) -
    H.reduce((a, r) => {
      const l = two(g) ? lateOf(g, r) : null;
      return a + (two(g) ? (l ? n(l.said) + n(l.tail) : 0) : n(endSaid(g, r)));
    }, 0) -
    quiet.reduce((a, r) => a + (two(g) ? (r.open || r.none ? 1 : 0) : ends(g, R) ? n(endSaid(g, r)) : 0), 0) -
    (two(g) && !g.brief ? 2 : 0);
  const out = new Set(H.map((r) => r.name));
  for (const q of out) room -= n(q);
  const rest = all.filter((q) => !out.has(q));
  if (few || rest.reduce((a, q) => a + n(g.brief ? short(q) : q), 0) <= room) return new Set(all);
  if (!g.brief) return new Set(all);
  const first = new Set(R.filter((r) => r.open || r.none).map((r) => r.name));
  for (const q of rest.map((q, k) => ({ q, k, w: n(short(q)) - (first.has(q) ? 9 : 0) })).sort((a, b) => a.w - b.w || a.k - b.k)) {
    const w = n(short(q.q));
    if (w <= room) {
      room -= w;
      out.add(q.q);
    }
  }
  return out;
}
/** The number a named row says large, and the words that go small beside it. */
const bigSaid = (g: Graph, r: Row): { text: string; tail: string } => {
  const l = two(g) ? lateOf(g, r) : null;
  return l
    ? { text: l.said, tail: l.tail }
    : inWork(g) && !r.open
      ? { text: number(lenOf(g, r), 0), tail: "working days" }
      : {
          text:
            kindOf(g) === "month" && !r.open && g.r.facts.some((f) => f.key?.startsWith("long:") && f.key.endsWith(`:${r.name}`))
              ? lengthSaid(g, r)
              : endSaid(g, r),
          tail: "",
        };
};
/** Rows say their length at their end while there are few enough to read. */
const ends = (g: Graph, R: Row[]): boolean => !two(g) && new Set(R.map((r) => r.name)).size === R.length && R.length <= 24;

function draw(s: Scene, g: Graph): void {
  const R = rowsOf(g),
    hot = dark(g),
    z = s.tag,
    Z = tickSize(s),
    K = kindOf(g),
    both = two(g),
    lanes = Math.max(...R.map((r) => r.lane)) + 1,
    many = lanes > (s.phone ? 28 : 34),
    on = (k: number) => R.some((r) => r.lane === k && hot.includes(r.i)),
    nm = Array.from({ length: lanes }, (_, k) => R.find((r) => r.lane === k)!.name),
    say1 = (t: string) => (g.brief ? short(t) : t),
    show1 = namedRows(g, R),
    named = (k: number) => (many ? on(k) : show1.has(nm[k]!)),
    tails = ends(g, R) && s.words,
    big0 = s.phone ? 19 : 23;
  const wide = s.words ? Math.max(0, ...nm.flatMap((t, k) => (named(k) ? [s.m(say1(t), z, on(k) ? "b" : "r")] : []))) + 2 : 0,
    nameW = Math.min(s.w * (s.phone ? 0.34 : 0.28), wide),
    left = s.words ? Math.ceil(nameW) + (s.phone ? 12 : 18) : 2,
    [lo, hi] = allOf(g, R),
    pad = (hi - lo) * 0.006;
  // A row with several spans says a number only where the title gives that span's own. On a phone a long range goes under its dashes.
  const quietLane = (r: Row) => R.filter((q) => q.lane === r.lane).length > 1 && !g.r.facts.some((f) => f.key?.endsWith(`:${same(g, r, R)}`)),
    under1 = (r: Row) =>
      s.phone && s.words && !both && hot.includes(r.i) && !quietLane(r) && s.m(bigSaid(g, r).text, big0, "f") + 14 > (s.w - left) * 0.5,
    low1 = (k: number) => R.some((r) => r.lane === k && under1(r));
  // The scale ends where every row still has room for its own length after it.
  const edge = s.w - EDGE,
    right = Math.max(
      left + (edge - left) * 0.45,
      Math.min(
        edge,
        ...(!s.words
          ? []
          : R.flatMap((r) => {
              if (
                r.none ||
                under1(r) ||
                (hot.includes(r.i) && quietLane(r)) ||
                (both && !hot.includes(r.i)) ||
                (!both && !hot.includes(r.i) && !tails)
              )
                return [];
              const isHot = hot.includes(r.i);
              if (both && !lateOf(g, r)) return [];
              const q = isHot ? bigSaid(g, r) : { text: endSaid(g, r), tail: "" },
                a = s.m(q.text, isHot ? big0 : z, isHot ? "f" : "r"),
                t = q.tail ? s.m(q.tail, z, "r") : 0,
                W = (t && s.phone ? Math.max(a, t) : a + (t ? t + 6 : 0)) + (isHot ? 14 : 10),
                at = (v: number) => (v - lo + pad) / (hi - lo + 2 * pad),
                full = edge - left,
                end = Math.max(main1(r)[1], r.a[1]) + last1(g);
              return (1 - at(end)) * full > W || (isHot && at(Math.min(r.a[0], main1(r)[0])) * full > W)
                ? []
                : [left + (full - W) / Math.max(0.05, at(end))];
            })),
      ),
    );
  const lines = nm.map((t, k) => (named(k) ? nameLines(s, say1(t), nameW, on(k), 3, new Set(nm).size <= PLOT_LIMITS.namedRows) : [])),
    stack = (k: number) => s.phone && R.some((r) => r.lane === k && hot.includes(r.i) && (!both || !!lateOf(g, r)) && !!bigSaid(g, r).tail),
    least = many
      ? Math.max(4.5, Math.min(12, (s.phone ? 440 : 600) / lanes))
      : both
        ? s.phone
          ? 25
          : lanes > 16
            ? 23
            : 26
        : s.phone
          ? 25
          : lanes > 16
            ? 22
            : 27,
    tall = lines.map((l, k) => Math.max(least, many ? 0 : l.length * z * LEAD + 6, stack(k) ? (big0 + z) * LEAD : 0) + (low1(k) ? big0 * LEAD : 0)),
    M = s.words ? mark(g) : null,
    top = Z * LEAD + 16 + (M ? z * LEAD + 7 : 0),
    tops = tall.map((_, k) => top + tall.slice(0, k).reduce((a, b) => a + b, 0)),
    mid = (k: number) => tops[k]! + (tall[k]! - (low1(k) ? big0 * LEAD : 0)) / 2,
    foot = tops.at(-1)! + tall.at(-1)! + 2;
  const x = scale(lo - pad, hi + pad, left, right),
    marks =
      K === "number"
        ? ticks(lo, hi, s.phone ? 4 : 6)
            .filter((t) => t.v >= lo - pad && t.v <= hi + pad)
            .map((t) => ({
              v: t.v,
              text:
                /^(?:%|°C|[£$€].*)$/.test(unitOf(g)) || !unitOf(g)
                  ? say(t.v, dpAt(g, t.v) || (/\./.test(t.text) ? t.text.split(".")[1]!.length : 0), unitOf(g))
                  : t.text,
            }))
        : ticksOf(g, lo, hi, s.phone ? 4 : 8, right - left),
    px = (right - left) / (hi - lo + 2 * pad),
    D = dashOf(g, px),
    pitch = D.size * px,
    H = Math.min(both ? 9 : 11, many ? least * 0.7 : 11);
  // The scale stands over the rows, where the first of them starts, with an upright through all of them at each of its marks.
  const key = dashWords(D),
    kw = s.m(key, Z, "r"),
    over = kw + 8 < left && marks.every((q) => Math.max(left - 6, x(q.v) - s.m(q.text, Z, "r") / 2) > kw + 12);
  const heads: { v: number; text: string }[] = [],
    hw = (q: { text: string }) => s.m(q.text, Z, "r"),
    at0 = (q: { v: number; text: string }) => Math.max(left + hw(q) / 2 - 6, Math.min(edge - hw(q) / 2, x(q.v))),
    step =
      [1, 2, 3, 4, 5, 6].find((n) =>
        marks.filter((_, i) => i % n === 0).every((q, i, A) => !i || at0(q) - hw(q) / 2 > at0(A[i - 1]!) + hw(A[i - 1]!) / 2 + 9),
      ) ?? marks.length;
  for (const [i, q] of marks.entries()) {
    const cx = at0(q);
    s.line("ground", `M${r1(x(q.v))} ${r1(top - 6 - (M ? z * LEAD + 7 : 0))}V${r1(foot)}`, "gx-grid");
    if (s.words && i % step === 0) {
      s.write("ground", [{ text: q.text, size: Z, tone: "muted", tick: true }], cx, 0, "middle");
      heads.push(q);
    }
  }
  if (s.words) s.write("ground", [{ text: key, size: Z, tone: "muted", tick: true }], 0, over ? 0 : foot + 5);
  const clear = new Clear(s, { x: left, y: top - 4, w: edge - left, h: foot - top + 6 }),
    ya = (k: number) => mid(k) - (both ? 6.5 : 0),
    yb = (k: number) => mid(k) + (both ? 3.5 : 0),
    base: Record<"faint" | "soft" | "strong", string> = { faint: "", soft: "", strong: "" };
  let plan = "",
    planHot = "",
    w = 1.2;
  for (const r of R) {
    const hotRow = hot.includes(r.i),
      m = main1(r),
      cells = D.cells(m[0], Math.max(m[1] + last1(g), m[0] + 1e-6)),
      [inside, over] = past(g, r, cells),
      k = r.lane;
    if (both) {
      const p = `M${r1(x(r.a[0]))} ${r1(ya(k))}H${r1(Math.max(x(r.a[1] + last1(g)), x(r.a[0]) + 2))}`;
      if (hotRow) planHot += p;
      else plan += p;
      clear.bar(x(r.a[0]), ya(k), x(r.a[1] + last1(g)), ya(k), 1.5);
    }
    if (r.none) continue;
    const A = dashes(inside, x, yb(k), H, pitch),
      B = dashes(over, x, yb(k), H, pitch);
    w = B.w;
    if (hotRow) base.strong += A.d + B.d;
    else {
      base.faint += A.d;
      base.soft += B.d;
    }
    clear.bar(x(m[0]), yb(k) - H / 2, x(m[1] + last1(g)), yb(k) + H / 2, 1);
  }
  if (plan) s.add("marks", `<path class="gx-l gx-fine gx-s-ink gx-faded" style="--w:1.3px" d="${plan}"/>`);
  if (planHot) fine(s, "marks", "ink", planHot, 1.6);
  if (base.faint) s.add("marks", `<path class="gx-l gx-fine gx-s-soft gx-faded" style="--w:${r1(w)}px" d="${base.faint}"/>`);
  fine(s, "marks", "soft", base.soft, w);
  fine(s, "finding", "strong", base.strong, w * (pitch >= 8 ? 1.4 : 1.1));
  // The value every row is held against runs down through them all, with its name over it.
  if (M) {
    const v = say(M.v, M.dp, unitOf(g)),
      n = M.name,
      vw = s.m(v, z, "b") + (n ? 6 : 0),
      W = vw + (n ? s.m(n, z, "r") : 0),
      x0 = Math.max(left, Math.min(edge - W, x(M.v) - vw / 2));
    s.line("finding", `M${r1(x(M.v))} ${r1(top - 5)}V${r1(foot)}`, "gx-l gx-fine gx-s-ink");
    s.write("finding", [{ text: v, weight: "b" }], x0, Z * LEAD + 9);
    if (n) s.write("finding", [{ text: n }], x0 + vw, Z * LEAD + 9);
  }
  nm.forEach((_, k) => {
    if (lines[k]!.length) beside(s, on(k) ? "finding>marks" : "groups>marks", lines[k]!, 0, mid(k));
  });
  // The rows the title names say their number, with a dotted run over the days it counts.
  for (const r of R.filter((q) => hot.includes(q.i) && !q.none)) {
    const k = r.lane,
      late = both ? lateOf(g, r) : null,
      m = main1(r),
      y = yb(k);
    if (both && !late) continue;
    if (late) {
      const first = late.first,
        a = x(late.from + (first ? 0 : last1(g))),
        b = first ? (late.to > late.from ? x(late.to) : a) : r.b![0] > late.from ? x(r.b![0]) : late.to < late.from ? x(late.to + last1(g)) : a;
      if (Math.abs(b - a) > 8) {
        s.line("finding", `M${r1(Math.min(a, b) + 2)} ${r1(y)}H${r1(Math.max(a, b) - 4)}`, "gx-dots");
        clear.bar(a, y, b, y, 2);
      }
    }
    if (!s.words || quietLane(r)) continue;
    const { text, tail: T } = bigSaid(g, r),
      size = s.m(text, big0, "f") > Math.max(edge - x(m[1] + last1(g)), x(m[0]) - left) - 10 && !T ? z + 1 : big0,
      big = size,
      W = s.m(text, big, "f"),
      tw = T ? s.m(T, z, "r") : 0,
      h = big * LEAD,
      X1 = Math.max(x(m[1] + last1(g)), both ? x(r.a[1] + last1(g)) : 0) + 10,
      X0 = Math.min(x(m[0]), both ? x(r.a[0]) : Infinity) - 10;
    if (under1(r)) {
      const w1 = s.m(text, big0, "f");
      s.write("finding", [{ text, size: big0, weight: "f" }], Math.max(w1, Math.min(edge, Math.max(left, x(m[0])) + w1)), mid(k) + H / 2 + 3, "end", {
        halo: true,
      });
      continue;
    }
    if (T && stack(k)) {
      const bw = Math.max(W, tw),
        bh = h + z * LEAD - 1,
        right1 = [X1, X0 - bw].map((q) => ({ x: q, y: mid(k) - bh / 2, w: bw, h: bh })).find((q) => clear.fits(q, 0));
      if (right1) {
        const end = right1.x < X1;
        for (const [t, size, weight, dy] of [
          [text, big, "f", 0],
          [T, z, "r", h - 1],
        ] as const)
          s.write("finding", [{ text: t, size, weight }], end ? right1.x + bw : right1.x, right1.y + dy, end ? "end" : "start", { halo: true });
        continue;
      }
    }
    const all = W + (tw ? tw + 6 : 0),
      spot = [
        ...[0, -3, 3, -7, 7, -11, 11].flatMap((d) => [
          { x: X1, y: mid(k) + d },
          { x: X0 - all, y: mid(k) + d },
        ]),
        ...[18, 26, 36, 48].flatMap((d) => [
          { x: X1, y: mid(k) - d },
          { x: X0 - all, y: mid(k) + d },
          { x: X1, y: mid(k) + d },
          { x: X0 - all, y: mid(k) - d },
        ]),
      ].find((p) => clear.fits({ x: p.x, y: p.y - h / 2 + 2, w: all, h: h - 4 }, 1));
    if (!spot) {
      if (R.filter((q) => q.lane === k).length < 2) s.below.push(`${r.name}: ${text}${T ? ` ${T}` : ""}`);
      continue;
    }
    s.write("finding", [{ text, size: big, weight: "f" }], spot.x, spot.y - h / 2, "start", { halo: true });
    if (T) s.write("finding", [{ text: T }], spot.x + W + 6, spot.y - h / 2 + big * 0.97 - z * 0.97, "start", { halo: true });
  }
  if (tails)
    for (const r of R)
      if (!hot.includes(r.i))
        clear.put("groups", [{ text: endSaid(g, r), tone: "muted" }], [{ x: x(r.a[1] + last1(g)) + 8, y: mid(r.lane), ay: 0.5 }], 1);
  // The two lines are named once, beside the first row with room, and what never finished says so.
  if (both && s.words && !g.brief) {
    const [na, nb] = [low(g.name("a")), low(g.name("b"))];
    for (const r of R) {
      if (r.none || hot.includes(r.i)) continue;
      const X = Math.max(x(r.a[1]), x(r.b![1])) + last1(g) * px + 9,
        a = [{ text: na, size: Z, tone: "muted" as const }],
        b = [{ text: nb, size: Z, weight: "b" as const }],
        y = mid(r.lane),
        A = { x: X, y: y - Z * LEAD, w: s.size(a).w, h: Z * LEAD },
        B = { x: X, y, w: s.size(b).w, h: Z * LEAD };
      if (clear.fits(A, 1) && clear.fits(B, 1)) {
        s.write("groups>marks", a, A.x, A.y, "start", { halo: true });
        s.write("groups>marks", b, B.x, B.y, "start", { halo: true });
        break;
      }
    }
  }
  if (!tails && !many && s.words)
    for (const r of R)
      if (r.open || r.none)
        clear.put(
          "guides>marks",
          [{ text: r.none ? "undated" : both ? "unfinished" : "still going", size: Z, tone: "muted" }],
          [
            { x: Math.max(x(main1(r)[1] + last1(g)), x(r.a[1])) + 8, y: mid(r.lane), ay: 0.5 },
            { x: Math.min(x(main1(r)[0]), x(r.a[0])) - 8, y: mid(r.lane), ax: 1, ay: 0.5 },
          ],
          1,
        );
  s.h = foot + (over || !s.words ? 6 : 9 + Z * LEAD);
  if (K === "number" && g.name("scale") && s.words) {
    s.write("ground", [{ text: g.name("scale"), size: Z, tone: "muted" }], edge, foot + 5, "end");
    s.h = foot + 9 + Z * LEAD;
  }
  const nameless = nm.filter((_, k) => !named(k)).length;
  if (nameless) under(s, `${nameless} of the ${lanes} rows have no name beside them, to keep the picture clear. Press a row to read its name.`, true);
  const yr =
    K === "date" && heads.length && !heads.some((q) => /\d{4}/.test(q.text))
      ? [...new Set([lo, hi - 1].map((d) => day(d).getUTCFullYear()))].join(" to ")
      : "";
  if (yr) under(s, `The dates are in ${yr}.`, true);
  if (base.faint) under(s, "Dashes are bolder once past the planned finish.", true);
  answers(
    s,
    spans,
    g,
    R.map((r) => {
      const m = r.none ? r.a : main1(r);
      return {
        x: Math.max(0, Math.min(s.w, (x(m[0]) + x(m[1] + last1(g))) / 2)),
        y: r.none ? ya(r.lane) : yb(r.lane),
        k: r.i,
        shade: hot.includes(r.i) ? ("strong" as const) : ("soft" as const),
      };
    }),
    hot,
  );
}
const dashWords = (d: Dash): string => `1 dash = ${/^\d|^[^a-z]/i.test(d.word) ? d.word : `1 ${d.word}`}`;
/** The marks along the top: months and years, hours of the day, or plain years. */
function ticksOf(g: Graph, lo: number, hi: number, n: number, room: number): { v: number; text: string }[] {
  const K = kindOf(g);
  if (K === "date") return dateTicks(lo, hi, n, show(g) === "year" ? "year" : "month");
  if (K === "month")
    return Array.from({ length: Math.ceil(hi - lo) }, (_, i) => Math.ceil(lo) + i)
      .filter((_, i) => !(i % Math.max(1, Math.ceil(((hi - lo) * 34) / room))))
      .map((v) => ({ v, text: month((((v - 1) % 12) + 12) % 12) }));
  if (K === "clock") {
    const by = [1, 2, 3, 4, 6].find((k) => (hi - lo) / k <= n) ?? 6;
    return Array.from({ length: Math.floor(hi / by) - Math.ceil(lo / by) + 1 }, (_, i) => (Math.ceil(lo / by) + i) * by).map((v) => ({
      v,
      text: clock(v),
    }));
  }
  const q = clockTicks(hi - lo, undefined, n)[1]?.v ?? 1,
    by = Math.max(1, q);
  return Array.from({ length: Math.floor(hi / by) - Math.ceil(lo / by) + 1 }, (_, i) => (Math.ceil(lo / by) + i) * by).map((v) => ({
    v,
    text: String(v),
  }));
}
function tile(s: Scene, g: Graph): void {
  // A hundred rows in a tile are a scratch each: it shows those round the finding, at the size of a line.
  const all = rowsOf(g),
    hot = dark(g),
    H = s.tall ?? s.w * 0.75,
    p = 8,
    [a0, n0] = around(
      Math.max(...all.map((r) => r.lane)) + 1,
      all.filter((r) => hot.includes(r.i)).map((r) => r.lane),
      24,
    ),
    R = all.filter((r) => r.lane >= a0 && r.lane < a0 + n0).map((r) => ({ ...r, lane: r.lane - a0 })),
    lanes = n0,
    [lo, hi] = allOf(g, R),
    x = scale(lo, hi, p, s.w - p),
    y = (k: number) => p + ((H - 2 * p) * (k + 0.5)) / lanes,
    both = two(g),
    gap = Math.min(3.4, ((H - 2 * p) / lanes) * 0.22),
    w = Math.max(1.6, Math.min(4, ((H - 2 * p) / lanes) * 0.3));
  s.h = H;
  let soft = "",
    strong = "",
    plan = "";
  // Too small for a dash a day: each row is one line, and the plan a thinner one over it.
  for (const r of R) {
    const m = main1(r),
      d = `M${r1(x(m[0]))} ${r1(y(r.lane) + (both ? gap : 0))}H${r1(Math.max(x(m[1] + last1(g)), x(m[0]) + 2))}`;
    if (both) plan += `M${r1(x(r.a[0]))} ${r1(y(r.lane) - gap)}H${r1(Math.max(x(r.a[1] + last1(g)), x(r.a[0]) + 2))}`;
    if (r.none) continue;
    if (hot.includes(r.i)) strong += d;
    else soft += d;
  }
  if (!strong) {
    const r = [...R].filter((q) => !q.none).sort((a, b) => main1(b)[1] - main1(b)[0] - (main1(a)[1] - main1(a)[0]))[0]!,
      m = main1(r);
    strong = `M${r1(x(m[0]))} ${r1(y(r.lane) + (both ? gap : 0))}H${r1(x(m[1] + last1(g)))}`;
  }
  if (plan) s.add("marks", `<path class="gx-l gx-fine gx-s-quiet" style="--w:1.2px" d="${plan}"/>`);
  fine(s, "marks", "soft", soft, w);
  fine(s, "finding", "strong", strong, w * 1.35);
  answers(
    s,
    spans,
    g,
    R.map((r) => ({
      x: (x(main1(r)[0]) + x(main1(r)[1] + last1(g))) / 2,
      y: y(r.lane),
      k: r.i,
      shade: hot.includes(r.i) ? ("strong" as const) : ("soft" as const),
    })),
    hot,
  );
}

/* ---------------- words ---------------- */

const same = (g: Graph, r: Row, R: Row[]): string => (R.filter((q) => q.name === r.name).length > 1 ? `${r.name}, ${at1(g, r.a[0])}` : r.name);
function facts(g: Graph): Vouched[] {
  const R = rowsOf(g),
    hot = dark(g),
    order = [...R.filter((r) => hot.includes(r.i)), ...R.filter((r) => !hot.includes(r.i))],
    K = kindOf(g),
    out: Vouched[] = [],
    seen = new Set<string>(),
    put = (v: Vouched) => {
      if (!seen.has(v.key)) {
        seen.add(v.key);
        out.push(v);
      }
    },
    u = unitOf(g) || undefined,
    dp = K === "clock" ? 1 : dpOf(g),
    late = planned(g) ? ["late, behind", "early, ahead"] : ["later", "earlier"];
  if (two(g)) {
    const L = order.filter((r) => r.b);
    for (const r of L) {
      const n = r.b![0] - r.a[0],
        q = same(g, r, R);
      if (!r.open)
        put({ key: `end:${q}`, value: r.b![1] - r.a[1], dp, unit: u, says: `${q} finished, ended, over, ${late[r.b![1] >= r.a[1] ? 0 : 1]}` });
      put({ key: `start:${q}`, value: n, dp, unit: u, says: `${q} started, starting, began, ${late[n >= 0 ? 0 : 1]}` });
    }
    if (K === "date" && set<string>(g, "grain", "day") === "day")
      for (const r of L) {
        const q = same(g, r, R);
        if (!r.open)
          put({
            key: `endw:${q}`,
            value: apart(r.a[1], r.b![1]),
            dp: 0,
            unit: "working days",
            says: `${q} finished working days, weekdays ${late[0]}`,
          });
        put({
          key: `startw:${q}`,
          value: apart(r.a[0], r.b![0]),
          dp: 0,
          unit: "working days",
          says: `${q} started working days, weekdays ${late[0]}`,
        });
      }
    const done = L.filter((r) => !r.open);
    if (done.length) {
      put({ key: "late", value: done.filter((r) => r.b![1] > r.a[1]).length, dp: 0, of: done.length, says: `${g.r.names.rows} finished ${late[0]}` });
      put({
        key: "ontime",
        value: done.filter((r) => r.b![1] <= r.a[1]).length,
        dp: 0,
        of: done.length,
        says: `${g.r.names.rows} finished on time or ${late[1]}`,
      });
    }
  }
  for (const r of order)
    if (!r.none && !r.open) {
      const q = same(g, r, R),
        m = main1(r),
        n = m[1] - m[0],
        byDay = K === "date" && set<string>(g, "grain", "day") === "day",
        all = n + last1(g);
      if (K !== "date" || byDay)
        put({
          key: `long:${q}`,
          value: n + (K === "month" ? 1 : 0),
          dp: K === "clock" ? 2 : dp,
          unit: u ?? (set<string>(g, "in", "") || undefined),
          says: `${q} lasted, took, ran for, wide, range`,
        });
      if (K === "date") {
        if (byDay) {
          put({ key: `days:${q}`, value: n + 1, dp: 0, unit: "days", says: `${q} took, days in all, first and last counted` });
          if (set(g, "week", false) || set(g, "work", false))
            put({ key: `work:${q}`, value: working(m[0], m[1]), dp: 0, unit: "working days", says: `${q} took working days, weekdays` });
        }
        for (const [w, d, least] of [
          ["weeks", 7, 14],
          ["months", LONG.month!, 45],
          ["years", LONG.year!, 300],
        ] as const)
          if (all >= least && (w !== "weeks" || byDay))
            put({
              key: `${w}:${q}`,
              value: Math.round(((byDay && !whole(g) ? n : all) / d) * 100) / 100,
              dp: 1,
              unit: w,
              says: `${q} lasted, took ${w}`,
            });
      } else if (K === "month")
        put({ key: `after:${q}`, value: n, dp: 0, unit: "months", says: `${q} harvested, ended months later, after the start` });
      else {
        put({ key: `from:${q}`, value: m[0], dp, ...(K === "number" && u ? { unit: u } : {}), says: `${q} from, began, started, lowest, down to` });
        put({ key: `to:${q}`, value: m[1], dp, ...(K === "number" && u ? { unit: u } : {}), says: `${q} to, ended, highest, up to` });
      }
    }
  put({ key: "rows", value: R.length, dp: 0, says: `${g.r.names.rows} in all` });
  if (R.some((r) => r.open))
    put({ key: "open", value: R.filter((r) => r.open).length, dp: 0, of: R.length, says: `${g.r.names.rows} not finished, still going` });
  return out;
}
const daysOf = (g: Graph, n: number): string =>
  kindOf(g) === "date" ? `${number(Math.abs(n), 0)} ${plural("day", Math.abs(n))}` : longSaid(g, Math.abs(n));

/** "from when it arrived to when it departed", where the headings are what happened at each end. */
function whenSaid(a: string, b: string): string | null {
  const one = (t: string) => {
      const w = low(t).replace(/\s(?:on|date)$/, "");
      return /^(?:sown|planted|harvested|admitted|discharged|built|demolished|launched|crowned|completed)$/.test(w)
        ? `it was ${w}`
        : /^(?:arrived|departed|left|opened|closed|flowered|moved (?:in|out)|joined|sailed)$/.test(w)
          ? `it ${w}`
          : null;
    },
    x = one(a),
    y = one(b);
  return x && y ? `from when ${x} to when ${y}` : null;
}

export const spans: Form = {
  id: "spans",
  offers,
  fromFile(o, told, m) {
    return start(o, told, m);
  },
  fromCopied(p, paper) {
    return copied(spans, p, paper);
  },
  facts,
  draw(s, g) {
    if (rowsOf(g).length) draw(s, g);
    else s.h = 40;
  },
  tile(s, g) {
    if (rowsOf(g).length) tile(s, g);
    else s.h = 40;
  },
  count(g, brief) {
    if (!rowsOf(g).length) return "";
    const R = rowsOf(g),
      n = new Set(R.map((r) => r.name)).size,
      rows = low(g.r.names.rows ?? ""),
      lead = R.length > 24 && !/^(?:rows|readings)?$/.test(rows) ? `${number(R.length, 0)} ${rows}. ` : "",
      [a, b] = [low(g.name("a")), low(g.name("b"))];
    if (two(g))
      return planned(g)
        ? brief
          ? "Thin lines were the plan, dashes what happened."
          : "The thin line is the plan and the dashes what happened, bolder once past the planned finish."
        : `${brief ? "Thin" : "The thin"} line${brief ? "s are" : " is"} ${a}, the dashes ${b}.`;
    const K = kindOf(g),
      ends = K === "number" ? "from its lowest to its highest" : (!brief && whenSaid(g.name("a0"), g.name("a1"))) || "from its start to its end";
    return `${brief ? "" : lead}Each line runs ${ends}.${n < R.length && !brief ? " A gap is time between." : ""}`;
  },
  speak(g) {
    const R = rowsOf(g);
    if (!R.length) return "";
    const hot = dark(g),
      all = [...R.filter((r) => hot.includes(r.i)), ...R.filter((r) => !hot.includes(r.i))];
    return `${all
      .slice(0, 8)
      .map((r) =>
        two(g)
          ? r.none
            ? `${r.name}: ${low(g.name("a"))} ${run(g, r.a)}, nothing for ${low(g.name("b"))}`
            : `${r.name}: ${low(gapSaid2(g, r))}`
          : `${same(g, r, R)}: ${run(g, r.a, r.open)}`,
      )
      .join("; ")}${all.length > 8 ? `; and ${all.length - 8} more` : ""}.`;
  },
  table(g) {
    const R = rowsOf(g),
      b = two(g),
      N = cap(g.name("name")),
      ln = kindOf(g) === "number" ? "Range" : "Length";
    return b
      ? {
          heads: [N, g.name("a"), g.name("b"), "Start", "Finish"],
          rows: R.map((r) => [
            r.name,
            run(g, r.a),
            r.none ? "No dates" : run(g, r.b!, r.open),
            r.none ? "No dates" : late1(g, r.b![0] - r.a[0]),
            r.none ? "No dates" : r.open ? "Not finished" : late1(g, r.b![1] - r.a[1]),
          ]),
        }
      : {
          heads: [N, "From", "To", ln],
          rows: R.map((r) => [r.name, at1(g, r.a[0]), r.open ? "Still going" : at1(g, r.a[1]), r.open ? "Still going" : lengthSaid(g, r)]),
        };
  },
  press(g, k) {
    const r = rowsOf(g).find((q) => q.i === k)!,
      sh: Shade = dark(g).includes(k) ? "strong" : "soft",
      more = g.data.cols
        .filter((c) => /^x\d/.test(c.name))
        .slice(0, 2)
        .map((c) => ({ text: `${g.name(c.name)} ${g.print(c.name, k)}` }))
        .filter((q) => q.text.length < 60 && !/\s$/.test(q.text));
    if (two(g))
      return {
        title: r.name,
        rows: [
          { shade: "ink", text: `${g.name("a")} ${run(g, r.a)}` },
          ...(r.none
            ? [{ text: "No dates for what happened" }]
            : [{ shade: sh, text: `${g.name("b")} ${run(g, r.b!, r.open)}` }, { text: gapSaid2(g, r) }]),
          ...more,
        ],
      };
    return {
      title: r.name,
      rows: [
        { shade: sh, text: run(g, r.a, r.open) },
        ...(r.open ? [] : [{ text: kindOf(g) === "number" ? `${lengthSaid(g, r)} from end to end` : lengthSaid(g, r) }]),
        ...more,
      ],
    };
  },
  own(g) {
    if (!rowsOf(g).some((r) => !two(g) || r.b)) return "When each one started and finished";
    const R = rowsOf(g),
      nm = (r: Row) => r.name.split(/\s+/).slice(0, 6).join(" ");
    if (two(g)) {
      const L = R.filter((r) => r.b && !r.open),
        end = L.at(-1),
        worst = [...L].sort((a, b) => b.b![1] - b.a[1] - (a.b![1] - a.a[1]))[0],
        pick = end && end.b![1] !== end.a[1] ? end : worst;
      if (!pick || pick.b![1] === pick.a[1]) {
        const q = R.filter((r) => r.b && r.b[0] !== r.a[0])[0];
        return q
          ? `${nm(q)} started ${daysOf(g, q.b![0] - q.a[0])} ${planned(g) ? (q.b![0] > q.a[0] ? "late" : "early") : q.b![0] > q.a[0] ? "later" : "earlier"}`
          : planned(g)
            ? "Everything finished when it was meant to"
            : "Nothing moved";
      }
      const n = pick.b![1] - pick.a[1];
      return `${nm(pick)} finished ${daysOf(g, n)} ${planned(g) ? (n > 0 ? "late" : "early") : n > 0 ? "later" : "earlier"}`;
    }
    const r = [...R].filter((q) => !q.open).sort((a, b) => b.a[1] - b.a[0] - (a.a[1] - a.a[0]))[0] ?? R[0]!;
    return kindOf(g) === "number" ? `${nm(r)} had the widest range, ${run(g, r.a)}` : `${nm(r)} ran the longest, ${lengthSaid(g, r)}`;
  },
  means(g, a) {
    const R = rowsOf(g),
      t = a.title ?? titleOf(g),
      H = R.filter((r) => dark(g).includes(r.i)),
      turned = R.find((r) => r.a[1] < r.a[0] || (r.b && r.b[1] < r.b[0]));
    if (R.length < 2) return [{ rule: "M7", what: "fewer than two rows have a start and an end", ask: "When did each one start and finish?" }];
    if (turned)
      return [
        { rule: "M11", what: `${turned.name} ends before it starts`, ask: `Which of the two is right for ${turned.name}? It ends before it starts.` },
      ];
    if (two(g)) {
      const word1 = /\b(?:late|behind|overran|over[\s-]?ran|delay\w*|slipped|later)\b/i.test(t) ? 1 : /\b(?:early|earlier|ahead)\b/i.test(t) ? -1 : 0,
        said = g.r.facts.filter((f) => f.key && /^(?:start|end)w?:/.test(f.key));
      if (word1 && said.some((f) => Math.sign(f.value) === -word1 || !f.value))
        return [{ rule: "M11", what: `the title says ${word1 > 0 ? "late" : "early"} and the dates say otherwise` }];
      if (word1 && H.length && !said.length && H.every((r) => r.b && Math.sign(r.b[1] - r.a[1]) !== word1 && Math.sign(r.b[0] - r.a[0]) !== word1))
        return [{ rule: "M11", what: `${H[0]!.name} wasn't ${word1 > 0 ? "late" : "early"}` }];
      return [];
    }
    const len = (r: Row) => r.a[1] - r.a[0],
      L = R.filter((r) => !r.open).map(len);
    if (H.length === 1 && !H[0]!.open && L.length) {
      if (/\b(?:longest|widest|broadest)\b/i.test(t) && len(H[0]!) < Math.max(...L) - 1e-9)
        return [{ rule: "M11", what: `${H[0]!.name} isn't the longest` }];
      if (/\b(?:shortest|narrowest)\b/i.test(t) && len(H[0]!) > Math.min(...L) + 1e-9)
        return [{ rule: "M11", what: `${H[0]!.name} isn't the shortest` }];
    }
    return [];
  },
};
const late1 = (g: Graph, n: number): string =>
  n === 0 ? (planned(g) ? "On time" : "The same") : `${daysOf(g, n)} ${planned(g) ? (n > 0 ? "late" : "early") : n > 0 ? "later" : "earlier"}`;
const gapSaid2 = (g: Graph, r: Row): string => {
  const a = late1(g, r.b![0] - r.a[0]),
    b = r.open ? "not finished" : late1(g, r.b![1] - r.a[1]);
  return `Started ${low(a)}, ${r.open ? b : `finished ${low(b)}`}`;
};
