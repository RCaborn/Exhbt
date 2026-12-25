import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { CASES, NOT } from "./fixtures/graphs/cases/made-band";
import { is } from "./graphs";

/** A middle value with a low and a high at each step: eight made-up tables, the titles that stand and give way, and what mustn't be offered. */
test("the band form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  for (const c of CASES) {
    const g = drawn("band", await material(c.file, c.rows, c.report), c.told);
    keeps(c.name, g, c.edit ? { edit: c.edit } : {});
    if (g) {
      is(`${c.name}: keeps the student's title`, g.recipe.origin !== "code", `${fill(g.recipe.title, g.recipe)} | ${g.recipe.misses?.join("; ")}`);
      is(`${c.name}: every row is there`, g.data!.rows === c.rows.length - 1);
    }
  }
  for (const n of NOT) {
    const m = await material(n.file, n.rows, n.report);
    is(`${n.name} is offered no such picture`, !m.tables.some((t) => formOf("band")!.offers(t, m).length));
  }
  const at = async (name: string, title: string, strong: string[] = []) => {
    const c = CASES.find((q) => q.name === name)!;
    return drawn("band", await material(c.file, c.rows, c.report), { ...c.told, title, strong });
  };
  for (const [n, title, strong] of [
    ["lake", "The 1990s were cooler than the last ten years", []],
    ["cars", "Prices fell from \u00a321,000 to \u00a32,600 over 13 years", []],
    ["trial", "Leaflet scores were higher than Exercise scores by week 12", ["Leaflet"]],
    ["months", "January is the coldest month", []],
  ] as [string, string, string[]][]) {
    const g = await at(n, title, strong);
    is(`"${title}" stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
  }
  for (const [n, title, strong] of [
    ["lake", "The lake's summer surface is cooler than in the 1990s", []],
    ["polls", "Support for the scheme rose through 2023", []],
    ["trial", "Exercise left more pain than the Leaflet", ["Exercise"]],
    ["cars", "Prices fell to \u00a31,100", []],
  ] as [string, string, string[]][]) {
    const g = await at(n, title, strong);
    is(`"${title}" gives way`, g?.recipe.origin === "code", (g && fill(g.recipe.title, g.recipe)) || "");
  }
});
