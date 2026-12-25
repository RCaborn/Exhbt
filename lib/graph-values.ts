import { Graph } from "@/components/graphs/draw/scene";
import { partName } from "@/components/graphs/called";
import { formOf } from "./graphs/forms";
import { isForm, type PlotData, type Recipe } from "./graphs/recipe";

/**
 * Which values a row of a graph can't hold, form by form, each in one sentence for the person typing it. A form is a
 * module of its own (lib/graphs/forms) that draws whatever numbers it is given, so an estimate outside its own range, a
 * finish before its start or a compass bearing of 900 would be drawn, or would drop the row from the picture with no
 * word. The editor refuses a change that brings one in (components/exhbt-editor/figures/graph/edit.ts) and says which
 * rows the picture leaves out. A graph read from somebody's own file is never refused for one: theirs may hold a slip,
 * and what the rows grid says beside it is how they find it.
 *
 * Pure, and it names columns by the parts a form gives them (the `parts` of an Offer in lib/graphs/forms/types.ts).
 */
type Row = (part: string) => number | null;
type Rule = (v: Row, r: Recipe, name: (part: string) => string) => string | false | null | undefined;

const lower = (t: string) => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
const both = (a: number | null, b: number | null): a is number => a !== null && b !== null;
/** Low and high ends round a best estimate. */
const ends: Rule = (v, r) => {
  const lo = v("low"), hi = v("high"), at = v("est");
  if (both(lo, hi) && lo > hi!) return "The low end is above the high end.";
  if (both(lo, at) && at! < lo) return "The best estimate is below its own low end.";
  if (both(hi, at) && at! > hi) return "The best estimate is above its own high end.";
  return r.set?.ratio === true && [lo, hi, at].some((q) => q !== null && q <= 0) && "A ratio is always above 0, and 1 means no difference.";
};
const under0 = (parts: readonly string[]): Rule => (v, _r, name) => {
  const p = parts.find((q) => (v(q) ?? 0) < 0);
  return p && `${name(p)} can't be below 0.`;
};
const whole = (parts: readonly string[]): Rule => (v, _r, name) => {
  const p = parts.find((q) => { const n = v(q); return n !== null && n % 1 !== 0; });
  return p && `${name(p)} is a count, so it has to be a whole number.`;
};
const today = () => Date.now() / 864e5;
const TURN: Record<string, [number, string]> = { compass: [360, "A direction runs from 0 to 360 degrees."], hour: [24, "A time of day runs from 0 to 24 hours."] };

