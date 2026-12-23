import { isGap, plainName, squash } from "./num";
import type { Cell, Copied } from "./plan";
import type { Material } from "./read-all";
import { rowOf } from "./reader";
import type { RawTable } from "./read";
import { toTable, TYPED, type Col, type Table } from "./table";
import { clocked, type Clock } from "./written";

/**
 * Times in a person's files, worked out only to look behind a write-up's numbers: cells such as "13:08" read as lengths of
 * time, and dates and clock times put into the stretches the write-up names. "14:05" stays a time of day everywhere else.
 * The person's own tables are never changed: each of these is a copy.
 */

/* ---------------- lengths of time ---------------- */

/** What a heading says its times are in, where the reader took it for part of the name: "secs_to_find". */
export function timeIn(name: string): string | undefined { const n = name.replace(/_/g, " "); return /\bms\b|\bmillisec/i.test(n) ? "ms" : /\bsec(?:ond)?s?\b|\(s\)|\bs$/i.test(n) ? "s" : /\bmin(?:ute)?s?\b/i.test(n) ? "min" : /\bh(?:ou)?rs?\b/i.test(n) ? "h" : undefined; }

/** What the copied numbers count in, when they are lengths of time written as "13:08", "1:02:10", "2m 14s" or "7 h 42". Nothing for any others. */
export function clockIn(c: Copied): Clock | undefined {
  if (c.unit || !/^(?:minutes|hours)$/.test(c.tail ?? "")) return undefined; const all = c.rows.flatMap((r) => r.cells.flatMap((q) => (q ? [q.text] : []))), as: Clock = c.tail === "hours" ? "h" : "min";
  return all.length && all.filter((t) => clocked(t, as)).length >= all.length * 0.6 ? as : undefined;
}
type Parts = { /** Two or three numbers between colons, or a time cell of a spreadsheet, as they stand. */ at?: [number, number, number?]; /** In minutes, where the units are written. */ min?: number };
const COLONS = /^(\d{1,3}):([0-5]?\d)(?::([0-5]?\d))?(\.\d+)?$/, UNITS = /^(?:(\d{1,3})\s?(?:h|hrs?|hours?)\b\.?,?\s*(?:and\s)?)?(?:(\d{1,3}(?:\.\d+)?)\s?(?:m|mins?|minutes?)\b\.?,?\s*(?:and\s)?)?(?:(\d{1,3}(?:\.\d+)?)\s?(?:s|secs?|seconds?)\b\.?)?$/i, MARKS = /^(\d{1,3})\s?['\u2019\u2032]\s?(\d{1,2}(?:\.\d+)?)\s?(?:["\u201d\u2033]|'')?$/, SHEET = /^(1899|1900)-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d))?)?$/;
function partsOf(raw: string): Parts | null {
  const s = squash(raw); let m = COLONS.exec(s); if (m) return { at: m[3] !== undefined ? [Number(m[1]), Number(m[2]), Number(m[3]) + Number(m[4] ?? 0)] : [Number(m[1]), Number(m[2]) + Number(m[4] ?? 0)] };
  if ((m = SHEET.exec(s))) return { at: [Math.round((Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - Date.UTC(1899, 11, 30)) / 864e5) * 24 + Number(m[4] ?? 0), Number(m[5] ?? 0), Number(m[6] ?? 0)] };
  if ((m = MARKS.exec(s))) return { min: Number(m[1]) + Number(m[2]) / 60 };
  const glued = s.replace(/(\d)\s?(h|hrs?|hours?|m|mins?|minutes?)\s?(?=\d)/gi, "$1 $2 "), two = /^(\d{1,3})\s?(h|hrs?|hours?|m|mins?|minutes?)\s(\d{1,2})$/i.exec(glued); if (two) return { min: /^h/i.test(two[2]!) ? Number(two[1]) * 60 + Number(two[3]) : Number(two[1]) + Number(two[3]) / 60 };
  m = glued ? UNITS.exec(glued) : null; return m && (m[1] || m[2] || m[3]) ? { min: Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) + Number(m[3] ?? 0) / 60 } : null;
}
/**
 * A column of lengths of time as numbers, at full precision; null for a column of anything else. Two numbers with a colon
 * between them are hours and minutes or minutes and seconds: the heading says which, or the longer cells beside them, or
 * else the copied numbers do. A spreadsheet given 13:08 for thirteen minutes keeps thirteen hours, and is read as it was typed.
 */
