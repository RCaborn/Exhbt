import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { figure } from "../components/graphs/draw/figure";
import { formOf, read } from "../lib/graphs/forms/all";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** Estimates before and after something happened: the step after it is marked, in the units and the words of the write-up. */
test("estimates before and after something happened", async () => {
  type Row = (string | number)[];
  const wob = (i: number) => [0.012, -0.009, 0.004, -0.015, 0.008, 0.001, -0.006, 0.011][((i % 8) + 8) % 8]!;
  const study = (heads: string[], from: number, to: number, at: (x: number) => number, half: number): Row[] => [
    heads,
    ...Array.from({ length: to - from + 1 }, (_, i) => from + i).map((x) => {
      const v = x === -1 ? 0 : (x < 0 ? wob(x) : at(x)) * (half > 1 ? 40 : 1),
        r = (q: number) => Math.round(q * 1e4) / 1e4;
      return [x, r(v), x === -1 ? 0 : r(v - half), x === -1 ? 0 : r(v + half)];
    }),
  ];
  const e = (v: number) => (100 * (Math.exp(v) - 1)).toFixed(1).replace("-", "");
  const CASES = [
    {
      name: "smoking",
      rows: study(["quarters_since_ban", "coef", "ci_low", "ci_high"], -6, 9, (x) => -0.12 + 0.002 * x + wob(x) / 4, 0.05),
      text: `# A ban and admissions\n\nI regressed log admissions on area and quarter effects. Intervals are 95%. In the first quarter admissions fell by ${e(-0.12 + wob(0) / 4)}% (${e(-0.12 + wob(0) / 4 - 0.05)}% to ${e(-0.12 + wob(0) / 4 + 0.05)}%), and the fall lasted.`,
      title: "The ban cut admissions from the first quarter, and the fall lasted",
      lie: "The ban raised admissions from the first quarter, and the rise lasted",
      unit: "%",
      word: "first quarter",
    },
    {
      name: "bonus",
      rows: study(["weeks_from_launch", "estimate", "lower", "upper"], -5, 12, (x) => 0.2 * Math.exp(-x / 3) + wob(x) / 5, 0.06),
      text: "# Did a bonus lift output?\n\nI estimated the difference between the two teams in each week, with 90% confidence intervals. Output rose at once, and the gain had gone within two months.",
      title: "The bonus lifted output at first, and the gain faded",
      lie: "The bonus cut output at first, and the drop faded",
      word: "first week",
    },
    {
      name: "heat",
      rows: study(["days_relative_to_event", "effect", "conf_low", "conf_high"], -7, 10, (x) => 0.31 - 0.012 * x + wob(x) / 5, 1.1),
      text: "# Heatwaves and call-outs\n\nThe effect is the number of extra call-outs a day against the same streets in cooler years, with a 95% interval.",
      title: "Call-outs jumped on the first day of a heatwave",
      lie: "Call-outs fell on the first day of a heatwave",
      word: "first day",
    },
    {
      name: "library",
      rows: study(["month_from_opening", "b", "ci_lower", "ci_upper"], -8, 8, (x) => 0.05 + 0.03 * x + wob(x) / 6, 0.08),
      text: "# A new library\n\nVisits to nearby shops are compared with shops across town, month by month. Intervals are 95%.",
      title: "Visits to nearby shops rose once the library opened",
      lie: "Visits to nearby shops fell once the library opened",
      word: "first month",
    },
  ];
  for (const c of CASES) {
    const m = await material(`${c.name}.csv`, c.rows, c.text),
      g = drawn("band", m, { title: c.title, strong: [] });
    keeps(c.name, g, { spare: ["edit"] });
    is(`${c.name}: the student's title stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
    if (!g) continue;
    const h = figure(g, [720], { id: "v" })
      .html.replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");
    is(`${c.name}: the step after the event is marked`, h.includes(c.word), h.slice(0, 400));
    is(`${c.name}: no heading of a statistics program is printed`, !/\b(?:coef|ci[ _]|conf[ _]|ci low|estimate_|b by)\b/i.test(h), h.slice(0, 400));
    if (c.unit)
      is(
        `${c.name}: logs are the percentages of the write-up`,
        read(g).col("mid")!.unit === "%" &&
          formOf("band")!
            .facts(read(g))
            .some((f) => f.key === "startBy" && Math.abs(f.value - Number(e(-0.12 + wob(0) / 4))) < 0.06),
      );
    const lie = drawn("band", m, { title: c.lie, strong: [] });
    is(`${c.name}: a title that says the opposite gives way`, lie?.recipe.origin === "code", lie ? fill(lie.recipe.title, lie.recipe) : "");
  }
  /* near misses: a scale through zero that no event stands at, a file of plain highs and lows, and logs the write-up never turned */
  const NOT: [string, Row[], string, string][] = [
    [
      "a temperature through zero",
      study(["temperature", "yield", "low", "high"], -5, 9, (x) => 0.3 + 0.02 * x, 0.05),
      "# Yield\n\nYield rose with temperature.",
      "Yield rose with temperature",
    ],
    [
      "readings from the start on",
      study(["weeks_from_start", "height", "low", "high"], 0, 14, (x) => 1 + 0.4 * x, 0.2),
      "# Growth\n\nThe plants grew from the first week.",
      "The plants grew week by week",
    ],
    [
      "years of weather",
      [["Year", "Mean", "Low", "High"], ...Array.from({ length: 14 }, (_, i) => [1990 + i, 9 + i / 10, 3, 17 + i / 10])],
      "# Weather\n\nIt grew warmer.",
      "It grew warmer",
    ],
  ];
  for (const [name, rows, text, title] of NOT) {
    const m = await material("notes.csv", rows, text),
      g = drawn("band", m, { title, strong: [] });
    is(`${name}: no step is an event`, !!g && !("first" in (g.recipe.set ?? {})), JSON.stringify(g?.recipe.set));
  }
  {
    const m = await material(
        "logs.csv",
        CASES[0]!.rows,
        "# A ban\n\nI regressed log admissions on quarter effects and report the coefficients, with 95% intervals. The first is -0.117.",
      ),
      g = drawn("band", m, { title: CASES[0]!.title, strong: [] });
    is("logs the write-up leaves as logs stay so", !!g && read(g).col("mid")!.unit !== "%");
  }
});
