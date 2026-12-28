import { book, cellNumber, headingUnit, isUnit, normaliseUnit, squash } from "./num";
import type { RawTable } from "./read";
import type { Said, Sentence } from "./text";
import type { Col, Table } from "./table";
import { whenOf } from "./when";

/**
 * The unit of a table's numbers, from where people put it: the heading first, then the words over the
 * table, then the write-up's sentences. A sentence only counts when it gives the same number for the same
 * thing, since "4.2p of each £1" says nothing of a column of percentages that has a 4.2 in it.
 */
const PLACE = /^\s*(?:table|tab\.|listing)\s*[\dA-Z]+(?:\.\d+)?\b[:.]?\s*/i;
/** "%", "% of food bought", "per cent of pupils", "£000", "mm", "in kg". */
export function unitWords(s: string): string | undefined {
  const t = squash(s)
    .replace(/^(?:all |figures |values |given |shown |measured )*(?:are )?in\s+/i, "")
    .replace(/[.;:]$/, "")
    .trim();
  if (!t || t.length > 60) return undefined;
  if (/^(?:%|per ?cent(?:age)?|percentages?)(?:\s+(?:of|who|that|with|in|for)\b.*)?$/i.test(t)) return "%";
  const big =
    /^(?:£\s?|pounds? )(?:in )?(m(?:illions?)?|bn|billions?|k|thousands?|'?000s?)$/i.exec(t) ?? /^(thousands|millions|billions) of pounds$/i.exec(t);
  if (big) return normaliseUnit(`£${big[1]!.toLowerCase()}`);
  const word = book<string>({
    millimetres: "mm",
    centimetres: "cm",
    metres: "m",
    kilometres: "km",
    grams: "g",
    kilograms: "kg",
    kilos: "kg",
    seconds: "s",
    minutes: "min",
    hours: "h",
    milliseconds: "ms",
    decibels: "dB",
    pounds: "£",
    litres: "l",
    millilitres: "ml",
    weeks: "weeks",
    days: "days",
    months: "months",
    years: "years",
    newtons: "N",
    volts: "V",
    pence: "p",
  })[t.toLowerCase()];
  if (word) return word;
  return !/\s/.test(t) && isUnit(t) && (t.length > 1 || /[%£$€°]/.test(t) || /^in\s/i.test(s.trim())) ? normaliseUnit(t) : undefined;
}
/** The unit a caption ends with or holds in brackets, and the caption without it, its number, or what it is by. */
export function captionUnit(caption?: string): { unit?: string; name: string } {
  let s = squash(caption ?? "")
      .replace(PLACE, "")
      .replace(/\.$/, "")
      .replace(/[,;]?\s+(?:mean|average|median)s?(?:\s*(?:\((?:SD|SE|SEM|IQR|range|95% CI)\)|(?:±|\+\/-)\s*(?:SD|SE|SEM)))?$/i, ""),
    unit: string | undefined;
  for (const m of [...s.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)]) {
    const u = unitWords(m[1] ?? m[2] ?? "");
    if (u) {
      unit = u;
      s = squash(s.replace(m[0], " "));
      break;
    }
  }
  if (!unit) {
    const at = Math.max(s.lastIndexOf(","), s.lastIndexOf(";"), s.lastIndexOf(":")),
      u = at > 0 ? unitWords(s.slice(at + 1)) : undefined;
    if (u) {
      unit = u;
      s = s.slice(0, at);
    }
  }
  if (!unit) {
    const m = /^(.*\S)\s+(in\s+\S+(?: of \S+)?)$/i.exec(s),
      u = m ? unitWords(m[2]!) : undefined;
    if (u) {
      unit = u;
      s = m![1]!;
    }
  }
  if (!unit) {
    const m = /^(?:%|per ?cent(?:age)?)\s+of\s+/i.exec(s);
    if (m) unit = "%";
  }
  const name = squash(s.replace(/\s+(?:by|for each|for|per|at each|in each|from|over|during|between|before|in|at)\s.*$/i, "")).replace(/[,;:]$/, "");
  return { ...(unit ? { unit } : {}), name };
}
const COUNTS = /^(?:n|no\.?|number|count|total|people|pupils|students|participants|sample)\b|\bn$|^number of\b/i;
/** The caption's unit, where no heading or cell gives one of its own. */
export function overAll(raw: RawTable): string | undefined {
  const { unit } = captionUnit(raw.caption);
  if (!unit) return undefined;
  if (
    raw.head.some((h, i) => (i || h) && headingUnit(h).unit) ||
    raw.rows.some((r) =>
      r.slice(1).some((c) => {
        const q = cellNumber(c ?? "", false, true);
        return !!q?.unit;
      }),
    )
  )
    return undefined;
  return unit;
}
export const takesUnit = (name: string) => !COUNTS.test(name.trim());

