import { type AskedPlan, AskedSchema, askedOf } from "@/lib/graphs/asked";
import type { Checked } from "@/components/graphs/draw";
import { marksOf } from "@/components/graphs/draw/asked/marks";
import { figure } from "@/components/graphs/draw/figure";
import { fill } from "@/components/graphs/draw/text";
import { read } from "@/lib/graphs/forms/all";
import { paperOf } from "@/lib/graphs/paper";
import { type Material, readAll } from "@/lib/graphs/read-all";
import { csv, file } from "./book";

/** What the tests of asked.ts share: a plan with everything left empty but what a test is about, and the graph or the reason that comes of it. */
type Some = Omit<Partial<AskedPlan>, "rows" | "file" | "limit" | "note"> & {
  rows?: [string, ...string[]][];
  /** One column in y may be written by itself. */
  file?: Omit<Partial<AskedPlan["file"]>, "y"> & { y?: string | string[] };
  limit?: Partial<AskedPlan["limit"]>;
  note?: Partial<AskedPlan["note"]>;
};
export const plan = (p: Some): AskedPlan =>
  AskedSchema.parse({
    finding: "",
    proof: "",
    kind: "dots",
    title: "What the numbers show",
    measure: "Count",
    across: [],
    acrossName: "",
    scale: "",
    strong: [],
    oneIs: "row",
    tested: "",
    ...p,
    rows: (p.rows ?? []).map(([name, ...values]) => ({ name, values })),
    file: {
      table: "",
      y: [],
      over: "",
      times: "",
      x: "",
      by: "",
      how: "",
      values: [],
      step: "",
      leaveOut: [],
      ...p.file,
      ...(typeof p.file?.y === "string" ? { y: p.file.y ? [p.file.y] : [] } : {}),
    },
    also: [],
    limit: { low: "", high: "", name: "", on: "", ...p.limit },
    note: { text: "", on: "", at: "", ...p.note },
  });
export const wrote = (text: string): Promise<Material> => readAll([file("report.md", text)]);
export const withFile = (name: string, rows: (string | number)[][], text: string): Promise<Material> =>
  readAll([csv(name, rows), file("report.md", text)]);
export type Out = { g?: Checked; cant: string; differs: string[]; v: (number | null)[]; note: string; tested: string; words: string };
/** The plan drawn, with its numbers, its note and all it says on a page ready to look at. */
export function ask(m: Material, p: Some): Out {
  const { paper } = paperOf(m),
    q = askedOf(paper.m, paper, plan(p));
  if ("cant" in q) return { cant: q.cant, differs: [], v: [], note: "", tested: "", words: "" };
  const r = q.g.recipe,
    G = read(q.g);
  return {
    g: q.g,
    cant: "",
    differs: q.differs,
    v: marksOf(G).map((x) => (x.v === null ? null : Math.round(x.v * 1000) / 1000)),
    note: r.note ? fill(r.note, r) : "",
    tested: r.tested ?? "",
    words: figure(q.g, [720], { id: "q" })
      .html.replace(/<[^>]+>/g, " ")
      .replace(/[\s\u00a0]+/g, " "),
  };
}
