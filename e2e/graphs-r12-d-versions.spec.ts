import { test } from "@playwright/test";
import { readAll } from "../lib/graphs/read-all";
import { unlike, versions } from "../lib/graphs/recast/versions";
import { book, csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { check, type Files } from "./fixtures/graphs/cases/r12-d-kit";

/** Two files or sheets under the same headings with the same names down the side are one table measured twice. */
test("two files or sheets under the same headings with the same names down the side are one table measured twice", async () => {
  const wob = (i: number, by = 1) => Math.sin(i * 12.9898) * by,
    r = (v: number, dp = 1) => Number(v.toFixed(dp)),
    avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  type Rows = (string | number)[][];
  /** One row a step, three goes across. */
  const steps = (head: string, xs: number[], f: (x: number) => number, go: string, seed: number, dp = 1): Rows => [
      [head, `${go} 1`, `${go} 2`, `${go} 3`],
      ...xs.map((x, i) => [x, ...[0, 1, 2].map((j) => r(f(x) + wob(seed + i * 7 + j, 0.4), dp))]),
    ],
    row = (R: Rows, x: string | number, dp = 1) => r(avg((R.find((q) => q[0] === x) as number[]).slice(1)), dp);
  const D = [5, 10, 20, 30, 40, 50, 60, 80],
    soilA = steps("Depth cm", D, (x) => 31 - x * 0.12, "core", 3),
    soilB = steps("Depth cm", D, (x) => 31 - x * 0.12 + Math.max(0, 9 - x * 0.2), "core", 90),
    W = [0, 50, 100, 150, 200, 250, 300, 350],
    beamA = steps("Load g", W, (x) => x * 0.05, "go", 11),
    beamB = steps("Load g", W, (x) => x * 0.028, "go", 60),
    names = ["Quads", "Hamstrings", "Calves", "Glutes", "Hip flexors"],
    people = (lift: number, seed: number): Rows => [
      ["Muscle", "try 1", "try 2", "try 3", "try 4"],
      ...names.map((n, i) => [n, ...[0, 1, 2, 3].map((j) => r(40 + i * 6 + lift + wob(seed + i * 5 + j, 1.5)))]),
    ],
    y19 = people(0, 4),
    y24 = people(7, 70),
    H = [8, 9, 10, 11, 12, 13, 14, 15, 16],
    siteA = steps("Hour", H, (x) => 60 + 4 * Math.sin(x), "day", 21),
    siteB = steps("Hour", H, (x) => 71 + 4 * Math.sin(x), "day", 44);
  const needs = {
    "soil moisture down a core, before and after mulch in the files' names": {
      files: [
        csv("moisture_before_mulch.csv", soilA),
        csv("moisture_after_mulch.csv", soilB),
        file(
          "report.md",
          `# Mulch and soil water\n\nI took three cores before the mulch went down and three after. At 5 cm the average moisture was ${row(soilA, 5)}% before and ${row(soilB, 5)}% after. At 80 cm it was ${row(soilA, 80)}% before and ${row(soilB, 80)}% after.`,
        ),
      ],
      title: "Mulch kept the top of the soil wetter",
      form: "curve",
      has: [row(soilA, 5), row(soilB, 5)],
    },
    "a beam with and without a rib, on two sheets": {
      files: book("deflection.xlsx", [
        { name: "Without rib", rows: beamA },
        { name: "With rib", rows: beamB },
      ]).then((b) => [
        b,
        file(
          "report.md",
          `# A rib on a card beam\n\nI loaded the same beam without a rib and then with a rib and read the sag in mm. At 350 g it sagged ${row(beamA, 350)} mm without the rib and ${row(beamB, 350)} mm with the rib. At 200 g the averages were ${row(beamA, 200)} mm and ${row(beamB, 200)} mm.`,
        ),
      ]) as Promise<Files>,
      title: "The rib nearly halved the sag",
      measure: "Sag, mm",
      form: "curve",
      has: [row(beamA, 350), row(beamB, 350)],
    },
    "strength by muscle in two years": {
      files: [
        csv("strength_2019.csv", y19),
        csv("strength_2024.csv", y24),
        file(
          "report.md",
          `# The squad's strength\n\nThe same tests were run in 2019 and 2024. The average for the quads went from ${row(y19, "Quads")} kg in 2019 to ${row(y24, "Quads")} kg in 2024, and for the glutes from ${row(y19, "Glutes")} to ${row(y24, "Glutes")} kg.`,
        ),
      ],
      title: "Quads tested stronger the second time",
      strong: ["Quads"],
      form: "boxes",
      has: [row(y19, "Quads"), row(y24, "Quads")],
    },
    "noise through the day at two sites": {
      files: [
        csv("noise_site_A.csv", siteA),
        csv("noise_site_B.csv", siteB),
        file(
          "report.md",
          `# Noise by two schools\n\nI read the sound level every hour at Site A and at Site B on three days. At 9 the average was ${row(siteA, 9)} dB at Site A and ${row(siteB, 9)} dB at Site B. At 15 it was ${row(siteA, 15)} dB and ${row(siteB, 15)} dB.`,
        ),
      ],
      title: "Site B was louder at every hour",
      form: "curve",
      has: [row(siteA, 15), row(siteB, 15)],
    },
  };
  const misses = {
    "two tables of different things": [
      csv("moisture_before.csv", soilA),
      csv(
        "worms_after.csv",
        steps("Depth cm", D, (x) => 60 - x * 0.5, "square", 5),
      ),
      file("report.md", "# Soil\n\nI took moisture before and counted worms after. At 5 cm the average moisture was 30.4% before."),
    ] as Files,
    "two files with hardly a name in common": [
      csv("strength_before.csv", y19),
      csv("strength_after.csv", [y24[0]!, ...["Biceps", "Triceps", "Deltoids", "Lats", "Quads"].map((n, i) => [n, 30 + i, 31 + i, 32 + i, 33 + i])]),
      file("report.md", "# Strength\n\nBefore, the quads averaged 40.2 kg. After, the biceps averaged 31.5 kg and the quads 35.5 kg."),
    ] as Files,
    "two runs that only have a number": [
      csv("run_1.csv", soilA),
      csv(
        "run_2.csv",
        steps("Depth cm", D, (x) => 31 - x * 0.12, "core", 200),
      ),
      file("report.md", `# Two runs\n\nAt 5 cm the averages were ${row(soilA, 5)}% and 30.5%.`),
    ] as Files,
    "a write-up that never speaks of the second file": [
      csv("moisture_before_mulch.csv", soilA),
      csv("moisture_after_mulch.csv", soilB),
      file(
        "report.md",
        `# Soil water with depth\n\nI took three cores. At 5 cm the average moisture was ${row(soilA, 5)}%, and at 80 cm it was ${row(soilA, 80)}%.`,
      ),
    ] as Files,
    "one file on its own": [
      csv("moisture_before.csv", soilA),
      file("report.md", `# Soil\n\nBefore the mulch the average at 5 cm was ${row(soilA, 5)}%, and nothing was read after.`),
    ] as Files,
  };
  await check("versions", versions, needs, misses);
  is(
    "what tells two names apart: words at the front",
    JSON.stringify(unlike("before_mulch.csv", "after_mulch.csv")) === '["before","after"]',
    JSON.stringify(unlike("before_mulch.csv", "after_mulch.csv")),
  );
  is("two goes with a number each aren't told apart", unlike("run_1.csv", "run_2.csv") === null);
  is(
    "one word more is with and without",
    JSON.stringify(unlike("with lid.csv", "without lid.csv")) === '["with lid","without lid"]',
    JSON.stringify(unlike("with lid.csv", "without lid.csv")),
  );
  {
    const [q] = versions(await readAll(await needs["a beam with and without a rib, on two sheets"].files));
    is(
      "with and without keep what they were with",
      q?.rows[0]?.[0] === "Without rib" && q.rows.at(-1)?.[0] === "With rib",
      JSON.stringify([q?.rows[0], q?.rows.at(-1)]),
    );
  }
});
