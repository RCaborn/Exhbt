import type { Fact } from "../recipe";
import { r1 } from "./marks";
import type { Box } from "./place";
import { LEAD, type Graph, type Layer, type Line, type Scene, type Shade } from "./scene";
import { match } from "./slice";
import { wrap, type Weight } from "./text";

/** What the small tables' drawings share: sizes, upright lines that break for words, a name at the head of a line, and words under the graph. */
export type Pt = [number, number];
export const short = (t: string) => t.replace(/,(?!\d).*$/, "").replace(/\s*\([^)]*\)\s*$/, "").trim();
export const cap = (t: string) => (/^[a-z][A-Z]/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1));
/** A mark's radius, the size of a number picked out, and the clear space between a mark and its number. */
export const R = (s: Scene) => (s.look.dot / 2) * (s.phone ? 4.4 : 5);
export const BIG = (s: Scene) => (s.phone ? 21 : 25);
export const GAP = 8;
/** Nothing is written closer than this to the right edge. */
export const EDGE = 4;
export const path = (p: readonly Pt[]) => p.map(([a, b], i) => `${i ? "L" : "M"}${r1(a)} ${r1(b)}`).join("");
/** Keeps words off a line. */
export const held = (s: Scene, a: Pt, b: Pt, guide = false) => s.room.line(a, b, 2, guide);

/** The rows a fact names. For a difference, the second row of the two is the one it is about, so it comes last. */
export function rowsOf(g: Graph, f?: Fact): number[][] {
  if (!f) return [];
  const of = (q?: Fact) => { const m = q?.where ? match(g.data, q.where) : null; return m && !m.every(Boolean) ? m.flatMap((v, i) => (v ? [i] : [])) : []; };
  if (f.kind === "past") return [of(g.fact(f.parts?.[0]) ?? undefined)];
  return f.parts?.length === 2 ? f.parts.map((id) => of(g.fact(id))) : [of(f)];
}
export const ends = (f?: Fact) => !!f && ["diff", "ratio", "percent"].includes(f.kind) && f.parts?.length === 2;
/** Whether a fact is the smallest, the largest or one row's own value, so that exactly one row is it. */
export function topRow(g: Graph, f: Fact | undefined, V: (number | null)[]): number {
  const q = f?.kind === "past" ? g.fact(f.parts?.[0]) : f; if (!q || !["min", "max", "value"].includes(q.kind)) return -1;
  const m = q.where ? match(g.data, q.where) : null; let k = -1;
  V.forEach((v, i) => { if (v !== null && (!m || m[i]) && Math.abs(v - q.value) < 1e-6 * Math.max(1, Math.abs(v))) k = k < 0 ? i : k; });
  return k;
}

