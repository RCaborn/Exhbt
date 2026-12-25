/** Made-up tables for `curve`, from different subjects and laid out in different ways: tidy, wide, long, with lines over the headings, gaps, codes and other names. */
import type { Told } from "@/lib/graphs/forms/types";
import { book, csv, file } from "./book";
import { readAll, type Material } from "@/lib/graphs/read-all";

/** The same numbers every time, so that a write-up here can give them. */
const dice = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const bell = (r: () => number) => {
  let n = 0;
  for (let k = 0; k < 6; k++) n += r();
  return (n - 3) * 1.41;
};
const to = (v: number, dp: number) => Number(v.toFixed(dp));
type Rows = (string | number)[][];
export type Own = {
  id: string;
  kind: string;
  m: () => Promise<Material>;
  told: Partial<Told> & { title: string };
  which?: number;
  edit?: { part: string; row: number; to: number };
};
const one = (name: string, rows: Rows, report: string) => () => readAll([csv(name, rows), file("report.md", report)]);

/* Chemistry: an infrared spectrum, run backwards from 4,000 to 600, with the machine's own lines on top. */
function spectrum(): Rows {
  const r = dice(7),
    dip = (x: number, at: number, w: number, d: number) => d * Math.exp(-(((x - at) / w) ** 2)),
    rows: Rows = [["Instrument", "ATR-3"], ["Sample", "ester from flask 2"], ["Scans", 16], [], ["cm-1", "%T"]];
  for (let x = 4000; x >= 600; x -= 2)
    rows.push([
      x,
      to(97 - dip(x, 2960, 45, 22) - dip(x, 1740, 16, 71) - dip(x, 1240, 24, 58) - dip(x, 1050, 20, 33) - dip(x, 1375, 14, 17) + bell(r) * 0.35, 2),
    ]);
  return rows;
}
/* Chemistry: acid and alkali, with two readings missed. */
function titration(): Rows {
  const r = dice(3),
    rows: Rows = [["Volume added (ml)", "pH"]];
  for (let k = 0; k <= 80; k++) {
    const v = k * 0.5,
      d = v - 24.6;
    rows.push([
      to(v, 1),
      k === 21 || k === 22 ? "" : to(7.2 + (d < 0 ? -1 : 1) * (Math.log10(1 + Math.abs(d) * 40) * 1.72) + 0.045 * d + bell(r) * 0.02, 2),
    ]);
  }
  return rows;
}
/* Physics: three cells, a column each. */
function cells(): Rows {
  const r = dice(11),
    rows: Rows = [["Voltage (V)", "Shaded (mA)", "Cloudy (mA)", "Full sun (mA)"]];
  for (let k = 0; k <= 60; k++) {
    const v = k * 0.01,
      i = (l: number) => to(l - 0.0006 * l * (Math.exp(v / 0.075) - 1) - v * 2 + bell(r) * 0.15, 2);
    rows.push([to(v, 2), i(12), i(31), i(58)]);
  }
  return rows;
}
/* Biology: two drugs, eight doses, three wells each, every well a row. */
function doses(): Rows {
  const r = dice(5),
    rows: Rows = [["compound", "dose_uM", "replicate", "viability_pct"]];
  for (const [name, half] of [
    ["Drug A", 0.8],
    ["Drug B", 14],
  ] as const)
    for (const d of [0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30, 100])
      for (const n of [1, 2, 3]) rows.push([name, d, n, to(4 + 95 / (1 + (d / half) ** 1.3) + bell(r) * 2.2, 1)]);
  return rows;
}
/* Music: a loudspeaker swept through every note, seven thousand readings. */
function sweep(): Rows {
  const r = dice(21),
    rows: Rows = [["Frequency (Hz)", "Level (dB)"]];
  for (let k = 0; k < 7000; k++) {
    const f = 20 * 1000 ** (k / 6999),
      l = 88 - 26 / (1 + (f / 48) ** 3) - 7 * Math.exp(-(((Math.log10(f) - 3.36) / 0.045) ** 2)) - 12 / (1 + (17000 / f) ** 6) + bell(r) * 0.5;
    rows.push([to(f, 1), to(l, 1)]);
  }
  return rows;
}
/* Medicine: three rules for spotting a condition, one row for each cut-off, as a computer gives them. */
function rates(): Rows {
  const rows: Rows = [["model", "threshold", "1 - specificity", "sensitivity"]];
  for (const [name, a] of [
    ["Age alone", 0.72],
    ["Blood test", 0.34],
    ["Blood test and age", 0.19],
  ] as const)
    for (let k = 0; k <= 40; k++) {
      const f = k / 40;
      rows.push([name, to(1 - f, 3), to(f, 3), to(f ** a, 3)]);
    }
  return rows;
}
/* Medicine: a low count means the condition, and the answer is a code with its key on a sheet of its own. */
function counts(): Rows {
  const r = dice(9),
    rows: Rows = [["Ref", "Haemoglobin (g/L)", "Outcome"]];
  for (let k = 0; k < 160; k++) {
    const ill = k % 4 === 0;
    rows.push([k + 1, k === 37 ? "" : Math.round((ill ? 112 : 131) + bell(r) * 13), ill ? 1 : 0]);
  }
  return rows;
}
/* Geography: a lake from the surface down, measures in another order. */
function lake(): Rows {
  const r = dice(13),
    rows: Rows = [["Oxygen (mg/L)", "Station", "Temperature (\u00b0C)", "Depth (m)", "Chlorophyll (\u00b5g/L)"]];
  for (let k = 0; k <= 48; k++) {
    const d = k * 0.5,
      s = 1 / (1 + Math.exp((d - 9) / 0.8));
    rows.push([
      to(1.2 + 7.9 * s + bell(r) * 0.12, 1),
      "B2",
      to(6.4 + 12.8 * s + bell(r) * 0.1, 1),
      to(d, 1),
      k === 30 ? "" : to(1.4 + 15 * Math.exp(-(((d - 7.5) / 1.2) ** 2)) + bell(r) * 0.25, 1),
    ]);
  }
  return rows;
}
/* Building: a classroom with its windows shut and then open. Minutes, three measures, one gap. */
function room(): Rows {
  const r = dice(17),
    rows: Rows = [["Minutes", "CO2 (ppm)", "Temp (\u00b0C)", "Humidity (%)"]];
  for (let k = 0; k < 240; k++) {
    const open = k >= 120,
      c = open ? 620 + 1180 * Math.exp(-(k - 120) / 14) : 480 + 11 * k;
    rows.push([
      k,
      k > 70 && k < 75 ? "" : Math.round(c + bell(r) * 18),
      to((open ? 19.4 + 2.6 * Math.exp(-(k - 120) / 25) : 20 + 0.0167 * k) + bell(r) * 0.08, 1),
      to(44 + bell(r) * 0.8, 1),
    ]);
  }
  return rows;
}
/* Food: one table with a column that says which rows are the known ones, and no watering down. */
function iron(): Rows {
  const r = dice(19),
    rows: Rows = [["Sample", "Type", "Iron (mg/L)", "Absorbance"]];
  for (const c of [0, 1, 2, 4, 6, 8]) for (let k = 0; k < 2; k++) rows.push([`S${c}`, "Standard", c, to(0.012 + 0.0915 * c + bell(r) * 0.003, 3)]);
  for (const [n, c] of [
    ["Spinach water", 3.1],
    ["Tap water", 0.4],
    ["Bean water", 5.2],
    ["Lentil water", 6.6],
  ] as const)
    for (let k = 0; k < 2; k++) rows.push([n, "Unknown", "", to(0.012 + 0.0915 * c + bell(r) * 0.003, 3)]);
  return rows;
}
/* Physics: a pendulum let go from four places, with no equation in the write-up. */
function swing(): Rows {
  const rows: Rows = [["start", "t", "angle", "speed"]];
  for (const [name, a0, v0] of [
    ["A", 1.5, 0],
    ["B", 0.8, 2],
    ["C", 0.4, 0],
    ["D", 0.2, 1.4],
  ] as const) {
    let a: number = a0,
      v: number = v0;
    for (let k = 0; k <= 240; k++) {
      if (k % 2 === 0) rows.push([name, to(k * 0.1, 1), to(a, 3), to(v, 3)]);
      for (let j = 0; j < 20; j++) {
        const g = -4 * Math.sin(a) - 0.45 * v;
        v += g * 0.005;
        a += v * 0.005;
      }
    }
  }
  return rows;
}
/* Ecology: two kinds of yeast in one flask, with the letters' numbers given apart from the equations. */
function yeast(): Rows {
  const rows: Rows = [["flask", "hours", "wild", "baker"]];
  for (const [name, a0, b0] of [
    ["1", 0.2, 0.2],
    ["2", 1.6, 0.1],
    ["3", 0.1, 1.7],
    ["4", 1.5, 1.5],
    ["5", 0.9, 0.3],
  ] as const) {
    let a: number = a0,
      b: number = b0;
    for (let k = 0; k <= 80; k++) {
      rows.push([name, to(k * 0.25, 2), to(a, 4), to(b, 4)]);
      for (let j = 0; j < 50; j++) {
        const da = a * (2 - a - 0.5 * b),
          db = 0.8 * b * (1.5 - b - 0.4 * a);
        a += da * 0.005;
        b += db * 0.005;
      }
    }
  }
  return rows;
}

