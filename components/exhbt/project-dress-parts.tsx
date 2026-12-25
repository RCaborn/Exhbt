import { Chart } from "@/components/charts/Chart";
import { ThemedChart } from "@/components/charts/themed/ThemedChart";
import type { ProjectDress } from "@/components/portfolio/page-ctx";
import type { ReactNode } from "react";
import type { ExhbtDoc } from "@/lib/exhbt/blocks";
import type { Chart as ChartData } from "@/lib/exhbt/charts";
import { shownSections } from "@/lib/exhbt/formats";
import { countedBy, resultOf } from "@/lib/figures";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { projectSheet } from "./project-sheet";

/**
 * What a new theme brings to a project's page (decision 0047): its stylesheet, which React puts in the head once, its
 * own drawing of today's graphs, and what came of the work, with its number. Nothing for an earlier look, whose page is
 * drawn as it always was. A page drawn on the server takes these through project-dress.tsx, and an editor, which draws in
 * the browser, through project-dress-lazy.tsx.
 */
export function dressParts(theme: PortfolioTheme): Required<Pick<ProjectDress, "sheet" | "result">> & { chart: (data: ChartData) => ReactNode } | undefined {
  const css = projectSheet(theme);
  if (css === null) return undefined;
  return {
    sheet: (
      <style href={`exhbt-project-${theme.look}`} precedence="medium">
        {css}
      </style>
    ),
    chart: (data) => <ThemedChart data={data} theme={theme} />,
    result: (doc) => <Result doc={doc} />,
  };
}

/** The whole of a look's dress for a project whose graphs are all today's. It loads nothing of the graph engine, which projectDress (project-dress.tsx) adds. */
export function plainDress(theme: PortfolioTheme): ProjectDress {
  const parts = dressParts(theme);
  return { ...parts, theme, chart: (data) => (parts ? parts.chart(data) : <Chart data={data} />), line: () => null };
}

/** What came of it, in the person's own sentence, led by the number in it. A number the sentence doesn't say is read off their first graph, with the graph's words for what it counts. With no number, nothing. */
function Result({ doc }: { doc: ExhbtDoc }) {
  const summary = doc.summary?.trim() ?? "";
  const graph = shownSections(doc).find(({ s }) => s.kind === "graph")?.s;
  // A graph of the person's own rows prints its number itself, with its own words, so it isn't told twice.
  const chart = graph?.kind === "graph" && !graph.recipe ? graph.chart : null;
  // No title is given, so a number the title already says is still shown: it is the project's result.
  const said = resultOf({ title: "", summary });
  const number = said ?? resultOf({ title: "", summary: "", chart });
  if (!number) return null;
  return (
    <div className="xp-result" data-result>
      <p className="xp-result-number" style={{ "--len": number.length } as React.CSSProperties}>
        <span>{number}</span>
      </p>
      <div className="xp-result-says">
        {!said && chart && <p className="xp-result-counts">{countedBy(chart)}</p>}
        {summary && <p>{summary}</p>}
      </div>
    </div>
  );
}
