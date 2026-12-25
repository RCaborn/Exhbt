import "server-only";
import { drawGraph } from "@/components/graphs/drawn";
import type { Checked } from "@/components/graphs/draw";
import type { ExhbtDoc, SectionOf } from "./exhbt/blocks";
import { asChart, isProtected, type Chart } from "./exhbt/charts";
import { signedFileUrl } from "./files";
import { checkGraph, newGraphSection, recipeKept, type GraphChecked } from "./graph-check";
import { GraphAskSchema, rowsFileOf, type GraphAsk } from "./graph-recipe";
import "./graphs/forms/all";
import { PLOT_LIMITS, type PlotData, type Recipe } from "./graphs/recipe";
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

/** What may come with a graph: the other of its pair with its own rows, and what the page asks about the two. */
export type GraphMore = { other?: unknown; otherRows?: unknown; ask?: unknown };

/**
 * A graph as the engine made it (its recipe, and its rows beside it or inside), checked and ready to put in the
 * project: a whole section, with its plain chart, that nobody has said is right yet. Up to 400 rows come back inside it.
 * More are written to one private file of the project's, counted against the plan's storage. A recipe that already
 * points at a file of this project's is checked against it, and the file stays. The doc isn't touched: the caller puts
 * the section in the project and saves it as it saves any other, and the store checks it once more.
 *
 * The other graph of the pair is kept under the same limits. If it doesn't hold up, or its rows don't fit the plan's
 * storage, the section comes back without it. With `ask.quotes`, a number typed into the words that no sentence has is
 * refused.
 */
export async function saveGraph(userId: string, exhbtId: string, sectionId: string, recipe: unknown, rows?: unknown, more: GraphMore = {}): Promise<GraphSaved> {
  const store = getStore();
  const exhbt = await store.getExhbt(exhbtId);
  if (!exhbt || exhbt.userId !== userId) return refuse(404, "Project not found.");
  const asked = GraphAskSchema.safeParse(more.ask), ask: GraphAsk | undefined = asked.success ? asked.data : undefined;
  type Kept = { ok: true; g: GraphChecked; data: Recipe["data"] } | Extract<GraphSaved, { ok: false }>;
  const keep = async (sent: unknown, own: unknown): Promise<Kept> => {
    const file = own === undefined ? rowsFileOf(sent) : null, stored = file ? await store.getGraphRows(file, userId, exhbtId) : undefined;
    if (file && !stored) return { ok: false, status: 422, reason: "The graph's rows aren't there." };
    const g = checkGraph(sent, stored ?? own, { quotes: ask?.quotes, strict: !!ask?.quotes });
    if (!g.ok) return { ok: false, status: 422, reason: g.why };
    if (file) return { ok: true, g, data: { file, rows: g.rows?.rows ?? 0 } };
    if (!g.long || !g.rows) return { ok: true, g, data: g.rows && { in: g.rows } };

    const caps = limitsFor(await getPlan(userId)), bytes = new TextEncoder().encode(JSON.stringify(g.rows)).length;
    if ((await store.storageBytesUsed(userId)) + bytes > caps.storageMbTotal * MB) {
      return { ok: false, status: 413, reason: `That would take you over your plan's ${caps.storageMbTotal} MB of storage. Remove a file first.` };
    }
    try {
      return { ok: true, g, data: { file: await store.putGraphRows(userId, exhbtId, g.rows), rows: g.rows.rows } };
    } catch (e) {
      console.error("graph rows not stored", (e as Error).message);
      return { ok: false, status: 502, reason: "We couldn't save the graph just now. Try again in a moment." };
    }
  };
  const shown = await keep(recipe, rows);
  if (!shown.ok) return shown;
  const other = more.other ? await keep(more.other, more.otherRows ?? undefined) : null;
  if (other && !other.ok) console.error("the other graph not kept", other.reason);
  return { ok: true, section: newGraphSection(sectionId, shown.g, shown.data, { ask, ...(other?.ok ? { other: recipeKept(other.g, other.data) } : {}) }) };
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
 * The rows of a project's graphs that keep them in a file of their own, by the file's id, for the page to draw them from
 * and a reader's browser to fetch (projectDress, components/exhbt/project-dress.tsx). The address is a signed one that
 * works for an hour. A file that can't be read is left out, and its graph is drawn as its plain chart. It never throws.
 */
export async function graphFiles(doc: Pick<ExhbtDoc, "sections">, exhbt: { id: string; userId: string }): Promise<Map<string, { rows: PlotData; url: string | null }>> {
  const files = doc.sections.flatMap((s) => (s.kind === "graph" && !isProtected(s.chart) ? (rowsFileOf(s.recipe) ?? []) : []));
  const read = await Promise.all(
    files.map(async (file) => {
      try {
        const rows = await rowsIn(file, exhbt);
        return rows ? [[file, { rows, url: await signedFileUrl(file, exhbt.userId) }] as const] : [];
      } catch (e) {
        console.error("graph rows not read", (e as Error).message);
        return [];
      }
    }),
  );
  return new Map(read.flat());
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
