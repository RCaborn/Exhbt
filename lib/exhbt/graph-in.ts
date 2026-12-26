import { fitted } from "@/lib/ai/draft-fit";
import { wordCount, type ExhbtDoc, type SectionOf } from "./blocks";
import { asDrafted } from "./draft-blocks";
import { FORMAT_RULES, formatOf, type PageKind } from "./formats";
import { insertBlock, pageItems } from "./layouts";
import { withNewNumbers } from "./numbers";
import { roomFor } from "./sections";

/*
 * Putting a graph into a project after it was drafted: where it goes, what it takes the place of, and what makes room for its words.
 * Pure, so the editor and a test ask the same rules (components/exhbt-editor/figures/GraphArriving.tsx, DraftedGraph.tsx).
 */

/**
 * Where the layout wants its graph, as a page place: in research before the first figure (a drafted
 * graph is the key figure, 0025); elsewhere before the first part that comes after a graph in the
 * layout's usual order (a case study's: straight after its findings and any graphs).
 */
export function graphPlace(d: ExhbtDoc): number {
  const items = pageItems(d);
  const f = formatOf(d);
  if (f === "research") {
    const first = items.findIndex((it) => it.kind === "graph" || it.kind === "image");
    if (first >= 0) return first;
  }
  const slots = slotsOf([...items.map((it) => it.kind), "graph"], f);
  const mine = slots[slots.length - 1]!;
  const after = slots.slice(0, -1).findIndex((k) => k > mine);
  return after < 0 ? items.length : after;
}

/** Each kind's place in the layout's usual order, a `first` slot taken by the first of its kinds only (as lib/exhbt/layouts.ts sorts a layout switch). */
function slotsOf(kinds: PageKind[], f: ReturnType<typeof formatOf>): number[] {
  const template = FORMAT_RULES[f].template;
  const taken = new Set<number>();
  return kinds.map((kind) => {
    for (let k = 0; k < template.length; k++) {
      const slot = template[k]!;
      if (!slot.kinds.includes(kind)) continue;
      if (slot.first) {
        if (taken.has(k)) continue;
        taken.add(k);
      }
      return k;
    }
    return template.length;
  });
}

/** What a new graph takes the place of: the chart the draft drew, or the graph cut from the person's report. Two graphs never show one finding. */
export const oldGraph = (d: ExhbtDoc) => d.sections.find((s) => s.kind === "graph" && !s.recipe) ?? d.sections.find((s) => s.kind === "image" && s.picked?.kind === "graph");

/** `cut`: how many of the draft's own words made room for the graph's. */
export type GraphIn = { doc: ExhbtDoc; id: string; cut: number };

/**
 * The project with the graph in it and the id it has there, or null when this layout has no room for one. A graph's words can take a draft past the
 * page's limit, and then it couldn't be published. While every part is still as the AI wrote it (`ai`, the version it kept), its words give way as they did
 * when it was drafted (decision 0056). Once somebody has typed in the project, nothing takes words out of it.
 */
export function withGraph(d: ExhbtDoc, graph: SectionOf<"graph">, ai: Parameters<typeof asDrafted>[1] = null): GraphIn | null {
  const old = oldGraph(d), f = formatOf(d);
  const at = old ? { doc: d, id: old.id } : FORMAT_RULES[f].kinds.includes("graph") && roomFor(d.sections, "graph", f) > 0 ? insertBlock(d, "graph", graphPlace(d)) : null;
  if (!at) return null;
  const whole = { ...at.doc, sections: at.doc.sections.map((s) => (s.id === at.id ? { ...graph, id: at.id } : s)) };
  const next = asDrafted(d, ai) ? fitted(whole) : whole;
  return { doc: d.checks ? withNewNumbers(d, next, []) : next, id: at.id, cut: wordCount(whole) - wordCount(next) };
}
