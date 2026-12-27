/** Tables for the form `field`, each as a student would keep it, and tables that look like one and aren't. All made up here, by plain formulas. */
import { csv, file } from "./book";
import { readAll, type Material } from "@/lib/graphs/read-all";
import type { Told } from "@/lib/graphs/forms/types";

type Cell = string | number;
type Title = Partial<Told> & { title: string };
export type Case = { of: () => Promise<Material>; told: Title };
const fix = (v: number, d: number): number => Number(v.toFixed(d)),
  wob = (i: number, j: number): number => Math.sin(i * 12.9898 + j * 78.233) * 0.5 + Math.sin(i * 3.7 + j * 9.1) * 0.5,
  bell = (x: number, c: number, w: number): number => Math.exp(-(((x - c) / w) ** 2)),
  run = (n: number, a = 0, s = 1): number[] => Array.from({ length: n }, (_, i) => fix(a + i * s, 4));
const of = (name: string, rows: Cell[][], report: string) => () => readAll([csv(name, rows), file("report.md", report)]);
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const TABLES: Record<string, Case> = {
  /* wide, months across, depth down, two lines of notes on top and three gaps with a word in them */
  lake: {
    told: { title: "By September the warm water reached 8 m down", measure: "Water temperature, \u00b0C" },
    of: of(
      "lake_temps.csv",
      [
        ["Water temperature (\u00b0C), mid-lake buoy"],
        ["Readings on the 15th of each month"],
        ["Depth (m)", ...MONTH],
        ...run(11, 0, 2).map((d, i): Cell[] => [
          d,
          ...MONTH.map(
            (_, m): Cell =>
              d >= 18 && m < 2
                ? "ice"
                : fix(
                    4.4 +
                      (15.6 * bell(m, 7, 2.6 + d * 0.01)) / (1 + Math.exp((d - 7 - bell(m, 9, 2) * 4) / 1.6)) +
                      0.25 * wob(i, m) +
                      (m > 9 ? 2 * bell(m, 10, 1) : 0),
                    1,
                  ),
          ),
        ]),
      ],
      "# Where the lake turns over\n\nI lowered a probe from a buoy on the 15th of every month and read the temperature every 2 m down to 20 m. Trout keep to water under 15 \u00b0C, so 15 \u00b0C is the limit that matters here. By September the water was over 15 \u00b0C down to 8 m, and by November the whole lake was one temperature again. The ice was too thick for the longest line in January and February.",
    ),
  },
  /* 96 bands by 180 moments, one line of heads: thousands of readings with no limit */
  song: {
    told: { title: "Every song ends on a rising whistle near 5 kHz", measure: "Loudness, dB" },
    of: () => {
      const T = run(180, 0, 0.02),
        F = run(96, 0.1, 0.1);
      return readAll([
        csv("song_spectrogram.csv", [
          ["freq_khz\\time_s", ...T],
          ...F.map((f, i): Cell[] => [
            f,
            ...T.map((t, j) => {
              const a =
                [0.35, 0.95, 1.55].reduce((s, c) => s + 44 * bell(f, 2.6 + 0.5 * Math.sin((t - c) * 22), 0.2) * bell(t, c, 0.17), 0) +
                52 * bell(f, 3.4 + 1.5 * (t - 2.3), 0.24) * bell(t, 2.8, 0.42) +
                16 * bell(f, 5.2 + 1 * Math.sin((t - 0.95) * 22), 0.24) * bell(t, 0.95, 0.15);
              return fix(18 + a + 3 * wob(i, j), 1);
            }),
          ]),
        ]),
        file(
          "report.md",
          "# How a blackbird ends its song\n\nI recorded one blackbird at dawn and worked out a spectrogram: 96 bands of pitch by 180 moments, 20 ms apart. The song has three low notes and ends on a whistle that climbs from about 3 kHz to 5 kHz.",
        ),
      ]);
    },
  },
  /* long, two settings crossed, one column to be ignored, out of order */
  yield: {
    told: { title: "The best yield, 91%, came at 70 \u00b0C and 40 minutes", measure: "Yield, %" },
    of: () => {
      const rows: Cell[][] = [];
      [70, 50, 90, 60, 80, 40, 100].forEach((t, i) =>
        run(6, 10, 10).forEach((m, j) =>
          rows.push([
            rows.length + 1,
            t,
            m,
            fix(90.4 * bell(t, 71, 34) * bell(m, 41, 33) + 0.8 * wob(i, j) + (t === 70 && m === 40 ? 0.6 : -0.5), 0),
            "AB",
          ]),
        ),
      );
      return readAll([
        csv("runs.csv", [["Run", "Temp (\u00b0C)", "Time (min)", "Yield (%)", "By"], ...rows]),
        file(
          "report.md",
          "# Finding the best settings for an ester\n\nI ran the reaction at seven temperatures and six times, 42 runs in all, and weighed what came out. The best combination of settings was 70 \u00b0C for 40 minutes, with a yield of 91%. Hotter than that the product broke down.",
        ),
      ]);
    },
  },
  /* x, y and value at the seats of a room, no grid at all, code names for the seats and a limit */
  noise: {
    told: { title: "Every seat within 4 m of the caf\u00e9 door was over 50 dB", measure: "Sound level, dB" },
    of: of(
      "seats.csv",
      [
        ["Seat", "x (m)", "y (m)", "LAeq (dB)", "Notes"],
        ...run(54).map((i): Cell[] => {
          const x = fix(1 + (i % 9) * 2.2 + 0.7 * wob(i, 3), 1),
            y = fix(1 + Math.floor(i / 9) * 2.1 + 0.6 * wob(i, 8), 1);
          return [
            `S${String(i + 1).padStart(2, "0")}`,
            x,
            y,
            fix(40 + 24 * Math.exp(-Math.hypot(x - 0.5, y - 2) / 5.2) + 1.2 * wob(i, 5), 1),
            i === 20 ? "radiator ticking" : "",
          ];
        }),
      ],
      "# Where the library is quiet\n\nI measured the sound level at 54 seats on the first floor for five minutes each. The guidance for study space is no more than 50 dB. The noise map shows that the seats by the caf\u00e9 door, at the left of the plan, are over the limit: every seat within 4 m of the door was.",
    ),
  },
  /* a plate of wells, lettered down and numbered across, with blanks left empty */
  plate: {
    told: { title: "Growth stopped in the wells from column 7 on", measure: "Optical density at 600 nm" },
    of: of(
      "plate_reader.csv",
      [
        ["Plate 3, OD600 after 18 h", "", ""],
        [""],
        ["", ...run(12, 1)],
        ...[..."ABCDEFGH"].map((r, i): Cell[] => [
          r,
          ...run(12, 1).map(
            (c): Cell => (c === 12 && i > 5 ? "" : fix(0.07 + 0.98 / (1 + Math.exp((c - 6.3 - 0.02 * i) / 0.25)) + 0.03 * wob(i, c), 3)),
          ),
        ]),
      ],
      "# How much garlic extract stops the yeast?\n\nEach row of the 96-well plate was one repeat and each column doubled the dose, from none in column 1. An OD of at least 0.4 counts as growth. From column 7 on nothing grew.",
    ),
  },
  /* a computed field over a plate with a hole in it: long, regular, the hole missing */
  stress: {
    told: { title: "Stress peaked at the edge of the hole, 3 times the pull", measure: "Stress, MPa" },
    of: () => {
      const rows: Cell[][] = [];
      for (const y of run(17, -40, 5))
        for (const x of run(33, -80, 5)) {
          const r = Math.hypot(x, y),
            a = 14;
          if (r < a) continue;
          const c = Math.cos(2 * Math.atan2(y, x)),
            c4 = Math.cos(4 * Math.atan2(y, x)),
            q = (a / r) ** 2;
          rows.push([x, y, fix(60 * (1 - q * (1.5 * c + c4) + 1.5 * q * q * c4), 1)]);
        }
      return readAll([
        csv("plate_fea.csv", [["x (mm)", "y (mm)", "sigma_xx (MPa)"], ...rows]),
        file(
          "report.md",
          "# A hole in a plate\n\nI modelled a steel plate 160 mm by 80 mm with a 28 mm hole, pulled at 60 MPa, with a finite element mesh and wrote out the stress along the pull at each point on a 5 mm grid. Close to the hole the stress reached about three times the pull.",
        ),
      ]);
    },
  },
  /* arrows measured on a pond */
  flow: {
    told: { title: "Water crosses the pond and turns back along the south bank", measure: "Flow, cm/s" },
    of: of(
      "floats.csv",
      [
        ["float", "x_m", "y_m", "u_cm_s", "v_cm_s"],
        ...run(96).map((k): Cell[] => {
          const i = k % 12,
            j = Math.floor(k / 12),
            x = 1 + i * 2,
            y = 1 + j * 2,
            a = (x - 12) / 12,
            b = (y - 8) / 8;
          return [k + 1, x, y, fix(7 * b * (1 - a * a) + 0.4 * wob(k, 1), 1), fix(-4.5 * a * (1 - b * b) + 0.4 * wob(k, 2), 1)];
        }),
      ],
      "# Which way does the pond turn?\n\nI let go of 96 oranges on a 2 m grid over the pond, filmed them from the bank for a minute and worked out how fast each one drifted east (u) and north (v). The water goes round once, clockwise.",
    ),
  },
  /* a messy square: units in the heads, two kinds of gap, a row of averages at the foot */
  slope: {
    told: { title: "The foot of the slope held enough water, the top did not", measure: "Soil moisture, %" },
    of: of(
      "soil moisture.csv",
      [
        ["Soil moisture by volume (%), 14 May"],
        ["Distance down the slope, by distance across"],
        ["", "0 m", "5 m", "10 m", "15 m", "20 m", "25 m", "30 m"],
        ...run(13, 0, 5).map((d, i): Cell[] => [
          `${d} m`,
          ...run(7).map(
            (c): Cell =>
              i === 4 && c === 2 ? "n/a" : i === 9 && c === 5 ? "-" : fix(11 + 0.32 * d + 6 * bell(c, 3, 1.2) * (d / 60) + 1.6 * wob(i, c), 1),
          ),
        ]),
        ["Average", ...run(7).map((c) => fix(21 + c * 0.1, 1))],
      ],
      "# Where to plant on the bank\n\nI pushed a moisture probe into the bank every 5 m down and across it. The barley needs at least 20% water. Two places were rock and gave no reading.",
    ),
  },
  /* nothing but a table in the write-up */
  bench: {
    told: { title: "Only the middle of the bench was bright enough", measure: "Light, lux" },
    of: () =>
      readAll([
        file(
          "report.md",
          `# Lighting a repair bench\n\nI laid a grid over the bench and read the light meter in each square. Fine work needs at least 500 lux.\n\nTable 1. Light on the bench (lux), by distance from the back edge (cm) and from the left (cm)\n\n| from back (cm) | 10 | 30 | 50 | 70 | 90 | 110 | 130 | 150 |\n|---|---|---|---|---|---|---|---|---|\n${run(
            6,
            10,
            10,
          )
            .map(
              (y, i) =>
                `| ${y} | ${run(8, 10, 20)
                  .map((x, j) => Math.round((180 + 560 * bell(x, 80, 48) * bell(y, 32, 34) + 8 * wob(i, j)) / 5) * 5)
                  .join(" | ")} |`,
            )
            .join("\n")}\n\nThe middle of the bench passed and both ends fell short.`,
        ),
      ]),
  },
  /* two kinds of animal: how the numbers move from each place, measured */
  species: {
    told: { title: "Fewer hares always meant fewer lynx soon after", measure: "Change in a year" },
    of: of(
      "lynx_model.csv",
      [
        ["hares", "lynx", "dhares/dt", "dlynx/dt"],
        ...run(90).map((k): Cell[] => {
          const x = 5 + (k % 10) * 5,
            y = 2 + Math.floor(k / 10) * 3;
          return [x, y, fix(0.8 * x - 0.055 * x * y, 2), fix(0.02 * x * y - 0.55 * y, 2)];
        }),
      ],
      "# Hares and lynx\n\nFrom 90 starting numbers I worked out how both would change over the next year and drew the direction field.",
    ),
  },
  /* a list with the reading's unit in a line of the write-up, a grid of posts, commas in the numbers */
  heat: {
    told: { title: "Greenhouse frost stayed within 3 m of the north wall", measure: "Lowest temperature, \u00b0C" },
    of: () =>
      readAll([
        file(
          "frost.csv",
          `Lowest overnight temperature;;;\nfrom north wall (m);from door (m);Tmin (\u00b0C);checked\n${run(8, 0.5, 1)
            .flatMap((y, i) =>
              run(14, 0.5, 1).map(
                (x, j) =>
                  `${String(y).replace(".", ",")};${String(x).replace(".", ",")};${fix(-2.6 + 0.95 * y + 0.5 * bell(x, 10, 3) + 0.4 * wob(i, j), 1)
                    .toString()
                    .replace(".", ",")};ja`,
              ),
            )
            .join("\n")}`,
        ),
        file(
          "report.md",
          "# Frost in the greenhouse\n\nI hung a max-min thermometer in every square metre of the greenhouse for one night in March. Seedlings die below 0 \u00b0C.",
        ),
      ]),
  },
};

