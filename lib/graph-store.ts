import "server-only";
import { drawGraph } from "@/components/graphs/drawn";
import type { Checked } from "@/components/graphs/draw";
import type { SectionOf } from "./exhbt/blocks";
import { asChart, isProtected, type Chart } from "./exhbt/charts";
import { signedFileUrl } from "./files";
import { checkGraph, graphSection } from "./graph-check";
import { rowsFileOf } from "./graph-recipe";
import { PLOT_LIMITS, type PlotData } from "./graphs/recipe";
import { getPlan, limitsFor } from "./plan";
import type { PortfolioTheme } from "./portfolio-themes";
import { getStore } from "./store";

/**
 * Graphs drawn from a person's own rows, on the server: keeping one, and giving one to a page (decision 0046,
 * "How one is kept"). The rules a recipe must pass are lib/graph-check.ts; the storage is the Store's.
 */

const MB = 1024 * 1024;

/* ---------------- Keeping one ---------------- */

export type GraphSaved = { ok: true; section: SectionOf<"graph"> } | { ok: false; status: number; reason: string };
const refuse = (status: number, reason: string): GraphSaved => ({ ok: false, status, reason });

/**
 * A graph as the engine made it (its recipe, and its rows beside it or inside), checked and ready to put in the
 * project: a whole section, with its plain chart. Up to 400 rows come back inside it. More are written to one
 * private file of the project's, counted against the plan's storage. The doc isn't touched: the caller puts the
 * section in the project and saves it as it saves any other, and the store checks it once more.
 */
export async function saveGraph(userId: string, exhbtId: string, sectionId: string, recipe: unknown, rows?: unknown): Promise<GraphSaved> {
  const store = getStore();
  const exhbt = await store.getExhbt(exhbtId);
  if (!exhbt || exhbt.userId !== userId) return refuse(404, "Project not found.");
  const g = checkGraph(recipe, rows);
  if (!g.ok) return refuse(422, g.why);
  if (!g.long || !g.rows) return { ok: true, section: graphSection(sectionId, g, g.rows && { in: g.rows }) };

  const caps = limitsFor(await getPlan(userId)), bytes = new TextEncoder().encode(JSON.stringify(g.rows)).length;
  if ((await store.storageBytesUsed(userId)) + bytes > caps.storageMbTotal * MB) {
    return refuse(413, `That would take you over your plan's ${caps.storageMbTotal} MB of storage. Remove a file first.`);
  }
  try {
    const file = await store.putGraphRows(userId, exhbtId, g.rows);
    return { ok: true, section: graphSection(sectionId, g, { file, rows: g.rows.rows }) };
  } catch (e) {
    console.error("graph rows not stored", (e as Error).message);
    return refuse(502, "We couldn't save the graph just now. Try again in a moment.");
  }
}

/* ---------------- Giving one to a page ---------------- */

export type GraphOnPage =
  | {
      kind: "graph";
      /** The figure's id in the page. The same graph in the same look has the same one. */
      id: string;
      /** The whole figure: title, three drawings, the quiet lines and the table. */
      html: string;
      /** The checked recipe, with no rows in it. */
      recipe: Checked["recipe"];
      /** The rows for the touch script, when there are few enough to go in the page. */
      rows: PlotData | null;
      /** Otherwise where the script fetches them, the first time a reader touches the graph. A signed link that works for an hour. */
      rowsUrl: string | null;
    }
  | { kind: "chart"; chart: Chart };

/** A rows file, for a graph on a page or on a tile (lib/tiles/load.ts). Files read lately are kept, newest last. A rows file is never changed, so what was read stays true. At 128 KB each at most, about 5 MB. */
const rowsRead = new Map<string, PlotData>();
export async function rowsIn(file: string, exhbt: { id: string; userId: string }): Promise<PlotData | null> {
  const key = `${exhbt.userId} ${exhbt.id} ${file}`, rows = rowsRead.get(key) ?? (await getStore().getGraphRows(file, exhbt.userId, exhbt.id));
  if (!rows) return null;
  rowsRead.delete(key);
  rowsRead.set(key, rows);
  if (rowsRead.size > 40) rowsRead.delete(rowsRead.keys().next().value!);
  return rows;
}

/**
 * What a page draws for a project's graph: the graph from its rows, checked again and drawn in this look, or the
 * plain chart when there is no recipe, the numbers are protected, or anything at all is wrong. It never throws.
 * Drawings are kept in memory while the server stays up (components/graphs/drawn.ts), by recipe, rows and look.
 * `exhbt` is the project the section is in: its rows are read as its owner's and from no other project.
 */
export async function graphToDraw(section: SectionOf<"graph">, exhbt: { id: string; userId: string }, theme: PortfolioTheme): Promise<GraphOnPage> {
  const plain: GraphOnPage = { kind: "chart", chart: asChart(section.chart) };
  if (!section.recipe || isProtected(section.chart)) return plain;
  try {
    const file = rowsFileOf(section.recipe);
    const rows = file ? await rowsIn(file, exhbt) : undefined;
    if (rows === null) return plain;
    const drawn = drawGraph(section.recipe, rows, theme);
    if (!drawn) return plain;
    const { recipe, data } = drawn.graph, inPage = !file && !!data && data.rows <= PLOT_LIMITS.inlineRows;
    return { kind: "graph", id: drawn.id, html: drawn.html, recipe, rows: inPage ? data : null, rowsUrl: file ? await signedFileUrl(file, exhbt.userId) : null };
  } catch (e) {
    console.error("graph not drawn", (e as Error).message);
    return plain;
  }
}
