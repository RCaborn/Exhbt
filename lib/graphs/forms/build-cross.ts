import { cellsOf, inFull, num, unitSaid, type Cells } from "./build-read";
import type { Box } from "@/components/graphs/draw/place";
import {
  about,
  answers,
  cap,
  fine,
  finish,
  footAxis,
  leftAxis,
  low,
  made,
  plainScale,
  r1,
  say,
  scale,
  set,
  short,
  squash,
  titleOf,
  under,
  EDGE,
} from "./kit";
import type {
  Around,
  Copied,
  Fault,
  Form,
  Graph,
  Line,
  Made,
  Material,
  Offer,
  Readout,
  Scene,
  Shade,
  Sheet,
  Table,
  Told,
  Vouched,
} from "./build-types";

/**
 * Where two totals cross: what is spent and what is taken against how many are sold, or what two choices have cost by each year. The thin lines between the
 * two are the gap at that point, light on the side where the first is ahead and dark where the second is, and the crossing is ringed, named, and led down
 * to the scale. It is worked out from the two rows it falls between.
 */
type Cross = {
  x: number[];
  a: number[];
  b: number[];
  xdp: number;
  dp: number;
  unit?: string;
  names: { x: string; a: string; b: string };
  /** What one step along is: "cup", "year". */ one: string;
  /** Cost against revenue, where being above is a gain; otherwise two costs, where the lower is the better. */ kind: "gain" | "less" | "more";
  notes: string[];
  whole: boolean;
  cols: [string, string, string];
  /** How many the person expects to sell, where their list says so. */ plan?: number;
};
const COST = /\b(?:costs?|TC|expen[sd]\w*|spend(?:ing)?|spent|outgoings?|outlay)\b/i,
  TAKE = /\b(?:revenues?|TR|sales|income|takings|turnover|earnings|savings?|saved|benefits?|receipts?)\b/i,
  X =
    /\b(?:units?|sold|quantity|volume|output|customers?|tickets?|cups?|meals?|orders?|items?|visitors?|members?|passengers?|students?|people|hours?|days?|weeks?|months?|years?|miles?|km|kilomet\w+|number|nights?|copies|pages|prints?|q|bookings?|loaves|bottles|qty)\b/i,
  EVEN =
    /\b(?:break[- ]?evens?|broke even|breaking even|pays? (?:for itself|back)|paid (?:for itself|back)|payback|cross(?:es|ed|over|ing)?|overt(?:akes?|ook|aken)|cheaper (?:after|from|beyond|once|above|over|than)|costs? the same|works? out cheaper)\b/i,
  TIME = /\b(?:hours?|days?|weeks?|months?|years?|miles?|km|kilomet\w+)\b/i;
