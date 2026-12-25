import { test } from "@playwright/test";
import { is } from "./graphs";
import { gainsaid } from "../lib/graphs/gainsaid";
import { leaves, needs, range, seen, to } from "./fixtures/graphs/cases/r13-b-kit";

/** Shares of a whole at every step: forms/family/parts.ts. Every file here is made up. */
test("shares of a whole at every step", async () => {
  /** Parts that go in a straight line from one share to another, as amounts of a whole that itself grows. */
  const mix = (names: string[], from: number[], till: number[], steps: (string | number)[], whole: (j: number) => number, head: string, dp = 1) => [
    [head, ...names],
    ...steps.map((s, j) => [s, ...names.map((_, k) => to(((from[k]! + ((till[k]! - from[k]!) * j) / (steps.length - 1)) / 100) * whole(j), dp))]),
  ];
  const years = (a: number, n: number) => range(n).map((i) => a + i);
  {
    const g = await needs(
      "how freight moved",
      "parts",
      mix(["rail", "canal", "road", "air"], [50, 20, 28, 2], [18, 4, 68, 10], years(1960, 21), (j) => 300 + j * 20, "year"),
      "The old network is rail and canal. The old network fell from 70% in 1960 to 22% in 1980. Rail alone fell from 50% to 18%, canal from 20% to 4%, and road rose from 28% to 68%.",
      "The old network fell from 70% to 22% of freight",
      {},
      true,
    );
    is("the two that make up the old network are dark and added", !!g && /70%/.test(seen(g)) && /22%/.test(seen(g)), g ? seen(g) : "");
    is("a title that says it grew is caught", !!g && gainsaid(g, "The old network rose to 70% of freight") !== null);
  }
  await needs(
    "what a town threw away",
    "parts",
    mix(["paper", "food", "plastic", "glass"], [40, 30, 10, 20], [20, 30, 35, 15], years(2000, 12), (j) => 80 + j, "year"),
    "Plastic rose from 10% in 2000 to 35% in 2011 of the waste. Paper fell from 40% to 20%, and glass from 20% to 15%.",
    "Plastic rose from 10% to 35% of the town's waste",
    {},
  );
  await needs(
    "how pupils came to school",
    "parts",
    mix(
      ["walk", "bus", "car", "bike"],
      [55, 25, 15, 5],
      [30, 20, 45, 5],
      range(8).map((i) => `Week ${i + 1}`),
      () => 400,
      "week",
      0,
    ),
    "Those walking fell from 55% to 30%, the bus from 25% to 20% and the car rose from 15% to 45%.",
    "Pupils coming by car rose from 15% to 45%",
    {},
  );
  await needs(
    "minerals down a core, read as shares already",
    "parts",
    mix(["quartz", "mica", "clay", "calcite"], [60, 10, 20, 10], [30, 15, 45, 10], years(1990, 10), () => 100, "year"),
    "Clay rose from 20% in 1990 to 45% in 1999, quartz fell from 60% to 30%, and mica went from 10% to 15%.",
    "Clay rose from 20% to 45% of the samples",
    {},
  );
  /* near misses */
  await leaves(
    "prices make no whole",
    "parts",
    [["year", "bread", "milk", "eggs", "tea"], ...years(2000, 10).map((y, j) => [y, 80 + j * 5, 40 + j * 3, 120 + j * 2, 200 + j])],
    "Bread rose from 80p to 125p.",
  );
  await leaves(
    "shares that don't agree",
    "parts",
    mix(["rail", "canal", "road", "air"], [50, 20, 28, 2], [18, 4, 68, 10], years(1960, 12), (j) => 300 + j * 20, "year"),
    "Rail fell from 35% to 25%, road rose from 44% to 51% and canal fell from 12% to 9%.",
  );
  await leaves(
    "scores of four teams",
    "parts",
    [["year", "red", "blue", "green", "gold"], ...years(2000, 10).map((y, j) => [y, 60 - j, 55 + j, 70, 40 + j * 2])],
    "Red fell from 60 to 51.",
  );
  await leaves(
    "temperatures at four sites",
    "parts",
    [
      ["month", "roof", "cellar", "hall", "yard"],
      ...["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((m, j) => [m, 4 + j * 3, 9 + j, 17, 3 + j * 3.5]),
    ],
    "The roof warmed from 4 to 19 degrees, about 30% of the way.",
  );
});
