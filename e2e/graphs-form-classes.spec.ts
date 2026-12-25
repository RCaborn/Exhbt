import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { CASES, NOT } from "./fixtures/graphs/cases/made-classes";
import { is } from "./graphs";

/** How many fell in each step of a scale: eight made-up tables, the titles that stand and give way, and what mustn't be offered. */
test("the classes form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  for (const c of CASES) {
    const g = drawn("classes", await material(c.file, c.rows, c.report), c.told);
    const row = { waits: 4, ages: 3, farms: 4 }[c.name];
    keeps(c.name, g, row ? { edit: { part: "n", row, to: 600 } } : {});
    /* one cell of these three has to grow a good deal before "most", "half" or "few" is untrue */ if (g) {
      is(`${c.name}: keeps the student's title`, g.recipe.origin !== "code", `${fill(g.recipe.title, g.recipe)} | ${g.recipe.misses?.join("; ")}`);
    }
  }
  for (const n of NOT) {
    const m = await material(n.file, n.rows, n.report);
    is(`${n.name} is offered no such picture`, !m.tables.some((t) => formOf("classes")!.offers(t, m).length));
  }
  const at = async (name: string, title: string) => {
    const c = CASES.find((q) => q.name === name)!;
    return drawn("classes", await material(c.file, c.rows, c.report), { ...c.told, title });
  };
  for (const [n, title, dark] of [
    ["waits", "22 cyclists waited more than a minute", [6, 8]],
    ["waits", "Only 4 cyclists waited 80 seconds or more", [8, 8]],
    ["ages", "Passengers were most often 18 to 24", [1, 1]],
    ["marks", "Most students scored more than 50", [5, 9]],
    ["books", "Few pupils had read 5 or more books", [5, 7]],
    ["commutes", "Few commuters went 30 km or more", [5, 5]],
  ] as [string, string, [number, number]][]) {
    const g = await at(n, title);
    is(`"${title}" stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
    is(`"${title}" is dark where it says`, g?.recipe.set?.from === dark[0] && g?.recipe.set?.to === dark[1], JSON.stringify(g?.recipe.set));
  }
  for (const [n, title] of [
    ["waits", "Most cyclists waited more than a minute"],
    ["waits", "Few cyclists waited under 20 seconds"],
    ["marks", "More students scored 81 to 90 than any other ten marks"],
    ["ages", "Most passengers were 65 and over"],
  ] as [string, string][]) {
    const g = await at(n, title);
    is(`"${title}" gives way`, g?.recipe.origin === "code", (g && fill(g.recipe.title, g.recipe)) || "");
  }
  is("a stretch no step ends at isn't drawn as if it were", !(await at("waits", "Most cyclists waited under 25 seconds")));
});
