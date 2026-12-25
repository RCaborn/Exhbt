import { month } from "../draw/text";
import { parseDay } from "../num";
import { holdsEnds, START, END } from "./two-ends";
import { colOf, has, kept, sayCol, squash } from "./kit";
import type { Material, Table } from "./types";
import type { Col } from "../table";

/** How finely a date is known. */
export const GRAINS = ["year", "about", "decade", "century", "month", "day"] as const;
export type Grain = (typeof GRAINS)[number];
/** A moment as a year and the part of it that had gone: 1915, 1851.337. 44 BC is -43, since there was no year nought, so that a gap over the turn is right. */
export type When = { t: number; grain: Grain };

const leap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0, BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334], long = (y: number): number => (leap(y) ? 366 : 365), into = (y: number, m: number, d: number): number => y + (BEFORE[m]! + (m > 1 && leap(y) ? 1 : 0) + d - 1) / long(y);
const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec", monthOf = (s: string): number => MONTHS.split("|").indexOf(s.slice(0, 3).toLowerCase()), PART: Record<string, number> = { early: 0.17, mid: 0.5, middle: 0.5, late: 0.83 };
const ABOUT = /^(?:c|ca|circa|about|around|approx(?:imately|\.)?|~|probably)\.?\s*(?=\d|ad\b|the\b)/i, ERA = /\b(?:b\.?c\.?(?:e\.?)?|a\.?d\.?|c\.?e\.?)(?![a-z])/i;
/** "1915", "c. 1450", "44 BC", "AD 43", "the 1960s", "late 14th century", "March 1918", "4 May 1851", "1851-05-04". `era` lets a bare "43" be a year, where the column says elsewhere that it counts from AD 1. */
export function whenIn(raw: string, era = false): When | null {
  let s = squash(raw).replace(/[\u2212\u2013](?=\d)/, "-").replace(/\.$/, (d) => (/[A-Za-z]\.[A-Za-z]\.$/.test(raw.trim()) ? d : "")); if (!s) return null; const about = ABOUT.test(s) || /\d\s?\?$/.test(s); s = s.replace(ABOUT, "").replace(/\s?\?$/, "").replace(/^the\s/i, ""); let m: RegExpExecArray | null;
  if ((m = /^(?:(early|mid|middle|late)[\s-]+)?(\d{1,2})(?:st|nd|rd|th)[\s-]?(?:century|cent\.?|c\.?)(?:\s*(b\.?c\.?(?:e\.?)?|a\.?d\.?|c\.?e\.?))?$/i.exec(s))) { const n = Number(m[2]), part = PART[(m[1] ?? "mid").toLowerCase()]!; return n < 1 || n > 21 ? null : { t: /^b/i.test(m[3] ?? "") ? 1 - n * 100 + 100 * part : (n - 1) * 100 + 1 + 99 * part, grain: "century" }; }
  if ((m = /^(?:(early|mid|middle|late)[\s-]+)?(\d{3}0)'?s$/i.exec(s))) return { t: Number(m[2]) + 10 * PART[(m[1] ?? "mid").toLowerCase()]!, grain: "decade" };
  if ((m = /^(?:a\.?d\.?|c\.?e\.?)\s*(\d{1,4})$/i.exec(s))) return { t: Number(m[1]), grain: about ? "about" : "year" };
  if ((m = /^(-?)(\d{1,5})\s*(b\.?c\.?(?:e\.?)?|a\.?d\.?|c\.?e\.?)?$/i.exec(s))) { const n = Number(m[2]), bc = !!m[1] || /^b/i.test(m[3] ?? ""); return n < 1 || !m[3] && !era && (m[1] ? n < 10 : n < 1000 || n > 2100) || !bc && n > 2100 ? null : { t: bc ? 1 - n : n, grain: about ? "about" : "year" }; }
  if ((m = new RegExp(`^(${MONTHS})[a-z]*\\.?,?\\s+(-?\\d{3,4})$`, "i").exec(s))) return { t: into(Number(m[2]), monthOf(m[1]!), 15), grain: "month" };
  if ((m = /^(\d{4})[-/](0[1-9]|1[0-2])$/.exec(s))) return { t: into(Number(m[1]), Number(m[2]) - 1, 15), grain: "month" };
  if ((m = new RegExp(`^(?:[a-z]+day,?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTHS})[a-z]*\\.?,?\\s+(\\d{3,4})$`, "i").exec(s))) return { t: into(Number(m[3]), monthOf(m[2]!), Number(m[1])), grain: "day" };
  if ((m = new RegExp(`^(${MONTHS})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{3,4})$`, "i").exec(s))) return { t: into(Number(m[3]), monthOf(m[1]!), Number(m[2])), grain: "day" };
  const d = parseDay(s); return d ? { t: ofDay(d.d), grain: d.grain === "year" ? "year" : d.grain === "month" ? "month" : "day" } : null;
}
const ofDay = (d: number): number => { const x = new Date(Math.floor(d) * 864e5); return into(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()); };
/** The day and month of a moment kept as a year and its part. */
function dayIn(t: number): { y: number; m: number; d: number } { const y = Math.floor(t + 1e-6); let k = Math.round((t - y) * long(y)); let m = 11; while (m > 0 && BEFORE[m]! + (m > 1 && leap(y) ? 1 : 0) > k) m--; k -= BEFORE[m]! + (m > 1 && leap(y) ? 1 : 0); return { y, m, d: k + 1 }; }
export const yearOf = (t: number, eras: boolean): string => { const y = Math.floor(t + 1e-6); return y <= 0 ? `${1 - y} BC` : eras && y < 1000 ? `AD ${y}` : String(y); };
const nth = (n: number): string => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
/** A date as finely as it is known: "1915", "c. 1450", "1960s", "14th century", "Mar 1918", "4 May 1851", and "4 May" where every one is in the same year. */
export function sayWhen(t: number, grain: Grain, o: { eras: boolean; oneYear?: boolean }): string {
  if (grain === "year") return yearOf(t, o.eras); if (grain === "about") return `c. ${yearOf(t, o.eras)}`; if (grain === "decade") return `${Math.floor(t / 10) * 10}s`; if (grain === "century") return t < 1 ? `${nth(Math.ceil((1 - t) / 100))} century BC` : `${nth(Math.ceil(t / 100))} century`;
  const q = dayIn(t); return `${grain === "day" ? `${q.d} ` : ""}${month(q.m)}${o.oneYear ? "" : ` ${yearOf(q.y, o.eras)}`}`;
}

export type Dated = { when: Col; name: Col; side?: Col; rows: { i: number; w: When }[]; gone: string[] };
const NAME = /\b(?:events?|acts?|laws?|legislation|milestones?|battles?|treat(?:y|ies)|wars?|reforms?|strikes?|eruptions?|earthquakes?|floods?|disasters?|inventions?|discover(?:y|ies)|exhibitions?|productions?|performances?|releases?|rulings?|incidents?|attacks?|elections?|invasions?|revolts?|rebellions?|riots?|outbreaks?|epidemics?|crises|crisis|buildings?|bridges?|patents?|works?|paintings?|novels?|films?|albums?|missions?|launches?|what happened|happening|description|titles?|names?)\b/i;
const EVENT = /\b(?:timelines?|time line|chronolog\w*|events?|milestones?|Acts?|treat(?:y|ies)|battles?|reforms?|revolts?|riots?|eruptions?|disasters?|inventions?|outbreaks?|rulings?|invasions?|landmarks?|turning points?)\b/, SPREAD = /\b(?:gaps?|years? (?:with(?:out)?|between|later|after|apart|went by|passed)|since|direction|cluster\w*|within|longest|every|all (?:\w+ )?from|swing\w*|sequence|in a row|came (?:before|after|first))\b/i;
const wrote = (m: Material): string => m.wrote ?? m.text, CITE = /\bet al\b|\(\d{4}\)|^[A-Z][a-z]+,? (?:and|&) [A-Z][a-z]+,? (?:19|20)\d\d/;
const textual = (c: Col, rows: readonly number[]): boolean => { const v = rows.map((i) => squash(c.raw[i] ?? "")).filter(Boolean); return v.length >= rows.length * 0.95 && v.filter((s) => /[a-z]{3}/i.test(s)).length >= v.length * 0.9; };

/** Things that happened on a date each: a column of dates that isn't a clock of readings, a column that says what happened, and maybe one that sorts them into two. */
export function datedIn(t: Table, m: Material): Dated | null {
  const rows = kept(t); if (rows.length < 4 || rows.length > 600 || holdsEnds(t.cols)) return null; const era = t.cols.map((c) => c.raw.some((r) => ERA.test(r) && /\d/.test(r)));
  const at = t.cols.map((c, k) => { if (c.made) return null; const ws = rows.map((i) => ({ i, w: whenIn(c.raw[i] ?? "", era[k]!) })), ok = ws.filter((q): q is { i: number; w: When } => !!q.w); return ok.length >= Math.max(4, rows.length * 0.85) && new Set(ok.map((q) => q.w.t)).size >= Math.max(3, ok.length * 0.3) ? { c, ok } : null; }).filter((q) => !!q);
  const first = at.find((q) => /\b(?:year|date|when)\b/i.test(q.c.name.replace(/_/g, " "))) ?? at[0]; if (!first || at.length > 1 && at.some((q) => START.test(q.c.name)) && at.some((q) => END.test(q.c.name))) return null; const { c: when, ok } = first;
  const words = t.cols.filter((c) => !c.made && c !== when && textual(c, rows)), many = (c: Col) => new Set(rows.map((i) => squash(c.raw[i] ?? "").toLowerCase())).size, name = words.filter((c) => many(c) >= Math.max(3, rows.length * 0.55) && rows.reduce((a, i) => a + (c.raw[i] ?? "").length, 0) / rows.length <= 90).sort((a, b) => Number(NAME.test(b.name.replace(/_/g, " "))) - Number(NAME.test(a.name.replace(/_/g, " "))))[0]; if (!name) return null; if (rows.filter((i) => CITE.test(name.raw[i]!)).length > rows.length * 0.3) return null;
  // Readings kept on dates have more columns of numbers than words, and one a day or one a month.
  const nums = t.cols.filter((c) => !c.made && c !== when && c.num && c.type === "number"), T = ok.map((q) => q.w.t).sort((a, b) => a - b), step = T.slice(1).map((v, k) => v - T[k]!), even = step.length > 5 && Math.max(...step) - Math.min(...step) < Math.max(...step) * 0.15; if (even || nums.length > 2 || step.every((d) => d < 1e-9)) return null;
  const text = wrote(m), years = [...new Set(ok.map((q) => sayWhen(q.w.t, q.w.grain === "day" || q.w.grain === "month" ? "year" : q.w.grain, { eras: false })))], told = years.filter((y) => new RegExp(`(?<!\\d)${y.replace(/^c\. /, "")}(?!\\d)`).test(text)).length, file = `${t.from.file} ${t.caption ?? ""}`.replace(/[_.-]/g, " "), about = NAME.test(name.name.replace(/_/g, " ")) && EVENT.test(text) || EVENT.test(file) || /\btimeline\b/i.test(text); if (told < Math.min(2, years.length) || !(about || SPREAD.test(text) && !nums.length && NAME.test(name.name.replace(/_/g, " ")))) return null;
  if (nums.length && !EVENT.test(text)) return null;
  const sides = t.cols.filter((c) => !c.made && c !== when && c !== name && c.levels && c.lv && c.levels.length === 2 && rows.every((i) => c.lv![i]! >= 0)), low = text.toLowerCase(), side = sides.sort((a, b) => score(b) - score(a))[0]; function score(c: Col): number { return c.levels!.filter((l) => low.includes(l.toLowerCase())).length + sayCol(t, c.name).toLowerCase().split(/\s+/).filter((w) => w.length > 3 && low.includes(w)).length; }
  const gone = rows.filter((i) => !ok.some((q) => q.i === i)).map((i) => `${squash(name.raw[i] ?? "")} (${squash(when.raw[i] ?? "") || "no date"})`); return { when, name, ...(side ? { side } : {}), rows: ok.sort((a, b) => a.w.t - b.w.t || a.i - b.i), gone };
}

const HOW = /^(?:more|less|higher|lower|greater|fewer|stronger|weaker|better|worse|new|no|positive|negative|increased|decreased)$/i, NOT = /^(?:n|no|false|0)$/i, YES = /^(?:y|yes|true|1)$/i;
/** The words for one of the two sorts: "more protection" from a cell that says "More" under "protection for tenants", and the heading itself for a yes. */
export function sideSaid(level: string, heading: string): string {
  const h = squash(heading.replace(/_/g, " ").replace(/\?$/, "")).replace(/\s*\(.*\)$/, ""), low = /^[A-Z][a-z]/.test(h) ? h.charAt(0).toLowerCase() + h.slice(1) : h, noun = low.replace(/ (?:for|of|to|in|on|from) .+$/, ""); if (HOW.test(level) && !NOT.test(level) && noun.split(" ").length < 4) return `${level.toLowerCase()} ${noun}`; if (YES.test(level)) return low; if (NOT.test(level)) return `not ${low}`; return level;
}
export const heading = (t: Table, c: Col): string => sayCol(t, c.name);
void colOf; void has;
