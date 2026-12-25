import { stepped } from "./steps";
import { inWords, many, rowNoun, spell } from "./reader";
import { DRAWER_OF, FORM_RULES, PLOT_LIMITS, READ_LIMITS, type Form, type Pick, type PlotData, type Recipe } from "./recipe";
import type { Material } from "./read-all";
import { creditOf, whereOf, type Cond, type F } from "./facts";
import { bound, has, numeric, sayCol, type Col, type Table } from "./table";
import { book, prettyUnit, plainName, plainNumber, squash, withUnit } from "./num";
import { captionUnit } from "./units";
import { farRow, lineWithout } from "./apart";
import { fuller, withRange } from "./called";
import { nullWords, saysNothing, type Said } from "./text";
import { levelOf } from "./lines";
import { centreSaid } from "./centre";
import { namesRow, placesRow } from "./serial";
import { SMALL, isSmall, keySaid, nameCol, runCol, smallView, type Small } from "./small";

/**
 * From facts to a graph. A view is a form with its columns; its score is how much of what the
 * write-up says it can show. The best view is the engine's own choice; the same compose() turns
 * the model's choice into a recipe, so both go through one door.
 */
type Guide = NonNullable<Recipe["guide"]>;
export type View = {
  form: Form;
  table: string;
  x?: string;
  y: string[];
  by?: string;
  /** Conditions on columns that aren't drawn: only these rows are. */ only: Cond[];
  score: number;
  mark?: F;
  /** A before-and-after column the run is cut by, when it isn't the one made from `x` itself. */ stage?: string;
  /** For a table of a few rows, or a wide one turned round: which of the four small drawings. */ small?: Small;
};
export type Graph = { recipe: Recipe; data?: PlotData };

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const tableOf = (m: Material, id: string) => m.tables.find((t) => t.id === id);
export const colOf = (t: Table, name?: string) => (name ? t.cols.find((c) => same(c.name, name)) : undefined);
/** The columns a view shows, with the stage columns that are only another way of saying its x. */
function drawn(t: Table, v: View): Set<string> {
  const s = new Set([v.x, ...v.y, v.by].filter((q): q is string => !!q));
  for (const c of t.cols) if (c.spans && v.x === c.spans.on) s.add(c.name);
  if (v.stage) s.add(v.stage);
  for (const c of t.cols) if (c.tests && s.has(c.name)) s.add(c.tests.on);
  if (v.small === "pair") {
    const d = gapCol(t, v);
    if (d) s.add(d);
  }
  if (v.small) {
    const k = nameCol(t) ?? runCol(t);
    if (k) s.add(k.name);
  }
  return s;
}
/** The column that holds one of a pair's two numbers less the other. */
export const gapCol = (t: Table, v: { y: string[] }) =>
  t.cols.find((c) => c.made && / minus /.test(c.name) && v.y.length === 2 && v.y.every((n) => c.made!.includes(`"${n}"`)))?.name;
/** The same view as its table's few rows are drawn, when it has few. */
export function asSmall(m: Material, t: Table, v: View): View {
  const q = smallView(
    t,
    v,
    m.pairs.get(t.id),
    m.facts.some((f) => f.table === t.id && f.kind === "slope" && v.y.includes(f.cols[0]!)),
  );
  if (!q) return v;
  const rest = { ...v };
  delete rest.small;
  delete rest.x;
  delete rest.by;
  delete rest.stage;
  return { ...rest, only: v.only, form: q.form, y: q.y, ...(q.x ? { x: q.x } : {}), ...(q.by ? { by: q.by } : {}), small: q.small };
}
const key = (c: Cond[]) =>
  c
    .map((q) => `${q.col}|${q.op}|${q.value}`)
    .sort()
    .join("&");
/** Facts a reader could see in this view: about its columns, in exactly its slice. */
export function visible(m: Material, v: View): F[] {
  const t = tableOf(m, v.table)!,
    d = drawn(t, v),
    want = key(v.only);
  return m.facts.filter(
    (f) =>
      f.table === v.table &&
      f.kind !== "rows" &&
      f.cols.every((c) => d.has(c) || v.only.some((o) => o.col === c)) &&
      key(f.conds.filter((c) => !d.has(c.col))) === want &&
      about(v, f, t),
  );
}
const SHOWN: Record<Form, Partial<Record<F["kind"], number>>> = {
  marks: { value: 1, past: 1, mean: 1, median: 1, count: 1, diff: 1, percent: 0.9, min: 0.5, max: 0.5, p95: 0.4, ratio: 0.4, tail: 0.4 },
  nothing: { mean: 1, median: 1, count: 1, diff: 1, percent: 0.9, min: 0.5, max: 0.5, link: 1, slope: 0.8 },
  time: { value: 1, past: 1, mean: 1, median: 1, diff: 1, percent: 1, count: 0.5, min: 0.5, max: 0.6 },
  cloud: { value: 0.8, past: 0.8, slope: 1, link: 1, fit: 0.7, change: 1, mean: 0.8, median: 0.4, min: 0.5, max: 0.4 },
  shares: { share: 1, count: 1, diff: 1 },
  whole: { share: 1, count: 0.8, diff: 1 },
  spreads: { p95: 1, ratio: 1, percent: 1, median: 0.8, mean: 0.2, max: 0.3 },
  tail: { tail: 1, p95: 0.8, max: 0.8 },
  calendar: { max: 0.8, mean: 0.6, count: 0.6 },
  dated: { count: 1 },
  few: {},
};
const FEW_SHOWN: Partial<Record<F["kind"], number>> = {
  value: 0.95,
  past: 1.05,
  mean: 1.1,
  median: 0.5,
  min: 0.6,
  max: 0.6,
  count: 1,
  diff: 1,
  ratio: 1,
  percent: 1,
  slope: 1.1,
  link: 0.9,
  fit: 0.6,
};
const shows = (v: View, k: F["kind"]) => (v.small ? FEW_SHOWN[k] : SHOWN[v.form][k]);
const ofKind = (f: F, k: F["kind"]) => f.kind === k || !!f.parts?.some((p) => p.kind === k);
function about(v: View, f: F, t: Table): boolean {
  if (!shows(v, f.kind)) return false;
  if (v.small)
    return ["slope", "link", "fit"].includes(f.kind)
      ? v.small === "points" && f.cols[0] === v.y[0] && f.cols[1] === v.x
      : v.y.includes(f.cols[0]!) ||
          (v.small === "pair" && f.cols[0] === gapCol(t, v)) ||
          (v.small === "points" && f.cols[0] === v.x && f.kind === "value");
  if (v.form === "spreads" && (f.kind === "percent" || f.kind === "ratio") && !ofKind(f, "p95")) return false;
  if (v.form !== "spreads" && v.form !== "tail" && v.form !== "marks" && ofKind(f, "p95")) return false;
  if (v.form === "shares")
    return f.kind !== "diff"
      ? v.y.includes(f.cols[0]!) || (!!colOf(t, v.y[0])?.tests && colOf(t, v.y[0])!.tests!.on === f.cols[0])
      : ofKind(f, "share");
  if (v.form === "cloud" || (v.form === "nothing" && v.x)) {
    if (f.kind === "slope" || f.kind === "link" || f.kind === "fit" || f.kind === "change") return f.cols[0] === v.y[0] && f.cols[1] === v.x;
  }
  if (v.form === "dated")
    return (f.cols[0] === v.x && (f.conds.length > 1 || (f.kind === "count" && f.conds[0]?.col === v.x))) || f.conds.every((c) => c.col === v.by);
  return v.form === "time" || v.y.length === 0 || f.cols[0] === v.y[0];
}

const numsOf = (t: Table) => t.cols.filter((c) => c.type === "number" && !c.made);
/* ---------------- which views are worth looking at ---------------- */

export const distinctOf = (c: Col, t: Table) => {
  const s = new Set<number>();
  for (let i = 0; i < t.n && s.size < 5000; i++) if (t.keep[i] && has(c, i)) s.add(c.num ? c.num[i]! : c.lv![i]!);
  return s.size;
};

