import { fromFile as crossed } from "./boxes-cross";
import * as E from "./boxes-each";
import {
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
  headed,
  inside,
  listCalled,
  kept,
  LEAD,
  low,
  made,
  namer,
  number,
  numbers,
  plainScale,
  r1,
  say,
  scale,
  set,
  short,
  squash,
  titleOf,
  under,
  upright,
  word,
  type Axis,
} from "./kit";
import { cellNumber, isUnit, normaliseUnit } from "../num";
import type { Line } from "@/components/graphs/draw/scene";
import type { Col } from "../table";
import type { Fault, Form, Graph, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Groups known only by a few numbers each: the least, the quarters, the middle and the most, or an average with a standard deviation. The file has no
 * single readings, so none are drawn. A row is a fine line from its least to its most, heavier over the middle half, with the middle one marked, and one
 * row says in words what its parts hold.
 *
 * On the recipe: `set.way` is "quarters" or "sd", `set.log` that each step along is ten times the last.
 */
type Row = { name: string; mid: number; q1?: number; q3?: number; lo?: number; hi?: number; sd?: number; n?: number };
type Box = Row & { i: number };
type Found = {
  rows: Row[];
  parts: Record<string, string>;
  way: "quarters" | "sd";
  dp: number;
  unit?: string;
  heading: string;
  /** The file's own heading over the names. */ called?: string;
};
const FULL = 9,
  NAMES = 16,
  MOST = 40;
const LEAST = /^(?:min(?:imum)?|least|lowest|smallest|0(?:th|\s?%)?(?: percentile)?|p0|low)$/i,
  Q1 = /^(?:q1|q_1|(?:1st|first|lower) quartile|25(?:th|\s?%)?(?: ?(?:percentile|centile|pct))?|p_?25|lq|lower quarter)$/i,
  MID = /^(?:median|med|q2|50(?:th|\s?%)?(?: ?(?:percentile|centile|pct))?|p_?50|middle|mdn)$/i,
  Q3 = /^(?:q3|q_3|(?:3rd|third|upper) quartile|75(?:th|\s?%)?(?: ?(?:percentile|centile|pct))?|p_?75|uq|upper quarter)$/i,
  TOP = /^(?:max(?:imum)?|most|highest|largest|100(?:th|\s?%)?(?: percentile)?|p100|high)$/i;
const MEAN = /^(?:mean|average|avg|m)$/i,
  SD = /^(?:sd|s\.d\.?|std\.?(?:[\s_-]?dev(?:iation)?\.?)?|stdev|standard deviation|st\.? ?dev\.?|sigma)$/i,
  COUNT =
    /^(?:n|count|no\.?|number|sample(?: size)?|(?:number of |no\. of )?(?:patients|participants|people|subjects|children|adults|students|pupils|animals|plants|plots|cases|staff|runners|readings))$/i;
const PARTS = { lo: LEAST, q1: Q1, mid: MID, q3: Q3, hi: TOP, mean: MEAN, sd: SD, n: COUNT } as const;
type Part = keyof typeof PARTS;
/** Rows of different things, each with its own unit, can't share a scale. */
const UNLIKE =
  /^(?:variables?|characteristics?|measures?|metrics?|features?|parameters?|statistics?|outcomes?|columns?|fields?|attributes?|propert(?:y|ies)|quantity)$/i;
/** "Wait_median (min)" is a median, of the wait, in minutes. */
function read(h: string): { part?: Part; rest: string } {
  const t = squash(
      h
        .replace(/[_.]+/g, " ")
        .replace(/\s*[([][^)\]]*[)\]]/g, " ")
        .replace(/,.*$/, ""),
    ),
    w = t.split(/\s+/);
  for (const [k, re] of Object.entries(PARTS) as [Part, RegExp][]) if (re.test(t)) return { part: k, rest: "" };
  for (const n of [1, 2])
    for (const end of [true, false]) {
      if (w.length <= n) continue;
      const bit = (end ? w.slice(-n) : w.slice(0, n)).join(" "),
        rest = (end ? w.slice(0, -n) : w.slice(n)).join(" ").replace(/^(?:of|for)\s/i, "");
      for (const [k, re] of Object.entries(PARTS) as [Part, RegExp][])
        if (k !== "n" && re.test(bit) && !/^(?:low|high|most|m|middle|med)$/i.test(bit)) return { part: k, rest };
    }
  return { rest: t };
}
const unitIn = (...h: (string | undefined)[]): string | undefined => {
  for (const s of h)
    for (const q of [...(s ?? "").matchAll(/[([]([^)\]]{1,14})[)\]]|,\s*([^,()]{1,10})$/g)]) {
      const u = (q[1] ?? q[2] ?? "").trim();
      if (isUnit(u)) return tidyUnit(u);
    }
  return undefined;
};
const tidyUnit = (u: string): string => {
  const n = normaliseUnit(u);
  return /^min(?:ute)?s$/i.test(n) ? "min" : /^(?:hrs?|hours?)$/i.test(n) ? "h" : /^sec(?:ond)?s?$/i.test(n) ? "s" : n;
};
const holds = (r: Row): boolean => {
  const o = [r.lo, r.q1, r.mid, r.q3, r.hi].filter((v): v is number => v !== undefined);
  return o.every((v, k) => !k || v >= o[k - 1]! - 1e-9);
};
const dpOf = (s: string): number => /\.(\d+)/.exec(s)?.[1]?.length ?? 0;

