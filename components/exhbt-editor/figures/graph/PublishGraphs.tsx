"use client";

import "../../css/graph.css";
import { lazy, Suspense } from "react";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { Button } from "@/components/ui/Button";
import { graphsLeft, type SectionOf } from "@/lib/exhbt/blocks";
import { isSaid, rowsFileOf } from "@/lib/graph-recipe";
import { isForm, type Recipe } from "@/lib/graphs/recipe";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { useEnv, useUi } from "../../context";
import { useDoc } from "../../store";
import { wordsOf } from "./words";

const Graph = lazy(async () => {
  const [{ Graph }, { useForms }] = await Promise.all([import("@/components/graphs/Graph"), import("@/components/graphs/form-code")]);
  return {
    default: function PublishGraph({ recipe, theme }: { recipe: Recipe; theme: PortfolioTheme }) {
      const code = useForms(recipe.form);
      if (code === "gone") return <p>{`This graph can't be shown here just now: ${wordsOf(recipe.title, recipe).text}.`}</p>;
      return code === "ready" ? <Graph recipe={recipe} theme={theme} /> : <div className="min-h-48" />;
    },
  };
});
/** The plain chart a visitor gets of a graph whose rows are kept in a file, in the page's own look. */
const Plain = lazy(async () => {
  const { projectDressLazy } = await import("@/components/exhbt/project-dress-lazy");
  return { default: ({ section, theme }: { section: SectionOf<"graph">; theme: PortfolioTheme }) => <>{projectDressLazy(theme).chart!(section.chart, section)}</> };
});
/** Whether the graph names its rows. The newer forms all can, and a press says each row's own record. */
const names = (r: Recipe) => !!r.small || !isForm(r.form) || (!!r.data && "in" in r.data && r.data.in.cols.some((c) => c.type === "label" && c.text?.some(Boolean)));

/**
 * What the publish step says about graphs drawn from the person's own rows (decision 0046). One nobody has said is right
 * is named, with the way to it: publishing goes ahead without it. Before the first publish (`first`), one plain line says
 * who can read the rows. Names of rows are left off, except in a small table, where they are the graph: that one is shown
 * with its names, beside the way to protect it or draw another.
 */
export function PublishGraphs({ first }: { first: boolean }) {
  const ui = useUi(), env = useEnv(), doc = useDoc((d) => d);
  const left = graphsLeft(doc), out = doc.sections.flatMap((s) => (s.kind === "graph" && s.recipe && isSaid(s) ? [{ id: s.id, title: s.chart.title, recipe: s.recipe, section: s }] : []));
  // A graph with more than 400 rows is a plain chart on the page, whenever it is published: the drawing the person made isn't there.
  const long = out.filter((g) => rowsFileOf(g.recipe)), short = out.filter((g) => !rowsFileOf(g.recipe));
  const named = short.filter((g) => names(g.recipe)), plain = short.length > named.length;
  const open = (id: string) => {
    ui.close();
    // The closing sheet gives the focus back first (paths.ts, useShowMe).
    setTimeout(() => ui.open("chart", id), 50);
  };
  if (!left.length && !long.length && !(first && out.length)) return null;
  return (
    <div className="xe-sheet-stack" data-publish-graphs>
      {left.map((g) => (
        <div key={g.id} className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-graphite">{`“${g.title}” stays off your page until you've checked it.`}</p>
          <Button size="sm" label={`Show me: ${g.title}`} onClick={() => open(g.id)}>
            Show me
          </Button>
        </div>
      ))}
      {long.map((g) => (
        <div key={g.id} className="xe-graph" data-publish-plain>
          <p className="text-sm text-graphite">{`“${g.title}” has more than 400 rows, so your page shows this plain version of it. Check that it still says what you want it to.`}</p>
          <div {...lookAttrs(env.theme)} style={themeStyle(env.theme)} className="xe-graph-look">
            <Suspense fallback={<div className="min-h-48" />}>
              <Plain section={g.section} theme={env.theme} />
            </Suspense>
          </div>
          <div>
            <Button size="sm" label={`Change: ${g.title}`} onClick={() => open(g.id)}>
              Change it
            </Button>
          </div>
        </div>
      ))}
      {first && plain && <p className="text-sm text-graphite">Anyone who opens your page can read the rows behind its graphs. Row names are left off.</p>}
      {first && named.length > 0 && (
        <>
          <p className="text-sm text-graphite">{`Anyone who opens your page can read the names and numbers in ${named.length === 1 ? "this graph" : "these graphs"}.`}</p>
          {named.map((g) => (
            <div key={g.id} className="xe-graph">
              <div {...lookAttrs(env.theme)} style={themeStyle(env.theme)} className="xe-graph-look">
                <Suspense fallback={<div className="min-h-48" />}>
                  <Graph recipe={{ ...g.recipe, misses: ["before it is published"] }} theme={env.theme} />
                </Suspense>
              </div>
              <div>
                <Button size="sm" label={`Protect or change: ${g.title}`} onClick={() => open(g.id)}>
                  Protect or change it
                </Button>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
