/** Made-up projects for test/form-agree.mts: two ways of measuring one thing, as people's files hold them. */
type Row = (string | number)[];
/** The same numbers every time, spread as readings are: the middle of twelve steps of a fixed walk. */
export const walk = (seed: number) => {
  let s = seed;
  const u = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  return {
    u,
    n: () => {
      let t = 0;
      for (let i = 0; i < 12; i++) t += u();
      return t - 6;
    },
  };
};
const f = (v: number, dp = 1) => Number(v.toFixed(dp));
export type Case = {
  rows: Row[];
  report: string;
  title: string;
  strong?: string[];
  measure?: string;
  rowIs?: string;
  rowsAre?: string;
  /** Other titles a student could give, all true. */ also: string[];
  /** Titles that aren't true of it. */ not: string[];
  note?: { text: string; on: string };
};

const watch = (): Row[] => {
  const w = walk(11);
  return [
    ["Runner", "Chest strap (bpm)", "Wrist watch (bpm)"],
    ...Array.from({ length: 36 }, (_, i): Row => {
      const a = 118 + w.u() * 62,
        d = -1.5 - (a - 118) * 0.11 + w.n() * 2.4;
      return [`Runner ${i + 1}`, f(a, 0), i === 20 ? "" : f(a + d, 0)];
    }),
  ];
};
const markers = (): Row[] => {
  const w = walk(5);
  return [
    ["Script", "Marker 1", "Marker 2"],
    ...Array.from({ length: 48 }, (_, i): Row => {
      const t = 58 + w.n() * 9;
      return [`S${String(i + 1).padStart(2, "0")}`, f(t + w.n() * 2, 0), f(t + 3.6 + w.n() * 2.6, 0)];
    }),
  ];
};
const model = (): Row[] => {
  const w = walk(23);
  return [
    ["postcode", "bedrooms", "actual_rent_gbp", "predicted_rent_gbp"],
    ...Array.from({ length: 120 }, (_, i): Row => {
      const a = 620 + w.u() * 1100;
      return [`P${i + 1}`, 1 + Math.floor(w.u() * 4), f(a, 0), f(a - (a - 1150) * 0.16 + w.n() * 62, 0)];
    }),
  ];
};
const longDbh = (): Row[] => {
  const w = walk(31),
    out: Row[] = [["# Tree girths, Holt Wood, October"], ["Tree tag", "How", "Diameter cm"]];
  for (let i = 0; i < 26; i++) {
    const t = 18 + w.u() * 52,
      a = t + w.n() * 0.4,
      b = t + 1.1 + w.n() * 1.2;
    out.push([`T${101 + i}`, "tape", f(a)], [`T${101 + i}`, "phone lidar", f(b)]);
  }
  return out;
};
const resid = (): Row[] => {
  const w = walk(7);
  return [
    [".fitted", ".resid"],
    ...Array.from({ length: 90 }, (): Row => {
      const p = 4 + w.u() * 16;
      return [f(p, 2), f(w.n() * (0.25 + p * 0.06), 2)];
    }),
  ];
};
const raters = (): Row[] => {
  const w = walk(41);
  return [
    ["patient_id", "observer_A_mm", "observer_B_mm"],
    ...Array.from({ length: 30 }, (_, i): Row => {
      const t = 6 + w.u() * 22;
      return [i + 1, f(t + w.n() * 0.5), f(t - 0.7 + w.n() * 0.8)];
    }),
  ];
};
const salt = (): Row[] => {
  const w = walk(3);
  return [
    ["Sample", "Site", "Lab titration g/L", "Strip test g/L"],
    ...Array.from({ length: 14 }, (_, i): Row => {
      const t = 2 + w.u() * 30;
      return [
        `${["Quay", "Weir", "Marsh", "Lock"][i % 4]} ${1 + Math.floor(i / 4)}`,
        ["Quay", "Weir", "Marsh", "Lock"][i % 4]!,
        f(t),
        f(t * 0.86 + w.n() * 0.7),
      ];
    }),
  ];
};

const waits = (): Row[] => {
  const w = walk(19);
  return [["call_id", "wait_min"], ...Array.from({ length: 80 }, (_, i): Row => [`C${i + 1}`, f(1 + Math.exp(1.05 + w.n() * 0.62))])];
};
const bolts = (): Row[] => {
  const w = walk(29);
  return [
    ["Bolt", "Batch", "Length mm", "Torque Nm"],
    ...Array.from({ length: 50 }, (_, i): Row => [i + 1, i % 2 ? "A" : "B", f(40 + w.n() * 0.12, 2), f(11 + w.u() * 6)]),
  ];
};