function rowNames(t: Table): { at: (i: number) => string; head: string } | null {
  const one = namer(t);
  if (one) return { at: (i) => squash(one.raw[i] ?? ""), head: one.name };
  const w = t.cols.filter((c) => !c.made && !read(c.name).part && (c.type === "label" || c.type === "group")).slice(0, 3);
  for (const a of w)
    for (const b of w) {
      if (a === b || UNLIKE.test(a.name) || UNLIKE.test(b.name)) continue;
      const at = (i: number) => (a.raw[i] && b.raw[i] ? `${squash(a.raw[i]!)}, ${squash(b.raw[i]!)}` : ""),
        all = kept(t).map(at);
      if (all.length > 1 && all.every(Boolean) && new Set(all).size === all.length) return { at, head: a.name };
    }
  return null;
}
/** "Noise SD" is no spread of a "signal mean": each heading names a thing the other hasn't got. */
const apart = (a: string, b: string): boolean => {
  const w = (s: string) =>
      s
        .toLowerCase()
        .replace(/[([][^)\]]*[)\]]/g, " ")
        .split(/[^a-z]+/)
        .filter((q) => q.length > 2),
    A = w(a),
    B = w(b);
  return A.some((q) => !B.includes(q)) && B.some((q) => !A.includes(q));
};
function find(t: Table): Found[] {
  const out: Found[] = [],
    done = (f: Found) => {
      f.rows = f.rows.filter((r) => r.name && !/^(?:total|all|overall)$/i.test(r.name));
      if (
        f.rows.length >= 2 &&
        f.rows.length <= MOST &&
        f.rows.every(holds) &&
        new Set(f.rows.map((r) => r.name)).size === f.rows.length &&
        f.rows.some((r) => (r.sd ?? 0) > 0 || (r.q3 !== undefined && r.q3 > r.q1!))
      )
        out.push(f);
    };
  const cs = numbers(t).filter((c) => c.type !== "date"),
    names = rowNames(t),
    over = [t.caption, ...(t.over ?? [])].filter(Boolean).join(" ");
  // Software prints the least, the quarters and the most down the side, with a column for each group.
  const side = t.cols.find(
    (c) => !c.made && c.raw.some((r) => Q1.test(r.trim())) && c.raw.some((r) => MID.test(r.trim())) && c.raw.some((r) => Q3.test(r.trim())),
  );
  if (side) {
    const cols = cs.filter((c) => c !== side),
      w = cols.map((c) => c.name.toLowerCase().split(/[\s_]+/)),
      like = cols.length > 1 && (!!over || w[0]!.some((x) => w.every((l) => l.includes(x)))),
      at = (re: RegExp) => side.raw.findIndex((r) => re.test(r.trim())),
      v = (c: Col, re: RegExp) => {
        const i = at(re);
        return i >= 0 && has(c, i) ? c.num![i]! : undefined;
      };
    if (like) {
      const same = w[0]!.filter((x) => w.every((l) => l.includes(x)));
      done({
        rows: cols.flatMap((c, k) => {
          const mid = v(c, MID),
            q1 = v(c, Q1),
            q3 = v(c, Q3);
          return mid === undefined || q1 === undefined || q3 === undefined
            ? []
            : [
                {
                  name: cap(w[k]!.filter((x) => !same.includes(x)).join(" ") || c.name),
                  mid,
                  q1,
                  q3,
                  lo: v(c, LEAST),
                  hi: v(c, TOP),
                  n: v(c, COUNT),
                },
              ];
        }),
        parts: { mid: cols[0]!.name, name: side.name },
        way: "quarters",
        dp: Math.min(3, Math.max(...cols.map((c) => dpOf(c.raw[at(MID)] ?? "")))),
        heading: cap(same.join(" ")),
        ...(unitIn(...cols.map((c) => c.name), over) ? { unit: unitIn(...cols.map((c) => c.name), over)! } : {}),
      });
    }
    return out;
  }
  if (
    !names ||
    UNLIKE.test(names.head) ||
    kept(t).filter((i) => /\([^)]*\)\s*$/.test(names.at(i)) && isUnit(/\(([^)]*)\)\s*$/.exec(names.at(i))![1]!)).length > 1
  )
    return out;
  const R = cs.map((c) => ({ c, ...read(c.name) })),
    v = (c: Col | undefined, i: number) => (c && has(c, i) ? c.num![i]! : undefined),
    n = headed(cs, COUNT),
    row = kept(t),
    tail = (s: string) => s.toLowerCase();
  for (const m of R.filter((q) => q.part === "mid" || q.part === "mean")) {
    const mate = (p: Part) =>
        (
          R.find((q) => q.part === p && tail(q.rest) === tail(m.rest)) ??
          (R.filter((q) => q.part === p && !apart(q.rest, m.rest)).length === 1 && R.filter((q) => q.part === p).length === 1
            ? R.find((q) => q.part === p)
            : undefined)
        )?.c,
      unit = m.c.unit ?? unitIn(m.c.name, over),
      base = { heading: m.rest || "", ...(unit ? { unit } : {}) };
    if (m.part === "mid") {
      const q1 = mate("q1"),
        q3 = mate("q3"),
        lo = mate("lo"),
        hi = mate("hi");
      if (q1 && q3)
        done({
          ...base,
          way: "quarters",
          dp: Math.min(3, Math.max(m.c.dp, q1.dp, q3.dp)),
          called: names.head,
          parts: { mid: m.c.name, q1: q1.name, q3: q3.name, ...(lo ? { lo: lo.name } : {}), ...(hi ? { hi: hi.name } : {}) },
          rows: row.flatMap((i) => {
            const a = v(m.c, i),
              b = v(q1, i),
              c = v(q3, i);
            return a === undefined || b === undefined || c === undefined
              ? []
              : [{ name: names.at(i), mid: a, q1: b, q3: c, lo: v(lo, i), hi: v(hi, i), n: v(n, i) }];
          }),
        });
    } else {
      const sd = mate("sd");
      if (sd && !out.some((f) => f.way === "quarters" && f.heading === base.heading))
        done({
          ...base,
          way: "sd",
          dp: Math.min(3, Math.max(m.c.dp, sd.dp)),
          called: names.head,
          parts: { mid: m.c.name, sd: sd.name },
          rows: row.flatMap((i) => {
            const a = v(m.c, i),
              s = v(sd, i);
            return a === undefined || s === undefined || s < 0 ? [] : [{ name: names.at(i), mid: a, sd: s, n: v(n, i) }];
          }),
        });
    }
  }
  // Both in one cell: "12 (8 to 19)" under "Median (IQR)", "5.2 ± 1.1" under "Mean ± SD".
  for (const c of t.cols.filter((q) => !q.made)) {
    const h = `${c.name} ${c.say ?? ""} ${over}`,
      iqr = /\b(?:iqr|quartiles?|inter-?quartile)\b/i.test(h) && /\bmed(?:ian)?\b/i.test(h),
      sd = /\b(?:sd|s\.d\.?|standard deviation)(?![a-z])/i.test(h);
    if (!iqr && !sd) continue;
    const N = "([-\u2212]?[\u00a3$\u20ac]?\\d[\\d,]*(?:\\.\\d+)?)\\s?[%a-z]*",
      re = iqr
        ? new RegExp(`^${N}\\s*[([]\\s*${N}\\s*(?:to|-|\u2013|\u2014|,|;)\\s*${N}\\s*[)\\]]$`, "i")
        : new RegExp(`^${N}\\s*(?:\u00b1|\\+/-|\\()\\s*${N}\\)?$`, "i"),
      cell = (i: number) => re.exec(squash(c.raw[i] ?? "").replace(/\u2212/g, "-")),
      num = (s: string) => cellNumber(s.replace(/[\u00a3$\u20ac,]/g, ""))?.v ?? Number(s.replace(/[^\d.-]/g, "")),
      got = row.filter((i) => cell(i));
    if (got.length < 2 || got.length < row.length * 0.8) continue;
    const unit = unitIn(c.name.replace(/[([]\s*(?:sd|iqr|n)\s*[)\]]/gi, ""), over),
      heading = squash(
        c.name
          .replace(/\b(?:median|mean|average|sd|s\.d\.|iqr|interquartile range|standard deviation)\b/gi, " ")
          .replace(/[\u00b1()[\],]|\+\/-/g, " "),
      ).replace(new RegExp(` ${unit ?? "~"}$`), "");
    done({
      rows: got.map((i) => {
        const q = cell(i)!,
          a = num(q[1]!),
          b = num(q[2]!);
        return { name: names.at(i), mid: a, ...(iqr ? { q1: b, q3: num(q[3]!) } : { sd: b }), n: v(n, i) };
      }),
      parts: { mid: c.name },
      way: iqr ? "quarters" : "sd",
      dp: Math.min(3, Math.max(...got.map((i) => dpOf(cell(i)![1]!)))),
      heading,
      ...(unit ? { unit } : {}),
    });
  }
  return out.slice(0, 3);
}

