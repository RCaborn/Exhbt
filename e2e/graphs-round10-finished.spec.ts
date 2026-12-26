import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { is } from "./graphs";

/** A finished table that is only in the write-up: a grid, a scale of answers and a column of ranges are drawn from it when the answer copied its numbers. */
test("a finished table that is only in the write-up", async () => {
  const t = (r: string[][]) => [r[0]!, r[0]!.map(() => "---"), ...r.slice(1)].map((x) => `| ${x.join(" | ")} |`).join("\n"),
    list = (r: string[][], cols: number[], m: object) => ({
      finding: "",
      acrossName: "",
      limit: { value: "", name: "", on: "" },
      note: { text: "", on: "", at: "" },
      tested: "",
      strong: [],
      file: { table: "", form: "", x: "", y: [], by: "" },
      across: cols.map((c) => r[0]![c]!),
      rows: r.slice(1).map((x) => ({ name: x[0]!, values: cols.map((c) => x[c]!) })),
      ...m,
    });
  async function go(text: string, given: object) {
    const { paper } = await planOf([{ name: "report.md", bytes: new TextEncoder().encode(text) }]),
      r = graphOf(paper.m, paper, given as never) as unknown as { every?: { recipe: { form?: string; title: string }; data?: unknown } };
    return {
      form: r.every?.recipe.form ?? "",
      title: r.every?.recipe.title ?? "",
      data: JSON.stringify(r.every ?? ""),
      ...(process.env.WHY ? { why: (r as unknown as { misses: unknown }).misses } : {}),
    };
  }
  const H = [
      ["Plot", "Moss", "Fern", "Ivy", "Sedge", "Nettle"],
      ["North", "12", "9", "11", "14", "31"],
      ["East", "22", "18", "19", "24", "45"],
      ["South", "8", "7", "9", "6", "12"],
      ["West", "15", "16", "14", "17", "6"],
    ],
    heat = `# Plots\n\nWe counted plants of each kind in four plots, a heat map of the counts.\n\n${t(H)}\n`,
    m = { measure: "Plants", rowIs: "plot", rowsAre: "plots" };
  let r = await go(heat, list(H, [1, 2, 3, 4, 5], { kind: "dots", title: "East had the most nettles", ...m }));
  is("a grid from a finished table", r.form === "grid" && r.title.startsWith("East had the most"), JSON.stringify(r));
  const D = [["Plot", "Mon", "Tue", "Wed", "Thu", "Fri"], ...H.slice(1)],
    days = heat.replace("Moss | Fern | Ivy | Sedge | Nettle", "Mon | Tue | Wed | Thu | Fri");
  r = await go(days, list(D, [1, 2, 5], { kind: "lines", title: "East had the most on Friday", ...m }));
  is("three days of five are no run: the grid has them all", r.form === "grid", JSON.stringify(r));
  r = await go(days, list(D, [1, 2, 3, 4, 5], { kind: "lines", title: "East had the most on Friday", ...m }));
  is("a whole run stays lines", r.form !== "grid", JSON.stringify(r));
  r = await go(heat, list(H, [1], { kind: "dots", title: "East had the most moss", ...m }));
  is("one column copied is no grid", r.form !== "grid", JSON.stringify(r));
  r = await go(
    heat,
    list(
      H.map((x, i) => (i === 2 ? [x[0]!, "91", ...x.slice(2)] : x)),
      [1, 2, 3, 4, 5],
      { kind: "dots", title: "East had the most nettles", ...m },
    ),
  );
  is("a number that is in no table is not drawn", r.form === "grid" && !r.data.includes("91"), JSON.stringify(r));
  const S = [
      ["Statement", "Strongly disagree", "Disagree", "Neither", "Agree", "Strongly agree"],
      ["I know who to ask for help", "4", "9", "12", "41", "22"],
      ["The rooms are warm enough", "21", "30", "11", "19", "7"],
      ["The timetable suits me", "8", "17", "20", "33", "10"],
    ],
    survey = `# Survey\n\n88 students answered three statements.\n\n${t(S)}\n`,
    q = { measure: "Students", rowIs: "statement", rowsAre: "statements" };
  for (const [kind, cols] of [
    ["shares", [1, 2, 3, 4, 5]],
    ["pairs", [2, 4]],
  ] as const) {
    r = await go(survey, list(S, [...cols], { kind, title: "More disagreed than agreed that the rooms are warm enough", ...q }));
    is(`a scale from ${cols.length} copied columns`, r.form === "scale" && /rooms/.test(r.title), JSON.stringify(r));
  }
  r = await go(survey, list(S, [2, 4], { kind: "pairs", title: "More agreed than disagreed that the rooms are warm enough", ...q }));
  is("a false title is not drawn by the scale", !(r.form === "scale" && /More agreed/.test(r.title)), JSON.stringify(r));
  const R = [
    ["Habit", "Odds ratio", "95% CI"],
    ["Smoking", "2.10", "1.62 to 2.74"],
    ["Night shifts", "1.38", "1.05 to 1.81"],
    ["Coffee", "0.97", "0.78 to 1.20"],
    ["Walking", "0.71", "0.55 to 0.92"],
  ];
  for (const kind of ["list", "dots", "lines"]) {
    r = await go(
      `# Sleep\n\nOdds ratios for poor sleep with 95% confidence intervals.\n\n${t(R)}\n`,
      list(R, [1], { kind, title: "Smoking doubled the odds of poor sleep", measure: "Odds ratio", rowIs: "habit", rowsAre: "habits" }),
    );
    is(`ranges from a finished table, ${kind}`, r.form === "ranges", JSON.stringify(r));
  }
});
