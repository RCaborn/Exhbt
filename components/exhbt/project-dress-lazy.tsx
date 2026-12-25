"use client";

import { lazy, Suspense, type ReactNode } from "react";
import { Chart } from "@/components/charts/Chart";
import type { ProjectDress } from "@/components/portfolio/page-ctx";
import type { ExhbtDoc, SectionOf } from "@/lib/exhbt/blocks";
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

type Drawn = { recipe: Recipe; theme: PortfolioTheme; plain: ReactNode };
/** A project's graph from its own rows, with the engine that draws it, fetched only for a project that has one. Where the code can't be fetched it is the plain chart kept beside it. */
const OnCard = lazy(async () => {
  const [{ Graph }, { useForms }] = await Promise.all([import("@/components/graphs/Graph"), import("@/components/graphs/form-code")]);
  return {
    default: function CardGraph({ recipe, theme, plain }: Drawn) {
      const code = useForms(recipe.form);
      return code === "ready" ? <Graph recipe={recipe} theme={theme} fallback={plain} /> : code === "gone" ? plain : <div className="min-h-96" />;
    },
  };
});
/** The same at the end of a story's line. */
const OnLine = lazy(async () => {
  const [{ LineGraph }, { drawLine }, { useForms }] = await Promise.all([import("@/components/graphs/Graph"), import("@/components/graphs/drawn"), import("@/components/graphs/form-code")]);
  return {
    default: function StoryLineGraph({ recipe, theme, after, plain }: Drawn & { after: (foot: ReactNode) => ReactNode }) {
      const code = useForms(recipe.form);
      if (code === "coming") return <div className="min-h-64" />;
      return code === "ready" && drawLine(recipe, undefined, theme) ? <LineGraph recipe={recipe} theme={theme} after={after} /> : <>{plain}{after(null)}</>;
    },
  };
});
/** The recipe of a graph that can be drawn here. One whose rows are in a file is its plain chart: the browser hasn't got them. */
const drawable = (s?: SectionOf<"graph">) => (s?.recipe && !isProtected(s.chart) && !rowsFileOf(s.recipe) ? s.recipe : null);

const made = new WeakMap<PortfolioTheme, ProjectDress>();

/** `projectDress` for a page drawn in the browser (the editors): the same dress, and nothing more to load on an earlier look until a project has a graph of its own rows. */
export function projectDressLazy(theme: PortfolioTheme): ProjectDress {
  let dress = made.get(theme);
  if (!dress) {
    dress = {
      theme,
      chart: (data, s) => {
        const recipe = drawable(s);
        const plain = theme.parts ? (
          <Suspense fallback={<div className="min-h-48" />}>
            <Part theme={theme} data={data} />
          </Suspense>
        ) : (
          <Chart data={data} />
        );
        return recipe ? (
          <Suspense fallback={<div className="min-h-96" />}>
            <OnCard recipe={recipe} theme={theme} plain={plain} />
          </Suspense>
        ) : (
          plain
        );
      },
      line: (s, { after, plain }) => {
        const recipe = drawable(s);
        return (
          recipe && {
            node: (
              <Suspense fallback={<div className="min-h-64" />}>
                <OnLine recipe={recipe} theme={theme} after={after} plain={plain} />
              </Suspense>
            ),
            edges: [],
          }
        );
      },
      ...(theme.parts && {
        sheet: (
          <Suspense fallback={null}>
            <Part theme={theme} />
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
