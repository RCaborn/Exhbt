import { test } from "@playwright/test";
import { is } from "./graphs";
import { leaves, needs, range, seen, to } from "./fixtures/graphs/cases/r13-b-kit";

/** A curve for each setting, and where each starts, or how high it gets, against the setting: forms/family/starts.ts. Every file here is made up. */
test("a curve for each setting, and where each starts, or how high it gets, against the setting", async () => {
  const sweep = (heads: string[], Z: number[], X: number[], f: (z: number, x: number) => number, dp = 1) => [
    heads,
    ...Z.flatMap((z) => X.map((x) => [z, x, to(f(z, x), dp)])),
  ];
  const X = range(12).map((i) => i * 2);
  {
    const g = await needs(
      "pump at four speeds",
      "starts",
      sweep(["speed_rpm", "flow", "head_m"], [600, 1200, 1800, 2400], X, (z, x) => z * 0.01 - x * x * 0.012),
      "Head at no flow was 6.0 m, 12.0 m, 18.0 m and 24.0 m at 600, 1200, 1800 and 2400 rpm, a straight line with speed.",
      "Head at no flow rose in a straight line with speed",
      { "start:600 rpm": 6, "start:2400 rpm": 24, times: 4 },
      true,
    );
    is("each start is printed", !!g && [6, 12, 18, 24].every((v) => seen(g).includes(String(v))), g ? seen(g) : "");
  }
  await needs(
    "enzyme rate over time",
    "starts",
    sweep(["dose_mg", "minute", "rate"], [5, 10, 20, 40], X, (z, x) => z * 0.5 * Math.exp(-x / 15), 2),
    "The first rates were 2.50, 5.00, 10.00 and 20.00 at the four doses.",
    "The first rate doubled each time the dose did",
    { times: 8 },
  );
  await needs(
    "how high it splashed",
    "starts",
    sweep(["height_cm", "ms", "splash_mm"], [10, 20, 30, 40], X, (z, x) => (z * 0.8 * x * Math.exp(1 - x / 8)) / 8),
    "The highest splash was 8.0 mm, 16.0 mm, 24.0 mm and 32.0 mm as the drop went up.",
    "Splashes got higher in step with the drop",
    { times: 4 },
  );
  await needs(
    "heater at five settings",
    "starts",
    sweep(["setting_W", "distance_cm", "glow"], [50, 100, 150, 200, 250], X, (z, x) => z * 0.4 - x * 0.7),
    "Closest in, the glow read 20.0, 40.0, 60.0, 80.0 and 100.0.",
    "Glow close in rose in proportion to the setting",
    { times: 5 },
  );
  {
    const g = await needs(
      "settings the write-up lists are no readings",
      "starts",
      sweep(["dose_mg", "minute", "uptake"], [10, 20, 30, 40, 50], X, (z, x) => z * 0.3 - x * 0.2),
      "Doses were 10, 20, 30, 40 and 50 mg. Uptake at the start was 3.0, 6.0, 9.0 and 12.0 for the first four.",
      "Uptake at the start rose in step with the dose",
      { times: 5 },
    );
    is("the readings run up the side, and not the settings", g?.recipe.names.y === "Uptake", g?.recipe.names.y);
  }
  /* near misses */
  await leaves(
    "starts that lie on no line",
    "starts",
    sweep(["speed_rpm", "flow", "head_m"], [600, 1200, 1800, 2400], X, (z, x) => [6, 21, 8, 13][z / 600 - 1]! - x * 0.1),
    "Head at no flow was 6.0 m, 21.0 m, 8.0 m and 13.0 m.",
  );
  await leaves(
    "starts the write-up never gives",
    "starts",
    sweep(["speed_rpm", "flow", "head_m"], [600, 1200, 1800, 2400], X, (z, x) => z * 0.01 - x * 0.1),
    "The pump did best at full speed.",
  );
  await leaves(
    "numbers that are names of runs",
    "starts",
    sweep(["run", "flow", "head_m"], [1, 2, 3, 4], X, (z, x) => z * 6 - x * 0.1),
    "Head at no flow was 6.0 m, 12.0 m, 18.0 m and 24.0 m.",
  );
  await leaves(
    "two settings are no line",
    "starts",
    sweep(["speed_rpm", "flow", "head_m"], [600, 1200], X, (z, x) => z * 0.01 - x * 0.1),
    "Head at no flow was 6.0 m and 12.0 m.",
  );
});
