import { squash } from "./num";
import { GRID_ROWS, type RawTable, type ReadFile } from "./read";

/**
 * Graphs read back out of a PDF's own drawing, with the reader in ../pdf/extract.mjs. The site doesn't have that reader yet: its copy
 * of this file does nothing, and a PDF gives its words.
 */
type Series = { name: string | null; kind: string; points?: [number, number][]; bars?: [string | number, number][] };
type Figure = {
  page: number;
  status: string;
  confidence: number;
  xLabel?: string;
  yLabel?: string;
  caption?: string;
  title?: string;
  x?: { scale?: string };
  y?: { scale?: string };
  series: Series[];
};

export async function drawnIn(pdf: unknown, file: string, out: ReadFile): Promise<void> {
  const { getResolvedPDFJS } = await import("unpdf");
  const { extractGraphs } = (await import("../pdf/extract.mjs" as string)) as {
    extractGraphs: (pdf: unknown, ops: unknown) => Promise<{ graphs: Figure[] }>;
  };
  const { OPS } = await getResolvedPDFJS();
  const found = await extractGraphs(pdf, OPS);
  found.graphs
    .filter((g) => g.status === "read")
    .forEach((g) => {
      const t = figureTable(g, file);
      if (!t) return;
      out.tables.push(t);
      out.grids!.push({
        name: `${file}, ${t.from.part}`,
        from: t.from,
        cells: [t.head, ...t.rows.slice(0, GRID_ROWS - 1)],
        at: Array.from({ length: Math.min(GRID_ROWS, t.rows.length + 1) }, (_, k) => k + 1),
        n: t.rows.length + 1,
      });
    });
  const unsure = found.graphs.filter((g) => g.status !== "read").length;
  if (unsure)
    out.problems.push(
      `${unsure} ${unsure === 1 ? "graph" : "graphs"} in ${file} couldn't be read back with confidence, so ${unsure === 1 ? "it isn't" : "they aren't"} used.`,
    );
}

export function figureTable(g: Figure, file: string): RawTable | null {
  // A straight line of two points is a trend or a limit the person drew. It isn't a reading.
  const sets = g.series.filter((s) => s.kind !== "straight line" && (s.points ?? s.bars)?.length);
  if (!sets.length) return null;
  const many = sets.length > 1,
    bars = sets.every((s) => s.bars),
    clean = (s: string | undefined, or: string) => squash(s ?? "").slice(0, 40) || or;
  // Axes scaled as dates give ISO days or day counts; both read as text here and are typed later.
  const cell = (v: string | number) => String(typeof v === "number" ? Number(v.toPrecision(10)) : v);
  const x = clean(g.xLabel, bars ? "Name" : "Across"),
    y0 = clean(g.yLabel, "Value"),
    y = y0 === x ? `${y0} (up)` : y0;
  const rows = sets.flatMap((s, i) => (s.points ?? s.bars ?? []).map((p) => [cell(p[0]), cell(p[1]), ...(many ? [s.name ?? `set ${i + 1}`] : [])]));
  const no = /fig(?:ure|\.)?\s*(\d+(?:\.\d+)?)/i.exec(g.caption ?? "")?.[1];
  return {
    from: { kind: "pdf-figure", file, part: no ? `figure ${no} on page ${g.page}` : `page ${g.page}` },
    head: [x, y, ...(many ? ["Set"] : [])],
    rows,
    caption: g.caption,
    confirm: true,
  };
}
