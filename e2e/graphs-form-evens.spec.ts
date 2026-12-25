import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { CASES, NOT } from "./fixtures/graphs/cases/made-evens";
import { is } from "./graphs";

/** Two shares against the line where they are equal: eight made-up tables, the titles that stand and give way, and what mustn't be offered. */
test("the evens form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  for (const c of CASES) {
    const g = drawn("evens", await material(c.file, c.rows, c.report), c.told);
    keeps(c.name, g, c.edit ? { edit: c.edit } : {});
    if (g) {
      is(`${c.name}: keeps the student's title`, g.recipe.origin !== "code", `${fill(g.recipe.title, g.recipe)} | ${g.recipe.misses?.join("; ")}`);
    }
  }
  for (const n of NOT) {
    const m = await material(n.file, n.rows, n.report);
    is(`${n.name} is offered no such picture`, !m.tables.some((t) => formOf("evens")!.offers(t, m).length));
  }
  const at = async (name: string, title: string) => {
    const c = CASES.find((q) => q.name === name)!;
    return drawn("evens", await material(c.file, c.rows, c.report), { ...c.told, title });
  };
  for (const [n, title, row] of [
    ["farms", "The smallest half of farms held 7.8% of the land", 5],
    ["rain", "The app promises more rain than comes", 7],
    ["wealth", "The poorest 40% of households had 3.1% of the wealth", 1],
  ] as [string, string, number][]) {
    const g = await at(n, title);
    is(`"${title}" stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
    is(`"${title}" is about its own row`, g?.recipe.set?.at === row, JSON.stringify(g?.recipe.set));
  }
  for (const [n, title] of [
    ["farms", "The largest tenth of farms held 71% of the land"],
    ["farms", "Farmland was shared equally"],
    ["rain", "The app was too cautious about rain"],
    ["model", "The model was well calibrated"],
  ] as [string, string][]) {
    const g = await at(n, title);
    is(`"${title}" gives way`, g?.recipe.origin === "code", (g && fill(g.recipe.title, g.recipe)) || "");
  }
});
