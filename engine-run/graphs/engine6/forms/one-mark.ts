import { kept, low, plural, squash } from "./kit";
import type { Col } from "../table";
import type { Table } from "./types";

const headOf = (c: Col) => low(squash(c.name.replace(/[_]+/g, " "))).replace(/\s(?:id|code|no|number|name)$/, ""),
  one = (w: string) =>
    low(w)
      .replace(/(?:ies)$/, "y")
      .replace(/(?<=[^s])s$/, "");

/**
 * What one mark is, counted from the rows and never taken on trust. Where a table has thirteen speakers and 421 rows, a mark for each row isn't a speaker, whatever
 * it was called: the write-up's own word for the 421 is the one to print, and "reading" where it has none.
 */
export function markIs(t: Table, text: string, said?: string, many?: string): { row: string; rows: string } | null {
  if (!said) return null;
  const K = kept(t),
    word = one(said),
    c =
      t.cols.find((q) => !q.made && !q.num && one(headOf(q)) === word) ??
      t.cols.find((q) => !q.made && (one(headOf(q)) === word || new RegExp(`\\b${word.replace(/[^\w ]/g, ".")}$`).test(headOf(q)))),
    each = c ? new Set(K.map((i) => squash(c.raw[i] ?? "")).filter(Boolean)).size : K.length;
  // A thing or two entered twice is a slip, and the word still fits.
  if (!c || each > K.length * 0.8) return { row: low(said), rows: many ? low(many) : plural(low(said), 2) };
  for (const n of new Set([K.length, t.n])) {
    const w = new RegExp(`(?<![\\d.,])(?:${n}|${n.toLocaleString("en-GB")})\\s(?:[a-z][a-z'-]*\\s){0,2}?([a-z]{3,}s)\\b`, "gi");
    for (const m of text.matchAll(w))
      if (one(m[1]!) !== word && !/^(?:was|has|this|across|its|hours|minutes|seconds|years|days|times|rows)$/i.test(m[1]!))
        return { row: one(m[1]!), rows: low(m[1]!) };
  }
  return { row: "reading", rows: "readings" };
}

const COUNTS =
    /\b(?:count|counts|total|sum|score|points|goals|visits|people|population|n of|number of|how many|amount|size|weight|mass|age|years? old|price|cost|sales)\b/i,
  NAMES =
    /\b(?:year of birth|birth year|year born|phone|postcode|post code|zip|barcode|sku|isbn|seat|shirt|jersey|squad|lane|page|chapter|ward|room|house|flat|platform|plate|well|seed|batch|lot|fixture|match|game|visit no|survey no|case|plot|quadrat|transect|station|site|bay|pitch|tag|ring|specimen|catalogue|ticket)$/i;
/**
 * A number that only names something: the match a shot came from, a shirt, a tag, a year of birth. It is no size and no scale. A heading that ends in the thing says so
 * ("home match", where "match rating" and "plot yield" are measures), or the numbers run
 * 1, 1, 1, 2, 2, 3 down the file, as a list of matches does and a measurement doesn't.
 */
export function onlyNames(t: Table, c: Col): boolean {
  if (!c.num || c.unit) return false;
  const v = kept(t).flatMap((i) => (Number.isFinite(c.num![i]!) && squash(c.raw[i] ?? "") ? [c.num![i]!] : []));
  if (v.length < 6 || v.some((x) => !Number.isInteger(x))) return false;
  const h = headOf(c),
    full = low(squash(c.name.replace(/[_]+/g, " ")));
  if (COUNTS.test(h)) return false;
  if (
    /(?:^|\s)(?:id|no|number|#|code|ref)\.?$/.test(full) ||
    /^(?:born|heat)$/i.test(h) ||
    (NAMES.test(h) && !/\b(?:per|in|by|of|at|for|from|to|each|on|height|length|width|area|temp\w*)\b/i.test(h.replace(/year of birth/, "")))
  )
    return true;
  const set = new Set(v),
    top = Math.max(...v);
  return Math.min(...v) <= 1 && set.size >= 3 && set.size >= top * 0.9 && set.size < v.length * 0.7 && v.every((x, i) => !i || x >= v[i - 1]!);
}
