import type { CSSProperties, ReactNode } from "react";
import { graphPairs, graphVars, plated } from "@/lib/graph-vars";
import { DEFAULT_THEME, type PortfolioTheme } from "@/lib/portfolio-themes";
import { CSS } from "./css";
import type { Checked } from "./draw";
import type { Step } from "./draw/core";
import { drawGraph, drawLine, drawStep } from "./drawn";
import { GraphFeel } from "./GraphFeel";
import { Meet } from "./Meet";

/** A recipe and its rows as they are stored. Both are checked again before anything is drawn. */
type Source = { recipe: unknown; rows?: unknown; theme?: PortfolioTheme };
/** Where a browser may fetch the rows of a graph that has too many to go in the page, or null when it can't: that graph is a picture. Left out, the rows go with it. */
type Hand = { rowsUrl?: string | null };

/** The variables, and the stylesheet once a page however many graphs it has. */
function Box({ theme, small, line, children }: { theme: PortfolioTheme; small?: boolean; line?: boolean; children: ReactNode }) {
  const { more, paper } = graphPairs(theme);
  const vars = { ...graphVars(theme), "--g-strong-more": more.strong, "--g-soft-more": more.soft, "--g-strong-paper": paper.strong, "--g-soft-paper": paper.soft } as CSSProperties;
  return (
    <div className="graph" data-small={small || undefined} data-line={line || undefined} data-plate={(line && plated(theme)) || undefined} style={vars}>
      <style href="exhbt-graph" precedence="medium">
        {CSS}
      </style>
      {children}
    </div>
  );
}

/** What the script that answers a hand is sent: the graph with its rows, or without them and where they are. */
const hand = (graph: Checked, rowsUrl?: string | null) => (rowsUrl === undefined ? { graph } : { graph: { recipe: graph.recipe }, rowsUrl });

/**
 * One graph on a page (decision 0046): the title that says the result, the drawing, how it was tested and the
 * numbers. Put it inside the look's wrapper, on the look's figure colour, in a box of any width. It is whole
 * without a script: the server draws it and the stylesheet picks the width. `fallback` is the plain chart
 * stored beside the recipe, shown when the recipe doesn't agree with its rows.
 */
export function Graph({ recipe, rows, theme = DEFAULT_THEME, fallback = null, rowsUrl }: Source & Hand & { fallback?: ReactNode }) {
  const drawn = drawGraph(recipe, rows, theme);
  if (!drawn) return fallback;
  return (
    <Box theme={theme}>
      <GraphFeel key={drawn.id} {...hand(drawn.graph, rowsUrl)}>
        <div dangerouslySetInnerHTML={{ __html: drawn.html }} />
      </GraphFeel>
    </Box>
  );
}

/**
 * The graph at the end of a project's line of steps (decision 0053): the drawing alone, with the line coming into it.
 * `after` is given the rest of the figure (its title, how it was tested, the numbers) and puts it behind a press. The
 * line itself is drawn by components/exhbt/story-css.ts, so this goes inside a StoryLine. Null when the recipe doesn't
 * agree with its rows.
 */
export function LineGraph({ recipe, rows, theme = DEFAULT_THEME, after, rowsUrl }: Source & Hand & { after?: (foot: ReactNode) => ReactNode }) {
  const drawn = drawLine(recipe, rows, theme);
  if (!drawn) return null;
  return (
    <Box theme={theme} line>
      <Meet marked={drawn.meets ? drawn.marked : null}>
        <GraphFeel key={drawn.id} {...hand(drawn.graph, rowsUrl)}>
          <div dangerouslySetInnerHTML={{ __html: drawn.plot }} />
          {after?.(<div dangerouslySetInnerHTML={{ __html: drawn.foot }} />)}
        </GraphFeel>
      </Meet>
    </Box>
  );
}

/**
 * The drawing up to one layer, for the steps of a project's story: ground, marks, groups, guides, finding.
 * Every step is drawn to the same plan, so going from one to the next moves nothing. `small` is 150 by 100
 * and has no words. The words beside the step carry the meaning, so it is hidden from a screen reader unless
 * `spoken`.
 */
export function GraphStep({ recipe, rows, theme = DEFAULT_THEME, upTo, small, spoken }: Source & { upTo: Step; small?: boolean; spoken?: boolean }) {
  const html = drawStep(recipe, rows, theme, upTo, small);
  if (!html) return null;
  return (
    <Box theme={theme} small={small}>
      <div aria-hidden={spoken ? undefined : true} dangerouslySetInnerHTML={{ __html: html }} />
    </Box>
  );
}
