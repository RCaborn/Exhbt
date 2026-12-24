import "server-only";
import type { TileProject } from "@/components/portfolio/tiles/tile-ctx";
import { rowsIn } from "../graph-store";
import { rowsFileOf } from "../graph-recipe";
import type { HomeProject } from "../portfolio-home";
import { getStore, type ExhbtRecord } from "../store";
import { tileOf } from "./tile";

/**
 * What a wall of tiles needs that a page doesn't hold already (decision 0050): each project's words, from its published
 * copy and never its draft, and the rows its graph is drawn from. Only for the projects the page has been given, so
 * whether a project may be seen is decided where it always was (lib/portfolio.ts, lib/job-links.ts).
 */
export async function tilesFor(projects: readonly HomeProject[]): Promise<Record<string, Omit<TileProject, "project">>> {
  const all = await Promise.all(
    projects.map(async (project) => {
      const e = await getStore().getExhbt(project.id);
      return e?.published ? [[project.id, await withRows(tileOf(project, e.published), e)] as const] : [];
    }),
  );
  return Object.fromEntries(all.flat());
}

/** The same for tiles already made, on a page for a job. */
export const withGraphs = (tiles: readonly TileProject[]): Promise<TileProject[]> =>
  Promise.all(tiles.map(async (t) => (t.graph && rowsFileOf(t.graph.recipe) ? withRows(t, await getStore().getExhbt(t.project.id)) : t)));

/** A graph's rows are in its recipe, or, when there are many, in a private file of the project's. Without them the tile shows the graph's kept shape, or its plain chart. */
async function withRows(tile: TileProject, e: Pick<ExhbtRecord, "id" | "userId"> | null): Promise<TileProject> {
  const file = tile.graph && rowsFileOf(tile.graph.recipe);
  if (!file) return tile;
  const rows = e && (await rowsIn(file, e));
  return { ...tile, graph: rows ? { ...tile.graph!, rows } : undefined };
}
