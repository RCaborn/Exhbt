import { useEffect, useMemo, useState } from "react";
import type { PortfolioData } from "@/app/(app)/portfolio/load";
import type { TileProject } from "@/components/portfolio/tiles/tile-ctx";
import { rowsFileOf } from "@/lib/graph-recipe";

/*
 * The rows of a graph with more of them than a project holds (decision 0050) are in a file of their own, and the page
 * comes without them: the editor fetches them once it is up, one file at a time, and puts them in the page's data in one
 * go, so its tiles are drawn again once. Until then, or if a file can't be had, such a tile has what it has without them.
 */

type Rows = ReadonlyMap<string, unknown>;
type Tile = Omit<TileProject, "project">;

/** The page's data with every tile's rows in it, as they come. */
export function useTileRows(data: PortfolioData): PortfolioData {
  const [rows, setRows] = useState<Rows>(() => new Map());
  const urls = data.graphRows;
  useEffect(() => {
    const wanted = Object.entries(urls ?? {}).filter(([file]) => !rows.has(file));
    if (!wanted.length) return;
    const stop = new AbortController();
    void (async () => {
      const got = new Map(rows);
      for (const [file, url] of wanted) {
        try {
          const r = await fetch(url, { signal: stop.signal });
          // A file that can't be had isn't asked for again in this visit.
          got.set(file, r.ok ? await r.json() : null);
        } catch {
          if (stop.signal.aborted) return;
          got.set(file, null);
        }
      }
      setRows(got);
    })();
    return () => stop.abort();
  }, [urls, rows]);
  return useMemo(() => (rows.size ? withRows(data, rows) : data), [data, rows]);
}

function withRows(data: PortfolioData, rows: Rows): PortfolioData {
  // One tile is often both the page's and what a visitor sees: it stays one.
  const made = new Map<Tile, Tile>();
  const fill = <T extends { tile?: Tile }>(p: T): T => {
    const { tile } = p;
    const got = tile?.graph && rows.get(rowsFileOf(tile.graph.recipe) ?? "");
    if (!tile || !got) return p;
    if (!made.has(tile)) made.set(tile, { ...tile, graph: { ...tile.graph!, rows: got } });
    return { ...p, tile: made.get(tile)! };
  };
  return {
    ...data,
    builder: { ...data.builder, projects: data.builder.projects.map(fill) },
    visitor: { ...data.visitor, published: data.visitor.published.map(fill) },
  };
}
