/** Three parts of a whole as people hand them in: made up, from many subjects, tidy and not. And tables with three columns of numbers that are no such thing. */
type Row = (string | number)[];
export type Case = {
  rows: Row[];
  report: string;
  title: string;
  strong?: string[];
  rowIs?: string;
  rowsAre?: string;
  note?: { text: string; on: string };
};
let seed = 7;
const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  },
  bell = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.2;
/** Three whole or decimal parts round a middle, adding to `all` as closely as rounding lets them. */
const parts = (a: number, b: number, by: number, dp = 0, all = 100): [number, number, number] => {
  const x = Math.max(1, a + bell() * by),
    y = Math.max(1, b + bell() * by),
    k = 10 ** dp,
    r = (v: number) => Math.round((v * all * k) / 100) / k;
  return [r(x), r(y), r(Math.max(0.5, 100 - x - y))];
};
const many = (n: number, f: (i: number) => Row): Row[] => Array.from({ length: n }, (_, i) => f(i));

export const TABLES: Record<string, Case> = {
  horizons: {
    rows: [
      ["sample_id", "horizon", "pct_sand", "pct_silt", "pct_clay", "pH"],
      ...many(14, (i) => {
        const [s, z, c] = parts(40, 42, 6);
        return [`P${i + 1}`, "Topsoil", s, z, c, 6.1];
      }),
      ...many(14, (i) => {
        const [s, z, c] = parts(22, 33, 5);
        return [`P${i + 15}`, "Subsoil", s, z, c, 7.2];
      }),
    ],
    report:
      "# What lies under the plough\n\nI dug 14 pits and put each sample on the USDA texture triangle. Subsoil averaged far more clay than topsoil.",
    title: "Subsoil held far more clay than topsoil",
    rowIs: "sample",
    rowsAre: "samples",
  },
  classed: {
    rows: [
      ["Core", "Clay (%)", "Silt (%)", "Sand (%)", "Texture class"],
      ["K1", 12, 30, 58, "Sandy loam"],
      ["K2", 10, 45, 45, "Sandy silt loam"],
      ["K3", 14, 44, 42, "Sandy silt loam"],
      ["K4", 9, 51, 40, "Sandy silt loam"],
      ["K5", 24, 41, 35, "Clay loam"],
      ["K6", 15, 50, 35, "Sandy silt loam"],
      ["K7", 11, 59, 30, "Sandy silt loam"],
      ["K8", 22, 40, 38, "Clay loam"],
      ["K9", 13, 47, 40, "Sandy silt loam"],
      ["K10", 8, 27, 65, "Sandy loam"],
    ],
    report: "# Estuary cores\n\nTen cores were sieved and classed by hand. Six of the ten were sandy silt loam.",
    title: "Six of the ten cores were sandy silt loam",
    rowIs: "core",
    rowsAre: "cores",
  },
  wards: {
    rows: [
      ["Ward", "Harbour Party", "Meadow Party", "Bridge Party", "Total"],
      ["Alder", 1204, 880, 610, 2694],
      ["Birch", 1410, 702, 540, 2652],
      ["Cedar", 990, 1204, 498, 2692],
      ["Dale", 1306, 940, 702, 2948],
      ["Elder", 1502, 610, 480, 2592],
      ["Fern", 880, 1330, 602, 2812],
      ["Grove", 1290, 1002, 720, 3012],
      ["Heath", 1110, 804, 960, 2874],
      ["Ings", 1403, 890, 455, 2748],
      ["Juniper", 760, 802, 1190, 2752],
      ["Knoll", 1220, 905, 640, 2765],
      ["Lea", 1330, 760, 588, 2678],
    ],
    report: "# A town of three parties\n\nI took the count for the 12 wards. The Harbour Party led in nine of them.",
    title: "The Harbour Party led in 9 of the 12 wards",
    strong: ["Harbour Party"],
    rowIs: "ward",
    rowsAre: "wards",
  },
  rocks: {
    rows: [
      ["Thin section", "Formation", "Quartz", "Feldspar", "Rock fragments"],
      ...many(18, (i) => {
        const [q, f, l] = parts(78, 12, 6, 2, 1);
        return [`A${i + 1}`, "Upper sandstone", q, f, l];
      }),
      ...many(15, (i) => {
        const [q, f, l] = parts(48, 30, 7, 2, 1);
        return [`B${i + 1}`, "Lower sandstone", q, f, l];
      }),
    ],
    report:
      "# Where the sand came from\n\nI counted 300 grains in each of 33 thin sections. On average the upper sandstone was far richer in quartz.",
    title: "Upper sandstone held far more quartz than the lower",
    rowIs: "thin section",
    rowsAre: "thin sections",
  },
  diets: {
    rows: [
      ["Food diary, week 3", "", "", "", ""],
      ["Shares of energy, not weight", "", "", "", ""],
      ["", "", "", "", ""],
      ["Athlete", "Sport", "Carbohydrate (% energy)", "Fat (% energy)", "Protein (% energy)"],
      ...many(11, (i) => {
        const [c, f, p] = parts(61, 23, 5);
        return [`Runner ${i + 1}`, "Distance running", c, f, p];
      }),
      ...many(10, (i) => {
        const [c, f, p] = parts(44, 30, 5);
        return [`Lifter ${i + 1}`, "Weightlifting", c, f, p];
      }),
      ...many(9, (i) => {
        const [c, f, p] = parts(51, 32, 5);
        return [`Rower ${i + 1}`, "Rowing", c, f, p];
      }),
    ],
    report:
      "# What three squads eat\n\n30 athletes kept a diary. Weightlifters got more of their energy from protein than runners did, 26% on average.",
    title: "Weightlifting diets held more protein than distance running ones",
    rowIs: "athlete",
    rowsAre: "athletes",
  },
  hours: {
    rows: [
      ["Person", "Lives with", "Use of waking time", "Percent"],
      ...Array.from({ length: 16 }, (_, i) => {
        const own = i % 2 === 0,
          [w, c, l] = own ? parts(46, 12, 7) : parts(33, 40, 7);
        return [
          ["Work", w],
          ["Care", c],
          ["Leisure", l],
        ].map(([k, v]): Row => [`P${String(i + 1).padStart(2, "0")}`, own ? "No children" : "Young children", k!, v!]);
      }).flat(),
    ],
    report: "# Where the day goes\n\n16 people logged their waking hours for a week. Those with young children spent 40% of it on care on average.",
    title: "People with young children spent far more of the day on care",
    strong: ["Young children"],
    rowIs: "person",
    rowsAre: "people",
  },
  valleys: {
    rows: [
      ["Land", "Ash Dale", "Black Beck", "Cold Gill", "Deep Clough", "East Water", "Far Syke", "Green Dale", "High Fold"],
      ["Woodland", 12, 31, 8, 44, 15, 22, 10, 27],
      ["Grass", 70, 52, 81, 40, 66, 60, 74, 55],
      ["Crops", 18, 17, 11, 16, 19, 18, 16, 18],
    ],
    report: "# Eight valleys from the air\n\nI traced the land use of eight valleys. Grass covered more than half of seven of them.",
    title: "Grass covered over half of seven of the eight valleys",
    rowIs: "valley",
    rowsAre: "valleys",
  },
  grains: {
    rows: [
      ["id", "Beach", "Coarse %", "Medium %", "Fine %"],
      ...many(420, (i) => {
        const west = i % 3 === 0,
          [a, b, c] = west ? parts(24, 46, 9, 1) : parts(9, 36, 7, 1);
        return [i + 1, west ? "West beach" : "East beach", a, b, c];
      }),
    ],
    report: "# Sorted by the sea\n\n420 scoops were sieved. The west beach averaged more coarse grains than the east beach.",
    title: "West beach held more coarse sand than the east beach",
    rowIs: "scoop",
    rowsAre: "scoops",
  },
};
/** The numbers stand in the write-up alone. */
export const WRITTEN = {
  report: `# Farms on the plain\n\nI asked seven farms how they use their land. Crops took over half of the land on five of them.\n\n| Farm | Crops (%) | Pasture (%) | Woodland (%) |\n| --- | --- | --- | --- |\n| Ashfield | 62 | 28 | 10 |\n| Brook End | 55 | 35 | 10 |\n| Coldham | 71 | 20 | 9 |\n| Dunmore | 38 | 50 | 12 |\n| Eastcote | 66 | 21 | 13 |\n| Fallow Hill | 44 | 31 | 25 |\n| Gaston | 58 | 27 | 15 |\n`,
  title: "Crops took over half the land on five of the seven farms",
};

