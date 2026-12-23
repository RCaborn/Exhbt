import { alike, speaksOf } from "./alike";
import { twoLines, UNSAID } from "./check";
import { wordCount } from "./choose";
import { denied, othersOf } from "./denies";
import type { Checked } from "./draw";
import { conditions, match } from "./draw/slice";
import { fill, number, unit as withUnit } from "./draw/text";
import { named } from "./leftout";
import { measured } from "./measure";
import { squash } from "./num";
import type { Paper } from "./paper";
import type { Cell, Copied } from "./plan";
import { isSum } from "./stands";
import { PLOT_LIMITS, type Fact, type PlotData, type Recipe, type Stated } from "./recipe";
import { dirs, fieldOf, masked, sortOf, type Masked } from "./said";
import { claimsCause, softened, uncompared, withoutNumber } from "./soft";
import { written, type Written } from "./written";

/**
 * The copied rows as a graph of today's forms, and nothing but those rows. Each number prints the way the source
 * writes it. Every number in the words is tied to the cell, the limit or the sentence it came from, so an edit to
 * the rows changes the words too. A title the rows deny is replaced by code's own, and a note that isn't true of the
 * point it stands by is left off. What was left out, and how the numbers were read, is said in `notes`.
 *
 * Without the paper, a number in the words that isn't drawn can't be looked up, and is taken as made up.
 */
export function plain(p: Copied, paper?: Paper): Checked {
  const misses: string[] = [], g = built(p), { recipe, data } = g, others = paper ? othersOf(p, paper) : [], source = paper ? material(paper) : null;
  const slots = new Slots(p, g, source), title = titled(p, slots, misses, others, paper), own = title === null, note = own ? undefined : noted(p, slots, misses, others), tested = testedLine(p, slots, misses), strong = own ? [] : strongOf(p, title!), said = [...p.leftOut, ...gaps(p), ...reading(p)];
  recipe.title = title ?? ownTitle(p); if (note) recipe.note = note; if (tested) recipe.tested = tested;
  const at = note ? spotOf(p, p.note!) : null; if (at) recipe.noteOn = g.where(at, true);
  if (strong.length > 1) recipe.strongs = strong; else if (strong.length) recipe.strong = strong[0]!; else if (p.rows.length > 1) recipe.strong = "";
  // The one row the finding is about has its number picked out; on a line, at the point the note or the title speaks of.
  const row = strong.length === 1 ? p.rows.findIndex((r) => r.name === strong[0]) : p.rows.length === 1 ? 0 : at && !strong.length ? at.i : -1, lead = row < 0 || p.kind === "shares" || p.kind === "dates" ? null : at && at.i === row ? at : slots.used.find((s) => s.i === row) ?? { i: row, j: last(p, row) };
  if (lead && p.rows[lead.i]!.cells[lead.j]) recipe.mark = slots.fact(lead);
  const line = limitLine(p, `${recipe.title} ${recipe.note ?? ""}`, slots); if (line.guide) recipe.guide = line.guide; if (line.said) said.push(line.said);
  if (said.length) recipe.notes = [...new Set(said)]; recipe.facts = slots.facts; recipe.stated = slots.stated; recipe.misses = misses; if (misses.length) recipe.origin = own ? "code" : "ai-repaired";
  return { recipe, ...(data ? { data } : {}) };
}

/* ---------------- the rows as columns ---------------- */

/** A cell of the copied rows. For shares, `j` -1 is the share itself. */
type Spot = { i: number; j: number };
type Built = { recipe: Recipe; data: PlotData; /** The slice that is one cell, in the grammar of Fact.where. `alone` picks between the two columns of a pair as well. */ where: (s: Spot, alone?: boolean) => string; /** The column a cell is in. */ col: (j: number) => string; by: string };
type Column = PlotData["cols"][number];
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), low = (t: string) => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t), list = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l[0] ?? "");
const last = (p: Copied, i: number): number => { const c = p.rows[i]!.cells; for (let j = c.length - 1; j >= 0; j--) if (c[j]) return j; return 0; };

/** Units that belong to another size of the same thing: pence beside pounds, thousands beside pounds. */
const otherSize = (c: Cell, unit?: string): boolean => !!unit && (/[A-Za-z£$€%°]/.test(bareText(c, unit)) && !/^\d+:\d\d/.test(c.text));
/** The number alone: no unit of the column's, no brackets, no sign, no bound. */
function bareText(c: Cell, unit?: string): string { let t = squash(c.text).replace(/[()\u2212+<>~\u2264\u2265]/g, "").replace(/^-/, "").trim(); if (unit) t = t.replace(unit, "").trim(); return t.replace(/^\u00b1|\s*(?:approx\.?|about|est\.?|\*+)$/i, "").trim(); }
/** How a cell prints where that isn't what its column would print: "600+", "<0.1", "7:42", "39p", "3.0" in a column of hundredths. With no `dp`, how it prints in any case. */
function sayOf(c: Cell, dp: number | null, unit?: string, whole = false): string {
  const clock = /\d+:\d\d(?::\d\d)?/.exec(c.text)?.[0], minus = c.v < 0 ? "\u2212" : "", b = c.bound ?? "";
  let t = clock ?? (otherSize(c, unit) ? bareText(c, undefined) : `${number(Math.abs(c.v), c.dp)}`); if (whole && unit && !otherSize(c, unit) && !clock) t = withUnit(t, unit);
  // A sign that stands before the number would come after the "<": "<£5".
  if (b && b !== "+" && unit && /^[£$€]/.test(unit) && !t.includes(unit)) t = withUnit(t, unit); t = b === "+" ? `${t}+` : `${minus}${b}${t}`; if (b === "+") t = minus + t;
  return dp !== null && t === number(c.v, dp) ? "" : t;
}
function column(name: string, cells: (Cell | null)[], unit?: string): Column {
  const mixed = cells.some((c) => c && otherSize(c, unit)), dp = Math.min(6, Math.max(0, ...cells.map((c) => c?.dp ?? 0))), say = cells.map((c) => (c ? sayOf(c, dp, unit, mixed) : ""));
  return { name, type: "number", dp, ...(unit && !mixed ? { unit } : {}), v: cells.map((c) => (c ? Math.round(c.v * 10 ** dp) : null)), ...(say.some(Boolean) ? { say } : {}) };
}
/** A cell in full, as a sentence prints it: "£447.83", "48.8 MPa", "600+". */
function printed(c: Cell, unit?: string): string { const t = sayOf(c, null, unit); return unit && !otherSize(c, unit) && !t.includes(unit) ? withUnit(t, unit) : t; }