const quarters = (g: Graph) => set(g, "way", "quarters") === "quarters",
  unitOf = (g: Graph) => g.col("mid")?.unit,
  dpAt = (g: Graph) => g.col("mid")?.dp ?? 0;
function rowsOf(g: Graph): Box[] {
  const M = g.val("mid"),
    at = (p: string) => (g.col(p) ? g.val(p) : []),
    a = at("lo"),
    b = at("q1"),
    c = at("q3"),
    d = at("hi"),
    s = at("sd"),
    n = at("n"),
    ok = (v: number | null | undefined): v is number => v !== null && v !== undefined;
  const put = <K extends string>(k: K, v: number | null | undefined) => (ok(v) ? { [k]: v } : {}) as Partial<Record<K, number>>;
  return M.flatMap((mid, i) => {
    if (mid === null) return [];
    const lo = [a[i], b[i], c[i], d[i]],
      [l, q1, q3, h] = [
        ok(lo[0]) ? Math.min(lo[0], mid) : null,
        ok(lo[1]) ? Math.min(lo[1], mid) : null,
        ok(lo[2]) ? Math.max(lo[2], mid) : null,
        ok(lo[3]) ? Math.max(lo[3], mid) : null,
      ];
    return (quarters(g) && (q1 === null || q3 === null)) || (!quarters(g) && !ok(s[i]))
      ? []
      : [
          {
            i,
            name: word(g, "name", i),
            mid,
            ...put("lo", l),
            ...put("q1", q1),
            ...put("q3", q3),
            ...put("hi", h),
            ...put("sd", ok(s[i]) ? Math.abs(s[i]!) : null),
            ...put("n", n[i]),
          },
        ];
  });
}
const from = (r: Box) => r.q1 ?? r.mid - (r.sd ?? 0),
  to = (r: Box) => r.q3 ?? r.mid + (r.sd ?? 0),
  wide = (r: Box) => to(r) - from(r);