export const TABLES: Record<string, Case> = {
  watch: {
    rows: watch(),
    title: "The watch fell further behind the harder people ran",
    measure: "Heart rate, bpm",
    rowIs: "runner",
    rowsAre: "runners",
    also: ["The wrist watch read lower than the chest strap"],
    not: ["The wrist watch read higher than the chest strap"],
    report:
      "# Can a watch replace a chest strap?\n\nThirty-six runners wore both. I compared the wrist watch with the chest strap, which is the reference. The watch read lower on average, and the gap grew as the heart rate rose. The limits of agreement were too wide for training zones. One watch lost its reading.",
  },
  markers: {
    rows: markers(),
    title: "Marker 2 was kinder to nearly every script",
    measure: "Mark out of 100",
    rowIs: "script",
    rowsAre: "scripts",
    also: ["Marker 2 gave higher marks than Marker 1"],
    not: ["Marker 2 was harsher, giving lower marks", "Marker 1 gave higher marks"],
    report:
      "# Do two people give the same mark?\n\nTwo markers each marked the same 48 scripts without seeing the other's mark. Marker 2 gave more. The department says a gap of more than 5 marks has to go to a third marker, so 5 marks is what we can accept.",
  },
  model: {
    rows: model(),
    title: "The model guessed too high for cheap flats",
    measure: "Monthly rent, £",
    rowIs: "flat",
    rowsAre: "flats",
    also: ["The model's rents missed by about £66 for a typical flat"],
    not: ["The model's rents were 0.99 correlated with the real ones"],
    report:
      "# Predicting rent\n\nI trained a model on 480 flats and tried it on 120 it hadn't seen. I plotted what was left over against the predicted rent. The model came too high for cheap flats and too low for dear ones, so it pulls everything to the middle.",
  },
  lidar: {
    rows: longDbh(),
    title: "The phone read trees about 1 cm too wide",
    measure: "Trunk diameter, cm",
    rowIs: "tree",
    rowsAre: "trees",
    also: ["Phone lidar read wider trunks than the tape on average"],
    not: ["Phone lidar read trunks lower than the tape"],
    report:
      "# Measuring trees with a phone\n\nI measured 26 trunks twice, with a tape and with the phone lidar on the same tree. The two methods agree well enough for a quick survey. The phone lidar read higher than the tape. Foresters accept within 2 cm.",
  },
  resid: {
    rows: resid(),
    title: "The misses grew wider for larger predictions",
    measure: "Energy use, kWh",
    rowIs: "house",
    rowsAre: "houses",
    also: ["On average the fitted line came out right"],
    not: ["Measured use came 3 kWh higher than fitted on average"],
    report: "# What the regression missed\n\nThe residuals fan out as the fitted value rises, so the model is worse for houses that use a lot.",
  },
  observers: {
    rows: raters(),
    title: "Observer B measured slightly smaller wounds than Observer A",
    measure: "Wound width, mm",
    rowIs: "patient",
    rowsAre: "patients",
    also: ["Two observers rarely differed by more than 2 mm"],
    not: ["Observer B measured larger wounds"],
    report:
      "# Wound widths\n\nTwo observers measured the same 30 wounds on the same day. Inter-rater reliability is usually given as one number, which hides the size of the gap. Observer B was lower on average. A change of 2 mm is clinically meaningful.",
  },
  salt: {
    rows: salt(),
    title: "Strip tests read low in salty water",
    measure: "Salt, g/L",
    rowIs: "sample",
    rowsAre: "samples",
    strong: ["Weir 3"],
    also: ["The strip test read lower than the lab for nearly all samples"],
    not: ["Strip tests read higher than the lab"],
    report:
      "# Can a cheap strip replace the lab?\n\nI tested 14 water samples with a strip test and by lab titration. The strip test read lower than the lab titration, and the saltier the water the further out it was.",
  },
  waits: {
    rows: waits(),
    title: "Most waits were short, with a long tail of slow ones",
    measure: "Wait, minutes",
    rowIs: "call",
    rowsAre: "calls",
    also: ["Waits are not normally distributed"],
    not: ["Waits are normally distributed"],
    report:
      "# How long do callers wait?\n\nI timed 80 calls. A Q-Q plot of the wait showed that it isn't normally distributed, so I used the median.",
  },
  bolts: {
    rows: bolts(),
    title: "Bolt lengths follow a normal spread",
    measure: "Length, mm",
    rowIs: "bolt",
    rowsAre: "bolts",
    also: ["The average bolt came out at 40.0 mm"],
    not: ["Bolt lengths are skewed"],
    report:
      "# Are the bolts within limits?\n\nBefore the capability study I checked on a normal probability plot that length is normally distributed. Torque was only recorded.",
  },
};

