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
export const middle = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b),
    k = s.length >> 1;
  return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
};
export const round = (v: number, dp: number): number => Math.round(v * 10 ** dp) / 10 ** dp;
/** Whether the write-up prints a number, at the places it prints it to: 3.31 where it says 3.3. A lone digit agrees with too much. */
export const printed = (m: Material, v: number, unit?: string): boolean =>
  saysOf(m).some((w) => (w.dp > 0 || Math.abs(w.v) >= 10) && agrees(v, w) && (!unit || !w.unit || short(w.unit) === short(unit)));
const short = (u: string): string =>
  normaliseUnit(u)
    .replace(/^min(?:ute)?s?$/i, "min")
    .replace(/^sec(?:ond)?s?$/i, "s")
    .replace(/^h(?:ou)?rs?$/i, "h");
/** A heading as people write one, with its unit in brackets: "distance_from_centre_km" is "Distance from centre (km)", and "rate_mOD_per_min" is "Rate (mOD/min)". */
export function heading(c: Col, t?: Table, m?: Material): string {
  const per = /^(.{3,}?)[\s_]+([A-Za-z\u00b5%]{1,5})[\s_]per[\s_]([A-Za-z]{1,6})$/.exec(c.name.trim()),
    bareName = per ? wordsIn(per[1]!) : wordsIn(c.name.replace(/\(([^)]*)\)\s*$/, "")).replace(/^temp$/i, "Temperature"),
    u = per
      ? `${per[2]}/${per[3]}`
      : (c.unit ?? headingUnit(c.name)?.unit ?? (/^temp/i.test(bareName) && /\(\s*\u00b0?\s*c\s*\)|[_\s]c$/i.test(c.name) ? "\u00b0C" : undefined));
  const n = u && !per ? bareName.replace(new RegExp(`\\s+${u.replace(/[^A-Za-z0-9]/g, "\\$&")}$`, "i"), "") : bareName,
    code = t && m && /^\S{2,6}$/.test(n) && /[A-Z]/.test(n) ? spelled(n, t, m) : null,
    name = code ? `${code}, ${n}` : n;
  return `${/^[a-z]+(?:[\s,-]|$)/.test(name) && !/^[a-z]-[a-z]{5}/.test(name) /* p-cresol, m-xylene */ ? name.charAt(0).toUpperCase() + name.slice(1) : name}${u ? ` (${u})` : ""}`;
}
/** The unit or the name the lines over a file give its numbers: "Values, % of label claim released", "change in systolic BP (mmHg)". */
export function overSays(t: Table): { name?: string; unit?: string } {
  for (const l of [...(t.over ?? []), t.caption ?? ""]) {
    const q = /^\W*(?:values?|readings?|measure(?:ment)?s?|units?|numbers|cells|data)\s*(?:are|is|=|:|,|\t)+\s*(.{2,60})$/i.exec(squash(l));
    if (q) {
      const s = q[1]!.replace(/\s*\([^)]*\)\s*$/, ""),
        first = s.split(/\s+/)[0]!;
      return isUnit(first)
        ? {
            unit: normaliseUnit(first),
            ...(s.length > first.length
              ? {
                  name: s
                    .slice(first.length)
                    .trim()
                    .replace(/^of\s+/, ""),
                }
              : {}),
          }
        : { name: s };
    }
  }
  for (const l of [...(t.over ?? []), t.caption ?? ""]) {
    const q = /\(([^()]{1,14})\)/.exec(l);
    if (q && isUnit(q[1]!.trim())) return { unit: normaliseUnit(q[1]!.trim()) };
  }
  return {};
}
/** The longer words of a column, each of which has to be met for two columns to be about one thing. */
export const tokens = (s: string): string[] =>
  wordsIn(s)
    .toLowerCase()
    .split(/[\s/,.-]+/)
    .filter(Boolean);
