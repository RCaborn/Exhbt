"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { PlotData } from "@/lib/graphs/recipe";

/*
 * A graph with more than 400 rows keeps them in a file of the project's own (decision 0046). A visitor's page is drawn by
 * the server, which reads that file. The project editor draws in the browser, so it fetches the file: once, for the graph
 * on its page, "See as a visitor", the graph's sheet and the publish step together.
 */

/** Asks for the rows in one of the project's files. Null when they aren't there. */
export type FetchRows = (file: string) => Promise<PlotData | null>;
/** How the open editor asks for them. The loading view has no way yet, and keeps such a graph's place empty until the editor is there. */
export const RowsFrom = createContext<FetchRows | null>(null);

/** Files kept once they have come. A file's rows never change (changed rows are a new file), and the oldest goes first. */
const MOST = 6;
const come = new Map<string, PlotData>(), going = new Map<string, Promise<PlotData | null>>();

/** The rows in a file, fetched once however many ask. One that couldn't be had is asked for again by the next to need it. */
export function rowsOnce(file: string, fetch: FetchRows): Promise<PlotData | null> {
  const had = come.get(file);
  if (had) return Promise.resolve(had);
  let p = going.get(file);
  if (!p) {
    p = fetch(file)
      .catch(() => null)
      .then((rows) => {
        going.delete(file);
        if (rows) come.set(file, rows);
        for (const old of come.keys()) if (come.size > MOST) come.delete(old);
        return rows;
      });
    going.set(file, p);
  }
  return p;
}

export type KeptRows = { rows?: PlotData; state: "ready" | "coming" | "gone" };
/** The rows of a graph that keeps them in `file`. With no file the graph is ready as it is: its rows are in its recipe. */
export function useKeptRows(file: string | null): KeptRows {
  const fetch = useContext(RowsFrom), [got, setGot] = useState<{ file: string; rows: PlotData | null }>();
  useEffect(() => {
    if (!file || !fetch) return;
    let on = true;
    void rowsOnce(file, fetch).then((rows) => void (on && setGot({ file, rows })));
    return () => void (on = false);
  }, [file, fetch]);
  if (!file) return { state: "ready" };
  const rows = got?.file === file ? got.rows : come.get(file);
  return rows ? { rows, state: "ready" } : { state: rows === null ? "gone" : "coming" };
}
