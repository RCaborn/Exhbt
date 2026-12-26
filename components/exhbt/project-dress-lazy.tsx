"use client";

import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Chart } from "@/components/charts/Chart";
import type { Depths } from "@/components/graphs/depths";
import { useKeptRows } from "@/components/graphs/kept-rows";
import type { ProjectDress } from "@/components/portfolio/page-ctx";
import type { ExhbtDoc, SectionOf } from "@/lib/exhbt/blocks";
import { isProtected, type Chart as ChartData } from "@/lib/exhbt/charts";
import { rowsFileOf } from "@/lib/graph-recipe";
import type { PlotData, Recipe } from "@/lib/graphs/recipe";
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

type Drawn = { recipe: Recipe; theme: PortfolioTheme; plain: ReactNode; visitor: boolean };
/** What more a graph can say to a visitor (decision 0057). On the live page the server works it out. "See as a visitor" fetches the code for it once the graph stands there, and without it the graph has its numbers under it as ever. */
function useDepths(visitor: boolean, recipe: Recipe, rows: PlotData | undefined, theme: PortfolioTheme, line = false): Depths | undefined {
  const [got, setGot] = useState<{ recipe: Recipe; rows?: PlotData; theme: PortfolioTheme; depths?: Depths }>();
  useEffect(() => {
    if (!visitor) return;
    let on = true;
    import("@/components/graphs/depths").then((m) => void (on && setGot({ recipe, rows, theme, depths: m.depthsOf(recipe, rows, theme, { line }) })), () => {});
    return () => void (on = false);
  }, [visitor, recipe, rows, theme, line]);
  return visitor && got?.recipe === recipe && got.rows === rows && got.theme === theme ? got.depths : undefined;
}
/** A project's graph from its own rows, with the engine that draws it, fetched only for a project that has one. Where the code, or a long graph's rows, can't be fetched it is the plain chart kept beside it. */
const OnCard = lazy(async () => {
  const [{ Graph }, { useForms }] = await Promise.all([import("@/components/graphs/Graph"), import("@/components/graphs/form-code")]);
  return {
    default: function CardGraph({ recipe, theme, plain, visitor }: Drawn) {
      const code = useForms(recipe.form), { rows, state } = useKeptRows(rowsFileOf(recipe)), depths = useDepths(visitor, recipe, rows, theme);
      if (code === "gone" || state === "gone") return plain;
      return code === "ready" && state === "ready" ? <Graph recipe={recipe} rows={rows} theme={theme} depths={depths} fallback={plain} /> : <div className="min-h-96" />;
    },
  };
});
/** The same at the end of a story's line. */
const OnLine = lazy(async () => {
  const [{ LineGraph }, { drawLine }, { useForms }] = await Promise.all([import("@/components/graphs/Graph"), import("@/components/graphs/drawn"), import("@/components/graphs/form-code")]);
  return {
    default: function StoryLineGraph({ recipe, theme, after, plain, visitor }: Drawn & { after: (foot: ReactNode) => ReactNode }) {
      const code = useForms(recipe.form), { rows, state } = useKeptRows(rowsFileOf(recipe)), depths = useDepths(visitor, recipe, rows, theme, true);
      if (code === "coming" || state === "coming") return <div className="min-h-64" />;
      return code === "ready" && state === "ready" && drawLine(recipe, rows, theme) ? <LineGraph recipe={recipe} rows={rows} theme={theme} depths={depths} after={after} /> : <>{plain}{after(null)}</>;
    },
  };
});
/** The recipe of a graph that can be drawn here. */
const drawable = (s?: SectionOf<"graph">) => (s?.recipe && !isProtected(s.chart) ? s.recipe : null);

const made = [new WeakMap<PortfolioTheme, ProjectDress>(), new WeakMap<PortfolioTheme, ProjectDress>()] as const;

/** `projectDress` for a page drawn in the browser (the editors): the same dress, and nothing more to load on an earlier look until a project has a graph of its own rows. `visitor` is "See as a visitor", where a graph has the buttons its live page gives it. */
export function projectDressLazy(theme: PortfolioTheme, visitor = false): ProjectDress {
  const kept = made[visitor ? 1 : 0];
  let dress = kept.get(theme);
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
            <OnCard recipe={recipe} theme={theme} plain={plain} visitor={visitor} />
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
                <OnLine recipe={recipe} theme={theme} after={after} plain={plain} visitor={visitor} />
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
    kept.set(theme, dress);
  }
  return dress;
}
