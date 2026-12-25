/** Made-up tables that count things, in the shapes a student's file keeps them. */
export type Cell = string | number;
export type Set1 = [string, Cell[][], string];
export const dice = (seed: number) => {
  let a = seed;
  return () => {
    a = (a * 1103515245 + 12345) % 2147483648;
    return a / 2147483648;
  };
};
const mix = <T,>(v: T[], seed: number): T[] => {
  const r = dice(seed),
    out = [...v];
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.floor(r() * (i + 1));
    [out[i], out[k]] = [out[k]!, out[i]!];
  }
  return out;
};

/** 150 people, a column to tick for each reason, and nobody ticks the same number of them. */
export const breakfast = (): Set1 => {
  const why = [
      "Not hungry early",
      "No time",
      "Rather sleep",
      "Nothing in the house",
      "Saving money",
      "On a diet",
      "Medicine first",
      "Other",
      "None of these",
    ],
    want = [88, 61, 47, 22, 14, 9, 3, 6, 0],
    r = dice(7),
    grid = Array.from({ length: 150 }, () => why.map(() => 0));
  want.forEach((n, k) =>
    mix(
      Array.from({ length: 138 }, (_, i) => i),
      11 + k,
    )
      .slice(0, n)
      .forEach((i) => {
        grid[i]![k] = 1;
      }),
  );
  grid.forEach((g) => {
    if (!g.some(Boolean)) g[8] = 1;
  });
  return [
    "skipping.csv",
    [["id", "age", ...why], ...grid.map((g, i) => [i + 1, 18 + Math.floor(r() * 9), ...g])],
    `# Why students skip breakfast\n\nI asked 150 students to tick all the reasons that apply. Not hungry early was ticked most, by 88 of the 150 students. No time came next with 61.`,
  ];
};
/** Kit that failed on 96 trips, several in a cell with commas, and one answer that has a comma of its own. */
export const kit = (): Set1 => {
  const all = ["tent pole", "stove, gas or petrol", "boots", "head torch", "zip", "water filter", "map case", "phone"],
    want = [41, 29, 26, 17, 12, 8, 5, 4],
    by: string[][] = Array.from({ length: 96 }, () => []);
  want.forEach((n, k) =>
    mix(
      Array.from({ length: 90 }, (_, i) => i),
      31 + k,
    )
      .slice(0, n)
      .forEach((i) => by[i]!.push(all[k]!)),
  );
  return [
    "trips.csv",
    [
      ["Trip", "Month", "What broke"],
      ...by.map((b, i) => [`Trip ${i + 1}`, ["May", "June", "July", "August"][i % 4]!, b.length ? mix(b, i + 3).join(", ") : "nothing"]),
    ],
    `# What breaks on a hill walk\n\nI read the logs of 96 trips. A trip can have several things break. A tent pole broke on 41 of the 96 trips, more than any other thing.`,
  ];
};
/** A line for each time a person raised something: 34 people, 9 codes. */
export const codes = (): Set1 => {
  const all = [
      "Waiting times",
      "Parking",
      "Staff were kind",
      "Unclear letters",
      "Cost of travel",
      "No quiet space",
      "Language",
      "Food",
      "Something else",
    ],
    want = [27, 19, 16, 13, 11, 7, 4, 3, 2],
    rows: Cell[][] = [];
  want.forEach((n, k) =>
    mix(
      Array.from({ length: 34 }, (_, i) => i),
      51 + k,
    )
      .slice(0, n)
      .forEach((i) => rows.push([`P${String(i + 1).padStart(2, "0")}`, all[k]!, ["morning", "afternoon"][i % 2]!])),
  );
  return [
    "codes.csv",
    [["participant", "code", "session"], ...mix(rows, 5)],
    `# What patients said about the clinic\n\nI interviewed 34 patients and coded each interview. Waiting times came up in 27 of the 34 interviews.`,
  ];
};
const MOTHS: [string, number][] = [
  ["Large yellow underwing", 412],
  ["Heart and dart", 301],
  ["Common rustic", 187],
  ["Setaceous Hebrew character", 96],
  ["Brimstone moth", 61],
  ["Dark arches", 48],
  ["Flame shoulder", 33],
  ["Buff-tip", 24],
  ["Riband wave", 19],
  ["Elephant hawk-moth", 15],
  ["Garden carpet", 12],
  ["Silver Y", 9],
  ["Swallow-tailed moth", 7],
  ["Poplar hawk-moth", 5],
  ["Magpie moth", 4],
  ["Burnished brass", 2],
  ["Peppered moth", 2],
  ["Lime hawk-moth", 1],
];
/** Rank and abundance: finished counts with a line of notes on top, not in order, with a total. */
export const moths = (): Set1 => {
  const all = MOTHS.reduce((a, q) => a + q[1], 0);
  return [
    "trap.csv",
    [
      ["Garden trap, June to August"],
      ["Species", "Individuals", "% of catch"],
      ...mix(MOTHS, 3).map(([n, k]) => [n, k, Math.round((1000 * k) / all) / 10]),
      ["Total", all, 100],
    ],
    `# Moths in a garden trap\n\nI counted ${all.toLocaleString("en-GB")} moths of 18 species. Three species made up 73% of the catch, led by the large yellow underwing with 412.`,
  ];
};
export const songs = (): Set1 => {
  const w: [string, number][] = [
    ["love", 1840],
    ["know", 1310],
    ["baby", 1122],
    ["time", 730],
    ["night", 655],
    ["heart", 602],
    ["home", 440],
    ["feel", 431],
    ["dance", 288],
    ["money", 214],
    ["rain", 96],
    ["Friday", 41],
  ];
  return ["words.csv", [["word", "count"], ...w], `# The words of 300 songs\n\nThe commonest word was love, used 1,840 times.`];
};
/** A finished table in the write-up and no file of it. */
export const barriers = (): Set1 => [
  "people.csv",
  [["id", "age"], ...Array.from({ length: 60 }, (_, i) => [i + 1, 60 + ((i * 7) % 25)])],
  `# What stops older people cycling\n\nI interviewed 60 people. A person could raise more than one barrier. Fear of traffic came up most, raised by 38 of the 60 people.\n\n| Barrier | People | % of people |\n|---|---|---|\n| Fear of traffic | 38 | 63% |\n| Hills | 24 | 40% |\n| No place to keep a bike | 21 | 35% |\n| Bad knees | 17 | 28% |\n| Weather | 12 | 20% |\n| Cost of a bike | 9 | 15% |\n| Never learned | 6 | 10% |\n| Look foolish | 3 | 5% |\n| No barrier | 2 | 3% |\n`,
];
const CAUSE: [string, number][] = [
  ["SIG", 611],
  ["TRK", 402],
  ["CRW", 355],
  ["WTH", 218],
  ["DOR", 140],
  ["POW", 97],
  ["TRS", 66],
  ["STN", 41],
  ["BRG", 23],
  ["FIR", 12],
  ["ANI", 9],
  ["OTH", 58],
];
/** 2,032 late trains, a code for each cause, and a key to the codes. */
export const trains = (): Set1 => [
  "late.csv",
  [
    ["ref", "cause", "minutes_late"],
    ...mix(
      CAUSE.flatMap(([c, n]) => Array.from({ length: n }, () => c)),
      9,
    ).map((c, i) => [`T${i + 1}`, c, 3 + ((i * 7) % 40)]),
  ],
  `# Why trains ran late\n\nThe file has 2,032 late trains. Four causes made up 78% of them. Signal faults were the most common, with 611.\n\nKey to cause: SIG = Signal fault, TRK = Track work, CRW = Crew shortage, WTH = Weather, DOR = Doors, POW = Power supply, TRS = Trespass, STN = Station crowding, BRG = Bridge strike, FIR = Fire alarm, ANI = Animal on the line, OTH = Other`,
];
/** Calls to a wildlife line, names typed more than one way. */
export const calls = (): Set1 => {
  const t: [string, number][] = [
    ["Hedgehog", 118],
    ["Pigeon", 74],
    ["Fox", 39],
    ["Gull", 31],
    ["Badger", 12],
    ["Bat", 11],
    ["Swan", 9],
    ["Owl", 5],
    ["Deer", 4],
  ];
  return [
    "line.csv",
    [
      ["date", "animal", "taken_in"],
      ...mix(
        t.flatMap(([a, n]) => Array.from({ length: n }, (_, i) => (i % 9 === 4 ? a.toLowerCase() : i % 13 === 5 ? `${a} ` : a))),
        4,
      ).map((a, i) => [`${String(1 + (i % 28)).padStart(2, "0")}/0${1 + (i % 6)}/2024`, a, i % 3 ? "yes" : "no"]),
    ],
    `# Calls to a wildlife rescue line\n\nThe line took 303 calls in six months. Hedgehogs were the most common, with 118 calls.`,
  ];
};
