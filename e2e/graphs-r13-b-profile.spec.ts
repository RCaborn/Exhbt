import { test } from "@playwright/test";
import { is } from "./graphs";
import { gainsaid } from "../lib/graphs/gainsaid";
import { leaves, needs, range, seen, to } from "./fixtures/graphs/cases/r13-b-kit";

/** One line measured twice, with what went and what came between: forms/family/between.ts. Every file here is made up. */
test("one line measured twice, with what went and what came between", async () => {
  const at = range(13).map((i) => i * 5),
    bump = (x: number, c: number, h: number, w = 8) => h * Math.exp(-(((x - c) / w) ** 2)),
    wide = (heads: string[], f: (x: number) => number, g: (x: number) => number) => [heads, ...at.map((x) => [x, to(f(x), 2), to(g(x), 2)])];
  const bed = (x: number) => 3 + x * 0.02;
  {
    const g = await needs(
      "a river bed after a flood",
      "between",
      wide(["distance_m", "before_m", "after_m"], bed, (x) => bed(x) - bump(x, 20, 0.9) + bump(x, 45, 0.4)),
      "The bed was scoured by up to 0.90 m, 20 m from the bank, and built up by 0.40 m further over.",
      "The bed dropped up to 0.90 m near the bank",
      { drop: 0.9, dropAt: 20, rise: 0.4, riseAt: 45 },
      true,
    );
    is("the largest change stands at its place", !!g && /0\.90 m lower, 20 m out/.test(seen(g)), g ? seen(g) : "");
    is("a title that says it only rose is let by, for part of it did", !!g && gainsaid(g, "The bed rose along the line") === null);
  }
  await needs(
    "a snow line in rows",
    "between",
    [
      ["visit", "distance_m", "snow_cm"],
      ...(["January", "March"] as const).flatMap((v, k) => at.map((x) => [v, x, to(80 - x * 0.3 - (k ? bump(x, 30, 24.5, 14) : 0), 1)])),
    ],
    "Snow was measured along one line. It thinned most 30 m out, where 24.5 cm was lost.",
    "Snow thinned by up to 24.5 cm by March",
    { drop: 24.5, dropAt: 30 },
  );
  await needs(
    "a road surface",
    "between",
    wide(
      ["chainage_m", "old_mm", "new_mm"],
      (x) => 100 - bump(x, 35, 12.5),
      () => 100.25,
    ),
    "Resurfacing raised the road by as much as 12.75 mm at 35 m.",
    "The new surface rose most at 35 m",
    { rise: 12.75, riseAt: 35 },
  );
  await needs(
    "a glacier's edge",
    "between",
    wide(
      ["distance_m", "2011_m", "2021_m"],
      (x) => 40 - x * 0.2,
      (x) => 40 - x * 0.2 - 3.5 - bump(x, 10, 6.25),
    ),
    "Between the two surveys the ice was lowered by at most 9.75 m, at 10 m along the line.",
    "The ice dropped by up to 9.75 m in ten years",
    { drop: 9.75, dropAt: 10 },
  );
  /* near misses */
  await leaves(
    "a change the readings don't give",
    "between",
    wide(["distance_m", "before_m", "after_m"], bed, (x) => bed(x) - bump(x, 20, 0.9)),
    "The bed was scoured by up to 1.60 m near the bank.",
  );
  await leaves(
    "two things along a time",
    "between",
    wide(
      ["minute", "tank_c", "room_c"],
      (x) => 60 - x,
      (x) => 20 + bump(x, 20, 0.9),
    ),
    "The tank dropped by up to 40.00 c.",
  );
  await leaves(
    "three visits",
    "between",
    [["visit", "distance_m", "sand_m"], ...["May", "June", "July"].flatMap((v, k) => at.map((x) => [v, x, to(bed(x) - k * bump(x, 20, 0.45), 2)]))],
    "The bed dropped by up to 0.90 m.",
  );
  await leaves(
    "places with names and no distance",
    "between",
    [["site", "before_m", "after_m"], ...["Ford", "Weir", "Mill", "Bend", "Pool", "Lock"].map((s, i) => [s, 3 + i, to(3 + i - 0.9, 2)])],
    "Every site dropped by 0.90 m.",
  );
});