const said = (g: Graph, v: number) => say(v, dpAt(g), unitOf(g)),
  bare = (g: Graph, v: number) => (/^[\u00a3$\u20ac%]/.test(unitOf(g) ?? "") ? said(g, v) : number(v, dpAt(g)));
const what = (g: Graph) => (quarters(g) ? "middle one" : "average");

function build(f: Found, told: Told, t: Table, m: Material) {
  const many = told.rowsAre ? low(told.rowsAre) : "groups",
    one = told.rowIs ? low(told.rowIs) : "group",
    tail = /,\s*([^,]+)$/.exec(told.measure ?? "")?.[1]?.trim() ?? "",
    unit = f.unit ?? (isUnit(tail) ? tidyUnit(tail) : undefined),
    lone = tail && isUnit(tail) ? told.measure!.replace(/,\s*[^,]+$/, "") : told.measure,
    name =
      squash(
        (lone || f.heading || (/^(?:mean|average|median)$/i.test(f.parts.mid!) ? "" : f.parts.mid!) || "Value").replace(
          /^(?:median|mean|average)\s+/i,
          "",
        ),
      ) || "Value";
  const col = (p: keyof Row, dp: number, u?: string) =>
      f.rows.some((r) => r[p] !== undefined)
        ? [
            made(
              p,
              f.rows.map((r) => (r[p] as number | undefined) ?? null),
              dp,
              u,
            ),
          ]
        : [],
    lows = f.rows.map((r) => r.lo ?? r.q1 ?? r.mid - (r.sd ?? 0)),
    highs = f.rows.map((r) => r.hi ?? r.q3 ?? r.mid + (r.sd ?? 0)),
    log =
      f.way === "quarters" &&
      Math.min(...lows) > 0 &&
      Math.max(...highs) / Math.min(...lows) > 300 &&
      Math.max(...f.rows.map((r) => r.mid)) < Math.max(...highs) * 0.12;
  const data = {
    rows: f.rows.length,
    cols: [
      groups(
        "name",
        f.rows.map((r) => r.name),
      ),
      made(
        "mid",
        f.rows.map((r) => r.mid),
        f.dp,
        unit,
      ),
      ...col("lo", f.dp, unit),
      ...col("q1", f.dp, unit),
      ...col("q3", f.dp, unit),
      ...col("hi", f.dp, unit),
      ...col("sd", f.dp, unit),
      ...col("n", 0),
    ],
  };
  return finish(
    boxes,
    {
      t,
      y: ["mid"],
      names: {
        name: told.rowIs ? cap(one) : listCalled(t, f.called) || "Group",
        mid: cap(name),
        lo: "Least",
        q1: "A quarter are below",
        q3: "A quarter are above",
        hi: "Most",
        sd: "Standard deviation",
        n: "How many",
        row: one,
        rows: many,
      },
      data,
      set: { way: f.way, ...(log ? { log: true } : {}) },
      notes: [
        `The file has ${f.way === "sd" ? "an average and a standard deviation" : "a few numbers"} for each ${one} and no single readings, so none are drawn.`,
      ],
    },
    told,
    m.wrote ?? m.text,
  );
}

/* ---------------- drawing ---------------- */