const N = (n: number, f: (i: number) => number): number[] => Array.from({ length: n }, (_, i) => f(i));
export const NOT: Record<string, Row[]> = {
  "answers from one end to the other": [
    ["Statement", "Agree (%)", "Neutral (%)", "Disagree (%)"],
    ...N(8, (i) => i).map((i): Row => [`Statement ${i + 1}`, 40 + i * 3, 20, 40 - i * 3]),
  ],
  "three parts year by year": [
    ["Year", "Farming", "Industry", "Services"],
    ...N(9, (i) => i).map((i): Row => [1940 + i * 10, 20 - i * 2, 45 - i * 3, 35 + i * 5]),
  ],
  "four parts": [["Site", "Sand %", "Silt %", "Clay %", "Gravel %"], ...N(9, (i) => i).map((i): Row => [`S${i + 1}`, 30 + i, 30, 20 - i, 20])],
  "two parts and hardly any third": [
    ["Shop", "Card %", "Cash %", "Cheque %"],
    ...N(9, (i) => i).map((i): Row => [`Shop ${i + 1}`, 60 + i * 2, 40 - i * 2, 0]),
  ],
  "yes, no and don't know": [
    ["Street", "Yes (%)", "No (%)", "Don't know (%)"],
    ...N(9, (i) => i).map((i): Row => [`Street ${i + 1}`, 30 + i * 3, 50 - i * 3, 20]),
  ],
  "three test scores": [
    ["Pupil", "Maths %", "English %", "Science %"],
    ...N(12, (i) => i).map((i): Row => [`Pupil ${i + 1}`, 40 + ((i * 17) % 45), 45 + ((i * 11) % 40), 38 + ((i * 23) % 50)]),
  ],
  "counts with no whole": [["Pond", "Newts", "Frogs", "Toads"], ...N(9, (i) => i).map((i): Row => [`Pond ${i + 1}`, 4 + i, 12 - i, 3 + (i % 4)])],
  "the same everywhere": [["Batch", "Flour %", "Water %", "Salt %"], ...N(9, (i) => i).map((i): Row => [`Batch ${i + 1}`, 60, 38, 2])],
  "four of them": [
    ["Field", "Sand %", "Silt %", "Clay %"],
    ["North", 60, 30, 10],
    ["South", 40, 40, 20],
    ["East", 30, 30, 40],
    ["West", 20, 50, 30],
  ],
  "a third that is a sum": [["Team", "Won", "Lost", "Played"], ...N(9, (i) => i).map((i): Row => [`Team ${i + 1}`, 5 + i, 15 - i, 20])],
};
