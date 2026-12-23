import { readings, type Apart } from "./behind";
import { conditions, type Condition } from "./draw/slice";
import { dayText, plainNumber, withUnit } from "./num";
import type { Behind, Copied, Split } from "./plan";
import type { Material } from "./read-all";
import { countedAs, many } from "./reader";
import { has, sayCol, type Col, type Table } from "./table";

/**
 * What one mark is, which part of the file is drawn, and every row and reading that isn't, by the words the file has for
 * them. A line of headings, a blank line and the file's own averages were never readings, so nobody is told they are missing.
 */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const spaced = (s: string) => s.replace(/_+/g, " ").replace(/\s+/g, " ").trim(), bare = (s: string) => /^[-\u2212]?[\d.,]+\s*%?$/.test(s.trim());
export const listed = (l: string[], most = 5) => { const a = l.length > most + 1 ? l.slice(0, most) : l, more = l.length - a.length; return more ? `${a.join(", ")} and ${more} more` : a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : a[0] ?? ""; };
/** A column's heading as words: "Autumn /40" is "Autumn, out of 40". */
export const heading = (t: Table, c: Col) => cap(spaced(/\/\s*\d+/.test(c.name) ? c.name : sayCol(t, c.name)).replace(/\s*\/\s*(\d+)\b/, ", out of $1"));

/** A line of a file isn't a thing, and nor is the word over its numbers. */
const LINE = /^(?:row|line|entry|record|value|time|datum|data|cell|number|item|case|name|reading|date|index|id)$/i;
export type Rows = { /** What one mark is. */ row: string; /** The things measured, where each gave more than one mark: "24 areas". */ holds?: string; /** One of those things. */ thing: string };
export function rowsSaid(s: Apart, m: Material): Rows {
  const all = readings(s), used = new Set(s.cells.flatMap((c) => c.rows)).size, kept = s.t.keep.reduce((a, k) => a + k, 0), said = [all > used ? used : all, ...(all >= used ? [kept, s.t.n] : [])].map((n) => countedAs(n, m.sentences)).find((w) => w && !LINE.test(w)), word = said ?? (LINE.test(s.t.rowName) ? "" : s.t.rowName);
  // Measured more than once each, the marks are readings: 24 areas, before and after, are 48 of them.
  return all > used && word ? { row: "reading", holds: `${plainNumber(used, 0)} ${used === 1 ? word : many(word)}`, thing: word } : { row: word && all === used ? word : "reading", thing: word || "reading" };
}

const TIMED = /\b(?:time|day|week|month|year|hour|minute|second|date)s?\b/i;
/** The part of the file these numbers are about, in words that follow what a row is: "93 readings from 2,400 s on". */
export function onlySaid(b: Behind, t: Table): string | undefined {
  const cs = b.only ? conditions(b.only, t.cols.map((c) => c.name)) : null; if (!cs?.length) return undefined;
  const out = cs.map((c) => {
    const g = t.cols.find((q) => q.name === c.col); if (!g) return ""; const n = low(heading(t, g)), num = g.type === "date" ? dayText(Date.parse(c.value) / 864e5, g.grain ?? "day") : bare(c.value) ? withUnit(plainNumber(Number(c.value), (c.value.split(".")[1] ?? "").length), g.unit) : spaced(c.value), named = g.type !== "date" && bare(c.value) ? `${n} ${num}` : num, timed = g.type === "date" || g.type === "order" || TIMED.test(g.name);
    if (c.op === "!=") return `without ${named}`; if (c.op === "=") return bare(c.value) || g.type === "date" ? `at ${named}` : `for ${num}`;
    return timed && c.op === ">=" ? `from ${num} on` : timed && c.op === "<=" ? `up to ${num}` : `with ${n} ${({ "<": "under", "<=": "up to", ">": "over", ">=": "from" } as const)[c.op]} ${num}`;
  }).filter(Boolean);
  return out.length ? out.join(", ") : undefined;
}
/** Whether a row is in a slice. A row with nothing in the column might have been, so it counts as in. */
function within(t: Table, c: Condition, i: number): boolean {
  const g = t.cols.find((q) => q.name === c.col); if (!g || !has(g, i)) return true; const n = g.type === "date" ? Date.parse(c.value) / 864e5 : Number(c.value);
  if (c.op === "=" || c.op === "!=") return (c.op === "=") === (g.levels && g.lv ? g.levels[g.lv[i]!]!.toLowerCase() === c.value.toLowerCase() : g.num ? g.num[i] === n : (g.raw[i] ?? "").toLowerCase() === c.value.toLowerCase());
  return !g.num || ({ "<": g.num[i]! < n, "<=": g.num[i]! <= n, ">": g.num[i]! > n, ">=": g.num[i]! >= n } as const)[c.op];
}
const SUM = /^(?:the )?(?:means?|averages?|avg|totals?|sums?|sub ?totals?|medians?|max(?:imum)?|min(?:imum)?|s\.?d\.?|st(?:andard)? ?dev(?:iation)?|overall|grand|all)\b/i;

