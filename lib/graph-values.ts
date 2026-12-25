import { Graph } from "@/components/graphs/draw/scene";
import { columnName } from "./graphs/forms/names";
import { cant, newly, type Cant } from "./graphs/cant";
import { rowsFileOf } from "./graph-recipe";
import { formOf } from "./graphs/forms";
import { isForm, type PlotData, type Recipe } from "./graphs/recipe";

/**
 * Which values a row of a graph can't hold. A form is a module of its own (lib/graphs/forms) that draws whatever numbers it
 * is given, so an estimate outside its own range, a finish before its start or a compass bearing of 900 would be drawn, or
 * would drop the row from the picture with no word. What each form can't hold is the engine's to say (lib/graphs/cant.ts),
 * and this is what the site does about it:
 *
 *  - a change that brings one in is refused, with the reason beside the cell (`refusal`);
 *  - one that came with the person's own file is said beside its row (`rowsSaid` in the editor's edit.ts);
 *  - a graph that holds one can't be said to be right, in the editor or by a request sent to the server (`impossible`).
 *
 * Three rules are the site's own, because they hold for a column of any form and the engine has none for them (`rowFault`):
 * a column of noughts and ones, an angle past the circle, and a p-value.
 */
/** Whether the cell a reason is about holds nothing. An empty cell is on its way to another number, so it is never refused. */
const empty = (rows: PlotData, c: Cant): boolean => { const q = rows.cols.find((x) => x.name === c.part); return !q || (q.v ? q.v[c.row] === null : !q.text?.[c.row]); };
/**
 * Everything these rows hold that this graph can't, row by row. None for the older forms, and none where the form itself can't read them. What is only odd (a price
 * below nought, a target dated ahead) can be right in somebody's own file, so nothing is said of it here. Typed in, it is still refused (`refusal`).
 */