/** An upright line, broken wherever words lie across it, so it is drawn after they are written. */
export function upright(s: Scene, layer: Layer, px: number, from: number, to: number, cls: string): void {
  const words = s.room.held.filter((b) => b.kind === "label" && px > b.x - 3 && px < b.x + b.w + 3 && b.y < to && b.y + b.h > from).sort((a, b) => a.y - b.y);
  let d = "", y = from; for (const b of words) { if (b.y - 1 > y + 5) d += `M${r1(px)} ${r1(y)}V${r1(b.y - 1)}`; y = Math.max(y, b.y + b.h + 1); }
  if (y < to - (words.length ? 13 : 4)) d += `M${r1(px)} ${r1(y)}V${r1(to)}`; if (d) s.line(layer, d, cls);
}
/** A level line behind a row, broken wherever words or a dot lie on it, with no crumbs left between a dot and its number. */
export function level(s: Scene, layer: Layer, y: number, from: number, to: number, cls: string): void {
  const on = s.room.held.filter((b) => b.kind !== "line" && y > b.y + 2 && y < b.y + b.h - 2 && b.x < to && b.x + b.w > from).sort((a, b) => a.x - b.x), CRUMB = 13;
  let d = "", x = from; for (const b of on) { const gap = b.kind === "mark" ? 0 : 5; if (b.x - gap > x + (d || x > from ? CRUMB : 5)) d += `M${r1(x)} ${r1(y)}H${r1(b.x - gap)}`; x = Math.max(x, b.x + b.w + gap); }
  if (to > x + (x > from ? CRUMB : 4)) d += `M${r1(x)} ${r1(y)}H${r1(to)}`; if (d) s.line(layer, d, cls);
}
/** A name in at most `n` rows of words. What doesn't fit ends in "…", and the whole name is one press away. */
export function fitRows(s: Scene, text: string, max: number, weight: Weight, n = 2): string[] {
  const l = wrap(text, max, s.tag, weight, s.m), wide = (t: string) => s.m(t, s.tag, weight) > max; if (l.length <= n && !l.some(wide)) return l;
  const out: string[] = [""]; let cut = false;
  for (const w of text.trim().split(/\s+/)) { const t = `${out.at(-1)} ${w}`.trim(); if (!wide(t)) out[out.length - 1] = t; else if (out.length < n && out.at(-1)) out.push(w); else { cut = true; if (!out.at(-1)) out[out.length - 1] = w; else if (out.length < n) out.push(w); break; } }
  const last = out.length - 1; if (cut || wide(out[last]!)) { let t = out[last]!; while (t.length > 1 && wide(`${t}\u2026`)) t = /\s\S+$/.test(t) && t.length > 12 ? t.replace(/\s\S+$/, "") : t.slice(0, -1); out[last] = `${t.replace(/[,;:\s(]+$/, "")}\u2026`; }
  return out;
}
/** What each shade is, said once over the rows. */
export function keyed(s: Scene, key: [Shade, string][], tail: string | undefined, y: number, rad: number): number {
  const h = s.tag * LEAD; let x = 0, line = y;
  for (const [shade, t] of key) {
    const max = s.w - EDGE - 2 * rad - 8, w = 2 * rad + 8 + s.m(t, s.tag, "b") + 1; if (x && x + w > s.w - EDGE) { x = 0; line += h + 4; }
    const l = fitRows(s, t, max, "b"); s.marks("groups", shade as "soft" | "strong", [[x + rad + 1, line + h / 2]], rad); s.write("groups", l.map((text) => ({ text, weight: "b" as const })), x + 2 * rad + 8, line); line += (l.length - 1) * h; x += w + 21;
  }
  if (tail) { const w = s.m(tail, s.tag, "r") + 1; if (x && x + w > s.w - EDGE) { x = 0; line += h + 2; } s.write("groups", [{ text: tail, tone: "muted" }], x, line); }
  return line + h;
}
/** Where the name of an upright line goes: beside its head on the side with room, in as few rows as that takes, or over its head where neither side has any. */
export function flag(s: Scene, text: string, px: number, left = 0): { lines: Line[]; x: number; anchor: "start" | "end"; h: number; over: boolean } {
  const z = s.tag, gap = 7, right = s.w - EDGE - px - gap, back = px - gap - left, w = s.m(text, z, "r") + 1, fits = (max: number) => { const l = wrap(text, Math.max(20, max), z, "r", s.m); return { l, ok: l.every((t) => s.m(t, z, "r") + 1 <= max) }; };
  const side = w <= right ? 1 : w <= back ? -1 : right >= back ? 1 : -1, one = fits(side > 0 ? right : back), lay = (l: string[]) => l.map((t) => ({ text: t }));
  if (one.ok && one.l.length <= 3) return { lines: lay(one.l), x: side > 0 ? px + gap : px - gap, anchor: side > 0 ? "start" : "end", h: one.l.length * z * LEAD, over: false };
  const l = wrap(text, s.w - left - EDGE, z, "r", s.m), wide = Math.max(...l.map((t) => s.m(t, z, "r"))) + 1; return { lines: lay(l), x: Math.max(left, Math.min(s.w - EDGE - wide, px - wide / 2)), anchor: "start", h: l.length * z * LEAD, over: true };
}
/** Words under the graph, inside the picture, so each width carries its own. */
export function under(s: Scene, text: string): void {
  if (!s.words || !text) return; const lines = wrap(text, s.w - EDGE, s.tag, "r", s.m); s.write("finding", lines.map((t) => ({ text: t })), 0, s.h + 12); s.h += 14 + lines.length * s.tag * LEAD;
}

