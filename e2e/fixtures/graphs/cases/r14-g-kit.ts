/** Made-up answers for the safeguards' tests: numbers copied from a write-up, or a picture of the file taken by its number. */
import "@/lib/graphs/forms/all";
import { graphOf, planOf } from "@/lib/graphs/graph5";
import { csv, file } from "./book";

export type Row = (string | number)[];
export type Said = {
  title: string;
  kind?: string;
  measure?: string;
  across?: string[];
  acrossName?: string;
  rows?: Row[];
  rowIs?: string;
  strong?: string[];
  limit?: [string, string];
  /** The form of the file's own picture the answer takes. */ takes?: string;
};
export type Files = { say: string; csv?: Row[]; name?: string };
export const answer = (s: Said, form = "") => ({
  finding: s.title,
  kind: s.takes ? "picture" : (s.kind ?? "dots"),
  measure: s.measure ?? "",
  across: s.across ?? [],
  acrossName: s.acrossName ?? "",
  rows: (s.rows ?? []).map(([name, ...v]) => ({ name: String(name), values: v.map(String) })),
  rowIs: s.rowIs ?? "reading",
  rowsAre: `${s.rowIs ?? "reading"}s`,
  strong: s.strong ?? [],
  limit: s.limit ? { value: s.limit[0], name: s.limit[1], on: "values" } : { value: "", name: "", on: "" },
  title: s.title,
  note: { text: "", on: "", at: "" },
  tested: "",
  file: { table: "", form, x: "", y: [], by: "" },
});
/** The paper, the answer as it would come, and what the engine draws of it. */
export async function go(s: Said, f: Files) {
  const { paper } = await planOf([...(f.csv ? [csv(f.name ?? "data.csv", f.csv)] : []), file("report.md", `# Report\n\n${f.say}`)]),
    offer = s.takes ? (paper.offers ?? []).find((o) => o.form === s.takes) : undefined,
    a = answer(s, offer?.id ?? ""),
    d = graphOf(paper.m, paper, a),
    g = d.show === "none" ? undefined : d[d.show];
  return { paper, a, d, g, offered: (paper.offers ?? []).map((o) => o.form) };
}