function axisOf(g: Graph, R: Box[], a: number, b: number, n: number): Axis {
  const lo = Math.min(...R.map((r) => r.lo ?? from(r))),
    hi = Math.max(...R.map((r) => r.hi ?? to(r)));
  if (set(g, "log", false) && lo > 0) {
    const at = scale(lo * 0.85, hi * 1.15, a, b, true),
      out = [];
    for (let k = Math.ceil(Math.log10(lo * 0.85)); 10 ** k <= hi * 1.15; k++) out.push({ v: 10 ** k, text: bare(g, 10 ** k) });
    if (out.length > 1) return { at, ticks: out };
  }
  return plainScale(lo, hi, a, b, { zero: lo >= 0 && lo < hi * 0.45, n, unit: unitOf(g) });
}
/** One row: a fine line from the least to the most, heavier over the middle half, and the middle one marked. */
function bar(s: Scene, g: Graph, r: Box, y: number, x: (v: number) => number, shade: "soft" | "strong", k: number): void {
  const layer = shade === "strong" ? "finding" : "marks",
    a = x(from(r)),
    b = x(to(r)),
    e = 5 * k,
    L = r.lo === undefined ? a : x(r.lo),
    H = r.hi === undefined ? b : x(r.hi);
  if (quarters(g)) {
    if (L < a || H > b)
      fine(
        s,
        layer,
        shade,
        `M${r1(L)} ${r1(y)}H${r1(a)}M${r1(b)} ${r1(y)}H${r1(H)}${r.lo === undefined ? "" : `M${r1(L)} ${r1(y - e)}V${r1(y + e)}`}${r.hi === undefined ? "" : `M${r1(H)} ${r1(y - e)}V${r1(y + e)}`}`,
        1.4 * k,
      );
    fine(s, layer, shade, `M${r1(a)} ${r1(y)}H${r1(b)}`, 5 * k);
  } else fine(s, layer, shade, `M${r1(a)} ${r1(y)}H${r1(b)}M${r1(a)} ${r1(y - e)}V${r1(y + e)}M${r1(b)} ${r1(y - e)}V${r1(y + e)}`, 1.8 * k);
  s.room.hold({ x: L - 1, y: y - e - 1, w: H - L + 2, h: 2 * e + 2 }, "mark");
  s.marks(layer, shade, [[x(r.mid), y]], 5.6 * k, { halo: true });
}
const orderOf = (g: Graph, R: Box[]): Box[] => {
  void g;
  return R.length > NAMES ? [...R].sort((a, b) => b.mid - a.mid) : R;
};
function draw(s: Scene, g: Graph): void {
  const R = orderOf(g, rowsOf(g));
  if (!R.length) {
    s.h = 60;
    return;
  }
  const hot = dark(g),
    on = (r: Box) => (hot.includes(r.i) || !hot.length ? ("strong" as const) : ("soft" as const)),
    z = s.tag,
    row = z * LEAD,
    full = R.length <= FULL,
    list = R.length <= NAMES,
    big = s.phone ? 21 : 25,
    h = (r: Box) => hot.includes(r.i),
    key = R.find(h) ?? [...R].sort((a, b) => wide(b) - wide(a))[0]!,
    named = (r: Box) => list || h(r) || r === R[0] || r === R.at(-1);
  const pitch = full ? 50 : list ? 32 : Math.max(11, 420 / R.length),
    above = s.phone && list,
    k = full ? 1 : list ? 0.85 : 0.6,
    num = (r: Box): Line[] =>
      named(r) ? [{ text: said(g, r.mid), ...(h(r) ? { size: full ? big : z + 3, weight: "f" as const } : { weight: "b" as const }) }] : [],
    numW = Math.max(...R.map((r) => (named(r) ? s.size(num(r)).w : 0))) + 4;
  const nameW = above ? 0 : Math.min(s.w * 0.32, Math.max(...R.map((r) => (named(r) ? s.m(short(r.name), z, "b") : 0)))) + 2,
    left = above ? 6 : nameW + 20,
    right = s.w - EDGE - numW - 14,
    axis = axisOf(g, R, left, right, s.phone ? 4 : 5),
    x = axis.at,
    lines = R.map((r): Line[] =>
      named(r)
        ? fitRows(s, short(r.name), above ? right : nameW, h(r) ? "b" : "r", 2).map((text) => ({
            text,
            weight: h(r) ? ("b" as const) : ("r" as const),
            ...(list ? { row: true } : {}),
          }))
        : [],
    );
  // The first row the title is about says what its parts hold, so its words need room over it.
  const talk = list ? row + (quarters(g) ? 16 : 14) : 0,
    foot0 = list && !g.brief ? row + 4 : list && quarters(g) ? 4 : list ? row + 4 : 0;
  let y = 4;
  const Y = R.map((r, i) => {
      const mine = r === key,
        up = (above ? lines[i]!.length * row + 6 : 0) + (mine ? talk : 0),
        tall = (above ? 26 : pitch) + (mine ? foot0 : 0);
      y += up;
      const at = y + (above ? 13 : pitch / 2);
      y += tall;
      return at;
    }),
    foot = y + 4;
  const turn = R.map((_, i) => i).sort((a, b) => Number(h(R[a]!)) - Number(h(R[b]!)));
  for (const i of turn) {
    const r = R[i]!,
      at = Y[i]!,
      mine = r === key;
    bar(s, g, r, at, x, on(r), h(r) ? k * 1.12 : k);
    if (named(r)) {
      if (above)
        s.write(h(r) ? "finding>marks" : "groups>marks", lines[i]!, 0, at - 13 - lines[i]!.length * row - (mine ? talk : 0), "start", { halo: true });
      else beside(s, h(r) ? "finding>marks" : "groups>marks", lines[i]!, 0, at);
      beside(s, h(r) ? "finding>groups" : "groups", num(r), s.w - EDGE, at, "end");
    }
  }
  if (list) {
    const at = Y[R.indexOf(key)]!,
      a = x(from(key)),
      b = x(to(key)),
      mid = (a + b) / 2,
      top = at - 12,
      halfOf = quarters(g)
        ? [`half lie between ${bare(g, from(key))} and ${bare(g, to(key))}`, "half lie here"]
        : ["one standard deviation each way", "the usual spread"],
      text = halfOf.find((t) => s.m(t, z, "r") <= right + numW - (above ? 0 : left)) ?? halfOf[1]!,
      w = s.m(text, z, "r"),
      cx = Math.min(s.w - EDGE - w / 2, Math.max((above ? 0 : left - 6) + w / 2, mid));
    s.line("guides>finding", `M${r1(a)} ${r1(top + 4)}V${r1(top)}H${r1(b)}V${r1(top + 4)}`, "gx-lead");
    s.write("finding", [{ text }], cx, top - 5 - row, "middle", { halo: true });
    const under1 = (v: number | undefined, t: string) => {
      if (v === undefined) return;
      const q = [{ text: t, tone: "muted" as const }],
        S = s.size(q),
        px = Math.min(right + 6 - S.w / 2, Math.max((above ? 0 : left - 8) + S.w / 2, x(v)));
      if (s.room.free({ x: px - S.w / 2, y: at + 9, w: S.w, h: S.h }, 2)) s.write("guides", q, px, at + 9, "middle", { halo: true });
    };
    if (quarters(g)) {
      if (!g.brief && key.hi !== undefined) under1(key.hi, `most ${bare(g, key.hi)}`);
      if (!g.brief && key.lo !== undefined) under1(key.lo, `least ${bare(g, key.lo)}`);
    } else {
      under1(to(key), bare(g, to(key)));
      under1(from(key), bare(g, from(key)));
    }
  }
  s.h = footAxis(
    s,
    x,
    axis.ticks.filter((t) => x(t.v) >= left - 1 && x(t.v) <= right + 1),
    foot,
    left,
    right,
    g.name("mid"),
  );
  if (axis.ticks.some((t) => t.v === 0) && x(0) > left + 1) upright(s, "ground", x(0), 2, foot, "gx-axis");
  if (set(g, "log", false)) under(s, "Each step along the bottom is ten times the last.", true);
  if (quarters(g))
    under(
      s,
      `${R.some((r) => r.lo !== undefined || r.hi !== undefined) ? "The thin line runs on to the least and the most, a quarter of them on either side. " : ""}The middle one has as many below it as above.`,
      true,
    );
  else under(s, "A standard deviation says how spread out they are. It doesn't say how sure the average is.", true);
  if (!list) under(s, "The highest is at the top.", true);
  answers(
    s,
    boxes,
    g,
    R.map((r, i) => ({ x: x(r.mid), y: Y[i]!, k: r.i, shade: on(r) as Shade })),
    hot,
  );
}