/** A few words beside a number, their last line level with its foot: to its right if they fit there, or to its left, in as few rows as that takes. Null when neither side has room. */
export function flank(s: Scene, num: Box, size: number, text: string, left: number, right: number, most = 3): Box | null {
  if (!s.words || !text) return null; const foot = num.y + size * 0.97, gap = 8;
  for (const [n, side] of [[1, 1], [2, 1], [1, -1], [2, -1], [3, 1], [3, -1]] as const) {
    const room = Math.min(n === 1 ? 460 : 300, side > 0 ? right - num.x - num.w - gap : num.x - gap - left); if (n > most || room < 56) continue;
    const l = wrap(text, room, s.tag, "r", s.m); if (l.length > n || l.some((t) => s.m(t, s.tag, "r") > room)) continue;
    const lines = l.map((t) => ({ text: t })), z = s.size(lines), b = { x: side > 0 ? num.x + num.w + gap : num.x - gap - z.w, y: foot - s.tag * 0.97 - (l.length - 1) * s.tag * LEAD, w: z.w, h: z.h };
    if (b.y < 0 || !s.room.free(b, 4, 2) || s.room.under({ x: b.x, y: b.y + 2, w: b.w, h: b.h - 6 })) continue;
    return s.write("finding", lines, side > 0 ? b.x : num.x - gap, b.y, side > 0 ? "start" : "end", { halo: true });
  }
  return null;
}

/**
 * The note without the number that is printed large right beside it: "Roundest stretch, 0.66 at the far end" beside 0.66 is
 * "Roundest stretch at the far end". Only where the number stands between commas or at an end, so what is left reads as it was written.
 */