/** The unit of numbers the file gives none for, where a sentence gives one of them its unit and names the row or the column it is in. */
export function sentenceUnit(said: Said[], cells: { v: number; of: string[] }[]): string | undefined {
  const by = new Map<string, number>();
  for (const s of said) {
    if (!s.unit || s.figs < 2 || s.unit === "x" || s.unit === "points") continue;
    const here = cells.filter((c) => c.v === s.value);
    if (!here.length) continue;
    const ok = s.where.some((w) => w.under !== "table" && here.some((c) => c.of.every((n) => names(w, n, s.text))));
    if (ok) by.set(s.unit, (by.get(s.unit) ?? 0) + 1);
  }
  const top = [...by].sort((a, b) => b[1] - a[1]);
  return top[0] && (!top[1] || top[0][1] >= 2 * top[1][1]) ? normaliseUnit(top[0][0]) : undefined;
}
/** Whether a sentence speaks of this thing: its whole name, or a word of it that means something by itself. */
function names(w: Sentence, name: string, not: string): boolean {
  const low = name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .trim();
  if (!low) return true;
  if (low.length > 2 && w.low.includes(low)) return true;
  // "A" is a word as well as a name, so a lone letter needs the word for the thing before it: "Jar A".
  if (low.length < 3) {
    const n = name.trim().replace(/[^\w]/g, "\\$&");
    return !/^\d+$/.test(low) && new RegExp(/\d/.test(low) ? `\\b${n}\\b` : `[a-z]['\u2019s]* ${n}(?![\\w'\u2019])`).test(w.text);
  }
  return low.split(/[^\p{L}\p{N}]+/u).some((q) => q.length > 3 && q !== not && new RegExp(`\\b${q}`, "i").test(w.text));
}
/** Units for the columns that have none, set in place. */
export function giveUnits(t: Table, raw: RawTable, said: Said[], all: Sentence[], name: (c: Col, i: number) => string): void {
  const bare = t.cols.filter((c) => c.type === "number" && c.num && !c.unit && !c.made && takesUnit(c.name));
  if (!bare.length) return;
  // A pound sign on some of the cells speaks for the rest.
  const signs = new Set(bare.flatMap((c) => c.raw.map((q) => /^[^\w]*([£$€])/.exec(q.trim())?.[1] ?? "")).filter(Boolean));
  if (signs.size === 1) for (const c of bare) if (bare.length === 1 || c.raw.some((q) => /[£$€]/.test(q)) || whenOf(c.name)) c.unit = [...signs][0];
  if (raw.unit) {
    for (const c of bare) c.unit ??= raw.unit;
    return;
  }
  // "The figures are in dB."
  if (!t.cols.some((c) => c.unit))
    for (const s of all) {
      const q =
          /\b(?:figures|values|numbers|readings|measurements|results|amounts|heights|weights|lengths|times|distances|temperatures|levels|sales|prices|costs|everything)\s+(?:here |below |above |in the table )?(?:is|are|were)\s+(?:all\s+|given\s+|measured\s+)*(in\s+\S+)/i.exec(
            s.text,
          ),
        u = q ? unitWords(q[1]!) : undefined;
      if (u) {
        for (const c of bare) c.unit = u;
        return;
      }
    }
  if (t.n > 40) return;
  // What each row is called: the names that stand in it.
  const rows = t.cols.filter(
    (c) => !c.made && !c.unit && (c.type === "label" || c.type === "group" || c.type === "order" || c.type === "date") && !bare.includes(c),
  );
  if (!rows.length) return;
  // Columns that are one thing at several times share a unit, or have none between them.
  const sets = new Map<string, Col[]>();
  for (const c of bare) {
    const w = whenOf(c.name),
      k = w ? `${w.kind}|${w.rest.toLowerCase()}` : c.name;
    (sets.get(k) ?? sets.set(k, []).get(k)!).push(c);
  }
  for (const cs of sets.values()) {
    if (cs[0]!.unit) continue;
    const cells = cs.flatMap((c) =>
        Array.from({ length: t.n }, (_, i) => i)
          .filter((i) => !Number.isNaN(c.num![i]!))
          .map((i) => ({
            v: c.num![i]!,
            of: [
              ...rows
                .map((q) => name(q, i))
                .filter(Boolean)
                .slice(0, 2),
              ...(sets.size > 1 ? [c.name] : []),
            ],
          })),
      ),
      u = sentenceUnit(said, cells);
    if (u) for (const c of cs) c.unit = u;
  }
}
/** "Q3_mins_phone_in_bed" and "sentence_months" say their unit in a word of their own. */
export const unitInName = (name: string): string | undefined => {
  const l = [
    ...new Set(
      (name.toLowerCase().match(/\p{L}{3,}/gu) ?? []).flatMap((w) =>
        /^(?:mins|minutes|secs|seconds|hours|hrs|days|weeks|months|years|metres|grams|kg|litres)$/.test(w) ? [w] : [],
      ),
    ),
  ];
  return l.length === 1
    ? (({ mins: "min", secs: "s", hrs: "h" } as Record<string, string>)[l[0]!] ?? unitWords(l[0]!) ?? normaliseUnit(l[0]!))
    : undefined;
};
