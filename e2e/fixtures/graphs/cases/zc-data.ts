/** Made-up tables for the forms "grid" and "scale", in the shapes students keep them: tidy and messy, long and wide, words and codes. Seeded, so every run draws the same. */
import { readAll, type Material } from "@/lib/graphs/read-all";
import { book, csv, file } from "./book";

export type Cell = string | number;
const rnd = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
/** An index drawn by weight. */
const pick = (r: () => number, w: readonly number[]): number => {
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) {
    x -= w[i]!;
    if (x < 0) return i;
  }
  return w.length - 1;
};
const pad = (n: number) => String(n).padStart(2, "0");
export const of = (name: string, rows: Cell[][], report: string): Promise<Material> => readAll([csv(name, rows), file("report.md", report)]);

/* ---------------- two lists crossed ---------------- */

/** Bird calls: what was played and what volunteers said it was, a line for each answer. */
export function calls(): [string, Cell[][], string] {
  const r = rnd(11),
    B = ["Wren", "Robin", "Dunnock", "Blackcap", "Garden warbler", "Chiffchaff"],
    W = [
      [40, 2, 3, 0, 0, 0],
      [2, 30, 6, 4, 2, 0],
      [6, 9, 22, 1, 3, 0],
      [0, 4, 1, 25, 12, 0],
      [0, 2, 2, 21, 17, 0],
      [0, 0, 0, 1, 0, 44],
    ],
    rows: Cell[][] = [["volunteer", "clip", "true species", "species given", "seconds"]];
  for (let v = 1; v <= 24; v++)
    B.forEach((_, b) => {
      for (let k = 0; k < 2; k++) rows.push([`V${pad(v)}`, rows.length, B[b]!, B[pick(r, W[b]!)]!, Math.round(20 + r() * 90) / 10]);
    });
  return [
    "bird_calls.csv",
    rows,
    "# Can volunteers tell bird calls apart?\n\n24 volunteers each heard 12 clips and said which bird it was. That gave 288 answers. They were good at the chiffchaff and poor at the garden warbler, which was mostly taken for a blackcap. The two sing in much the same way.",
  ];
}
/** Interview themes by person, how many times each came up: a title and a note over the table, gaps for nought, and a row of totals. */
export function themes(): [string, Cell[][], string] {
  const P = ["Ana", "Bryn", "Cal", "Dee", "Eli", "Fay", "Gus", "Hana", "Ivo", "Jude"],
    T: [string, number[]][] = [
      ["Cost of the bus", [4, 2, 5, 3, 0, 6, 2, 3, 1, 4]],
      ["Safety after dark", [0, 5, 0, 3, 0, 4, 0, 6, 0, 2]],
      ["No bus on Sundays", [1, 0, 2, 0, 1, 0, 0, 1, 0, 0]],
      ["Drivers being kind", [0, 1, 0, 0, 2, 0, 1, 0, 0, 1]],
      ["Lifts from parents", [2, 0, 0, 1, 0, 0, 3, 0, 2, 0]],
      ["Missing work shifts", [0, 0, 3, 0, 0, 1, 0, 0, 0, 2]],
    ];
  return [
    "codes.csv",
    [
      ["Interview codes, transport project", ...P.map(() => ""), ""],
      ["Theme", ...P, "Total"],
      ...T.map(([n, v]): Cell[] => [n, ...v.map((x) => (x ? x : "")), v.reduce((a, b) => a + b, 0)]),
      ["Total", ...P.map((_, i) => T.reduce((a, [, v]) => a + v[i]!, 0)), T.reduce((a, [, v]) => a + v.reduce((x, y) => x + y, 0), 0)],
    ],
    "# Getting to college by bus\n\nI interviewed ten people who live outside town and coded what they said into six themes. The cost of the bus came up with 9 of the 10. Safety after dark came up with half of them, and those who raised it came back to it again and again.",
  ];
}
/** The same idea ticked: an x where somebody used a thing and nothing where they didn't. */
export function ticks(): [string, Cell[][], string] {
  const r = rnd(5),
    H = ["Kitchen", "Loom", "Quern", "Hearth", "Bead", "Knife", "Spindle"],
    S = ["House 1", "House 2", "House 3", "House 4", "House 5", "House 6", "House 7", "House 8", "House 9", "House 10", "House 11", "House 12"],
    p = [0, 0.3, 0.8, 1, 0.35, 0.55, 0.75];
  return [
    "finds.csv",
    [
      ["Site", ...H.slice(1), "Notes"],
      ...S.map((s, i): Cell[] => [
        s,
        ...H.slice(1).map((h, k) => ((h === "Hearth" && i !== 8) || (h !== "Hearth" && r() < p[k + 1]!) ? "x" : "")),
        i === 3 ? "half dug" : "",
      ]),
    ],
    "# What was in the houses\n\nTwelve houses were dug. Eleven had a hearth. The one without it, House 9, may have been a store.",
  ];
}
/** Calls with a time in each row: the hour and the weekday are read out of it. */
export function hours(): [string, Cell[][], string] {
  const r = rnd(23),
    rows: Cell[][] = [["call_id", "logged at", "kind"]],
    day = [5, 5, 5, 6, 10, 14, 8],
    H = (d: number) =>
      Array.from({ length: 24 }, (_, h) =>
        h < 6 ? (d === 5 || d === 6 ? 3 : 0.6) : h < 12 ? 2 : h < 17 ? 2.4 : h < 21 ? 4 : d === 4 || d === 5 ? 12 : 3,
      );
  const start = Date.UTC(2025, 0, 6);
  for (let i = 0; i < 640; i++) {
    const d = pick(r, day),
      h = pick(r, H(d)),
      w = Math.floor(r() * 8),
      at = new Date(start + (w * 7 + d) * 864e5 + h * 36e5 + Math.floor(r() * 60) * 6e4);
    rows.push([
      1000 + i,
      `${pad(at.getUTCDate())}/${pad(at.getUTCMonth() + 1)}/${at.getUTCFullYear()} ${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`,
      ["fall", "chest pain", "fight", "other"][pick(r, [3, 2, 2, 3])]!,
    ]);
  }
  return [
    "callouts.csv",
    rows,
    "# When do the callouts come?\n\nThe volunteer ambulance logged 640 callouts over eight weeks. I counted them by hour and weekday. Saturday night was the busiest time of the week by a long way.",
  ];
}
/** A day and an hour already in columns of their own, and only daytime hours. */
export function gym(): [string, Cell[][], string] {
  const r = rnd(31),
    D = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    rows: Cell[][] = [["Day", "Hour", "Machine"]];
  for (let i = 0; i < 260; i++) {
    const d = pick(r, [9, 5, 5, 4, 3, 2, 2]),
      h = 7 + pick(r, [3, 2, 1, 1, 1, 2, 1, 1, 1, 2, 8, 10, 6, 3]);
    rows.push([D[d]!, h, ["rower", "bike", "rack"][pick(r, [1, 2, 3])]!]);
  }
  return [
    "gym_taps.csv",
    rows,
    "# When the gym is full\n\nI logged 260 visits to three machines. Monday at 5 in the evening was the worst time to go.",
  ];
}
/** Links between measures, each against each, with the upper half left empty as SPSS prints it. */
export function links(): [string, Cell[][], string] {
  const N = ["Sleep", "Stress", "Exercise", "Screen time", "Mood", "Caffeine"],
    M = [[1], [-0.52, 1], [0.31, -0.28, 1], [-0.44, 0.35, -0.22, 1], [0.61, -0.68, 0.37, -0.33, 1], [-0.12, 0.19, 0.04, 0.16, -0.09, 1]];
  return [
    "correlations.csv",
    [["", ...N], ...N.map((n, i): Cell[] => [n, ...N.map((_, j) => (j <= i ? M[i]![j]! : ""))])],
    "# What goes with a good mood?\n\n84 students kept a diary for two weeks. Mood was tied most closely to stress: the more stress, the lower the mood (r = -0.68). Sleep came next (r = 0.61). Caffeine had next to nothing to do with it.",
  ];
}
/** Genes by sample: how far each stood above or below its usual level. */
export function genes(): [string, Cell[][], string] {
  const r = rnd(47),
    S = ["Ctrl 1", "Ctrl 2", "Ctrl 3", "Heat 1", "Heat 2", "Heat 3"],
    G: [string, number][] = [
      ["HSP70", 3.1],
      ["ACT2", 0.1],
      ["HSP101", 2.7],
      ["RBCS", -1.9],
      ["DREB2A", 1.6],
      ["LHCB1", -2.2],
      ["UBQ10", 0],
      ["CAT2", 0.9],
      ["PSBA", -1.3],
      ["HSFA2", 3.4],
      ["GAPDH", -0.1],
      ["APX1", 1.1],
    ];
  return [
    "expression.csv",
    [["gene", ...S], ...G.map(([g, v]): Cell[] => [g, ...S.map((_, i) => Math.round(((i < 3 ? 0 : v) + (r() - 0.5) * 0.7) * 100) / 100)])],
    "# Which genes does heat switch on?\n\nSeedlings had an hour at 40 °C. Expression is the log2 change against the average control. HSFA2 rose the most, and the two genes for catching light fell.",
  ];
}
/** Pots by trench, a finished table of counts with its totals. */
export function pots(): [string, Cell[][], string] {
  const T = ["Trench A", "Trench B", "Trench C", "Trench D"],
    P: [string, number[]][] = [
      ["Grey ware", [212, 95, 40, 18]],
      ["Samian", [14, 61, 8, 3]],
      ["Amphora", [33, 71, 12, 0]],
      ["Black burnished", [120, 44, 31, 9]],
      ["Mortaria", [6, 11, 2, 1]],
    ];
  return [
    "sherds.csv",
    [
      ["Ware", ...T, "Total"],
      ...P.map(([n, v]): Cell[] => [n, ...v, v.reduce((a, b) => a + b, 0)]),
      ["Total", ...T.map((_, i) => P.reduce((a, [, v]) => a + v[i]!, 0)), P.reduce((a, [, v]) => a + v.reduce((x, y) => x + y, 0), 0)],
    ],
    "# Where the good pots were\n\n791 sherds came out of four trenches. Trench B held 61 of the 86 pieces of Samian, the good red tableware, so I think it was the dining room.",
  ];
}
/** Codes with a key: how people came and the year they are in. */
export function coded(): [string, Cell[][], string] {
  const r = rnd(61),
    rows: Cell[][] = [["ID", "faculty", "travel", "miles"]];
  for (let i = 1; i <= 190; i++) {
    const f = pick(r, [5, 4, 3, 4]),
      t = pick(
        r,
        [
          [6, 1, 2, 1],
          [2, 5, 3, 1],
          [1, 1, 2, 7],
          [3, 2, 4, 2],
        ][f]!,
      );
    rows.push([i, f + 1, t + 1, Math.round(r() * 90) / 10]);
  }
  return [
    "travel.csv",
    rows,
    "# How students get in\n\n190 students answered. Faculty: 1 = Arts, 2 = Science, 3 = Nursing, 4 = Law. Travel: 1 = Walk, 2 = Cycle, 3 = Bus, 4 = Car. Nursing students mostly drive, because their shifts start before the first bus. Arts students mostly walk.",
  ];
}

