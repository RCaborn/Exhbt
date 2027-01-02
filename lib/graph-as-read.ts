import type { PlotData, Recipe } from "./graphs/recipe";

/**
 * Whether a graph's rows are still the ones that came out of the file. A short mark of the rows is kept with the graph when
 * it is made (`Recipe.asRead`), and the page works it out again from the rows it has: "See the numbers" says the numbers come
 * from the file, which is untrue of one somebody typed over. A number put back leaves no trace, and a row more or less is a
 * change once it holds something: an empty one is on no graph. A graph made before the mark was kept has none, and nothing is
 * said of it.
 *
 * Small and pure: every page with a graph on it loads this.
 */
type Column = PlotData["cols"][number];

/** A cell by what it says, whatever way it is kept: 12.5 is 12.5 with one decimal or with two. */
const cell = (c: Column, i: number): string => {
  if (!c.v) return c.text?.[i]?.trim() ?? "";
  const v = c.v[i];
  if (v === null || v === undefined) return "";
  return c.levels ? (c.levels[v] ?? "") : String(Number((v / 10 ** (c.type === "date" ? 0 : (c.dp ?? 0))).toPrecision(12)));
};
/** One column's own mark. The marks of the columns are laid over one another, so a column can be taken out of a graph's mark again (`less`). */
function of(c: Column, rows: number): number {
  // Sentences of the write-up kept beside the rows. They aren't numbers, and one goes by itself when its number changes.
  if (c.name === "words") return 0;
  let h = 0x811c9dc5;
  const add = (s: string) => {
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    h = Math.imul(h ^ 0x1f, 0x01000193);
  };
  add(c.name);
  add(c.type);
  // An empty cell adds nothing, and the rest stand in their own places.
  for (let i = 0; i < rows; i++) {
    const t = cell(c, i);
    if (t) add(`${i} ${t}`);
  }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");

/** The mark of these rows: eight characters. */
export const markOfRows = (d: PlotData): string => hex(d.cols.reduce((h, c) => h ^ of(c, d.rows), 0));

/** The recipe with the mark of the rows it was made from. For a graph fresh from a file, and nowhere else. */
export const asRead = (r: Recipe, rows?: PlotData): Recipe => (rows ? { ...r, asRead: markOfRows(rows) } : r);

/** The mark with some of the columns out of it, for a graph that lets go of the columns it doesn't draw. Rows nobody has touched still fit it. */
export const less = (mark: string, was: PlotData, now: PlotData): string =>
  hex(was.cols.filter((c) => !now.cols.some((q) => q.name === c.name)).reduce((h, c) => h ^ of(c, was.rows), parseInt(mark, 16)));

/** Whether somebody has changed the rows by hand since they were read. */
export const byHand = (r: Recipe, rows: PlotData): boolean => r.asRead !== undefined && r.asRead !== markOfRows(rows);
