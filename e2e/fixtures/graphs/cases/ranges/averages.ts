import { ans } from "../messy";
/**
 * Made-up tables of averages with their spread, one for each way people type one, and what is to come of it: the kind and the first number's two sides.
 * `kind` null means that nothing in the table is a spread, or that not every number has one.
 */
export type Case = {
  files: { name: string; text: string }[];
  a: ReturnType<typeof ans>;
  kind: "sd" | "se" | "ci" | "pm" | null;
  first?: [number, number];
  conf?: number;
};
const md = (text: string) => [{ name: "report.md", text }];
const soil = (t: string) =>
  [
    ["Clay", "12.4"],
    ["Loam", "19.8"],
    ["Sand", "9.1"],
  ].map(([k, v]) => [k, `${v}${t}`] as [string, string]);
export const AVERAGES: Record<string, Case> = {
  beside: {
    kind: "sd",
    first: [3.1, 3.1],
    files: md(
      "# Bean plants in three soils\n\nWe grew 45 bean plants, 15 in each soil, and measured them after four weeks. Loam gave the tallest plants.\n\nTable 1. Height after four weeks\n\n| Soil | n | Mean height (cm) | SD (cm) |\n|---|---|---|---|\n| Clay | 15 | 12.4 | 3.1 |\n| Loam | 15 | 19.8 | 2.6 |\n| Sand | 15 | 9.1 | 2.2 |\n",
    ),
    a: ans("dots", "Mean height, cm", soil(""), {
      row: "soil/soils",
      strong: ["Loam"],
      title: "Bean plants grew tallest in loam, 19.8 cm on average",
    }),
  },
  pm: {
    kind: "se",
    first: [0.8, 0.8],
    files: md(
      "# Bean plants in three soils\n\nLoam gave the tallest plants. Values are means ± one standard error, 15 plants in each soil.\n\n| Soil | Height (cm) |\n|---|---|\n| Clay | 12.4 ± 0.8 |\n| Loam | 19.8 ± 0.7 |\n| Sand | 9.1 ± 0.6 |\n",
    ),
    a: ans(
      "dots",
      "Height, cm",
      [
        ["Clay", "12.4 ± 0.8"],
        ["Loam", "19.8 ± 0.7"],
        ["Sand", "9.1 ± 0.6"],
      ],
      { row: "soil/soils", strong: ["Loam"], title: "Bean plants grew tallest in loam, 19.8 cm" },
    ),
  },
  unsaid: {
    kind: "pm",
    first: [4, 4],
    files: md(
      "# Paper bridges\n\nI loaded four paper bridges until they gave way. The arch held the most.\n\n| Bridge | Load at failure (g) |\n|---|---|\n| Flat | 86 ± 4 |\n| Folded | 212 ± 9 |\n| Arch | 341 ± 15 |\n| Tube | 268 ± 12 |\n",
    ),
    a: ans(
      "dots",
      "Load at failure, g",
      [
        ["Flat", "86 ± 4"],
        ["Folded", "212 ± 9"],
        ["Arch", "341 ± 15"],
        ["Tube", "268 ± 12"],
      ],
      { row: "bridge/bridges", strong: ["Arch"], title: "The arch held 341 g, more than any other bridge" },
    ),
  },
  brackets: {
    kind: "sd",
    first: [51, 51],
    files: md(
      "# Naming colours\n\nTwenty people named ink colours under three conditions. Clashing words slowed them down.\n\nTable 2. Mean naming time (SD in brackets)\n\n| Condition | Time (ms) |\n|---|---|\n| Matching word | 612 (51) |\n| No word | 655 (48) |\n| Clashing word | 803 (74) |\n",
    ),
    a: ans(
      "dots",
      "Mean naming time, ms",
      [
        ["Matching word", "612"],
        ["No word", "655"],
        ["Clashing word", "803"],
      ],
      { row: "condition/conditions", strong: ["Clashing word"], title: "A clashing word slowed people to 803 ms" },
    ),
  },
  limits: {
    kind: "ci",
    conf: 95,
    first: [0.4, 0.4],
    files: [
      {
        name: "sleep.csv",
        text: "year_group,mean_hours,ci_low,ci_high\nYear 7,9.1,8.7,9.5\nYear 9,8.3,7.9,8.8\nYear 11,7.4,7.0,7.9\nYear 13,6.8,6.3,7.2\n",
      },
      ...md(
        "# Sleep by year group\n\nWe asked 160 pupils how long they slept on school nights. Sleep fell with age. The limits in the file are 95% confidence intervals for each mean.\n",
      ),
    ],
    a: ans(
      "dots",
      "Mean sleep, hours",
      [
        ["Year 7", "9.1"],
        ["Year 9", "8.3"],
        ["Year 11", "7.4"],
        ["Year 13", "6.8"],
      ],
      { row: "year group/year groups", strong: ["Year 13"], title: "Year 13 slept 6.8 hours, less than any younger year" },
    ),
  },
  line: {
    kind: "sd",
    first: [1.9, 1.9],
    files: md(
      "# Coffee cooling in three cups\n\nEach cup was filled five times and read every ten minutes.\n\nTable 1. Temperature of the coffee (°C)\n\n| Minutes | Mean | SD |\n|---|---|---|\n| 0 | 84.2 | 1.9 |\n| 10 | 71.5 | 2.4 |\n| 20 | 61.8 | 2.7 |\n| 30 | 54.1 | 2.9 |\n| 40 | 48.0 | 3.1 |\n| 50 | 43.2 | 3.0 |\n\nThe coffee halved in temperature in 50 minutes.\n",
    ),
    a: ans("lines", "Mean temperature, °C", [["Coffee", "84.2", "71.5", "61.8", "54.1", "48.0", "43.2"]], {
      across: ["0", "10", "20", "30", "40", "50"],
      along: "Minutes",
      row: "cup/cups",
      title: "Coffee cooled from 84.2 °C to 43.2 °C in 50 minutes",
    }),
  },
  two: {
    kind: "se",
    first: [0.6, 0.6],
    files: md(
      "# Learning to juggle\n\nTwo groups of twelve learned to juggle over five weeks, one with a video and one with a coach. Error is one standard error.\n\n| Week | Video mean catches | Video SE | Coach mean catches | Coach SE |\n|---|---|---|---|---|\n| 1 | 4.2 | 0.6 | 4.5 | 0.7 |\n| 2 | 6.1 | 0.8 | 9.4 | 1.1 |\n| 3 | 8.0 | 1.0 | 15.8 | 1.6 |\n| 4 | 10.3 | 1.3 | 21.7 | 2.0 |\n| 5 | 12.6 | 1.5 | 27.9 | 2.4 |\n",
    ),
    a: ans(
      "lines",
      "Mean catches",
      [
        ["Video", "4.2", "6.1", "8.0", "10.3", "12.6"],
        ["Coach", "4.5", "9.4", "15.8", "21.7", "27.9"],
      ],
      {
        across: ["1", "2", "3", "4", "5"],
        along: "Week",
        row: "group/groups",
        strong: ["Coach"],
        title: "Coached jugglers reached 27.9 catches by week 5",
      },
    ),
  },
  turned: {
    kind: "sd",
    first: [0.9, 0.9],
    files: md(
      "# Taste of four breads\n\nThirty people scored four loaves out of 10.\n\n| | White | Brown | Seeded | Rye |\n|---|---|---|---|---|\n| Mean score | 6.2 | 6.8 | 8.1 | 5.4 |\n| SD | 0.9 | 1.1 | 0.7 | 1.6 |\n| n | 30 | 30 | 30 | 30 |\n\nSeeded came top.\n",
    ),
    a: ans(
      "dots",
      "Mean score, out of 10",
      [
        ["White", "6.2"],
        ["Brown", "6.8"],
        ["Seeded", "8.1"],
        ["Rye", "5.4"],
      ],
      { row: "bread/breads", strong: ["Seeded"], title: "Seeded bread scored 8.1 out of 10, the highest of four" },
    ),
  },
  many: {
    kind: "sd",
    files: md(
      "# Heart rate after exercise\n\nTable 3. Mean heart rate (beats per minute) one minute after stopping, with standard deviations\n\n| Exercise | Mean | Standard deviation |\n|---|---|---|\n| Walking | 88 | 7 |\n| Yoga | 81 | 6 |\n| Cycling | 124 | 12 |\n| Rowing | 139 | 11 |\n| Skipping | 146 | 14 |\n| Running | 151 | 13 |\n| Dancing | 118 | 15 |\n| Climbing | 127 | 10 |\n| Boxing | 149 | 16 |\n| Swimming | 121 | 9 |\n\nRunning left hearts beating fastest.\n",
    ),
    a: ans(
      "dots",
      "Mean heart rate, beats per minute",
      [
        ["Walking", "88"],
        ["Yoga", "81"],
        ["Cycling", "124"],
        ["Rowing", "139"],
        ["Skipping", "146"],
        ["Running", "151"],
        ["Dancing", "118"],
        ["Climbing", "127"],
        ["Boxing", "149"],
        ["Swimming", "121"],
      ],
      { row: "exercise/exercises", strong: ["Running"], title: "Running left hearts beating fastest, at 151 a minute" },
    ),
  },
  wide: {
    kind: "sd",
    files: md(
      "# Pocket money\n\nTable 1. Pocket money a week by age (£)\n\n| Age | Mean | SD |\n|---|---|---|\n| 11 | 4.20 | 5.10 |\n| 13 | 6.80 | 6.90 |\n| 15 | 11.50 | 9.40 |\n\nOlder pupils got more, though amounts varied a great deal.\n",
    ),
    a: ans(
      "dots",
      "Mean pocket money a week, £",
      [
        ["Age 11", "4.20"],
        ["Age 13", "6.80"],
        ["Age 15", "11.50"],
      ],
      { row: "age/ages", strong: ["Age 15"], title: "Pupils aged 15 got £11.50 a week on average" },
    ),
  },
  // Not a spread, or not all of them have one.
  counts: {
    kind: null,
    files: md("# Shoes\n\n| Shoe | Mean wear (mm) | n |\n|---|---|---|\n| Trainer | 2.1 | 14 |\n| Boot | 1.2 | 11 |\n| Sandal | 2.9 | 9 |\n"),
    a: ans(
      "dots",
      "Mean wear, mm",
      [
        ["Trainer", "2.1"],
        ["Boot", "1.2"],
        ["Sandal", "2.9"],
      ],
      { row: "shoe/shoes", strong: ["Boot"], title: "Boots wore down least, 1.2 mm" },
    ),
  },
  other: {
    kind: null,
    files: md(
      "# Seeds\n\n| Seed | Mean height (cm) | Mean mass (g) | SD of mass (g) |\n|---|---|---|---|\n| Pea | 21.4 | 3.2 | 0.4 |\n| Bean | 26.0 | 4.1 | 0.6 |\n| Cress | 5.2 | 0.3 | 0.1 |\n",
    ),
    a: ans(
      "dots",
      "Mean height, cm",
      [
        ["Pea", "21.4"],
        ["Bean", "26.0"],
        ["Cress", "5.2"],
      ],
      { row: "seed/seeds", strong: ["Bean"], title: "Beans grew tallest, 26.0 cm" },
    ),
  },
  some: {
    kind: null,
    files: md(
      "# Paper planes\n\n| Plane | Mean flight (m) | SD |\n|---|---|---|\n| Dart | 11.2 | 1.4 |\n| Glider | 14.6 | 2.2 |\n| Hoop | 6.3 | |\n",
    ),
    a: ans(
      "dots",
      "Mean flight, m",
      [
        ["Dart", "11.2"],
        ["Glider", "14.6"],
        ["Hoop", "6.3"],
      ],
      { row: "plane/planes", strong: ["Glider"], title: "The glider flew furthest, 14.6 m" },
    ),
  },
  compass: {
    kind: null,
    files: md(
      "# Wind by side of the building\n\n| Hour | NE | SE | SW | NW |\n|---|---|---|---|---|\n| Morning | 3.1 | 2.2 | 5.8 | 4.4 |\n| Noon | 3.9 | 2.6 | 7.1 | 5.0 |\n| Night | 2.7 | 1.9 | 4.9 | 3.8 |\n",
    ),
    a: ans(
      "dots",
      "Wind speed on the NE side, m/s",
      [
        ["Morning", "3.1"],
        ["Noon", "3.9"],
        ["Night", "2.7"],
      ],
      { row: "time/times", strong: ["Noon"], title: "The NE side was windiest at noon, 3.9 m/s" },
    ),
  },
};
