import { test } from "@playwright/test";
import { is } from "./graphs";
import { gainsaid } from "../lib/graphs/gainsaid";
import { leaves, needs, range, seen, to } from "./fixtures/graphs/cases/r13-b-kit";

/** What halves, or doubles, in the same time again and again: forms/family/halving.ts. Every file here is made up. */
test("what halves, or doubles, in the same time again and again", async () => {
  const fall = (A: number[], T: number[], X: number[], dp = 1, lag = 0) =>
    X.map((x) => [x, ...A.map((a, k) => to(a * 2 ** (-Math.max(0, x - lag) / T[k]!) * (x < lag ? 0.4 : 1), dp))]);
  {
    const g = await needs(
      "caffeine in five people",
      "halving",
      [
        ["Time (h)", "Ana", "Ben", "Cat", "Dev", "Eli"],
        ...fall([8.2, 7.4, 9.1, 6.6, 8.8], [4.6, 5.2, 5.9, 4.1, 5.2], [0.5, 1, 2, 4, 6, 8, 10, 12], 2, 1),
      ],
      "Caffeine in saliva was measured for twelve hours. The half-life came from the last 5 points of each line. The mean half-life was 5.0 h, from 4.1 h to 5.9 h.",
      "Half the caffeine was gone after about 5.0 h",
      { mean: 5, shortest: 4.1, longest: 5.9 },
      true,
    );
    is("the time to halve stands large", !!g && /5\.0 h to fall by half/.test(seen(g)), g ? seen(g) : "");
  }
  await needs(
    "three isotopes",
    "halving",
    [
      ["Minutes", "Sample A", "Sample B", "Sample C"],
      ...fall(
        [900, 700, 1200],
        [2.5, 3.5, 6],
        range(9).map((i) => i * 1.5),
        1,
      ),
    ],
    "Counts fell steadily. Using the last 9 readings, the half-life averaged 4.0 minutes over the three samples.",
    "The three samples halved in 4 minutes on average",
    { mean: 4 },
  );
  await needs(
    "cells that double",
    "halving",
    [
      ["day", "low sugar", "high sugar", "no sugar"],
      ...range(8).map((d) => [d, to(20 * 2 ** (d / 2), 1), to(20 * 2 ** (d / 1.5), 1), to(20 * 2 ** (d / 2.5), 1)]),
    ],
    "Cell counts in thousands. The doubling time, from the last 8 days, averaged 2.0 days across the three feeds.",
    "Cells doubled every two days on average",
    { mean: 2 },
  );
  await needs(
    "a dye that fades in rows",
    "halving",
    [
      ["dye", "time_h", "colour_mg"],
      ...[
        ["blue", 80, 10],
        ["red", 64, 20],
        ["green", 90, 15],
      ].flatMap(([n, a, t]) => range(8).map((i) => [n!, i * 5, to((a as number) * 2 ** ((-i * 5) / (t as number)), 2)])),
    ],
    "The half-life came from the last 8 readings of each dye and averaged 15.0 h.",
    "The dyes lost half their colour in 15 h on average",
    { mean: 15 },
  );
  /* near misses */
  await leaves(
    "no half-life spoken of",
    "halving",
    [["Time (h)", "Ana", "Ben", "Cat"], ...fall([8, 7, 9], [5, 5, 5], range(8), 2)],
    "Levels fell over the day. The mean was 5.0 at the start.",
  );
  await leaves(
    "a half-life that doesn't come out",
    "halving",
    [["Time (h)", "Ana", "Ben", "Cat"], ...fall([8, 7, 9], [5, 5, 5], range(8), 2)],
    "From the last 5 points the half-life was 9.0 h.",
  );
  await leaves(
    "a straight fall",
    "halving",
    [["Time (h)", "Tank 1", "Tank 2", "Tank 3"], ...range(8).map((h) => [h, 100 - h * 9, 90 - h * 8, 95 - h * 7])],
    "The tanks emptied. We expected a half-life of 2.0 h from the last 4 points but found none.",
  );
  await leaves(
    "not along a time",
    "halving",
    [["Depth (m)", "Site A", "Site B", "Site C"], ...fall([80, 70, 90], [5, 5, 5], range(8), 2)],
    "Light halved with depth. The half-life of the dye was 5.0 h, from the last 5 points.",
  );
  {
    const g = await needs(
      "who was slowest",
      "halving",
      [["Time (h)", "Ana", "Ben", "Cat", "Dev"], ...fall([80, 74, 91, 66], [4, 5, 7, 4], [1, 2, 4, 6, 8, 10], 2)],
      "The half-life came from the last 5 points and averaged 5.0 h.",
      "Cat had the longest half-life of the four",
      { mean: 5, "time:Cat": 7 },
    );
    is("a title that names the wrong one is caught", !!g && gainsaid(g, "Ana had the longest half-life of the four") !== null);
  }
});
