/*
 * Where the numbers sit on a page of someone's file (decision 0045). While their project is written up, the start goes
 * through these on the page itself and marks them one by one. Pure: the reader hands it the words as they lie on the page.
 */

/** Some words on one line of a page. `base` is the line they stand on, measured down from the top, and `size` the letters' height. */
export type Run = { t: string; x: number; base: number; w: number; size: number };
/** One number and its box. Everything is a share of the page's width, so it fits the page drawn at any size. */
export type PageNumber = { t: string; x: number; y: number; w: number; h: number };
/** A page: its numbers, where its words begin and end [left, top, right, bottom], and its height. */
export type NumberPage = { nums: PageNumber[]; ends: [number, number, number, number] | null; ratio: number };

/** How many pages are gone through, and how many numbers are marked on one. */
export const PAGES_MAX = 12;
const NUMBERS_MAX = 60;

const NUMBER = /(?<![\p{L}\d.,-])\d[\d,]*(?:\.\d+)?%?(?![\p{L}\d])/gu;
/** "Figure 3" and "page 12" name a place in the file. */
const LABEL = /(section|chapter|figure|fig\.?|table|page|appendix|equation|eq\.?|part)\s*$/i;
/** "21 January", "18 to 24 January". */
const DATE = /^(st|nd|rd|th)?( (to|and) \d{1,2})? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i;
const YEAR = /^(19|20)\d\d$/;

/** The numbers in a line that say something about the work: years, dates, lone digits and the numbers of figures and sections are passed over. */
export function numbersOf(line: string): { t: string; at: number }[] {
  const out: { t: string; at: number }[] = [];
  for (const m of line.matchAll(NUMBER)) {
    const t = m[0].replace(/,+$/, "");
    const at = m.index;
    if (!t.endsWith("%")) {
      if (t.replace(/\D/g, "").length < 2 || YEAR.test(t) || LABEL.test(line.slice(0, at)) || DATE.test(line.slice(at + t.length))) continue;
    }
    out.push({ t, at });
  }
  return out;
}

/** The runs that stand on one line, left to right. A gap a word could fit in is a space. */
function linesOf(runs: Run[]): Run[][] {
  const lines: Run[][] = [];
  for (const r of runs) {
    if (!r.t) continue;
    const last = lines.at(-1)?.at(-1);
    if (last && Math.abs(last.base - r.base) < 0.2 * Math.max(last.size, r.size) && r.x >= last.x) lines.at(-1)!.push(r);
    else lines.push([r]);
  }
  return lines;
}

/**
 * The numbers on one page. `width` and `height` are the page's own, in the units of the runs. `reach` measures the first
 * `n` letters of a run where that can be done exactly; without it every letter is taken to be as wide as the next.
 */
export function numbersOnPage(runs: Run[], width: number, height: number, reach = (r: Run, n: number) => (r.w * n) / r.t.length): NumberPage {
  const nums: PageNumber[] = [];
  let ends: [number, number, number, number] | null = null;
  for (const line of linesOf(runs)) {
    let text = "";
    const from: { r: Run; at: number }[] = [];
    let before: Run | null = null;
    for (const r of line) {
      if (before && r.x - (before.x + before.w) > 0.17 * r.size && !/\s$/.test(text) && !/^\s/.test(r.t)) text += " ";
      from.push({ r, at: text.length });
      text += r.t;
      before = r;
      if (!r.t.trim()) continue;
      const [l, t, e, b] = [r.x, r.base - r.size, r.x + r.w, r.base + 0.28 * r.size];
      ends = ends ? [Math.min(ends[0], l), Math.min(ends[1], t), Math.max(ends[2], e), Math.max(ends[3], b)] : [l, t, e, b];
    }
    const place = (i: number) => {
      const { r, at } = from.findLast((f) => f.at <= i)!;
      return { r, x: r.x + reach(r, Math.min(r.t.length, i - at)) };
    };
    for (const { t, at } of numbersOf(text)) {
      if (nums.length >= NUMBERS_MAX) break;
      const a = place(at);
      const z = place(at + t.length - 1);
      const end = z.r.x + reach(z.r, Math.min(z.r.t.length, at + t.length - from.findLast((f) => f.at <= at + t.length - 1)!.at));
      if (end <= a.x) continue;
      nums.push({ t, x: a.x / width, y: (a.r.base - 0.86 * a.r.size) / width, w: (end - a.x) / width, h: (1.14 * a.r.size) / width });
    }
  }
  return { nums, ends: ends && (ends.map((v) => v / width) as [number, number, number, number]), ratio: height / width };
}

const listed = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : (a[0] ?? ""));
/** The line under the page as the marks go in: "Found 46, 50 and 7 more". */
export const foundLine = (seen: string[]): string => `Found ${seen.length < 4 ? listed(seen) : `${seen.slice(-2).join(", ")} and ${seen.length - 2} more`}`;