function viewsFor(m: Material, f: F): View[] {
  const t = tableOf(m, f.table)!,
    y = f.cols[0],
    out: View[] = [],
    /* "28: yes" and "28: no" of a column that only ever says 7 or 28 days are those two, by name. */ two = (n?: string) => {
      const c = colOf(t, n),
        on = c?.tests && c.made ? colOf(t, c.tests.on) : undefined;
      return on?.levels?.length === 2 && !/^(?:yes|no|y|n|true|false)$/i.test(on.levels[0]!) ? on.name : n;
    },
    put = (v: Omit<View, "table" | "score">) => out.push({ ...v, ...(v.by ? { by: two(v.by) } : {}), table: t.id, score: 0 });
  if (f.kind === "rows" || !y) return out;
  if (t.turned || isSmall(t)) {
    const k = nameCol(t) ?? runCol(t),
      asks = [
        { form: "marks" as Form, y: [y], by: k?.name },
        ...(f.cols[1] && ["slope", "link", "fit"].includes(f.kind) ? [{ form: "cloud" as Form, x: f.cols[1], y: [y] }] : []),
        ...(nameCol(t) && t.n <= SMALL.points && numsOf(t).length === 2 && numsOf(t)[0]!.unit !== numsOf(t)[1]!.unit
          ? [{ form: "cloud" as Form, x: numsOf(t)[0]!.name, y: [numsOf(t)[1]!.name] }]
          : []),
        ...(m.pairs.get(t.id) ?? []).filter((p) => p.a === y || p.b === y).map((p) => ({ form: "marks" as Form, y: [p.a, p.b], by: k?.name })),
      ];
    for (const a of asks) {
      const q = asSmall(m, t, { ...a, table: t.id, only: [], score: 0 });
      if (q.small) out.push(q);
    }
    if (out.length && !(m.parts.get(t.id) ?? []).length) return out;
  }
  // Where the table measured anything at all, the week, the site's number or the test's own number isn't it.
  const own = colOf(t, y)!;
  if (
    (namesRow(t, own) || placesRow(t, own)) &&
    t.cols.some((c) => c !== own && !c.made && c.type === "number" && !namesRow(t, c) && !placesRow(t, c))
  )
    return out;
  const col = colOf(t, y)!,
    condCols = [...new Set([...(f.over ? [f.over] : []), ...f.conds.map((c) => c.col)])].map((c) => colOf(t, c)!).filter((c) => c && c.name !== y),
    only = (...show: (string | undefined)[]) => {
      const d = new Set(show);
      for (const c of t.cols) if (c.spans && d.has(c.spans.on)) d.add(c.name);
      return f.conds.filter((c) => !d.has(c.col));
    };
  if (
    ["mean", "median", "diff", "percent", "min", "max", "count", "p95", "ratio", "tail"].includes(f.kind) &&
    col.type === "number" &&
    !(m.parts.get(t.id) ?? []).some((p) => (f.kind === "count" || f.kind === "diff") && f.cols.includes(p.whole) && f.cols.includes(p.part))
  ) {
    const gs = condCols.filter((c) => c.type === "group");
    for (const g of gs) {
      put({ form: "marks", y: [y], by: g.name, only: only(y, g.name) });
      if (ofKind(f, "p95")) put({ form: "spreads", y: [y], by: g.name, only: only(y, g.name) });
      if (g.spans) {
        const x = colOf(t, g.spans.on)!;
        if (distinctOf(x, t) >= 12 && t.n / distinctOf(x, t) < 1.6) put({ form: "time", x: x.name, y: [y], only: only(y, x.name) });
        if (x.type === "number") put({ form: "cloud", x: x.name, y: [y], only: only(y, x.name) });
      }
      if (g.num) put({ form: "cloud", x: g.name, y: [y], only: only(y, g.name) });
      for (const h of gs)
        if (h !== g && g.num && h.levels!.length <= 3) put({ form: "cloud", x: g.name, y: [y], by: h.name, only: only(y, g.name, h.name) });
    }
    // Two columns in one unit over the same months: a line each.
    const pr = (m.pairs.get(t.id) ?? []).find((p) => p.a === y || p.b === y),
      when = t.cols.find((c) => c.type === "date" && distinctOf(c, t) >= 12 && t.n / distinctOf(c, t) < 1.1);
    if (pr && when && !gs.length)
      put({
        form: "time",
        x: when.name,
        y: t.cols.filter((c) => c.name === pr.a || c.name === pr.b).map((c) => c.name),
        only: only(pr.a, pr.b, when.name),
      });
    if (!gs.length) {
      const s = condCols.find((c) => c.type === "number");
      put({ form: "marks", y: [y], only: only(y) });
      if (s) put({ form: "cloud", x: s.name, y: [y], only: only(y, s.name) });
      if (f.kind === "tail" || f.kind === "p95") put({ form: "tail", y: [y], only: only(y) });
    }
  }
  if (["link", "slope", "fit", "change"].includes(f.kind) || (f.kind === "min" && f.cols.length === 2)) {
    const x = f.cols[1]!;
    put({ form: "cloud", x, y: [y], only: only(y, x) });
    for (const g of condCols.filter((c) => c.type === "group" && c.name !== x && c.levels!.length <= 3))
      put({ form: "cloud", x, y: [y], by: g.name, only: only(y, x, g.name) });
  }
  const p = (m.parts.get(t.id) ?? []).find((q) => f.cols.includes(q.part) && f.cols.includes(q.whole));
  if (p && (f.kind === "share" || f.kind === "count" || f.kind === "diff")) {
    const ys = [p.part, p.whole],
      gs = condCols.filter((c) => c.name !== p.part && c.name !== p.whole),
      across = t.cols.find((c) => c.type === "order" && distinctOf(c, t) >= 9);
    for (const g of gs) {
      put({ form: "shares", x: g.name, y: ys, only: only(...ys, g.name) });
      if (g.spans) {
        const x = g.spans.on;
        put({ form: "shares", x, y: ys, only: only(...ys, x) });
        for (const h of t.cols.filter((c) => c.type === "group" && !c.made && c.levels!.length === 2))
          put({ form: "shares", x, y: ys, by: h.name, only: only(...ys, x, h.name) });
      }
    }
    if (!gs.length && across) put({ form: "shares", x: across.name, y: ys, only: [] });
    if (t.n <= 8) {
      const l = t.cols.find((c) => c.type === "label" || c.type === "group");
      if (l) put({ form: "shares", x: l.name, y: ys, only: [] });
    }
  }
  if ((f.kind === "count" || f.kind === "share") && col.type === "group")
    for (const test of t.cols.filter((c) => c.tests && (c.name === y || c.tests.on === y)))
      for (const g of t.cols.filter(
        (c) => c.type === "group" && c !== test && c.name !== test.tests!.on && c.levels!.length <= 8 && (condCols.includes(c) || c.spans),
      ))
        put({ form: "shares", x: g.name, y: [test.name], only: only(test.name, test.tests!.on, g.name) });
  if (col.type === "date" && f.kind === "count" && t.made) {
    put({ form: "dated", x: y, y: [], only: [] });
    const g = t.cols.find((c) => c.type === "group" && !c.spans && c.levels!.length <= 6);
    if (g) put({ form: "dated", x: y, y: [], by: g.name, only: [] });
  }
  return out;
}

/** Whether a form can be drawn from these columns, or what is wrong. */
export function fits(t: Table, v: Pick2): string | null {
  const r = FORM_RULES[v.form],
    x = colOf(t, v.x),
    ys = v.y.map((n) => colOf(t, n)),
    by = colOf(t, v.by);
  const ok = (c: Col, types: readonly string[]) =>
    types.includes(c.type) || (types.includes("number") && numeric(c)) || (types.includes("group") && c.type === "label" && t.n <= 8);
  if (v.form === "few") return "few";
  if (v.small) return [v.x, ...v.y, v.by].every((n) => !n || colOf(t, n)) ? null : "a column isn't there";
  if ((v.x && !x) || ys.some((c) => !c) || (v.by && !by)) return "a column isn't there";
  if (r.x.min && !x) return "no across column";
  if (r.x.max === 0 && x) return "takes no across column";
  if (x && !ok(x, r.x.types)) return `"${x.name}" can't run across`;
  if (ys.length < r.y.min || ys.length > r.y.max || (v.form === "dated" && ys.length)) return "too few or too many measures";
  if (ys.some((c) => !ok(c!, r.y.types))) return "a measure isn't numbers";
  if (new Set([v.x, ...v.y, v.by].filter(Boolean)).size !== [v.x, ...v.y, v.by].filter(Boolean).length) return "one column used twice";
  if (
    ys.length > 1 &&
    v.form !== "shares" &&
    /* Over one run they stand one over the other. */ !(v.form === "time" && ys.length === 2 && !v.by) &&
    new Set(ys.map((c) => c!.unit ?? "")).size > 1
  )
    return "two units on one scale";
  if (v.form === "shares" && ys.length === 1 && !(ys[0]!.type === "group" && ys[0]!.levels!.length === 2)) return "a share needs its whole";
  if (v.form === "shares" && ys.length === 2) {
    const [a, b] = [ys[0]!, ys[1]!];
    if (!a.num || !b.num) return "a share needs two counts";
    for (let i = 0; i < t.n; i++) if (has(a, i) && has(b, i) && (a.num[i]! < 0 || a.num[i]! > b.num[i]!)) return "the part is more than the whole";
  }
  if (by && (by.type !== "group" || !r.byLevels || by.levels!.length > r.byLevels[1])) return "that column can't split the rows";
  if (v.form === "spreads" && !by && ys.length < 2) return "one spread alone";
  if (v.form === "time" && by && by.levels!.length !== 2) return "time takes two groups";
  return null;
}
type Pick2 = { form: Form; x?: string; y: string[]; by?: string; small?: Small };
/** The fewest rows a view needs. */
export const leastRows = (v: { form: Form; small?: Small }) => (v.small ? SMALL.min[v.small] : FORM_RULES[v.form].rows[0]);

export function rowsIn(t: Table, v: { x?: string; y: string[]; by?: string; only: Cond[] }): number[] {
  const need = [v.x, ...v.y, v.by].filter((q): q is string => !!q).map((q) => colOf(t, q)!),
    tests = v.only.map((c) => [colOf(t, c.col)!, c] as const),
    out: number[] = [];
  for (let i = 0; i < t.n; i++) if (t.keep[i] && need.every((c) => has(c, i)) && tests.every(([c, q]) => holds(c, i, q))) out.push(i);
  return out;
}
export function holds(c: Col, i: number, q: Cond): boolean {
  if (!has(c, i)) return false;
  if (c.lv && c.levels) {
    const same2 = c.levels[c.lv[i]!]!.toLowerCase() === q.value.toLowerCase();
    return q.op === "=" ? same2 : q.op === "!=" ? !same2 : false;
  }
  if (!c.num) return q.op === "=" ? c.raw[i] === q.value : c.raw[i] !== q.value;
  const b = c.type === "date" ? Date.parse(q.value) / 864e5 : Number(q.value),
    a = c.num[i]!;
  return q.op === "=" ? a === b : q.op === "!=" ? a !== b : q.op === "<" ? a < b : q.op === "<=" ? a <= b : q.op === ">" ? a > b : a >= b;
}

/** Tables the write-up prints only repeat it. The rows behind them, when they are there, are what a graph is for. */
const summary = (t: Table) => t.from.kind === "doc-table" && !t.made && t.n < 10;

/** Columns whose heading was missing or lost, so the reader of the file gave them "Column 2". Nobody can read a graph of one until someone says what it is. The rows' own names are the exception: they say what they are. */
export const nameless = (t: Table, cols: (string | undefined)[]) =>
  cols.filter((c): c is string => !!c && /^Column \d+$/.test(c) && colOf(t, c)?.type !== "label");

