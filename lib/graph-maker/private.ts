import type { Checked } from "@/components/graphs/draw";
import { rowsOf } from "@/components/graphs/draw/core";
import { namesStudents } from "../folder/tidy";
import { detailsIn, tidied } from "../graph-wire";
import type { Paper } from "../graphs";
import { askedPaper } from "../graphs/asked-paper";
import { printed } from "../graphs/eye";
import { unnamed } from "../graphs/source";

/**
 * Whether a graph, or a line of words, would show somebody's email address, phone number or student number (decision 0046). The
 * words that are sent are cleaned, but a graph is drawn from the file as it is, and nobody can take a name out of a finished
 * picture. So a graph that holds one is never drawn: not for Haiku, and not for the student's page.
 *
 * It asks three things of every word in the graph. Would the cleaning that the words go through take any of it out? Is it an
 * address that was cut short, which that cleaning can't see? Is it a cell from a column headed as one of these? That column itself is never drawn.
 */
export function detailsOf({ m }: Paper): { said: (words: string) => boolean; shown: (g: Checked) => boolean } {
  const cells = new Set<string>(), columns = new Set<string>();
  const look = (rows: readonly (readonly string[])[]) => {
    for (const { row, column, under } of detailsIn(rows)) {
      cells.add(bare(rows[row]![column]!));
      columns.add(bare(under));
    }
  };
  for (const g of m.grids ?? []) for (const some of [g.cells, g.rest?.cells ?? []]) look(some);
  for (const { cols } of m.tables) {
    const n = Math.max(0, ...cols.map((c) => c.raw.length));
    look([cols.map((c) => c.name), ...Array.from({ length: n }, (_, i) => cols.map((c) => c.raw[i] ?? ""))]);
  }
  // A letter and seven digits is somebody's number only in work that names students, so each word is read after what says so.
  const before = namesStudents(askedPaper(m)) ? "students\n" : "";
  const said = (s: string) => tidied(before + s) !== before + s || /[\p{L}\p{N}._%+-]@[\p{L}\p{N}]/u.test(s) || cells.has(bare(s)) || s.split(/\s+/).some((w) => w.length > SHORT && cells.has(bare(w)));
  // What the file is called stands on no graph and leaves with none (sourceSaid and unnamed, lib/graphs/source.ts), so a number in its name is no reason to go without.
  const shown = (g: Checked) => rowsOf(g).cols.some((c) => columns.has(bare(c.name))) || [...stringsIn({ ...g.recipe, from: unnamed(g.recipe.from) }), ...stringsIn(rowsOf(g)), ...stringsIn(printed(g))].some(said);
  return { said, shown };
}
/** Inside a line, a candidate's number of four digits can't be told from a year. */
const SHORT = 4;
/** As a cell is compared: 21,012,345 on a drawing is 21012345 in the file. */
const bare = (s: string) => s.trim().toLowerCase().replace(/(?<=\d)[, ](?=\d)/g, "").replace(/^[("'\u2018\u201c]+|[)"'\u2019\u201d,.;:]+$/g, "");
function stringsIn(v: unknown): string[] {
  if (typeof v === "string") return [v];
  return v && typeof v === "object" ? Object.values(v).flatMap(stringsIn) : [];
}
