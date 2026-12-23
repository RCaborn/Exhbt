import { many, spell } from "./reader";
import { DRAWER_OF, FORM_RULES, PLOT_LIMITS, READ_LIMITS, type Form, type Pick, type PlotData, type Recipe } from "./recipe";
import type { Material } from "./read-all";
import { creditOf, whereOf, type Cond, type F } from "./facts";
import { has, numeric, sayCol, type Col, type Table } from "./table";
import { prettyUnit, dayText, plainName, squash, withUnit, plainNumber } from "./num";
import { saysNothing, type Said } from "./text";
import { levelOf } from "./lines";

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
  return s;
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
  marks: { mean: 1, median: 1, count: 1, diff: 1, percent: 0.9, min: 0.5, max: 0.5, p95: 0.4, ratio: 0.4, tail: 0.4 },
  nothing: { mean: 1, median: 1, count: 1, diff: 1, percent: 0.9, min: 0.5, max: 0.5, link: 1, slope: 0.8 },
  time: { mean: 1, median: 1, diff: 1, percent: 1, count: 0.5, min: 0.5, max: 0.6 },
  cloud: { slope: 1, link: 1, fit: 0.7, change: 1, mean: 0.8, median: 0.4, min: 0.5, max: 0.4 },
  shares: { share: 1, count: 1, diff: 1 },
  spreads: { p95: 1, ratio: 1, percent: 1, median: 0.8, mean: 0.2, max: 0.3 },
  tail: { tail: 1, p95: 0.8, max: 0.8 },
  calendar: { max: 0.8, mean: 0.6, count: 0.6 },
  dated: { count: 1 },
  few: {},
};
const ofKind = (f: F, k: F["kind"]) => f.kind === k || !!f.parts?.some((p) => p.kind === k);
function about(v: View, f: F, t: Table): boolean {
  if (!SHOWN[v.form][f.kind]) return false;
  if (v.form === "spreads" && (f.kind === "percent" || f.kind === "ratio") && !ofKind(f, "p95")) return false;
  if (v.form !== "spreads" && v.form !== "tail" && v.form !== "marks" && ofKind(f, "p95")) return false;
  if (v.form === "shares")
    return f.kind !== "diff" ? v.y.includes(f.cols[0]!) || (!!colOf(t, v.y[0])?.tests && colOf(t, v.y[0])!.tests!.on === f.cols[0]) : ofKind(f, "share");
  if (v.form === "cloud" || (v.form === "nothing" && v.x)) {
    if (f.kind === "slope" || f.kind === "link" || f.kind === "fit" || f.kind === "change") return f.cols[0] === v.y[0] && f.cols[1] === v.x;
  }
  if (v.form === "dated") return (f.cols[0] === v.x && f.conds.length > 1) || f.conds.every((c) => c.col === v.by);
  return v.form === "time" || v.y.length === 0 || f.cols[0] === v.y[0];
}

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
    put = (v: Omit<View, "table" | "score">) => out.push({ ...v, table: t.id, score: 0 });
  if (f.kind === "rows" || !y) return out;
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
      for (const h of gs) if (h !== g && g.num && h.levels!.length <= 3) put({ form: "cloud", x: g.name, y: [y], by: h.name, only: only(y, g.name, h.name) });
    }
    // Two columns in one unit over the same months: a line each.
    const pr = (m.pairs.get(t.id) ?? []).find((p) => p.a === y || p.b === y),
      when = t.cols.find((c) => c.type === "date" && distinctOf(c, t) >= 12 && t.n / distinctOf(c, t) < 1.1);
    if (pr && when && !gs.length)
      put({ form: "time", x: when.name, y: t.cols.filter((c) => c.name === pr.a || c.name === pr.b).map((c) => c.name), only: only(pr.a, pr.b, when.name) });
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
  if ((v.x && !x) || ys.some((c) => !c) || (v.by && !by)) return "a column isn't there";
  if (r.x.min && !x) return "no across column";
  if (r.x.max === 0 && x) return "takes no across column";
  if (x && !ok(x, r.x.types)) return `"${x.name}" can't run across`;
  if (ys.length < r.y.min || ys.length > r.y.max || (v.form === "dated" && ys.length)) return "too few or too many measures";
  if (ys.some((c) => !ok(c!, r.y.types))) return "a measure isn't numbers";
  if (new Set([v.x, ...v.y, v.by].filter(Boolean)).size !== [v.x, ...v.y, v.by].filter(Boolean).length) return "one column used twice";
  if (ys.length > 1 && v.form !== "shares" && new Set(ys.map((c) => c!.unit ?? "")).size > 1) return "two units on one scale";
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
type Pick2 = { form: Form; x?: string; y: string[]; by?: string };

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
      const id = `${v.form}|${v.table}|${v.x}|${v.y}|${v.by}|${key(v.only)}`;
      if (seen.has(id)) continue;
      const t = tableOf(m, v.table)!;
      if (fits(t, v)) {
        seen.set(id, { ...v, score: -1 });
        continue;
      }
      const n = rowsIn(t, v).length;
      if (n < FORM_RULES[v.form].rows[0]) {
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
      got.set(h.s, Math.max(got.get(h.s) ?? 0, h.s.weight * h.q * SHOWN[v.form][f.kind]! * (h.s.where.every((q) => q.under === "table") ? 0.6 : 1)));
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
  if (by && by.levels!.length > 5) score *= 0.9;
  if (summary(t) && rich) score *= 0.35;
  if (pair && pair.diff !== v.y[0] && v.form !== "nothing") score *= 0.85;
  if (n >= 20) score *= 1.08;
  // Shares of a whole read best over the whole run, with its stretches marked.
  if (v.form === "shares" && colOf(t, v.x)?.type === "order") score *= 1.1;
  if (v.form === "cloud" && v.by && !vis.some((f) => f.conds.some((c) => c.col === v.by) && f.meets.length)) score *= 0.85;
  // The file's order is most often what was set, then what was measured.
  if (v.form === "cloud" && t.cols.indexOf(colOf(t, v.x)!) > t.cols.indexOf(colOf(t, v.y[0])!) && !colOf(t, v.x)!.made) score *= 0.9;
  // The same groups as rows of dots before the same groups as columns of dots.
  if (v.form === "cloud" && colOf(t, v.x)?.type === "group" && !vis.some((f) => (f.kind === "slope" || f.kind === "link") && f.meets.length)) score *= 0.9;
  if (t.from.kind === "doc-table" && !t.made && m.tables.some((q) => q.from.kind !== "doc-table" && q.n >= t.n)) score *= 0.9;
  const w = { ...v, score },
    mark = markOf(m, w, vis);
  // Splitting the rows by something the finding isn't about only adds to read.
  if (v.by && v.form !== "shares" && mark && mark.over !== v.by && !mark.conds.some((c) => c.col === v.by)) w.score *= 0.82;
  // The write-up says nothing clearly changed, and the rows agree: the graph's claim is that.
  if (v.form === "marks" && by && by.levels!.length === 2 && n >= FORM_RULES.nothing.rows[0]) {
    const d = vis.find(
      (f) =>
        f.kind === "diff" &&
        f.unclear &&
        f.over === v.by &&
        ofKind(f, "mean") &&
        [f, ...f.parts!].some((q) => q.meets.some((h) => h.q > 0.3 && saysNothing(h.s, m.sentences))),
    );
    if (d && creditOf(d) > 0.25 * (mark ? creditOf(mark) : 0)) return { ...w, form: "nothing", score: w.score * 1.1, mark: d };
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
  const best = (l: F[]) =>
    l.reduce<{ f?: F; s: number }>(
      (a, f) => {
        const s =
          (creditOf(f) + 0.12 * f.pull) *
          (SHOWN[v.form][f.kind] ?? 0) *
          (lift[f.kind] ?? 1) *
          (v.by && !f.conds.length && !f.parts ? 0.8 : 1) *
          (v.form === "shares" && !f.conds.some((c) => c.col === v.x || colOf(t, c.col)?.spans?.on === v.x) && f.over === undefined ? 0.4 : 1) *
          (v.form === "shares" && colOf(t, v.y[0])?.tests && !f.conds.some((c) => c.col === v.y[0] && c.value === yesOf(colOf(t, v.y[0])!)) ? 0.3 : 1) *
          (f.conds.some((c) => {
            const g = colOf(t, c.col);
            return g?.ordered && g.levels![0] !== c.value;
          })
            ? 1.2
            : 1);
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
            f.kind === top.kind && f.conds.length === top.conds.length && f.conds.some((q) => q.col === c.col && q.value === c.value.split(", without ")[1]),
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
  return top;
}

const UNIT: Record<string, string> = {
  m: "metre",
  cm: "centimetre",
  mm: "millimetre",
  km: "kilometre",
  kg: "kilo",
  g: "gram",
  s: "second",
  h: "hour",
  min: "minute",
  "\u00b0C": "degree",
};
const LONG: Record<string, string> = {
  Jan: "January",
  Feb: "February",
  Mar: "March",
  Apr: "April",
  Jun: "June",
  Jul: "July",
  Aug: "August",
  Sep: "September",
  Oct: "October",
  Nov: "November",
  Dec: "December",
};
/** What the write-up's own table calls the same numbers: "Compliance" over 58.9%, 81.3% and 74.2%, where the file says "HH done". */
function headed(m: Material, v: View, mark?: F): string | undefined {
  if (v.form !== "shares" && v.form !== "time") return undefined;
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
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const slot = (f: F) => `{${f.id}}`;
const low = (s: string) => (/^[A-Z](?![A-Z\s]|$|\d)/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
function placeOf(c: Col, level: string): string {
  const [l, gone] = level.split(", without ") as [string, string?];
  if (gone) return `${/^before/.test(l) ? l : "after"} without ${gone.replace(/^(\d+) to (\d+)/, "$1\u2013$2")}`;
  if (/^(before|after|from)\b/.test(l)) return l;
  if (/^other (days|weeks|months|runs|visits|rows|quarters|years)$/.test(l))
    return `on ${l}`.replace(/^on other (weeks|months|runs|rows|quarters|years)/, "in other $1");
  if (/^(week|day|run|trial|session|visit|month|round|step)s?\b/.test(l)) return `in ${l}`;
  if (/^\d{1,2}( \w{3})? to /.test(l)) return `from ${l}`;
  if (/^[\d.]+%$/.test(l)) return `at ${l} ${low(plainName(c.name).split(" ")[0]!)}`;
  if (/^[\d.]+%?$/.test(l))
    return /^(day|week|run|trial|session|round)$/i.test(plainName(c.name))
      ? `on ${low(plainName(c.name))} ${l}`
      : `at ${low(plainName(c.name).split(" ")[0]!)} ${l}`;
  if (/^(yes|no)$/i.test(l)) return `where ${plainName(c.name).toLowerCase()} is ${l.toLowerCase()}`;
  return `for ${l}`;
}
/** The whole a count or share is out of, as a fact of its own so it has a slot too. */
export function wholeOf(m: Material, f: F): F {
  const have = m.facts.find((q) => q.kind === "rows" && q.table === f.table && q.where === f.where && q.value === f.of && q.cols.join() === f.cols.join());
  if (have) return have;
  const w: F = {
    ...f,
    id: `F${m.facts.length + 1}`,
    kind: "rows",
    value: f.of!,
    text: plainNumber(f.of!, 0),
    unit: undefined,
    of: undefined,
    meets: [],
    parts: undefined,
    pull: 0,
    words: `what ${f.id} is out of`,
  };
  m.facts.push(w);
  return w;
}
export type Titled = { title: string; uses: F[]; note?: string };
/** A plain sentence that states the figures and claims nothing more. Tried in order until one is within twelve words. */
export function codeTitle(m: Material, v: View, mark: F | undefined, own?: Titled): Titled {
  const t = tableOf(m, v.table)!,
    tries: Titled[] = own ? [own] : [],
    asked = /\?/.test(v.y[0] ?? "") || /^(how|what|which|do|does|did|is|are|would|will|can)\b/i.test(v.y[0] ?? ""),
    raw = v.y[0] ? sayCol(t, v.y[0]) : "",
    Y = asked ? "answers" : raw ? (headed(m, v, mark) ?? spell(raw, m.sentences)) : "",
    vis = visible(m, v),
    y = colOf(t, v.y[0]);
  const put = (title: string, uses: F[], note?: string) => tries.push({ title: cap(squash(title)), uses, note });
  const two = (a: F, b: F, over: string, verb: string) => {
    const c = colOf(t, over)!,
      lv = (f: F) => f.conds.find((q) => q.col === over)?.value ?? "";
    const [p, q] = [placeOf(c, lv(a)), placeOf(c, lv(b))];
    if (/^at [\d.]+% /.test(p) && c.num) return `${verb} ${slot(a)} ${p}, ${slot(b)} at ${lv(b)}`;
    if (/^(at|on) \S+ [\d.]+%?$/.test(p) && c.num) return `${verb} ${slot(a)} ${p}, ${slot(b)} ${p.slice(0, 2)} ${lv(b)}`;
    return `${verb} ${slot(a)} ${p}, ${slot(b)} ${q}`;
  };
  if (v.form === "nothing" && mark?.parts && mark.over) {
    const c = colOf(t, mark.over)!,
      l = c.levels!;
    put(
      /^(yes|no)$/i.test(l[0]!)
        ? `No clear difference in ${low(Y)} by ${low(plainName(c.name))}`
        : `No clear difference in ${low(Y)} between ${l[0]} and ${l[1]}`,
      [],
    );
    put(`No clear difference in ${low(Y)}`, []);
  }
  if (v.form === "nothing" && v.x) put(`No clear link between ${low(Y)} and ${low(spell(sayCol(t, v.x), m.sentences))}`, []);
  if (v.form === "dated" && mark?.of) {
    const d = mark.conds.map((c) => Date.parse(c.value) / 864e5),
      year = colOf(t, v.x)!.grain === "year",
      w = wholeOf(m, mark),
      at = (q: number) => dayText(q, year ? "year" : "month");
    put(`${slot(mark)} of ${slot(w)} ${many(t.rowName)} ${year ? "date from" : "fall between"} ${at(d[0]!)} ${year ? "to" : "and"} ${at(d[1]!)}`, [mark, w]);
  }
  if (mark) {
    const verb = (f: F) => (f.kind === "median" ? `median ${Y} was` : f.kind === "p95" ? `${Y} at the 95th percentile was` : `${Y} averaged`),
      pair = mark.parts;
    if (v.form === "shares") {
      const test = colOf(t, v.y[0])?.tests,
        self = !!test && test.on === v.y[0],
        name = self ? Y : test ? `${test.not ? "not " : ""}${test.is.toLowerCase()}` : Y,
        over =
          mark.over ??
          mark.conds.find((c) => c.col !== v.y[0] && c.col !== test?.on && !v.only.some((o) => o.col === c.col))?.col ??
          (colOf(t, v.x)?.levels ? v.x : undefined),
        c = over ? colOf(t, over) : undefined;
      if (c?.levels || t.n <= 8) {
        const levels = c?.levels ?? colOf(t, v.x)!.raw,
          on = c?.name ?? v.x!,
          small = (f: F) => f.of! < 20,
          pick = (l: string, k: F["kind"]) =>
            vis.find(
              (f) =>
                f.kind === k &&
                f.cols[0] === v.y[0] &&
                (!test || f.conds.some((q) => q.col === v.y[0])) &&
                f.conds.some((q) => q.col === on && q.value === l) &&
                f.conds.every(
                  (q) => q.col === on || (test ? q.col === v.y[0] && q.value === yesOf(colOf(t, v.y[0])!) : false) || v.only.some((o) => o.col === q.col),
                ),
            );
        const counts = levels.map((l) => pick(l, "count")),
          shares = levels.map((l) => pick(l, "share")),
          few =
            counts.some((f) => f && small(f)) ||
            !shares.some(Boolean) ||
            Math.max(0, ...counts.map((f) => (f ? creditOf(f) : 0))) > Math.max(0, ...shares.map((f) => (f ? creditOf(f) : 0))),
          use = (few ? counts : shares).filter((f): f is F => !!f),
          cc = colOf(t, on)!,
          lv = (f: F) => f.conds.find((q) => q.col === on)!.value;
        if (use.length > 1 && few) {
          const a = use[0]!,
            b = use[use.length - 1]!,
            wa = wholeOf(m, a),
            wb = wholeOf(m, b);
          if (self) put(`${name} in ${slot(a)} of ${slot(wa)} ${placeOf(cc, lv(a))}, ${slot(b)} of ${slot(wb)} ${placeOf(cc, lv(b))}`, [a, wa, b, wb]);
          else put(`${slot(a)} of ${slot(wa)} ${test ? `${name} ` : ""}${placeOf(cc, lv(a))}, ${slot(b)} of ${slot(wb)} ${placeOf(cc, lv(b))}`, [a, wa, b, wb]);
          put(`${slot(a)} of ${slot(wa)} ${placeOf(cc, lv(a))}, ${slot(b)} of ${slot(wb)} ${placeOf(cc, lv(b))}`, [a, wa, b, wb], self ? name : undefined);
        } else if (use.length > 2) {
          put(`${name} went from ${use.slice(0, -1).map(slot).join(" to ")}, then ${slot(use[use.length - 1]!)}`, use.slice(0, 4));
        } else if (use.length > 1) put(two(use[0]!, use[1]!, on, `${name} was`), use);
      }
      put(`${name} was ${slot(mark)}`, [mark]);
    } else if (mark.kind === "min" && v.form === "cloud" && mark.n === 1) {
      const s = vis.find((f) => f.kind === "slope" && f.conds.some((c) => c.op === "!=")),
        who = rowSaid(t, mark);
      if (s) sloped(s, `, ${who.length < 16 && !who.includes(" ") ? who : "one"} left out`);
    } else if (mark.kind === "slope" && v.form === "cloud") sloped(mark);
    else if (mark.kind === "link")
      put(`${Y} and ${sayCol(t, v.x!)} have a ${/^rank/.test(mark.words) ? "rank correlation" : "correlation"} of ${slot(mark)}`, [mark]);
    else if (mark.kind === "change" && pair) {
      const [a, b] = pair,
        u = colOf(t, v.x)?.unit,
        at = (f: F) => withUnit(f.conds[0]!.value, u);
      put(`${Y} averaged ${slot(a)} at ${at(a)}, ${slot(b)} at ${at(b)}`, [a, b]);
    } else if (mark.kind === "count" && mark.of) {
      const w = wholeOf(m, mark),
        p = (m.pairs.get(t.id) ?? []).find((q) => q.diff === v.y[0]),
        up = mark.conds.some((c) => c.op === ">"),
        rest = mark.conds.find((c) => c.col !== v.y[0]),
        c = rest && colOf(t, rest.col),
        tail = c ? ` ${placeOf(c, rest!.value)}` : "";
      if (p) put(`${slot(mark)} of ${slot(w)} had ${sayCol(t, p.a)} ${up ? "above" : "below"} ${sayCol(t, p.b)}${tail}`, [mark, w]);
      else if (mark.aim) put(`${slot(mark)} of ${slot(w)} reached ${mark.aim.text}${tail}`, [mark, w]);
      else put(`${Y} went ${up ? "up" : "down"} in ${slot(mark)} of ${slot(w)}${tail}`, [mark, w]);
    }
    if (v.form === "spreads" && (pair ?? vis.filter((f) => f.kind === "p95" && f.conds.length === 1 + v.only.length)).length > 1) {
      const [a, b] = pair ?? vis.filter((f) => f.kind === "p95" && f.conds.length === 1 + v.only.length);
      if (/^(ms|s|min|h)$/.test(y?.unit ?? "")) put(`The slowest one in twenty went from ${slot(a!)} to ${slot(b!)}`, [a!, b!]);
      put(`${Y} at the 95th percentile went from ${slot(a!)} to ${slot(b!)}`, [a!, b!]);
    }
    // Two levels side by side: the first, and the one picked out (or the last).
    const over = mark.over ?? mark.conds.find((c) => colOf(t, c.col)?.levels && !v.only.some((o) => o.col === c.col))?.col,
      g = over ? colOf(t, over) : undefined;
    if (g?.levels && v.form === "time" && g.levels.some((l) => l.includes(", without "))) {
      const at = (l: string) =>
          vis.find((f) => f.kind === mark.kind && f.conds.length === 1 + v.only.length && f.conds.some((c) => c.col === over && c.value === l)),
        sides = g.levels.filter((l) => !g.levels!.some((q) => q.endsWith(`, without ${l}`))).map(at),
        mid = at(g.levels.find((l) => g.levels!.some((q) => q.endsWith(`, without ${l}`)))!);
      const day = /^before (\d{1,2} )([A-Z][a-z]{2})$/.exec(g.levels[0]!);
      if (sides[0] && sides[1] && mid)
        put(
          day ? `${Y} before and after ${day[1]}${LONG[day[2]!] ?? day[2]}` : two(sides[0], sides[1], over!, verb(mark)),
          [sides[0], sides[1], mid],
          `${mid.conds[0]!.value.replace(/[A-Z][a-z]{2}\b/g, (q) => LONG[q] ?? q)} averaged separately`,
        );
    }
    if (g?.levels) {
      const kind = pair ? pair[0].kind : mark.kind === "median" || mark.kind === "p95" ? mark.kind : "mean",
        lv = g.levels
          .map((l) =>
            vis.find(
              (f) =>
                f.kind === kind &&
                f.conds.some((c) => c.col === over && c.value === l) &&
                f.conds.every((c) => c.col === over || v.only.some((o) => o.col === c.col)),
            ),
          )
          .filter((f): f is F => !!f),
        hit = pair ? pair[1] : (lv.find((f) => f.where === mark.where) ?? lv[lv.length - 1]),
        first = pair ? pair[0] : lv[0] === hit ? lv[lv.length - 1] : lv[0];
      if (first && hit) {
        const [a, b] = lv.indexOf(first) > lv.indexOf(hit) ? [hit, first] : [first, hit];
        if (/^other /.test(g.levels[0]!) && a.conds.some((c) => c.value === g.levels![0]))
          put(`${verb(b)} ${slot(b)} ${placeOf(g, g.levels[1]!)}, ${slot(a)} otherwise`, [b, a]);
        put(two(a, b, over!, verb(a)), [a, b]);
        if (g.spans && !/^other /.test(g.levels[0]!)) put(`${verb(a)} ${slot(a)}, then ${slot(b)}`, [a, b]);
        put(`${verb(b)} ${slot(b)} ${placeOf(g, b.conds.find((c) => c.col === over)!.value)}`, [b]);
      }
    }
    if (mark.kind === "mean" && !mark.conds.length && mark.value > 0) {
      const p = (m.pairs.get(t.id) ?? []).find((q) => q.diff === v.y[0]);
      if (p) {
        const [a, b] = [spell(sayCol(t, p.a), m.sentences).split(" "), spell(sayCol(t, p.b), m.sentences).split(" ")];
        let k = 0;
        while (k < Math.min(a.length, b.length) - 1 && a[k] === b[k]) k++;
        const [A, B] = [a.slice(k).join(" "), b.slice(k).join(" ")];
        tries.splice(own ? 1 : 0, 0, {
          title: cap(k ? `${a.slice(0, k).join(" ")} averaged ${slot(mark)} more for ${A} than ${B}` : `${A} averaged ${slot(mark)} more than ${low(B)}`),
          uses: [mark],
        });
      }
    }
    if (["mean", "median", "p95"].includes(mark.kind)) put(`${verb(mark)} ${slot(mark)}`, [mark]);
    if (mark.kind === "max" || mark.kind === "min") put(`The ${mark.kind === "max" ? "largest" : "smallest"} ${Y} was ${slot(mark)}`, [mark]);
    if (mark.kind === "tail" && mark.of) {
      const w = wholeOf(m, mark);
      put(`${slot(mark)} of ${slot(w)} were over ${withUnit(mark.conds[mark.conds.length - 1]!.value, y?.unit)}`, [mark, w]);
    }
  }
  function sloped(f: F, end = "") {
    // A worked-out column has no name anyone would say, so the graph is only labelled.
    if (/^\d|\bminus\b|\//.test(Y)) {
      const x = colOf(t, f.cols[1])!,
        X = low(spell(sayCol(t, x.name), m.sentences, x.unit)),
        by = colOf(t, v.by);
      return put(`${Y} against ${X}${by ? `, by ${low(plainName(by.name))}` : ""}`, []);
    }
    const x = colOf(t, f.cols[1])!,
      step = `${f.step === 1 ? "" : `${f.step} `}${f.step === 1 && x.unit ? (UNIT[x.unit] ?? x.unit) : (x.unit ?? (f.step === 1 ? "step" : ""))}`.trim(),
      over = f.conds.find((c) => c.col === v.by),
      verb = f.value > 0 ? "goes up" : "changes by";
    for (const e of [`${end}${over ? ` ${placeOf(colOf(t, over.col)!, over.value)}` : ""}`, ""])
      for (const X of [low(spell(sayCol(t, x.name), m.sentences, x.unit)), ""])
        if (f.value > 0 && !y?.unit && X) put(`Each ${step} ${x.unit ? "of " : "in "}${X} goes with ${slot(f)} more ${low(Y)}${e}`, [f]);
        else put(`${Y} ${verb} ${slot(f)} for each ${step}${X ? ` ${x.unit ? "of " : "in "}${X}` : ""}${e}`, [f]);
  }
  put(v.by ? `${Y || "Dates"} for each ${plainName(v.by)}` : v.x ? `${Y} against ${sayCol(t, v.x)}` : Y || plainName(v.x ?? "the data"), []);
  return (
    tries.find((q) => wordCount(q.title) <= PLOT_LIMITS.titleWords && !/undefined/.test(q.title)) ?? {
      title: cap(Y.split(" ").slice(0, 8).join(" ") || "The data"),
      uses: [],
    }
  );
}

/* ---------------- a view into what is stored and drawn ---------------- */

export type Words = { title: string; note?: string; tested?: string; names?: Record<string, string> };
/** A small graph's title says what is measured and what splits it, in the names a reader sees: "Release angle by day". */
function miniTitle(t: Table, f: F, names: Record<string, string>): string {
  const name = (c?: string) => (c ? (names[c] ?? cap(sayCol(t, c))) : "").replace(/,.*$/, ""),
    y = name(f.cols[0]),
    low1 = (s: string) => low(s),
    by = colOf(t, f.over ?? f.conds.find((c) => c.op === "=" && c.col !== f.cols[0] && colOf(t, c.col)?.levels)?.col);
  if (["link", "slope", "fit", "change"].includes(f.kind) && f.cols[1]) return `${y} against ${low1(name(f.cols[1]))}`;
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
    own?: Titled;
    line?: { key: string; name: string };
    ids: (s: Said) => string;
  },
): Graph {
  const t = tableOf(m, v.table)!,
    x = colOf(t, v.x),
    ys = v.y.map((n) => colOf(t, n)!),
    by = colOf(t, v.by),
    mark = o.mark ?? (o.statedMark ? undefined : v.mark),
    vis = visible(m, v),
    auto = codeTitle(m, v, mark, o.own),
    title = o.words?.title ?? auto.title,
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
    : (auto.note ??
      (v.form === "shares" && t.caption && wordCount(t.caption) <= PLOT_LIMITS.noteWords && t.cols[1]?.name === "Count" && t.cols[2]?.name === "Out of"
        ? cap(t.caption)
        : undefined));
  take(mark);
  mark?.parts?.forEach(take);
  for (const id of [...slots(title), ...slots(note)]) take(all.get(id));
  if (!o.words || title === auto.title) auto.uses.forEach(take);
  (o.also ?? []).forEach(take);
  // The stretches drawn are the ones the words give numbers for.
  const worded = [...slots(title), ...slots(o.words?.note)],
    told = (c: Col) =>
      worded.filter((id) => vis.some((f) => f.conds.some((q) => q.col === c.name) && (f.id === id || f.meets.some((h) => o.ids(h.s) === id)))).length;
  const stages = x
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
        stage.levels!.indexOf(a.conds.find((c) => c.col === stage.name)!.value) - stage.levels!.indexOf(b.conds.find((c) => c.col === stage.name)!.value),
    );
    if (st.length > 1) steps = st.slice(0, 4).map((f) => take(f)!.id);
  }
  const strips = ["marks", "nothing", "tail"].includes(v.form) && !v.x,
    centre: "mean" | "median" | undefined = strips || v.form === "cloud" || v.form === "time" ? (saysMean(vis, mark) ? "mean" : "median") : undefined;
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
          ...(mark?.kind === "slope" ? [mark] : []),
          ...vis
            .filter((f) => f.kind === "slope" && f.meets.length && (!v.by || f.conds.some((c) => c.col === v.by) || !f.conds.length))
            .sort((a, b) => creditOf(b) - creditOf(a)),
          ...vis.filter((f) => f.kind === "slope" && !f.unclear && !f.conds.length && !repeats(t, x!)),
        ][0]
      : undefined;
  const level = levelOf(m, v, mark),
    named = level && o.line && o.line.key === level.key ? `${o.line.name}${level.kind === "aim" ? ` ${level.text}` : ""}` : level?.name;
  if (level?.said) guide = { kind: "level", at: state(level.said), axis: level.axis, name: named };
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

  const names: Record<string, string> = { row: t.rowName };
  for (const c of cols) names[c.name] = cap(spell(sayCol(t, c.name), m.sentences, c.unit)).slice(0, PLOT_LIMITS.nameChars);
  Object.assign(names, o.words?.names ?? {});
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
  const notes = [
    ...v.only.map((c) => `${plainName(c.col)}: ${c.op === "=" ? "" : `${c.op} `}${c.value} only`),
    ...t.notes.filter(
      (n) =>
        /left out|shown in|worked out|average|only a year/.test(n) &&
        (!/"/.test(n) || cols.some((c) => n.includes(`"${c.name}"`) || c.made?.includes(`"${n.split('"')[1]}"`)) || /row/.test(n)),
    ),
    ...cols.filter((c) => c.made && !t.made).map((c) => cap(`${plainName(c.name)}: ${c.made}`)),
    ...(guide?.where && mark?.n === 1 ? [`The line leaves out ${rowSaid(t, mark)}, which is shown.`] : []),
  ];
  const minis = (o.also ?? []).slice(0, PLOT_LIMITS.also).map((f) => ({ fact: f.id, form: miniForm(t, f), title: miniTitle(t, f, names) }));
  const window = v.form === "time" && rows.length >= 400 && x ? windowOf(rows, x, mark, t) : undefined;
  const recipe: Recipe = {
    v: 1,
    form: v.form,
    table: v.table,
    ...(v.x ? { x: x!.name } : {}),
    y: ys.map((c) => c.name),
    ...(by ? { by: by.name } : {}),
    names,
    title,
    ...(note ? { note } : {}),
    ...(o.words?.tested ? { tested: o.words.tested } : {}),
    ...(mark ? { mark: mark.id } : o.statedMark ? { mark: o.ids(o.statedMark) } : {}),
    ...(steps ? { steps } : {}),
    ...(centre ? { centre } : {}),
    ...(notes.length ? { notes: [...new Set(notes)].slice(0, 6) } : {}),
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
/** The before-and-after column that stands for this across column: the one the finding is about, or the first. */
export const stageOf = (t: Table, x: Col, vis: F[], mark?: F) =>
  t.cols.find(
    (c) =>
      c.spans?.on === x.name && vis.some((f) => f.conds.some((q) => q.col === c.name) && (mark?.conds.some((q) => q.col === c.name) || mark?.over === c.name)),
  ) ?? t.cols.find((c) => c.spans?.on === x.name);
export const statedOf = (id: string, s: Said) => ({
  id,
  text: s.text,
  value: s.value,
  ...(s.unit ? { unit: s.unit } : {}),
  ...(s.pm !== undefined ? { pm: s.pm } : {}),
  ...(s.of !== undefined ? { of: s.of } : {}),
  ...(s.name ? { name: s.name } : {}),
  quote: s.quote,
});
export const strength = (s: Said) =>
  (s.where.some((q) =>
    new RegExp(`(design strength|target|limit|threshold|goal|pass mark|standard)[^.]{0,60}\\b${s.text.replace(/[^\d.]/g, "").replace(".", "\\.")}`, "i").test(
      q.text,
    ),
  )
    ? 10
    : 0) + s.weight;
const saysMean = (vis: F[], mark?: F) =>
  mark && (ofKind(mark, "median") || ofKind(mark, "p95")) ? false : (mark && ofKind(mark, "mean")) || vis.some((f) => f.kind === "mean" && f.meets.length);
export const inReach = (rows: number[], c: Col, v: number) => {
  let lo = Infinity,
    hi = -Infinity;
  for (const i of rows) {
    lo = Math.min(lo, c.num![i]!);
    hi = Math.max(hi, c.num![i]!);
  }
  return v >= lo - (hi - lo) * 0.6 && v <= hi + (hi - lo) * 0.6;
};
const repeats = (t: Table, c: Col) => {
  const d = distinctOf(c, t);
  return d <= 24 && t.n >= d * 2.5;
};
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
function windowOf(rows: number[], x: Col, mark: F | undefined, t: Table): [number, number] {
  const v = rows.map((i) => x.num![i]!).sort((a, b) => a - b),
    lo = v[0]!,
    hi = v[v.length - 1]!,
    w = (hi - lo) * 0.18,
    hot = mark?.conds.length ? rows.filter((i) => mark.conds.every((c) => holds(colOf(t, c.col)!, i, c))).map((i) => x.num![i]!) : [];
  const mid = hot.length && hot.length < rows.length / 2 ? hot.reduce((a, b) => a + b, 0) / hot.length : hi - w / 2,
    a = Math.max(lo, Math.min(hi - w, mid - w / 2));
  return [Number(a.toFixed(4)), Number((a + w).toFixed(4))];
}
function plot(rows: number[], cols: Col[], v: View): PlotData {
  return {
    rows: rows.length,
    cols: cols.map((c) => {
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
      };
    }),
  };
}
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