const rising = (l: readonly number[]) => l.every((v, i) => !i || v >= l[i - 1]! - 1e-9) && l.at(-1)! > l[0]!;
const singular = (w: string) => (/^(?:people|students' union)$/.test(w) ? "person" : w.replace(/ies$/, "y").replace(/(?<=[^su])s$/, ""));
/** What is counted along the foot: "Cups sold" is cups, "Units" is units. */
const countOf = (h: string, text: string): string => {
  const q = squash(h.replace(/[(,].*$/, ""))
      .toLowerCase()
      .replace(/^(?:number|no\.?|quantity|qty|volume) (?:of )?/, "")
      .replace(/ (?:sold|made|produced|served|a (?:day|week|month|year)|per \w+|driven|owned|since.*|elapsed|of (?:use|ownership))$/, ""),
    w = q.split(" ").at(-1) ?? "";
  if (!w || /^(?:units?|sold|quantity|volume|output|number|qty|q|items?)$/.test(w)) {
    const s =
      /\b(?:sell(?:ing|s)?|sold|sales of|make|making) (?:about |around |roughly |at least |only |just |over )?[\d,]+ ([a-z]{3,}s)\b/i.exec(text) ??
      /\b[\d,]+ ([a-z]{3,}s) (?:a (?:day|week|month|year|term)|to break even|sold)\b/i.exec(text);
    return s ? s[1]!.toLowerCase() : /^unit/.test(w) ? "units" : "units";
  }
  return /s$|people/.test(w) ? w : `${w}s`;
};
/** Where the second passes the first, if it does so once. */
export function meets(x: readonly number[], a: readonly number[], b: readonly number[]): number | null {
  const d = x.map((_, i) => b[i]! - a[i]!);
  let at: number | null = null,
    side = 0;
  for (let i = 0; i < d.length; i++) {
    const s = Math.sign(d[i]!);
    if (!s) continue;
    if (side && s !== side) {
      if (at !== null) return null;
      let j = i - 1;
      while (j > 0 && d[j] === 0) j--;
      at = d[i - 1] === 0 && j < i - 1 ? x[i - 1]! : x[i - 1]! + ((x[i]! - x[i - 1]!) * -d[i - 1]!) / (d[i]! - d[i - 1]!);
    }
    side = s;
  }
  return at;
}

function lines(t: Table, m: Material, C: Cells): Cross | null {
  const { heads, body } = C,
    text = m.wrote ?? m.text,
    N = heads.map((_, c) => c).filter((c) => body.filter((r) => num(r[c])).length >= Math.max(3, body.length - 1)),
    x = N.find((c) => X.test(heads[c]!) && !COST.test(heads[c]!) && !TAKE.test(heads[c]!.replace(/\bsales?\b/i, "")) && !/[£$€]/.test(heads[c]!));
  if (x === undefined || body.length > 400) return null;
  const R = body.filter((r) => [x].every((c) => num(r[c]))),
    xs = R.map((r) => num(r[x])!.v);
  if (R.length < 3 || !xs.every((v, i) => !i || v > xs[i - 1]!) || xs[0]! < 0) return null;
  const rest = N.filter((c) => c !== x),
    full = (c: number) => R.every((r) => num(r[c])),
    col = (c: number) => R.map((r) => num(r[c])!.v);
  const each = /\b(?:per|each|unit cost|unit price|marginal|average)\b/i,
    costs = rest.filter((c) => COST.test(heads[c]!) && !TAKE.test(heads[c]!) && full(c) && !each.test(heads[c]!)),
    takes = rest.filter((c) => TAKE.test(heads[c]!) && full(c) && !each.test(heads[c]!)),
    cost =
      costs.find((c) => /\btotal\b|\bTC\b/i.test(heads[c]!)) ??
      (costs.filter((c) => !/\b(?:fixed|variable)\b/i.test(heads[c]!)).length === 1
        ? costs.find((c) => !/\b(?:fixed|variable)\b/i.test(heads[c]!))
        : undefined),
    take = takes.length === 1 ? takes[0] : takes.find((c) => /\btotal\b/i.test(heads[c]!));
  const dps = (c: number) => Math.max(...R.map((r) => num(r[c])!.dp)),
    make = (a: number, b: number, kind: Cross["kind"]): Cross | null => {
      const A = col(a),
        B = col(b),
        at = meets(xs, A, B);
      if (at === null || (C.unit(a) !== C.unit(b) && C.unit(a) && C.unit(b))) return null;
      const flip = (B[0]! - A[0]! > 0 && kind === "less") || (B[0]! - A[0]! < 0 && kind === "more");
      const [p, q] = kind === "gain" ? [a, b] : flip === (kind === "less") ? [a, b] : [b, a],
        one = countOf(heads[x]!, text);
      return {
        x: xs,
        a: col(p),
        b: col(q),
        xdp: dps(x),
        dp: Math.max(dps(p), dps(q)),
        unit: C.unit(p) ?? C.unit(q) ?? unitSaid(m, [...A, ...B, ...A.map((v, i) => v - B[i]!)]),
        names: { x: heads[x]!, a: heads[p]!, b: heads[q]! },
        one,
        kind,
        notes: [],
        whole: !TIME.test(heads[x]!) && dps(x) === 0,
        cols: [heads[x]!, heads[p]!, heads[q]!],
      };
    };
  if (cost !== undefined && take !== undefined && rising(col(take)) && (rising(col(cost)) || EVEN.test(text))) {
    const q = make(cost, take, "gain");
    if (q && q.b[0]! <= q.a[0]!) return q;
  }
  // Two running totals, one for each choice: only where the write-up speaks of one passing the other.
  const two = rest.filter((c) => full(c) && !/%|\bdifference\b|\bgap\b|\bsaving\b|\bprofit\b/i.test(heads[c]!));
  if (two.length !== 2 || !EVEN.test(text) || !two.every((c) => rising(col(c)))) return null;
  return make(
    two[0]!,
    two[1]!,
    /\b(?:cost|spend|spent|cheaper|price|pay|paid|payback|pays|fuel|rent|bill)\w*\b/i.test(`${heads.join(" ")} ${text}`) ||
      /^[£$€]/.test(C.unit(two[0]!) ?? "")
      ? "less"
      : "more",
  );
}
/** The fixed cost, the cost of each and the price of each, from which both lines follow. */
function worked(t: Table, m: Material, C: Cells): Cross | null {
  const text = m.wrote ?? m.text,
    L = C.body
      .map((r) => ({ name: squash(r.find((c) => /[a-z]{3}/i.test(c)) ?? ""), v: r.map(num).find(Boolean) ?? null }))
      .filter((r) => r.name && r.v);
  if (L.length < 3 || L.length > 14 || !EVEN.test(text)) return null;
  const by = (re: RegExp, no = /^$/) => L.filter((r) => re.test(r.name) && !no.test(r.name)),
    fixed = by(/\btotal fixed\b/i)[0] ?? (by(/\bfixed\b/i).length === 1 ? by(/\bfixed\b/i)[0] : undefined),
    price = by(/\b(?:selling )?price\b|\b(?:revenue|income|sales?|charge|sells? for) (?:per|a|for each|each)\b/i, /\bcost price\b/i),
    cost = by(
      /\bvariable\b|\bcost (?:per|of each|to make|for each|a|each)\b|\b(?:ingredients?|materials?) (?:per|a|each)\b|\bunit cost\b/i,
      /\bfixed\b|\bprice\b/i,
    ),
    whole = cost.find((r) => /\btotal\b/i.test(r.name)) ?? (cost.length === 1 ? cost[0] : undefined);
  if (!fixed || price.length !== 1 || !whole) return null;
  const said1 = L.find(
      (r) => /\b(?:expect\w*|forecast|target|planned|estimated|likely|predicted)\b/i.test(r.name) && ![fixed, whole, price[0]].includes(r),
    )?.v?.v,
    F = fixed.v!.v,
    V = whole.v!.v,
    P = price[0]!.v!.v;
  if (!(F > 0 && V >= 0 && P > V)) return null;
  const at = F / (P - V),
    plan = said1 && said1 > at * 0.3 && said1 < at * 8 && said1 !== at ? said1 : undefined,
    p = 10 ** Math.floor(Math.log10(at)),
    end = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25].map((k) => k * p).find((v) => v >= Math.max(at * 1.75, (plan ?? 0) * 1.12))!,
    xs = Array.from({ length: 11 }, (_, i) => Math.round(((end * i) / 10) * 100) / 100),
    said = /\b(?:per|a|each|of (?:a|each|one)) ([a-z]{3,})\b/i.exec(`${price[0]!.name} ${whole.name}`)?.[1]?.toLowerCase(),
    one = said && !/^(?:unit|item|week|month|day|year|one)$/.test(said) ? (/s$/.test(said) ? said : `${said}s`) : countOf("Units", text),
    dp = Math.max(whole.v!.dp, price[0]!.v!.dp),
    unit = C.unit(1) ?? /[£$€]/.exec(C.body.flat().join(" "))?.[0];
  return {
    x: xs,
    a: xs.map((v) => F + V * v),
    b: xs.map((v) => P * v),
    xdp: xs.every(Number.isInteger) ? 0 : 1,
    dp,
    unit,
    names: { x: `${cap(one)} sold`, a: "Total cost", b: "Income" },
    one,
    kind: "gain",
    notes: [
      `Both lines are worked out from the file: ${say(F, fixed.v!.dp, unit)} fixed, ${say(V, dp, unit)} for each and ${say(P, dp, unit)} charged for each.`,
    ],
    whole: true,
    cols: [C.heads[0]!, C.heads[1] ?? "", ""],
    ...(plan ? { plan } : {}),
  };
}
function cross(t: Table, m: Material): Cross | null {
  if (t.made || t.cols.length > 12 || t.n > 400) return null;
  const C = cellsOf(t, m);
  return lines(t, m, C) ?? worked(t, m, C);
}

export function offers(t: Table, m: Material): Offer[] {
  const w = cross(t, m);
  return w
    ? [
        {
          form: "build",
          table: t.id,
          parts: { x: w.cols[0] },
          set: { view: "cross" },
          says:
            w.kind === "gain"
              ? `income against cost, and how many ${w.one} it takes to break even`
              : `two running totals and the point where one passes the other`,
        },
      ]
    : [];
}
/** Whether an answer copied these two totals, both of them. */
export function holds(t: Table, m: Material, p: Copied): boolean {
  const w = cross(t, m);
  if (!w || p.kind === "dates") return false;
  const on = (c: { v: number } | null, l: number[]) => !!c && l.some((v) => Math.abs(v - c.v) <= 0.5 * 10 ** -w.dp + 1e-9),
    L = p.rows.map((r) => r.cells.filter(Boolean)),
    all = L.flat(),
    side = (l: number[]) =>
      L.some((r) => r.length > 2 && r.every((c) => on(c, l))) ||
      [0, 1, 2].some((k) => L.length > 2 && p.rows.every((r) => on(r.cells[k] ?? null, l)));
  return all.length > 5 && side(w.a) && side(w.b);
}
const PLAIN = (h: string) =>
  /^TC\b/.test(h)
    ? "Total cost"
    : /^TR\b/.test(h)
      ? "Total revenue"
      : /^(?:Q|Qty)\b/i.test(h)
        ? "Quantity"
        : cap(
            squash(
              h
                .replace(/[_]+/g, " ")
                .replace(/\s*\([^)]*\)\s*$/, "")
                .replace(/,\s*[£$€].*$/, ""),
            ),
          );
export function fromFile(f: Form, t: Table, told: Told, m: Material): Made {
  const w = cross(t, m);
  if (!w) return { miss: "no two totals that cross once", ask: "Which two totals cross, and at how many?" };
  const data = { rows: w.x.length, cols: [made("x", w.x, w.xdp), made("a", w.a, w.dp, w.unit), made("b", w.b, w.dp, w.unit)] };
  return finish(
    f,
    {
      t,
      data,
      y: ["a", "b"],
      names: { x: PLAIN(w.names.x), a: PLAIN(w.names.a), b: PLAIN(w.names.b), row: singular(w.one), rows: w.one },
      set: { view: "cross", kind: w.kind, one: w.one, whole: w.whole, ...(w.plan ? { plan: w.plan } : {}) },
      notes: w.notes,
    },
    told,
    m.wrote ?? m.text,
  );
}

/* ---------------- asking the graph ---------------- */

type Pt = { i: number; x: number; a: number; b: number };
const rowsOf = (g: Graph): Pt[] => {
  const Q = g.val("x"),
    A = g.val("a"),
    B = g.val("b");
  return Q.flatMap((x, i) => {
    const a = A[i],
      b = B[i];
    return x === null || a === null || a === undefined || b === null || b === undefined ? [] : [{ i, x, a, b }];
  }).sort((p, q) => p.x - q.x);
};
const at = (g: Graph): number | null => {
    const R = rowsOf(g);
    return meets(
      R.map((r) => r.x),
      R.map((r) => r.a),
      R.map((r) => r.b),
    );
  },
  one = (g: Graph) => set<string>(g, "one", "units"),
  kind = (g: Graph) => set<string>(g, "kind", "gain"),
  un = (g: Graph) => g.col("a")?.unit,
  dp = (g: Graph) => g.col("a")?.dp ?? 0;
/** The first whole one past the crossing is what it takes; a stretch of time keeps a decimal. */
const needs = (g: Graph, v: number): number => (set(g, "whole", true) ? Math.ceil(v - 1e-6) : v >= 100 ? Math.round(v) : Math.round(v * 10) / 10),
  printed = (g: Graph, v: number): string => {
    const f = g.r.facts.find((q) => q.key === "cross" || q.key === "needs");
    if (f && f.key === "cross" && /\d/.test(f.text)) return say(v, /\./.test(f.text) ? 1 : 0);
    const n = needs(g, v);
    return say(n, Number.isInteger(n) ? 0 : 1);
  };
const money = (g: Graph, v: number) => say(v, Math.abs(v) >= 100 && dp(g) > 0 ? 0 : dp(g), un(g)),
  amid = (R: Pt[], x: number, k: "a" | "b"): number => {
    const j = R.findIndex((r) => r.x >= x);
    if (j <= 0) return R[Math.max(0, j)]![k];
    const p = R[j - 1]!,
      q = R[j]!;
    return p[k] + ((q[k] - p[k]) * (x - p.x)) / (q.x - p.x || 1);
  };
/** The two by name, by what sets them apart where the file calls both a "Cumulative cost". */
const labels = (g: Graph): [string, string] => {
  const A = g.name("a"),
    B = g.name("b"),
    a = short(A),
    b = short(B);
  if (a !== b) return [a, b];
  const p = A.split(/[\s,]+/),
    q = B.split(/[\s,]+/);
  let k = 0;
  while (k < Math.min(p.length, q.length) - 1 && p[k]!.toLowerCase() === q[k]!.toLowerCase()) k++;
  return [cap(p.slice(k).join(" ")), cap(q.slice(k).join(" "))];
};
const sidesOf = (g: Graph): [string, string] => {
  const k = kind(g);
  if (k === "gain") return ["loses money", "makes money"];
  const [la, lb] = labels(g),
    a = la
      .toLowerCase()
      .replace(/^(?:total|cumulative) /, "")
      .replace(/,? ?(?:total|cumulative)(?: cost)?$/, "")
      .replace(/ costs?$/, ""),
    b = lb
      .toLowerCase()
      .replace(/^(?:total|cumulative) /, "")
      .replace(/,? ?(?:total|cumulative)(?: cost)?$/, "")
      .replace(/ costs?$/, "");
  return k === "less" ? ([`${b} cheaper`, `${a} cheaper`].reverse() as [string, string]) : [`${a} ahead`, `${b} ahead`];
};

/* ---------------- drawing ---------------- */

export function draw(s: Scene, f: Form, g: Graph): void {
  const R = rowsOf(g),
    c = at(g);
  if (R.length < 2) {
    s.h = 40;
    return;
  }
  const z = s.tag,
    big = s.phone ? 21 : 25,
    H = s.phone ? 260 : 320,
    top = 36,
    x0 = R[0]!.x,
    x1 = R.at(-1)!.x,
    hi = Math.max(...R.flatMap((r) => [r.a, r.b])),
    lo = Math.min(0, ...R.flatMap((r) => [r.a, r.b]));
  const yA = plainScale(lo, hi, top + H, top, { n: s.phone ? 4 : 5, unit: un(g) }),
    left = Math.max(...yA.ticks.map((t) => s.m(t.text, 14, "r"))) + 12,
    [nameA, nameB] = labels(g),
    endW = s.phone ? 0 : Math.max(s.m(nameA, z, "r"), s.m(nameB, z, "b"), s.m(money(g, hi), z, "b")) + 12,
    right = s.w - EDGE - endW - 2,
    xA = plainScale(x0, x1, left, right, { n: s.phone ? 4 : 6 }),
    X = scale(x0, x1, left, right),
    foot = top + H;
  leftAxis(s, yA.at, yA.ticks, left, right, "", 0, { grid: true });
  // The gap between the two, at every row where they are few and at even steps where there would be too many or too few to fill the page.
  const step = s.phone ? 4.4 : 5,
    n = Math.floor((right - left) / step),
    dark: string[] = [],
    light: string[] = [],
    ahead = (x: number) => amid(R, x, "b") - amid(R, x, "a"),
    before = Math.sign(ahead(x0)) || -1;
  for (let k = 0; k <= n; k++) {
    const px = left + ((right - left) * k) / n,
      v = x0 + ((x1 - x0) * k) / n,
      ya = yA.at(amid(R, v, "a")),
      yb = yA.at(amid(R, v, "b"));
    if (Math.abs(ya - yb) < 5) continue;
    const y0 = Math.min(ya, yb) + 3,
      y1 = Math.max(ya, yb) - 3;
    (Math.sign(ahead(v)) === before ? light : dark).push(`M${r1(px)} ${r1(y0)}V${r1(y1)}`);
  }
  fine(s, "marks", "soft", light.join(""), 1.2);
  fine(s, "finding", "strong", dark.join(""), 1.5);
  const path = (k: "a" | "b") => R.map((r, i) => `${i ? "L" : "M"}${r1(X(r.x))} ${r1(yA.at(r[k]))}`).join("");
  s.line("groups", path("a"), "gx-run gx-s-quiet");
  s.line("groups", path("b"), "gx-run gx-s-ink");
  for (const k of ["a", "b"] as const)
    for (let i = 1; i < R.length; i++) s.room.line([X(R[i - 1]!.x), yA.at(R[i - 1]![k])], [X(R[i]!.x), yA.at(R[i]![k])]);
  if (R.length <= 24) {
    s.marks(
      "groups",
      "quiet",
      R.map((r) => [X(r.x), yA.at(r.a)]),
      2.4,
    );
  }
  const L = R.at(-1)!,
    ends = [
      { k: "a" as const, name: nameA, v: L.a, y: yA.at(L.a) },
      { k: "b" as const, name: nameB, v: L.b, y: yA.at(L.b) },
    ].sort((p, q) => p.y - q.y),
    put: Box[] = [];
  if (!s.phone) {
    const tall = 2 * z * 1.24,
      gap = Math.max(0, (tall + 4 - (ends[1]!.y - ends[0]!.y)) / 2);
    ends.forEach((e, i) => {
      const w = e.k === "b" ? ("b" as const) : ("r" as const),
        yy = Math.max(tall / 2 - 4, Math.min(foot - tall / 2 + 6, e.y + (i ? gap : -gap)));
      put.push(
        s.write(
          "groups",
          [
            { text: money(g, e.v), weight: "b" },
            { text: e.name, weight: w },
          ],
          right + 10,
          yy - tall / 2,
          "start",
          { halo: true },
        ),
      );
    });
  } else {
    const row = z * 1.24;
    const top1 = ends[0]!,
      low1 = ends[1]!;
    put.push(
      s.write("groups", [{ text: top1.name, weight: top1.k === "b" ? "b" : "r" }], right, Math.max(0, top1.y - row - 6), "end", { halo: true }),
    );
    const lw = s.m(low1.name, z, low1.k === "b" ? "b" : "r");
    let ly = low1.y + 9;
    while (ly < foot - row - 3 && crossesLine(R, X, yA.at, { x: right - lw, y: ly, w: lw, h: row })) ly += 3;
    put.push(
      s.write("groups", [{ text: low1.name, weight: low1.k === "b" ? "b" : "r" }], right, Math.min(foot - row - 2, ly), "end", { halo: true }),
    );
  }
  const below = footAxis(
    s,
    X,
    xA.ticks.filter((t) => t.v >= x0 - 1e-9 && t.v <= x1 + 1e-9),
    foot,
    left,
    right,
    g.name("x"),
  );
  if (c !== null) {
    const cx = X(c),
      cy = yA.at(amid(R, c, "a")),
      to = kind(g) === "gain" ? "to break even" : "to draw level",
      lines: Line[] = [
        { text: `${printed(g, c)}`, weight: "f", size: big },
        ...(s.phone ? [{ text: `${one(g)} to` }, { text: to.slice(3) }] : [{ text: `${one(g)} ${to}` }]),
      ];
    s.line("guides>finding", `M${r1(cx)} ${r1(cy + 7)}V${r1(foot)}`, "gx-axis gx-guide");
    s.ring("finding", cx, cy, 6);
    const sz = s.size(lines),
      spots = [
        [cx - sz.w - 14, cy - sz.h - 10],
        [cx + 14, foot - sz.h - 10],
        [cx - sz.w - 12, foot - sz.h - 10],
        [cx - sz.w - 6, cy - sz.h - 34],
        [cx - sz.w / 2, cy - sz.h - 26],
        [cx - sz.w - 6, cy - sz.h - 60],
        [left + 6, top],
      ] as const,
      clear = (b: Box) =>
        b.x >= left + 2 && b.x + b.w <= right && b.y >= 0 && b.y + b.h <= foot && !crossesLine(R, X, yA.at, b) && !put.some((q) => over(q, b));
    const at1 = spots.map(([x, y]) => ({ x, y, w: sz.w, h: sz.h })).find(clear) ?? { x: left + 6, y: 0, w: sz.w, h: sz.h };
    s.write("finding", lines, at1.x, at1.y, "start", { halo: true });
    put.push(at1, { x: cx - 1, y: cy, w: 2, h: foot - cy });
    // What is made or lost at the number they expect, drawn as the gap there.
    const plan = planOf(g);
    if (plan !== null) {
      const px = X(plan),
        ya = yA.at(amid(R, plan, "a")),
        yb = yA.at(amid(R, plan, "b")),
        v = madeAt(g, plan),
        L1: Line[] = [
          { text: `${say(Math.abs(v), 0, un(g))} ${v < 0 ? "loss" : "profit"}`, weight: "b" },
          { text: `at the ${say(plan, 0)} expected` },
        ],
        q = s.size(L1);
      s.line("finding", `M${r1(px)} ${r1(ya)}V${r1(yb)}`, "gx-run gx-s-ink");
      if (!put.some((b) => b.x < px + 2 && b.x + b.w > px - 2 && b.y + b.h > Math.max(ya, yb)))
        s.line("guides>finding", `M${r1(px)} ${r1(Math.max(ya, yb))}V${r1(foot)}`, "gx-axis gx-guide");
      put.push({ x: px - 1, y: Math.min(ya, yb), w: 2, h: foot - Math.min(ya, yb) });
      const at2 = [
        [px - q.w / 2, Math.max(ya, yb) + 10],
        [px - q.w - 8, Math.max(ya, yb) + 10],
        [px + 8, Math.max(ya, yb) + 12],
        [px + 8, foot - q.h - 6],
        [px - q.w - 8, foot - q.h - 6],
        [px - q.w - 10, Math.min(ya, yb) - q.h - 8],
      ]
        .map(([x, y]) => ({ x: x!, y: y!, w: q.w, h: q.h }))
        .find(
          (b) =>
            b.x >= left &&
            b.x + b.w <= s.w - EDGE &&
            b.y + b.h <= foot - 1 &&
            !crossesLine(R, X, yA.at, b) &&
            !put.slice(0, -1).some((o) => over(o, b)),
        );
      if (at2) {
        put.push(at2);
        s.write("finding", L1, at2.x, at2.y, "start", { halo: true });
      } else under(s, `${say(Math.abs(v), 0, un(g))} ${v < 0 ? "loss" : "profit"} at the ${say(plan, 0)} ${one(g)} expected.`);
    }
    // Which side is which, in each wedge or beside it: both are said or neither.
    const W = sidesOf(g),
      sides: ["groups" | "finding", string, "b" | "r", Box][] = [];
    (
      [
        [x0, c, W[0], "groups"],
        [c, x1, W[1], "finding"],
      ] as const
    ).forEach(([p, q, t, layer], i) => {
      const bold = i ? ("b" as const) : ("r" as const),
        w = s.m(t, z, bold),
        h = z * 1.24,
        tries = [0.5, 0.3, 0.7, 0.15, 0.85]
          .flatMap((k) => {
            const v = p + (q - p) * k,
              mx = Math.max(left + w / 2 + 4, Math.min(right - w / 2, X(v))),
              u = [amid(R, v, "a"), amid(R, v, "b")].map((n) => yA.at(n)),
              hiY = Math.min(...u),
              loY = Math.max(...u);
            return [
              [mx, (hiY + loY) / 2 - h / 2],
              ...[12, 22, 34, 48, 64].flatMap((d) => [
                [mx, loY + d],
                [mx, hiY - h - d],
              ]),
            ];
          })
          .map(([mx, y]) => ({ x: mx! - w / 2, y: y!, w, h })),
        b = tries.find((r) => r.y >= 0 && r.y + r.h <= foot - 2 && !crossesLine(R, X, yA.at, r) && !put.some((o) => over(o, r)));
      if (b) {
        put.push(b);
        sides.push([layer, t, bold, b]);
      }
    });
    if (sides.length === 2) for (const [layer, text, weight, b] of sides) s.write(layer, [{ text, weight }], b.x, b.y, "start", { halo: true });
  }
  s.h = below;
  answers(
    s,
    f,
    g,
    R.map((r) => ({ x: X(r.x), y: yA.at(r.b), k: r.i, shade: shadeAt(g, r) })),
    nearest(g),
  );
}
const planOf = (g: Graph): number | null => {
    const v = set(g, "plan", 0);
    return v > 0 ? v : null;
  },
  madeAt = (g: Graph, v: number): number => amid(rowsOf(g), v, "b") - amid(rowsOf(g), v, "a");
const over = (p: Box, q: Box) => p.x < q.x + q.w + 6 && q.x < p.x + p.w + 6 && p.y < q.y + q.h + 4 && q.y < p.y + p.h + 4;
const crossesLine = (R: Pt[], X: (v: number) => number, Y: (v: number) => number, b: Box): boolean =>
  (["a", "b"] as const).some((k) => {
    for (let i = 0; i <= 40; i++) {
      const px = b.x - 5 + ((b.w + 10) * i) / 40,
        x0 = R[0]!.x,
        x1 = R.at(-1)!.x,
        a = X(x0),
        z = X(x1);
      if (px < a || px > z) continue;
      const y = Y(amid(R, x0 + ((px - a) / (z - a)) * (x1 - x0), k));
      if (y > b.y - 5 && y < b.y + b.h + 5) return true;
    }
    return false;
  });
const shadeAt = (g: Graph, r: Pt): Shade => {
  const c = at(g);
  return c !== null && r.x >= c ? "strong" : "soft";
};
/** The arrow keys start on the first row past the crossing. */
const nearest = (g: Graph): number[] => {
  const c = at(g),
    R = rowsOf(g),
    r = c === null ? undefined : R.find((q) => q.x >= c);
  return r ? [r.i] : [];
};
export function tile(s: Scene, f: Form, g: Graph): void {
  const R = rowsOf(g),
    H = s.tall ?? s.w * 0.75;
  s.h = H;
  if (R.length < 2) return;
  const x0 = R[0]!.x,
    x1 = R.at(-1)!.x,
    hi = Math.max(...R.flatMap((r) => [r.a, r.b])),
    lo = Math.min(0, ...R.flatMap((r) => [r.a, r.b])),
    X = (v: number) => 6 + ((v - x0) / (x1 - x0)) * (s.w - 12),
    Y = (v: number) => H - 6 - ((v - lo) / (hi - lo)) * (H - 14),
    c = at(g),
    n = Math.floor((s.w - 12) / 6.4),
    D: string[] = [],
    S: string[] = [];
  for (let k = 0; k <= n; k++) {
    const v = x0 + ((x1 - x0) * k) / n,
      a = Y(amid(R, v, "a")),
      b = Y(amid(R, v, "b"));
    if (Math.abs(a - b) > 6) (c !== null && v > c ? D : S).push(`M${r1(X(v))} ${r1(Math.min(a, b) + 3)}V${r1(Math.max(a, b) - 3)}`);
  }
  fine(s, "marks", "soft", S.join(""), 1.8);
  fine(s, "finding", "strong", D.join(""), 2.2);
  for (const k of ["a", "b"] as const)
    s.line("groups", R.map((r, i) => `${i ? "L" : "M"}${r1(X(r.x))} ${r1(Y(r[k]))}`).join(""), `gx-run gx-s-${k === "a" ? "quiet" : "ink"}`);
  if (c !== null) s.ring("finding", X(c), Y(amid(R, c, "a")), 7);
  answers(
    s,
    f,
    g,
    R.map((r) => ({ x: X(r.x), y: Y(r.b), k: r.i, shade: shadeAt(g, r) })),
    nearest(g),
  );
}

/* ---------------- in words ---------------- */

export const count = (g: Graph, brief: boolean): string => {
  const G = kind(g) === "gain";
  return G
    ? brief
      ? "The thin lines are the loss or gain."
      : `Each thin line is the loss or gain at that many ${one(g)}.`
    : `The thin lines are the gap between the two${brief ? "" : ", bold once they have crossed"}.`;
};
export function facts(g: Graph): Vouched[] {
  const R = rowsOf(g),
    c = at(g),
    n = one(g),
    out: Vouched[] = [],
    u = un(g),
    d = dp(g);
  if (c !== null)
    out.push(
      { key: "needs", value: needs(g, c), dp: set(g, "whole", true) ? 0 : 1, says: `${n} to break even pays for itself level cross after` },
      { key: "cross", value: c, dp: 2, says: `${n} break even point` },
      { key: "worth", value: amid(R, c, "a"), dp: d, unit: u, says: `both at the crossing break even` },
      { key: "spent", value: amid(R, needs(g, c), "a"), dp: d, unit: u, says: `${g.name("a")} at the crossing to cover` },
      { key: "taken", value: amid(R, needs(g, c), "b"), dp: d, unit: u, says: `${g.name("b")} at the crossing` },
    );
  const F = R[0]!,
    L = R.at(-1)!;
  if (!F) return out;
  if (F.x === 0) out.push({ key: "fixed", value: F.a, dp: d, unit: u, says: `${g.name("a")} fixed before the first at the start` });
  out.push(
    { key: "end", value: L.b - L.a, dp: d, unit: u, says: `gain profit gap at ${say(L.x, 0)} ${n} in the end` },
    ...(planOf(g)
      ? [
          { key: "plan", value: planOf(g)!, dp: 0, says: `${n} expected forecast planned sales` },
          { key: "planned", value: madeAt(g, planOf(g)!), dp: 0, unit: u, says: `profit gain at the ${n} expected` },
          ...(c !== null ? [{ key: "margin", value: planOf(g)! - needs(g, c), dp: 0, says: `${n} margin of safety over break even` }] : []),
        ]
      : []),
    { key: "xend", value: L.x, dp: g.col("x")?.dp ?? 0, says: `${n} at the end most` },
  );
  for (const r of R.slice(0, 60))
    out.push(
      { key: `x:${r.i}`, value: r.x, dp: g.col("x")?.dp ?? 0, says: `at ${say(r.x, g.col("x")?.dp ?? 0)} ${n}` },
      { key: `a:${r.i}`, value: r.a, dp: d, unit: u, says: `${g.name("a")} at ${say(r.x, 0)} ${n}` },
      { key: `b:${r.i}`, value: r.b, dp: d, unit: u, says: `${g.name("b")} at ${say(r.x, 0)} ${n}` },
      { key: `d:${r.i}`, value: r.b - r.a, dp: d, unit: u, says: `${r.b < r.a ? "loss lost" : "gain profit"} at ${say(r.x, 0)} ${n}` },
    );
  return inFull(out);
}
export const speak = (g: Graph): string => {
  const c = at(g),
    R = rowsOf(g),
    L = R.at(-1);
  if (!L) return "There is nothing to draw.";
  return `${c === null ? "The two totals don't cross once" : `The two totals cross at ${printed(g, c)} ${one(g)}`}. At ${say(L.x, g.col("x")?.dp ?? 0)} ${one(g)}, ${kind(g) === "gain" ? low(g.name("a")) : labels(g)[0]} is ${money(g, L.a)} and ${kind(g) === "gain" ? low(g.name("b")) : labels(g)[1]} ${money(g, L.b)}.`;
};
export const table = (g: Graph): Sheet => {
  const c = at(g),
    R = rowsOf(g),
    xs = (v: number) => say(v, g.col("x")?.dp ?? 0),
    T = R.length <= 60 ? R : R.filter((_, i) => i % Math.ceil(R.length / 60) === 0 || i === R.length - 1),
    gap = kind(g) === "gain" ? "Loss or gain" : "Gap";
  return {
    heads: [g.name("x") || "Number", g.name("a"), g.name("b"), gap],
    rows: [
      ...(c === null ? [] : [[`${printed(g, c)} (the crossing)`, money(g, amid(R, c, "a")), money(g, amid(R, c, "b")), say(0, 0, un(g))]]),
      ...T.map((r) => [xs(r.x), money(g, r.a), money(g, r.b), money(g, r.b - r.a)]),
      ...(R.length ? [] : [["", "", "", ""]]),
    ],
  };
};
export const press = (g: Graph, k: number): Readout => {
  const r = rowsOf(g).find((q) => q.i === k);
  if (!r) return { title: "Nothing here", rows: [{ text: "No number" }] };
  const d = r.b - r.a,
    G = kind(g) === "gain";
  return {
    title: `${say(r.x, g.col("x")?.dp ?? 0)} ${r.x === 1 ? (g.r.names.row ?? one(g)) : one(g)}`,
    rows: [
      { shade: "ink", text: `${labels(g)[1]} ${money(g, r.b)}` },
      { shade: "quiet", text: `${labels(g)[0]} ${money(g, r.a)}` },
      { shade: shadeAt(g, r), text: d === 0 ? "Level" : `${G ? (d < 0 ? "Loses" : "Makes") : "Apart by"} ${money(g, Math.abs(d))}` },
    ],
  };
};
export const own = (g: Graph): string => {
  const c = at(g);
  return c === null
    ? "Neither total passes the other"
    : kind(g) === "gain"
      ? `It takes ${printed0(g, c)} ${one(g)} to break even`
      : kind(g) === "less"
        ? `Both cost the same after ${printed0(g, c)} ${one(g)}`
        : `One passes the other after ${printed0(g, c)} ${one(g)}`;
};
const printed0 = (g: Graph, v: number): string => {
  const n = needs(g, v);
  return say(n, Number.isInteger(n) ? 0 : 1);
};
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** "Cheaper after 14,000 miles", "pays back within four years": which side of the crossing a title puts something on, against where it is. */
function wrongSide(g: Graph, t: string, c: number): string | null {
  const w = one(g)
      .replace(/[^a-z ]/g, "")
      .replace(/s$/, ""),
    m = new RegExp(
      `\\b(within|before|by|under|below|up to|until|after|over|past|beyond|above|from) (?:about |around |roughly |nearly |almost )?(\\d[\\d,]*(?:\\.\\d+)?|${WORDS.slice(1).join("|")}) ${w}s?\\b`,
      "i",
    ).exec(t);
  if (!m) return null;
  const n = /^\d/.test(m[2]!) ? Number(m[2]!.replace(/,/g, "")) : WORDS.indexOf(m[2]!.toLowerCase()),
    early = /^(?:within|before|by|under|below|up to|until)$/i.test(m[1]!),
    miss = `the title says ${m[1]} ${m[2]} and the two cross at ${printed0(g, c)}`,
    R = rowsOf(g),
    first = labels(g)[R[0]!.a <= R[0]!.b ? 0 : 1],
    last = labels(g)[R.at(-1)!.a <= R.at(-1)!.b ? 0 : 1];
  if (kind(g) === "gain") {
    if (/\b(?:los(?:e|es|t|ing)|loss(?:es)?|short)\b/i.test(t)) return early ? (n > c * 1.03 ? miss : null) : n >= c ? miss : null;
    return early ? (n < c ? miss : null) : n < c * 0.97 ? miss : null;
  }
  const won = /\b(?:cheaper|costs? less|saves?|better value|best value|pays?|paid|wins?|ahead)\b/i.exec(t);
  if (!won || won.index > m.index) return null;
  const who = about([first, last], t.slice(0, m.index));
  if (who.length !== 1 || first === last) return early && /\b(?:pays?|paid)\b/i.test(won[0]) && n < c ? miss : null;
  return who[0] === last ? (early ? (n < c ? miss : null) : n < c * 0.97 ? miss : null) : early ? (n > c * 1.03 ? miss : null) : miss;
}
export function means(g: Graph, a: Around): Fault[] {
  const c = at(g),
    t = a.title ?? titleOf(g);
  if (rowsOf(g).length < 3) return [{ rule: "M7", what: "fewer than three points", ask: "What do the two totals come to at each point?" }];
  if (c === null) return [{ rule: "M11", what: "the two totals don't cross once", ask: "Do the two totals cross, and where?" }];
  const side = wrongSide(g, t, c);
  if (side) return [{ rule: "M11", what: side }];
  // "Needs 250 to break even" is a number of the file's own and still the wrong one.
  const typed = new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?) (?:${one(g).replace(/[^a-z ]/g, "")}|sales)\\b`, "i").exec(t)?.[1],
    n = typed ? Number(typed.replace(/,/g, "")) : c;
  if (
    /\bbreak(?:s|ing)?[- ]?even\b|\bbroke even\b|\bpa(?:ys?|id) (?:back|for (?:itself|themselves))\b/i.test(t) &&
    !/\b(?:lose|loses|loss|short|below|under|before|makes?|beyond|past|gain|profit|within|cheaper|not|never|more|fewer|less)\b/i.test(t) &&
    Math.abs(n - c) > Math.max(1, c * 0.03)
  )
    return [{ rule: "M11", what: `the title has them cross at ${typed} and they do at ${printed0(g, c)}` }];
  return /\b(?:never|not|doesn't|didn't|can't|won't)\b[^.]{0,20}\b(?:break[- ]even|pays? (?:back|for itself)|cross)/i.test(t)
    ? [{ rule: "M11", what: "the title says they never meet and they do" }]
    : [];
}