export function rankViews(m: Material): View[] {
  const seen = new Map<string, View>(),
    lead = [...m.facts]
      .filter((f) => f.kind !== "rows")
      .sort((a, b) => creditOf(b) + b.pull * 0.05 - creditOf(a) - a.pull * 0.05)
      .slice(0, 90),
    loud = [...m.facts].sort((a, b) => b.pull - a.pull).slice(0, 40);
  const rich = m.tables.some((t) => !summary(t));
  for (const f of new Set([...lead, ...loud]))
    for (const v of viewsFor(m, f)) {
      const id = `${v.small ?? v.form}|${v.table}|${v.x}|${v.y}|${v.by}|${key(v.only)}`;
      if (seen.has(id)) continue;
      const t = tableOf(m, v.table)!;
      if (fits(t, v) || nameless(t, [v.x, ...v.y, v.by]).length) {
        seen.set(id, { ...v, score: -1 });
        continue;
      }
      const n = rowsIn(t, v).length;
      if (n < leastRows(v)) {
        seen.set(id, { ...v, score: -1 });
        continue;
      }
      seen.set(id, scored(m, v, t, n, rich));
    }
  return [...seen.values()].filter((v) => v.score > 0).sort((a, b) => b.score - a.score);
}
function scored(m: Material, v: View, t: Table, n: number, rich: boolean): View {
  const vis = visible(m, v),
    got = new Map<Said, number>();
  for (const f of vis)
    for (const h of f.meets)
      got.set(h.s, Math.max(got.get(h.s) ?? 0, h.s.weight * h.q * shows(v, f.kind)! * (h.s.where.every((q) => q.under === "table") ? 0.6 : 1)));
  // Each one's own difference also carries the two averages it is between.
  const pair = (m.pairs.get(t.id) ?? []).find((p) => p.diff === v.y[0] || p.a === v.y[0] || p.b === v.y[0]);
  if (pair && pair.diff === v.y[0])
    for (const f of m.facts)
      if (f.table === t.id && (f.cols[0] === pair.a || f.cols[0] === pair.b) && ["mean", "median"].includes(f.kind) && key(f.conds) === key(v.only))
        for (const h of f.meets) got.set(h.s, Math.max(got.get(h.s) ?? 0, h.s.weight * h.q * 0.7));
  const top = [...got.values()].sort((a, b) => b - a);
  let score = top.reduce((a, q, i) => a + q * (i < 6 ? 0.8 ** i : 0.08), 0) + Math.max(0, ...vis.map((f) => f.pull)) * 0.12;
  const by = colOf(t, v.by);
  score *= v.only.length ? 0.9 ** v.only.length : 1;
  if (by?.levels && by.levels.length > 5 && !v.small) score *= 0.9;
  if (summary(t) && rich) score *= 0.35;
  if (pair && pair.diff !== v.y[0] && v.form !== "nothing") score *= 0.85;
  if (n >= 20) score *= 1.08;
  // Shares of a whole read best over the whole run, with its stretches marked.
  if (v.form === "shares" && colOf(t, v.x)?.type === "order") score *= 1.1;
  if (v.form === "cloud" && v.by && !vis.some((f) => f.conds.some((c) => c.col === v.by) && f.meets.length)) score *= 0.85;
  // The file's order is most often what was set, then what was measured.
  if (v.form === "cloud" && t.cols.indexOf(colOf(t, v.x)!) > t.cols.indexOf(colOf(t, v.y[0])!) && !colOf(t, v.x)!.made) score *= 0.9;
  // The same groups as rows of dots before the same groups as columns of dots.
  if (v.form === "cloud" && colOf(t, v.x)?.type === "group" && !vis.some((f) => (f.kind === "slope" || f.kind === "link") && f.meets.length))
    score *= 0.9;
  if (t.from.kind === "doc-table" && !t.made && m.tables.some((q) => q.from.kind !== "doc-table" && q.n >= t.n)) score *= 0.9;
  const w = { ...v, score },
    mark = markOf(m, w, vis);
  // Splitting the rows by something the finding isn't about only adds to read.
  if (v.by && !v.small && v.form !== "shares" && mark && mark.over !== v.by && !mark.conds.some((c) => c.col === v.by)) w.score *= 0.82;
  // The write-up says nothing clearly changed, and the rows agree: the graph's claim is that.
  if (v.form === "marks" && !v.small && by && by.levels!.length <= FORM_RULES.nothing.byLevels![1] && n >= FORM_RULES.nothing.rows[0]) {
    const d = vis.find(
      (f) =>
        f.kind === "diff" &&
        f.unclear &&
        f.over === v.by &&
        ofKind(f, "mean") &&
        [f, ...f.parts!].some((q) => q.meets.some((h) => h.q > 0.3 && saysNothing(h.s, m.sentences))),
    );
    if (
      d &&
      (by.levels!.length < 3 ||
        ((d.meets.length || d.parts!.every((q) => q.meets.length)) &&
          [d, ...d.parts!].some((q) => q.meets.some((h) => h.s.where.some((w) => nullWords(w.text)))))) &&
      creditOf(d) > 0.25 * (mark ? creditOf(mark) : 0)
    )
      return { ...w, form: "nothing", score: w.score * 1.1, mark: d };
  }
  return { ...w, mark };
}

/** The fact to pick out: the one the write-up leans on most that says something changed or stands apart. */
export function markOf(m: Material, v: View, vis = visible(m, v)): F | undefined {
  const lift: Partial<Record<F["kind"], number>> = {
    diff: 1.25,
    percent: 1.3,
    ratio: 1.2,
    slope: 1.3,
    change: 2.2,
    count: 1.25,
    p95: 1.2,
    min: 0.4,
    max: 0.4,
    fit: 0.3,
    link: 0.9,
  };
  const t = tableOf(m, v.table)!;
  // Of two shares the write-up gives side by side, the first is the one it leads with.
  const first = (s: Said) => {
    const w = s.where[0]!,
      at = w.text.indexOf(s.text);
    return at < 0 ? 1 : at / w.text.length;
  };
  const best = (l: F[]) =>
    l.reduce<{ f?: F; s: number }>(
      (a, f) => {
        const s =
          (creditOf(f) + 0.12 * f.pull) *
          (shows(v, f.kind) ?? 0) *
          (lift[f.kind] ?? 1) *
          (v.small === "pair" && !f.meets.length && f.parts?.[0]?.kind === "value" && f.parts[0].cols[0] === f.parts[1]?.cols[0] ? 0.2 : 1) *
          (v.by && !f.conds.length && !f.parts ? 0.8 : 1) *
          (v.form === "shares" && !f.conds.some((c) => c.col === v.x || colOf(t, c.col)?.spans?.on === v.x) && f.over === undefined ? 0.4 : 1) *
          (v.form === "shares" && colOf(t, v.y[0])?.tests && !f.conds.some((c) => c.col === v.y[0] && c.value === yesOf(colOf(t, v.y[0])!))
            ? 0.3
            : 1) *
          (f.conds.some((c) => {
            const g = colOf(t, c.col);
            return g?.ordered && !g.from && !!g.levels && (g.spans || g.levels.length === 2 || g.num) && g.levels[0] !== c.value;
          })
            ? 1.2
            : 1) *
          (v.form === "shares" && f.meets[0] ? 1 + 0.03 * (1 - first(f.meets[0].s)) : 1);
        return s > a.s ? { f, s } : a;
      },
      { s: 0 },
    ).f;
  // A row far off the line is what the reader will ask about, so it is the one picked out.
  if (v.form === "cloud") {
    const far = vis.find((f) => f.kind === "min" && f.conds.length === 1 && f.conds[0]!.op === "=" && f.n === 1);
    if (far && vis.some((f) => f.kind === "slope" && f.conds.some((c) => c.op === "!=") && f.meets.length)) return far;
  }
  const top = best(vis);
  // Days set apart are the ones a reader has to be told about, so they are picked out and the title gives the rest.
  if (v.form === "time" && top) {
    const c = top.conds.find((q) => q.value.includes(", without "));
    if (c)
      return (
        vis.find(
          (f) =>
            f.kind === top.kind &&
            f.conds.length === top.conds.length &&
            f.conds.some((q) => q.col === c.col && q.value === c.value.split(", without ")[1]),
        ) ?? top
      );
  }
  // Counts before and after: the side after is the one a reader is told about.
  if (v.form === "shares" && top?.kind === "count") {
    const c = top.conds.find((q) => {
      const g = colOf(t, q.col);
      return q.col === v.x && g?.ordered && g.levels!.length === 2 && g.levels![0] === q.value;
    });
    if (c)
      return (
        vis.find(
          (f) =>
            f.kind === "count" &&
            f.conds.length === top.conds.length &&
            f.conds.every((q) => (q.col === c.col ? q.value !== c.value : top.conds.some((z) => z.col === q.col && z.value === q.value))),
        ) ?? top
      );
  }
  return top && sameCentre(m, t, v, top, vis);
}
/** A gap between medians that the write-up never gives is its gap between means, where means are what the write-up's numbers are, and the other way about. */
function sameCentre(m: Material, t: Table, v: View, f: F, vis: F[]): F {
  const own = f.parts?.[0].kind ?? f.kind,
    y = colOf(t, f.cols[0]);
  if ((own !== "mean" && own !== "median") || (f.parts ? f.parts.some((p) => p.meets.length) : f.meets.length) || !y?.num) return f;
  const said = centreSaid(t, y, [colOf(t, v.x), colOf(t, v.by)], m.said, m.sentences);
  if (!said || said === own) return f;
  const as = (k: F["conds"]) => key(k);
  return (
    vis.find(
      (q) =>
        (q.parts?.[0].kind ?? q.kind) === said &&
        !!q.parts === !!f.parts &&
        (f.parts ? q.kind === f.kind : true) &&
        q.cols.join("|") === f.cols.join("|") &&
        as(q.conds) === as(f.conds) &&
        (q.parts ?? []).every((p, i) => as(p.conds) === as(f.parts![i]!.conds)),
    ) ?? f
  );
}