export const MISSES: Record<string, () => Promise<Material>> = {
  "people by question": of(
    "survey.csv",
    [["person", ...run(9, 1)], ...run(20, 1).map((p, i): Cell[] => [p, ...run(9).map((q) => 1 + Math.abs(Math.round(4 * wob(i, q))))])],
    "# How the course went\n\nTwenty people answered nine questions from 1 to 5.",
  ),
  "samples by repeat": of(
    "reps.csv",
    [["sample", 1, 2, 3, 4, 5, 6], ...run(8, 1).map((p, i): Cell[] => [p, ...run(6).map((q) => fix(12 + 2 * wob(i, q), 2))])],
    "# Copper in tap water\n\nI measured each of eight samples six times, in \u00b5g/L.",
  ),
  "year by month": of(
    "rain.csv",
    [["Year", ...MONTH], ...run(24, 2000).map((y, i): Cell[] => [y, ...MONTH.map((_, m) => fix(60 + 30 * wob(i, m), 1))])],
    "# Rain at the farm\n\nMonthly rainfall in mm for 24 years. More than 100 mm in a month floods the lane.",
  ),
  "weekday by hour": of(
    "footfall.csv",
    [
      ["day", ...run(12, 8).map((h) => `${h}:00`)],
      ...["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i): Cell[] => [d, ...run(12).map((h) => Math.round(80 + 60 * wob(i, h)))]),
    ],
    "# When is the shop busy?\n\nVisitors by weekday and hour.",
  ),
  "four doses at five times": of(
    "doses.csv",
    [
      ["Time (h)", "Dose (mg)", "Level (ng/mL)"],
      ...[1, 2, 4, 8, 12].flatMap((t, i) => [5, 10, 20, 40].map((d, j): Cell[] => [t, d, fix(d * Math.exp(-t / 5) + wob(i, j) * 0.2, 1)])),
    ],
    "# How long a dose lasts\n\nI modelled four doses and read the level at five times.",
  ),
  "cities by month": of(
    "cities.csv",
    [
      ["City", ...MONTH],
      ...["Leeds", "Cadiz", "Oslo", "Riga", "Turin", "Izmir", "Porto", "Bergen"].map((c, i): Cell[] => [
        c,
        ...MONTH.map((_, m) => fix(10 + i + 9 * bell(m, 6, 3), 1)),
      ]),
    ],
    "# Eight cities\n\nAverage temperature each month, in \u00b0C.",
  ),
  leaves: of(
    "leaves.csv",
    [
      ["Leaf width (cm)", "Leaf height (cm)", "Mass (g)", "Site"],
      ...run(60).map((i): Cell[] => [fix(4 + 2 * wob(i, 1), 1), fix(9 + 4 * wob(i, 2), 1), fix(2 + wob(i, 3), 2), i % 2 ? "shade" : "sun"]),
    ],
    "# Do shade leaves grow wider?\n\nI measured 60 leaves.",
  ),
  "figures mistaken": of(
    "digits.csv",
    [["actual", ...run(10)], ...run(10).map((p, i): Cell[] => [p, ...run(10).map((q) => (p === q ? 90 : Math.abs(Math.round(4 * wob(i, q)))))])],
    "# Reading handwritten digits\n\nMy model got 90% of the digits right. The table counts what each digit was taken for.",
  ),
  "walks through a park": of(
    "walks.csv",
    [
      ["x (m)", "y (m)", "minute", "walker"],
      ...run(80).map((i): Cell[] => [fix(20 + 10 * wob(i, 1), 1), fix(20 + 10 * wob(i, 2), 1), i % 20, i % 4 ? "Ana" : "Bo"]),
    ],
    "# Two walks\n\nWe logged where each walker was every minute.",
  ),
  "marks by week": of(
    "marks.csv",
    [
      ["student_id", ...run(10, 1).map((w) => `week ${w}`)],
      ...run(15, 101).map((p, i): Cell[] => [p, ...run(10).map((q) => Math.round(60 + 20 * wob(i, q)))]),
    ],
    "# Marks by week\n\nWeekly quiz marks for 15 students.",
  ),
  "a runner's splits": of(
    "splits.csv",
    [
      ["Distance (km)", "Time (min)", "Heart rate (bpm)"],
      ...run(30, 1).map((k): Cell[] => [k, fix(5.2 * k + 0.4 * wob(k, 1), 1), Math.round(140 + k * 0.8)]),
    ],
    "# Pacing a 30 km run\n\nMy heart rate rose with every kilometre.",
  ),
  "strength by age and mix": of(
    "cubes.csv",
    [
      ["Age (days)", "Water ratio", "Strength (MPa)"],
      ...[7, 14, 28, 56].flatMap((a, i) => [0.4, 0.5, 0.6].map((w, j): Cell[] => [a, w, fix(20 + a * 0.3 - w * 10 + wob(i, j), 1)])),
    ],
    "# Curing concrete\n\nThree mixes, crushed at four ages.",
  ),
};
