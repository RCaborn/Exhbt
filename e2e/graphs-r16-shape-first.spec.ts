import { test } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { asTheirs } from "../lib/graphs/as-theirs";
import { type Checked } from "../components/graphs/draw";
import { type PlotData } from "../lib/graphs/recipe";
import { SIZES, UNMATCHED, firstView, offShape, redrawn } from "../lib/graphs/first";
import { formOf } from "../lib/graphs/forms/all";
import * as engine from "../lib/graphs";
import { type RawTable } from "../lib/graphs/read";
import { is } from "./graphs";
import { drawn, material } from "./fixtures/graphs/cases/r13-b-kit";
import { shaped } from "./fixtures/graphs/cases/r16-shape-kit";
import { READER } from "./fixtures/graphs/cases/where";

/**
 * The check stands before the first picture whatever form our own picture has. The fault it was made for opened first unseen, for the halving scale is a form of its
 * own and only the plain forms were held against the student's graph. Also: a file in another unit, a report whose graphs can't be matched, and who may draw without
 * looking.
 */
test("the check stands before the first picture whatever form our own picture has", async () => {
  /* The fault itself, from end to end. */
  const theirs = (await shaped("521-report"))[0]!,
    m = await material(
      "plasma.csv",
      [["Volunteer", "Time (h)", "Plasma ibuprofen (mg/L)"], ...theirs.rows.map((r) => [r[2]!, Number(r[0]), Number(r[1])])],
      "Six volunteers took one tablet. The half-life came from the last four points of each line. The mean half-life was 2.1 h, from 1.6 h to 2.4 h.",
    ),
    form = formOf("family")!,
    halving = drawn(
      "family",
      m,
      { title: "Ibuprofen\u2019s half-life in six volunteers was close to two hours" },
      m.tables.flatMap((q) => form.offers(q, m)).findIndex((o) => o.set?.kind === "halving"),
    )!;
  {
    const v = firstView([halving], [theirs]);
    is("the halving picture is known for a picture of their graph", v.theirs === theirs);
    is("and it doesn't open first", v.views.at(-1)!.g === halving && v.views.at(-1)!.view === "how");
    is(
      "their own graph drawn again does",
      v.views[0]!.view === "first" && !offShape(theirs, v.views[0]!.g).length && v.views[0]!.g.recipe.set!.theirs === true,
    );
  }

  /* Every size. */
  is(
    "it is looked at on the narrowest phones too",
    [320, 280].every((w) => SIZES.some((s) => s.width === w)),
  );

  /* Another form, another unit, and readings that differ. */
  type Full = Checked & { data: PlotData };
  const of = (t: RawTable): Full => {
      const q = asTheirs(t);
      if ("cant" in q) throw Error(q.cant);
      return structuredClone(q.g) as Full;
    },
    change = (g: Full, by: (v: number, i: number, n: number) => number): Full => {
      const c = g.data.cols.find((q) => q.name === "v")!;
      c.v = (c.v as number[]).map((v, i, all) => by(v, i, all.length));
      return g;
    };
  for (const name of ["a13-dashed", "a22-two-limits", "a15-counts"]) {
    const [t] = await shaped(name),
      other = of(t!);
    other.recipe.form = "curve";
    const a = firstView([other], [t!]);
    is(
      `${name}: a picture of any form is matched by the rows it is drawn from`,
      a.theirs === t && a.views[0]!.g !== other && a.views.at(-1)!.view === "how",
    );
    const kg = of(t!),
      c = kg.data.cols.find((q) => q.name === "v")!;
    c.dp = (c.dp ?? 0) + 3;
    kg.recipe.set!.up = (kg.recipe.set!.up as number[]).map((v) => v / 1000);
    const b = firstView([kg], [t!]);
    is(`${name}: a file in kilograms and a report in grams are one graph`, b.theirs === t && b.views[0]!.g !== kg);
    // Half the readings are other numbers. That may be another graph, and nobody has checked it.
    const wrong = change(of(t!), (v, i, n) => (i < Math.ceil(n * 0.5) ? Math.round(v * 1.5 + 3) : v)),
      q = firstView([wrong], [t!]);
    is(
      `${name}: where none is matched the page says it hasn't been checked`,
      !q.theirs && q.unchecked === true && q.views[0]!.told.includes(UNMATCHED),
    );
  }
  {
    const [t] = await shaped("b12-walks"),
      wrong = change(of(t!), (v, i, n) => (i < n / 5 ? Math.round(v * 1.5 + 3000) : v)),
      q = firstView([wrong], [t!]);
    is(
      "where a fifth of the readings are wrong it is still their graph, and theirs is drawn",
      q.theirs === t && q.views[0]!.g !== wrong && q.views[0]!.view === "first",
    );
    is("with no graph in the report there is nothing to say", !firstView([wrong], []).views[0]!.told.length && !firstView([wrong], []).unchecked);
  }

  /* Who may draw their graph without looking at the drawing: first.ts, which looks, and nobody else. */
  const ROOT = join(READER, ".."),
    files = (at: string): string[] =>
      readdirSync(join(ROOT, at), { withFileTypes: true }).flatMap((f) =>
        f.isDirectory()
          ? ["node_modules", "test", "probe", ".git"].includes(f.name)
            ? []
            : files(join(at, f.name))
          : /\.m?tsx?$/.test(f.name)
            ? [join(at, f.name)]
            : [],
      ),
    drawing = files(".").filter((f) => /(?:import|export)\s+(?!type)[^;]*\basTheirs\b[^;]*from/.test(readFileSync(join(ROOT, f), "utf8")));
  is("only the file that looks at the drawing calls for it", drawing.join() === "first.ts", ...drawing);
  is("and the engine gives out only the two that look", "redrawn" in engine && "firstView" in engine && !("asTheirs" in engine));
  is("a redraw that is offered has been looked at", "g" in redrawn(theirs));
});
