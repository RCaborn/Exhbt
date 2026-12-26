import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { CASES, NOT } from "./fixtures/graphs/cases/made-prices";
import { is } from "./graphs";

/** A price day by day with its opening, highest, lowest and close: eight made-up files, the stretch each title is about, and what mustn't be offered. */
test("the prices form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  for (const c of CASES) {
    const g = drawn("prices", await material(c.file, c.rows, c.report), c.told);
    const down = !!g && /lost|gave|slid|fell|dropped/.test(c.told.title),
      row = g ? (g.recipe.set!.to as number) : 0;
    keeps(
      c.name,
      g,
      g
        ? {
            edit: {
              part: "c",
              row,
              to:
                (g.data!.cols.find((q) => q.name === "c")!.v![row]! / 10 ** (g.data!.cols.find((q) => q.name === "c")!.dp ?? 0)) * (down ? 9 : 0.08),
            },
          }
        : {},
    );
    if (g) {
      is(`${c.name}: keeps the student's title`, g.recipe.origin !== "code", `${fill(g.recipe.title, g.recipe)} | ${g.recipe.misses?.join("; ")}`);
    }
  }
  for (const n of NOT) {
    const m = await material(n.file, n.rows, n.report);
    is(`${n.name} is offered no such picture`, !m.tables.some((t) => formOf("prices")!.offers(t, m).length));
  }
  const at = async (name: string, title: string) => {
    const c = CASES.find((q) => q.name === name)!;
    return drawn("prices", await material(c.file, c.rows, c.report), { ...c.told, title });
  };
  for (const [n, title] of [
    ["airline", "The airline's shares rose in March"],
    ["shop", "The shares fell through October"],
    ["decade", "The rail firm's shares halved"],
    ["airline", "The shares lost 61% of their price"],
  ] as const) {
    const g = await at(n, title);
    is(`"${title}" gives way`, g?.recipe.origin === "code", (g && fill(g.recipe.title, g.recipe)) || "");
  }
});
