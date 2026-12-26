import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ExhbtDoc, SectionOf } from "../lib/exhbt/blocks";
import { emptyDoc, text } from "../lib/exhbt/blocks";
import { checkGraph, newGraphSection } from "../lib/graph-check";
import { redrawn } from "../lib/graphs/first";
import { readFile, type RawTable, type ReadFile } from "../lib/graphs/read";
import { SHAPED } from "./fixtures/graphs/cases/where";

/** What the tests of "Is this your graph?" share (decision 0058): a report with one graph drawn in it, read by the engine's own reader. No page is opened here. */

export const REPORT = "521-report";
export const reportBytes = (name = REPORT): Uint8Array => new Uint8Array(readFileSync(join(SHAPED, `${name}.pdf`)));

const read = new Map<string, Promise<ReadFile>>();
export const readReport = (name = REPORT): Promise<ReadFile> => {
  if (!read.has(name)) read.set(name, readFile({ name: "report.pdf", bytes: reportBytes(name) }));
  return read.get(name)!;
};
/** The graphs of a report that came with how they were drawn. */
export const graphsOf = async (name = REPORT): Promise<RawTable[]> => (await readReport(name)).tables.filter((t) => t.theirs && t.rings);

/** A stored file's id, as the stores write them. */
export const FILE = { picture: "11111111-1111-4111-8111-111111111111", report: "22222222-2222-4222-8222-222222222222", other: "33333333-3333-4333-8333-333333333333" };

/** The picture Exhbt cut out of the report when it drafted the project: a graph on page 2, not yet ticked as shareable. */
export const picture = (more: Partial<SectionOf<"image">> = {}): SectionOf<"image"> => ({
  id: "image-1",
  kind: "image",
  fileId: FILE.picture,
  alt: "Six lines of plasma ibuprofen against time",
  caption: text("Plasma ibuprofen for each volunteer"),
  w: 1200,
  h: 800,
  picked: { from: "report.pdf", sourceFileId: FILE.report, page: 2, box: { x: 0.14, y: 0.31, w: 0.72, h: 0.35 }, kind: "graph", shareOk: true },
  ...more,
});
export const project = (...sections: ExhbtDoc["sections"]): ExhbtDoc => ({ ...emptyDoc(), title: "How long does ibuprofen last in the blood?", gap: text("Why it matters"), sections });

/** The report's graph drawn again and checked as the server checks it: the section POST /api/exhbts/[id]/graph would answer with. */
export async function ours(title = "Every volunteer peaked within two hours"): Promise<SectionOf<"graph">> {
  const [t] = await graphsOf(), q = redrawn(t!, { title }, null);
  if ("cant" in q) throw new Error(q.cant);
  const c = checkGraph(q.g.recipe, q.g.data);
  if (!c.ok) throw new Error(c.why);
  return newGraphSection("graph-new", c, c.rows && { in: c.rows });
}
