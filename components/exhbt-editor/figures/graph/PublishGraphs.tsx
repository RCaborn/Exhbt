"use client";

import "../../css/graph.css";
import { lazy, Suspense, useContext, useEffect, useState } from "react";
import { rowsOnce, RowsFrom } from "@/components/graphs/kept-rows";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { Button } from "@/components/ui/Button";
import { graphsLeft } from "@/lib/exhbt/blocks";
import { isSaid, rowsFileOf } from "@/lib/graph-recipe";
import { isForm, type PlotData, type Recipe } from "@/lib/graphs/recipe";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { useEnv, useUi } from "../../context";
import { useDoc } from "../../store";
import { wordsOf } from "./words";

const Graph = lazy(async () => {
  const [{ Graph }, { useForms }] = await Promise.all([import("@/components/graphs/Graph"), import("@/components/graphs/form-code")]);
  return {
    /** `rows`: the rows of a graph that keeps them in a file, once they have come; null when they couldn't be fetched. */
    default: function PublishGraph({ recipe, rows, theme }: { recipe: Recipe; rows?: PlotData | null; theme: PortfolioTheme }) {
      const code = useForms(recipe.form), file = rowsFileOf(recipe);
      if (code === "gone" || (file && rows === null)) return <p>{`This graph can't be shown here just now: ${wordsOf(recipe.title, recipe).text}.`}</p>;
      return code === "ready" && (!file || rows) ? <Graph recipe={recipe} rows={rows ?? undefined} theme={theme} /> : <div className="min-h-48" />;
    },
  };
});
/**
 * Whether the graph names its rows. The newer forms all can, and a press says each row's own record. `kept` is the rows of a graph that keeps them in a
 * file (more than 400 of them): a visitor's page fetches that file, names and all, so until it has been read here the graph counts as one that names them.
 */
const names = (r: Recipe, kept?: PlotData | null) => {
  const rows = r.data && "in" in r.data ? r.data.in : kept;
  return !!r.small || !isForm(r.form) || (rowsFileOf(r) && !rows) || !!rows?.cols.some((c) => c.type === "label" && c.text?.some(Boolean));
};
/** The rows of the graphs that keep them in a file, by the file's id, fetched while the step is open: undefined while one is on its way, null where it couldn't be read. */
function useKept(files: readonly string[], on: boolean): Record<string, PlotData | null> {
  const fetch = useContext(RowsFrom), [kept, setKept] = useState<Record<string, PlotData | null>>({}), key = files.join(" ");
  useEffect(() => {
    if (!on || !fetch) return;
    let off = false;
    for (const file of key ? key.split(" ") : []) void rowsOnce(file, fetch).then((rows) => void (off || setKept((k) => (file in k ? k : { ...k, [file]: rows }))));
    return () => void (off = true);
  }, [fetch, key, on]);
  return kept;
}

/**
 * What the publish step says about graphs drawn from the person's own rows (decision 0046). One nobody has said is right
 * is named, with the way to it: publishing goes ahead without it. Before the first publish (`first`), one plain line says
 * who can read the rows. Names of rows are left off, except in a small table, where they are the graph: that one is shown
 * with its names, beside the way to protect it or draw another.
 */
export function PublishGraphs({ first }: { first: boolean }) {
  const ui = useUi(), env = useEnv(), doc = useDoc((d) => d);
  const left = graphsLeft(doc), out = doc.sections.flatMap((s) => (s.kind === "graph" && s.recipe && isSaid(s) ? [{ id: s.id, title: s.chart.title, recipe: s.recipe }] : []));
  // A graph with more than 400 rows is on the page as any other is: the page fetches its rows (graphFiles, lib/graph-store.ts).
  const kept = useKept(out.flatMap((g) => rowsFileOf(g.recipe) ?? []), first), rowsOf = (r: Recipe) => kept[rowsFileOf(r) ?? ""];
  const named = out.filter((g) => names(g.recipe, rowsOf(g.recipe))), plain = out.length > named.length;
  const open = (id: string) => {
    ui.close();
    // The closing sheet gives the focus back first (paths.ts, useShowMe).
    setTimeout(() => ui.open("chart", id), 50);
  };
  if (!left.length && !(first && out.length)) return null;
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
      {first && plain && <p className="text-sm text-graphite">Anyone who opens your page can read the rows behind its graphs. Row names are left off.</p>}
      {first && named.length > 0 && (
        <>
          <p className="text-sm text-graphite">{`Anyone who opens your page can read the names and numbers in ${named.length === 1 ? "this graph" : "these graphs"}.`}</p>
          {named.map((g) => (
            <div key={g.id} className="xe-graph">
              <div {...lookAttrs(env.theme)} style={themeStyle(env.theme)} className="xe-graph-look">
                <Suspense fallback={<div className="min-h-48" />}>
                  <Graph recipe={{ ...g.recipe, misses: ["before it is published"] }} rows={rowsOf(g.recipe)} theme={env.theme} />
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
