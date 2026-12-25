import { headingUnit, isUnit, normaliseUnit, plainName, squash } from "../num";
import { saysOf, agrees } from "../forms/curve/shared";
import { has, type Col, type Table } from "../table";
import type { Material } from "../read-all";

/** What the readings of recast/ share. */
export const own = (m: Material): Table[] => m.tables.filter((t) => !t.made && !t.turned && !t.recast && t.n >= 2);
/** A column's value in a row, or null for a gap. A row the person has ruled out has none. */
export const at = (t: Table, c: Col, i: number): number | null => (t.keep[i] !== 0 && c.num && has(c, i) ? c.num[i]! : null);
export const wordsIn = (s: string): string => squash(plainName(s).replace(/[_()[\]]+/g, " "));
export const text = (m: Material): string => m.wrote ?? m.text;
export const mean = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / (v.length || 1);
export const middle = (v: readonly number[]): number => { const s = [...v].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2; };
export const round = (v: number, dp: number): number => Math.round(v * 10 ** dp) / 10 ** dp;
/** Whether the write-up prints a number, at the places it prints it to: 3.31 where it says 3.3. A lone digit agrees with too much. */
export const printed = (m: Material, v: number, unit?: string): boolean => saysOf(m).some((w) => (w.dp > 0 || Math.abs(w.v) >= 10) && agrees(v, w) && (!unit || !w.unit || normaliseUnit(w.unit) === normaliseUnit(unit)));
/** A heading as people write one, with its unit in brackets: "distance_from_centre_km" is "Distance from centre (km)". */
export function heading(c: Col): string {
  const n = wordsIn(c.name.replace(/\(([^)]*)\)\s*$/, "")).replace(/^temp$/i, "Temperature"), u = c.unit ?? headingUnit(c.name)?.unit ?? (/^temp/i.test(n) && /\(\s*°?\s*c\s*\)|[_\s]c$/i.test(c.name) ? "°C" : undefined), bare = u ? n.replace(new RegExp(`\\s+${u.replace(/[^A-Za-z0-9]/g, "\\$&")}$`, "i"), "") : n;
  return `${bare.charAt(0).toUpperCase()}${bare.slice(1)}${u ? ` (${u})` : ""}`;
}
/** The unit or the name the lines over a file give its numbers: "Values, % of label claim released", "change in systolic BP (mmHg)". */
export function overSays(t: Table): { name?: string; unit?: string } {
  for (const l of [...(t.over ?? []), t.caption ?? ""]) { const q = /^\W*(?:values?|readings?|measure(?:ment)?s?|units?|numbers|cells|data)\s*(?:are|is|=|:|,|\t)+\s*(.{2,60})$/i.exec(squash(l)); if (q) { const s = q[1]!.replace(/\s*\([^)]*\)\s*$/, ""), first = s.split(/\s+/)[0]!; return isUnit(first) ? { unit: normaliseUnit(first), ...(s.length > first.length ? { name: s.slice(first.length).trim().replace(/^of\s+/, "") } : {}) } : { name: s }; } }
  for (const l of [...(t.over ?? []), t.caption ?? ""]) { const q = /\(([^()]{1,14})\)/.exec(l); if (q && isUnit(q[1]!.trim())) return { unit: normaliseUnit(q[1]!.trim()) }; }
  return {};
}
/** The longer words of a column, each of which has to be met for two columns to be about one thing. */
export const tokens = (s: string): string[] => wordsIn(s).toLowerCase().split(/[\s/,.-]+/).filter(Boolean);
/** What a short code stands for, where the file's own lines or the write-up say so: "FP = force plate (flight time)", "a force plate (FP)". */
export function spelled(code: string, t: Table, m: Material): string | null {
  const c = code.replace(/[^\w]/g, "\\$&"), over = (t.over ?? []).join("\n"), q = new RegExp(`(?:^|[\\s,;(])${c}\\s*(?:=|:|means|stands for|is)\\s*(?:an? |the )?([a-z][^,;=(.\\n]{2,40}?)\\s*(?=[,;(.\\n]|$)`, "i").exec(over) ?? new RegExp(`(?:^|[\\s,;(])${c}\\s*(?:=|means|stands for)\\s*(?:an? |the )?([a-z][^,;=(.\\n]{2,40}?)\\s*(?=[,;(.)\\n]|$)`, "i").exec(text(m)); if (q) return q[1]!.trim();
  const b = new RegExp(`((?:[a-z][\\w-]*\\s){1,4})\\(${c}\\)`, "i").exec(text(m)); if (!b) return null; const w = b[1]!.trim().split(/\s+/), k = code.length; return (w.slice(-k).map((x) => x[0]!.toLowerCase()).join("") === code.toLowerCase() ? w.slice(-k) : w.slice(-2).filter((x) => !/^(?:the|an?|of|and|with|using|by|on)$/i.test(x))).join(" ") || null;
}