/** Rows and readings of the file that aren't in the picture, one short line each. */
export function lostRows(b: Behind, s: Apart, c: Copied, thing: string, measure: string): string[] {
  const t = s.t, splits = [b.rows, b.across].filter((q): q is Split => !!q), own = splits.flatMap((q) => (q.kind === "columns" ? q.cols : q.kind === "stats" ? [] : [q.col])), cols = [...new Set([...b.y, ...own])].flatMap((n) => t.cols.find((q) => q.name === n) ?? []), used = new Set(s.cells.flatMap((q) => q.rows)), cs = b.only ? conditions(b.only, t.cols.map((q) => q.name)) ?? [] : [], label = t.cols.find((q) => q.type === "label"), heads = t.cols.map((q) => q.name.toLowerCase().replace(/(?: \d+)+$/, ""));
  const count = new Map<string, number>(), add = (k: string) => count.set(k, (count.get(k) ?? 0) + 1), off = new Map<string, Set<string>>(); let sums = 0;
  for (let i = 0; i < t.n; i++) {
    if (!t.keep[i] || used.has(i) || !cs.every((q) => within(t, q, i))) continue; const first = t.cols.map((q) => (q.made ? "" : q.raw[i]?.trim() ?? "")).find((w) => /[a-z]/i.test(w)) ?? "", gaps = cols.filter((q) => !has(q, i) && !q.spans), gap = gaps[0];
    if (gap && SUM.test(first)) { sums++; continue; }
    if (gap) {
      // The word the file has in place of the number, in the column itself or in one beside it: a pupil marked "abs" in spring has no gain.
      const word = [...gaps, ...t.cols.filter((q) => q.type === "number" && !q.made && !has(q, i))].map((q) => spaced(q.raw[i] ?? "")).find((w) => /[a-z]/i.test(w));
      if (label && !label.raw[i]?.trim() || t.cols.some((q, k) => !!q.raw[i] && q.raw[i]!.trim().toLowerCase() === heads[k]) || !word && cols.every((q) => !has(q, i))) continue;
      const head = low(heading(t, gap)), long = head.split(" ").length > 4, split = b.rows && "col" in b.rows && b.rows.col === gap.name ? c.rowIs : ""; add(word ? `marked "${word.slice(0, 24)}"` : `with no ${split || (b.stat === "mean" || b.stat === "median") && b.y.includes(gap.name) && b.y.length === 1 ? split || measure : long ? "answer" : head}`); continue;
    }
    for (const q of splits) {
      if (q.kind !== "levels" && q.kind !== "ranges") continue; const g = t.cols.find((z) => z.name === q.col)!; if (q.kind === "levels" && has(g, i) && q.levels.includes(g.levels![g.lv![i]!]!)) continue;
      const x = g.spans ? t.cols.find((z) => z.name === g.spans!.on) ?? g : g, v = spaced(x.levels && x.lv ? x.levels[x.lv[i]!]! : x.type === "date" ? dayText(x.num![i]!, x.grain ?? "day") : x.num ? withUnit(plainNumber(x.num[i]!, x.dp), x.unit) : x.raw[i] ?? ""); if (!v) continue;
      const k = x === g && q.kind === "levels" && v.length > 2 && !bare(v) ? "" : low(heading(t, x)); (off.get(k) ?? off.set(k, new Set()).get(k)!).add(v); break;
    }
  }
  const drawn = (n: number, w: string) => `${plainNumber(n, 0)} ${n === 1 ? thing : many(thing)} ${w} ${n === 1 ? "isn't" : "aren't"} drawn.`, sum = t.notes.filter((n) => /^(?:The|\d+) ".*" rows? (?:is|are) left out/.test(n));
  return [...t.notes.filter((n) => /left out, as the|marked as not used/.test(n)), ...[...off].map(([k, v]) => (k && v.size > 4 ? drawn(v.size, `outside these ${c.rowsAre || "stretches"}`) : `Not shown: ${k ? `${k.replace(/^no\.?$/i, "no.")} ` : ""}${listed([...v])}.`)), ...[...count].map(([w, n]) => drawn(n, w)),
    ...(sums || sum.length ? [`The file's own ${sum.some((n) => /"(?:grand |sub ?)?(?:total|sum|all)/i.test(n)) ? "totals" : "averages"} aren't drawn.`] : []), ...t.notes.filter((n) => /shown in|worked out from/.test(n) && cols.some((q) => n.includes(`"${q.name}"`)))];
}