/** Two columns beside each other that are not two ways of measuring one thing. */
export const NOT: Record<string, { rows: Row[]; report: string }> = {
  before: {
    rows: [
      ["Pupil", "Before", "After"],
      ...watch()
        .slice(1)
        .map((r) => [r[0]!, r[1]!, r[2]!]),
    ],
    report: "# Reading club\n\nScores before and after agree with what teachers said. Both readings were taken in class.",
  },
  heightWeight: {
    rows: [["Person", "Height cm", "Weight kg"], ...watch().slice(1)],
    report: "# Bodies\n\nI compared the two readings and they agree.",
  },
  seasons: {
    rows: [["Site", "Summer count", "Winter count"], ...markers().slice(1)],
    report: "# Birds\n\nThe summer count and winter count disagree.",
  },
  exams: {
    rows: [["Pupil", "Maths", "English"], ...markers().slice(1)],
    report: "# Two exams\n\nPupils did better in English than in maths, and the two go together.",
  },
  prices: {
    rows: [
      ["Item", "Corner shop £", "Supermarket £"],
      ...watch()
        .slice(1)
        .map((r) => [r[0]!, Number(r[1]) / 40, Number(r[2] || 90) / 40]),
    ],
    report: "# Prices\n\nThe supermarket was cheaper for most items.",
  },
  assumed: {
    rows: [
      ["Pupil", "Group", "Score", "Hours"],
      ...markers()
        .slice(1)
        .map((r, i): Row => [r[0]!, i % 2 ? "New" : "Old", r[1]!, r[2]!]),
    ],
    report: "# A new way to teach fractions\n\nScores were normally distributed, so I used a t-test. Under normal conditions pupils revise at home.",
  },
  few: {
    rows: [
      ["Sample", "Lab", "Strip"],
      ["A", 1, 2],
      ["B", 3, 3],
      ["C", 5, 6],
      ["D", 7, 9],
    ],
    report: "# Strips\n\nThe lab and the strip agree.",
  },
  years: { rows: [["Council", "2019", "2023"], ...markers().slice(1)], report: "# Two years\n\nThe two methods agree for 2019 and 2023." },
  spread: { rows: [["Drink", "Mean score", "SD score"], ...watch().slice(1)], report: "# Taste\n\nThe two raters agreed." },
  /* loose words in a long write-up: agreeing, swapping and replacing that are about something else */
  shops: {
    rows: [
      ["Item", "Price at corner shop (£)", "Price at supermarket (£)"],
      ...watch()
        .slice(1)
        .map((r) => [r[0]!, Number(r[1]) / 40, Number(r[2] || 90) / 40]),
    ],
    report:
      "# Two shops\n\nThe corner shop was higher than the supermarket for most items. Not every study agrees with this. I replaced two items that were out of stock.",
  },
  conditions: {
    rows: [["Person", "Words in silence", "Words with music"], ...watch().slice(1)],
    report:
      "# Does music help you learn a list?\n\nEveryone did both conditions, with the order swapped for half of them (18 had silence first, 17 had music first). Not every study agrees that music helps. People read lower in the list with music than in silence.",
  },
  contest: {
    rows: [
      ["Record", "P tree", "P forest", "P boosted"],
      ...watch()
        .slice(1)
        .map((r) => [r[0]!, Number(r[1]) / 200, Number(r[2] || 90) / 200, Number(r[1]) / 210]),
    ],
    report:
      "# Which model?\n\nI used five-fold cross-validation. The forest was more accurate than the tree, and the boosted model was as accurate as the forest.",
  },
  blocks: {
    rows: [["Swatch", "Hours under lamp", "Hours under lamp 2"], ...watch().slice(1)],
    report: "# Dyes\n\nThe swatches agreed well under the lamp after the same hours. One swatch was replaced.",
  },
  merged: {
    rows: [
      ["Swatch", "Hours under lamp", "Hours under lamp", "Hours under lamp"],
      ...watch()
        .slice(1)
        .map((r) => [r[0]!, r[1]!, r[2]!, r[1]!]),
    ],
    report: "# Dyes\n\nThe swatches agreed well under the lamp after the same hours.",
  },
  sums: {
    rows: [["Room", "Diff", "Diff 2"], ...watch().slice(1)],
    report: "# Panels\n\nThe brief agreed with the school set a limit for the diff. Both readings of the diff were taken in the empty room.",
  },
  parts: {
    rows: [
      ["Part", "Each £", "Line cost £"],
      ...watch()
        .slice(1)
        .map((r) => [r[0]!, Number(r[1]) / 40, Number(r[2] || 90) / 40]),
    ],
    report: "# A light\n\nIt has a replaceable cell. Each part and its line cost are in the file, and I replaced the strap.",
  },
};