/** An end of the line, and not its middle, can be what a title is about: "The longest wait of all was at Harbour". */
const ENDS = /\b(?:highest|lowest|longest|shortest|largest|smallest|biggest|heaviest|record|single|ever)\b/i,
  TOPMOST =
    /\b(?:strongest|weakest|highest|longest|largest|biggest|most|heaviest|tallest|oldest|dearest|slowest|warmest|hottest|best|greatest|lowest|shortest|smallest|least|lightest|youngest|cheapest|fastest|coolest|coldest|worst)\b/i,
  VARY = /\b(?:varied|varies|vary|variation|spread|uneven|patchy|unpredictable|scattered|widest)\b/i,
  EVEN = /\b(?:steadiest|most (?:even|consistent|predictable|alike)|(?:varied|varies) (?:the )?least|least (?:varied|variable|spread)|narrowest)\b/i,
  HEDGE = /\b(?:not|never|almost|nearly|second|than most|one of|among)\b/i,
  MORE = /\b(?:longer|more|higher|heavier|taller|greater|larger|older|dearer|bigger|warmer|hotter|above)\b/i,
  LESS = /\b(?:shorter|less|fewer|lower|lighter|younger|smaller|cheaper|cooler|colder|below)\b/i;
/** Two groups in the order a title says them: "Nights waited longer than days". */
function pair(g: Graph, t: string, R: Box[]): [Box, Box] | null {
  const T = t.toLowerCase(),
    at = (r: Box) => {
      const k = r.name.toLowerCase(),
        i = T.indexOf(k);
      return i >= 0 ? i : T.indexOf(k.split(/\s+/)[0]!.slice(0, Math.max(4, k.split(/\s+/)[0]!.length - 1)));
    },
    H = R.filter((r) => dark(g).includes(r.i) && at(r) >= 0).sort((a, b) => at(a) - at(b));
  return H.length === 2 ? [H[0]!, H[1]!] : null;
}
export const boxes: Form = {
  id: "boxes",
  offers(t, m) {
    void m;
    return find(t).map(
      (f): Offer => ({
        form: "boxes",
        table: t.id,
        parts: f.parts,
        set: { way: f.way },
        says: `${f.heading && !/^(?:value|column \d+)$/i.test(f.heading) ? `${low(f.heading)}, ` : ""}each ${/^(?:row|name|id|column \d+)$/i.test(t.rowName) || t.rowName.split(" ").length > 2 ? "row" : low(t.rowName)}'s ${f.way === "sd" ? "average and standard deviation" : f.rows.some((r) => r.hi !== undefined) ? "least, middle half and most" : "middle value and middle half"}`,
      }),
    );
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table);
    if (t && o.set?.way === "cross") return crossed(boxes, o, told, m, t);
    if (t && o.set?.way === "each") return E.fromFile(boxes, o, told, m, t);
    const L = t ? find(t) : [],
      f = L.find((q) => q.parts.mid === o.parts.mid && q.way === (o.set?.way ?? q.way)) ?? L[0];
    return t && f
      ? build(f, told, t, m)
      : { miss: "no quarters or spread for each group", ask: "Which table has the middle and the quarters for each group?" };
  },
  facts(g) {
    if (E.isEach(g)) return E.facts(g);
    const R = rowsOf(g),
      dp = dpAt(g),
      unit = unitOf(g),
      hot = dark(g),
      O = [...R.filter((r) => hot.includes(r.i)), ...R.filter((r) => !hot.includes(r.i))],
      q = quarters(g),
      m = low(g.name("mid")),
      out: Vouched[] = O.map((r) => ({
        key: `mid:${r.name}`,
        value: r.mid,
        dp,
        unit,
        says: `${q ? "median middle half typical middling" : "mean average"} ${m} ${r.name}`,
      }));
    for (const r of O) {
      if (q) {
        out.push(
          { key: `q1:${r.name}`, value: r.q1!, dp, unit, says: `a quarter below three quarters above more under between from ${r.name}` },
          { key: `q3:${r.name}`, value: r.q3!, dp, unit, says: `a quarter above more than three quarters below over between to ${r.name}` },
        );
        if (r.lo !== undefined) out.push({ key: `lo:${r.name}`, value: r.lo, dp, unit, says: `least lowest shortest smallest ${r.name}` });
        if (r.hi !== undefined) out.push({ key: `hi:${r.name}`, value: r.hi, dp, unit, says: `most highest longest largest ${r.name}` });
      } else
        out.push(
          { key: `sd:${r.name}`, value: r.sd!, dp, unit, says: `standard deviation spread varied ${r.name}` },
          { key: `from:${r.name}`, value: from(r), dp, unit, says: `between from ${r.name}` },
          { key: `to:${r.name}`, value: to(r), dp, unit, says: `between to ${r.name}` },
        );
      if (r.n) out.push({ key: `n:${r.name}`, value: r.n, dp: 0, says: `how many people in ${r.name}` });
    }
    const by = [...R].sort((a, b) => b.mid - a.mid),
      P =
        pair(g, titleOf(g), R) ??
        (hot.length === 1 && by.length > 1
          ? ([R.find((r) => r.i === hot[0])!, by.find((r) => r.i !== hot[0])!] as [Box, Box])
          : ([by[0]!, by.at(-1)!] as [Box, Box]));
    if (R.length > 1 && P[0] && P[1]) {
      const d = Math.abs(P[0].mid - P[1].mid),
        a = Math.max(P[0].mid, P[1].mid),
        b = Math.min(P[0].mid, P[1].mid);
      out.push({ key: "gap", value: d, dp, unit, says: "difference more less longer shorter gap than by extra" });
      if (b > 0)
        out.push(
          { key: "times", value: a / b, dp: 1, says: "times as twice than" },
          { key: "gap%", value: (100 * d) / P[1].mid, dp: 0, unit: "%", says: "more less higher lower than" },
        );
    }
    out.push({ key: "rows", value: R.length, dp: 0, says: `${g.r.names.rows ?? "groups"} in all` });
    return out;
  },
  draw(s, g) {
    if (E.isEach(g)) E.draw(s, boxes, g);
    else draw(s, g);
  },
  tile(s, g) {
    if (E.isEach(g)) return E.tile(s, boxes, g);
    const R = orderOf(g, rowsOf(g)),
      H = s.tall ?? s.w * 0.75,
      hot = dark(g),
      pad = 12;
    s.h = H;
    if (!R.length) return;
    const x = axisOf(g, R, pad, s.w - pad, 4).at,
      step = H / R.length,
      on = (r: Box) => (hot.includes(r.i) || !hot.length ? ("strong" as const) : ("soft" as const));
    R.map((_, i) => i)
      .sort((a, b) => Number(on(R[a]!) === "strong") - Number(on(R[b]!) === "strong"))
      .forEach((i) => bar(s, g, R[i]!, step * (i + 0.5), x, on(R[i]!), Math.max(0.55, Math.min(1.5, step / 26))));
    answers(
      s,
      boxes,
      g,
      R.map((r, i) => ({ x: x(r.mid), y: step * (i + 0.5), k: r.i, shade: on(r) as Shade })),
      hot,
    );
  },
  count(g, b) {
    if (E.isEach(g)) return E.count(g, b);
    const one = g.r.names.row ?? "group";
    return quarters(g)
      ? b
        ? "Half are above the dot. Thick line: middle half."
        : "Half are above the dot and half below. The thick line holds the middle half."
      : b
        ? "Dots are averages. Lines show the usual spread."
        : `The dot is each ${one}'s average, and the line one standard deviation either way.`;
  },
  speak(g) {
    if (E.isEach(g)) return E.speak(g);
    const R = rowsOf(g),
      hot = dark(g),
      O = [...R.filter((r) => hot.includes(r.i)), ...R.filter((r) => !hot.includes(r.i))];
    return `${O.slice(0, 8)
      .map((r) =>
        quarters(g)
          ? `${r.name}, middle ${said(g, r.mid)}, half between ${bare(g, r.q1!)} and ${said(g, r.q3!)}${r.lo !== undefined && r.hi !== undefined ? `, least ${bare(g, r.lo)} and most ${bare(g, r.hi)}` : ""}`
          : `${r.name}, average ${said(g, r.mid)}, one standard deviation from ${bare(g, from(r))} to ${said(g, to(r))}`,
      )
      .join("; ")}${O.length > 8 ? `; and ${O.length - 8} more` : ""}.`;
  },
  table(g) {
    if (E.isEach(g)) return E.table(g);
    const R = rowsOf(g),
      q = quarters(g),
      lo = q && R.some((r) => r.lo !== undefined),
      hi = q && R.some((r) => r.hi !== undefined),
      n = R.some((r) => r.n),
      c = (v?: number) => (v === undefined ? "" : said(g, v));
    return {
      heads: [
        cap(g.r.names.name ?? g.r.names.row ?? "Group"),
        ...(lo ? ["Least"] : []),
        ...(q ? ["A quarter below", "Middle", "A quarter above"] : ["Average", "Standard deviation", "One below", "One above"]),
        ...(hi ? ["Most"] : []),
        ...(n ? ["How many"] : []),
      ],
      rows: R.map((r) => [
        r.name,
        ...(lo ? [c(r.lo)] : []),
        ...(q ? [c(r.q1), c(r.mid), c(r.q3)] : [c(r.mid), c(r.sd), c(from(r)), c(to(r))]),
        ...(hi ? [c(r.hi)] : []),
        ...(n ? [r.n ? number(r.n) : ""] : []),
      ]),
    };
  },
  press(g, k) {
    if (E.isEach(g)) return E.press(g, k);
    const r = rowsOf(g).find((q) => q.i === k)!,
      shade: Shade = dark(g).includes(k) || !dark(g).length ? "strong" : "soft";
    return {
      title: r.name,
      rows: [
        { shade, text: `${cap(what(g))} ${said(g, r.mid)}` },
        { text: quarters(g) ? `Half lie between ${bare(g, r.q1!)} and ${said(g, r.q3!)}` : `Standard deviation ${said(g, r.sd!)}` },
        ...(r.lo !== undefined && r.hi !== undefined ? [{ text: `Least ${bare(g, r.lo)}, most ${said(g, r.hi)}` }] : []),
        ...(r.n ? [{ text: `${number(r.n)} values` }] : []),
      ],
    };
  },
  own(g) {
    if (E.isEach(g)) return E.own(g);
    const R = [...rowsOf(g)].sort((a, b) => b.mid - a.mid),
      r = R[0];
    if (!r) return "No groups to compare";
    return `${short(r.name).split(/\s+/).slice(0, 5).join(" ")} had the highest ${what(g) === "average" ? "average" : "middle value"}, ${said(g, r.mid)}`;
  },
  means(g, a): Fault[] {
    if (E.isEach(g)) return E.means(g, a);
    const R = rowsOf(g),
      t = a.title ?? titleOf(g),
      hot = R.filter((r) => dark(g).includes(r.i)),
      out: Fault[] = [],
      bad = (what1: string) => out.push({ rule: "M11", what: what1 });
    if (R.length < 2) return [{ rule: "M7", what: "fewer than two groups", ask: "What are the middle and the quarters for each group?" }];
    if (g.r.origin === "code") return t === boxes.own(g) ? [] : [{ rule: "M11", what: "the numbers have changed since this title was worked out" }];
    const one = hot.length === 1 ? hot[0]! : undefined,
      up = [...R].sort((p, q) => q.mid - p.mid),
      sp = [...R].sort((p, q) => wide(q) - wide(p));
    if (one && !HEDGE.test(t)) {
      if (EVEN.test(t)) {
        if (wide(sp.at(-1)!) < wide(one)) bad(`${inside(one.name)} isn't the one that varied least`);
      } else if (VARY.test(t) && /\b(?:most|widest)\b/i.test(t)) {
        const by = (r: Box) => (r.hi !== undefined && r.lo !== undefined ? r.hi - r.lo : wide(r));
        if (wide(sp[0]!) > wide(one) && R.some((r) => by(r) > by(one))) bad(`${inside(one.name)} isn't the one that varied most`);
      } else if (
        TOPMOST.test(t) &&
        !VARY.test(t) &&
        up[0]!.mid > one.mid &&
        up.at(-1)!.mid < one.mid &&
        !(
          ENDS.test(t) &&
          one.hi !== undefined &&
          (R.every((r) => (r.hi ?? to(r)) <= one.hi!) || (one.lo !== undefined && R.every((r) => (r.lo ?? from(r)) >= one.lo!)))
        )
      )
        bad(`${inside(one.name)} is neither the highest nor the lowest`);
    }
    // "Highest at 81 kVp", where three rows are 81 kVp: they stand together by their average.
    const way = /\b(?:highest|longest|largest|biggest|heaviest|tallest|greatest)\b/i.test(t)
        ? 1
        : /\b(?:lowest|shortest|smallest|lightest)\b/i.test(t)
          ? -1
          : 0,
      sets = new Map<string, number[]>();
    for (const r of R) {
      const k = r.name.split(",")[0]!.trim().toLowerCase();
      (sets.get(k) ?? sets.set(k, []).get(k)!).push(r.mid);
    }
    if (way && !VARY.test(t) && !HEDGE.test(t) && sets.size > 1 && sets.size < R.length) {
      const M = [...sets].map(([k, v]) => ({ k, v: v.reduce((x, y) => x + y, 0) / v.length })).sort((p, q) => (q.v - p.v) * way),
        its = M.filter((q) => new RegExp(`(?<![\\w.])${q.k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w|\\.\\d)`, "i").test(t));
      if (its.length === 1 && its[0] !== M[0]) bad(`${inside(its[0]!.k)} isn't the ${way > 0 ? "highest" : "lowest"}`);
    }
    const P = pair(g, t, R);
    if (P && /\bthan\b/i.test(t) && MORE.test(t) !== LESS.test(t) && !HEDGE.test(t) && (MORE.test(t) ? P[0].mid <= P[1].mid : P[0].mid >= P[1].mid))
      bad(`${inside(P[0].name)} isn't ${MORE.test(t) ? "above" : "below"} ${inside(P[1].name)}`);
    return out;
  },
};