/** What a short code stands for, where the file's own lines or the write-up say so: "FP = force plate (flight time)", "a force plate (FP)". */
export function spelled(code: string, t: Table, m: Material): string | null {
  const c = code.replace(/[^\w]/g, "\\$&"),
    over = (t.over ?? []).join("\n"),
    q =
      new RegExp(`(?:^|[\\s,;(])${c}\\s*(?:=|:|means|stands for|is)\\s*(?:an? |the )?([a-z][^,;=(.\\n]{2,40}?)\\s*(?=[,;(.\\n]|$)`, "i").exec(over) ??
      new RegExp(`(?:^|[\\s,;(])${c}\\s*(?:=|means|stands for)\\s*(?:an? |the )?([a-z][^,;=(.\\n]{2,40}?)\\s*(?=[,;(.)\\n]|$)`, "i").exec(text(m));
  if (q) return q[1]!.trim();
  const b = new RegExp(`((?:[a-z][\\w-]*\\s){1,4})\\(${c}\\)`, "i").exec(text(m));
  if (!b) return null;
  const w = b[1]!.trim().split(/\s+/),
    k = code.length;
  return (
    (w
      .slice(-k)
      .map((x) => x[0]!.toLowerCase())
      .join("") === code.toLowerCase()
      ? w.slice(-k)
      : w.slice(-2).filter((x) => !/^(?:the|an?|of|and|with|using|by|on)$/i.test(x))
    ).join(" ") || null
  );
}
const GONE =
  /\b(?:left|leave|leaving) (?:it|this|that|them|these|one)?\s?out\b|\b(?:exclud|discard|remov|ignor|omit)\w*\b|\b(?:not|n['\u2019]t) (?:use|include|count|trust)/i;
/** The rows a picture may use, and what the write-up says it left out of them: "Well B5 read low. I think there was a bubble, so I left it out." */
export function usable(t: Table, m: Material): { rows: number[]; note: string[] } {
  const rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] !== 0),
    gone = new Map<number, string>();
  for (const c of t.cols) {
    if (c.made || new Set(c.raw).size !== c.raw.length || !/^(?=.*[A-Za-z])(?=.*\d)\S{2,8}$/.test(c.raw[0] ?? "")) continue;
    for (const i of rows) {
      const r = c.raw[i]!;
      if (r.length < 2) continue;
      const re = new RegExp(`(?:^|[^\\w])${r.replace(/[^\w]/g, "\\$&")}(?![\\w])`),
        k = m.sentences.findIndex((q) => re.test(q.text));
      if (
        k >= 0 &&
        [k, k + 1].some((j) => m.sentences[j] && GONE.test(m.sentences[j]!.text) && (j === k || /\b(?:it|this|that)\b/i.test(m.sentences[j]!.text)))
      )
        gone.set(i, `${wordsIn(c.name).replace(/^./, (q) => q.toUpperCase())} ${r}`);
    }
  }
  if (gone.size > rows.length * 0.1 + 1) gone.clear();
  return {
    rows: rows.filter((i) => !gone.has(i)),
    note: gone.size ? [`${[...gone.values()].join(" and ")} ${gone.size > 1 ? "are" : "is"} left out, as in the write-up.`] : [],
  };
}
/** The two ends of a scale the file or the write-up names, with what each means: "5 = no change, 1 = severe". */
export function endsOf(t: Table, m: Material): { from: number; to: number; low: string; high: string } | null {
  for (const l of [...(t.over ?? []), ...m.sentences.map((s) => s.text)]) {
    const q = [
      ...l.matchAll(
        /(?<![\d.-])(\d{1,2})\s*(?:=|means|meant|being|is|was|for)\s+((?:an? |the )?[a-z][a-z -]{2,24}?)(?=\s*(?:[,;.()]|$|\band\b|\bto\b|\bup\b))/gi,
      ),
    ]
      .map((r) => ({ v: Number(r[1]), w: r[2]!.trim() }))
      .sort((a, b) => a.v - b.v);
    const a = q[0],
      b = q.at(-1);
    if (a && b && b.v - a.v >= 2 && b.v <= 10) return { from: a.v, to: b.v, low: a.w, high: b.w };
  }
  return null;
}
