/** A small project made up for one test: its files, the answer a model could give, and the graph that comes out. */
import { fill } from "@/components/graphs/draw/text";
import { graphOf, planOf } from "@/lib/graphs/graph5";
import type { Checked } from "@/components/graphs/draw";
import { csv, file } from "./book";

type Row = (string | number)[];
export type Said = {
  title: string;
  kind?: string;
  measure?: string;
  across?: string[];
  acrossName?: string;
  rows?: [string, string[]][];
  tested?: string;
  strong?: string[];
  limit?: object;
  /** Take the offer of this form. */ take?: string;
  which?: number;
  file?: object;
};
export async function go(tables: Row[][], report: string, a: Said) {
  const { paper } = await planOf([...tables.map((t, i) => csv(`data${i ? i + 1 : ""}.csv`, t)), file("report.md", report)]);
  paper.looks = true;
  const offers = paper.offers ?? [],
    o = a.take ? offers.filter((q) => q.form === a.take)[a.which ?? 0] : undefined,
    given = {
      kind: a.kind ?? "dots",
      finding: a.title,
      title: a.title,
      measure: a.measure ?? "",
      across: a.across ?? [],
      acrossName: a.acrossName ?? "",
      rows: (a.rows ?? []).map(([name, values]) => ({ name, values })),
      rowIs: "",
      rowsAre: "",
      strong: a.strong ?? [],
      limit: a.limit ?? { value: "", name: "", on: "" },
      note: { text: "", on: "", at: "" },
      tested: a.tested ?? "",
      file: a.file ?? (o ? { table: o.table, form: o.id, x: "", y: [], by: "" } : { table: "", form: "", x: "", y: [], by: "" }),
    },
    d = graphOf(paper.m, paper, given),
    g = d.every ?? d.plain,
    title = (q?: Checked | null) => (q ? fill(q.recipe.title, q.recipe) : "");
  return {
    d,
    g,
    paper,
    offers,
    title: title(g),
    plain: title(d.plain),
    stands: !!g && title(g) === a.title,
    code: g?.recipe.origin === "code",
    why: `${title(g)} [${g?.recipe.form ?? "nothing"} ${g?.recipe.origin ?? ""}] ${d.misses.map((m) => m.what).join("; ")}`.slice(0, 500),
    asks: d.questions,
  };
}
