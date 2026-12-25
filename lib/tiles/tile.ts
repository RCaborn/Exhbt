import type { TileProject } from "@/components/portfolio/tiles/tile-ctx";
import { attributionOf, boxFilled, filledFlow, words, type ExhbtDoc, type SectionOf } from "../exhbt/blocks";
import { asChart, hasShape, isProtected, type Chart } from "../exhbt/charts";
import { flowShown, shownSections } from "../exhbt/formats";
import { storyOf } from "../exhbt/story";
import { sketchOf } from "../graph-recipe";
import type { HomeProject } from "../portfolio-home";
import type { TileWork } from "./fit";
import type { TileShows } from "./hang";
import { ACROSS } from "./lay";

/**
 * A project as a tile prints it (decision 0050): its number, its result, its line and its steps, and what it has to
 * show. Every word is the student's own, as the project holds it, and one it doesn't hold is "". Pure, so the public
 * page, a page for a job, the editor and the tests read a project the same way. Pinned by e2e/tiles-page.spec.ts.
 */
export function tileOf(project: HomeProject, doc: ExhbtDoc): TileProject {
  const on = shownSections(doc).map(({ s }) => s);
  const graph = on.find((s): s is SectionOf<"graph"> => s.kind === "graph");
  const quote = quoteOf(on);
  const story = flowShown(doc) ? storyOf(filledFlow(doc.flow)) : null;
  const drawn = project.figure.kind === "image" ? project.figure : null;
  const recipe = graph?.recipe && !isProtected(graph.chart) ? graph.recipe : null;
  const sketch = graph && sketchOf(graph);
  const steps = story?.steps.filter((s) => s.lead) ?? [];
  const filled = filledFlow(doc.flow);
  const end = doc.flow.at(-1);

  const work: TileWork = {
    // The number the person typed, and never one worked out from their graph: "+29%" is ours, and "17 of 40 to 22 of 40" is theirs.
    number: doc.headline?.value.trim() ?? "",
    label: doc.headline?.value.trim() ? doc.headline.label.trim() : "",
    result: doc.result?.trim() ?? "",
    // Only in a story is the last box what was found. In an older project it can be any step, and so it is in a story whose last box is still empty.
    found: doc.story && end && boxFilled(end) ? (story?.finding?.lead.trim() ?? "") : "",
    title: project.title,
    line: doc.line?.trim() ?? "",
    steps: steps.map((s) => s.lead),
    details: steps.map((s) => filled[s.at]?.detail?.trim() ?? ""),
    ...(quote ? { quote } : {}),
    ...(graph && !recipe ? { bars: rowsOf(graph.chart), shape: hasShape(graph.chart) } : {}),
  };
  // What the work found tells a stranger more than a line somebody said of it, which can need its story told.
  const tells = Boolean(work.result || work.found) && work.steps.length >= ACROSS;
  const has: TileShows[] = [
    // The page's own key figure first: an exhibition's picture stands before its graph.
    ...(drawn && project.imageUrl ? (["picture"] as const) : []),
    ...(graph ? (["graph"] as const) : []),
    ...(work.number ? (["number"] as const) : []),
    ...(quote && !tells ? (["quote"] as const) : []),
    "words",
    ...(quote && tells ? (["quote"] as const) : []),
  ];
  return {
    project,
    work,
    has,
    ...(story ? { story: { steps: story.steps, finding: story.finding } } : {}),
    ...(graph ? { chart: graph.chart } : {}),
    ...(recipe ? { graph: { recipe } } : {}),
    ...(sketch ? { sketch } : {}),
  };
}

/** The most a quote can hold and still be set large on a tile. A longer one stays on the project's own page. */
const QUOTE_WORDS = 30;
const QUOTE_CHARS = 300;
function quoteOf(on: readonly ExhbtDoc["sections"][number][]): TileWork["quote"] {
  const s = on.find((q): q is SectionOf<"quote"> | SectionOf<"pullquote"> => (q.kind === "quote" || q.kind === "pullquote") && q.text.trim() !== "");
  if (!s || s.text.length > QUOTE_CHARS || words(s.text) > QUOTE_WORDS) return null;
  return { words: s.text.trim(), who: s.kind === "quote" ? attributionOf(s) : "" };
}

/** How many lines today's simple chart takes, for the room it is given. A line graph or a scatter stands as tall as four. */
function rowsOf(raw: Chart): number {
  const c = asChart(raw);
  return "rows" in c ? Math.max(1, c.rows.length) : 4;
}