/* ---------------- answers on a scale ---------------- */

const FIVE = ["Strongly disagree", "Disagree", "Neither agree nor disagree", "Agree", "Strongly agree"];
/** What a form gives back: a time, a heading that holds the question and the statement, and answers in words. */
export function form(): [string, Cell[][], string] {
  const r = rnd(71),
    Q: [string, number[]][] = [
      ["The app was easy to learn", [2, 4, 6, 40, 34]],
      ["I could find what I needed", [3, 9, 10, 38, 20]],
      ["I trusted it with my card details", [16, 28, 18, 14, 4]],
      ["I would use it again", [6, 11, 15, 30, 18]],
    ],
    q = "How far do you agree with each statement?";
  const rows: Cell[][] = [["Timestamp", "Age", ...Q.map(([s]) => `${q} [${s}]`), "Anything else?"]];
  for (let i = 0; i < 86; i++)
    rows.push([
      `2025/03/${pad(3 + (i % 20))} ${pad(9 + (i % 9))}:${pad((i * 7) % 60)}:12`,
      18 + (i % 9),
      ...Q.map(([, w]) => (r() < 0.03 ? "" : FIVE[pick(r, w)]!)),
      i % 17 === 3 ? "nice idea" : "",
    ]);
  return [
    "form_responses.csv",
    rows,
    "# Would people pay with it?\n\n86 people tried the prototype and answered four statements. Nearly everybody found it easy to learn. More than half did not trust it with their card details, and that is what I'd mend first.",
  ];
}
/** The finished table of a report: counts, with a total. */
export function counted(): [string, Cell[][], string] {
  return [
    "statements.csv",
    [
      ["Statement", "Strongly agree", "Agree", "Neutral", "Disagree", "Strongly disagree", "Total"],
      ["Homework helps me learn", 9, 31, 22, 25, 13, 100],
      ["I get too much homework", 38, 33, 14, 11, 4, 100],
      ["My parents help me with it", 6, 19, 20, 34, 21, 100],
      ["I understand what to do", 15, 44, 21, 14, 6, 100],
    ],
    "# Homework in Year 8\n\nI asked 100 pupils in Year 8. 71% said they get too much homework, and only 25% have a parent who helps. Agreeing that there is too much homework is a complaint, so it counts against us.",
  ];
}
/** Shares alone, and how many answered in the line over the table. */
export function shares(): [string, Cell[][], string] {
  return [
    "satisfaction.csv",
    [
      ["Service (n = 412)", "Very dissatisfied", "Dissatisfied", "Neither", "Satisfied", "Very satisfied"],
      ["Booking a visit", "4%", "9%", "12%", "46%", "29%"],
      ["Waiting time", "27%", "33%", "14%", "19%", "7%"],
      ["The staff", "2%", "4%", "8%", "35%", "51%"],
      ["The building", "8%", "17%", "31%", "33%", "11%"],
    ],
    "# What patients thought\n\n412 patients rated the clinic. 86% were satisfied with the staff and only 26% with the waiting time.",
  ];
}
/** Seven steps, given as numbers, with their meaning in the write-up. */
export function seven(): [string, Cell[][], string] {
  const r = rnd(83),
    Q: [string, number[]][] = [
      ["fair_pay", [9, 14, 10, 6, 5, 3, 1]],
      ["proud", [1, 2, 3, 7, 11, 15, 9]],
      ["heard", [5, 8, 9, 9, 8, 6, 3]],
      ["stay", [4, 5, 6, 9, 10, 9, 5]],
      ["rested", [11, 13, 9, 6, 4, 3, 2]],
    ],
    rows: Cell[][] = [["worker", "team", ...Q.map(([s]) => s)]];
  for (let i = 1; i <= 48; i++) rows.push([`W${pad(i)}`, ["Front", "Kitchen", "Stores"][i % 3]!, ...Q.map(([, w]) => pick(r, w) + 1)]);
  return [
    "staff_views.csv",
    rows,
    "# Why staff leave\n\n48 people who work at the hotel scored five statements from 1 (strongly disagree) to 7 (strongly agree). Pay was the sore point: most disagreed that it was fair. They are proud of the place all the same.",
  ];
}
/** How often, in words, a line for each person and habit, and no middle answer. */
export function often(): [string, Cell[][], string] {
  const r = rnd(97),
    A = ["Never", "Rarely", "Often", "Always"],
    H: [string, number[]][] = [
      ["Checks the date", [1, 3, 9, 12]],
      ["Washes hands", [0, 2, 8, 15]],
      ["Covers raw meat", [4, 9, 7, 5]],
      ["Uses a thermometer", [16, 6, 2, 1]],
    ],
    rows: Cell[][] = [["home", "habit", "how often"]];
  for (let i = 1; i <= 52; i++) for (const [h, w] of H) rows.push([`H${pad(i)}`, h, A[pick(r, w)]!]);
  return [
    "kitchen_habits.csv",
    rows,
    "# Food safety at home\n\n52 households said how often they do four things in the kitchen. Hardly anybody uses a thermometer, though most wash their hands.",
  ];
}
/** A workbook with its key on a second sheet, and 9 for no answer. */
export async function sheeted(): Promise<Material> {
  const r = rnd(101),
    Q: [string, string, number[]][] = [
      ["a1", "The reading list is up to date", [2, 5, 8, 14, 6]],
      ["a2", "I can get hold of the books", [10, 14, 6, 6, 2]],
      ["a3", "Feedback comes back in time", [6, 9, 9, 9, 3]],
      ["a4", "Seminars are worth going to", [1, 3, 5, 15, 13]],
    ],
    rows: Cell[][] = [["resp", "level", ...Q.map(([c]) => c)]];
  for (let i = 1; i <= 64; i++) rows.push([i, 1 + (i % 3), ...Q.map(([, , w]) => (r() < 0.05 ? 9 : pick(r, w) + 1))]);
  return readAll([
    await book("module_survey.xlsx", [
      { name: "Answers", rows },
      {
        name: "Key",
        rows: [
          ["Code", "Statement"],
          ...Q.map(([c, s]): Cell[] => [c, s]),
          ["", ""],
          ["1", "Strongly disagree"],
          ["2", "Disagree"],
          ["3", "Neutral"],
          ["4", "Agree"],
          ["5", "Strongly agree"],
          ["9", "Not answered"],
        ],
      },
    ]),
    file(
      "report.md",
      "# What students make of the module\n\n64 students filled it in. Most can't get hold of the books they are told to read. They like the seminars.",
    ),
  ]);
}
