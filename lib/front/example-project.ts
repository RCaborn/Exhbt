import type { Metadata } from "next";
import type { GraphFiles } from "@/components/exhbt/project-dress";
import { demoExhbts } from "@/lib/exhbt";
import type { ExhbtDoc, Section, SectionOf } from "@/lib/exhbt/blocks";
import { PLOT_LIMITS, type PlotData } from "@/lib/graphs/recipe";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { marketingMetadata } from "@/lib/seo";
import { barsOf, EXAMPLES, graphOf, type ExampleKey } from "./example-graphs";
import { frontGraphs, frontTells } from "./preview";

/** The example's projects as its new pages show them (decision 0051): their order, and each one's own page. */

/** The new themes put the wide tiles first and last, so the drawing's order there swaps the two in the middle. */
const THEMED: readonly ExampleKey[] = ["small-planets", "galaxy-distances", "power-demand", "volunteer-rota"];
/** The order the projects stand in on the example's page in a look, and so the order its Previous and Next go in, as on a person's page. */
export const exampleOrder = (theme: PortfolioTheme): readonly ExampleKey[] => (theme.parts ? THEMED : EXAMPLES);

export const isExample = (slug: string): slug is ExampleKey => EXAMPLES.some((key) => key === slug);
export const exampleOf = (key: ExampleKey) => demoExhbts.find((e) => e.slug === key)!;

/**
 * A project as its page draws it: told as a story where a student's is, with the graph its tile has. That is today's bars, or
 * while graphs are on the engine's own. A graph with more rows than a project keeps inside it is drawn as a picture (`files`),
 * as nothing here serves its rows to a hand.
 */
export function exampleProject(key: ExampleKey): { doc: ExhbtDoc; files: GraphFiles } {
  const { doc } = exampleOf(key), files = new Map<string, { rows: PlotData; url: null }>();
  const graph: SectionOf<"graph"> = { id: "graph-1", kind: "graph", chart: barsOf(key) };
  if (frontGraphs()) {
    const { recipe, rows } = graphOf(key), whole = rows.rows <= PLOT_LIMITS.inlineRows;
    if (!whole) files.set(key, { rows, url: null });
    graph.recipe = { ...recipe, data: whole ? { in: rows } : { file: key, rows: rows.rows } };
  }
  const has = doc.sections.some((s) => s.kind === "graph");
  // The rota has no graph in its write-up, and its tile has one. It goes where the planets project has its own, after what was found.
  const sections = doc.sections.flatMap((s): Section[] => (s.kind === "graph" ? [graph] : s.kind === "findings" && !has ? [s, graph] : [s]));
  return { doc: { ...doc, sections, ...(frontTells() ? { story: true as const } : {}) }, files };
}

/** The title and the link picture of /demo/<slug>, on today's page and the new one. */
export function exampleMetadata(slug: string): Metadata {
  const e = demoExhbts.find((x) => x.slug === slug);
  if (!e) return { title: "Page not found" };
  // Under the demo's entry (lib/seo.ts), so it is kept out of search as /demo is; the description still says, in search
  // results and link previews, what is real and what is made up.
  return marketingMetadata("demo", {
    title: `${e.doc.title} (example)`,
    description: `Example: Alex McNeil is real; the project and numbers are made up. ${e.doc.summary}`,
    path: `/demo/${e.slug}`,
  });
}
