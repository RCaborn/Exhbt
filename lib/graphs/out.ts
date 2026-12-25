import type { Checked } from "@/components/graphs/draw";
import type { Behind } from "./plan";
import type { Material } from "./read-all";
import { isGap } from "./num";
import type { PlotData } from "./recipe";
import { has, sayCol, type Table } from "./table";
import { tame } from "./text";

/** How many are kept with a graph. A file with more than this left out says how many in its notes. */
const MOST = 40;
/**
 * The rows of the file that aren't on the picture and why, each with what it held: "4200", "the probe had come loose". The write-up's own reason goes first; then the
 * cells with words where a number goes. Nothing of it is drawn yet. It is kept so that a page can show what was left out and let a reader ask.
 */
export function outOf(g: Checked, m: Material, b?: Behind): NonNullable<PlotData["out"]> {
  const r = g.recipe,
    from = JSON.stringify(r.from),
    t: Table | undefined =
      m.tables.find((q) => q.id === b?.table) ??
      m.tables.find((q) => q.id === r.table && JSON.stringify(q.from) === from) ??
      m.tables.find((q) => JSON.stringify(q.from) === from);
  if (!t) return [];
  const told = [...(b?.table === t.id ? b.y : []), ...r.y],
    c = t.cols.find((q) => told.includes(q.name) && !!q.num) ?? undefined,
    id = t.cols.find((q) => q !== c && /^(?:id|order)$/.test(q.type)),
    /* A label may be a person's name, and a published graph's rows can be read by anyone: a row goes by its number unless the write-up names it. */ name = (
      i: number,
    ) => (id?.raw[i] ? tame(`${sayCol(t, id.name)} ${id.raw[i]}`).slice(0, 40) : `row ${i + 1}`),
    cell = (i: number, n?: string) => tame((n ? t.cols.find((q) => q.name === n) : c)?.raw[i] ?? "").slice(0, 40);
  const said = t.left.map((l) => ({ name: l.name || name(l.row), value: cell(l.row, l.col), why: tame(l.why).slice(0, 240) })),
    blank =
      !c || c.levels
        ? []
        : Array.from({ length: t.n }, (_, i) => i)
            .filter((i) => t.keep[i] && !has(c, i))
            .map((i) => ({
              name: name(i),
              value: cell(i),
              why: c.raw[i]?.trim() && !isGap(c.raw[i]!) ? "The file has words where the number goes." : "The file has no number here.",
            }));
  return [...said, ...blank].slice(0, MOST);
}
/** The same graph with them on it, where there are any. */
export const withOut = (g: Checked | undefined, m: Material, b?: Behind): Checked | undefined => {
  if (!g?.data || !m?.tables) return g;
  const out = outOf(g, m, b);
  return out.length ? { ...g, data: { ...g.data, out } } : g;
};
