import {
  answers,
  beside,
  cap,
  dots,
  EDGE,
  fine,
  finish,
  footAxis,
  groups,
  leftAxis,
  LEAD,
  low,
  made,
  mean,
  near,
  number,
  plural,
  r1,
  say,
  scale,
  set,
  tickSize,
  ticks,
  titleOf,
  under,
  upright,
} from "./kit";
import { nameRows } from "@/components/graphs/draw/plane";
import { find, limitsOf, type Found, type Kind } from "./process";
import { isUnit, normaliseUnit } from "../num";
import type { Fault, Form, Graph, Mark, Offer, Scene, Shade, Told, Vouched } from "./types";

/**
 * Readings from a process in the order they came, against the limits it keeps to. A dot is a reading, an average of a few (with the few pale behind it),
 * or a share or a count. The limits are worked out again from the rows each time. The points outside them are dark and named; where the title speaks of a
 * drift, the longest run on one side of the middle is; and where the write-up says the process was changed, each part has limits of its own.
 *
 * On the recipe: `kind`, `way` (how the limits are worked out), `split` and `what` (where later parts start, and what was done), `base` (the limits come
 * from the first so many), `given` (the write-up's own limits), `noun`, `size` (readings in each average).
 */
type Pt = {
  k: number;
  name: string;
  is: number[];
  v: number;
  all: number[];
  n?: number;
  lo: number | null;
  hi: number;
  mid: number;
  part: number;
  out: -1 | 0 | 1;
};
type Part = { from: number; to: number; mid: number; lo: number | null; hi: number };
const kindOf = (g: Graph) => set<string>(g, "kind", "x") as Kind,
  share = (g: Graph) => kindOf(g) === "p",
  rate = (g: Graph) => kindOf(g) === "u",
  noun = (g: Graph) => set(g, "noun", "reading");
const unitOf = (g: Graph) => (share(g) ? "%" : g.col("v")?.unit);

function read(g: Graph): { P: Pt[]; parts: Part[] } {
  const V = g.val("v"),
    N = g.col("n") ? g.val("n") : [],
    R = g.col("r") ? g.val("r") : [],
    kind = kindOf(g),
    by = new Map<string, number[]>(),
    split = set<number[]>(g, "split", []),
    given = set<number[]>(g, "given", []),
    base = set(g, "base", 0),
    size = set(g, "size", 1),
    C = g.col("name");
  (C?.v ?? []).forEach((lv, i) => {
    const v = V[i];
    if (lv === null || v === null || v === undefined || ((kind === "p" || kind === "u") && !(N[i]! > 0))) return;
    const w = C!.levels![lv]!;
    by.set(w, [...(by.get(w) ?? []), i]);
  });
  const order = (C?.levels ?? []).filter((w) => by.has(w)),
    at = (w: string) => C!.levels!.indexOf(w),
    raw = order.map((w) => {
      const is = by.get(w)!;
      return {
        name: w,
        is,
        v: is.map((i) => V[i]!),
        ...(N[is[0]!] ? { n: N[is[0]!]! } : {}),
        ...(typeof R[is[0]!] === "number" ? { r: R[is[0]!]!, n: size } : {}),
      };
    }),
    k100 = share(g) ? 100 : 1;
  const cuts = [0, ...split.filter((q) => q > 0)],
    parts: Part[] = [],
    P: Pt[] = [];
  cuts.forEach((from, j) => {
    const mine = raw.filter((q) => at(q.name) >= from && at(q.name) < (cuts[j + 1] ?? Infinity)),
      src = base ? mine.filter((q) => at(q.name) < base) : mine;
    if (!mine.length) return;
    const L = limitsOf(kind, set<string>(g, "way", "mr") as "mr" | "sd", src.length > 1 ? src : mine),
      own = given.length === 3;
    let one: Part | null = null;
    for (const q of mine) {
      const [lo, hi] = own ? [given[0]!, given[2]!] : L.at(q.n),
        mid = own ? given[1]! : L.mid,
        v = (kind === "p" || kind === "u" ? q.v[0]! / q.n! : mean(q.v)) * k100,
        l = lo === null ? null : lo * k100,
        h = hi * k100;
      one ??= { from: P.length, to: P.length, mid: mid * k100, lo: l, hi: h };
      one.to = P.length;
      one.lo = l;
      one.hi = h;
      P.push({
        k: P.length,
        name: q.name,
        is: q.is,
        v,
        all: q.v,
        ...(q.n ? { n: q.n } : {}),
        lo: l,
        hi: h,
        mid: mid * k100,
        part: parts.length,
        out: v > h + 1e-9 ? 1 : l !== null && v < l - 1e-9 ? -1 : 0,
      });
    }
    if (one) parts.push(one);
  });
  return { P, parts };
}
/** The run on one side of the middle, eight points or more, that goes past its limit the most times; the longest of them where none does. A long quiet stretch before the change is no finding: it only shows that the middle moved. */
function run(P: Pt[]): { from: number; to: number; side: 1 | -1 } | null {
  let best: { from: number; to: number; side: 1 | -1; past: number } | null = null,
    from = 0;
  if (!P.length) return null;
  for (let k = 0; k <= P.length; k++) {
    const s = k < P.length ? Math.sign(P[k]!.v - P[k]!.mid) : 9,
      b = Math.sign(P[from]!.v - P[from]!.mid);
    if (s !== b || (k < P.length && P[k]!.part !== P[from]!.part)) {
      if (b && k - from >= 8) {
        const past = P.slice(from, k).filter((p) => p.out === b).length;
        if (!best || past > best.past || (past === best.past && k - from > best.to - best.from + 1))
          best = { from, to: k - 1, side: b as 1 | -1, past };
      }
      from = k;
    }
  }
  return best;
}
const SHIFT =
    /\b(?:shift\w*|drift\w*|crept|creep\w*|slid|slipp\w*|sank|ran (?:high|low|hot|cold|over|under|heavy|light)|(?:in a row|running)|run of|kept (?:rising|falling|above|below)|(?:above|below) (?:the )?(?:middle|average|usual|centre)|moved|wandered|crept)\b/i,
  STEADY =
    /\b(?:stayed|kept|remained|held|stay|keeps?|were|was|is|are|ran) (?:\w+ )?(?:in control|under control|steady|stable|(?:with)?in(?:side)? (?:its|the|their|both|control|usual)? ?(?:\w+ )?(?:limits?|range))\b|\b(?:in|under) control\b|\bnever (?:left|crossed|broke)\b|\bno (?:\w+ )?(?:went|fell|was|were) (?:outside|beyond|out)/i,
  OUT =
    /\b(?:outside|out of (?:control|its|the)|beyond|broke|breached|crossed|past|(?:over|above|below|under) (?:the |its )?(?:upper |lower |control )?limits?|too (?:high|heavy|long|low|light|short|many))\b/i,
  EXCEPT = /\b(?:all but|except|but|only|apart from|until|one|bar)\b/i;
