import { month } from "@/components/graphs/draw/text";
import { BEFORE, ERA, leap, long, whenIn, type Grain, type When } from "./moments";
import { holdsEnds, START, END } from "./two-ends";
import { has, kept, sayCol, squash } from "./kit";
import type { Material, Table } from "./types";
import type { Col } from "../table";

export { GRAINS, whenIn, type Grain, type When } from "./moments";
/** The day a moment fell on, counted as the reader counts them, so that the days between two of them are the calendar's own. */
export const dayOf = (t: number): number => {
  const { y, m, d } = dayIn(t);
  return Date.UTC(y, m, d) / 864e5;
};
/** The day and month of a moment kept as a year and its part. */
function dayIn(t: number): { y: number; m: number; d: number } {
  const y = Math.floor(t + 1e-6);
  let k = Math.round((t - y) * long(y));
  let m = 11;
  while (m > 0 && BEFORE[m]! + (m > 1 && leap(y) ? 1 : 0) > k) m--;
  k -= BEFORE[m]! + (m > 1 && leap(y) ? 1 : 0);
  return { y, m, d: k + 1 };
}
export const yearOf = (t: number, eras: boolean): string => {
  const y = Math.floor(t + 1e-6);
  return y <= 0 ? `${1 - y} BC` : eras && y < 1000 ? `AD ${y}` : String(y);
};
const nth = (n: number): string =>
  `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
/** A date as finely as it is known: "1915", "c. 1450", "1960s", "14th century", "Mar 1918", "4 May 1851", and "4 May" where every one is in the same year. */
export function sayWhen(t: number, grain: Grain, o: { eras: boolean; oneYear?: boolean }): string {
  if (grain === "year") return yearOf(t, o.eras);
  if (grain === "about") return `c. ${yearOf(t, o.eras)}`;
  const size = grain === "decade" ? 10 : 100,
    gone = ((((grain === "century" ? t - 1 : t) % size) + size) % size) / size,
    part = gone < 0.3 ? "early " : gone > 0.7 ? "late " : "";
  if (grain === "decade") return `${part}${Math.floor(t / 10) * 10}s`;
  if (grain === "century") return part + (t < 1 ? `${nth(Math.ceil((1 - t) / 100))} century BC` : `${nth(Math.ceil((t - 1e-9) / 100))} century`);
  const q = dayIn(t);
  return `${grain === "day" ? `${q.d} ` : ""}${month(q.m)}${o.oneYear ? "" : ` ${yearOf(q.y, o.eras)}`}`;
}

export type Dated = { when: Col; name: Col; side?: Col; rows: { i: number; w: When }[]; gone: string[] };
const NAME =
  /\b(?:events?|acts?|laws?|legislation|milestones?|battles?|treat(?:y|ies)|wars?|reforms?|strikes?|eruptions?|earthquakes?|floods?|disasters?|inventions?|discover(?:y|ies)|exhibitions?|productions?|performances?|releases?|rulings?|incidents?|attacks?|elections?|invasions?|revolts?|rebellions?|riots?|outbreaks?|epidemics?|crises|crisis|buildings?|bridges?|patents?|works?|paintings?|novels?|films?|albums?|missions?|launch(?:es)?|what happened|happening|description|titles?|names?)\b/i;
const EVENT =
    /\b(?:timelines?|time line|chronolog\w*|events?|milestones?|Acts?|treat(?:y|ies)|battles?|reforms?|revolts?|riots?|eruptions?|disasters?|inventions?|outbreaks?|rulings?|invasions?|landmarks?|turning points?)\b/,
  SPREAD =
    /\b(?:gaps?|years? (?:with(?:out)?|between|later|after|apart|went by|passed)|since|direction|cluster\w*|within|longest|every|all (?:\w+ )?from|swing\w*|sequence|in a row|came (?:before|after|first))\b/i;
const wrote = (m: Material): string => m.wrote ?? m.text,
  CITE = /\bet al\b|\(\d{4}\)|^[A-Z][a-z]+,? (?:and|&) [A-Z][a-z]+,? (?:19|20)\d\d/;
const textual = (c: Col, rows: readonly number[]): boolean => {
  const v = rows.map((i) => squash(c.raw[i] ?? "")).filter(Boolean);
  return v.length >= rows.length * 0.95 && v.filter((s) => /[a-z]{3}/i.test(s)).length >= v.length * 0.9;
};

/** Things that happened on a date each: a column of dates that isn't a clock of readings, a column that says what happened, and maybe one that sorts them into two. */
export function datedIn(t: Table, m: Material): Dated | null {
  const rows = kept(t);
  if (
    rows.length < 4 ||
    rows.length > 600 ||
    holdsEnds(
      t.cols.filter((c) => c.type !== "date"),
    ) /* the two columns of a start and an end are looked for below: "2006-03-24" is a day, and reads there as a stretch */
  )
    return null;
  const era = t.cols.map((c) => c.raw.some((r) => ERA.test(r) && /\d/.test(r)));
  const at = t.cols
    .map((c, k) => {
      if (c.made) return null;
      // "10 Jan 24" says its year in two figures. The reader has settled which of the century it is by the rest of the column.
      const read = (i: number): When | null =>
          whenIn(c.raw[i] ?? "", era[k]!) ??
          (c.type === "date" && has(c, i) ? whenIn(new Date(Math.floor(c.num![i]!) * 864e5).toISOString().slice(0, 10)) : null),
        ws = rows.map((i) => ({ i, w: read(i) })),
        ok = ws.filter((q): q is { i: number; w: When } => !!q.w);
      return ok.length >= Math.max(4, rows.length * 0.85) && new Set(ok.map((q) => q.w.t)).size >= Math.max(3, ok.length * 0.3) ? { c, ok } : null;
    })
    .filter((q) => !!q);
  const first = at.find((q) => /\b(?:year|date|when)\b/i.test(q.c.name.replace(/_/g, " "))) ?? at[0];
  if (!first || (at.length > 1 && at.some((q) => START.test(q.c.name)) && at.some((q) => END.test(q.c.name)))) return null;
  const { c: when, ok } = first;
  const words = t.cols.filter((c) => !c.made && c !== when && textual(c, rows)),
    many = (c: Col) => new Set(rows.map((i) => squash(c.raw[i] ?? "").toLowerCase())).size,
    name = words
      .filter((c) => many(c) >= Math.max(3, rows.length * 0.55) && rows.reduce((a, i) => a + (c.raw[i] ?? "").length, 0) / rows.length <= 90)
      .sort((a, b) => Number(NAME.test(b.name.replace(/_/g, " "))) - Number(NAME.test(a.name.replace(/_/g, " "))))[0];
  if (!name) return null;
  if (rows.filter((i) => CITE.test(name.raw[i]!)).length > rows.length * 0.3) return null;
  // Readings kept on dates have more columns of numbers than words, and one a day or one a month.
  const nums = t.cols.filter((c) => !c.made && c !== when && c.num && c.type === "number"),
    T = ok.map((q) => q.w.t).sort((a, b) => a - b),
    step = T.slice(1).map((v, k) => v - T[k]!),
    even = step.length > 5 && Math.max(...step) - Math.min(...step) < Math.max(...step) * 0.15;
  if (even || nums.length > 2 || step.every((d) => d < 1e-9)) return null;
  const text = wrote(m),
    years = [...new Set(ok.map((q) => sayWhen(q.w.t, q.w.grain === "day" || q.w.grain === "month" ? "year" : q.w.grain, { eras: false })))],
    days = [
      ...new Set(
        ok
          .filter((q) => q.w.grain === "day" || q.w.grain === "month")
          .map((q) => {
            const { m, d } = dayIn(q.w.t),
              M = `${month(m)}[a-z]*`;
            return q.w.grain === "day" ? `\\b(?:0?${d}(?:st|nd|rd|th)? (?:of )?${M}|${M} ${d})\\b` : `\\b${M}\\b`;
          }),
      ),
    ],
    // "What" heads a list of things that happened, and a diary's list of runs with the minutes of each as well.
    what = !nums.length && /^what$/i.test(name.name.trim()),
    told =
      years.filter((y) => new RegExp(`(?<!\\d)${y.replace(/^c\. /, "")}(?!\\d)`).test(text)).length +
      days.filter((d) => new RegExp(d, "i").test(text)).length,
    file = `${t.from.file} ${t.caption ?? ""}`.replace(/[_.-]/g, " "),
    about =
      ((what || NAME.test(name.name.replace(/_/g, " "))) && EVENT.test(text)) ||
      /\bevents?\b|\bhappen/i.test(name.name.replace(/_/g, " ")) ||
      EVENT.test(file) ||
      /\btimeline\b/i.test(text);
  if (told < (SPREAD.test(text) ? 1 : 2) || !(about || (SPREAD.test(text) && !nums.length && (what || NAME.test(name.name.replace(/_/g, " "))))))
    return null;
  if (nums.length && !EVENT.test(text) && !/\bevents?\b|\bhappen/i.test(name.name.replace(/_/g, " ")) && !EVENT.test(file)) return null;
  const sides = t.cols.filter(
      (c) =>
        !c.made &&
        c !== when &&
        c !== name &&
        c.levels &&
        c.lv &&
        c.levels.length === 2 &&
        rows.every((i) => c.lv![i]! >= 0) &&
        // Yes or no under "use?" says which rows the person kept, and sorts no events.
        (!c.levels.every((l) => /^(?:y|n|yes|no|true|false|0|1)$/i.test(l)) || worded(c)) &&
        new Set(rows.map((i) => c.lv![i])).size === 2,
    ),
    low = text.toLowerCase(),
    side = sides.sort((a, b) => score(b) - score(a))[0];
  function worded(c: Col): boolean {
    return sayCol(t, c.name)
      .toLowerCase()
      .split(/[^a-z]+/)
      .some((w) => w.length > 3 && text.toLowerCase().includes(w));
  }
  function score(c: Col): number {
    return (
      c.levels!.filter((l) => low.includes(l.toLowerCase())).length +
      sayCol(t, c.name)
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3 && low.includes(w)).length
    );
  }
  const gone = rows.filter((i) => !ok.some((q) => q.i === i)).map((i) => `${squash(name.raw[i] ?? "")} (${squash(when.raw[i] ?? "") || "no date"})`);
  return { when, name, ...(side ? { side } : {}), rows: ok.sort((a, b) => a.w.t - b.w.t || a.i - b.i), gone };
}

const HOW = /^(?:more|less|higher|lower|greater|fewer|stronger|weaker|better|worse|new|no|positive|negative|increased|decreased)$/i,
  NOT = /^(?:n|no|false|0)$/i,
  YES = /^(?:y|yes|true|1)$/i;
/** The words for one of the two sorts: "more protection" from a cell that says "More" under "protection for tenants", and the heading itself for a yes. */
export function sideSaid(level: string, heading: string): string {
  const h = squash(heading.replace(/_/g, " ").replace(/\?$/, "")).replace(/\s*\(.*\)$/, ""),
    low = /^[A-Z][a-z]/.test(h) ? h.charAt(0).toLowerCase() + h.slice(1) : h,
    noun = low.replace(/ (?:for|of|to|in|on|from) .+$/, "");
  if (HOW.test(level) && !NOT.test(level) && noun.split(" ").length < 4) return `${level.toLowerCase()} ${noun}`;
  if (YES.test(level)) return low;
  if (NOT.test(level)) return `not ${low}`;
  return level;
}
export const heading = (t: Table, c: Col): string => sayCol(t, c.name);
