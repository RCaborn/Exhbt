import { Chart } from "@/components/charts/Chart";
import { Graph, LineGraph } from "@/components/graphs/Graph";
import { drawLine } from "@/components/graphs/drawn";
import type { ProjectDress } from "@/components/portfolio/page-ctx";
import type { SectionOf } from "@/lib/exhbt/blocks";
import { isProtected } from "@/lib/exhbt/charts";
import { rowsFileOf } from "@/lib/graph-recipe";
import "@/lib/graphs/forms/all";
import type { PlotData } from "@/lib/graphs/recipe";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { dressParts } from "./project-dress-parts";

/** The rows of the graphs that keep them in a file of their own, by the file's id, with where a visitor's browser may fetch them (graphFiles, lib/graph-store.ts). */
export type GraphFiles = ReadonlyMap<string, { rows: PlotData; url: string | null }>;

/**
 * What a look brings to a project's page: a new theme's own dress (project-dress-parts.tsx), and the project's graph drawn
 * from its own rows (decision 0046), on its card or at the end of its line of steps (decision 0053). For a page drawn on
 * the server, and for the lab; an editor takes the same from project-dress-lazy.tsx.
 *
 * `files` are the graphs with too many rows to keep inside the project. Without its rows such a graph is drawn as its plain
 * chart, as is any whose numbers are protected.
 */
export function projectDress(theme: PortfolioTheme, files?: GraphFiles): ProjectDress {
  const parts = dressParts(theme);
  const source = ({ chart, recipe }: SectionOf<"graph">) => {
    if (!recipe || isProtected(chart)) return null;
    const file = rowsFileOf(recipe), kept = file ? files?.get(file) : undefined;
    return file && !kept ? null : { recipe, rows: kept?.rows, rowsUrl: kept?.url, theme };
  };
  return {
    ...parts,
    theme,
    chart: (data, s) => {
      const plain = parts ? parts.chart(data) : <Chart data={data} />, of = s && source(s);
      return of ? <Graph {...of} fallback={plain} /> : plain;
    },
    line: (s, { after }) => {
      const of = source(s), drawn = of && drawLine(of.recipe, of.rows, theme);
      return drawn && { node: <LineGraph {...of} after={after} />, edges: drawn.meets ? drawn.edges : [] };
    },
  };
}