export function cantIn(r: Recipe, rows: PlotData): Cant[] {
  if (isForm(r.form)) return [];
  try {
    return cant(new Graph(r, rows)).filter((c) => !c.odd);
  } catch {
    return [];
  }
}
/** Why a change can't be kept, or "": the first value it brings in that this graph can't hold. The parts of a whole are typed one at a time, so their sum refuses nothing. */
export function refusal(r: Recipe, was: PlotData, next: Recipe, now: PlotData): string {
  if (isForm(next.form)) return "";
  try {
    const why = newly(new Graph(r, was), new Graph(next, now)).find((c) => c.sum === undefined && !empty(now, c))?.why ?? "";
    // The change is refused, so the row is drawn as it was.
    return why.replace(/, so (?:this row|it) isn't drawn\.$/, ".");
  } catch {
    return "";
  }
}
/**
 * What stands in the picture and can't be so, "Final year: The low end is above the high end.", or "". Nobody can say a graph like that is
 * right, whoever sends it. A row the picture leaves out does no harm there, and shares that come to less than the whole can have an answer nobody listed.
 */
export function impossible(r: Recipe, rows: PlotData): string {
  const c = cantIn(r, rows).find((q) => !q.gone && !(q.sum !== undefined && q.sum < 100));
  if (c) return `${c.name || `Row ${c.row + 1}`}: ${c.why}`;
  const p = isForm(r.form) ? -1 : Array.from({ length: rows.rows }, (_, i) => i).findIndex((i) => overP(rows, i));
  return p < 0 ? "" : `Row ${p + 1}: ${P_RUNS}`;
}
/** What stops anybody saying this graph is right, or "". The editor and the server ask the same question, so the button never says yes to what a save then takes back. */
export const heldBack = (r: Recipe, rows: PlotData): string => impossible(r, rows) || (rowsFileOf(r) ? "" : unsettled(r, rows));

const P_RUNS = "A p-value runs from 0 to 1.";
/** Whether the p-value in row `i` is one no test gives. In a form it is a number or the text of one: "under 0.001", and "1.2e-5" or "3 \u00d7 10\u207b\u2074", which are small. */
function overP(rows: PlotData, i: number): boolean {
  const c = rows.cols.find((q) => q.name === "p"), said = c?.levels && c.v?.[i] !== null && c.v?.[i] !== undefined ? c.levels[c.v[i]!]! : null;
  if (said !== null && /\d\s*(?:e\s*[-\u2212]|[x\u00d7*]\s*10\s*(?:\^|[-\u2212\u207b]))/i.test(said)) return false;
  const n = said === null ? cellOf(rows, i)("p") : Number(/\d*\.?\d+/.exec(said)?.[0]);
  return n !== null && Number.isFinite(n) && (n > 1 || n < 0 || /^\s*[-\u2212]/.test(said ?? ""));
}

type Row = (part: string) => number | null;
const cellOf = (rows: PlotData, i: number): Row => (part) => {
  const c = rows.cols.find((q) => q.name === part), n = c?.levels ? null : c?.v?.[i];
  return n === null || n === undefined ? null : n / (c!.type === "date" ? 1 : 10 ** (c!.dp ?? 0));
};
const nameIn = (r: Recipe, rows: PlotData) => (part: string) => {
  const t = columnName(new Graph(r, rows), part) || "This column";
  return t.charAt(0).toUpperCase() + t.slice(1);
};
/** What is wrong with row `i` in any form, or "". */
export function rowFault(r: Recipe, rows: PlotData, i: number): string {
  const v = cellOf(rows, i), name = nameIn(r, rows);
  for (const c of rows.cols) {
    const n = v(c.name);
    // A column of noughts and ones says whether something happened, so a 3 in it is a slip.
    if (n !== null && n !== 0 && n !== 1 && !c.levels && rows.rows > 5 && c.v!.every((q, k) => k === i || q === null || q === 0 || q === 10 ** (c.dp ?? 0)) && new Set(c.v!.filter((q, k) => k !== i && q !== null)).size === 2) return `${name(c.name)} is 0 or 1 in every other row, so it can't be ${n} here.`;
    if (n !== null && /^(?:\u00b0|deg(?:rees?)?)$/i.test(c.unit ?? "") && Math.abs(n) > 360) return `${name(c.name)} is an angle, so it can't be past 360 degrees.`;
  }
  return overP(rows, i) ? P_RUNS : "";
}

const sumOf = (rows: PlotData, i: number, parts: readonly string[]) => Number(parts.reduce((n, p) => n + (cellOf(rows, i)(p) ?? 0), 0).toFixed(6));
/** What a person has to know about row `i` as it stands, or "": it is empty, or it doesn't add up as the others do. Nothing here stops a change. */
export function rowNote(r: Recipe, rows: PlotData, i: number): string {
  if (isForm(r.form)) return "";
  if (rows.cols.every((c) => (c.v ? c.v[i] === null : !c.text?.[i]?.trim()))) return "This row is empty, so it isn't on the graph yet.";
  if (r.form === "scale") {
    const parts = rows.cols.flatMap((c) => (/^s\d$/.test(c.name) ? [c.name] : [])), sums = Array.from({ length: rows.rows }, (_, k) => sumOf(rows, k, parts)), others = new Set(sums.filter((_, k) => k !== i));
    const asked = Number(r.set?.people ?? 0);
    if (asked && r.set?.share !== true && sums[i]! > asked && [...others].every((n) => n <= asked)) return `This row adds up to ${sums[i]} answers, and only ${asked} people were asked.`;
    if (others.size === 1 && !others.has(sums[i]!)) return `This row adds up to ${sums[i]} and every other row to ${[...others][0]}.`;
  }
  if (r.form === "net") {
    const link = ["from", "to", "n"].map((p) => rows.cols.find((c) => c.name === p)?.v?.[i] ?? null), who = rows.cols.find((c) => c.name === "name")?.v?.[i] ?? null;
    if (who === null && link.some((q) => q === null)) return "This link needs both ends and a number before it goes on the graph.";
  }
  return "";
}

/** Whether row `i` is part of what the graph says: its numbers or its table are different without it. Always so in the older forms. */
export function counts(r: Recipe, rows: PlotData, i: number): boolean {
  const f = isForm(r.form) ? undefined : formOf(r.form);
  if (!f) return true;
  const cut = <T,>(a?: T[]) => a?.filter((_, k) => k !== i);
  const less: PlotData = { rows: rows.rows - 1, cols: rows.cols.map((c) => ({ ...c, ...(c.v ? { v: cut(c.v) } : {}), ...(c.text ? { text: cut(c.text) } : {}), ...(c.say ? { say: cut(c.say) } : {}) })) };
  const all = (d: PlotData) => { const g = new Graph(r, d); return JSON.stringify([f.table(g), f.facts(g)]); };
  try {
    return !less.rows || all(rows) !== all(less);
  } catch {
    return true;
  }
}

/**
 * Where the rows contradict each other, the form's own question about it ("The steps from £8,000 come to £6,300, but the last total is £4,300.
 * Which line needs putting right?"), or "". A graph like that shows a sum that isn't so, so nobody can say it is right until it is answered.
 */
export function unsettled(r: Recipe, rows: PlotData): string {
  const f = isForm(r.form) ? undefined : formOf(r.form);
  if (!f) return "";
  try {
    return f.means(new Graph(r, rows), {}).find((q) => q.rule === "M2")?.ask ?? "";
  } catch {
    return "";
  }
}
