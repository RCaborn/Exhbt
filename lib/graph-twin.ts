import { Graph } from "@/components/graphs/draw/scene";
import { plural } from "@/components/graphs/draw";
import { conditions, dayOf, match, type Condition } from "@/components/graphs/draw/slice";
import { cell, date, dateShow, number, unit } from "@/components/graphs/draw/text";
import { CHART_LIMITS, type Chart } from "./exhbt/charts";
import type { Fact, PlotData, Recipe, Stated } from "./graphs/recipe";
import { stableJson } from "./json";

/**
 * The plain twin of a graph drawn from rows (decision 0046): one of the app's own kinds of graph, built by code
 * from the numbers the recipe already holds, so that everything which reads `chart` goes on reading. The word
 * count, the number check, the classic editor, search and link pictures all use it, and it is what a page draws
 * when the recipe can't be. It never works out a number of its own: each value is one of the recipe's, as printed,
 * or, for a table of a few rows, a number as it stands in a row.
 *
 *   a table of a few rows     ->  its rows, as bars or a line (rowsAsTheyAre)
 *   from A to B in the title  ->  a before and after
 *   two or more groups        ->  bars
 *   anything else             ->  two to four big numbers
 *
 * Pure, and it always passes chartIssues. The server builds it when a project is saved (lib/graph-check.ts).
 */
export function twinOf(recipe: Recipe, rows?: PlotData): Chart {
  const data = rows ?? (recipe.data && "in" in recipe.data ? recipe.data.in : { rows: 0, cols: [] });
  const g = new Graph(recipe, data);
  const title = titleOf(g);
  const few = rowsAsTheyAre(g, title);
  if (few) return few;
  const all = numbersOf(g);
  const groups = groupsOf(g, all);
  const [a, b] = fromTo(recipe, groups);
  if (a && b)
    return {
      kind: "beforeAfter",
      title,
      beforeLabel: a.where,
      afterLabel: b.where,
      lowerIsBetter: false,
      ...(a.unit ? { unit: a.unit } : {}),
      rows: [{ label: fits([a.what, a.plain]) ?? "", before: a.value, after: b.value }],
    };
  if (groups.length > 1) {
    const at = groups.findIndex((q) => q.ids.includes(recipe.mark ?? ""));
    const what = fits([groups[0]!.what, groups[0]!.plain]);
    return {
      kind: "bar",
      title,
      ...(what ? { yTitle: what } : {}),
      ...(groups[0]!.unit ? { unit: groups[0]!.unit } : {}),
      ...(at >= 0 ? { highlight: at } : {}),
      rows: groups.map((q) => ({ label: q.where, value: q.value })),
    };
  }
  return { kind: "numbers", title, tiles: tilesOf(g, all) };
}

/**
 * A table of a few rows, or a wide one turned round (Recipe.small): its rows are its numbers, so the plain chart shows them.
 *
 *   names    ->  a bar for each name
 *   pair     ->  two bars for each name
 *   run      ->  the points in order, as a line, or as one for each of up to four things. More things than that are
 *                shown where they started and where they ended
 *   points   ->  a bar for each name in the order of what runs across, or a line where the points have no names
 *
 * Every one of these can have its numbers protected. Null when the rows don't fit a plain chart, or one has no name or value.
 */
