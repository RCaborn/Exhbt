import { Graph } from "@/components/graphs/draw/scene";
import { conditions, dayOf, type Condition } from "@/components/graphs/draw/slice";
import { date, dateShow, number, unit } from "@/components/graphs/draw/text";
import { CHART_LIMITS, type Chart } from "./exhbt/charts";
import type { Fact, PlotData, Recipe, Stated } from "./graphs/recipe";
import { stableJson } from "./json";

/**
 * The plain twin of a graph drawn from rows (decision 0046): one of the app's own kinds of graph, built by code
 * from the numbers the recipe already holds, so that everything which reads `chart` goes on reading. The word
 * count, the number check, the classic editor, search and link pictures all use it, and it is what a page draws
 * when the recipe can't be. It never works out a number of its own: each value is one of the recipe's, as printed.
 *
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
 * The twin once its numbers are protected. Code wrote its title, with the real figures in it, so the title gives way
 * to what was measured. A title the person has typed themselves is left as it is, as on any protected graph.
 */
export function protectedTwin(chart: Chart, recipe: Recipe): Chart {
  if (!/\{[FS]\d+\}/.test(recipe.title)) return chart;
  const g = new Graph(recipe, recipe.data && "in" in recipe.data ? recipe.data.in : { rows: 0, cols: [] });
  return chart.title === titleOf(g) ? { ...chart, title: measured(g) } : chart;
}

/* ---------------- Words ---------------- */

const L = CHART_LIMITS;
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);
/** "after Saltmere" starts a label with a capital; "pH" is left alone. */
const cap = (s: string) => (/^[a-z]([a-z]| |$)/.test(s) ? s[0]!.toUpperCase() + s.slice(1) : s);
/** The first of these that fits on a label. A label is never cut short, which could change what it says. */
const fits = (tries: string[], most: number = L.labelChars): string | undefined => tries.map((t) => cap(t.replace(/\s+/g, " ").trim())).find((t) => t && t.length <= most);
/** A column's display name with no unit after a comma, since the unit is printed with the value. */
const short = (g: Graph, col: string | undefined) => g.name(col).replace(/,[^,]*$/, "").trim();

function titleOf(g: Graph): string {
  const r = g.r, own = g.words(r.title).trim();
  return own && own.length <= L.titleChars ? own : measured(g);
}
function measured(g: Graph): string {
  const r = g.r;
  return fits([r.y.map((c) => short(g, c)).join(" and "), short(g, r.y[0]), "The main result"], L.titleChars)!;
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
};

/** A slice in words: "40% glass" stays "Glass 40%", "Week no. 11 to 18", "Before 3 Jul". Empty for every row. */
function sliceOf(g: Graph, cs: Condition[]): string {
  const x = g.r.x;
  return [...new Set(cs.map((c) => c.col || x!))]
    .map((name) => {
      const c = g.col(name), dates = c?.type === "date", bare = dates || !!c?.levels;
      const mine = cs.filter((q) => (q.col || x) === name), of = (op: string) => mine.find((q) => q.op === op)?.value;
      const say = (v: string) => (dates ? date(dayOf(v), dateShow(c!.v!)) : c?.levels ? g.called(v, name) : v), end = (v: string) => (bare ? say(v) : unit(v, c?.unit));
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
function read(text: string): { value: number; unit?: string } | null {
  const m = /^([-−]?)\s?([£$€]?)([-−]?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(.*)$/.exec(text.trim());
  if (!m || /^(?:of\b|\/|-\d|[A-Z][a-z]{2}\b)/.test(m[6]!)) return null;
  const value = Number(m[4]!.replace(/,/g, "") + (m[5] ?? "")) * (m[1] || m[3] ? -1 : 1);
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
    const said = s ?? f, v = said && (read(said.text) ?? { value: said.value });
    if (!v || !Number.isFinite(v.value) || (f && g.col(f.cols[0])?.type === "date" && f.kind !== "count" && f.kind !== "tail")) continue;
    const u = v.unit ?? s?.unit ?? (f && read(f.text)?.unit), base = { ids: [...new Set([id, ...(f ? [f.id] : [])])], value: v.value, ...(u ? { unit: u } : {}) };
    if (!f) {
      const name = r.names[id] ?? s!.name ?? "";
      out.push({ ...base, ...(s!.of !== undefined ? { of: s!.of } : {}), kind: "stated", what: name, plain: name, where: "", conds: [] });
      continue;
    }
    const conds = conditions(f.where, names) ?? [], plain = short(g, f.cols[0]);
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
    if (!["mean", "median", "p95", "share", "count"].includes(q.kind) || !q.conds.length) continue;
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
  if (!a || !b || a === b || !["mean", "median", "p95"].includes(a.kind) || a.value <= 0 || b.value <= 0 || /%|°|points/.test(a.unit ?? "")) return [];
  return [a, b];
}

function tilesOf(g: Graph, all: Num[]) {
  const tiles: { value: number; label: string; unit?: string }[] = [], rows = g.r.thin?.of ?? g.n, row = plural(g.r.names.row ?? "row");
  const add = (value: number, u: string | undefined, tries: string[]) => {
    const label = fits(tries.filter((t) => !tiles.some((o) => o.label === cap(t))));
    if (label && tiles.length < L.numbers.tiles.max) tiles.push({ value, label, ...(u ? { unit: u } : {}) });
  };
  for (const q of all) {
    if (q.kind === "stated") add(q.value, q.unit, [q.what, "From the write-up", "Also from the write-up"]);
    else if (q.of !== undefined) add(q.value, q.unit, [`${q.where}, out of ${number(q.of)}`, `${q.plain}, out of ${number(q.of)}`, `Out of ${number(q.of)}`]);
    else {
      // The kind may be dropped to fit only where the number is still of the thing itself: 2.8 more species for each metre isn't 2.8 species.
      const names = ["mean", "median"].includes(q.kind) ? [q.what, q.plain] : [q.what];
      add(q.value, q.unit, [...(q.where ? names.map((n) => `${n}, ${low(q.where)}`) : []), ...names, "The main number"]);
    }
  }
  const whole = all.find((q) => q.of !== undefined)?.of;
  if (tiles.length < L.numbers.tiles.min && whole !== undefined) add(whole, undefined, ["Counted in all"]);
  if (tiles.length < L.numbers.tiles.min && rows) add(rows, undefined, [`${row} measured`, "Rows measured"]);
  // A graph with one number and no rows never gets past the server's check. The chart still has to be a chart.
  while (tiles.length < L.numbers.tiles.min) tiles.push({ value: tiles.length, label: tiles.length ? "Numbers shown" : "Numbers found" });
  return tiles;
}
const plural = (w: string) => (/(s|x|ch|sh)$/.test(w) ? `${w}es` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /person$/.test(w) ? w.replace(/person$/, "people") : `${w}s`);