const NOT = /\b(?:not|never|none|no|didn't|did not|wasn't|weren't)\b/i;
type Focus = "out" | "run" | "part";
function focus(g: Graph, d = read(g), t = titleOf(g)): Focus {
  if (d.parts.length > 1 && !(OUT.test(t) && d.P.some((p) => p.out) && !/\b(?:after|since|new|once|now|before)\b/i.test(t))) return "part";
  return run(d.P) && (SHIFT.test(t) || (!d.P.some((p) => p.out) && !STEADY.test(t))) ? "run" : "out";
}
const hot = (g: Graph, d = read(g)): number[] => {
  const f = focus(g, d);
  if (f === "part") return d.P.filter((p) => p.part === d.parts.length - 1).map((p) => p.k);
  if (f === "run") {
    const r = run(d.P)!;
    return d.P.slice(r.from, r.to + 1).map((p) => p.k);
  }
  const O = d.P.filter((p) => p.out);
  return (O.length ? O : spoken(g, d.P).length ? spoken(g, d.P) : d.P).map((p) => p.k);
};
/** The points a title names: "batch 12", and August where the months are "Aug 2024". */
const spoken = (g: Graph, P: Pt[]): Pt[] => {
  const t = titleOf(g),
    whole = P.filter((p) => new RegExp(`(?:^|\\W)${p.name.replace(/[^\w ]/g, ".")}(?:$|\\W)`, "i").test(t));
  if (whole.length) return whole;
  const m = /\b(jan|feb|mar(?=ch)|apr|may(?=['\u2019 ])|jun|jul|aug|sep|oct|nov|dec)[a-z]*/i.exec(t)?.[1]?.toLowerCase(),
    of = m ? P.filter((p) => new RegExp(`^${m}\\w* (?:19|20)\\d\\d$`, "i").test(p.name)) : [];
  return of.length ? [of.reduce((a, b) => (Math.abs(b.v - b.mid) > Math.abs(a.v - a.mid) ? b : a))] : [];
};
/** Decimals enough to tell a point from the limit it passes. */
const dpOf = (g: Graph, d = read(g)): number => {
  const own = share(g) || rate(g) ? 2 : kindOf(g) === "c" ? 0 : (g.col("v")?.dp ?? 0),
    w = Math.max(...d.P.map((p) => p.hi - (p.lo ?? 0)), 1e-9);
  let q = 0;
  while (q < own && w < 30 * 10 ** -q) q++;
  return Math.min(q, Math.max(own, 1));
};
/** And enough that no point stands on the other side of a limit as it is printed: 25.0088 is over a limit of 25.0086, and under one that says 25.009. */
const limitDp = (g: Graph, d = read(g)): number => {
  const least = kindOf(g) === "c" ? 1 : Math.max(dpOf(g, d), Math.min(1, (g.col("v")?.dp ?? 0) + 1)),
    told = (dp: number) =>
      d.P.every((p) => {
        const [hi, lo] = [Number(p.hi.toFixed(dp)), p.lo === null ? null : Number(p.lo.toFixed(dp))];
        return p.v > p.hi + 1e-9 === p.v > hi + 1e-9 && (lo === null || p.v < p.lo! - 1e-9 === p.v < lo - 1e-9);
      });
  return [least, least + 1, least + 2].find(told) ?? least;
};
const val = (g: Graph, v: number, dp = dpOf(g)) => say(v, dp, unitOf(g)),
  called = (g: Graph) => low(g.name("v")),
  ownHead = (g: Graph) => g.headed(g.name("v"), share(g) ? "%" : unitOf(g));

/** "mins" and "minutes" are written "min", as the rest of the engine has them. */
const tidyUnit = (u: string): string => {
  const n = normaliseUnit(u);
  return /^min(?:ute)?s$/i.test(n) ? "min" : /^(?:hrs?|hours?)$/i.test(n) ? "h" : /^sec(?:ond)?s?$/i.test(n) ? "s" : n;
};
function build(f: Found, told: Told, t: Parameters<Form["offers"]>[0], text: string) {
  const unit = f.unit && tidyUnit(f.unit),
    names = f.pts.map((p, k) => (f.pts.findIndex((q) => q.name === p.name) === k ? p.name : `${p.name} (${k + 1})`)),
    rows = f.pts.flatMap((p, k) => p.v.map((v) => ({ k, v, p }))),
    m0 = told.measure?.trim(),
    tail = /,\s*([^,]+)$/.exec(m0 ?? "")?.[1]?.trim() ?? "",
    m = tail && (unit || f.kind === "p") && (isUnit(tail) || tidyUnit(tail) === unit) ? m0!.replace(/,\s*[^,]+$/, "") : m0,
    rate1 = f.kind === "p" ? `Share ${low(f.heading).replace(/^(?:number|no\.?|count) (?:of )?/, "")}` : f.heading;
  const y = cap(m || rate1 || "Reading"),
    data = {
      rows: rows.length,
      cols: [
        groups(
          "name",
          rows.map((r) => names[r.k]!),
          names,
        ),
        made(
          "v",
          rows.map((r) => r.v),
          f.dp,
          unit,
        ),
        ...(f.pts.some((p) => p.n && !p.r)
          ? [
              made(
                "n",
                rows.map((r) => r.p.n ?? null),
                f.pts.some((p) => !Number.isInteger(p.n ?? 0)) ? 1 : 0,
              ),
            ]
          : []),
        ...(f.pts.some((p) => p.r !== undefined)
          ? [
              made(
                "r",
                rows.map((r) => r.p.r ?? null),
                Math.max(f.dp, 1),
                unit,
              ),
            ]
          : []),
      ],
    };
  const how: Record<Kind, string> = {
    x:
      f.way === "sd"
        ? "The limits are the average, three standard deviations either side."
        : "The limits are the average, 2.66 times the usual step from one reading to the next either side.",
    xbar: "The limits come from how far apart the readings in each sample are, as an averages and range chart works them out.",
    p: "The limits are three standard errors either side of the overall share, and wider where fewer were looked at.",
    u: "The limits are three standard errors either side of the overall rate, and wider where less was looked at.",
    c: "The limits are the average count, three times its square root either side.",
  };
  return finish(
    control,
    {
      t,
      data,
      y: ["v"],
      names: { name: f.along, v: y, n: "Looked at", r: "Range", row: f.noun, rows: plural(f.noun, 2) },
      set: {
        kind: f.kind,
        way: f.way,
        noun: f.noun,
        ...(f.size ? { size: f.size } : {}),
        ...(f.item ? { item: plural(f.item, 2) } : {}),
        ...(f.split.length ? { split: f.split, what: f.change } : {}),
        ...(f.base ? { base: f.base } : {}),
        ...(f.given ? { given: f.given.map((v) => v ?? 0) } : {}),
      },
      notes: [
        f.given ? "The limits are the ones the write-up gives." : how[f.kind],
        ...(f.base ? [`They were worked out from the first ${f.base} ${plural(f.noun, 2)}.`] : []),
      ],
    },
    { ...told, strong: [] },
    text,
  );
}

/* ---------------- drawing ---------------- */

/** Where the limits run, drawn flat, or in steps where each point has a size of its own. */
const rail = (P: Pt[], x: (k: number) => number, y: (v: number) => number, half: number, of: (p: Pt) => number | null): string => {
  let d = "",
    was: ReturnType<typeof r1> | null = null;
  P.forEach((p, i) => {
    const v = of(p);
    if (v === null) {
      was = null;
      return;
    }
    const Y = r1(y(v));
    d += was === null || P[i - 1]!.part !== p.part ? `M${r1(x(p.k) - half)} ${Y}` : was !== Y ? `V${Y}` : "";
    d += `H${r1(x(p.k) + half)}`;
    was = Y;
  });
  return d;
};
function ends(P: Pt[], inner: boolean): [number, number] {
  const v = P.flatMap((p) => [p.v, p.hi, p.lo ?? p.mid, ...(inner ? p.all : [])]);
  const lo = Math.min(...v),
    hi = Math.max(...v);
  return [lo, hi];
}
/** How many of a run are past the limit too: a run that far out is more than a little high. */
const beyondOf = (P: Pt[], r: { from: number; to: number; side: number }): string => {
  const mine = P.slice(r.from, r.to + 1),
    past = mine.filter((p) => p.out === r.side).length;
  return past > 1 ? `, ${past === mine.length ? "all" : past} past the ${r.side > 0 ? "upper" : "lower"} limit` : "";
};
const saysRun = (side: number, beyond: string, phone: boolean): { text: string }[] => {
  const a = `${side > 0 ? "above" : "below"} the middle`;
  return phone && beyond ? [{ text: `${a},` }, { text: beyond.slice(2) }] : [{ text: a + beyond }];
};
function draw(s: Scene, g: Graph): void {
  const d = read(g),
    { P, parts } = d;
  if (P.length < 2) {
    s.h = 60;
    return;
  }
  const H = hot(g, d),
    f = focus(g, d),
    z = s.tag,
    big = s.phone ? 21 : 25,
    xbar = kindOf(g) === "xbar" && P.some((p) => p.all.length > 1),
    n = P.length,
    isHot = new Set(H),
    stepped = share(g) || rate(g);
  const [lo0, hi] = ends(P, xbar),
    down = f === "run" && run(P)!.side < 0 ? run(P)! : null,
    /* Room under the readings for the bracket and its words, which stand below a run that sank. */ need = down
      ? big * LEAD + z * LEAD * saysRun(-1, beyondOf(P, down), s.phone).length + 24
      : 0,
    lo = down ? lo0 - (hi - lo0) * Math.max(0.25, need / ((s.phone ? 236 : 268) - need)) : lo0,
    span = hi - lo,
    [L, U] = [
      P.every((p) => p.lo === null) || ((stepped || kindOf(g) === "c") && lo < span * 0.4) ? Math.min(0, lo) : lo - span * 0.05,
      hi + span * (f === "part" ? 0.03 : 0.12),
    ],
    T = ticks(L, U, s.phone ? 3 : 4).map((t) => (share(g) ? { ...t, text: `${t.text}%` } : t)),
    end = parts.at(-1)!,
    ld = limitDp(g);
  const tags: { v: number; text: string; name: string }[] = [
    { v: end.hi, text: number(end.hi, ld), name: s.phone ? "upper" : "upper limit" },
    { v: end.mid, text: number(end.mid, ld), name: s.phone ? "middle" : "middle" },
    ...(end.lo === null ? [] : [{ v: end.lo, text: number(end.lo, ld), name: s.phone ? "lower" : "lower limit" }]),
  ].map((q) => ({ ...q, text: share(g) ? `${q.text}%` : q.text }));
  const tagW = Math.max(...tags.map((q) => Math.max(s.m(q.text, z, "b"), s.m(q.name, z, "r")))) + 10,
    left = Math.ceil(Math.max(...T.map((t) => s.m(t.text, tickSize(s), "r")))) + 12,
    right = s.w - EDGE - tagW,
    rowH = s.size([{ text: "x" }]).h,
    headH = rowH + Math.max(0, nameRows(s, ownHead(g)).length - 1) * tickSize(s) * LEAD,
    up = f === "run" && run(P)!.side > 0,
    tallHead = f === "part" ? big * LEAD + z * LEAD * 1.1 : up ? big * LEAD + z * LEAD * saysRun(1, beyondOf(P, run(P)!), s.phone).length - 4 : 0,
    top = headH + 16 + tallHead,
    foot = top + (s.phone ? 236 : 268),
    half = (right - left) / n / 2,
    x = (k: number) => left + (k + 0.5) * half * 2,
    y = scale(L, U, foot, top),
    rad = Math.max(1.5, Math.min(s.phone ? 4 : 5, half * 0.72 + 0.6));
  leftAxis(s, y, T, left, right, ownHead(g), 0);
  // The limits, and the middle between them.
  s.line(
    "ground>guides",
    rail(P, x, y, half, (p) => p.mid),
    "gx-axis",
  );
  s.line("ground>guides", rail(P, x, y, half, (p) => p.hi) + rail(P, x, y, half, (p) => p.lo), "gx-axis gx-gap");
  if (stepped) for (const p of P) for (const v of [p.hi, p.lo]) if (v !== null) s.room.line([x(p.k) - half, y(v)], [x(p.k) + half, y(v)], 1, true);
  for (const q of stepped ? [] : parts)
    for (const v of [q.hi, q.mid, q.lo]) if (v !== null) s.room.line([x(q.from) - half, y(v)], [x(q.to) + half, y(v)], 1, true);
  {
    let at = -Infinity;
    const Y = tags.map((q) => ({ ...q, y: y(q.v) })).sort((a, b) => a.y - b.y),
      h = rowH * 2 - 2;
    for (const q of Y) {
      const c = Math.max(q.y, at + h + 2);
      at = c;
      beside(
        s,
        "groups>guides",
        [
          { text: q.text, weight: "b" },
          { text: q.name, tone: "muted" },
        ],
        right + 8,
        c,
      );
    }
  }
  fine(s, "ground", "quiet", P.map((p, i) => `${i && P[i - 1]!.part === p.part ? "L" : "M"}${r1(x(p.k))} ${r1(y(p.v))}`).join(""), 1);
  if (xbar) {
    s.marks(
      "marks",
      "quiet",
      P.flatMap((p) => p.all.map((v): [number, number] => [x(p.k), y(v)])),
      Math.max(1.1, rad * 0.42),
      { halo: false },
    );
    for (const p of P) for (const v of p.all) s.room.dot(x(p.k), y(v));
  }
  const at = (l: Pt[]) => l.map((p): [number, number] => [x(p.k), y(p.v)]);
  dots(s, "marks", "soft", at(P.filter((p) => !isHot.has(p.k))), rad);
  dots(s, "finding", "strong", at(P.filter((p) => isHot.has(p.k))), rad * (f === "out" ? 1.35 : 1.1));
  const box = { x: left, y: headH + 2, w: right - left, h: foot - headH },
    named = (p: Pt) =>
      (share(g) || rate(g)) && !(g.brief && P.filter((q) => q.out).length > 1)
        ? `${cap(p.name)}, ${number(p.all[0]!, 0)} of ${number(p.n ?? 0, 0)}`
        : cap(p.name);
  if (f === "part") {
    const what = set<string[]>(g, "what", []),
      wide = (q: Part) => x(q.to) - x(q.from) + 2 * half;
    parts.forEach((q, j) => {
      const last = j === parts.length - 1,
        own = g.brief ? "" : (what[j] ?? ""),
        name = cap(
          !own
            ? j
              ? "after"
              : "before"
            : what[0]
              ? own
              : j
                ? /^(?:after|since|with|new)/i.test(own)
                  ? /^new\b/i.test(own)
                    ? `with the ${own}`
                    : own
                  : `after the ${own}`
                : "before",
        ),
        cx = (x(q.from) + x(q.to)) / 2,
        fit = s.m(name, z, "b") < wide(q) - 6 ? name : last ? "After" : "Before";
      s.write(
        last ? "finding" : "groups>guides",
        [
          { text: val(g, q.mid, ld), size: big, weight: "f", ...(last ? {} : { tone: "muted" as const }) },
          { text: fit, ...(last ? { weight: "b" as const } : { tone: "muted" as const }) },
        ],
        cx,
        headH + 8,
        "middle",
      );
      if (j) upright(s, "guides", x(q.from) - half, headH + 10, foot, "gx-axis");
    });
  } else if (f === "run") {
    const r = run(P)!,
      mine = P.slice(r.from, r.to + 1),
      tips = mine.flatMap((p) => [p.v, ...(xbar ? p.all : [])]).map(y),
      edge = r.side > 0 ? Math.min(...tips) : Math.max(...tips),
      beyond = beyondOf(P, r),
      by = edge + (r.side > 0 ? -12 : 12),
      a = x(r.from) - half * 0.6,
      b = x(r.to) + half * 0.6;
    s.line("finding", `M${r1(a)} ${r1(by - r.side * -5)}V${r1(by)}H${r1(b)}V${r1(by - r.side * -5)}`, "gx-lead");
    const lines = [{ text: `${mine.length} in a row`, size: big, weight: "f" as const }, ...saysRun(r.side, beyond, s.phone)],
      q = s.size(lines),
      cx = Math.max(left + q.w / 2, Math.min(right - q.w / 2, (a + b) / 2));
    const yy =
      [0, 6, 12, 18, 24, 30, 38, 46, 54, 62, 70, 80]
        .map((off) => (r.side > 0 ? by - 5 - q.h - off : by + 5 + off))
        .find(
          (v) =>
            v > headH + 2 &&
            v + q.h < foot + 4 &&
            s.room.free({ x: cx - q.w / 2, y: v, w: q.w, h: q.h }, 2) &&
            s.room.clear({ x: cx - q.w / 2, y: v, w: q.w, h: q.h }),
        ) ?? -1;
    if (yy > headH) s.write("finding", lines, cx, yy, "middle", { halo: true });
    else
      near(s, "finding", `in a row ${r.side > 0 ? "above" : "below"} the middle${beyond}`, { x: (a + b) / 2, y: by }, box, {
        big: String(mine.length),
      });
  } else {
    const O = (P.some((p) => p.out) ? P.filter((p) => p.out) : H.length < P.length ? P.filter((p) => isHot.has(p.k)) : []).sort(
        (a, b) => Math.abs(b.v - b.mid) / (b.hi - b.mid) - Math.abs(a.v - a.mid) / (a.hi - a.mid),
      ),
      shown = O.slice(0, s.phone ? 4 : 6);
    let lost = 0;
    shown.forEach((p, j) => {
      const to = { x: x(p.k), y: y(p.v), r: rad * 1.35 },
        next = shown.filter((o) => o !== p && Math.abs(x(o.k) - x(p.k)) < 90 && Math.abs(y(o.v) - y(p.v)) < 60),
        aside = next.length ? Math.sign(p.k - next[0]!.k) : 0,
        pref: [number, number] = [aside * 2, p.out > 0 ? -1 : 1],
        box1 = aside < 0 ? { ...box, w: x(p.k) + 8 - box.x } : aside > 0 ? { ...box, x: x(p.k) - 8, w: box.x + box.w - x(p.k) + 8 } : box;
      if (
        !near(s, "finding", named(p), to, box1, { bold: !j, ...(O.length < 4 ? { big: val(g, p.v) } : {}), prefer: pref, max: 150, far: 60 }) &&
        !near(s, "finding", cap(p.name), to, box1, { prefer: pref, far: 120 })
      )
        lost++;
    });
    if (O.length - shown.length + lost > 0)
      under(s, `${O.length - shown.length + lost} more outside ${O.length - shown.length + lost > 1 ? "are" : "is"} named when pressed.`, true);
  }
  const step = Math.max(1, Math.ceil(n / (s.phone ? 4 : 8))),
    nice1 = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((q) => q >= step) ?? step,
    short1 = (p: Pt) => p.name.replace(new RegExp(`^${noun(g)} `, "i"), ""),
    num = /^\d+$/.test(short1(P[0]!)),
    T2 = P.filter((p) => (num ? Number(short1(p)) % nice1 === 0 || p.k === 0 : p.k % step === 0)).map((p) => ({ v: p.k, text: short1(p) }));
  const X = Object.assign((k: number) => x(k), { back: (q: number) => q, lo: 0, hi: n - 1, log: false });
  s.h = footAxis(s, X, T2, foot, left, right, num || noun(g) !== "reading" ? cap(num ? noun(g) : g.name("name")) : g.name("name"));
  if (xbar) under(s, `Each pale dot is one reading; the limits are for the averages.`, true);
  answers(
    s,
    control,
    g,
    P.map((p): Mark => ({ x: x(p.k), y: y(p.v), k: p.k, shade: isHot.has(p.k) ? "strong" : "soft" })),
    H,
  );
}

const WHOLE = (g: Graph) => plural(noun(g), 2);
export const control: Form = {
  id: "control",
  offers(t, m) {
    return find(t, m)
      .slice(0, 1)
      .map(
        (f): Offer => ({
          form: "control",
          table: t.id,
          parts: f.parts,
          says: `each ${f.noun} in order against the limits it should keep to, the ones outside dark`,
        }),
      );
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t, m)[0];
    return t && f
      ? build(f, told, t, m.wrote ?? m.text)
      : { miss: "no readings in order", ask: "Which column has the readings, in the order they were taken?" };
  },
  facts(g) {
    const d = read(g),
      { P, parts } = d,
      dp = Math.max(limitDp(g), g.col("v")?.dp ?? 0),
      unit = unitOf(g),
      O = P.filter((p) => p.out),
      r = run(P),
      many = WHOLE(g),
      what = called(g),
      out: Vouched[] = [],
      put = (key: string, value: number, says: string, o: Partial<Vouched> = {}) => {
        if (Number.isFinite(value) && !out.some((q) => q.key === key)) out.push({ key, value, dp, ...(unit ? { unit } : {}), says, ...o });
      },
      bare = { unit: undefined, dp: 0 };
    if (!P.length) return out;
    put("out", O.length, `${many} outside beyond out of over the limits`, { ...bare, of: P.length, whole: "all" });
    put("in", P.length - O.length, `${many} inside within in the limits control`, { ...bare, of: P.length, whole: "all" });
    put("in%", (100 * (P.length - O.length)) / P.length, `${many} inside within in the limits`, { unit: "%", dp: 1 });
    put("out%", (100 * O.length) / P.length, `${many} outside the limits`, { unit: "%", dp: 1 });
    put("all", P.length, `${many} in all`, bare);
    if (r) put("run", r.to - r.from + 1, `${many} in a row ${r.side > 0 ? "above over high" : "below under low"} the middle average`, bare);
    for (const p of P.filter((q) => q.out).concat(P.filter((q) => !q.out))) {
      put(`v:${p.name}`, p.v, `${what} at ${p.name}`);
      if (p.n && kindOf(g) !== "xbar") put(`c:${p.name}`, p.all[0]!, `count of ${what} at ${p.name}`, { ...bare, of: p.n });
    }
    parts.forEach((q, j) => {
      const w = parts.length < 2 ? "" : j ? ` after since new ${set<string[]>(g, "what", [])[j] ?? ""} to` : " before old from";
      put(`mid:${j}`, q.mid, `average middle usual centre ${what}${w}`);
      put(`hi:${j}`, q.hi, `upper limit highest it should go${w}`);
      if (q.lo !== null) {
        put(`lo:${j}`, q.lo, `lower limit lowest it should go${w}`);
        put(`wide:${j}`, q.hi - q.lo, `width between the limits spread${w}`);
      }
    });
    if (parts.length > 1) {
      const a = parts[0]!,
        b = parts.at(-1)!;
      put(
        "moved",
        Math.abs(b.mid - a.mid),
        `moved changed ${b.mid < a.mid ? "less fell lower down cut" : "more rose higher up"} by`,
        share(g) ? { unit: "points" } : {},
      );
      if (a.mid)
        put("moved%", Math.abs(b.mid / a.mid - 1) * 100, `${b.mid < a.mid ? "less fell lower down cut fewer" : "more rose higher up"} by`, {
          unit: "%",
          dp: 1,
        });
      const wa = a.hi - (a.lo ?? 0),
        wb = b.hi - (b.lo ?? 0);
      put("narrow%", Math.abs(wb / wa - 1) * 100, `${wb < wa ? "narrower less closer steadier spread" : "wider more spread"} by`, {
        unit: "%",
        dp: 1,
      });
      if (O.length) {
        put("out0", P.filter((p) => p.out && p.part === 0).length, `${many} outside before`, { ...bare });
      }
    }
    if (r) {
      put("run:first", Number(/\d+$/.exec(P[r.from]!.name)?.[0] ?? r.from + 1), `run started from ${noun(g)}`, bare);
      put("run:avg", mean(P.slice(r.from, r.to + 1).map((p) => p.v)), `average ${what} in the run`);
    }
    put(
      "total",
      P.reduce((n, p) => n + (kindOf(g) === "xbar" ? p.all.length : (p.n ?? 1)), 0),
      "readings looked at in all",
      bare,
    );
    return out.slice(0, 700);
  },
  draw,
  tile(s, g) {
    const d = read(g),
      { P } = d,
      H = s.tall ?? s.w * 0.75;
    s.h = H;
    if (P.length < 2) return;
    const hs = new Set(hot(g, d)),
      [lo, hi] = ends(P, false),
      pad = 10,
      half = (s.w - 2 * pad) / P.length / 2,
      x = (k: number) => pad + (k + 0.5) * half * 2,
      y = scale(lo, hi, H - pad, pad),
      rad = Math.max(1.6, Math.min(6, half * 0.8 + 0.8));
    s.line(
      "ground",
      rail(P, x, y, half, (p) => p.mid),
      "gx-axis",
    );
    s.line("guides", rail(P, x, y, half, (p) => p.hi) + rail(P, x, y, half, (p) => p.lo), "gx-axis gx-gap");
    fine(s, "ground", "quiet", P.map((p, i) => `${i && P[i - 1]!.part === p.part ? "L" : "M"}${r1(x(p.k))} ${r1(y(p.v))}`).join(""), 1.4);
    const at = (h: boolean) => P.filter((p) => hs.has(p.k) === h).map((p): [number, number] => [x(p.k), y(p.v)]);
    s.marks("marks", "soft", at(false), rad, { halo: false });
    s.marks("finding", "strong", at(true), rad * 1.4, { halo: true });
    answers(
      s,
      control,
      g,
      P.map((p) => ({ x: x(p.k), y: y(p.v), k: p.k, shade: hs.has(p.k) ? ("strong" as const) : ("soft" as const) })),
      [...hs],
    );
  },
  count(g, short) {
    const { P } = read(g),
      w = noun(g),
      size = set(g, "size", 0),
      xbar = kindOf(g) === "xbar" && P.some((p) => p.all.length > 1);
    if (short)
      return xbar
        ? `Each large dot averages ${P.every((p) => p.all.length === size) ? `${size} small ones` : "the small ones at its place"}. Dashed lines mark the usual range.`
        : `One dot a ${w}, in order. Dashed lines mark its usual range.`;
    return `${number(P.length)} ${WHOLE(g)} in order, ${xbar ? `each large dot the average of ${size}${set(g, "item", "") ? ` ${set(g, "item", "")}` : ""}` : "one dot each"}. Between the dashed lines is the usual variation.`;
  },
  speak(g) {
    const d = read(g),
      { P, parts } = d,
      O = P.filter((p) => p.out),
      r = run(P),
      ld = limitDp(g),
      one = (q: Part) => `the middle is ${val(g, q.mid, ld)} and the limits ${q.lo === null ? "nothing" : val(g, q.lo, ld)} and ${val(g, q.hi, ld)}`;
    if (!P.length) return "There are no readings.";
    return `${P.length} ${WHOLE(g)}; ${parts.map((q, j) => (parts.length > 1 ? `${j ? "after" : "before"} the change ${one(q)}` : one(q))).join("; ")}. ${
      O.length
        ? `Outside: ${O.slice(0, 12)
            .map((p) => `${p.name}, ${val(g, p.v)}`)
            .join("; ")}${O.length > 12 ? `; and ${O.length - 12} more` : ""}.`
        : "None is outside."
    }${r ? ` ${r.to - r.from + 1} in a row are ${r.side > 0 ? "above" : "below"} the middle, from ${P[r.from]!.name}.` : ""}`;
  },
  table(g) {
    const { P } = read(g),
      ld = limitDp(g),
      n = !!g.col("n");
    return {
      heads: [cap(noun(g)), g.name("v"), ...(n ? ["Count", "Out of"] : []), "Lower limit", "Middle", "Upper limit", "Where it is"],
      rows: P.length
        ? P.map((p) => [
            p.name,
            val(g, p.v),
            ...(n ? [number(p.all[0]!, 0), number(p.n ?? 0, g.col("n")!.dp ?? 0)] : []),
            p.lo === null ? "none" : val(g, p.lo, ld),
            val(g, p.mid, ld),
            val(g, p.hi, ld),
            p.out > 0 ? "above the limits" : p.out < 0 ? "below the limits" : "inside",
          ])
        : [["none", ...(n ? ["", ""] : []), "", "", "", "", ""]],
    };
  },
  press(g, k) {
    const d = read(g),
      p = d.P[k]!,
      shade: Shade = hot(g, d).includes(k) ? "strong" : "soft",
      ld = limitDp(g);
    return {
      title: cap(p.name),
      rows: [
        { shade, text: `${g.name("v")} ${val(g, p.v)}` },
        ...(p.n && kindOf(g) !== "xbar"
          ? [{ text: `${number(p.all[0]!, 0)} of ${number(p.n, g.col("n")?.dp ?? 0)}` }]
          : p.all.length > 1
            ? [
                {
                  text: `Average of ${p.all
                    .slice(0, 12)
                    .map((v) => number(v, g.col("v")?.dp ?? 0))
                    .join(", ")}`,
                },
              ]
            : []),
        {
          text: p.out
            ? `${p.out > 0 ? `Above the upper limit, ${val(g, p.hi, ld)}` : `Below the lower limit, ${val(g, p.lo!, ld)}`}`
            : `Inside the limits, ${p.lo === null ? 0 : number(p.lo, ld)} to ${val(g, p.hi, ld)}`,
        },
      ],
    };
  },
  own(g) {
    const d = read(g),
      { P, parts } = d,
      O = P.filter((p) => p.out),
      r = run(P),
      ld = limitDp(g);
    if (!P.length) return "No readings to show";
    if (parts.length > 1) return `The middle went from ${val(g, parts[0]!.mid, ld)} to ${val(g, parts.at(-1)!.mid, ld)}`;
    if (O.length === 1) return `${cap(O[0]!.name)} went ${O[0]!.out > 0 ? "above the upper" : "below the lower"} limit`;
    if (O.length) return `${O.length} of ${P.length} ${WHOLE(g)} went outside the limits`;
    if (r) return `${r.to - r.from + 1} ${WHOLE(g)} in a row were ${r.side > 0 ? "above" : "below"} the middle`;
    return `All ${P.length} ${WHOLE(g)} stayed inside the limits`;
  },
  means(g, a): Fault[] {
    const d = read(g),
      { P } = d,
      t = a.title ?? titleOf(g),
      O = P.filter((p) => p.out),
      out: Fault[] = [];
    if (P.length < 6) return [{ rule: "M7", what: "fewer than six points", ask: "What were the readings, in the order they were taken?" }];
    if (g.r.origin === "code") return t === control.own(g) ? [] : [{ rule: "M11", what: "the rows have changed since this title was worked out" }];
    const n1 = /\b(?:one|a single) (?:\w+ )?(?:in|of|out of|went|was|left|broke|fell|had)\b|\bonly one\b|\bonce\b/i.test(t)
      ? 1
      : /\btwice\b/i.test(t)
        ? 2
        : /\bthree times\b/i.test(t)
          ? 3
          : 0;
    if (n1 && d.parts.length < 2 && O.length !== n1 && !SHIFT.test(t))
      out.push({ rule: "M11", what: `the title says ${n1} and ${O.length} went outside` });
    const steady = STEADY.test(t),
      outs = OUT.test(t) && !(NOT.test(t) && !/\bnot in control\b/i.test(t));
    if (
      steady &&
      !outs &&
      !EXCEPT.test(t) &&
      !/\b\d+ (?:of|out of)\b|%|\b(?:most|nearly all|almost all)\b/i.test(t) &&
      O.length &&
      !(d.parts.length > 1 && !O.some((p) => p.part === d.parts.length - 1))
    )
      out.push({ rule: "M11", what: `the title says it kept to its limits and ${O.length} went outside` });
    if (outs && /\blimits?\b|\bcontrol\b/i.test(t) && !O.length)
      out.push({ rule: "M11", what: "the title says it went outside its limits and nothing did" });
    if (SHIFT.test(t) && d.parts.length < 2 && !(O.length && OUT.test(t)) && !run(P) && !NOT.test(t))
      out.push({ rule: "M11", what: "the title says it moved, and no eight readings in a row are on one side of the middle" });
    // A point the title names as outside has to be outside.
    const said1 = outs ? P.filter((p) => new RegExp(`\\b${p.name.replace(/[^\w ]/g, ".")}\\b`, "i").test(t)) : [];
    if (said1.length && said1.every((p) => !p.out)) out.push({ rule: "M11", what: `${said1[0]!.name} is inside the limits` });
    return out;
  },
};