function rowsAsTheyAre(g: Graph, title: string): Chart | null {
  const r = g.r, by = g.col(r.by), x = g.col(r.x), y = g.col(r.y[0]);
  if (!r.small || !y || !isMeasure(y)) return null;
  const V = g.val(y.name), rows = V.flatMap((v, i) => (v === null ? [] : [i])), marked = rowsMarked(g);
  const name = (i: number) => (by?.levels ? g.called(by.levels[by.v![i]!] ?? "", by.name) : g.label(i));
  const axis = (key: "xTitle" | "yTitle", tries: string[]) => { const t = fits(tries); return t && !/^value$/i.test(t) ? { [key]: t } : {}; };
  // "£578m" isn't a unit a plain chart can print, so a scale in millions says so in its name.
  const large = LARGE.test(y.unit ?? ""), scale = { ...axis("yTitle", large ? [`${short(g, y.name)}, ${y.unit}`, y.unit!] : [short(g, y.name)]), ...(y.unit && !large ? { unit: y.unit } : {}) };
  const named = (labels: string[]) => labels.every((t) => t.trim() && t.length <= L.labelChars) && new Set(labels).size === labels.length;
  const bars = (at: number[], label: (i: number) => string, over: string[]): Chart | null => {
    const hit = at.findIndex((i) => marked.length === 1 && marked[0] === i), lim = L.bar.rows;
    if (at.length < lim.min || at.length > lim.max || !named(at.map(label))) return null;
    return { kind: "bar", title, ...axis("xTitle", over), ...scale, ...(hit >= 0 ? { highlight: hit } : {}), rows: at.map((i) => ({ label: label(i), value: V[i]! })) };
  };
  const line = (at: number[]): Chart | null => {
    if (!x) return null;
    const ys = r.y.slice(0, 2).map((n) => g.col(n)!).filter((c, k) => !k || (isMeasure(c) && c.unit === y.unit)), vs = ys.map((c) => g.val(c.name)), all = at.filter((i) => vs.every((v) => v[i] !== null));
    const series = ys.map((c) => cap(short(g, c.name))), labels = all.map((i) => cell(x, i)), lim = L.line.rows;
    if (all.length < lim.min || all.length > lim.max || !named(series) || !named(labels)) return null;
    return { kind: "line", title, ...axis("xTitle", [short(g, x.name)]), ...(ys.length > 1 ? { ...(scale.unit ? { unit: scale.unit } : {}) } : scale), series, rows: all.map((i, j) => ({ label: labels[j]!, values: vs.map((v) => v[i]!) })) };
  };

  if (r.small === "names") return bars(rows, name, [short(g, r.by)]);
  if (r.small === "pair") {
    const other = g.col(r.y[1]);
    if (!other || !isMeasure(other)) return null;
    const W = g.val(other.name), both = rows.filter((i) => W[i] !== null), series = [y, other].map((c) => cap(short(g, c.name))), lim = L.groupedBar.rows;
    if (both.length < lim.min || both.length > lim.max || !named(series) || !named(both.map(name))) return null;
    return { kind: "groupedBar", title, ...axis("xTitle", [short(g, r.by)]), ...(scale.unit ? { unit: scale.unit } : {}), ...(large ? { yTitle: y.unit! } : {}), highlight: 1, series, rows: both.map((i) => ({ label: name(i), values: [V[i]!, W[i]!] })) };
  }
  if (!x) return null;
  const X = g.val(x.name), along = rows.filter((i) => X[i] !== null).sort((a, b) => X[a]! - X[b]!);
  if (r.small === "points") return (by && bars(along, (i) => `${name(i)}, ${cell(x, i)}`, [`${short(g, r.by)}, ${low(short(g, x.name))}`, short(g, r.by)])) || line(along);
  if (!by?.levels) return line(along);

  // One line for each thing, where every one of them has every step.
  const steps = along.filter((i, j) => !j || X[i] !== X[along[j - 1]!]), of = (k: number, i: number) => V[along.find((q) => by.v![q] === k && X[q] === X[i]) ?? -1];
  const things = by.levels.map((l, k) => ({ k, name: g.called(l, by.name) })).filter(({ k }) => along.some((i) => by.v![i] === k)), on = things.findIndex(({ k }) => marked.length && marked.every((i) => by.v![i] === k));
  const whole = (at: number[]) => things.every(({ k }) => at.every((i) => of(k, i) !== undefined));
  if (!named(things.map((t) => t.name)) || !named(steps.map((i) => cell(x, i)))) return null;
  if (things.length <= L.line.series.max && steps.length >= L.line.rows.min && steps.length <= L.line.rows.max && whole(steps))
    return { kind: "line", title, ...axis("xTitle", [short(g, x.name)]), ...scale, ...(on >= 0 ? { highlight: on } : {}), series: things.map((t) => t.name), rows: steps.map((i) => ({ label: cell(x, i), values: things.map(({ k }) => of(k, i)!) })) };
  const ends = [steps[0]!, steps[steps.length - 1]!];
  if (steps.length > 1 && things.length <= L.groupedBar.rows.max && whole(ends))
    return { kind: "groupedBar", title, ...axis("xTitle", [short(g, by.name)]), ...scale, highlight: 1, series: ends.map((i) => cell(x, i)), rows: things.map((t) => ({ label: t.name, values: ends.map((i) => of(t.k, i)!) })) };
  return null;
}
const LARGE = /^£(?:m|k|bn)$/;
const isMeasure = (c: PlotData["cols"][number]) => !!c.v && !c.levels && c.type !== "date";
/** The rows the picked-out number is read from: for a change, where it ends. */
function rowsMarked(g: Graph): number[] {
  const r = g.r, f = g.fact(r.mark) ?? r.facts.find((q) => r.mark !== undefined && q.agrees === r.mark), at = f && (g.fact(f.parts?.[f.parts.length - 1]) ?? f);
  if (!at) return [];
  const on = match(g.data, at.where), v = g.val(at.cols[0] ?? ""), all = (on ?? []).flatMap((q, i) => (q ? [i] : []));
  return at.kind === "min" || at.kind === "max" ? all.filter((i) => v[i] === at.value) : at.where ? all : [];
}