/** Names a slice can be written with: all different, none a word the recipe keeps for itself, none that a value is called too, and none that a value might hold after "and". */
function callable(want: string[], values: string[]): string[] {
  const out: string[] = []; for (const w of want) { const base = squash(w).replace(/[=<>!]+/g, " ") || "Value"; let n = /^(?:row|rows|scale)$/.test(base) ? cap(base) : base; for (let k = 2; out.some((o) => o.toLowerCase() === n.toLowerCase()) || values.some((v) => v.toLowerCase() === n.toLowerCase() || v.toLowerCase().includes(` and ${n.toLowerCase()}`)); k++) n = `${base} (${k})`; out.push(n); } return out;
}

function built(p: Copied): Built {
  const names = p.rows.map((r) => r.name), across = p.across.map((a) => a.name), cells = p.rows.map((r) => r.cells), M = p.measure || "Value", axis = p.tail ? `${M}, ${p.tail}` : M, count = p.rowIs ? { row: p.rowIs, ...(p.rowsAre ? { rows: p.rowsAre } : {}) } : {}, group = (name: string, levels = names): Column => ({ name, type: "group", levels, v: levels.map((_, i) => i) });
  const base = (r: Partial<Recipe> & Pick<Recipe, "form" | "y">): Recipe => ({ v: 1, table: "T1", title: "", minis: [], facts: [], stated: [], from: p.from, origin: "ai", misses: [], ...r, names: { ...count, ...(r.names ?? {}) } }), flip = /^(?:star|place)$/.test(sortOf(p.unit ?? p.tail, M) ?? "") ? { flip: true } : {}, who = cap(p.rowIs || "Name");
  // "£/£ a day" beside "39p": the scale says the unit, and each number its own.
  const scaled = (c: Column[], name: string) => (p.unit && c.every((q) => !q.unit) && !new RegExp(`(^|[^A-Za-z])${p.unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^A-Za-z])`).test(name) ? `${name}, ${p.unit}` : name);
  if (p.kind === "dates") {
    const [by, x] = callable([who, M], [...names]) as [string, string], C: Column[] = [{ name: by, type: "label", text: names }, { name: x, type: "date", v: cells.map((c) => c[0]?.v ?? null), say: cells.map((c) => c[0]?.text ?? "") }];
    return { recipe: base({ form: "dated", x, y: [], names: { [x]: M } }), data: { rows: names.length, cols: C }, where: (s) => `${by} = ${names[s.i]}`, col: () => x, by };
  }
  if (p.kind === "shares") {
    const [by, a, b] = callable([who, across[0] ?? "Part", across[1] ?? "Whole"], [...names]) as [string, string, string];
    return { recipe: base({ form: "shares", x: by, y: [a, b], names: { [by]: who, [a]: across[0]!, [b]: across[1]! } }), data: { rows: names.length, cols: [group(by), column(a, cells.map((c) => c[0] ?? null)), column(b, cells.map((c) => c[1] ?? null))] }, where: (s) => `${by} = ${names[s.i]}`, col: (j) => (j === 1 ? b : a), by };
  }
  if (p.kind === "cloud") {
    const two = across.map((a) => measured(a)), [by, a, b] = callable([who, two[0]!.name, two[1]!.name], [...names]) as [string, string, string], ca = column(a, cells.map((c) => c[0] ?? null), two[0]!.unit), cb = column(b, cells.map((c) => c[1] ?? null), two[1]!.unit), title = (k: number) => (two[k]!.tail ? `${two[k]!.name}, ${two[k]!.tail}` : two[k]!.name);
    return { recipe: base({ form: "cloud", small: "points", x: a, y: [b], by, names: { [by]: who, [a]: title(0), [b]: title(1) } }), data: { rows: names.length, cols: [group(by), ca, cb] }, where: (s) => `${by} = ${names[s.i]}`, col: (j) => (j ? b : a), by };
  }
  const wide = across.length;
  // Two points and one thing are two numbers. Two points and several things are a pair for each.
  if (p.kind === "lines" && p.rows.length === 1 && wide === 2) {
    const [by, m] = callable([cap(p.acrossName || "When"), axis], across) as [string, string], c = column(m, cells[0]!, p.unit);
    return { recipe: base({ form: "marks", small: "names", y: [m], by, names: { [by]: cap(p.acrossName || "When"), [m]: scaled([c], axis), row: "", rows: "" }, ...flip }), data: { rows: 2, cols: [group(by, across), c] }, where: (s) => `${by} = ${across[s.j]}`, col: () => m, by };
  }
  if (p.kind === "pairs" || p.kind === "lines" && wide === 2) {
    const [by, a, b] = callable([who, across[0]!, across[1]!], names) as [string, string, string], cs = [column(a, cells.map((c) => c[0] ?? null), p.unit), column(b, cells.map((c) => c[1] ?? null), p.unit)], mixed = cs.some((c) => p.unit && !c.unit);
    // One scale, so one way of printing: where one side is in pence, both sides say their own unit.
    const both = mixed && p.unit ? cs.map((c, j) => ({ ...c, unit: undefined, say: cells.map((r) => { const x = r[j]; return x ? sayOf(x, null, p.unit, true) : ""; }) })).map(({ unit: _, ...c }) => c) : cs;
    return { recipe: base({ form: "marks", small: "pair", y: [a, b], by, names: { [by]: who, [a]: across[0]!, [b]: across[1]!, scale: scaled(both, axis) }, ...flip }), data: { rows: names.length, cols: [group(by), ...both] }, where: (s, alone) => `${by} = ${names[s.i]}${alone && cells[s.i]?.[s.j] ? ` and ${s.j ? b : a} = ${cells[s.i]![s.j]!.v}` : ""}`, col: (j) => (j ? b : a), by };
  }
  if (p.kind === "lines" && wide > 2) {
    const [by, x, m] = callable([who, p.acrossName || "When", axis], [...names, ...across]) as [string, string, string], rows = names.flatMap((_, i) => across.map((_, j) => ({ i, j }))), at = p.across.map((a) => a.at), c = column(m, rows.map((r) => cells[r.i]![r.j] ?? null), p.unit);
    const cx: Column = { name: x, type: "order", levels: across, v: rows.map((r) => r.j), ...(at.every((v) => v !== undefined) ? { at: at as number[] } : {}), ...(p.acrossUnit ? { unit: p.acrossUnit } : {}) };
    return { recipe: base({ form: "time", small: "run", x, y: [m], by, names: { [by]: who, [x]: p.acrossName || "", [m]: scaled([c], axis) }, ...flip }), data: { rows: rows.length, cols: [{ ...group(by), v: rows.map((r) => r.i) }, cx, c] }, where: (s) => `${by} = ${names[s.i]} and ${x} = ${across[s.j]}`, col: () => m, by };
  }
  const [by, m] = callable([who, axis], names) as [string, string], c = column(m, cells.map((r) => r[0] ?? null), p.unit);
  return { recipe: base({ form: "marks", small: "names", y: [m], by, names: { [by]: who, [m]: scaled([c], axis) }, ...flip }), data: { rows: names.length, cols: [group(by), c] }, where: (s) => `${by} = ${names[s.i]}`, col: () => m, by };
}

