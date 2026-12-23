import { ThemedChart } from "@/components/charts/themed/ThemedChart";
import type { ProjectDress } from "@/components/portfolio/page-ctx";
import type { ExhbtDoc } from "@/lib/exhbt/blocks";
import { shownSections } from "@/lib/exhbt/formats";
import { resultOf } from "@/lib/figures";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { projectSheet } from "./project-sheet";

/**
 * What a new theme brings to a project's page (decision 0047): its stylesheet, which React puts in the head once, its
 * own drawing of today's graphs, and what came of the work, with its number. Undefined for an earlier look, whose page is
 * drawn as it always was. For a page drawn on the server, and for the lab; an editor, which draws in the browser, takes
 * the same from project-dress-lazy.tsx.
 */
export function projectDress(theme: PortfolioTheme): ProjectDress | undefined {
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

/** What came of it, in the person's own sentence, led by the number in it or on their first graph. With no number, nothing. */
function Result({ doc }: { doc: ExhbtDoc }) {
  const summary = doc.summary?.trim() ?? "";
  const graph = shownSections(doc).find(({ s }) => s.kind === "graph")?.s;
  // No title is given, so a number the title already says is still shown: it is the project's result.
  const number = resultOf({ title: "", summary, chart: graph?.kind === "graph" ? graph.chart : null });
  if (!number) return null;
  return (
    <div className="xp-result" data-result>
      <p className="xp-result-number" style={{ "--len": number.length } as React.CSSProperties}>
        <span>{number}</span>
      </p>
      {summary && <p className="xp-result-says">{summary}</p>}
    </div>
  );
}