/** A chart's mark: the same for the same chart, whatever order its keys come back in. Kept beside the recipe as `twin`. */
export function markOf(chart: Chart): string {
  const s = stableJson(chart);
  let a = 5381, b = 52711;
  for (let i = 0; i < s.length; i++) {
    a = (a * 33) ^ s.charCodeAt(i);
    b = (b * 31) ^ s.charCodeAt(i);
  }
  return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

/**
 * The twin once its numbers are protected. A title that code or the model wrote with a figure or a row's name in it
 * gives way to what was measured, and in a small table so do the names of the rows ("Town 1") and what was measured
 * across ("1", in the same order). A title or a label the person has typed themselves is left as it is, as on any
 * protected graph, so they can put a name back.
 */
export function protectedTwin(chart: Chart, recipe: Recipe): Chart {
  const g = new Graph(recipe, recipe.data && "in" in recipe.data ? recipe.data.in : { rows: 0, cols: [] }), kept = withoutNames(chart, g);
  return chart.title === titleOf(g) && tells(g) ? { ...kept, title: measured(g) } : kept;
}

/** Whether the recipe's title gives away a figure, or the name of a row. */
function tells(g: Graph): boolean {
  const t = g.r.title.toLowerCase(), by = g.col(g.r.by);
  // "Four of six taps were over the limit" is a figure too.
  if (/\d/.test(t) || /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|half|twice|double[ds]?|hundred|thousand|million)\b/.test(t)) return true;
  if (!g.r.small) return false;
  const names = [...(by?.levels ?? []).flatMap((l) => [l, g.called(l, by!.name)]), ...Array.from({ length: g.n }, (_, i) => g.label(i))];
  return names.some((n) => n.trim().length > 1 && t.includes(n.trim().toLowerCase()));
}

/** A small table's plain chart is its rows, so each one's name and its place across are on it. */
function withoutNames(chart: Chart, g: Graph): Chart {
  const r = g.r, x = g.col(r.x);
  if (!r.small || !("rows" in chart) || chart.kind === "table") return chart;
  const own = twinOf(r, g.data);
  if (own.kind !== chart.kind || !("rows" in own)) return chart;
  const noun = r.names.row && !/^(?:row|name)$/i.test(r.names.row) ? cap(r.names.row) : "No.", things = !!g.col(r.by) || r.small === "names" || r.small === "pair";
  const call = (labels: string[], to: (i: number) => string) => new Map(labels.map((t, i) => [t, to(i)])), thing = (i: number) => `${noun} ${i + 1}`;
  // A date, a week or a year says where a point stands in time. A load or a temperature is a measurement.
  const hidden = r.small !== "names" && r.small !== "pair" && x?.type === "number" && !x.levels, place = (i: number) => String(i + 1);
  const bars = own.kind !== "line", labels = own.rows.map((q) => q.label);
  const rows = bars ? (things ? call(labels, thing) : new Map<string, string>()) : hidden ? call(labels, place) : new Map<string, string>();
  const series = !("series" in own) || r.small === "pair" || r.small === "points" || !things ? new Map<string, string>() : bars ? (hidden ? call(own.series, (i) => ["First", "Last"][i] ?? place(i)) : new Map<string, string>()) : call(own.series, thing);
  // One at a time, so a label someone typed is theirs and the rest still go.
  const next = { ...chart, rows: chart.rows.map((q) => ({ ...q, label: rows.get(q.label) ?? q.label })), ...("series" in chart ? { series: chart.series.map((t) => series.get(t) ?? t) } : {}) } as typeof chart;
  if (x && "xTitle" in next && "xTitle" in own && next.xTitle === own.xTitle) {
    const across = r.small === "points" && bars ? fits([short(g, r.by)]) : hidden && !bars ? fits([`In order of ${low(short(g, x.name))}`, "In order"]) : next.xTitle;
    return { ...next, xTitle: across } as Chart;
  }
  return next;
}

