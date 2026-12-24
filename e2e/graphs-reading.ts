import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sketch } from "../components/graphs/draw/sketch";
import type { Checked } from "../components/graphs/draw";
import type { ExhbtDoc, SectionOf } from "../lib/exhbt/blocks";
import { twinOf } from "../lib/graph-twin";
import { FIXTURES } from "./graphs";

/** One of the graphs the engine kept (e2e/fixtures/graphs/kept), as a project stores it once the person has said it is right. */
export function sectionOf(id: string): SectionOf<"graph"> {
  const k = JSON.parse(readFileSync(join(FIXTURES, "kept", `${id}.json`), "utf8")) as { show: string; every?: Checked; plain?: Checked };
  const { recipe, data } = (k.show === "every" ? k.every : k.plain)!;
  return { id: "graph", kind: "graph", chart: twinOf(recipe, data), recipe: { ...recipe, sketch: sketch({ recipe, data }) ?? undefined, ...(data ? { data: { in: data } } : {}) } };
}

/** A case study with one graph in it, or none. */
export const project = (graph?: SectionOf<"graph">, over: Partial<ExhbtDoc> = {}): ExhbtDoc =>
  ({
    schemaVersion: 2,
    title: "Did a stamp card bring a café more sales?",
    context: "Marketing module",
    whereWhen: "Second year, 2025",
    gap: [{ t: "The owner wanted more repeat visits without cutting prices." }],
    flow: [{ step: "Typed up the till" }, { step: "Launched the card" }, { step: "Compared before and after" }],
    skills: ["Spreadsheets", "Survey design"],
    evidence: { kind: "link", label: "The report", href: "https://example.com/report" },
    sections: [
      { id: "found", kind: "findings", items: [[{ t: "The card may have added £21 a day." }], [{ t: "What people spent each time hardly moved." }]] },
      ...(graph ? [graph] : []),
      { id: "next", kind: "reflection", text: [{ t: "Next, run it against a second café." }] },
    ],
    ...over,
  }) as ExhbtDoc;
