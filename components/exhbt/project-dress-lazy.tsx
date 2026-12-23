"use client";

import { lazy, Suspense, type ReactNode } from "react";
import type { ProjectDress } from "@/components/portfolio/page-ctx";
import type { ExhbtDoc } from "@/lib/exhbt/blocks";
import { isProtected, type Chart as ChartData } from "@/lib/exhbt/charts";
import { rowsFileOf } from "@/lib/graph-recipe";
import type { Recipe } from "@/lib/graphs/recipe";
import type { PortfolioTheme } from "@/lib/portfolio-themes";

/** One part of the dress, in a file the browser fetches only for a new theme. */
const Part = lazy(async () => {
  const { dressParts } = await import("./project-dress-parts");
  return {
    default: function DressPart({ theme, data, doc }: { theme: PortfolioTheme; data?: ChartData; doc?: ExhbtDoc }) {
      const dress = dressParts(theme);
      return dress ? <>{data ? dress.chart(data) : doc ? dress.result(doc) : dress.sheet}</> : null;
    },
  };
});

/** The graph a story runs into, with the engine that draws it, fetched only for a project that has one. */
const Line = lazy(async () => {
  const [{ LineGraph }, { drawLine }] = await Promise.all([import("@/components/graphs/Graph"), import("@/components/graphs/drawn")]);
  return {
    default: function StoryLineGraph({ recipe, theme, after, plain }: { recipe: Recipe; theme: PortfolioTheme; after: (foot: ReactNode) => ReactNode; plain: ReactNode }) {
      return drawLine(recipe, undefined, theme) ? <LineGraph recipe={recipe} theme={theme} after={after} /> : <>{plain}{after(null)}</>;
    },
  };
});

const made = new WeakMap<PortfolioTheme, ProjectDress>();

/** `projectDress` for a page drawn in the browser (the editors): the same dress, and nothing more to load on an earlier look until a project tells its story. */
export function projectDressLazy(theme: PortfolioTheme): ProjectDress {
  let dress = made.get(theme);
  if (!dress) {
    dress = {
      theme,
      line: ({ chart, recipe }, { after, plain }) =>
        !recipe || isProtected(chart) || rowsFileOf(recipe)
          ? null
          : {
              node: (
                <Suspense fallback={<div className="min-h-64" />}>
                  <Line recipe={recipe} theme={theme} after={after} plain={plain} />
                </Suspense>
              ),
              edges: [],
            },
      ...(theme.parts && {
      sheet: (
        <Suspense fallback={null}>
          <Part theme={theme} />
        </Suspense>
      ),
      chart: (data) => (
        <Suspense fallback={<div className="min-h-48" />}>
          <Part theme={theme} data={data} />
        </Suspense>
      ),
      result: (doc) => (
        <Suspense fallback={null}>
          <Part theme={theme} doc={doc} />
        </Suspense>
      ),
      }),
    };
    made.set(theme, dress);
  }
  return dress;
}