/* ---------------- Words ---------------- */

const L = CHART_LIMITS;
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);
/** "after Saltmere" starts a label with a capital; "pH" is left alone. */
const cap = (s: string) => (/^[a-z]([a-z]| |$)/.test(s) ? s[0]!.toUpperCase() + s.slice(1) : s);
/** The first of these that fits on a label. A label is never cut short, which could change what it says. */
const fits = (tries: string[], most: number = L.labelChars): string | undefined => tries.map((t) => cap(t.replace(/\s+/g, " ").trim())).find((t) => t && t.length <= most);
/** A column's display name with no unit after a comma, since the unit is printed with the value. */
const short = (g: Graph, col: string | undefined) => g.name(col).replace(/,(?!\d)[^,]*$/, "").trim();

function titleOf(g: Graph): string {
  const r = g.r, own = g.words(r.title).trim();
  return own && own.length <= L.titleChars ? own : measured(g);
}
function measured(g: Graph): string {
  const r = g.r, bare = g.col(r.y[0])?.name === "Value" && /^value$/i.test(short(g, r.y[0]));
  // A wide table's own column has no name but "Value".
  return fits([...(bare && r.names.row ? [`Each ${r.names.row}`] : []), r.y.map((c) => short(g, c)).join(" and "), short(g, r.y[0]), "The main result"], L.titleChars)!;
}

const KIND: Partial<Record<Fact["kind"], string>> = {
  share: "Share",
  median: "Median",
  mean: "Average",
  min: "Smallest",
  max: "Largest",
  diff: "Difference in",
  ratio: "Ratio of",
  percent: "Change in",
  change: "Step in",
  p95: "One in twenty over,",
  tail: "Past the line,",
  top: "Among the largest,",
  past: "Distance from the line,",
};

/** A day in a slice, as finely as its column is kept. A log by the minute is still cut at a day. */
const dayAt = (v: string, on: (number | null)[]) => { const d = dayOf(v), show = dateShow(on); return date(d, show === "time" && d % 1 === 0 ? "day" : show); };

/** A slice in words: "40% glass" stays "Glass 40%", "Week no. 11 to 18", "Before 3 Jul". Empty for every row. */
function sliceOf(g: Graph, cs: Condition[]): string {
  const x = g.r.x;
  return [...new Set(cs.map((c) => c.col || x!))]
    .map((name) => {
      const c = g.col(name), dates = c?.type === "date", bare = dates || !!c?.levels;
      const mine = cs.filter((q) => (q.col || x) === name), of = (op: string) => mine.find((q) => q.op === op)?.value;
      const say = (v: string) => (dates ? dayAt(v, c!.v!) : c?.levels ? g.called(v, name) : v), end = (v: string) => (bare ? say(v) : unit(v, c?.unit));
      const lead = bare ? "" : `${short(g, name)} `, from = of(">=") ?? of(">"), to = of("<=") ?? of("<");
      if (of("=") !== undefined) return `${lead}${end(of("=")!)}`;
      if (of("!=") !== undefined) return `without ${low(lead)}${end(of("!=")!)}`;
      if (from !== undefined && to !== undefined) return `${lead}${say(from)} to ${end(to)}`;
      if (from !== undefined) return `${lead}${of(">=") === undefined ? "over" : "from"} ${end(from)}`;
      return to === undefined ? "" : `${lead}${of("<=") === undefined ? (dates ? "before" : "under") : "up to"} ${end(to)}`;
    })
    .filter(Boolean)
    .join(", ");
}

/* ---------------- Numbers ---------------- */

type Num = {
  /** The fact, and the stated number that says the same. */
  ids: string[];
  value: number;
  unit?: string;
  of?: number;
  kind: Fact["kind"] | "stated";
  /** The column the number is of. */
  col?: string;
  /** What it measures: "Average strength". */
  what: string;
  /** The same with no kind in front: "Strength". */
  plain: string;
  /** Which rows: "Glass 40%". */
  where: string;
  conds: Condition[];
};

