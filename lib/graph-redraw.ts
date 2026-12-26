import type { ExhbtDoc, FigureBox, Picked, Section, SectionOf } from "./exhbt/blocks";
import { FORMAT_RULES, formatOf } from "./exhbt/formats";
import { withNewNumbers } from "./exhbt/numbers";
import { roomFor } from "./exhbt/sections";
import { sayRight } from "./graph-recipe";

/**
 * "Is this your graph?" (decision 0058): what is stored when a student's own graph is drawn again in our style, and what
 * never leaves. No page, no network and no reader in here, so the rules are tried without any of them
 * (e2e/redraw-rules.spec.ts). The readers are the engine's (lib/graphs), asked in a worker (lib/graph-maker/redraw.ts).
 *
 * Nothing is stored until the yes. Then the picture's section gives its place to a graph section that holds the picture
 * as it stood (`mine`), so that "Use my picture again" puts back exactly what was there. `mine` is the owner's alone:
 * publicDoc and liveDoc leave it behind (lib/exhbt/blocks.ts).
 */

type Image = SectionOf<"image">;
type Graph = SectionOf<"graph">;

/** The words the editor itself carries, here once: the two presses on the page, and the sheet's name before its contents are fetched. The rest are fetched with the sheet (components/exhbt-editor/figures/redraw/words.ts). */
export const REDRAW_WORDS = {
  press: "Draw it in our style",
  back: "Use my picture again",
  backSaid: "Your own picture is back on your page.",
  title: "Is this your graph?",
  reading: "Reading your graph.",
} as const;

/** What a figure is called where its report gives it no number. */
export const NO_NAME = "your graph";

/** Which road reads a picture: a graph drawn in a stored PDF is read from the file with no AI call, anything else is a picture with one question about it. */
export type Road = "pdf" | "picture";
export const roadOf = (p: Pick<Picked, "sourceFileId" | "page" | "media">): Road => (p.sourceFileId && p.page && !p.media ? "pdf" : "picture");

/** Whether a section is a picture that can be offered "Draw it in our style": one said to be a graph, in a layout that draws graphs and has room for this one. */
export function canRedraw(d: Pick<ExhbtDoc, "sections" | "format">, s: Section | undefined): s is Image & { picked: Picked } {
  if (s?.kind !== "image" || s.picked?.kind !== "graph") return false;
  const f = formatOf(d as ExhbtDoc);
  return FORMAT_RULES[f].kinds.includes("graph") && roomFor(d.sections.filter((x) => x.id !== s.id), "graph", f) > 0;
}

/**
 * The project with ours where their picture was, after "Yes, that's my graph": the graph as the server checked it, marked as
 * said to be right, in the picture's place and under its id, with the picture kept beside it. Null when the picture is no
 * longer there or can't be redrawn, and then nothing changes.
 */
export function drawnInstead(d: ExhbtDoc, imageId: string, graph: Graph): ExhbtDoc | null {
  const image = d.sections.find((s) => s.id === imageId);
  if (!canRedraw(d, image) || !graph.recipe) return null;
  const ours: Graph = { ...sayRight({ ...graph, id: image.id }), mine: image };
  const next = { ...d, sections: d.sections.map((s) => (s.id === image.id ? ours : s)) };
  return d.checks ? withNewNumbers(d, next, []) : next;
}

/** Whether a graph keeps the student's own picture to go back to. */
export const hasMine = (s: Section | undefined): s is Graph & { mine: Image } => s?.kind === "graph" && !!s.mine;

/** The project with the student's own picture back where the redrawn graph is: "Use my picture again". Null when there is none kept. */
export function mineAgain(d: ExhbtDoc, graphId: string): ExhbtDoc | null {
  const graph = d.sections.find((s) => s.id === graphId);
  if (!hasMine(graph)) return null;
  return { ...d, sections: d.sections.map((s) => (s.id === graph.id ? { ...graph.mine, id: graph.id } : s)) };
}

/** What the report calls the figure, "Figure 5", from its own caption. With no number there it is "your graph". */
export function figureCalled(caption: string | null | undefined): string {
  const no = /\bfig(?:ure|\.)?\s*(\d+(?:\.\d+)?[a-z]?)\b/i.exec(caption ?? "")?.[1];
  return no ? `Figure ${no}` : NO_NAME;
}

/** A caption without the label in front of it: "Figure 5: Plasma ibuprofen over time" is "Plasma ibuprofen over time". */
const bare = (caption: string): string =>
  caption
    .replace(/^\s*fig(?:ure|\.)?\s*\d+(?:\.\d+)?[a-z]?\s*[:.\u2013\u2014-]?\s*/i, "")
    .replace(/\s+/g, " ")
    .replace(/[.\s]+$/, "")
    .trim();

/**
 * The titles to try, the best first: the caption under the picture on the student's page, then the report's own caption,
 * then the figure's name. Every one is the student's own words: no AI writes a title and none looks at one. The engine
 * takes the first whose every number stands on the picture.
 */
export function titlesFor(own: string, report: string | null | undefined, figure: string): string[] {
  const out = [bare(own), bare(report ?? ""), figure === NO_NAME ? "" : figure].filter((t) => t.length > 0 && t.length <= 120);
  return [...new Set(out)];
}

/** The share of two boxes on a page that is in both, 0 to 1. Both as left, top, right, bottom in fractions of the page. */
export function overlap(a: readonly [number, number, number, number], b: readonly [number, number, number, number]): number {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return 0;
  const both = w * h, either = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - both;
  return either > 0 ? both / either : 0;
}
export const edgesOf = (b: FigureBox): [number, number, number, number] => [b.x, b.y, b.x + b.w, b.y + b.h];

/** A graph on a page is the picked one when this much of the two boxes is shared. A crop takes a margin, and a caption, that the reader's box leaves out. */
const SAME = 0.3;
type Placed = { page?: number; box: readonly [number, number, number, number] };
/**
 * Which of the graphs the reader found on the picture's page is the picked one: the one that shares most of its box, or the
 * only one on the page where the picture is the whole page. -1 when none is.
 */
export function pickedAmong(found: readonly Placed[], at: { page: number; box?: FigureBox }): number {
  const here = found.map((g, i) => ({ g, i })).filter(({ g }) => g.page === at.page);
  if (!at.box) return here.length === 1 ? here[0]!.i : -1;
  const edges = edgesOf(at.box);
  let best = -1, most = SAME;
  for (const { g, i } of here) {
    const share = overlap(g.box, edges);
    if (share > most) [best, most] = [i, share];
  }
  return best;
}
