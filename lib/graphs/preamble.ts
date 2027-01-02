import { isGap, isUnit, squash } from "./num";
import { isLost } from "./text-tables";
import { unitWords } from "./units";

/**
 * Where a file's table begins. A logger, a lab machine, a statistics program and a careful student all put lines
 * over the headings: the instrument, the method, a title, a date. A comma in such a line makes it look like a row.
 * The heading is the last row of names with readings under it and no readings over it.
 */
export type Opening = {
  /** The row the headings are in. */ h: number;
  /** The lines over it, as they were typed. */ notes: string[];
  /** The headings, where they came after a comment mark. */ head?: string[];
};

/** The most lines a file is taken to open with. */
export const OPENING = 60;
const NUM = /^[~<>≈£$€]?\s*[-+−]?[£$€]?(?:\d[\d,]*\.?\d*|\.\d+)(?:e[-+]?\d+)?\s*(?:%|°?[a-z/²³]{1,4})?$/i,
  DAY = /^\d{1,4}[-/.:]\d{1,2}(?:[-/.:]\d{1,4})?(?:[T ,]+\d{1,2}[:.]\d{2}.*)?$/,
  YEAR = /^(?:19|20)\d{2}$/;
const reading = (c: string | undefined) => {
  const s = (c ?? "").trim();
  return !!s && (NUM.test(s) || DAY.test(s));
};
/** "% of pupils" is a heading; "% made by" isn't. */
/** "# made by", "// made by", "% made by", "! made by". A heading of "#" alone is a column of numbers, and "#ID" is a name. */
export const COMMENT =
  /^\s*(?:#+\s|#+$|#[a-z]+[ :=]|\/\/|%+(?!\s+(?:of|change|increase|decrease|growth|loss|share|yield|cover|error|who|with|that)\b)\s|!+\s|\*{2,}\s)/i;

const SETTING =
  /\b(?:serial|logger|device|instrument|model|version|interval|rate|started?|operator|recorded|exported|created|channel|settings?|firmware|file|site|project)\b/i;

export function opening(grid: string[][], at?: readonly number[], join = ","): Opening | null {
  const top = Math.min(grid.length - 1, OPENING);
  if (top < 1) return null;
  const filled = (r: string[] | undefined) => (r ?? []).filter((c) => c.trim()).length,
    line = (r: string[]) =>
      squash(
        r
          .join(join)
          .replace(/[,;\t|\s]+$/, "")
          .replace(/^\s*(?:#+|\/\/+|%+(?!\s+(?:of|change|increase|decrease|growth|loss|share|yield|cover|error|who|with|that)\b)|!+|\*{2,})\s*/, ""),
      );
  const said = (k: number) => grid.slice(0, k).map(line).filter(Boolean),
    marked = (r: string[]) => COMMENT.test(r[0] ?? "") && !(r[0]!.trim() === "#" && filled(r) > 1);
  // The width of the table is what most rows have, and the wider of two that tie: a sentence of many commas is wider than its table.
  const by = new Map<number, number>();
  for (const r of grid.slice(0, 400)) {
    const k = filled(r);
    if (k > 1) by.set(k, (by.get(k) ?? 0) + 1);
  }
  const wide = [...by].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
  if (wide < 2) return null;
  /** Names with readings right under them, in one column at least. */
  const heads = (i: number): boolean => {
    const r = grid[i]!,
      k = filled(r);
    // A log kept by hand has headings for things that are seldom written down, so its heading can be wider than most of its rows: names, and nothing else.
    const label = (q: string): boolean =>
        /^[\p{L}#(][^<>=]{0,23}$/u.test(q.trim()) &&
        !/\s[~\u00a3$]?\d/.test(q.trim()) &&
        q.trim().split(/\s+/).length < 4 &&
        !/[:;.]$/.test(q.trim()),
      own = k > wide + 1 && r.filter((q) => q.trim()).every(label) && new Set(r.map((q) => q.trim())).size >= k;
    if (k < Math.max(2, wide - 1) || (k > wide + 1 && !own) || r.some((c) => isGap(c) && c.trim() && c.trim() !== "-")) return false;
    // "2 to 3" twice in one row is two scores between steps. Bands along the top, "0-9" and "10-19", are each there once.
    const spans = r.map((q) => q.trim()).filter((q) => /^\d{1,2}\s*(?:-|\u2013|to|or)\s*\d{1,2}$/i.test(q));
    if (new Set(spans).size < spans.length) return false;
    const under = grid.slice(i + 1, i + 9).filter((q) => filled(q) * 2 >= wide);
    if (under.length < Math.min(2, grid.length - i - 1) || !under.length) return false;
    // The first row under them is one of the table's: readings, their units, or a row that says it has none.
    const next = grid[i + 1]!;
    if (filled(next) * 2 < wide || (!next.some((q, j) => j < r.length && (reading(q) || (!!q.trim() && isGap(q)))) && !units(next) && !lost(next)))
      return false;
    return (
      !r.some((c) => reading(c) && !YEAR.test(c.trim())) &&
      r.some((c, j) => (j > 0 || wide > 2) && /[a-z]/i.test(c) && !reading(c) && under.filter((q) => reading(q[j])).length >= under.length * 0.6) &&
      !(
        units(r) &&
        (i === 0 || (grid[i - 1]!.filter((q) => q.trim()).length >= k - 1 && !grid[i - 1]!.some(reading) && !(at && at[i]! > at[i - 1]! + 1)))
      )
    );
  };
  // Comment marks say it outright. Only the last such line can be the headings, and then the readings start right under it.
  let c = 0;
  while (c < top && marked(grid[c]!)) c++;
  if (c) {
    const last = grid[c - 1]!,
      bare = last.map((s, i) =>
        i ? s : s.replace(/^\s*(?:#+|\/\/+|%+(?!\s+(?:of|change|increase|decrease|growth|loss|share|yield|cover|error|who|with|that)\b)|!+)\s*/, ""),
      );
    if (filled(bare) === filled(grid[c]) && !heads(c) && grid[c]!.some((q, i) => reading(q) && /[a-z]/i.test(bare[i] ?? "") && !reading(bare[i])))
      return { h: c - 1, notes: said(c - 1), head: bare };
  }
  let h = c;
  while (h < top && !heads(h)) h++;
  // Two lines with a blank one after them are no table: "Call the vet if, over 39.2, over 100" over "usual, 37.5 to 38.9, 60 to 90". The table is the one after the gap.
  if (at && h < top) {
    let end = h + 1;
    while (end < top && at[end]! <= at[end - 1]! + 1) end++;
    if (end < top && end - h < 3 && heads(end) && grid.length - end > (end - h) * 2) return { h: end, notes: said(end) };
  }
  // A list of settings two cells wide over a table two cells wide: a blank line parts them, and the longer one is the table.
  // So does one under a machine's settings, whose lines are of every length.
  if (at)
    for (let j = h + 1; j < top; j++) {
      if (at[j]! <= at[j - 1]! + 1 || !heads(j)) continue;
      const block = grid.slice(c, j),
        after = grid.length - j - 1;
      if (
        wide === 2
          ? (h === c || block.filter((r) => r.some(reading)).length * 2 <= block.length) &&
            after >= Math.max(6, j * 2) &&
            block.some((r, k) => (k > 0 && !reading(r[1])) || SETTING.test(r[0] ?? ""))
          : after >= Math.max(20, j * 4) && new Set(block.map(filled)).size > 1
      ) {
        h = j;
        break;
      }
    }
  if (h >= top && !(h === top && heads(h))) return c ? { h: c, notes: said(c) } : null;
  // Two rows of headings, one right over the other, are headings both: a survey's codes over its questions.
  const apart = (i: number) => !!at && at[i] !== undefined && at[i - 1] !== undefined && at[i]! > at[i - 1]! + 1,
    sentence = (r: string[]) => r.slice(1).some((q) => /^\s+\S/.test(q)) || r.some((q) => /[:=]\s*\S/.test(q) || q.trim().split(/\s+/).length > 6);
  // So are "Before, , After, " over "Mean, SD, Mean, SD": the holes are where a name runs on.
  const holes = (r: string[]) => {
    let l = r.length;
    while (l && !r[l - 1]!.trim()) l--;
    return filled(r) >= Math.min(wide, 3) && r.slice(1, l).some((q) => !q.trim());
  };
  const first = h;
  while (
    h > c &&
    !apart(h) &&
    !sentence(grid[h - 1]!) &&
    !grid[h - 1]!.some(reading) &&
    (holes(grid[h - 1]!) || filled(grid[h - 1]) === wide || (filled(grid[h - 1]) === wide - 1 && !grid[h - 1]![0]!.trim()))
  )
    h--;
  if (h === c) return h ? { h, notes: said(h) } : null;
  // Anything over the headings that reads as rows of readings is a table of its own, and the first one stands.
  const over = grid.slice(c, h),
    full = over.filter((r) => filled(r) >= Math.max(2, wide - 1) && r.some(reading)).length,
    after = grid.length - first - 1;
  const uneven = new Set(over.map(filled)).size > 1 && apart(h) && after >= Math.max(20, over.length * 4);
  if (
    (!uneven && wide > 2 && over.some((_, i) => heads(c + i))) ||
    ((wide > 2 ? full > 1 : full > 0) && !(apart(h) && after >= Math.max(6, over.length * (wide > 2 ? 4 : 2))))
  )
    return null;
  return { h, notes: said(h) };
}
const lost = (r: string[]): boolean => r.some((c) => c.trim() && isLost(c));
/** The row of units under the headings: "", "km", "mg/l N", "deg from flat". */
function units(r: string[]): boolean {
  const l = r
    .map((c) =>
      c
        .trim()
        .replace(/^[([](.*)[)\]]$/, "$1")
        .trim(),
    )
    .filter(Boolean);
  return (
    l.length > 0 &&
    l.filter((c) => {
      const w = c.split(/\s+/);
      return isUnit(c) || !!unitWords(c) || (w.length < 4 && isUnit(w[0]!) && (w[0]!.includes("/") || /^(?:deg|°)/i.test(w[0]!)));
    }).length >=
      l.length * 0.6
  );
}
