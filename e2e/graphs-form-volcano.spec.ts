import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf, read } from "../lib/graphs/forms/all";
import { layout } from "../components/graphs/draw";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { CASES, NOT } from "./fixtures/graphs/cases/made-volcano";
import { is } from "./graphs";

/** Hundreds or thousands of tests at once: eight made-up files, the counts worked out again by hand, and what mustn't be offered. */
test("the volcano form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  for (const c of CASES) {
    const g = drawn("volcano", await material(c.file, c.rows, c.report), c.told);
    keeps(c.name, g, {
      edit: { part: "x", row: 0, to: 0 },
      spare: ["edit"] /* No one row in hundreds turns "more rose than fell" round. A title with a count is edited below. */,
    });
    if (g) {
      is(`${c.name}: keeps the student's title`, g.recipe.origin !== "code", `${fill(g.recipe.title, g.recipe)} | ${g.recipe.misses?.join("; ")}`);
    }
  }
  {
    const c = CASES[4]!,
      g = drawn("volcano", await material(c.file, c.rows, c.report), c.told)!,
      V = formOf("volcano")!.facts(read(g)),
      hit = c.rows.slice(1).filter((r) => Math.abs(Number(r[2])) >= 1 && Number(r[6]) <= 0.05);
    is(
      "the counts are of every row, drawn or not",
      V.find((f) => f.key === "hits")!.value === hit.length &&
        V.find((f) => f.key === "all")!.value === 14200 &&
        V.find((f) => f.key === "up")!.value === hit.filter((r) => Number(r[2]) > 0).length,
      `${V[0]!.value} and ${hit.length}`,
    );
    is("and the file stays small enough to keep", JSON.stringify(g.data).length < 128_000, String(JSON.stringify(g.data).length));
  }
  for (const n of NOT) {
    const m = await material(n.file, n.rows, n.report);
    is(`${n.name} is offered no such picture`, !m.tables.some((t) => formOf("volcano")!.offers(t, m).length));
  }
  const yeast = await material(CASES[0]!.file, CASES[0]!.rows, CASES[0]!.report),
    up = CASES[0]!.rows.slice(1).filter((r) => Number(r[2]) >= 1 && Number(r[4]) <= 0.05).length,
    down = CASES[0]!.rows.slice(1).filter((r) => Number(r[2]) <= -1 && Number(r[4]) <= 0.05).length;
  {
    const g = drawn("volcano", yeast, { title: `Heat changed ${up + down} yeast genes`, rowIs: "gene", rowsAre: "genes" }),
      one = g ? g.data!.cols[1]!.v!.findIndex((v, i) => v! >= 100 && g.data!.cols[2]!.v![i]! >= 131) : 0;
    keeps("counted", g, { edit: { part: "x", row: one, to: 0 } });
    const t0 = performance.now();
    layout(g!, 720, { id: "q" });
    const ms = performance.now() - t0;
    is("thousands of dots are laid out quickly", ms < 900, `${Math.round(ms)} ms`);
  }
  for (const title of [
    `Heat changed ${up + down} yeast genes`,
    `Heat turned up ${up} genes and turned down ${down}`,
    "HSP26 was among the genes heat switched on most",
    `Of ${up + down} genes that changed, ${up} went up`,
    `About ${Math.round((100 * (up + down)) / 5741)}% of yeast genes changed with heat`,
    "Two thirds of the genes that changed were switched on",
  ]) {
    const g = drawn("volcano", yeast, { title, rowIs: "gene", rowsAre: "genes" });
    is(`"${title}" stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
  }
  for (const title of ["Heat changed 411 yeast genes", "Heat mostly switched genes off", "No gene changed with heat"]) {
    const g = drawn("volcano", yeast, { title, rowIs: "gene", rowsAre: "genes" });
    is(`"${title}" gives way`, g?.recipe.origin === "code", (g && fill(g.recipe.title, g.recipe)) || "");
  }
});