function lengths(raw: string[], name: string, as: Clock, fine: boolean): Float64Array | null {
  const cells = raw.map((r) => (isGap(r) ? null : partsOf(r))), full = raw.filter((r) => !isGap(r)).length, got = cells.filter(Boolean).length; if (got < 2 || got < full * 0.5 || !cells.some((q) => q?.at || q && /[a-z'\u2019\u2032]\s?\d/i.test(raw[cells.indexOf(q)]!))) return null;
  const threes = cells.filter((q) => q?.at?.length === 3), typed = threes.length > 0 && !fine && threes.every((q) => !q!.at![2]) && threes.some((q) => q!.at![0] > 0), three = threes.length > 0 && !typed, head = name.toLowerCase(), two: Clock = /\bm{1,2}:ss\b/.test(head) && !/h:mm/.test(head) ? "min" : /\bh{1,2}:mm\b(?!:)/.test(head) ? "h" : three ? "min" : as === "h" && !fine ? "h" : "min";
  return Float64Array.from(raw, (r, i) => { const q = cells[i]; if (!q) return squash(r) === "0" ? 0 : NaN; const m = q.min ?? (q.at!.length === 3 && !typed ? q.at![0] * 60 + q.at![1]! + q.at![2]! / 60 : two === "h" ? q.at![0] * 60 + q.at![1]! : q.at![0] + q.at![1]! / 60); return as === "h" ? m / 60 : m; });
}
/** The table with its lengths of time as numbers, and which columns they are. Null when it has none. */
function timed(t: Table, as: Clock, fine: boolean): { t: Table; at: Col[] } | null {
  const at: Col[] = [], cols = t.cols.map((c): Col => { if (c.made || c.raw.length !== t.n || c.type === "number") return c; const num = lengths(c.raw, c.name, as, fine); if (!num) return c; const q: Col = { name: c.name, short: c.short, ...(c.say ? { say: c.say } : {}), type: "number", unit: as, dp: 4, raw: c.raw, num, gaps: num.reduce((n, v) => n + (Number.isNaN(v) ? 1 : 0), 0) }; at.push(q); return q; });
  return at.length ? { t: { ...t, cols }, at } : null;
}

const SUMMED = /\b(?:mean|average|averaged|avg|ave|total|sum|median|best|fastest|slowest|quickest|longest|shortest|max|maximum|minimum|sd|std|stdev|range|target|limit|goal|estimate|overall)\b/i, NTH = ["first", "second", "third", "fourth", "fifth", "sixth"];
/** "Pour 3", "3rd run", "Second try", "Lap C" and a bare "3" under a heading over them all: the word they share, and which one it is. */
function repeatOf(name: string): { stem: string; k: string } | null {
  const s = squash(name.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/_/g, " ")); let m = /^(.*?)[\s#./:-]*(\d{1,2})(?:st|nd|rd|th)?(?:\s+([A-Za-z][A-Za-z ]*))?$/.exec(s); if (m) return { stem: squash(`${m[1]} ${m[3] ?? ""}`), k: m[2]! };
  if ((m = new RegExp(`^(.*?)\\s*\\b(${NTH.join("|")}|1st|2nd|3rd|[4-6]th)\\s+(.+)$`, "i").exec(s))) { const w = m[2]!.toLowerCase(), k = NTH.indexOf(w); return { stem: squash(`${m[1]} ${m[3]}`), k: String(k < 0 ? parseInt(w) : k + 1) }; }
  return (m = /^(.*\S)\s+([A-H])$/.exec(s)) ? { stem: m[1]!, k: m[2]! } : null;
}
const listOf = (name: string, levels: string[], lv: number[], made: string): Col => ({ name, short: name, type: "group", dp: 0, raw: [], levels, lv: Int16Array.from(lv), gaps: 0, made });
/** One reading to a row, where a table has several side by side: "Pour 1" to "Pour 4". The person's own averages of them aren't readings. */
function unfolded(t: Table, at: Col[]): Table[] {
  const sums = (c: Col) => SUMMED.test(c.name.replace(/\([^)]*\)/g, " ")) || at.length > 2 && ["mean", "sum"].some((how) => { let ok = 0, n = 0; for (let i = 0; i < t.n; i++) { const v = at.filter((q) => q !== c).map((q) => q.num![i]!).filter((x) => !Number.isNaN(x)), own = c.num![i]!; if (v.length < 2 || Number.isNaN(own)) continue; n++; const s = v.reduce((a, b) => a + b, 0), z = how === "mean" ? s / v.length : s; if (Math.abs(z - own) <= 0.0251) ok++; } return n > 1 && ok === n; });
  const own = at.filter((c) => !sums(c)); if (own.length < 2) return []; const sets = new Map<string, { c: Col; k: string }[]>(); for (const c of own) { const r = repeatOf(c.name); if (r) (sets.get(r.stem.toLowerCase()) ?? sets.set(r.stem.toLowerCase(), []).get(r.stem.toLowerCase())!).push({ c, k: r.k }); }
  const runs = [...sets.values()].filter((l) => l.length > 1 && new Set(l.map((q) => q.k)).size === l.length), list = runs.length ? runs.flat() : own.map((c) => ({ c, k: c.name })); if (t.n * list.length > 200_000) return [];
  const rest = t.cols.filter((c) => !at.includes(c)), n = t.n * list.length, row = (i: number) => Math.floor(i / list.length), k = (i: number) => i % list.length, stem = runs.length === 1 ? repeatOf(runs[0]![0]!.c.name)!.stem : "", thing = /^[A-Za-z]{3,14}$/.test(stem) ? stem.toLowerCase() : "reading";
  const pick = <T>(v: ArrayLike<T>) => Array.from({ length: n }, (_, i) => v[row(i)]!), cols: Col[] = rest.map((c) => ({ ...c, raw: c.raw.length === t.n ? pick(c.raw) : [], ...(c.num ? { num: Float64Array.from(pick(c.num)) } : {}), ...(c.lv ? { lv: Int16Array.from(pick(c.lv)) } : {}), gaps: c.gaps * list.length }));
  const free = (want: string) => { let name = want; for (let q = 2; [...cols, ...at].some((c) => c.name.toLowerCase() === name.toLowerCase()); q++) name = `${want} ${q}`; return name; };
  if (runs.length > 1) cols.push(listOf(free("Set"), runs.map((l) => plainName(repeatOf(l[0]!.c.name)!.stem)), Array.from({ length: n }, (_, i) => runs.findIndex((l) => l.includes(list[k(i)]! as never))), "the heading each reading stands under"));
  const which = [...new Set(list.map((q) => q.k))]; cols.push(listOf(free(runs.length ? plainName(stem) || "Repeat" : "Heading"), which, Array.from({ length: n }, (_, i) => which.indexOf(list[k(i)]!.k)), "the heading each reading stands under"));
  const y = list[0]!.c, num = Float64Array.from({ length: n }, (_, i) => list[k(i)]!.c.num![row(i)]!); cols.push({ name: free("Time"), short: "Time", type: "number", unit: y.unit, dp: y.dp, raw: Array.from({ length: n }, (_, i) => list[k(i)]!.c.raw[row(i)] ?? ""), num, gaps: num.reduce((a, v) => a + (Number.isNaN(v) ? 1 : 0), 0) });
  return [{ ...t, id: `${t.id}:long`, n, cols, left: [], keep: Uint8Array.from({ length: n }, (_, i) => t.keep[row(i)]!), rowName: thing, rowSaid: false, holds: undefined, made: true }];
}
/** Every table of the person's with lengths of time in it, their cells as numbers, and again with one reading to a row. `join` reads two sheets with the same headings as one. */
export function clockTables(m: Material, as: Clock, copied: Copied, join: (ts: Table[]) => Table[]): { wide: Table[]; long: Table[] } {
  const fine = copied.rows.some((r) => r.cells.some((q) => q && /^\d+:\d\d:\d\d/.test(q.text))), own = [...m.tables.filter((t) => !t.summary && !t.made), ...(m.unread ?? []).flatMap((r, i) => bareTable(r, `C${i + 1}`, m) ?? [])], got = own.flatMap((t) => timed(t, as, fine) ?? []);
  const both = join(got.map((q) => q.t)).flatMap((t) => { const at = t.cols.filter((c) => got.some((q) => q.at.some((x) => x.name === c.name)) && c.num && c.unit === as); return at.length ? [{ t, at }] : []; }), all = [...got, ...both];
  return { wide: got.map((q) => q.t), long: all.flatMap((q) => unfolded(q.t, q.at)) };
}
/** A table that holds nothing but names and times: the reader has no number to keep it for, so it is read here with its rows counted. */
function bareTable(r: RawTable, id: string, m: Material): Table | null {
  const name = "Row counted", t = toTable({ ...r, head: [...r.head, name], rows: r.rows.map((q, i) => [...Array.from({ length: r.head.length }, (_, k) => q[k] ?? ""), i || !q.some((c) => TYPED.test(c.trim())) ? String(i + 1) : ""]) }, id, m.sentences); if (!t) return null;
  t.cols = t.cols.filter((c) => c.name !== name); t.rowName = rowOf(t, m.sentences); return t;
}
/** Whether a table that came to nothing is one of names and times. */
export const holdsTimes = (r: RawTable): boolean => { const cells = r.rows.flat().filter((c) => c && !isGap(c)); return cells.length > 1 && cells.filter((c) => partsOf(c)).length >= Math.max(2, cells.length * 0.25); };

/** A copied length of time as the search looks for it: exact, with a step of a second or a minute. People round the last part, and programs cut it, so it may stand up to a whole step over what is printed. */
export function clockWant(c: Cell, as: Clock): { v: number; w: number; tol: number } | null {
  const q = partsOf(c.text); if (!q) return null; const long = q.at ? q.at.length === 3 : /s/i.test(c.text) && /h/i.test(c.text), tenth = 10 ** -(/\.(\d+)/.exec(c.text)?.[1]?.length ?? 0), mins = q.min ?? (long ? q.at![0] * 60 + q.at![1]! + q.at![2]! / 60 : as === "h" ? q.at![0] * 60 + q.at![1]! : q.at![0] + q.at![1]! / 60);
  // The last part is a minute where it is written in hours, and a second anywhere else.
  const last = (long || !(q.at ? as === "h" : /h/i.test(c.text)) ? 1 / 60 : 1) * tenth, k = as === "h" ? 1 / 60 : 1; return { v: mins * k + 0.25 * last * k, w: 1.5 * last * k, tol: 0.75 * last * k * (1 + 1e-9) + 1e-9 * Math.max(1, mins * k) };
}
/** A length of time written the way another is: 13.1333 minutes as "13:08" beside "07:38", and as "13m 8s" beside "7m 38s". */
export function clockSaid(v: number, as: Clock, like: string): string {
  const q = partsOf(like); if (!q) return String(v); const two = (n: number) => String(n).padStart(2, "0"), secs = q.at ? q.at.length === 3 || as === "min" : /s/i.test(like) || !/h/i.test(like), long = q.at ? q.at.length === 3 : /h/i.test(like) && /s/i.test(like), all = Math.round((as === "h" ? v * 60 : v) * (secs ? 60 : 1)), a = Math.floor(all / (long ? 3600 : 60)), b = Math.floor(all / (long ? 60 : 1)) % 60, c = all % 60, lead = /^0\d/.test(like) ? two(a) : String(a);
  if (q.at) return long ? `${lead}:${two(b)}:${two(c)}` : `${lead}:${two(b)}`; let i = 0; const list = long ? [a, b, c] : [a, b]; return squash(like).replace(/\d+(?:\.\d+)?/g, (t) => { const n = list[i++] ?? 0; return t.length === 2 && t.startsWith("0") ? two(n) : String(n); });
}
