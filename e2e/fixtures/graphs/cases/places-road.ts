/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
/** Each made-up project from its files to a picture by the road the site takes: the offers in the prompt, an answer that picks one, `graphOf`. */
import { fill } from "@/components/graphs/draw/text";
import { graphOf } from "@/lib/graphs/graph5";
import { paperOf } from "@/lib/graphs/paper";
import { cases } from "./places-cases";

/** An answer in the shape the model gives, picking one offer. */
export const answer = (told: any, form: string) => ({
  finding: told.title,
  kind: "dots",
  measure: told.measure ?? "",
  across: [],
  acrossName: "",
  rows: [],
  rowIs: told.rowIs ?? "",
  rowsAre: told.rowsAre ?? "",
  strong: told.strong ?? [],
  limit: { value: "", name: "", on: "" },
  title: told.title,
  note: { text: "", on: "", at: "" },
  tested: "",
  file: { table: "", form, x: "", y: [], by: "" },
});
export async function road(c: (typeof cases)[number]) {
  const { paper, user } = paperOf(await c.m()),
    block = /<pictures>\n([\s\S]*?)\n<\/pictures>/.exec(user)?.[1] ?? "",
    mine = (paper.offers ?? []).filter((o) => o.form === "places"),
    pick = mine[c.which ?? 0] ?? mine[0],
    d = graphOf(paper.m, paper, answer(c.told, pick?.id ?? "O1")),
    g = d.show === "none" ? undefined : d[d.show];
  return { block, pick, g, form: g?.recipe.form ?? "", title: g ? fill(g.recipe.title, g.recipe) : "", asked: d.questions };
}
