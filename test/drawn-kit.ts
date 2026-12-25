/** The small PDFs in test/drawn, each with the numbers it was drawn from (truth.json): matplotlib, seaborn, R, ggplot2, and Excel charts printed by LibreOffice. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readFile, type RawTable, type ReadFile } from "../read";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "drawn");
type V = number | string;
export type Truth = {
  id: string;
  note: string;
  want: "read" | "refuse" | "any";
  graphs: {
    x: string;
    y: string;
    series: {
      name: string | null;
      kind: string;
      opt?: boolean;
      points?: [V, V][];
      bars?: [string, number][];
      cat?: [string, number][];
      bins?: [number, number, number][];
      boxes?: [string, number, number, number, number, number][];
      err?: [number, number][];
    }[];
  }[];
};
export const truth = JSON.parse(readFileSync(join(DIR, "truth.json"), "utf8")) as Truth[];
const kept = new Map<string, Promise<ReadFile>>();
export const drawnPdf = (id: string): Promise<ReadFile> => {
  if (!kept.has(id)) kept.set(id, readFile({ name: `${id}.pdf`, bytes: new Uint8Array(readFileSync(join(DIR, `${id}.pdf`))) }));
  return kept.get(id)!;
};
export const graphsOf = (r: ReadFile): RawTable[] => r.tables.filter((t) => t.from.kind === "pdf-figure");
/** A cell as a number, with a date as its days. */
export const num = (s: V): number =>
  typeof s === "number" ? s : /^\d{4}-\d\d/.test(s) ? Date.parse(s.length === 7 ? `${s}-01` : s.includes("T") ? `${s}Z` : s) / 864e5 : Number(s);
