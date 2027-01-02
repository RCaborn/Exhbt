import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { layout } from "../components/graphs/draw";
import { is } from "./graphs";
import "../lib/graphs/forms/all";

/** A limit on a change is no line on a scale of the readings. */
test("a limit on a change is no line on a scale of the readings", async () => {
  const draw = async (o: { measure: string; head: string[]; rows: string[][]; name: string; value: string; line: string; title: string }) => {
    const { paper } = await planOf([
      {
        name: "report.md",
        bytes: new TextEncoder().encode(`${o.line}\n\n${[o.head, o.head.map(() => "---"), ...o.rows].map((r) => `| ${r.join(" | ")} |`).join("\n")}`),
      },
    ]);
    return graphOf(paper.m, paper, {
      finding: "",
      kind: "pairs",
      measure: o.measure,
      acrossName: "",
      across: o.head.slice(1),
      rows: o.rows.map((r) => ({ name: r[0]!, values: r.slice(1) })),
      rowIs: "volunteer",
      rowsAre: "volunteers",
      limit: { value: o.value, name: o.name, on: "" },
      note: { text: "", on: "", at: "" },
      tested: "",
      strong: [],
      title: o.title,
      file: { table: "", form: "", x: "", y: [], by: "" },
    } as Parameters<typeof graphOf>[2]).plain;
  };
  const head = ["Volunteer", "Tape", "App"],
    rows = [
      ["Ash", "106", "117"],
      ["Bea", "122", "133"],
      ["Cal", "115", "125"],
      ["Dee", "130", "131"],
      ["Eli", "101", "104"],
    ],
    title = "The app read higher than the tape for all five";
  {
    const g = await draw({
      measure: "Reach, cm",
      head,
      rows,
      value: "5 cm",
      name: "change worth acting on",
      line: "A change worth acting on is 5 cm.",
      title,
    });
    is("a change of 5 has no line at 5 on the readings", !!g && !g.recipe.guide, JSON.stringify(g?.recipe.guide));
    if (g) is("and the scale leaves its place empty no longer", !/acting on/.test(layout(g, 720, { id: "a" }).svg));
  }
  {
    const g = await draw({
      measure: "Reach, cm",
      head,
      rows,
      value: "100 cm",
      name: "The shelf is at",
      line: "The shelf has to be reached at 100 cm, and the limit is 100 cm.",
      title,
    });
    is("a limit on the readings themselves has its line", !!g?.recipe.guide, g?.recipe.title);
  }
  {
    const g = await draw({
      measure: "Change in reach, cm",
      head: ["Volunteer", "Week 1", "Week 2"],
      rows: [
        ["Ash", "2", "4"],
        ["Bea", "1", "3"],
        ["Cal", "3", "4.5"],
        ["Dee", "0.5", "2"],
      ],
      value: "5 cm",
      name: "change worth acting on",
      line: "The limit is a change of 5 cm.",
      title: "Nobody passed a change of 5 cm",
    });
    is("on a scale of changes it has its line", !!g?.recipe.guide, g?.recipe.misses.join());
  }
});
