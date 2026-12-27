import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** Readings in the order they came: runs cut into stretches, and runs side by side with one stretch of each set against the rest. */
test("readings in the order they came", async () => {
  type Row = (string | number)[];
  const wob = (i: number) => [0.92, 1.13, 0.84, 1.21, 1.02, 0.78, 1.3, 0.95, 1.08, 0.88, 1.17][i % 11]!,
    mid = (v: number[]) => {
      const s = [...v].sort((a, b) => a - b);
      return s.length % 2 ? s[s.length >> 1]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
    },
    say = (v: number) => v.toFixed(1);
  /** One run in stretches: a name, how many, and about how much. */
  const cut = (parts: [string, number, number][], far = 1): { rows: Row[]; mids: number[] } => {
    let n = 0;
    const rows: Row[] = [],
      mids = parts.map(([name, many, about], k) => {
        const v = Array.from({ length: many }, (_, i) => Number((about * wob(i + k * 3) * (far > 1 && i === 2 ? far : 1)).toFixed(1)));
        v.forEach((x) => rows.push([++n, name, x]));
        return mid(v);
      });
    return { rows, mids };
  };
  const told = (title: string, strong: string[], measure = "") => ({ title, strong, measure });

  const laps = cut([
      ["Soft tyres", 14, 81.2],
      ["Medium tyres", 18, 83.9],
      ["Hard tyres", 21, 85.4],
    ]),
    essay = cut(
      [
        ["Introduction", 9, 24],
        ["Argument", 34, 31],
        ["Reply", 16, 27],
        ["Conclusion", 7, 13],
      ],
      1,
    ),
    waits = cut(
      [
        ["Morning", 20, 3.1],
        ["Lunch", 26, 11.4],
        ["Afternoon", 22, 4.2],
      ],
      9,
    ),
    overs = cut([
      ["Powerplay", 10, 5.2],
      ["Middle", 30, 3.9],
      ["Death", 10, 8.8],
    ]);
  const inWords = (m: number[], names: string[]) => names.map((n, i) => `${say(m[i]!)} for ${n.toLowerCase()}`).join(", ");
  const CUT = [
    {
      name: "laps",
      head: ["Lap", "Stint", "Time_s"],
      ...laps,
      text: `# Tyres in one race\n\nThe median lap was ${inWords(laps.mids, ["Soft tyres", "Medium tyres", "Hard tyres"])}.`,
      told: told("Laps on soft tyres were the shortest of the race", ["Soft tyres"]),
      lie: "Laps on hard tyres were the shortest of the race",
    },
    {
      name: "essay",
      head: ["Sentence", "Section", "Words"],
      ...essay,
      text: `# Sentence length in one speech\n\nThe median sentence had ${inWords(essay.mids, ["Introduction", "Argument", "Reply", "Conclusion"])} words.`,
      told: told("Sentences in the conclusion were the shortest", ["Conclusion"]),
      lie: "Sentences in the conclusion were the longest",
    },
    {
      name: "waits",
      head: ["order", "session", "wait_min"],
      ...waits,
      text: `# Queue at one counter\n\nI timed every customer in turn. The median wait was ${inWords(waits.mids, ["Morning", "Lunch", "Afternoon"])} minutes.`,
      told: told("Waits at lunch were the longest of the day", ["Lunch"]),
      lie: "Waits at lunch were the shortest of the day",
    },
    {
      name: "overs",
      head: ["Over", "Phase", "Runs"],
      ...overs,
      text: `# Scoring in one innings\n\nThe median over gave ${inWords(overs.mids, ["Powerplay", "Middle", "Death"])} runs.`,
      told: told("Overs at the death gave the most runs", ["Death"]),
      lie: "Overs at the death gave the fewest runs",
    },
  ];
  for (const c of CUT) {
    const m = await material(`${c.name}.csv`, [c.head, ...c.rows], c.text),
      offers = m.tables.flatMap((t) => formOf("course")!.offers(t, m));
    is(`${c.name}: is offered in the order they came`, offers.length === 1, JSON.stringify(offers));
    const g = drawn("course", m, c.told);
    keeps(c.name, g, { spare: /\d/.test(c.told.title) ? [] : ["edit"] }); // one cell of dozens moves no median and no order of them, so only a title with a number in it changes
    is(`${c.name}: the student's title stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
    const lie = drawn("course", m, { ...c.told, title: c.lie, strong: [] });
    is(`${c.name}: a title that says the opposite gives way`, lie?.recipe.origin === "code", lie ? fill(lie.recipe.title, lie.recipe) : "");
  }

  /* several runs, one stretch */
  const two = (names: [string, number][], f: (k: number, i: number, n: number) => number, size?: (k: number, i: number) => number): Row[] =>
    names.flatMap(([name, n], k) => Array.from({ length: n }, (_, i) => [name, i + 1, ...(size ? [size(k, i)] : []), f(k, i, n)] as Row));
  const long = (k: number, i: number) => 2000 + ((i * 731 + k * 412) % 1900),
    words = two(
      [
        ["The Hollow Road", 18],
        ["Marsh Lights", 27],
      ],
      (k, i, n) => Math.round((long(k, i) / 1000) * (k ? 1.6 : i < 6 ? 5 : 1.1) * wob(i + k)),
      long,
    ),
    rate = (name: string) => {
      const R = words.filter((r) => r[0] === name);
      return (1000 * R.reduce((a, r) => a + Number(r[3]), 0)) / R.reduce((a, r) => a + Number(r[2]), 0);
    },
    RUNS = [
      {
        name: "sea",
        rows: [["Novel", "Chapter", "Words", "Uses of sea"], ...words],
        text: `# The sea in two novels\n\nThe word comes ${say(rate("The Hollow Road"))} times per 1000 words in The Hollow Road and ${say(rate("Marsh Lights"))} per 1000 words in Marsh Lights. Most of the first book's uses fall in its first third.`,
        told: told(`67% of the sea in The Hollow Road is in its first third`, ["The Hollow Road"]),
        lie: "Marsh Lights puts most of its sea in the first third",
      },
      {
        name: "runners",
        rows: [
          ["Runner", "Lap", "Lap time (s)"],
          ...two(
            [
              ["Ade", 24],
              ["Bo", 24],
            ],
            (k, i) => Number(((k ? 92 : i >= 18 ? 101 : 88) + 3 * (wob(i) - 1)).toFixed(1)),
          ),
        ],
        text: "# Pacing\n\nTwo runners ran 24 laps. Ade slowed in the final quarter and Bo didn't.",
        told: told("Ade ran higher lap times in the final quarter", ["Ade"]),
        lie: "Ade ran lower lap times in the final quarter",
      },
      {
        name: "shifts",
        rows: [
          ["Ward", "Hour", "Calls"],
          ...two(
            [
              ["East", 12],
              ["West", 12],
              ["North", 12],
            ],
            (k, i) => Math.round((k === 1 && i >= 6 ? 14 : 6) * wob(i + k)),
          ),
        ],
        text: "# Call bells over a night\n\nWest ward had far more calls in the second half of the night than in the first.",
        told: told("West ward had more calls in the second half of the night", ["West"]),
        lie: "East ward had fewer calls in the second half of the night, and West the same",
      },
      {
        name: "days",
        rows: [
          ["Hive", "Day", "Weight gain (g)"],
          ...two(
            [
              ["Clover", 30],
              ["Heather", 30],
            ],
            (k, i) => Math.round((k ? 210 : i >= 10 && i < 20 ? 420 : 160) * wob(i)),
          ),
        ],
        text: "# Two hives over June\n\nThe clover hive gained most in the middle third of the month, and the heather hive gained at much the same rate throughout.",
        told: told("The clover hive gained more in the middle third of June", ["Clover"]),
        lie: "The clover hive gained less in the middle third of June",
      },
    ];
  for (const c of RUNS) {
    const m = await material(`${c.name}.csv`, c.rows as Row[], c.text),
      offers = m.tables.flatMap((t) => formOf("course")!.offers(t, m));
    is(`${c.name}: is offered side by side`, offers.length === 1, JSON.stringify(offers));
    const g = drawn("course", m, c.told);
    keeps(c.name, g, { spare: /\d/.test(c.told.title) ? [] : ["edit"] });
    is(`${c.name}: the student's title stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
    const lie = drawn("course", m, { ...c.told, title: c.lie, strong: [] });
    is(`${c.name}: a title that says the opposite gives way`, !lie || lie.recipe.origin === "code", lie ? fill(lie.recipe.title, lie.recipe) : "");
  }

  /* what mustn't set it off */
  const NOT: [string, Row[], string][] = [
    [
      "patients numbered through two arms",
      [
        ["Patient", "Arm", "Score"],
        ...cut([
          ["Usual care", 20, 12],
          ["New clinic", 20, 9],
          ["Both", 20, 8],
        ]).rows,
      ],
      "# Clinic\n\nThe median score was 11.8 with usual care, 8.9 with the new clinic and 7.8 with both.",
    ],
    [
      "trials whose conditions are mixed",
      [
        ["Trial", "Sound", "Time (ms)"],
        ...Array.from({ length: 60 }, (_, i) => [i + 1, ["Quiet", "Speech", "Music"][(i * 7) % 3]!, Math.round(400 * wob(i))] as Row),
      ],
      "# Sounds\n\nThe median time was 384.0 in quiet, 408.0 with speech and 380.0 with music.",
    ],
    [
      "chapters with no stretch spoken of",
      [
        ["Novel", "Chapter", "Pages"],
        ...two(
          [
            ["One", 20],
            ["Two", 24],
          ],
          (_, i) => Math.round(18 * wob(i)),
        ),
      ],
      "# Chapter length\n\nChapters in the two novels ran to about the same number of pages.",
    ],
    [
      "a third of the people",
      [
        ["Group", "Day", "Steps"],
        ...two(
          [
            ["Walkers", 20],
            ["Drivers", 20],
          ],
          (k, i) => Math.round((k ? 4000 : 9000) * wob(i)),
        ),
      ],
      "# Steps\n\nWalkers took more steps than drivers. The first third of people I asked said no.",
    ],
    [
      "five laps in all",
      [
        ["Lap", "Stint", "Time_s"],
        [1, "A", 80.1],
        [2, "A", 80.4],
        [3, "B", 82.2],
        [4, "B", 82.9],
        [5, "C", 84.1],
      ],
      "# Laps\n\nThe median lap was 80.3 in stint A, 82.6 in B and 84.1 in C.",
    ],
  ];
  for (const [name, rows, text] of NOT) {
    const m = await material("notes.csv", rows, text);
    is(`${name}: no such offer`, !m.tables.some((t) => formOf("course")!.offers(t, m).length));
  }
});