/* ---------------- the numbers in the words ---------------- */

type Told = { v: number; dp: number; quote: string; /** The word after it: "12 players" isn't said by "twelve weeks". */ next: string };
type Source = { said: Map<string, Told[]>; /** What the whole columns of the small tables add up to. */ sums: Set<number> };
const nextWord = (t: string): string => /^[\s-]*([a-z\u00b0%]+)/i.exec(t)?.[1]?.toLowerCase().replace(/s$/, "") ?? "";
const made = new WeakMap<Paper, Source>(), key = (v: number) => String(Math.round(Math.abs(v) * 1e6) / 1e6);
/** Every number the person's material gives, with the sentence or the cell it stands in. */
function material(paper: Paper): Source {
  const had = made.get(paper); if (had) return had; const said: Source["said"] = new Map(), add = (w: Pick<Written, "v" | "dp">, quote: string, next = "") => { const k = key(w.v), l = said.get(k) ?? []; if (l.length < 12) said.set(k, [...l, { v: Math.abs(w.v), dp: w.dp, quote, next }]); };
  for (const w of written(paper.text)) add(w, around(paper.text, w.at, w.end), nextWord(paper.text.slice(w.end, w.end + 30))); for (const g of [...paper.grids, ...paper.long]) for (const r of g.cells) for (const c of r) if (/\d/.test(c) && c.length < 200) for (const w of written(c, g.comma)) add(w, c); for (const f of paper.facts) add({ v: f.value, dp: 0 }, f.text);
  // "Year 9", "7-hour", "2.5D": digits that aren't measurements still stand in the text.
  for (const t of [paper.text, ...[...paper.grids, ...paper.long].flatMap((g) => g.cells.flat())]) for (const m of t.matchAll(/\d[\d,]*(?:\.\d+)?/g)) { const v = Number(m[0].replace(/,/g, "")); if (!said.has(key(v))) add({ v, dp: m[0].split(".")[1]?.length ?? 0 }, around(t, m.index, m.index + m[0].length), nextWord(t.slice(m.index + m[0].length, m.index + 40))); }
  const sums = new Set<number>(); for (const g of paper.grids) for (let j = 1; j < Math.max(0, ...g.cells.map((r) => r.length)); j++) { const l = g.cells.filter((r) => !isSum(r.slice(0, 1))).flatMap((r) => { const w = /^\s*\d[\d,]*\s*$/.test(r[j] ?? "") ? Number(r[j]!.replace(/[,\s]/g, "")) : NaN; return Number.isFinite(w) ? [w] : []; }); if (l.length > 1) sums.add(l.reduce((a, b) => a + b, 0)); }
  const out = { said, sums }; made.set(paper, out); return out;
}
/** The sentence round a number, cut to the length that is kept. */
function around(text: string, at: number, end: number): string {
  const before = text.slice(Math.max(0, at - 400), at), after = text.slice(end, end + 400), a = Math.max(before.lastIndexOf("\n"), ...[...before.matchAll(/[.!?]\s+(?=[A-Z"'(\d])/g)].map((m) => m.index + m[0].length - 1), -1) + 1, z = /[.!?](?=\s|$)|\n/.exec(after)?.index ?? after.length, whole = squash(`${before.slice(a)}${text.slice(at, end)}${after.slice(0, z + 1)}`);
  if (whole.length <= PLOT_LIMITS.quoteChars) return whole; const k = Math.max(0, squash(before.slice(a)).length - PLOT_LIMITS.quoteChars / 2); return whole.slice(k, k + PLOT_LIMITS.quoteChars).trim();
}
/** A typed number stands for another when it is that number, or that number with fewer decimals. */
const stands = (w: { v: number; dp: number }, x: { v: number; dp: number }): boolean => { const a = Math.abs(w.v), b = Math.abs(x.v); return Math.abs(a - b) <= 1e-9 * Math.max(1, b) || w.dp < x.dp && a >= 10 && Math.abs(a - Number(b.toFixed(w.dp))) < 1e-9 * Math.max(1, b); };

/** Where the material gives a typed number, the place that says it of the same thing first. */
function told(source: Source | null, w: Written, next: string): Told[] { if (!source) return []; const l = source.said.get(key(w.v)) ?? [...source.said.values()].flat().filter((x) => stands(w, x)); return [...l].sort((a, b) => Number(b.next === next) - Number(a.next === next)); }

class Slots {
  facts: Fact[] = []; stated: Stated[] = []; /** The cells the words speak of, in order. */ used: Spot[] = []; private field;
  constructor(private p: Copied, private g: Built, private source: Source | null) { this.field = fieldOf(p); }
  /** The fact for one cell, made once. */
  fact(s: Spot, say?: string): string {
    const { p, g } = this, where = g.where(s), col = g.col(s.j), share = s.j < 0, had = this.facts.find((f) => f.where === where && f.cols[0] === col && (f.kind === "share") === share && (!say || (f.say ?? f.text) === say)); if (had) return had.id;
    const c = p.rows[s.i]!.cells[Math.max(0, s.j)]!, unit = p.kind === "cloud" ? measured(p.across[s.j]!.name).unit : p.kind === "shares" ? undefined : p.unit, id = `F${this.facts.length + 1}`, cols = [col, ...(p.kind === "lines" && g.recipe.small === "run" ? [g.recipe.x!] : []), g.by].slice(0, 3);
    if (share) { const whole = p.rows[s.i]!.cells[1]!, v = (100 * c.v) / whole.v; this.facts.push({ id, kind: "share", table: "T1", cols, where, value: v, text: `${number(v, whole.v < 200 ? 0 : 1)}%`, ...(say ? { say } : {}), of: whole.v, from: "all" }); }
    else { const text = printed(c, unit); this.facts.push({ id, kind: "value", table: "T1", cols, where, value: c.v, text, ...(say && say !== text ? { say } : {}), from: "all" }); } return id;
  }
  say(text: string, w: Written, value: number, quote: string): string { const had = this.stated.find((s) => s.text === text && s.quote === quote); if (had) return had.id; const id = `S${this.stated.length + 1}`; this.stated.push({ id, text, value, quote }); void w; return id; }
  /** The typed numbers of some words, each tied to what it is. What the material doesn't hold comes back in `bad`. */
  tie(text: string, o: { at?: Spot | null; /** The line on how it was tested: its numbers are counts of people and weeks before they are readings. */ tested?: boolean } = {}): { text: string; bad: Written[] } {
    const { p, source } = this, m: Masked = this.field ? masked(this.field, text) : { raw: text, s: text, ents: [] }, bad: Written[] = [], nums = written(text).filter((w) => /\d/.test(w.text)), cells = p.kind === "dates" ? [] : p.rows.flatMap((r, i) => r.cells.flatMap((c, j) => (c ? [{ i, j, c }] : [])));
    let out = text; const before = { f: this.facts.length, s: this.stated.length, u: this.used.length };
    for (const w of [...nums].reverse()) {
      if (m.ents.some((e) => e.at <= w.at && e.end >= w.at + 1) || /[A-Za-z]$/.test(text.slice(0, w.at)) && !/[£$€]/.test(w.text)) { continue; }
      const end = endOf(text, w), typed = text.slice(w.at, end), put = (id: string): boolean => { const t = `${out.slice(0, w.at)}{${id}}${out.slice(end)}`; if (fill(t, this) !== fill(out, this)) return false; out = t; return true; }, near = m.ents.filter((e) => e.of === "row").sort((a, b) => dist(a, w) - dist(b, w)).flatMap((e) => e.ks), places = m.ents.filter((e) => e.of === "pt").sort((a, b) => dist(a, w) - dist(b, w)).flatMap((e) => e.ks);
      // A percentage over a part and a whole is the share itself.
      const share = p.kind === "shares" && /%/.test(typed) ? p.rows.flatMap((r, i) => { const [a, b] = r.cells; return a && b && b.v && Math.abs((100 * a.v) / b.v - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9 ? [{ i, j: -1 }] : []; }) : [], same = this.sameKind(w, typed), hits: Spot[] = share.length ? share : p.kind === "shares" && /%/.test(typed) ? [] : cells.filter((x) => stands(w, x.c) && same(x)).map(({ i, j }) => ({ i, j }));
      const limit = p.limit && stands(w, { v: p.limit.v, dp: w.dp }) && !(hits.length && near.length && hits.some((h) => h.i === near[0]) && !/\b(?:limit|target|threshold|goal|standard|guideline|aim|design|level)\b/i.test(text.slice(end, end + 24))), stated = told(source, w, nextWord(text.slice(end))), sure = !o.tested || !stated.length || w.dp > 0 && hits.length === 1;
      const pick = o.at && hits.some((h) => h.i === o.at!.i && h.j === o.at!.j) ? o.at : hits.length === 1 ? hits[0]! : hits.filter((h) => near.includes(h.i) && (!places.length || places.includes(h.j) || h.j < 0)).sort((a, b) => near.indexOf(a.i) - near.indexOf(b.i) || places.indexOf(a.j) - places.indexOf(b.j))[0] ?? null;
      const sum = this.worked(text, w, typed, near, places, o.at ?? null); if (sum && !hits.length && !limit && put(sum)) continue;
      if (limit && put(this.say(squash(p.limit!.text) === squash(typed) ? p.limit!.text : typed, w, p.limit!.v, stated[0]?.quote ?? p.limit!.text))) continue;
      if (pick && sure && this.facts.length < PLOT_LIMITS.facts) { const id = this.fact(pick, typed); this.used.unshift(pick); if (put(id)) continue; this.used.shift(); }
      if (stated.length) { if (this.stated.length < PLOT_LIMITS.facts) put(this.say(typed, w, w.v, stated[0]!.quote)); continue; }
      if (hits.length || counted(p, w)) continue; const all = this.total(w, typed, !!o.tested); if (all && put(all)) continue; bad.push(w);
    }
    // Only what the words use is kept.
    if (bad.length) { this.facts.length = before.f; this.stated.length = before.s; this.used.length = before.u; } else this.keep(out, before); return { text: out, bad: bad.reverse() };
  }
  /** A number the words may have worked out, worked out again from two cells of the rows: the gap between them, that gap as a percentage, or how many times the one is the other. Then it is code's own, and an edit to either cell changes it. */
  private worked(text: string, w: Written, typed: string, near: number[], places: number[], at: Spot | null): string | null {
    const { p } = this, f = this.field; if (!f || p.kind === "cloud" || p.kind === "shares" || !(dirs(f, text).length || /\b(?:by|gap|difference|apart|between|than|times)\b/i.test(text) || p.kind === "dates" && /\byears?\b/i.test(text))) return null;
    const after = text.slice(w.end).trimStart(), pct = /%/.test(typed) && p.unit !== "%", times = /^times\b/i.test(after), whose = near.length ? [...new Set(near)] : at ? [at.i] : p.strong.map((n) => p.rows.findIndex((r) => r.name === n)).filter((i) => i >= 0), n = p.rows.length, wide = p.rows[0]!.cells.length;
    // The one it starts from comes first.
    const pairs: [Spot, Spot][] = p.kind === "dots" || p.kind === "dates" ? (whose.length > 1 ? [[{ i: byWord(text, w, whose, this.p)[1]!, j: 0 }, { i: byWord(text, w, whose, this.p)[0]!, j: 0 }]] : whose.length === 1 ? p.rows.flatMap((_, i): [Spot, Spot][] => (i === whose[0] ? [] : [[{ i, j: 0 }, { i: whose[0]!, j: 0 }]])) : n === 2 ? [[{ i: 0, j: 0 }, { i: 1, j: 0 }]] : []) : (whose.length ? whose : p.rows.map((_, i) => i)).map((i): [Spot, Spot] => { const l = [...new Set(places)].sort((a, b) => a - b), a = l.length > 1 ? l[0]! : 0, b = l.length ? l.at(-1)! : wide - 1; return [{ i, j: a === b ? 0 : a }, { i, j: b }]; });
    const cell = (s: Spot) => p.rows[s.i]!.cells[s.j] ?? null, fits: { a: Spot; b: Spot; kind: "diff" | "percent" | "ratio"; value: number; by: number }[] = [];
    for (const [a, b] of pairs) {
      const x = cell(a), y = cell(b); if (!x || !y || a.i === b.i && a.j === b.j) continue; const d = y.v - x.v, is = (v: number) => Number(Math.abs(v).toFixed(w.dp)) === Math.abs(w.v) && w.v !== 0;
      if (p.kind === "dates") { const y1 = new Date(x.v * 864e5).getUTCFullYear(), y2 = new Date(y.v * 864e5).getUTCFullYear(); if (/^years?\b/i.test(after) && is(y2 - y1)) fits.push({ a, b, kind: "diff", value: y2 - y1, by: 1 }); continue; }
      const scale = /^sec/i.test(after) && p.tail === "minutes" || /^min/i.test(after) && p.tail === "hours" ? 60 : 1; if (pct) { if (x.v > 0 && is((100 * d) / x.v)) fits.push({ a, b, kind: "percent", value: (100 * d) / x.v, by: 1 }); } else if (times) { if (x.v > 0 && y.v > 0 && is(Math.max(x.v / y.v, y.v / x.v))) fits.push({ a, b, kind: "ratio", value: Math.max(x.v / y.v, y.v / x.v), by: 1 }); } else if (this.sameKind(w, typed)(b) || scale > 1) { if (is(d * scale)) fits.push({ a, b, kind: "diff", value: d * scale, by: scale }); }
    }
    if (!fits.length || fits.length > 1 && new Set(fits.map((q) => q.b.i)).size > 1) return null; const q = fits[0]!, parts = p.kind === "dates" ? undefined : [this.fact(q.a), this.fact(q.b)], id = `F${this.facts.length + 1}`; if (this.facts.length >= PLOT_LIMITS.facts) return null;
    this.facts.push({ id, kind: q.kind, table: "T1", cols: [this.g.col(q.b.j), this.g.by], value: q.value, text: typed, ...(q.by !== 1 ? { step: q.by } : {}), ...(parts ? { parts } : {}), from: "all" }); return id;
  }
  /** Everybody counted: "104 animals taken in" over a column of animals, or "84 people asked" over a line of answers. In the line on the test, a column that isn't drawn will do. */
  private total(w: Written, typed: string, tested: boolean): string | null {
    const { p, g } = this; if (w.dp || w.unit || this.facts.length >= PLOT_LIMITS.facts || p.kind === "dates") return null; const add = (cols: string[]): string => { const id = `F${this.facts.length + 1}`; this.facts.push({ id, kind: "count", table: "T1", cols, value: w.v, text: typed, from: "all" }); return id; };
    const sum = (l: (Cell | null)[]) => l.reduce((n, c) => n + (c?.v ?? 0), 0), counts = !p.unit && p.kind !== "cloud" && p.rows.every((r) => r.cells.every((c) => !c || !c.dp && c.v >= 0)), j = counts && p.kind !== "lines" ? (p.kind === "shares" ? [1, 0] : p.rows[0]!.cells.map((_, k) => k)).find((k) => sum(p.rows.map((r) => r.cells[k] ?? null)) === w.v) : undefined; if (j !== undefined) return add([g.col(j)]);
    if (counts && p.rows[0]!.cells.length > 2 && p.rows.every((r) => sum(r.cells) === w.v)) return add([g.col(0), g.by]); return tested && this.source?.sums.has(w.v) ? add([]) : null;
  }
  /** Drops the slots made on the way that the words didn't take. */
  private keep(text: string, from: { f: number; s: number }) { const parts = () => this.facts.some((q) => q.parts?.includes(this.facts.at(-1)!.id)); for (let k = this.facts.length - 1; k >= from.f; k--) if (!text.includes(`{${this.facts[k]!.id}}`) && k === this.facts.length - 1 && !parts()) this.facts.pop(); for (let k = this.stated.length - 1; k >= from.s; k--) if (!text.includes(`{${this.stated[k]!.id}}`) && k === this.stated.length - 1) this.stated.pop(); }
  /** Whether a typed number can be a reading at all: "12 players" isn't the 12 that one of them scored. */
  private sameKind(w: Written, typed: string): (x: Spot) => boolean {
    const { p } = this, u = (j: number) => (p.kind === "cloud" ? measured(p.across[j]!.name).unit : p.unit), typedUnit = /[%£$€°]/.exec(typed)?.[0] ?? w.unit;
    return (x) => { const own = u(x.j); if (typedUnit) return !own ? !/[%£$€°]/.test(typedUnit) || p.kind === "shares" : measured(`x, ${typedUnit}`).unit === own || typedUnit === own || own.includes(typedUnit) || typedUnit.includes(own); return true; };
  }
}
const dist = (e: { at: number; end: number }, w: { at: number; end: number }) => (e.end <= w.at ? (w.at - e.end) * 1.2 : e.at - w.end);
/** Of two rows a sentence compares, the one it is about comes first, and the one after "than" is what it is held against. */
function byWord(text: string, w: Written, whose: number[], p: Copied): number[] { void w; const f = fieldOf(p), l = f ? masked(f, text).ents.filter((e) => e.of === "row").flatMap((e) => e.ks) : whose; return [...new Set(l.length > 1 ? l : whose)]; }
/** Where a typed number ends with the sign that belongs to it: "75%", "45°". */
const endOf = (text: string, w: Written): number => { const x = /^\s?(?:%|°(?![CF]))/.exec(text.slice(w.end)); return /[%°]$/.test(text.slice(w.at, w.end)) || !x ? w.end : w.end + x[0].length; };
/** A count of what is drawn: "5 mugs" over five rows, "2 of 5". */
const counted = (p: Copied, w: Written): boolean => w.dp === 0 && !w.unit && w.v >= 0 && (w.v === p.rows.length || w.v === p.across.length);

/* ---------------- the title, the note and how it was tested ---------------- */

const LINK = /https?:|www\.|\]\(|<[a-z/]|[{}]/i;
/** The title with its numbers tied, or null when code has to write its own. */
function titled(p: Copied, slots: Slots, misses: string[], others: string[], paper?: Paper): string | null {
  let t = squash(p.title).replace(/\.$/, ""); const no = (why: string): null => { misses.push(`title: ${why}`); return null; };
  if (!t) return no("there is none"); if (LINK.test(t)) return no("it holds a link or markup"); if (/\?/.test(t) || wordCount(t) < 3) return no("it is a question or a label");
  const stiff = UNSAID.exec(t); if (stiff) return no(`"${stiff[0].trim()}" is a word nobody would say aloud`);
  // With nobody to compare with, "made" becomes "after".
  if (paper && uncompared(paper.m)) { const c = claimsCause(t); if (c) { const q = softened(t, paper.text); if (!q) return no(`"${c}" claims a cause, and the write-up compares it with nothing`); misses.push(`title: "${c}" is said as what came after, since the write-up compares it with nothing`); t = q; } }
  const gone = named(t, missing(p), [...p.rows.map((r) => r.name), ...p.across.map((a) => a.name), p.measure]); if (gone.length) return no(`it names ${list(gone)}, which isn't on the graph`);
  for (let k = 0; k < 2; k++) {
    const tied = slots.tie(t), why = tied.bad.length ? `${list(tied.bad.map((w) => w.text))} isn't in the material` : denied(p, t, { others }), size = wordCount(t), long = size > PLOT_LIMITS.titleWords && !(size <= PLOT_LIMITS.titleMost && twoLines(t));
    if (!why && !long) return cap(tied.text); if (long && !why) return no(`it is ${size} words`);
    // A true title with one wrong number keeps its words, and is held against the rows again without it.
    const bare = k ? null : withoutNumber(t); if (!bare) return no(why!); misses.push(`number left out of the title: ${why}`); t = bare;
  }
  return null;
}
/** The rows and points that weren't copied, by name. A column nobody asked for ("Pupils") is only mentioned. */
const missing = (p: Copied): string[] => p.leftOut.filter((l) => !/^Also /.test(l)).flatMap((l) => l.replace(/^[^:]*:\s*/, "").split(/,\s+|\s+and\s+/)).map(squash).filter((n) => n.length > 1);

/** Which cell a note stands by. */
function spotOf(p: Copied, n: { on: string; at?: string }): Spot | null {
  let i = p.rows.findIndex((r) => r.name === n.on); if (i < 0) i = p.rows.length === 1 ? 0 : -1; if (i < 0) return null; const j = n.at === undefined ? -1 : p.across.findIndex((a) => a.name === n.at), row = p.rows[i]!.cells;
  if (j >= 0) return row[j] ? { i, j } : null; return p.kind === "dots" || p.kind === "dates" ? { i, j: 0 } : { i, j: last(p, i) };
}
function noted(p: Copied, slots: Slots, misses: string[], others: string[]): string | undefined {
  const n = p.note; if (!n?.text) return undefined; const t = squash(n.text).replace(/\.$/, ""), no = (why: string): undefined => { misses.push(`note: ${why}`); return undefined; }; if (LINK.test(t)) return no("it holds a link or markup"); if (wordCount(t) > PLOT_LIMITS.noteWords) return no(`it is ${wordCount(t)} words`); if (UNSAID.test(t)) return no("it says a word nobody would say aloud");
  const at = spotOf(p, n); if (!at) return no("it isn't about a point on the graph"); const why = denied(p, t, { i: at.i, ...(p.across.length && n.at !== undefined ? { j: at.j } : {}), others }); if (why) return no(why);
  const tied = slots.tie(t, { at }); if (tied.bad.length) { const bare = withoutNumber(t), again = bare && !denied(p, bare, { i: at.i, j: at.j, others }) ? slots.tie(bare, { at }) : null; if (!again || again.bad.length) return no(`${list(tied.bad.map((w) => w.text))} isn't in the material`); misses.push(`number left out of the note: ${list(tied.bad.map((w) => w.text))} isn't in the material`); return cap(again.text); } return cap(tied.text);
}
function testedLine(p: Copied, slots: Slots, misses: string[]): string | undefined {
  if (!p.tested) return undefined; const no = (why: string): undefined => { misses.push(`tested: ${why}`); return undefined; }; let t = squash(p.tested).replace(/\.$/, ""); if (LINK.test(t)) return no("it holds a link or markup");
  if (wordCount(t) > PLOT_LIMITS.testedWords) { const cut = [...t.matchAll(/[,;]\s/g)].map((m) => t.slice(0, m.index)).filter((s) => wordCount(s) <= PLOT_LIMITS.testedWords && wordCount(s) > 3).at(-1); if (!cut) return no(`it is ${wordCount(t)} words`); t = cut; }
  const tied = slots.tie(t, { tested: true }); return tied.bad.length ? no(`${list(tied.bad.map((w) => w.text))} isn't in the material`) : cap(tied.text);
}

/** Code's own title says what is on the graph and claims nothing: "Time above 60 °C for each mug". */
export function ownTitle(p: Copied): string {
  const one = p.rowIs && !/^(?:row|name|item|value)$/i.test(p.rowIs) ? low(p.rowIs) : "", whole = cap(p.measure || "The numbers"), M = whole.replace(/,\s.*$/, ""), [a, b] = p.across.map((x) => x.name), each = one ? ` for each ${one}` : "", x = p.acrossName ? low(p.acrossName) : "";
  const tries = p.kind === "dates" ? [p.rowsAre ? `${cap(p.rowsAre)} by date` : "", "What happened, by date"] : p.kind === "shares" ? [`${cap(a!)} out of ${low(b!)}${each}`, `${cap(a!)} out of ${low(b!)}`, M] : p.kind === "cloud" ? [`${cap(measured(a!).name)} and ${low(measured(b!).name)}${each}`, `${cap(measured(a!).name)} and ${low(measured(b!).name)}`] : p.kind === "pairs" ? [`${M}${each}, ${low(a!)} and ${low(b!)}`, `${M}, ${low(a!)} and ${low(b!)}`, `${M}${each}`] : p.kind === "lines" ? [x ? `${M} by ${x}` : "", `${M}, ${p.across[0]?.name} to ${p.across.at(-1)?.name}`] : [p.rows.length === 2 ? `${M}, ${p.rows.map((r) => low(r.name)).join(" and ")}` : "", `${M}${each}`];
  return [...tries, M].find((t) => t && wordCount(t) <= PLOT_LIMITS.titleWords && !/[?{}]/.test(t)) ?? squash(M).split(" ").slice(0, PLOT_LIMITS.titleWords).join(" ");
}

/* ---------------- what is picked out, the limit's line, and what is said underneath ---------------- */

/** One or two rows: those the model says the finding is about, and those the title names. Nobody when it names them all. */
function strongOf(p: Copied, title: string): string[] {
  if (p.rows.length < 2) return []; const f = fieldOf(p), text = title.replace(/\{[FS]\d+\}/g, " "), said = f ? [...new Set(masked(f, text).ents.filter((e) => e.of === "row").flatMap((e) => (e.ks.length < 3 ? e.ks : [])))].map((i) => p.rows[i]!.name) : [], all = [...new Set([...p.strong, ...said])];
  if (said.length >= p.rows.length || p.strong.length >= p.rows.length) return []; return all.length <= 2 ? all : said.length && said.length <= 2 ? said : p.strong.slice(0, 2);
}
const CHANGE = /\b(?:chang\w*|differen\w*|gain\w*|loss\w*|los[et]\w*|rise|fall|drop|increase|decrease|shift)\b/i;
function limitLine(p: Copied, words: string, slots: Slots): { guide?: Recipe["guide"]; said?: string } {
  const l = p.limit; if (!l || p.kind === "dates") return {}; const cells = p.rows.flatMap((r) => r.cells), at = p.kind === "cloud" ? cells.filter((_, k) => k % 2 === (l.on === "across" ? 0 : 1)) : cells, V = p.kind === "shares" ? p.rows.flatMap((r) => (r.cells[0] && r.cells[1]?.v ? [(100 * r.cells[0].v) / r.cells[1].v] : [])) : l.on === "across" && p.kind === "lines" ? p.across.map((a, j) => a.at ?? j) : at.flatMap((c) => (c ? [c.v] : [])); if (!V.length) return {};
  // One row's own number under its own name is on the graph already.
  if (l.on === "values" && p.rows.some((r) => r.cells.some((c) => c && c.v === l.v) && (alike(r.name, l.name) >= 0.8 || speaksOf(l.name, r.name, p.rows.filter((q) => q !== r).map((q) => q.name)) >= 0.9))) return {};
  const lo = Math.min(...V), hi = Math.max(...V), span = hi - lo || Math.abs(hi) || 1, used = slots.stated.find((s) => s.value === l.v && words.includes(`{${s.id}}`)), below = l.v > 0 && hi <= 0 && CHANGE.test(p.measure), v = below ? -l.v : l.v, far = used || new RegExp(`\\b${l.name.split(" ")[0]!.toLowerCase().replace(/[^a-z]/g, "")}\\b`, "i").test(words) ? 4 : 1.2;
  if (v < lo - span * far || v > hi + span * far) return { said: `${cap(l.name || "The limit")}, ${limitText(p)}, is too far from these numbers to draw` };
  if (l.on === "across" && p.kind !== "lines" && p.kind !== "cloud") return {}; const text = squash(l.text), id = used?.id ?? slots.say(text, { v: l.v, dp: 0, text, at: 0, end: 0 }, l.v, text);
  return { guide: { kind: "level", at: id, axis: l.on === "across" ? "x" : "y", ...(below ? { side: "below" as const } : {}), ...(l.name ? { name: l.name } : {}) } };
}
const limitText = (p: Copied): string => { const t = squash(p.limit!.text), u = p.limit!.on === "across" ? p.acrossUnit : p.unit; return u && !t.includes(u) && /\d$/.test(t) ? withUnit(t, u) : t; };
/** A share with no part or no whole isn't drawn, and the drawing has nowhere to say so. */
function gaps(p: Copied): string[] { if (p.kind !== "shares") return []; return [0, 1].flatMap((j) => { const l = p.rows.filter((r) => !r.cells[j]).map((r) => r.name); return l.length ? [`No ${low(p.across[j]!.name)} for ${list(l)}`] : []; }); }
function reading(p: Copied): string[] { return p.rows.some((r) => r.cells.some((c) => c && c.v < 0 && /^[£$€]?\s?\(/.test(c.text))) ? ["Numbers in brackets are below zero"] : []; }

/* ---------------- after an edit ---------------- */

/** The same graph with its facts read off its rows again, so an edited cell changes the words that give it. */
export function recounted(g: Checked): Checked {
  const data = g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : undefined); if (!data) return g; const names = data.cols.map((c) => c.name);
  const cells = g.recipe.facts.map((f): Fact => {
    if (f.kind !== "value" && f.kind !== "share" || !conditions(f.where, names)) return f; const rows = match(data, f.where)?.flatMap((k, i) => (k ? [i] : [])) ?? [], c = data.cols.find((q) => q.name === f.cols[0]), v = rows.length === 1 ? c?.v?.[rows[0]!] : undefined; if (!c || v === null || v === undefined || c.levels || c.type === "date") return f;
    const value = v / 10 ** (c.dp ?? 0), places = (t: string) => /\.(\d+)/.exec(t)?.[1]!.length ?? 0;
    if (f.kind === "share") { const w = data.cols.find((q) => q.name === g.recipe.y[1]), whole = w?.v?.[rows[0]!]; if (!whole) return f; const of = whole / 10 ** (w!.dp ?? 0), pct = (100 * value) / of; if (Math.abs(pct - f.value) < 1e-9) return f; return { ...f, value: pct, of, text: `${number(pct, places(f.text))}%`, ...(f.say ? { say: `${number(pct, places(f.say))}%` } : {}) }; }
    if (Math.abs(value - f.value) < 1e-9 * Math.max(1, Math.abs(value))) return f; const t = c.say?.[rows[0]!]?.trim() || number(value, c.dp ?? 0), text = c.unit && !t.includes(c.unit) ? withUnit(t, c.unit) : t;
    // A title that gave it with fewer decimals, or without its minus, goes on doing so.
    if (!f.say) return { ...f, value, text }; const say = number(/[-\u2212]/.test(f.say) ? value : Math.abs(value), places(f.say)); return { ...f, value, text, say: f.say.replace(/[-\u2212]?\d[\d,]*(?:\.\d+)?/, say) };
  });
  // What was worked out from two of them, or from a whole column, is worked out again.
  const facts = cells.map((f): Fact => {
    const [a, b] = (f.parts ?? []).map((id) => cells.find((q) => q.id === id)), sum = f.kind === "count" && !f.where && !f.parts ? data.cols.find((c) => c.name === f.cols[0]) : undefined;
    const value = a && b && ["diff", "percent", "ratio"].includes(f.kind) ? (f.kind === "diff" ? (b.value - a.value) * (f.step ?? 1) : f.kind === "percent" ? (100 * (b.value - a.value)) / a.value : Math.max(a.value / b.value, b.value / a.value)) : sum?.v ? sum.v.reduce<number>((n, v) => n + (v ?? 0), 0) / 10 ** (sum.dp ?? 0) : null; if (value === null || Math.abs(value - f.value) < 1e-9 * Math.max(1, Math.abs(value))) return f;
    return { ...f, value, text: f.text.replace(/[-\u2212]?\d[\d,]*(?:\.\d+)?/, number(Math.abs(value), /\.(\d+)/.exec(f.text)?.[1]!.length ?? 0)) };
  });
  return { ...g, recipe: { ...g.recipe, facts } };
}
