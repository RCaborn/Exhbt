import type { CSSProperties, ReactNode } from "react";
import { graphPairs, graphVars, plated } from "@/lib/graph-vars";
import { DEFAULT_THEME, type PortfolioTheme } from "@/lib/portfolio-themes";
import { CSS } from "./css";
import type { Layer } from "./draw";
import { drawGraph, drawLine, drawStep } from "./drawn";
import { GraphFeel } from "./GraphFeel";
import { Meet } from "./Meet";

/** A recipe and its rows as they are stored. Both are checked again before anything is drawn. */
type Source = { recipe: unknown; rows?: unknown; theme?: PortfolioTheme };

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

/**
 * One graph on a page (decision 0046): the title that says the result, the drawing, how it was tested and the
 * numbers. Put it inside the look's wrapper, on the look's figure colour, in a box of any width. It is whole
 * without a script: the server draws it and the stylesheet picks the width. `fallback` is the plain chart
 * stored beside the recipe, shown when the recipe doesn't agree with its rows.
 */
export function Graph({ recipe, rows, theme = DEFAULT_THEME, fallback = null }: Source & { fallback?: ReactNode }) {
  const drawn = drawGraph(recipe, rows, theme);
  if (!drawn) return fallback;
  return (
    <Box theme={theme}>
      <GraphFeel key={drawn.id} graph={drawn.graph}>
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
export function LineGraph({ recipe, rows, theme = DEFAULT_THEME, after }: Source & { after?: (foot: ReactNode) => ReactNode }) {
  const drawn = drawLine(recipe, rows, theme);
  if (!drawn) return null;
  return (
    <Box theme={theme} line>
      <Meet marked={drawn.meets ? drawn.marked : null}>
        <GraphFeel key={drawn.id} graph={drawn.graph}>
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
export function GraphStep({ recipe, rows, theme = DEFAULT_THEME, upTo, small, spoken }: Source & { upTo: Layer; small?: boolean; spoken?: boolean }) {
  const html = drawStep(recipe, rows, theme, upTo, small);
  if (!html) return null;
  return (
    <Box theme={theme} small={small}>
      <div aria-hidden={spoken ? undefined : true} dangerouslySetInnerHTML={{ __html: html }} />
    </Box>
  );
}
