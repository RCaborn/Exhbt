import { LineGraph } from "@/components/graphs/Graph";
import { drawLine } from "@/components/graphs/drawn";
import type { ProjectDress } from "@/components/portfolio/page-ctx";
import { isProtected } from "@/lib/exhbt/charts";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { dressParts } from "./project-dress-parts";

/**
 * What a look brings to a project's page: a new theme's own dress (project-dress-parts.tsx), and the graph a project's
 * steps run into (decision 0053). For a page drawn on the server, and for the lab; an editor takes the same from
 * project-dress-lazy.tsx.
 *
 * A graph is drawn here when its rows are kept inside the project. One whose rows are in a file of their own is drawn
 * as its plain chart, because the page would have to read that file first (graphToDraw, lib/graph-store.ts).
 */
export function projectDress(theme: PortfolioTheme): ProjectDress {
  return {
    ...dressParts(theme),
    theme,
    line: ({ chart, recipe }, { after }) => {
      if (!recipe || isProtected(chart)) return null;
      const drawn = drawLine(recipe, undefined, theme);
      return drawn && { node: <LineGraph recipe={recipe} theme={theme} after={after} />, edges: drawn.meets ? drawn.edges : [] };
    },
  };
}