export function lighter(note: string, shown: string): string {
  const n = /\d[\d,]*(?:\.\d+)?/.exec(shown)?.[0]; if (!n) return note;
  const N = `(?:about |just )?[-\u2212£$€<>~]?${n.replace(/\./g, "\\.")}\\+?(?:\\s?(?:%|°[CF]?|[A-Za-zµΩ][A-Za-zµΩ/²³⁻¹·]{0,7}(?=[\\s,;.]|$)))??`, cut = [
    [new RegExp(`^(.*\\S), ${N}(?= (?:at|in|on|for|with|after|before|by|from|when|near|over|under)\\b)`), "$1"], [new RegExp(`: ${N}, `), ": "], [new RegExp(`^${N}, `), ""], [new RegExp(`^${N} (?=(?:after|at|on|when|with|before|near)\\s+(?!\\d))`), ""], [new RegExp(`, ${N}, (?=[a-z])`), " "], [new RegExp(`, (?:rated |at |with )?${N}$`), ""], [new RegExp(`: ${N}(?: an? [a-z]+)?$`), ""],
  ] as const;
  for (const [re, to] of cut) { const t = note.replace(re, to).trim(); if (t !== note && t.split(/\s+/).length > 1 && !/[,:;]$/.test(t)) return cap(t); } return note;
}
/** Words that say nothing alone, so a note made of these and of what the page has already is said twice. */
const SMALL = new Set("a an the of at in on to by with for from and but or than as it its is was were are still only just after before under over above below past all each every both here there this that now then when per up down out not no".split(" "));
/** A note whose every number and every word is on the page already: in the title, on a scale, at the limit, or in a row's own name or number. */
export function saidTwice(g: Graph): boolean {
  const r = g.r, n = g.note(); if (!n || n.chance || !r.small) return false;
  const bare = (t: string) => t.toLowerCase().replace(/['\u2019]s\b/g, "").replace(/(?<=\d),(?=\d{3})/g, ""), split = (t: string) => bare(t).match(/\d+(?:\.\d+)?|[a-z]+/g) ?? [], root = (w: string) => w.replace(/(?:ies|es|s)$/, ""), cells = [r.x, ...r.y].flatMap((c) => (c ? Array.from({ length: g.n }, (_, i) => g.print(c, i)) : []));
  const page = new Set(split([g.words(r.title), ...[r.x, ...r.y, r.by].map((c) => g.name(c)), r.names.scale ?? "", g.limit(), ...(g.col(r.by)?.levels ?? []), ...cells].join(" ")).map(root)), unit1 = new Set(r.y.map((c) => g.col(c)?.unit?.toLowerCase()));
  return split(`${n.big ?? ""} ${n.text}`).every((w) => SMALL.has(w) || unit1.has(w) || page.has(root(w)));
}
/** The note as plain words: its number, what it says, and the caution about chance. */
export function noteWords(g: Graph): string { const n = g.brief && saidTwice(g) ? null : g.note(); return n ? [[n.big, n.text].filter(Boolean).join(" "), n.chance].filter(Boolean).join(". ") : ""; }
const LEADS = /^(?:a|all|also|an|after|ahead|almost|around|at|back|before|below|behind|best|biggest|both|brightest|by|clear|closest|cool|down|each|every|faintest|far|fell|first|from|hardly|highest|in|it|its|just|largest|last|least|longest|lowest|middle|more|most|nearest|nearly|no|none|not|now|on|one|only|over|past|quickest|rose|same|second|shortest|slowest|smallest|still|the|their|then|these|this|two|under|up|well|with|within|worst|above|half|three|four|five|six)$/i;
/** A note that couldn't stand by its point says whose it is: "Reading room: rose from 1.4% to 3.2%". One that names it already stays as it is. */
export function fronted(name: string, note: string): string {
  const key = name.toLowerCase().split(/[^a-z0-9%.]+/).filter((w) => w.length > 3 || /\d/.test(w)), low = note.toLowerCase(); if (!name || !note || low.includes(name.toLowerCase()) || key.some((w) => new RegExp(`(?<![a-z0-9.])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`).test(low))) return note;
  const first = note.split(/[\s,]/)[0]!, soft = LEADS.test(first) || /^[A-Z][a-z]+(?:est|ed|ing)$/.test(first); return `${name}${/[:.]\s/.test(note) ? "." : ":"} ${/[:.]\s/.test(note) || !soft ? note : note.charAt(0).toLowerCase() + note.slice(1)}`;
}

/** What a blank cell is missing: a reading where something was measured, a figure where it was counted or worked out. The unit is the column's own, or the one its name ends with ("Nitrate, mg/l as N"). */
const MEASURED = /^(?:°[CF]?|[µumcdkMG]?(?:m|g|l|s|A|V|W|N|J|Pa|Hz|T|F|H|Wh|eV)|min|h|hrs?|hours?|secs?|seconds?|minutes?|mins|mmHg|dB|ohms?|Ω|lux|pH|ppm|ppb|knots?|mph|rpm|bpm|kcal|N\/mm²|mol)(?=$|[\s\/²³·⁻])/;
export const missing = (u?: string, name = "") => (MEASURED.test((u ?? "").trim()) || MEASURED.test((/(?:,\s*|\()([^,()]+)\)?$/.exec(name)?.[1] ?? "").trim()) ? "reading" : "figure");
const FULL: Record<string, string> = { jan: "January", feb: "February", mar: "March", apr: "April", may: "May", jun: "June", june: "June", jul: "July", july: "July", aug: "August", sep: "September", sept: "September", oct: "October", nov: "November", dec: "December", mon: "Monday", tue: "Tuesday", tues: "Tuesday", wed: "Wednesday", thu: "Thursday", thur: "Thursday", thurs: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
/** A step along the bottom as a sentence says it: "in February", "on Monday", "in week 5", "at 40 °C". */
export function whenSaid(step: string, name: string, u?: string): string {
  const t = step.trim(), full = FULL[t.toLowerCase()] ?? t, unit = u && !t.includes(u) ? `${t}${/^[%°]/.test(u) && u !== "°C" ? "" : " "}${u}` : t;
  if (/^(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day$/.test(full) || /^\d{1,2} [A-Z][a-z]{2,}/.test(t)) return `on ${full}`;
  if (/^(?:January|February|March|April|May|June|July|August|September|October|November|December)$/.test(full) || /^(?:[A-Z][a-z]+ )?(?:1[4-9]|20)\d\d(?:[/-]\d\d)?$|^(?:FY|Q\d)\s?\d*|^(?:spring|summer|autumn|winter)/i.test(t)) return `in ${full}`;
  if (/^(?:week|month|year|term|lesson|chapter|session|round|phase|stage)s?\b/i.test(t)) return `in ${t.charAt(0).toLowerCase()}${t.slice(1)}`; if (/^days?\b/i.test(t)) return `on ${t.charAt(0).toLowerCase()}${t.slice(1)}`;
  const n = short(name).toLowerCase(), one = /^(week|month|year|term|day|hour|minute|session|visit|lesson|round|run|trial|lap)\b/.exec(n)?.[1]; if (one && /^\d+$/.test(t)) return `${one === "day" ? "on" : /week|month|year|term|session|lesson|round/.test(one) ? "in" : "at"} ${one} ${t}`;
  return /^[-\u2212]?[\d.]/.test(t) ? `at ${unit}` : `for ${full}`;
}
export const listed = (t: readonly string[]) => (t.length < 2 ? t[0] ?? "" : `${t.slice(0, -1).join(", ")} and ${t.at(-1)}`);
export type { Box };