/** What the write-up's own table calls the same numbers: "Attendance" over 61%, 78% and 70%, where the file says "Att n". */
function headed(m: Material, v: View, mark?: F): string | undefined {
  if ((v.form !== "shares" && v.form !== "time") || tableOf(m, v.table)?.turned) return undefined;
  const got = new Map<string, number>();
  for (const f of visible(m, v))
    if (mark && (f.kind === mark.kind || mark.parts?.some((p) => p.kind === f.kind)) && f.cols[0] === v.y[0] && f.kind !== "count")
      for (const h of f.meets)
        if (h.q >= 0.3 && h.s.cell && h.s.name) {
          const w = plainName(h.s.name.split(", ").pop()!);
          if (/^[A-Za-z][a-z]+( [a-z]+){0,2}$/.test(w)) got.set(w, (got.get(w) ?? 0) + 1);
        }
  const best = [...got].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 1 ? best[0] : undefined;
}
const yesOf = (c: Col) => c.levels?.find((l) => /^yes$/i.test(l)) ?? "yes";

/* ---------------- words code writes ---------------- */

export const wordCount = (s: string) =>
  squash(s.replace(/\{[FS]\d+\}\s?(?=[^\s.,;:!?'\u2019)%])/g, "0 ").replace(/\{[FS]\d+\}/g, "0"))
    .split(" ")
    .filter(Boolean).length;
import { cap } from "./simple";
const NAMED =
  /^(?:jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|january|february|march|april|may|june|july|august|september|october|november|december|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i;
const low = (s: string) => (/^[A-Z](?![A-Z\s]|$|\d)/.test(s) && !NAMED.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const WHOLE: Record<string, string> = book({
  d: "day",
  day: "day",
  days: "day",
  h: "hour",
  hr: "hour",
  hrs: "hour",
  hour: "hour",
  hours: "hour",
  min: "minute",
  mins: "minute",
  s: "second",
  wk: "week",
  wks: "week",
  week: "week",
  weeks: "week",
  mo: "month",
  month: "month",
  months: "month",
  yr: "year",
  yrs: "year",
  year: "year",
  years: "year",
});
/** Which rows a slice keeps, as words that follow what a row is: "plants at 14 days", "visits for Site B". */
export const onlyWords = (t: Table, only: Cond[]): string | undefined => {
  const out = only
    .map((c) => {
      const g = colOf(t, c.col);
      if (!g) return "";
      if (c.op === "=")
        return g.levels || g.type === "label" ? placeOf(g, c.value) : `where ${plainName(g.name).toLowerCase()} is ${withUnit(c.value, g.unit)}`;
      if (c.op === "!=") return `without ${plainName(g.name).toLowerCase()} ${withUnit(c.value, g.unit)}`;
      return `with ${plainName(g.name).toLowerCase()} ${({ "<": "under", "<=": "up to", ">": "over", ">=": "from" } as const)[c.op]} ${withUnit(c.value, g.unit)}`;
    })
    .filter(Boolean);
  return out.length ? out.join(", ") : undefined;
};
function placeOf(c: Col, level: string): string {
  const [l, gone] = level.split(", without ") as [string, string?];
  if (gone) return `${/^before/.test(l) ? l : "after"} without ${gone.replace(/^(\d+) to (\d+)/, "$1\u2013$2")}`;
  if (/^(before|after|from)\b/.test(l)) return l;
  if (/^other (days|weeks|months|runs|visits|rows|quarters|years)$/.test(l))
    return `on ${l}`.replace(/^on other (weeks|months|runs|rows|quarters|years)/, "in other $1");
  if (/^(week|day|run|trial|session|visit|month|round|step)s?\b/.test(l)) return `in ${l}`;
  if (/^\d{1,2}( \w{3})? to /.test(l)) return `from ${l}`;
  if (/^[\d.]+%$/.test(l)) return `at ${l} ${low(plainName(c.name).split(" ")[0]!)}`;
  const each = WHOLE[(c.unit ?? /\(([a-z]+)\)\s*$/i.exec(c.name)?.[1] ?? "").toLowerCase()];
  if (each && /^[\d.]+$/.test(l)) return `at ${l} ${each}${l === "1" ? "" : "s"}`;
  if (/^[\d.]+%?$/.test(l))
    return /^(day|week|run|trial|session|round)$/i.test(plainName(c.name))
      ? `on ${low(plainName(c.name))} ${l}`
      : `at ${low(plainName(c.name).split(" ")[0]!)} ${l}`;
  const q = /^([\d.,]+)\s?([A-Za-zµ°%][^\s]*)$/.exec(l),
    u = q && WHOLE[q[2]!.toLowerCase()];
  if (q && (u || q[2]!.length < 7)) return `at ${q[1]}${u ? ` ${u}${q[1] === "1" ? "" : "s"}` : /^(?:%|°$)/.test(q[2]!) ? q[2] : ` ${q[2]}`}`;
  if (/^(yes|no)$/i.test(l)) return `where ${plainName(c.name).toLowerCase()} is ${l.toLowerCase()}`;
  return `for ${l}`;
}
export type Titled = { title: string; uses: F[] };
/** A small table read out of the write-up's own sentences: "5 of 6 found the opening hours". */
const counted = (t: Table) =>
  !!t.caption && wordCount(t.caption) <= PLOT_LIMITS.noteWords && t.cols[1]?.name === "Count" && t.cols[2]?.name === "Out of";
const LABEL = 9;
const aloud = (s: string) => wordCount(s) <= LABEL && !/:|\babout\b/i.test(s) && (s.match(/\bof\b/gi) ?? []).length < 2;
/** Columns headed only by when they were taken: 2023 and 2024, May and June. */
const dated2 = (ys: string[]) =>
  ys.every((y) =>
    /^(?:(?:19|20)\d\d|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?: (?:19|20)\d\d)?|(?:19|20)\d\d\/\d\d|q[1-4])$/i.test(y.trim()),
  );
const atEach = (row: string) =>
  `${/\b(?:branch|shop|store|school|site|station|clinic|stall|stop|library|caf\u00e9|cafe|pub|pond|harbour|farm|hospital|surgery|depot|crossing|junction)$/i.test(row) ? "at" : /\b(?:room|town|village|city|county|country|region|area|ward|borough|district|kitchen|class|year|month|week|term|season)$/i.test(row) ? "in" : "for"} each ${row}`;
/** What the numbers count, where the heading doesn't say: the word given with the columns' names, or the word the write-up puts after the table's own numbers. */
function whatOf(m: Material, t: Table, ys: string[], names: Record<string, string>): string | null {
  const given = ys.map((y) => /,\s*([a-z][a-z ]{3,24})$/i.exec(names[y] ?? "")?.[1]).filter(Boolean) as string[];
  if (given.length && new Set(given.map((q) => q.toLowerCase())).size === 1) return cap(given[0]!.toLowerCase());
  // Numbers that have a unit are measured and not counted, so a word after the same number somewhere else ("0.5 cumecs") is another thing's.
  const mine = ys.length ? ys.map((y) => colOf(t, y)!) : t.cols.filter((c) => c.type === "number");
  if (mine.some((c) => c.unit && c.unit !== "%")) return null;
  const cells = new Set(mine.flatMap((c) => c.raw.map((q) => q.replace(/[^\d.]/g, ""))).filter(Boolean)),
    votes = new Map<string, number>();
  for (const s of m.sentences)
    if (s.under !== "table")
      for (const q of s.text.matchAll(/(?<![\d.,])(\d[\d,]*(?:\.\d+)?) ([a-z]{4,}s)\b/g))
        if (cells.has(q[1]!.replace(/,/g, ""))) votes.set(q[2]!, (votes.get(q[2]!) ?? 0) + 1);
  const best = [...votes]
    .filter(([w]) => w !== many(t.rowName) && !/^(?:times|years|weeks|days|hours|minutes|months|seconds|points|metres|others|percents)$/.test(w))
    .sort((a, b) => b[1] - a[1])[0];
  return best ? cap(best[0]) : null;
}
/**
 * What code calls a graph: a plain label of what is drawn, "Height by feed at 28 days". It never
 * says what the graph shows. That is a claim, and a claim is the student's or the model's to make.
 */
export function labelOf(m: Material, v: View, names: Record<string, string> = {}): string {
  const t = tableOf(m, v.table)!,
    raw = v.y[0] ?? "",
    asked = /\?/.test(raw) || /^(how|what|which|do|does|did|is|are|would|will|can)\b/i.test(raw),
    x = colOf(t, v.x),
    by = colOf(t, v.by),
    y = colOf(t, raw),
    test = y?.tests;
  // A question of twelve words is no heading. The model has given its column a short one.
  const short = (n: string) => {
    const q = names[n]?.replace(/,[^,]*$/, "").trim();
    return q && wordCount(q) <= 6 && !/[?:{]/.test(q) ? q : undefined;
  };
  const say = (c: Col) => spell(sayCol(t, c.name), m.sentences, c.unit),
    Y = test
      ? test.on === raw
        ? sayCol(t, raw)
        : test.not
          ? `not ${test.is.toLowerCase()}`
          : /^(?:outcome|status|result|state)$/i.test(plainName(test.on))
            ? `share ${low(test.is)}`
            : wordCount(plainName(test.on)) > 3
              ? (short(raw) ?? `answers to \u201c${plainName(test.on)}\u201d`)
              : `${many(t.rowName)} with ${low(plainName(test.on))} ${low(test.is)}`
      : asked
        ? "answers"
        : raw
          ? (headed(m, v, v.mark) ??
            (v.y.length > 1 && v.y.length < 4 && v.form !== "shares" && v.small !== "pair"
              ? v.y
                  .map((n, k) => {
                    const w = say(colOf(t, n)!),
                      same = w.split(" ").pop() === say(colOf(t, v.y[0])!).split(" ").pop();
                    return k && !same ? low(w) : w;
                  })
                  .join(" and ")
              : say(y!)))
          : "",
    row = t.rowName,
    only = onlyWords(t, v.only);
  const split = (c: Col) => {
    const own = wordCount(plainName(c.from ?? c.name)) > 3 ? short(c.name) : undefined;
    if (own && !c.spans) return `by ${low(own)}`;
    const at = /^before (.+)$/.exec(c.levels?.[0] ?? "")?.[1];
    const head = plainName(c.from ?? c.name);
    return !c.spans && /\s(?:by|in|at|on|from|to|with|of)$/i.test(head)
      ? `for each answer to \u201c${head}\u201d`
      : c.spans
        ? at && !at.includes("without")
          ? `before and after ${at}`
          : "stretch by stretch"
        : /\?$/.test(c.from ?? c.name)
          ? `by “${plainName(c.from ?? c.name)}”`
          : `by ${low(plainName(c.from ?? c.name))
              .replace(/\bwk\b/i, "week")
              .replace(/\s+(?:no\.?|number)$/i, "")}`;
  };
  let s: string;
  // A table read out of the write-up's own sentences is called what those sentences count.
  if (counted(t)) s = `${t.caption!}, by ${low(plainName(x?.name ?? "group"))}`;
  else if (t.turned) {
    const w = colOf(t, t.turned.when)!,
      on = Array.from({ length: t.n }, (_, i) => i).sort((p, q) => w.num![p]! - w.num![q]!),
      end = (i: number) => w.raw[i]!;
    s = `${raw === "Value" ? ((w) => (w ? `${w} ${atEach(row)}` : `Each ${row}`))(short(raw) ?? whatOf(m, t, [], names)) : /^(?:name|label|item|row|series|line|column|type|kind|what|thing)$/i.test(row) ? Y : `${Y} for each ${row}`}, ${end(on[0]!)} to ${end(on[on.length - 1]!)}`;
  } else if (v.small === "pair") {
    const [a, b] = v.y.map((n) => say(colOf(t, n)!).split(" ")) as [string[], string[]];
    let k = 0;
    while (k < Math.min(a.length, b.length) - 1 && a[k]!.toLowerCase() === b[k]!.toLowerCase()) k++;
    s = `${a.join(" ")} and ${low(b.slice(k).join(" "))} for each ${row}`;
    const what = dated2(v.y) && whatOf(m, t, v.y, names);
    if (what) s = `${what} ${atEach(row)}, ${plainName(v.y[0]!)} and ${plainName(v.y[1]!)}`;
  } else if (v.form === "dated") s = `Dates of ${many(row)}`;
  else if (v.form === "cloud" || (v.form === "nothing" && x))
    s = `${Y} and ${low(say(x!))}${(by && !v.small) || /^(?:row|line|reading|entry)$/.test(row) || low(say(x!)).split(" ").includes(row) ? "" : ` for each ${row}`}${by && !v.small ? `, ${split(by)}` : ""}`;
  else if (x) s = `${Y} ${x.type === "date" && !x.levels ? `by ${x.grain === "year" ? "year" : x.grain === "month" ? "month" : "date"}` : split(x)}`;
  else if (by) s = by.type === "label" || v.small ? `${Y} for each ${row}` : `${Y} ${split(by)}`;
  else s = `${Y} for each ${row}`;
  // One year on its own: "Visitors at each museum, 2024".
  if (!v.small || v.small === "names")
    if (raw && dated2([raw]) && row) s = `${whatOf(m, t, v.y, names) ?? "The count"} ${atEach(row)}, ${plainName(raw)}`;
  // A heading that is only a number names nothing, so the write-up's word for what was counted stands in for it.
  if (Y && !/[a-z]{2}/i.test(Y.replace(/[£$€%°]/g, "")) && !dated2([raw])) s = `${whatOf(m, t, v.y, names) ?? "The count"} ${row ? atEach(row) : ""}`;
  // "Share finished by version" reads as the version's doing.
  if ((Y.startsWith("share ") || (test && Y === short(raw))) && x) s = s.replace(`${Y} by `, `${Y}, by `);
  const whole = cap(squash(`${s}${only ? ` ${only}` : ""}`)),
    shorter = s.replace(/ for each [\w -]+$/, "");
  // Read aloud before it is printed: nine words at most, no colon, no "about", one "of" at most.
  return (
    [whole, cap(squash(s)), cap(squash(shorter)), cap(squash(Y))].find((q) => q && aloud(q)) ??
    cap(
      squash((Y || "What was measured").replace(/[:(].*$/, ""))
        .replace(/^(.*?\bof\b.*?) of .*$/i, "$1")
        .split(" ")
        .slice(0, LABEL)
        .join(" ")
        .replace(/ (?:of|for|and|in|at|by|the|a|to|with|from|on)$/i, ""),
    )
  );
}

/* ---------------- a view into what is stored and drawn ---------------- */

export type Words = { title: string; note?: string; tested?: string; names?: Record<string, string> };
/** A small graph's title says what is measured and what splits it, in the names a reader sees: "Release angle by day". */
function miniTitle(t: Table, f: F, names: Record<string, string>): string {
  const name = (c?: string) => (c ? (names[c] ?? cap(sayCol(t, c))) : "").replace(/,(?!\d).*$/, ""),
    y = name(f.cols[0]),
    low1 = (s: string) => low(s),
    by = colOf(t, f.over ?? f.conds.find((c) => c.op === "=" && c.col !== f.cols[0] && colOf(t, c.col)?.levels)?.col);
  if (["link", "slope", "fit", "change"].includes(f.kind) && f.cols[1]) return `${y} and ${low1(name(f.cols[1]))}`;
  if (by?.spans) return `${y}, stretch by stretch`;
  // Rows that already say "Day 1" and "Day 2" need no "by day" over them.
  if (by?.levels?.every((l) => l.toLowerCase().startsWith(name(by.name).toLowerCase()) || /^\d+$/.test(l))) return y;
  if (by) return /\bby\b/i.test(y) ? `${y}, ${low1(name(by.name))}` : `${y} by ${low1(name(by.name))}`;
  return y;
}

export function compose(
  m: Material,
  v: View,
  o: {
    words?: Words;
    mark?: F;
    also?: F[];
    origin: Recipe["origin"];
    misses?: string[];
    statedMark?: Said;
    line?: { key: string; name: string };
    ids: (s: Said) => string;
    /** Nothing is picked out: the title names nothing on the graph. */ bare?: boolean;
    /** The one group drawn strong, "" for none. */ strong?: string;
  },
): Graph {
  const t = tableOf(m, v.table)!,
    x = colOf(t, v.x),
    ys = v.y.map((n) => colOf(t, n)!),
    by = colOf(t, v.by),
    mark = o.mark ?? (o.statedMark || o.bare ? undefined : v.mark),
    vis = visible(m, v),
    auto = labelOf(m, { ...v, mark }, o.words?.names),
    title = o.words?.title ? o.words.title : auto,
    slots = (s = "") => [...s.matchAll(/\{([FS]\d+)\}/g)].map((q) => q[1]!);
  let rows = rowsIn(t, v);

  /* Facts the drawing needs, beyond those the words use. */
  const use = new Map<string, F>(),
    take = (f?: F) => {
      if (f) use.set(f.id, f);
      return f;
    },
    all = new Map(m.facts.map((f) => [f.id, f]));
  const note = o.words
    ? o.words.note
    : v.form === "shares" && counted(t) && !title.toLowerCase().startsWith(t.caption!.toLowerCase())
      ? cap(t.caption!)
      : undefined;
  take(mark);
  mark?.parts?.forEach(take);
  take(mark?.stands);
  for (const id of [...slots(title), ...slots(note)]) take(all.get(id));
  (o.also ?? []).forEach((f) => {
    take(f);
    f.parts?.forEach(take);
    take(f.stands);
  });
  // The stretches drawn are the ones the words give numbers for.
  const worded = [...slots(title), ...slots(o.words?.note)],
    told = (c: Col) =>
      worded.filter((id) => vis.some((f) => f.conds.some((q) => q.col === c.name) && (f.id === id || f.meets.some((h) => o.ids(h.s) === id)))).length;
  const stages =
      x && !v.small
        ? [v.stage ? colOf(t, v.stage) : stageOf(t, x, vis, mark), ...t.cols.filter((c) => c.spans?.on === x.name)].filter((c): c is Col => !!c)
        : [],
    stage = stages.reduce<Col | undefined>((a, c) => (!a || told(c) > told(a) ? c : a), undefined);
  const plain = (f: F, g: Col, kind: F["kind"]) =>
    f.kind === kind &&
    f.conds.some((c) => c.col === g.name) &&
    f.conds.every((c) => c.col === g.name || v.only.some((q) => q.col === c.col) || (v.form === "shares" && c.col === v.y[0]));
  let steps: string[] | undefined;
  if (stage && (v.form === "time" || (v.form === "shares" && !stage.lv?.every((q) => q < 0) && x!.type !== "group")) && ys.length) {
    const kind = v.form === "shares" ? "share" : [...use.values()].some((f) => ofKind(f, "median")) ? "median" : "mean",
      st = vis.filter((f) => plain(f, stage, kind));
    st.sort(
      (a, b) =>
        stage.levels!.indexOf(a.conds.find((c) => c.col === stage.name)!.value) -
        stage.levels!.indexOf(b.conds.find((c) => c.col === stage.name)!.value),
    );
    if (st.length > 1) steps = st.slice(0, 4).map((f) => take(f)!.id);
  }
  const strips = ["marks", "nothing", "tail"].includes(v.form) && !v.x && !v.small,
    centre: "mean" | "median" | undefined =
      strips || (!v.small && (v.form === "cloud" || v.form === "time"))
        ? ((ys[0] && !(mark && (["mean", "median", "p95"] as const).some((k) => ofKind(mark, k)))
            ? centreSaid(t, ys[0], [x, by], m.said, m.sentences)
            : null) ?? (saysMean(vis, mark) ? "mean" : "median"))
        : undefined;
  // The average row of a table of pairs, and the average line of a wide one, print facts of their own.
  if (v.small === "pair" && mark && (mark.kind === "mean" || mark.parts?.[0].kind === "mean"))
    for (const n of v.y) take(vis.find((f) => f.kind === "mean" && f.cols[0] === n && !f.conds.length));
  if (strips && by)
    vis
      .filter((f) => plain(f, by, centre!))
      .slice(0, 8)
      .forEach(take);
  if (v.form === "spreads" && by && mark) {
    const k = mark.parts?.[0].kind ?? mark.kind;
    vis.filter((f) => plain(f, by, k)).forEach(take);
  }
  if (strips && !by) take(vis.find((f) => f.kind === centre && f.conds.length === v.only.length));

  /* The one guide line. */
  let guide: Guide | undefined;
  const statedUsed = new Map<string, Said>(),
    state = (s: Said) => {
      const id = o.ids(s);
      statedUsed.set(id, s);
      return id;
    };
  const line =
    v.form === "cloud"
      ? [
          ...[lineWithout(m, v), mark?.kind === "slope" ? mark : undefined, mark && farRow(m, v, mark)?.line].filter((f): f is F => !!f),
          ...vis
            .filter((f) => f.kind === "slope" && f.meets.length && (!v.by || f.conds.some((c) => c.col === v.by) || !f.conds.length))
            .sort((a, b) => creditOf(b) - creditOf(a)),
          ...vis.filter((f) => f.kind === "slope" && !f.unclear && !f.conds.length && !repeats(t, x!)),
        ][0]
      : undefined;
  const level = levelOf(m, v, mark),
    named =
      level && o.line && o.line.key === level.key
        ? `${cap(o.line.name.replace(/^the /i, ""))}${level.kind === "aim" ? ` ${level.text}` : ""}`
        : level?.name;
  if (level?.said) guide = { kind: "level", at: state(level.said), axis: level.axis, ...(level.side ? { side: level.side } : {}), name: named };
  else if (level?.kind === "cut" || level?.kind === "zero") {
    // The line's place is a value on the scale, so it is kept as a fact of its own.
    const f: F = {
      id: `F${m.facts.length + 1}`,
      kind: "min",
      table: t.id,
      cols: [level.kind === "zero" ? v.y[0]! : x!.name],
      value: level.value,
      text: level.text,
      from: "all",
      conds: [],
      n: 0,
      meets: [],
      pull: 0,
      words: level.kind === "zero" ? "no difference" : "where the write-up cuts it",
    };
    m.facts.push(f);
    take(f);
    guide = { kind: "level", at: f.id, axis: "x", name: named };
  } else if (line) {
    take(line);
    guide = {
      kind: "fit",
      at: line.id,
      ...(line.conds.some((c) => !v.only.some((q) => q.col === c.col))
        ? { where: whereOf(line.conds.filter((c) => !v.only.some((q) => q.col === c.col))) }
        : {}),
    };
  }

  /* Columns: what is drawn, and any a slice needs. */
  const cols: Col[] = [x, ...ys, by].filter((c): c is Col => !!c),
    here = new Set(cols.map((c) => c.name));
  for (const f of o.also ?? [])
    for (const n of f.cols) {
      const c = colOf(t, n);
      if (c && !here.has(c.name) && (c.num || c.lv) && cols.length < PLOT_LIMITS.columns) {
        cols.push(c);
        here.add(c.name);
      }
    }
  // A change marked in a table of pairs is read off the change column, so its rows go along and the sum can be done again.
  if (v.small === "pair")
    for (const f of use.values()) {
      const c = f.kind === "value" ? colOf(t, f.cols[0]) : undefined;
      if (c?.num && !here.has(c.name) && cols.length < PLOT_LIMITS.columns) {
        cols.push(c);
        here.add(c.name);
      }
    }
  const strip = (f: F): F["where"] => {
    const q = f.conds
      .filter((c) => !v.only.some((k) => key([k]) === key([c])))
      .map((c) => {
        const g = colOf(t, c.col);
        if (g?.tests && !here.has(g.name)) return "";
        if (g && !here.has(g.name) && g.spans && here.has(g.spans.on)) {
          const w = g.spans.where[g.levels!.indexOf(c.value)]!;
          if (w.includes(g.name) && !cols.includes(g) && cols.length < PLOT_LIMITS.columns) {
            cols.push(g);
            here.add(g.name);
          }
          return w;
        }
        if (g && !here.has(g.name)) {
          if (cols.length < PLOT_LIMITS.columns && (g.num || g.lv)) {
            cols.push(g);
            here.add(g.name);
          } else return "";
        }
        return whereOf([c]);
      })
      .filter(Boolean)
      .join(" and ");
    return q || undefined;
  };
  const facts = [...use.values()]
    .slice(0, PLOT_LIMITS.facts)
    .map((f) => ({
      id: f.id,
      kind: f.kind,
      table: f.table,
      cols: f.cols,
      ...(strip(f) ? { where: strip(f) } : {}),
      ...(f.pm !== undefined ? { pm: f.pm } : {}),
      value: f.value,
      text: f.text,
      ...(f.of !== undefined ? { of: f.of } : {}),
      ...(f.step !== undefined ? { step: f.step } : {}),
      ...(f.parts?.every((p) => use.has(p.id)) ? { parts: f.parts.map((p) => p.id) } : f.stands ? { parts: [take(f.stands)!.id] } : {}),
      ...(f.level ? { against: state(f.level) } : {}),
      from: f.from,
      ...(f.meets[0] && f.meets[0].q >= 0.3 ? { agrees: state(f.meets[0].s) } : {}),
    }));
  for (const id of [...slots(title), ...slots(note)])
    if (id[0] === "S") {
      const s = m.said.find((q) => o.ids(q) === id);
      if (s) state(s);
    }
  if (o.statedMark) state(o.statedMark);

  /* Rows: thinned only when there are more than are drawn. */
  const of = rows.length;
  let cap2 = Math.min(PLOT_LIMITS.rows, FORM_RULES[v.form].rows[1]);
  if (of > cap2)
    rows = even(
      rows,
      cap2,
      by,
      cols.filter((c) => c.num && !c.lv),
      use,
      t,
      v,
    );
  let data = plot(rows, cols, v);
  while (rows.length > PLOT_LIMITS.inlineRows && JSON.stringify(data).length > PLOT_LIMITS.fileBytes) {
    cap2 = Math.floor(rows.length * 0.85);
    rows = even(
      rowsIn(t, v),
      cap2,
      by,
      cols.filter((c) => c.num && !c.lv),
      use,
      t,
      v,
    );
    data = plot(rows, cols, v);
  }

  const names: Record<string, string> = {
    row: t.rowName === "row" && t.cols.some((c) => c.type === "number" && c.num && !c.made) ? "reading" : t.rowName,
  };
  for (const c of cols) names[c.name] = cap(spell(sayCol(t, c.name), m.sentences, c.unit)).slice(0, PLOT_LIMITS.nameChars);
  // Lines from columns of their own have no one heading, so what they measure is said by the words in every bracket or by the table's caption.
  if (v.small === "run" && v.y.length > 1 && !v.by && !colOf(t, "scale")) {
    const tail = new Set(ys.map((c) => /\(([^()]{2,24})\)\s*$/.exec(c.name)?.[1]?.trim() ?? "")),
      one = [...tail][0],
      over = captionUnit(t.caption).name;
    if (tail.size === 1 && one && /[a-z]{3}/i.test(one) && !ys[0]!.unit) names.scale = cap(one);
    else if (over && over.split(" ").length <= 5 && ys.every((c) => c.unit === ys[0]!.unit))
      names.scale = `${cap(over)}${ys[0]!.unit ? `, ${ys[0]!.unit}` : ""}`;
  }
  Object.assign(names, o.words?.names ?? {});
  for (const c of [x, ...ys])
    if (c?.num && !(c === x && c.type === "date"))
      names[c.name] = withRange(fuller(names[c.name]!, t, m.sentences, PLOT_LIMITS.nameChars, c), c, t, m.sentences, PLOT_LIMITS.nameChars);
  const each = v.small && names.row ? rowNoun(t, names.row, v.y, m.sentences) : null;
  if (each) names.row = each.row;
  const wide = (c: Col) => {
    let lo = Infinity,
      hi = -Infinity;
    for (const i of rows)
      if (has(c, i)) {
        lo = Math.min(lo, c.num![i]!);
        hi = Math.max(hi, c.num![i]!);
      }
    return lo > 0 && hi / lo > 100;
  };
  const log: ("x" | "y")[] =
    v.form === "shares" || v.form === "dated"
      ? []
      : [
          ...(v.form === "cloud" && x && numeric(x) && wide(x) ? ["x" as const] : []),
          ...(ys.length && ys.every((c) => c.num) && ys.some(wide) ? ["y" as const] : []),
        ];
  const only = onlyWords(t, v.only) ?? t.only,
    notes = [
      ...t.notes.filter(
        (n) =>
          /left out|shown in|worked out|average|only a year|missing|drawn there|has no (?:number|date) (?:where|for)/.test(n) &&
          (!/"/.test(n) || cols.some((c) => n.includes(`"${c.name}"`) || c.made?.includes(`"${n.split('"')[1]}"`)) || /row/.test(n)),
      ),
      ...cols
        .filter((c) => c.made && !t.made && !(c.from && c.from === v.x) && !(v.small === "pair" && c.name === gapCol(t, v)))
        .map((c) => cap(`${plainName(c.name)}: ${c.made}`)),
      ...(guide?.where && mark?.n === 1
        ? [`The line leaves out ${rowSaid(t, mark)}, which is shown.`]
        : guide?.where && lineWithout(m, v)
          ? [`${cap(rowSaid(t, farRow(m, v)!.row))} is left out of the line.`]
          : []),
    ];
  notes.push(...missing(t, v, notes));
  // "51 pupils in 3 groups": the drawn counts add up to it, the column it comes from goes with the rows undrawn, or the sentence that says so goes with the graph.
  const size = each?.holds?.col,
    sum = (c: Col) => rows.reduce((a, i) => a + (c.num?.[i] || 0), 0),
    inside = each ? size && { n: sum(size), what: each.holds!.what } : t.holds,
    everyone = v.small && inside && inside.n > t.n ? inside : undefined,
    adds = !!everyone && (!!size || ys.some((c) => !!c.num && sum(c) === everyone.n));
  const says =
    everyone && !adds ? m.said.find((s) => s.value === everyone.n && s.where.some((q) => q.text.toLowerCase().includes(everyone.what))) : undefined;
  if (says) state(says);
  const holds = everyone && (adds || says) ? `${plainNumber(everyone.n, 0)} ${many(everyone.what)}` : undefined;
  if (holds && size && !cols.includes(size)) data = plot(rows, [...cols, size], v);
  // A small graph that would draw the same picture again adds nothing.
  const pic = (form: string, xs: (string | undefined)[], g?: string) => `${form}|${xs.filter(Boolean).join()}|${g ?? ""}`,
    seen = new Set([pic(v.form === "nothing" && !v.x ? "marks" : v.form, [v.x, ...v.y], v.by)]);
  const panels = new Set([
    `${v.form}|${[v.x, ...v.y, v.by]
      .filter((q): q is string => !!q)
      .sort()
      .join()}`,
  ]);
  const fresh = (f: F) => {
    const form = miniForm(t, f),
      nums = f.cols.filter((n) => {
        const c = colOf(t, n);
        return c?.num && !c.levels && c.type !== "date";
      }),
      g = f.cols.find((n) => colOf(t, n)?.levels),
      k = pic(form, form === "cloud" ? [nums[1], nums[0]] : [nums[0]], g);
    // Nor do two panels of the same rows under two headings, or of the same two numbers.
    const all = `${form}|${[...new Set(f.cols)].sort().join()}`,
      two =
        f.parts?.length === 2
          ? `=${f.parts
              .map((p) => p.text)
              .sort()
              .join()}`
          : "";
    if (seen.has(k) || panels.has(all) || (two && panels.has(two))) return false;
    seen.add(k);
    panels.add(all);
    if (two) panels.add(two);
    return true;
  };
  // The same rows are drawn once: in their groups where one of the two has them.
  const shape = (f: F) => {
    const nums = f.cols.filter((n) => {
        const c = colOf(t, n);
        return c?.num && !c.levels && c.type !== "date";
      }),
      g = f.cols.find((n) => colOf(t, n)?.levels);
    return { k: `${miniForm(t, f)}|${nums[0] ?? ""}`, g: nums.length === 1 ? g : "-" };
  };
  const alone = (f: F) => {
    const q = shape(f);
    return (
      !!q.g ||
      !(o.also ?? []).some((h) => {
        const z = shape(h);
        return h !== f && z.k === q.k && !!z.g && z.g !== "-";
      })
    );
  };
  const minis = (o.also ?? [])
    .filter(alone)
    .filter(fresh)
    .slice(0, PLOT_LIMITS.also)
    .map((f) => ({ fact: f.id, form: miniForm(t, f), title: miniTitle(t, f, names) }));
  const window =
    v.form === "time" && rows.length >= 400 && x
      ? windowOf(rows, x, mark && extreme(rows, mark, t) !== undefined ? { ...mark, conds: [] } : mark, t, mark ? extreme(rows, mark, t) : undefined)
      : undefined;
  const recipe: Recipe = {
    v: 1,
    form: v.form,
    ...(v.small ? { small: v.small } : {}),
    table: v.table,
    ...(v.x ? { x: x!.name } : {}),
    y: ys.map((c) => c.name),
    ...(by ? { by: by.name } : {}),
    names,
    title,
    ...(note ? { note } : {}),
    ...(o.words?.tested ? { tested: o.words.tested } : {}),
    ...(mark ? { mark: mark.id } : o.statedMark ? { mark: o.ids(o.statedMark) } : {}),
    ...(o.strong !== undefined && (v.by || v.form === "shares" || v.y.length > 1) ? { strong: o.strong } : {}),
    ...(steps ? { steps } : {}),
    ...(centre ? { centre } : {}),
    ...(notes.length ? { notes: [...new Set(notes)].slice(0, 6) } : {}),
    ...(only ? { only } : {}),
    ...(holds ? { holds } : {}),
    minis,
    facts,
    stated: [...statedUsed].slice(0, PLOT_LIMITS.facts).map(([id, s]) => statedOf(id, s)),
    ...(guide ? { guide } : {}),
    ...(log.length ? { log } : {}),
    ...(window ? { window } : {}),
    from: t.from,
    ...(rows.length < of ? { thin: { shown: rows.length, of, how: "even" as const } } : {}),
    data: rows.length <= PLOT_LIMITS.inlineRows ? { in: data } : { file: "", rows: rows.length },
    origin: o.origin,
    misses: o.misses ?? [],
  };
  return { recipe, data };
}
/** A person who left before the last two rounds has no row for them, and those readings are as missing as a blank one: how many, where every other person has a row at every step. */
function unwritten(t: Table, v: View, all: number[]): number {
  const x = colOf(t, v.x);
  if (v.form !== "time" || v.small || v.only.length || !x || x.type === "date" || !(x.num || (x.ordered && x.lv))) return 0;
  const at = (i: number) => (x.num ? x.num[i]! : x.lv![i]!),
    steps = new Set(all.map(at));
  if (steps.size < 4 || steps.size > 60) return 0;
  for (const who of t.cols) {
    if (who === x || !["label", "group"].includes(who.type) || who.made) continue;
    const at2 = new Map<string, Set<number>>();
    let twice = false;
    for (const i of all) {
      const k = who.raw[i]!;
      if (!k) {
        twice = true;
        break;
      }
      const q = at2.get(k) ?? at2.set(k, new Set()).get(k)!;
      if (q.has(at(i))) {
        twice = true;
        break;
      }
      q.add(at(i));
    }
    if (twice || at2.size < 6) continue;
    const gone = [...at2.values()].reduce((n, q) => n + steps.size - q.size, 0),
      short = [...at2.values()].filter((q) => q.size < steps.size).length;
    return gone && short <= Math.max(1, at2.size * 0.1) && gone <= at2.size * steps.size * 0.05 ? gone : 0;
  }
  return 0;
}
/** Rows nobody wrote: everybody was measured at every step, and one person's last two steps have no row at all. Nothing where the steps weren't the same for all. */
function absent(t: Table, x?: Col): number {
  if (!x || !(x.num || x.lv) || t.made || t.n > 20_000) return 0;
  const rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] && has(x, i)),
    key = (i: number) => (x.num ? x.num[i]! : x.lv![i]!),
    S = new Set(rows.map(key));
  if (S.size < 3 || S.size > 60) return 0;
  for (const who of t.cols) {
    if (who === x || who.made || (who.type !== "label" && !(who.type === "group" && (who.levels?.length ?? 0) > 5))) continue;
    const per = new Map<string, Set<number>>();
    let twice = false;
    for (const i of rows) {
      if (!has(who, i)) continue;
      const q = who.raw[i]!,
        p = per.get(q) ?? per.set(q, new Set()).get(q)!;
      if (p.has(key(i))) {
        twice = true;
        break;
      }
      p.add(key(i));
    }
    if (twice || per.size < 6) continue;
    const sizes = [...per.values()].map((p) => p.size),
      gone = per.size * S.size - sizes.reduce((a, b) => a + b, 0);
    return gone && sizes.filter((n) => n === S.size).length >= per.size * 0.9 ? gone : 0;
  }
  return 0;
}
/** Rows with a place on the graph and no value to put there, said in a line: "Hires is missing for March." */
function missing(t: Table, v: View, told: string[]): string[] {
  if (t.turned || t.summary || v.form === "few" || t.n > 20_000) return [];
  const all = rowsIn(t, { ...v, y: [] }),
    by = colOf(t, v.small === "run" ? v.x : (v.by ?? v.x));
  // Two columns with the same rows missing are said together.
  const out2: string[] = [],
    lost = new Map<string, { gone: number[]; what: string[] }>();
  for (const n of v.y) {
    const c = colOf(t, n);
    if (!c || c.type !== "number" || (c.made && !t.few)) continue;
    // A reading given as "<2" is told with its sign, since it was taken and the graph can't place it.
    const under = all.filter((i) => !has(c, i) && bound(c.raw[i]!));
    if (under.length) {
      const qs = under.map((i) => bound(c.raw[i]!)!),
        same2 = qs.every((q) => q.way === qs[0]!.way && q.than === qs[0]!.than),
        what = same2
          ? `${qs[0]!.way} than ${withUnit(qs[0]!.than, c.unit)}`
          : `only as ${qs.every((q) => q.way === "less") ? "less" : "more or less"} than a number`,
        row = t.rowName === "row" ? "reading" : t.rowName;
      out2.push(
        under.length <= 3 && v.small && by && same2
          ? `${cap(
              under
                .map((i) => keySaid(t, by, i))
                .join(", ")
                .replace(/, ([^,]*)$/, " and $1"),
            )} read ${what} and ${under.length > 1 ? "are" : "is"} left out.`
          : `${cap(under.length < 100 ? inWords(under.length) : plainNumber(under.length, 0))} ${under.length === 1 ? row : many(row)} that read ${what} ${under.length > 1 ? "are" : "is"} left out.`,
      );
    }
    if (told.some((q) => q.includes(`"${n}"`))) continue;
    const gone = all.filter((i) => !has(c, i) && !under.includes(i));
    if (gone.length === all.length) continue;
    const never = unwritten(t, v, all);
    if (!gone.length && !never) continue;
    if (never) {
      const k = gone.length + never;
      out2.push(`${cap(plainName(sayCol(t, n)))} is missing for ${k < 100 ? inWords(k) : plainNumber(k, 0)} ${k === 1 ? "reading" : "readings"}.`);
      continue;
    }
    const k = gone.join(),
      had = lost.get(k),
      what = plainName(sayCol(t, n));
    if (had) had.what.push(what);
    else lost.set(k, { gone, what: [what] });
  }
  const never = v.only.length || v.small ? 0 : absent(t, colOf(t, v.x));
  return [
    ...out2,
    ...[...lost.values()].map(({ gone, what }) => {
      const w = `${cap(what.join(" and "))} ${what.length > 1 ? "are" : "is"} missing for`,
        row = t.rowName === "row" ? "reading" : t.rowName;
      return gone.length <= 2 && v.small && by
        ? `${w} ${gone.map((i) => keySaid(t, by, i)).join(" and ")}.`
        : `${w} ${gone.length + never < 100 ? inWords(gone.length + never) : plainNumber(gone.length + never, 0)} ${gone.length + never === 1 ? row : many(row)}.`;
    }),
  ];
}
/** The before-and-after column that stands for this across column: the one the finding is about, or the first. */
export const stageOf = (t: Table, x: Col, vis: F[], mark?: F) =>
  t.cols.find(
    (c) =>
      c.spans?.on === x.name &&
      vis.some((f) => f.conds.some((q) => q.col === c.name) && (mark?.conds.some((q) => q.col === c.name) || mark?.over === c.name)),
  ) ?? t.cols.find((c) => c.spans?.on === x.name);
export const statedOf = (id: string, s: Said) => ({
  id,
  text: s.text,
  value: s.value,
  ...(s.unit ? { unit: s.unit } : {}),
  ...(s.tail ? { tail: s.tail } : {}),
  ...(s.pm !== undefined ? { pm: s.pm } : {}),
  ...(s.of !== undefined ? { of: s.of } : {}),
  ...(s.name ? { name: s.name } : {}),
  quote: s.quote,
});
export const strength = (s: Said) =>
  (s.where.some((q) =>
    new RegExp(
      `(design strength|target|limit|threshold|goal|pass mark|guideline|standard)[^.]{0,60}\\b${s.text.replace(/[^\d.]/g, "").replace(".", "\\.")}`,
      "i",
    ).test(q.text),
  )
    ? 10
    : 0) + s.weight;
export const saysMean = (vis: F[], mark?: F) =>
  mark && (ofKind(mark, "median") || ofKind(mark, "p95"))
    ? false
    : (mark && ofKind(mark, "mean")) || vis.some((f) => f.kind === "mean" && f.meets.length);
export const inReach = (rows: number[], c: Col, v: number) => {
  let lo = Infinity,
    hi = -Infinity;
  for (const i of rows) {
    lo = Math.min(lo, c.num![i]!);
    hi = Math.max(hi, c.num![i]!);
  }
  return v >= lo - (hi - lo) * 0.6 && v <= hi + (hi - lo) * 0.6;
};
const repeats = (t: Table, c: Col) =>
  c.num ? stepped(Array.from(c.num).filter((v, i) => t.keep[i] && has(c, i))) : distinctOf(c, t) <= 24 && t.n >= distinctOf(c, t) * 2.5;
const rowSaid = (t: Table, f: F) => {
  const i = [...Array(t.n).keys()].find((k) => f.conds.every((c) => holds(colOf(t, c.col)!, k, c))),
    l = t.cols.find((c) => c.type === "label");
  return i !== undefined && l ? l.raw[i]! : "one row";
};
/** Halfway between the last value on one side and the first on the other; for a date, the first day of the new side. */
export function firstOf(t: Table, c: Col, x: Col): { v: number } | null {
  let a = -Infinity,
    b = Infinity;
  for (let i = 0; i < t.n; i++)
    if (has(x, i)) {
      if (c.lv![i] === 0) a = Math.max(a, x.num![i]!);
      else if (x.num![i]! > a || c.lv![i]! > 0) b = Math.min(b, c.lv![i]! < 0 ? Infinity : x.num![i]!);
    }
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const said = /(?:before|from) ([\d.]+)/.exec(c.levels![0]!);
  return { v: x.type === "date" ? b : x.type === "number" && said ? Number(said[1]) : (a + b) / 2 };
}
function miniForm(t: Table, f: F): Form {
  const c = colOf(t, f.cols[0])!,
    y = f.cols[1] ? colOf(t, f.cols[1]) : undefined;
  if (["link", "slope", "fit", "change"].includes(f.kind)) return "cloud";
  if (f.kind === "share" || c.type === "group") return "shares";
  if (c.type === "date") return "dated";
  void y;
  return ofKind(f, "p95") && f.conds.length + (f.over ? 1 : 0) > 0 ? "spreads" : "marks";
}
/** The row a smallest or a largest is, so the close-up opens on it and the number points at it. */
function extreme(rows: number[], f: F, t: Table): number | undefined {
  const c = f.kind === "min" || f.kind === "max" ? colOf(t, f.cols[0]) : undefined;
  return c?.num
    ? rows.find(
        (i) =>
          c.num![i] === f.value &&
          f.conds.every((q) => {
            const g = colOf(t, q.col);
            return !g || holds(g, i, q);
          }),
      )
    : undefined;
}
function windowOf(rows: number[], x: Col, mark: F | undefined, t: Table, one?: number): [number, number] {
  const v = rows.map((i) => x.num![i]!).sort((a, b) => a - b),
    lo = v[0]!,
    hi = v[v.length - 1]!,
    w = (hi - lo) * 0.18,
    hot = mark?.conds.length ? rows.filter((i) => mark.conds.every((c) => holds(colOf(t, c.col)!, i, c))).map((i) => x.num![i]!) : [];
  const mid =
      one !== undefined ? x.num![one]! : hot.length && hot.length < rows.length / 2 ? hot.reduce((a, b) => a + b, 0) / hot.length : hi - w / 2,
    a = Math.max(lo, Math.min(hi - w, mid - w / 2));
  return [Number(a.toFixed(4)), Number((a + w).toFixed(4))];
}
function plot(rows: number[], cols: Col[], v: View): PlotData {
  return {
    rows: rows.length,
    cols: cols.map((c) => {
      // In a table of a few rows, the column that names each row is a group of one each, whatever it holds.
      if (v.small && c.name === v.by && !c.levels) {
        const said = rows.map((i) => keySaid(NONE, c, i)),
          levels = [...new Set(said)];
        return { name: c.name, type: "group" as const, levels, v: said.map((q) => levels.indexOf(q)) };
      }
      if (v.small && c.levels && c.lv && c.num && c.name === v.x && c.type !== "order")
        return {
          name: c.name,
          type: "number" as const,
          ...(c.unit ? { unit: prettyUnit(c.unit) } : {}),
          dp: dpIn(c, rows),
          v: rows.map((i) => (has(c, i) ? Math.round(c.num![i]! * 10 ** dpIn(c, rows)) : null)),
        };
      if (v.small && c.levels && c.num && v.y.includes(c.name))
        return {
          name: c.name,
          type: "number" as const,
          ...(c.unit ? { unit: prettyUnit(c.unit) } : {}),
          dp: dpIn(c, rows),
          v: rows.map((i) => (has(c, i) ? Math.round(c.num![i]! * 10 ** dpIn(c, rows)) : null)),
        };
      // Times written as words are drawn where they stand, and printed as they were written.
      if (c.type === "order" && c.levels && c.lv && c.num) {
        const at = c.levels.map((_, k) => {
            const i = c.lv!.indexOf(k);
            return i < 0 ? NaN : c.num![i]!;
          }),
          use = at.every((q) => !Number.isNaN(q)),
          step = use && at.every((q, k) => !k || Math.abs(q - at[k - 1]! - (at[1]! - at[0]!)) < 1e-9);
        return {
          name: c.name,
          type: "group" as const,
          levels: c.levels,
          ...(use && !step ? { at: at.map((q) => Number((q - at[0]!).toPrecision(8))) } : {}),
          v: rows.map((i) => (c.lv![i]! < 0 ? null : c.lv![i]!)),
        };
      }
      if (c.levels && c.lv)
        return {
          name: c.name,
          type: v.x === c.name && c.num && v.form === "cloud" ? ("number" as const) : ("group" as const),
          ...(c.unit ? { unit: prettyUnit(c.unit) } : {}),
          ...(v.x === c.name && c.num && v.form === "cloud"
            ? { dp: dpIn(c, rows), v: rows.map((i) => (has(c, i) ? Math.round(c.num![i]! * 10 ** dpIn(c, rows)) : null)) }
            : { levels: c.levels, v: rows.map((i) => (c.lv![i]! < 0 ? null : c.lv![i]!)) }),
        };
      if (c.type === "label") {
        const levels = [...new Set(rows.map((i) => c.raw[i]!))];
        return { name: c.name, type: "group" as const, levels, v: rows.map((i) => levels.indexOf(c.raw[i]!)) };
      }
      if (c.type === "date") return { name: c.name, type: "date" as const, v: rows.map((i) => (has(c, i) ? Number(c.num![i]!.toFixed(5)) : null)) };
      const dp = c.dp,
        k = 10 ** dp;
      return {
        name: c.name,
        type: c.type,
        ...(c.unit ? { unit: prettyUnit(c.unit) } : {}),
        dp,
        v: rows.map((i) => (has(c, i) ? Math.round(c.num![i]! * k) : null)),
        ...(c.work && rows.length <= 400 ? { how: rows.map((i) => c.work!.each[i] ?? "") } : {}),
      };
    }),
  };
}
const NONE = {} as Table;
const dpIn = (c: Col, rows: number[]) => Math.max(0, ...rows.slice(0, 200).map((i) => (String(c.num![i]).split(".")[1] ?? "").length));
/** The same fraction of every group, spread through the file's order, with each column's ends and every row a small slice names. */
function even(rows: number[], cap: number, by: Col | undefined, ends: Col[], use: Map<string, F>, t: Table, v: View): number[] {
  const keep = new Set<number>();
  for (const c of ends) {
    let a = rows[0]!,
      b = rows[0]!;
    for (const i of rows)
      if (has(c, i)) {
        if (c.num![i]! < c.num![a]!) a = i;
        if (c.num![i]! > c.num![b]!) b = i;
      }
    keep.add(a);
    keep.add(b);
  }
  for (const f of use.values()) {
    const i = extreme(rows, f, t);
    if (i !== undefined) keep.add(i);
  }
  for (const f of use.values()) {
    const q = f.conds.filter((c) => !v.only.includes(c));
    if (!q.length) continue;
    const hit = rows.filter((i) =>
      q.every((c) => {
        const g = colOf(t, c.col);
        return !g || holds(g, i, c);
      }),
    );
    if (hit.length <= cap * 0.1) hit.forEach((i) => keep.add(i));
  }
  const g = new Map<number, number[]>();
  for (const i of rows)
    if (!keep.has(i)) {
      const k = by?.lv?.[i] ?? 0;
      (g.get(k) ?? g.set(k, []).get(k)!).push(i);
    }
  const left = cap - keep.size,
    all = rows.length - keep.size;
  for (const is of g.values()) {
    const n = Math.floor((left * is.length) / all);
    for (let j = 0; j < n; j++) keep.add(is[Math.floor(((j + 0.5) * is.length) / n)]!);
  }
  return [...keep].sort((a, b) => a - b);
}
export { DRAWER_OF, READ_LIMITS };
export type { Pick };