export const OWN: Own[] = [
  {
    id: "spectrum",
    kind: "line",
    m: one(
      "ester ATR.csv",
      spectrum(),
      "# Did I make the ester?\n\nI ran an infrared spectrum of the oil from flask 2. The C=O stretch at 1,740 cm-1 is the strongest band in it, and light through the sample fell to 26% there. The C-O stretch at 1,240 is where an ester should have one too. There is no broad band above 3,200, so very little of the acid is left.",
    ),
    told: { title: "The oil from flask 2 has the band an ester has", strong: [], measure: "Light let through" },
    edit: { part: "y", row: 1130, to: 4 },
  },
  {
    id: "titration",
    kind: "line",
    m: one(
      "titration.csv",
      titration(),
      "# How strong is this vinegar?\n\nI added sodium hydroxide 0.5 ml at a time and read the pH each time. The equivalence point came at 24.7 ml, where the pH jumped from about 5 to 9 in one step. I missed two readings at 10.5 and 11 ml.",
    ),
    told: { title: "The vinegar took 24.7 ml to neutralise", strong: [], measure: "pH" },
  },
  {
    id: "cells",
    kind: "line",
    m: one(
      "solar.csv",
      cells(),
      "# What shade does to a solar cell\n\nI swept the voltage across one cell under three lights. In full sun it gave 58 mA with nothing in the way, against 12 mA when shaded. The current falls away above 0.5 V whatever the light.",
    ),
    told: { title: "Shade cuts the cell from 58 mA to 12", strong: ["Full sun"], measure: "Current" },
  },
  {
    id: "doses",
    kind: "line",
    m: one(
      "viability.csv",
      doses(),
      "# Which drug kills the cells at a lower dose?\n\nI gave two drugs at nine doses, three wells each. Drug A had an IC50 of 0.8 \u00b5M and Drug B needed 14 \u00b5M to do the same. At the top dose both left under 10% of the cells alive.",
    ),
    told: { title: "Drug A does the same job at a far lower dose", strong: ["Drug A"], measure: "Cells still alive" },
  },
  {
    id: "sweep",
    kind: "line",
    m: one(
      "sweep 1m.csv",
      sweep(),
      "# Where does this speaker go wrong?\n\nI swept a speaker from 20 Hz to 20,000 Hz and measured the level one metre away. There is a dip at 2,290 Hz, about where the two cones hand over to each other. Below 50 Hz it gives up.",
    ),
    told: { title: "The speaker drops out where its cones meet", strong: [], measure: "Level" },
    edit: { part: "y", row: 3000, to: 20 },
  },
  {
    id: "rates",
    kind: "roc",
    m: one(
      "roc_points.csv",
      rates(),
      "# Is a blood test worth it?\n\nI compared three rules for spotting the condition. The area under the ROC curve was 0.84 for the blood test and age together, 0.74 for the blood test and 0.58 for age alone.",
    ),
    told: { title: "Adding age to the blood test spots more cases", strong: [], measure: "" },
  },
  {
    id: "counts",
    kind: "roc",
    m: () =>
      book("clinic.xlsx", [
        { name: "Data", rows: counts() },
        {
          name: "Key",
          rows: [
            ["Code", "Meaning"],
            [0, "No anaemia"],
            [1, "Anaemia"],
          ],
        },
      ]).then((b) =>
        readAll([
          b,
          file(
            "report.md",
            "# Can one drop of blood pick out anaemia?\n\nI had 160 records from one clinic. A low reading means anaemia is likely. The area under the ROC curve was 0.87.\n\nWith a cut-off of 120 g/L the test caught 78% of the people who had it.",
          ),
        ]),
      ),
    told: { title: "A finger-prick reading picks out most of the anaemia", strong: [], measure: "" },
  },
  {
    id: "lake",
    kind: "tracks",
    m: one(
      "lake B2.csv",
      lake(),
      "# Where does the oxygen go?\n\nI lowered a probe through a lake in July and read it every half metre. Oxygen averaged 1.2 mg/L between 12 and 24 m, against 7.3 mg/L in the rest. Temperature falls through the same few metres. Chlorophyll peaked at 16.3 \u00b5g/L, 7.5 m down, just above the drop.",
    ),
    told: { title: "Below 12 m the lake has almost no oxygen left", strong: [], measure: "" },
  },
  {
    id: "room",
    kind: "tracks",
    m: one(
      "room 14.csv",
      room(),
      "# Does opening a window clear a classroom?\n\nI logged a classroom for four hours, with the windows opened at two hours. CO2 averaged 1,685 ppm in the 20 minutes from 100 to 120 minutes and 617 ppm in the last 20 minutes. Temperature fell from 21.8 to 19.4 \u00b0C on average between the same two spells. I lost four CO2 readings when a lead came out.",
    ),
    told: { title: "An open window took the CO2 from 1,685 to 617 ppm", strong: [], measure: "" },
  },
  {
    id: "iron",
    kind: "fit",
    m: one(
      "iron.csv",
      iron(),
      "# Which cooking water has the most iron?\n\nI made a calibration curve from six standards, two of each, and read four cooking waters off it. The lentil water had 6.6 mg/L of iron and the tap water 0.4 mg/L.",
    ),
    told: { title: "Lentil water held the most iron", strong: ["Lentil water"], measure: "" },
  },
  {
    id: "swing",
    kind: "plane",
    m: one(
      "pendulum.csv",
      swing(),
      "# Four swings, one rest\n\nI filmed a pendulum let go from four places and drew its trajectories in phase space, speed against angle. However it starts, it winds down to the same resting point.",
    ),
    told: { title: "However it starts, the pendulum winds down to rest", strong: [], measure: "" },
  },
  {
    id: "yeast",
    kind: "plane",
    m: one(
      "yeast.csv",
      yeast(),
      "# Can two yeasts share a flask?\n\nHere x is wild yeast and y is baker yeast. The model is dx/dt = x(a \u2212 x \u2212 b*y) and dy/dt = c*y*(d \u2212 y \u2212 k*x). I used a = 2, b = 0.5, c = 0.8, d = 1.5 and k = 0.4. There is one steady state with both in it, and all five flasks went to it.",
    ),
    told: { title: "Whatever goes in, both yeasts are still there at the end", strong: [], measure: "" },
  },
];
/** Tables that are none of this: people, months, shops, and two measures of the same children. */
export const NOT: Record<string, () => Promise<Material>> = {
  people: one(
    "survey.csv",
    [["id", "age", "score"], ...Array.from({ length: 40 }, (_, k) => [k + 1, 18 + ((k * 7) % 30), 40 + ((k * 13) % 50)])],
    "# Who scores well?\n\nOlder people scored higher on average.",
  ),
  shops: one(
    "shops.csv",
    [
      ["Shop", "Price", "Sold"],
      ["A", 3, 40],
      ["B", 4, 31],
      ["C", 5, 22],
      ["D", 6, 18],
      ["E", 7, 12],
      ["F", 8, 11],
      ["G", 9, 9],
      ["H", 10, 5],
      ["I", 11, 4],
    ],
    "# Price\n\nDearer shops sold less.",
  ),
  children: one(
    "heights.csv",
    [["Height (cm)", "Weight (kg)"], ...Array.from({ length: 40 }, (_, k) => [110 + ((k * 17) % 40), 18 + ((k * 11) % 22)])],
    "# Growing\n\nTaller children weighed more.",
  ),
  months: one(
    "sales.csv",
    [
      ["Month", "Sales", "Visits"],
      ...["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((n, k) => [
        n,
        100 + ((k * 37) % 60),
        400 + ((k * 91) % 200),
      ]),
    ],
    "# A year of the shop\n\nSales peaked in June.",
  ),
};
