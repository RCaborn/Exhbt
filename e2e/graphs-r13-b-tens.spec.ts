import { test } from "@playwright/test";
import { is } from "./graphs";
import { errors, leaves, needs, range, seen, to } from "./fixtures/graphs/cases/r13-b-kit";

/** Two measures over many tens, with the slope the write-up gives: forms/family/powers.ts. Every file here is made up. */
test("two measures over many tens, with the slope the write-up gives", async () => {
  const law = (names: [string, number, number][], X: number[], heads: string[], seed: number, off = 0.02) => {
    const e = errors(seed);
    return [heads, ...names.flatMap(([n, a, b]) => X.map((x) => [n, x, Number((a * x ** b * 10 ** (e() * off)).toExponential(3))]))];
  };
  const kg = [0.02, 0.05, 0.2, 0.6, 2, 7, 25, 90, 300, 1000];
  {
    const g = await needs(
      "resting heat of animals",
      "powers",
      law(
        [
          ["mammals", 3.4, 0.75],
          ["reptiles", 0.31, 0.77],
        ],
        kg,
        ["class", "mass_kg", "heat_W"],
        3,
        0,
      ),
      "I plotted heat against mass on two log scales. The slope for mammals was 0.75 and the slope for reptiles was 0.77. Theory predicts a slope of 0.75.",
      "Heat rose with mass at a slope of 0.75 in mammals",
      { "slope:mammals": 0.75 },
      true,
    );
    is("the slopes stand on the picture", !!g && /slope 0\.75/.test(seen(g)) && /slope 0\.77/.test(seen(g)), g ? seen(g) : "");
  }
  await needs(
    "sort times",
    "powers",
    law(
      [
        ["bubble", 2e-6, 2],
        ["merge", 4e-6, 1.09],
      ],
      [100, 300, 1000, 3000, 10000, 30000, 100000],
      ["method", "items", "seconds"],
      5,
      0,
    ),
    "Time against items on log scales gave a slope of 2.00 for bubble and a slope of 1.09 for merge. Theory predicts 2 for bubble.",
    "Bubble sort slowed down far faster than merge sort",
    { "slope:bubble": 2, "slope:merge": 1.09, "tens:bubble": 100 },
  );
  await needs(
    "pressure loss in pipes",
    "powers",
    law(
      [
        ["smooth", 0.5, 1.75],
        ["rough", 0.9, 2],
      ],
      [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10],
      ["pipe", "speed_ms", "loss_Pa"],
      9,
      0,
    ),
    "The exponent was 1.75 for smooth pipe and the exponent was 2.00 for rough pipe, fitted to loss against speed.",
    "Rough pipe lost pressure faster than smooth",
    { "slope:smooth": 1.75, "slope:rough": 2 },
  );
  await needs(
    "drops off with distance",
    "powers",
    law(
      [
        ["lamp", 40, -2],
        ["tube", 9, -1],
      ],
      [0.05, 0.1, 0.2, 0.4, 0.8, 1.6, 3.2, 6.4],
      ["source", "distance_m", "light_lux"],
      11,
      0,
    ),
    "Light against distance fell with a slope of -2.00 for the lamp and a slope of -1.00 for the tube, as theory predicts for a point, -2.",
    "The lamp faded with distance twice as steeply as the tube",
    { "slope:lamp": -2, "slope:tube": -1 },
  );
  /* near misses */
  await leaves(
    "a slope the readings don't give",
    "powers",
    law(
      [
        ["mammals", 3.4, 0.75],
        ["birds", 3.9, 0.6],
      ],
      kg,
      ["class", "mass_kg", "heat_W"],
      3,
    ),
    "The slope was 0.85 for mammals and the slope was 0.95 for birds.",
  );
  await leaves(
    "a straight line on plain scales",
    "powers",
    [["wire", "load_N", "stretch_mm"], ...["steel", "copper"].flatMap((n, k) => range(8).map((i) => [n, i + 1, to((i + 1) * (k ? 0.52 : 0.21), 2)]))],
    "The slope was 0.21 for steel and the slope was 0.52 for copper.",
  );
  await leaves(
    "no slope spoken of",
    "powers",
    law(
      [
        ["mammals", 3.4, 0.75],
        ["reptiles", 0.31, 0.77],
      ],
      kg,
      ["class", "mass_kg", "heat_W"],
      3,
      0,
    ),
    "Mammals burned about 0.75 of what we expected and reptiles 0.77.",
  );
  await leaves(
    "a reading of nothing has no place in tens",
    "powers",
    [
      ["class", "mass_kg", "heat_W"],
      ...["mammals", "reptiles"].flatMap((n) => [0, ...kg].map((x) => [n, x, Number((3 * x ** 0.75).toExponential(3))])),
    ],
    "The slope for mammals was 0.75 and the slope for reptiles was 0.75.",
  );
});