/** A printed number as a value and a unit: "£1,207.20", "−0.46 points", "15.7 mm". Null for a day, a name, or "5 of 6". */
function read(text: string): { value: number; unit?: string; large?: string } | null {
  const m = /^([-−]?)\s?([£$€]?)([-−]?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(.*)$/.exec(text.trim());
  if (!m || /^(?:of\b|\/|-\d|[A-Z][a-z]{2}\b)/.test(m[6]!)) return null;
  const value = Number(m[4]!.replace(/,/g, "") + (m[5] ?? "")) * (m[1] || m[3] ? -1 : 1);
  if (LARGE.test(m[2]! + m[6]!.trim())) return { value, large: m[2]! + m[6]!.trim() };
  const u = m[2] || m[6]!.trim();
  return { value, ...(u ? { unit: u } : {}) };
}

/** Every number the graph's words and marks use, the title's first, each once, leaving out where a line stands and how many rows a count is of. */
function numbersOf(g: Graph): Num[] {
  const r = g.r, order: string[] = [...[...`${r.title} ${r.note ?? ""}`.matchAll(/\{([FS]\d+)\}/g)].map((m) => m[1]!), ...(r.steps ?? []), ...(r.mark ? [r.mark] : [])];
  if (r.form === "few") order.push(...r.y);
  order.push(...r.facts.map((f) => f.id), ...r.stated.map((s) => s.id));
  const out: Num[] = [], taken = new Set<string>(), names = g.data.cols.map((c) => c.name);
  for (const id of order) {
    if (taken.has(id)) continue;
    taken.add(id);
    // The title may quote the write-up's own figure. The fact it agrees with says which rows it is about.
    const s: Stated | undefined = r.stated.find((q) => q.id === id), f: Fact | undefined = r.facts.find((q) => q.id === id) ?? (s && r.facts.find((q) => q.agrees === s.id));
    if (f && f.id !== id && taken.has(f.id)) continue;
    if (f) taken.add(f.id);
    if (f && (f.kind === "rows" || (f.id === r.guide?.at && f.kind === "min" && !f.where))) continue;
    const said = s ?? f, v = said && (read(said.text) ?? { value: said.value, unit: undefined });
    if (!v || !Number.isFinite(v.value) || (f && g.col(f.cols[0])?.type === "date" && f.kind !== "count" && f.kind !== "tail")) continue;
    const large = "large" in v ? v.large : undefined, u = large ? undefined : (v.unit ?? s?.unit ?? (f && read(f.text)?.unit)), base = { ids: [...new Set([id, ...(f ? [f.id] : [])])], value: v.value, ...(u ? { unit: u } : {}) };
    if (!f) {
      const name = `${r.names[id] ?? s!.name ?? ""}${large ? `, ${large}` : ""}`.replace(/^, /, "");
      out.push({ ...base, ...(s!.of !== undefined ? { of: s!.of } : {}), kind: "stated", what: name, plain: name, where: "", conds: [] });
      continue;
    }
    const conds = conditions(f.where, names) ?? [], plain = `${short(g, f.cols[0])}${large ? `, ${large}` : ""}`;
    out.push({
      ...base,
      ...(f.of !== undefined && f.kind !== "share" ? { of: f.of } : {}),
      kind: f.kind,
      col: f.cols[0],
      what: whatOf(g, f, plain),
      plain,
      where: sliceOf(g, conds),
      conds,
    });
  }
  return out;
}

function whatOf(g: Graph, f: Fact, plain: string): string {
  if (f.kind === "slope") {
    const across = g.col(f.cols[1])?.unit ?? low(short(g, f.cols[1]));
    return `${plain} per ${f.step && f.step !== 1 ? `${number(f.step)} ` : ""}${across}`;
  }
  if (f.kind === "count") return plain;
  if (f.kind === "link" || f.kind === "fit") return `${f.kind === "fit" ? "R²" : "r"}, ${low(plain)}`;
  return `${KIND[f.kind] ?? ""} ${low(plain)}`.trim();
}

/** Two to eight groups measured the same way, in the order the graph has them. The set the title names first wins. */
function groupsOf(g: Graph, all: Num[]): Num[] {
  const sets = new Map<string, Num[]>();
  for (const q of all) {
    if (!["mean", "median", "p95", "share", "count", "value"].includes(q.kind) || !q.conds.length) continue;
    // Counts out of different totals can't stand side by side.
    const key = [q.kind, q.col, q.unit ?? "", q.of ?? ""].join(" | ");
    (sets.get(key) ?? sets.set(key, []).get(key)!).push(q);
  }
  const same = (a: Condition, b: Condition) => a.col === b.col && a.op === b.op && a.value === b.value;
  for (const set of sets.values()) {
    if (set.length < 2) continue;
    // A condition every group shares says what is measured, not which group it is.
    const own = set.map((q) => ({ q, conds: q.conds.filter((c) => !set.every((p) => p.conds.some((o) => same(o, c)))) }));
    const groups = own.flatMap(({ q, conds }): Num[] => {
      const where = cap(sliceOf(g, conds));
      return where && where.length <= L.labelChars ? [{ ...q, where, conds }] : [];
    });
    if (groups.length < 2 || new Set(groups.map((q) => q.where)).size < groups.length) continue;
    const kept = groups.slice(0, L.bar.rows.max), on = new Set(kept.flatMap((q) => q.conds.map((c) => c.col || g.r.x))), col = on.size === 1 ? g.col([...on][0]) : undefined;
    if (!col) return kept;
    const at = ({ conds: [c] }: Num) => {
      const v = col.levels ? col.levels.findIndex((l) => l.toLowerCase() === c!.value.toLowerCase()) : col.type === "date" ? dayOf(c!.value) : Number(c!.value.replace(/[^\d.-]/g, ""));
      return Number.isFinite(v) ? v + (c!.op[0] === ">" ? 1e-6 : c!.op[0] === "<" ? -1e-6 : 0) : 0;
    };
    return kept.sort((a, b) => at(a) - at(b));
  }
  return [];
}

/** The title's own "from A to B", when both are groups on a scale where a change in per cent means something. */
function fromTo(r: Recipe, groups: Num[]): [Num, Num] | [] {
  const m = /\bfrom \{([FS]\d+)\}[^{}]*\bto \{([FS]\d+)\}/i.exec(r.title), a = groups.find((q) => m && q.ids.includes(m[1]!)), b = groups.find((q) => m && q.ids.includes(m[2]!));
  if (!a || !b || a === b || !["mean", "median", "p95", "value"].includes(a.kind) || a.value <= 0 || b.value <= 0 || /%|°|points/.test(a.unit ?? "")) return [];
  return [a, b];
}

function tilesOf(g: Graph, all: Num[]) {
  const tiles: { value: number; label: string; unit?: string }[] = [], lines = g.r.small === "run" ? g.col(g.r.by)?.levels?.length : undefined, rows = lines ?? g.r.thin?.of ?? g.n, row = plural(g.r.names.row ?? "row", rows);
  const add = (value: number, u: string | undefined, tries: string[]) => {
    const label = fits(tries.filter((t) => !tiles.some((o) => o.label === cap(t))));
    if (label && tiles.length < L.numbers.tiles.max) tiles.push({ value, label, ...(u ? { unit: u } : {}) });
  };
  for (const q of all) {
    if (q.kind === "stated") add(q.value, q.unit, [q.what, "From the write-up", "Also from the write-up"]);
    else if (q.of !== undefined) add(q.value, q.unit, [`${q.where}, out of ${number(q.of)}`, `${q.plain}, out of ${number(q.of)}`, `Out of ${number(q.of)}`]);
    else {
      // The kind may be dropped to fit only where the number is still of the thing itself: 2.8 more species for each metre isn't 2.8 species.
      const names = ["mean", "median", "value"].includes(q.kind) ? [q.what, q.plain] : [q.what];
      add(q.value, q.unit, [...(q.where ? names.map((n) => `${n}, ${g.r.small && g.col(q.conds[0]?.col)?.levels ? q.where : low(q.where)}`) : []), ...names, "The main number"]);
    }
  }
  const whole = all.find((q) => q.of !== undefined)?.of;
  if (tiles.length < L.numbers.tiles.min && whole !== undefined) add(whole, undefined, ["Counted in all"]);
  if (tiles.length < L.numbers.tiles.min && rows) add(rows, undefined, [`${row} measured`, "Rows measured"]);
  // A graph with one number and no rows never gets past the server's check. The chart still has to be a chart.
  while (tiles.length < L.numbers.tiles.min) tiles.push({ value: tiles.length, label: tiles.length ? "Numbers shown" : "Numbers found" });
  return tiles;
}
