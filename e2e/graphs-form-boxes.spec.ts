import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { besideNames, figure } from "../components/graphs/draw/figure";
import { formOf } from "../lib/graphs/forms/all";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { CASES, NOT } from "./fixtures/graphs/cases/made-boxes";
import { is } from "./graphs";

/** Groups known by a few numbers each: eight made-up tables, what each part says, the titles that stand and give way, and what mustn't be offered. */
test("the boxes form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  for (const c of CASES) {
    const g = drawn("boxes", await material(c.file, c.rows, c.report), c.told);
    keeps(
      c.name,
      g,
      c.name === "moths"
        ? { spare: ["words"] /* twelve sites, each named, as a list of up to 16 rows is; held to 40 without the names below */ }
        : c.name === "requests"
          ? { edit: { part: "mid", row: 2, to: 100 } }
          : {},
    );
    if (c.name === "moths" && g)
      for (const w of [340, 720]) {
        const n = besideNames(
          figure(g, [w])
            .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
            .replace(/<div class="gx-sr">[\s\S]*$/, " ")
            .replace(/ aria-label="[^"]*"/g, ""),
        );
        is(`moths at ${w}: 40 words beside the names`, n <= 40, String(n));
      }
    if (g) {
      is(`${c.name}: keeps the student's title`, g.recipe.origin !== "code", `${fill(g.recipe.title, g.recipe)} | ${g.recipe.misses?.join("; ")}`);
      is(`${c.name}: every row is there`, g.data!.rows === (c.name === "describe" ? 4 : c.rows.length - 1));
    }
  }
  for (const n of NOT) {
    const m = await material(n.file, n.rows, n.report);
    is(`${n.name} is offered no such picture`, !m.tables.some((t) => formOf("boxes")!.offers(t, m).length));
  }
  const at = async (name: string, title: string, strong: string[] = []) => {
    const c = CASES.find((q) => q.name === name)!;
    return drawn("boxes", await material(c.file, c.rows, c.report), { ...c.told, title, strong });
  };
  for (const [n, title, strong] of [
    ["clinic", "Millfield's middling wait was twice Westhill's or close to it", ["Millfield"]],
    ["clinic", "A quarter of patients at Harbour waited more than 31 minutes", ["Harbour"]],
    ["clinic", "Nobody at Station Road waited more than 47 minutes", ["Station Road"]],
    ["sleep", "Night staff slept 1.8 hours less than day staff", ["Night shift", "Day shift"]],
    ["flour", "Mixing both gave the most uneven strength", ["Both"]],
  ] as [string, string, string[]][]) {
    const g = await at(n, title, strong);
    is(`"${title}" stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
  }
  for (const [n, title, strong] of [
    ["clinic", "Harbour kept people waiting longest", ["Harbour"]],
    ["sleep", "Night shift staff slept more than day shift staff", ["Night shift", "Day shift"]],
    ["clinic", "Half the patients at Millfield waited more than 44 minutes", ["Millfield"]],
    ["pay", "Nurses' pay varies most", ["Nurse"]],
  ] as [string, string, string[]][]) {
    const g = await at(n, title, strong);
    is(`"${title}" gives way`, g?.recipe.origin === "code", (g && fill(g.recipe.title, g.recipe)) || "");
  }
});