const RULES: Record<string, readonly Rule[]> = {
  ranges: [ends],
  path: [ends],
  spans: [
    (v, _r, name) => (both(v("a0"), v("a1")) && v("a1")! < v("a0")! ? `${name("a1")} is before ${lower(name("a0"))}.` : null),
    (v, _r, name) => (both(v("b0"), v("b1")) && v("b1")! < v("b0")! ? `${name("b1")} is before ${lower(name("b0"))}.` : null),
    // Something that has happened can't have ended later than today. A plan can.
    (v, r) => r.set?.kind === "date" && r.set?.plan === true && (v("b0") ?? 0) > today() && "That start is still to come, and this column is for what has happened.",
    (v, r) => r.set?.kind === "date" && r.set?.plan === true && (v("b1") ?? 0) > today() && "That finish is still to come, and this column is for what has happened.",
  ],
  events: [(v) => { const t = v("t"); return t !== null && t > 3000 ? null : t !== null && t > new Date().getFullYear() + 1 && "That year is still to come, and this graph is of things that have happened."; }],
  stay: [under0(["time"])],
  thirds: [
    under0(["a", "b", "c"]),
    (v, _r, name) => { const p = ["a", "b", "c"].find((q) => (v(q) ?? 0) > 100); return p && `${name(p)} is a share, so it can't be over 100%.`; },
  ],
  clock: [(v, r) => { const turn = TURN[String(r.set?.kind)], at = v("at"); return turn && at !== null && (at < 0 || at > turn[0]) && turn[1]; }],
  grid: [(v, r, name) => r.set?.kind === "count" && (under0(["n"])(v, r, name) || whole(["n"])(v, r, name)), (v, r) => r.set?.kind === "link" && Math.abs(v("n") ?? 0) > 1 && "A correlation runs from -1 to 1."],
  scale: [(v, r, name) => under0(["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9"])(v, r, name)],
  sift: [under0(["n"]), whole(["n"])],
  places: [under0(["n", "people"])],
  net: [(v) => { const n = v("n"); return n !== null && n <= 0 && "A link needs a number above 0. To take the link away, remove its row."; }],
  tree: [under0(["h"])],
};
const cellOf = (rows: PlotData, i: number): Row => (part) => {
  const c = rows.cols.find((q) => q.name === part), n = c?.levels ? null : c?.v?.[i];
  return n === null || n === undefined ? null : n / (c!.type === "date" ? 1 : 10 ** (c!.dp ?? 0));
};
const nameIn = (r: Recipe) => (part: string) => {
  const t = partName(r, part) ?? "This column";
  return t.charAt(0).toUpperCase() + t.slice(1);
};
/** What is wrong with row `i`, or "". */
export function rowFault(r: Recipe, rows: PlotData, i: number): string {
  const v = cellOf(rows, i), name = nameIn(r);
  for (const rule of RULES[r.form] ?? []) { const said = rule(v, r, name); if (said) return said; }
  for (const c of rows.cols) {
    const n = v(c.name);
    // A column of noughts and ones says whether something happened, so a 3 in it is a slip.
    if (n !== null && n !== 0 && n !== 1 && !c.levels && rows.rows > 5 && c.v!.every((q, k) => k === i || q === null || q === 0 || q === 10 ** (c.dp ?? 0)) && new Set(c.v!.filter((q, k) => k !== i && q !== null)).size === 2) return `${name(c.name)} is 0 or 1 in every other row, so it can't be ${n} here.`;
    if (n !== null && /^(?:\u00b0|deg(?:rees?)?)$/i.test(c.unit ?? "") && Math.abs(n) > 360) return `${name(c.name)} is an angle, so it can't be past 360 degrees.`;
  }
  const p = rows.cols.find((c) => c.name === "p"), said = p?.levels && p.v?.[i] !== null && p.v?.[i] !== undefined ? p.levels[p.v[i]!]! : null, n = said === null ? v("p") : Number(/\d*\.?\d+/.exec(said)?.[0]);
  return n !== null && Number.isFinite(n) && (n > 1 || /^\s*[-\u2212]/.test(said ?? "") || n < 0) ? "A p-value runs from 0 to 1." : "";
}

const sumOf = (rows: PlotData, i: number, parts: readonly string[]) => Number(parts.reduce((n, p) => n + (cellOf(rows, i)(p) ?? 0), 0).toFixed(6));
/** What a person has to know about row `i` as it stands, or "": the graph leaves it out, or it doesn't add up yet. Nothing here stops a change, because three shares are typed one at a time. */
export function rowNote(r: Recipe, rows: PlotData, i: number): string {
  if (isForm(r.form)) return "";
  if (rows.cols.every((c) => (c.v ? c.v[i] === null : !c.text?.[i]?.trim()))) return "This row is empty, so it isn't on the graph yet.";
  const v = cellOf(rows, i), name = nameIn(r);
  if (r.form === "thirds") {
    const all = sumOf(rows, i, ["a", "b", "c"]);
    if (["a", "b", "c"].some((p) => v(p) === null)) return "This row needs all three shares before it goes on the graph.";
    if (Math.abs(all - 100) > 2) return `${name("a")}, ${lower(name("b"))} and ${lower(name("c"))} come to ${all}% here. The row stays off the graph until they come to 100%.`;
  }
  if (r.form === "scale") {
    const parts = rows.cols.flatMap((c) => (/^s\d$/.test(c.name) ? [c.name] : [])), sums = Array.from({ length: rows.rows }, (_, k) => sumOf(rows, k, parts)), others = new Set(sums.filter((_, k) => k !== i));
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
