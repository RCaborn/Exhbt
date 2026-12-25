import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf, read } from "../lib/graphs/forms/all";
import { limitsOf } from "../lib/graphs/forms/process";
import { recounted } from "../lib/graphs/recount";
import { drawn, edited, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { CASES, NOT } from "./fixtures/graphs/cases/made-control";
import { is } from "./graphs";

/** Readings of a process against its limits: eight made-up processes, and what mustn't be offered. */
test("the control form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const near = (a: number | null, b: number, e = 0.005) => a !== null && Math.abs(a - b) <= e;
  // Worked by hand: readings 10, 12, 11, 13 step by 2, 1 and 2, so the usual step is 5/3 and the limits stand 2.66 of them out.
  {
    const L = limitsOf(
        "x",
        "mr",
        [10, 12, 11, 13].map((v) => ({ name: "", v: [v] })),
      ),
      [lo, hi] = L.at();
    is(
      "single readings from the moving range",
      near(L.mid, 11.5) && near(lo, 11.5 - (2.66 * 5) / 3) && near(hi, 11.5 + (2.66 * 5) / 3),
      `${lo} ${hi}`,
    );
  }
  {
    const L = limitsOf(
        "xbar",
        "mr",
        [
          [8, 10, 12, 10, 10],
          [9, 11, 10, 13, 12],
        ].map((v) => ({ name: "", v })),
      ),
      [lo, hi] = L.at();
    is("averages of five from their ranges", near(L.mid, 10.5) && near(lo, 10.5 - 0.577 * 4) && near(hi, 10.5 + 0.577 * 4));
  }
  {
    const L = limitsOf("p", "mr", [
        { name: "", v: [5], n: 100 },
        { name: "", v: [15], n: 100 },
      ]),
      [lo, hi] = L.at(100);
    is("shares from their own sizes", near(L.mid, 0.1) && near(lo, 0.01) && near(hi, 0.19));
    is("and none under nothing", L.at(10)[0] === null);
  }
  {
    const L = limitsOf(
      "c",
      "mr",
      [4, 6, 2].map((v) => ({ name: "", v: [v] })),
    );
    is("counts from their square root", near(L.at()[1], 10) && L.at()[0] === null);
  }
  for (const c of CASES) {
    const g = drawn("control", await material(c.file, c.rows, c.report), c.told);
    keeps(c.name, g, c.edit ? { edit: c.edit } : {});
    if (g) {
      is(`${c.name}: keeps the student's title`, g.recipe.origin !== "code", `${fill(g.recipe.title, g.recipe)} | ${g.recipe.misses?.join("; ")}`);
    }
  }
  for (const n of NOT) {
    const m = await material(n.file, n.rows, n.report);
    is(`${n.name} is offered no limits`, !m.tables.some((t) => formOf("control")!.offers(t, m).length));
  }
  const jars = await material(CASES[0]!.file, CASES[0]!.rows, CASES[0]!.report),
    lie = drawn("control", jars, { title: "All 40 batches stayed within the limits" });
  is(
    "a title that says all is well gives way where it isn't",
    lie?.recipe.origin === "code" && /Batch 27/.test(fill(lie.recipe.title, lie.recipe)),
    (lie && fill(lie.recipe.title, lie.recipe)) || "",
  );
  const wrong = drawn("control", jars, { title: "Batch 12 went above the upper limit" });
  is("nor does one that names the wrong batch stand", wrong?.recipe.origin === "code");
  if (lie) {
    const e = recounted(edited(lie, { part: "v", row: 26, to: 340.2 }));
    is("put right in the editor, the title says so", /All 40/.test(fill(e.recipe.title, e.recipe)), fill(e.recipe.title, e.recipe));
    is(
      "and nothing is dark",
      !formOf("control")!
        .facts(read(e))
        .find((f) => f.key === "out")!.value,
    );
  }
  for (const title of [
    "39 of 40 batches kept within the limits",
    "Only one batch of jam was overfilled",
    "Fill weight averaged 340 g across 40 batches",
    "Batch 27 weighed 347.4 g, well over the limit",
    "The machine stayed in control but for batch 27",
    "97.5% of batches stayed within the limits",
  ]) {
    const g = drawn("control", jars, { title });
    is(`"${title}" stands`, g?.recipe.origin !== "code", g?.recipe.misses?.join("; "));
  }
});
