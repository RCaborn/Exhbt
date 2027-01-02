import { isGap, isUnit, normaliseUnit, squash, unitFactor } from "./num";
import { unitRow } from "./table";
import { isLost } from "./text-tables";

/**
 * Two rows of headings, one right over the other, as people make them: names over units, names over a second name, "Before" and "After" each over a "Mean" and an "SD", a
 * survey's codes over its questions. The second row is told from the first row of readings by what it holds: words, in columns that hold numbers from there on down.
 */
export type Heads = {
  /** The row the first of them is in. */ h: number;
  head: string[];
  /** A survey's own codes, where the questions are the headings. */ codes?: (string | undefined)[];
  /** The first row under them. */ body: number;
  /** A line of the headings that says what they count and not what the readings are: "Dose (mg)" over "0", "5" and "10". */ said?: string;
};
const NUM =
    /^[~<>\u2248\u00a3$\u20ac]?\s*[-+\u2212]?[\u00a3$\u20ac]?(?:\d[\d,]*\.?\d*|\.\d+)(?:e[-+]?\d+)?\s*(?:%|\u00b0?[a-z/\u00b2\u00b3]{1,4})?$/i,
  DAY = /^\d{1,4}[-/.:]\d{1,2}(?:[-/.:]\d{1,4})?(?:[T ,]+\d{1,2}[:.]\d{2}.*)?$/,
  SPAN = /^\d+(?:\.\d+)?\s*(?:-|\u2013|to)\s*\d+(?:\.\d+)?$/,
  YEAR = /^(?:19|20)\d{2}$/,
  IMPORT = /^\{\s*"?ImportId/i;
/** How a reading was taken or worked out. */
const TAKEN =
  /^(?:n|no\.?|nr|count|mean|avg|average|median|sd|s\.d\.|se|sem|min|max|total|sum|%|pct|percent|rep(?:licate)? ?\d?|run ?\d|trial ?\d|r\d|t\d|before|after|pre|post|start|end|raw|marker|score|yes ?\/ ?no|y ?\/ ?n|1-\d{1,2})$/i;
const at0 = (r: readonly string[] | undefined, i: number): string => squash(r?.[i] ?? ""),
  full = (r: readonly string[]): number => r.filter((c) => c.trim()).length,
  letters = (s: string): boolean => /\p{L}|[%\u00b0\u00a3$\u20ac#]/u.test(s);
/** A number, a day or a range of two numbers. */
export const isReading = (s: string): boolean => !!s && (NUM.test(s) || DAY.test(s) || SPAN.test(s)) && !(isUnit(s) && !/^\d/.test(s));
const inBrackets = (s: string): string | undefined => /^[([]\s*(.*?)\s*[)\]]$/.exec(s)?.[1];
/** "mm", "(cm)" and "[g/L]" say what the readings are in, and "dia mm" says it after a word of its own. */
const unitIn = (s: string): { unit: string; rest: string } | null => {
  const t = inBrackets(s) ?? s;
  if (isUnit(t)) return { unit: t, rest: "" };
  const w = t.split(" "),
    all = w.flatMap((q, i) => (isUnit(q) && !/^(?:a|in|m|h|s|d|g)$/i.test(q) ? [i] : [])),
    k = w.length > 1 && w.length < 4 && all.length === 1 ? all[0]! : -1;
  return k < 0 ? null : { unit: w[k]!, rest: w.filter((_, i) => i !== k).join(" ") };
};
const inTwo = (a: string, b: string): boolean => {
  const [p, q] = [a, b].map((s) => normaliseUnit(inBrackets(s) ?? s));
  return p !== q && isUnit(p!) && isUnit(q!) && unitFactor(p, q) !== null;
};
/** The columns that hold readings under row i, each of the rows after it asked, up to eight. */
function readings(grid: readonly string[][], i: number, wide: number): { cols: Set<number>; rows: string[][] } {
  const rows: string[][] = [];
  for (let k = i + 1; k < grid.length && rows.length < 8; k++) if (full(grid[k]!) > 1) rows.push(grid[k]!);
  const cols = new Set<number>();
  for (let c = 0; c < wide; c++) {
    const v = rows.map((r) => at0(r, c)).filter((s) => s && !isGap(s) && !isLost(s));
    if (v.length >= Math.max(2, rows.length * 0.4) && v.filter(isReading).length >= v.length * 0.7) cols.add(c);
  }
  return { cols, rows };
}
/**
 * The names of the row on top with each blank under a group filled in. A joined cell says how far it runs. In a CSV nothing does, so a blank takes the name on its left only where
 * the words under it come back under another group ("Mean" and "SD" twice), or where a number stands under both ("0", "5" and "10" under "Dose").
 */
function spread(
  a: readonly string[],
  b: readonly string[],
  wide: number,
  merged?: (c: number) => string | undefined,
): { name: string[]; group: boolean[] } {
  const name = Array.from({ length: wide }, (_, c) => at0(a, c)),
    low = (c: number) => at0(b, c).toLowerCase(),
    group = name.map((n, c) => !!n && (merged?.(c) !== undefined || name.some((m, k) => k !== c && m.toLowerCase() === n.toLowerCase())));
  let on = -1;
  for (let c = 0; c < wide; c++) {
    if (name[c]) {
      on = c;
      continue;
    }
    const of = merged?.(c);
    if (of) {
      name[c] = of;
      group[c] = true;
      continue;
    }
    if (merged && name.some((_, k) => merged(k) !== undefined)) continue;
    if (on < 0 || !low(c) || !low(on)) continue;
    const again = Array.from({ length: wide }, (_, k) => k).some((k) => (k < on || k > c) && low(k) === low(c)),
      both = isReading(low(on)) && isReading(low(c));
    // "Height" over "m" with a blank over "ft": the same thing in two units.
    if (!again && inTwo(at0(b, on), at0(b, c))) {
      name[c] = name[on]!;
      continue;
    }
    if (!again && !both) continue;
    name[c] = name[on]!;
    group[c] = group[on] = true;
  }
  return { name, group };
}
/** One row of headings and the row under it as one, or null where the second is no heading. */
function pair(grid: readonly string[][], i: number, wide: number, merged?: (r: number, c: number) => string | undefined): Omit<Heads, "h"> | null {
  const a = grid[i]!,
    b = grid[i + 1]!,
    has = Array.from({ length: wide }, (_, c) => c).filter((c) => at0(b, c));
  let body = i + 2;
  const asks = a.filter((c) => c.trim()).every((c) => /^\S{1,24}$/.test(squash(c))) && has.length >= full(a) * 0.9;
  if (asks && grid[body]?.some((c) => IMPORT.test(c.trim()))) body++;
  const { cols, rows } = readings(grid, body - 1, wide);
  if (rows.length < 2 || !has.length || has.some((c) => IMPORT.test(at0(b, c)))) return null;
  const { name, group } = spread(a, b, wide, merged && ((c) => merged(i, c)));
  // An empty column down the sheet parts two tables side by side, each with a title of its own over its headings.
  const last = Math.max(...has);
  if (group.some(Boolean) && Array.from({ length: last }, (_, c) => c).some((c) => c && !at0(a, c) && !at0(b, c) && rows.every((r) => !at0(r, c))))
    return null;
  // A survey: a code over each question, and the questions are what a reader can read.
  if (asks && full(a) > 2) {
    const long = has.filter((c) => at0(b, c).split(" ").length > 2 && letters(at0(b, c))),
      ends = has.filter((c) => /\?$/.test(at0(b, c)) && !rows.some((r) => /\?$/.test(at0(r, c))));
    if ((body > i + 2 || ends.length * 2 >= has.length) && long.length * 2 >= has.length && !has.some((c) => isReading(at0(b, c))))
      return { head: name.map((n, c) => at0(b, c) || n), codes: name.map((n) => n || undefined), body };
  }
  if (body > i + 2) return null;
  const bad = (s: string) => isGap(s) || isLost(s),
    said = [...cols].filter((c) => at0(b, c) && !bad(at0(b, c)) && !isReading(at0(b, c)) && letters(at0(b, c))),
    counted = has.filter((c) => isReading(at0(b, c)));
  if (has.some((c) => bad(at0(b, c)) && cols.has(c)) || has.some((c) => at0(b, c).length > 40)) return null;
  // A number among the second names is one of a group's own: "2025" and "2026" under "Year to March", "0", "5" and "10" under "Dose (mg)".
  const numbersToo =
    counted.length > 1 &&
    counted.every((c) => group[c] && cols.has(c)) &&
    new Set(counted.map((c) => `${name[c]}|${at0(b, c)}`)).size === counted.length &&
    counted.every(
      (c, k) => !k || name[c] !== name[counted[k - 1]!] || Number(at0(b, c).replace(/,/g, ".")) > Number(at0(b, counted[k - 1]!).replace(/,/g, ".")),
    ) &&
    (!at0(b, 0) || (!at0(a, 0) && (counted.every((c) => YEAR.test(at0(b, c))) || (!!merged && counted.every((c) => merged(i, c) !== undefined)))));
  // Neither row has a name for the names, and no number comes back under a second group: "12" and "30" under "Mill" are what somebody counted and gave no name.
  const lows = counted.map((c) => at0(b, c));
  if (
    numbersToo &&
    !at0(a, 0) &&
    !at0(b, 0) &&
    !lows.every((s) => YEAR.test(s)) &&
    new Set(counted.map((c) => name[c])).size > 1 &&
    new Set(lows).size === lows.length
  )
    return null;
  if (counted.length ? !numbersToo : said.length < Math.max(1, cols.size * 0.5)) return null;
  // A line of settings over the headings is no wider than it needs to be: "Tide out, wind light" over "Point, Pebbles, Shells".
  // And what stands under a name is what the readings are in or how they were taken, and seldom a full name of its own: "depth_cm" is a heading by itself.
  const low = (c: number): string => at0(b, c).toLowerCase(),
    under = (c: number): boolean =>
      !!unitIn(at0(b, c)) || inBrackets(at0(b, c)) !== undefined || TAKEN.test(at0(b, c)) || has.some((k) => k !== c && low(k) === low(c));
  if (!group.some(Boolean) && (name.filter(Boolean).length < has.length || has.filter(under).length * 2 < has.length)) return null;
  // "Counted by Jo" over "Mon" and "Tue", and "Week 6" over "Wed" and "Thu": headings that are each their own need no name over them, and the line stays a note.
  const grouped = has.filter((c) => group[c]);
  if (!counted.length && grouped.length && !has.some(under)) return null;
  // A name at the start of both rows is a row of the table: "Ely, closed, closed" under "Town, Shops, Cafes".
  if (!cols.has(0) && at0(a, 0) && at0(b, 0) && !unitIn(at0(b, 0)) && !inBrackets(at0(b, 0)) && !group[0]) return null;
  // A row of units is read as one further on, and the headings over it stay as they are.
  const flat = Array.from({ length: wide }, (_, c) => at0(b, c));
  if (
    !counted.length &&
    !group.some(Boolean) &&
    name.every((_, c) => at0(a, c) || !flat[c]) &&
    unitRow(flat, [...name], grid.slice(body) as string[][])
  )
    return null;
  const joined = merged && name.some((_, c) => merged(i, c) !== undefined);
  // "Dose (mg)" over "0" and "5" gives those numbers their unit, and says nothing of the readings under them. "Sales (£)" over two years speaks of the sales.
  const scale = (c: number): boolean => counted.includes(c) && !YEAR.test(flat[c]!) && /[([]/.test(name[c]!),
    said1 = counted.find(scale);
  return {
    body,
    ...(said1 === undefined ? {} : { said: name[said1]! }),
    head: name.map((n, c) => {
      const s = flat[c]!;
      if (scale(c)) return `${squash(n.replace(/\([^)]*\)|\[[^\]]*\]/g, " "))} ${s}`;
      if (!n || !s || n.toLowerCase() === s.toLowerCase()) return n || s;
      if (group[c]) return `${n} / ${s}`;
      const u = unitIn(s);
      if (u) return `${n}${u.rest ? ` ${u.rest}` : ""} (${u.unit})`;
      return joined ? `${n} / ${s}` : `${n} (${inBrackets(s) ?? s})`;
    }),
  };
}
/** Whether a row can be the first of two: names, two of them at least or one joined over several columns, with nothing measured among them. */
function names(r: readonly string[], wide: number, merged: ((c: number) => string | undefined) | undefined): boolean {
  const l = r.map((c) => squash(c)).filter(Boolean),
    over = merged ? Array.from({ length: wide }, (_, c) => c).filter((c) => merged(c) !== undefined).length : 0;
  if (l.length < 2 && !(over > 1 && merged!(0) === undefined)) return false;
  return (
    !/^\s*(?:#(?!$)|\/\/|%\s|!)/.test(squash(r[0] ?? "")) &&
    l.every((s) => s.length <= 48 && s.split(" ").length < 8 && (!isReading(s) || YEAR.test(s)) && !/[<>]\s*\d|[:=]\s*\S/.test(s)) &&
    l.filter((s) => letters(s) || YEAR.test(s)).length >= Math.max(1, l.length * 0.6)
  );
}
/** "Units" at the start of a row of units says what the row is, and is no name of a place. */
export function unnamed(grid: string[][]): string[][] {
  const k = grid.slice(0, 20).findIndex((r) => /^[([]?units?[)\]]?:?$/i.test(at0(r, 0))),
    l =
      k < 1
        ? []
        : grid[k]!.slice(1)
            .map((s) => squash(s))
            .filter(Boolean);
  return l.length > 1 && full(grid[k - 1]!) >= l.length && l.filter((s) => unitIn(s)).length * 2 >= l.length && !l.some(isReading)
    ? grid.map((r, i) => (i === k ? ["", ...r.slice(1)] : r))
    : grid;
}
/** The two or three rows of headings of a file's first table, as one. Null where it has one row of them, or none. */
export function folded(grid: readonly string[][], at?: readonly number[], merged?: (r: number, c: number) => string | undefined): Heads | null {
  const apart = (i: number) => !!at && at[i] !== undefined && at[i - 1] !== undefined && at[i]! > at[i - 1]! + 1,
    wide = Math.max(
      0,
      ...grid
        .slice(0, 40)
        .map((r) => r.length - [...r].reverse().findIndex((c) => c.trim()))
        .filter((k) => k > 0 && k <= 512),
    );
  for (let i = 0; i < Math.min(20, grid.length - 3); i++) {
    const r = grid[i]!;
    // Readings already: whatever comes further down is another table's.
    if (full(r) > 1 && r.filter((c) => isReading(squash(c)) && !YEAR.test(squash(c))).length * 2 > full(r)) return null;
    const own = merged && ((c: number) => merged(i, c));
    if (apart(i + 1) || !names(r, wide, own)) continue;
    // Three rows, "Year 7" over "Boys" over "mean": the lower two are one row of names by the time the first is looked at.
    if (!apart(i + 2) && names(grid[i + 1]!, wide, merged && ((c) => merged(i + 1, c)))) {
      const low = pair(grid, i + 1, wide, merged),
        all =
          low &&
          !low.codes &&
          pair([...grid.slice(0, i + 1), low.head, ...grid.slice(low.body)], i, wide, merged && ((q, c) => (q === i ? merged(i, c) : undefined)));
      if (low && all && !all.codes) return { h: i, head: all.head, body: low.body };
    }
    const one = pair(grid, i, wide, merged);
    if (one) return { h: i, ...one };
  }
  return null;
}
