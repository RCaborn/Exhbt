/**
 * Reads the points back out of the graphs in a PDF, from its drawing commands. No AI, no picture reading, and nothing here needs
 * Node: it runs in a browser's worker, and is loaded only when a PDF is read (pdf-drawn.ts).
 *
 * For each page (page.ts):
 *   1. the page's commands are replayed to get every painted shape (shapes.ts)
 *   2. its text is joined into runs with a place and a direction (words.ts)
 *   3. boxes that could be a plot area are found (frames.ts)
 *   4. each box's labels are fitted to a scale; a graph needs both axes (axes.ts, labels.ts, scales.ts)
 *   5. the shapes inside are sorted (marks.ts, markers.ts, legend.ts) and read (bars.ts, sets.ts, strokes.ts, lines.ts, names.ts, values.ts)
 *   6. what was read is laid back over the page (laid-over.ts), what is left over is counted (unnamed.ts), and the graph is judged (judge.ts)
 */
import type { Graph } from "./types";
import { readPage, type Page, type PageRead } from "./page";
import { codesOf, type OpNames } from "./shapes";

export { GATE } from "./judge";

export type { Graph } from "./types";
export type Doc = { numPages: number; getPage: (n: number) => Promise<Page> };
export type Found = { pages: number; graphs: Graph[]; pictures: PageRead["pictures"]; errors: { page: number; error: string }[] };

/** Every graph in a PDF. `pdf` is a pdf.js document, `OPS` its operator codes. */
export async function extractGraphs(pdf: Doc, OPS: OpNames, opts: { maxPages?: number; debug?: boolean } = {}): Promise<Found> {
  const codes = codesOf(OPS),
    graphs: Graph[] = [],
    pictures: Found["pictures"] = [],
    errors: Found["errors"] = [];
  for (let i = 1; i <= Math.min(pdf.numPages, opts.maxPages ?? 400); i++) {
    const page = await pdf.getPage(i);
    try {
      let r = await readPage(page, i, codes);
      // a page of sideways words is read again turned, when nothing was read or when a graph's own labels all lie on their side
      if ((r.lying || !r.graphs.some((g) => g.status === "read")) && (r.sideways ?? 0) >= 6 && r.sidewaysText! > r.flatText!)
        for (const t of [90, 270]) {
          const q = await readPage(page, i, codes, t);
          if (q.graphs.some((g) => g.status === "read")) {
            q.graphs.forEach((g) => (g.turned = t));
            r = { ...q, pictures: r.pictures };
            break;
          }
        }
      graphs.push(...r.graphs);
      pictures.push(...r.pictures);
      if (r.tooMany) errors.push({ page: i, error: `${r.tooMany} drawn shapes on one page, which is more than this reader takes on` });
      if (r.unreadable) errors.push({ page: i, error: "path data in a form this reader doesn't know" });
    } catch (e) {
      errors.push({ page: i, error: String((e as Error)?.message ?? e) });
      if (opts.debug) throw e;
    }
    page.cleanup?.();
  }
  return { pages: pdf.numPages, graphs, pictures, errors };
}
