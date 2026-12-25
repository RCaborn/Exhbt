import { walk, type Case } from "../agree/tables";
/** Made-up projects for test/form-placed.mts: cases placed by two worked-out numbers, as people's files hold them. */
type Row = (string | number)[];
const f = (v: number, dp = 2) => Number(v.toFixed(dp));
/** Cases round the middles given, so many in each. */
const round = (seed: number, G: [string, number, number, number, number, number][]): [string, number, number][] => {
  const w = walk(seed);
  return G.flatMap(([l, n, x, y, sx, sy]) => Array.from({ length: n }, (): [string, number, number] => [l, x + w.n() * sx, y + w.n() * sy]));
};

const leaves = (): Row[] => [
  ["Leaf", "Dim.1 (48.2%)", "Dim.2 (21.7%)", "Tree"],
  ...round(4, [
    ["Oak", 18, -1.6, 0.9, 0.5, 0.5],
    ["Hazel", 18, 0.4, -1.4, 0.55, 0.45],
    ["Lime", 18, 1.5, 0.8, 0.5, 0.6],
  ]).map(([l, x, y], i): Row => [`L${i + 1}`, f(x), f(y), l]),
];
const soil = (): Row[] => [
  ["Bacteria in soil cores, Bray-Curtis, stress 0.11"],
  [],
  ["core id", "land use", "NMDS1", "NMDS2", "pH"],
  ...round(9, [
    ["ploughed", 9, 0.5, 0.05, 0.13, 0.12],
    ["pasture", 9, -0.18, 0.3, 0.14, 0.12],
    ["woodland", 8, -0.4, -0.35, 0.12, 0.1],
    ["restored", 8, 0.02, -0.02, 0.17, 0.16],
  ]).map(
    ([l, x, y], i): Row => [
      `${["N", "S", "E"][i % 3]}-${i + 1}`,
      i % 7 === 3 ? l.toUpperCase() : l,
      i === 12 ? "n/a" : f(x, 3),
      i === 12 ? "n/a" : f(y, 3),
      f(6.1 + x * 1.4 + (i % 5) * 0.06, 1),
    ],
  ),
];
const CELLS = ["T cell", "B cell", "Monocyte", "Natural killer cell", "Platelet", "Dendritic cell", "Stem cell"];
const cells = (): Row[] => [
  ["barcode", "umap_x", "umap_y", "cluster"],
  ...round(17, [
    ["0", 190, -5, 3, 1, 1.1],
    ["1", 90, 6, 6, 0.8, 0.8],
    ["2", 120, 4, -5, 1.1, 0.9],
    ["3", 70, -8.5, -1.2, 0.7, 0.7],
    ["4", 30, 11, -0.5, 0.4, 0.5],
    ["5", 40, 1.2, -1.6, 0.6, 0.6],
    ["6", 24, 0.4, 8.5, 0.5, 0.4],
  ]).map(([l, x, y], i): Row => [`c${1000 + i}`, f(x, 3), f(y, 3), CELLS[Number(l)]!]),
];
const V: [string, number, number, number, number][] = [
  ["heed", 280, 2350, 330, 2180],
  ["hid", 400, 2020, 340, 2130],
  ["head", 560, 1850, 590, 1790],
  ["had", 730, 1690, 640, 1720],
  ["hod", 640, 1010, 690, 1080],
  ["hoard", 440, 760, 470, 820],
  ["hood", 420, 1120, 380, 930],
  ["who'd", 310, 1050, 370, 900],
];
const speakers = (): Row[] => [
  ["speakers", "word", "F1_hz", "F2_hz"],
  ...V.map((v): Row => ["Native speakers", v[0], v[1], v[2]]),
  ...V.map((v): Row => ["Learners", v[0], v[3], v[4]]),
];
const tokens = (): Row[] => {
  const w = walk(27);
  return [
    ["Token", "Speaker", "Vowel", "F1", "F2"],
    ...V.slice(0, 6).flatMap((v, k) =>
      Array.from({ length: 10 }, (_, i): Row => [k * 10 + i + 1, `S${1 + (i % 5)}`, v[0], f(v[1] + w.n() * 38, 0), f(v[2] + w.n() * 95, 0)]),
    ),
  ];
};
const cities = (): Row[] => {
  const w = walk(6),
    N = ["Leeds", "Bristol", "Cardiff", "Glasgow", "Belfast", "Norwich", "Hull", "Exeter", "Derby", "Swansea", "Dundee", "York"];
  return [
    ["City", "PC1", "PC2"],
    ...N.map((n, i): Row => [n, f(n === "York" ? 2.6 : w.n() * 1.3 - 0.3), f(n === "York" ? 1.9 : w.n() * 0.8 + (i % 3) * 0.2)]),
  ];
};
const reviews = (): Row[] => [
  ["review_no", "tsne_1", "tsne_2", "stars"],
  ...round(37, [
    ["one star", 60, -3, 1, 9, 8],
    ["three stars", 60, 1, 0, 9, 9],
    ["five stars", 60, 4, -2, 9, 8],
  ]).map(([l, x, y], i): Row => [i + 1, f(x, 1), f(y, 1), l]),
];
const wines = (): Row[] => [
  ["Bottle", "Region", "LD1", "LD2"],
  ...round(43, [
    ["Kent", 14, -3, 0.6, 0.8, 0.9],
    ["Sussex", 14, -1.7, -1.2, 0.9, 0.8],
    ["Essex", 14, 3.6, 0.4, 0.8, 0.9],
  ]).map(([l, x, y], i): Row => [`B${i + 1}`, l, f(x), f(y)]),
];

export const TABLES: Record<string, Case> = {
  leaves: {
    rows: leaves(),
    title: "Leaf shape alone set oak apart from hazel and lime",
    rowIs: "leaf",
    rowsAre: "leaves",
    also: ["Oak stands apart", "The first two components hold 69.9% of the variation"],
    not: ["Oak, hazel and lime leaves all numbered 54 of 60"],
    report:
      "# Can you tell a tree from the shape of its leaf?\n\nI measured nine things on 54 leaves and ran a principal component analysis. Oak came out on its own. Hazel and lime were nearer each other.",
  },
  soil: {
    rows: soil(),
    title: "Restored fields sit between ploughed land and pasture",
    rowIs: "core",
    rowsAre: "cores",
    also: ["Woodland soils stand apart from ploughed ones"],
    not: ["Woodland and ploughed land sit closest together"],
    report:
      "# Do soil bacteria come back?\n\nI took 34 cores and compared their bacteria by NMDS. Ploughed, pasture and woodland cores formed groups of their own, and the restored fields fell between them. One core failed.",
  },
  cells: {
    rows: cells(),
    title: "Platelets stand furthest from the other cells",
    rowIs: "cell",
    rowsAre: "cells",
    also: ["Seven kinds of cell came apart"],
    not: ["Monocytes and B cells overlap"],
    report: "# Sorting blood cells\n\nI clustered single cells and drew a UMAP. Seven kinds came apart. Platelets were furthest off.",
  },
  speakers: {
    rows: speakers(),
    title: "Learners say \u201chid\u201d and \u201cheed\u201d in nearly the same place",
    rowIs: "vowel",
    rowsAre: "vowels",
    also: ["Learners put \u201chad\u201d too close to \u201chead\u201d"],
    not: ["Learners' \u201chid\u201d was 900 Hz too high"],
    report:
      "# Where learners put English vowels\n\nEight learners and eight native speakers read a list of words. I measured the first two formants of each vowel, F1 and F2, and averaged them.",
  },
  tokens: {
    rows: tokens(),
    title: "\u201cHeed\u201d and \u201chid\u201d hardly overlap",
    rowIs: "recording",
    rowsAre: "recordings",
    also: ["Every vowel keeps to its own place"],
    not: ["\u201cHoard\u201d has an F2 of 1,900 Hz"],
    report: "# My family's vowels\n\nFive people read six words twice. I measured the formants F1 and F2 of each vowel in Praat.",
  },
  cities: {
    rows: cities(),
    title: "York is like no other city",
    rowIs: "city",
    rowsAre: "cities",
    also: ["Twelve cities placed by how alike they are"],
    not: ["York is 9 times richer than Hull"],
    report:
      "# Which cities are alike?\n\nI put eight numbers on jobs, rents and transport for twelve cities into a PCA. The first component holds 41% of the variation and the second 19%. York sat on its own.",
  },
  reviews: {
    rows: reviews(),
    title: "One star and five star reviews overlap",
    rowIs: "review",
    rowsAre: "reviews",
    also: ["Reviews mix whatever stars they gave"],
    not: ["One star reviews stand apart from the rest"],
    report:
      "# Do bad reviews read differently?\n\nI turned 180 reviews into numbers and drew a t-SNE map. The star ratings are mixed together, so the words don't give the rating away.",
  },
  wines: {
    rows: wines(),
    title: "Essex wines stand apart from Kent and Sussex",
    rowIs: "bottle",
    rowsAre: "bottles",
    also: ["Kent and Sussex wines are the closest"],
    not: ["Kent and Essex wines are the closest"],
    report:
      "# Can chemistry tell where a wine is from?\n\nA linear discriminant analysis of six acids. The first function separates Essex from the other two.",
  },
};

const plain = wines().slice(1);
/** Two columns of numbers that place nothing. */
export const NOT: Record<string, { rows: Row[]; report: string }> = {
  loadings: {
    rows: [
      ["Variable", "PC1", "PC2"],
      ["Tempo", 0.62, 0.1],
      ["Loudness", 0.55, 0.02],
      ["Brightness", 0.31, -0.5],
      ["Vocals", -0.4, -0.2],
      ["Onsets", 0.5, 0.2],
      ["Low end", 0.4, 0],
      ["Range", -0.3, 0.6],
    ],
    report: "# Loadings\n\nWhat each measure adds to each component of the PCA.",
  },
  explained: {
    rows: [["Component", "Eigenvalue", "Variance %"], ...[1, 2, 3, 4, 5, 6, 7].map((k): Row => [`PC${k}`, f(4 / k), f(50 / k, 1)])],
    report: "# How many components?\n\nA scree table for the PCA.",
  },
  xy: { rows: [["Shop", "x", "y"], ...plain.map((r): Row => [r[0]!, r[2]!, r[3]!])], report: "# Shops\n\nWhere the shops stand." },
  races: {
    rows: [["Driver", "F1 points", "F2 points"], ...plain.map((r, i): Row => [r[0]!, 20 + i * 3, 90 - i])],
    report: "# Formula 1 and Formula 2\n\nDrivers who did well in F2 did well in F1.",
  },
  formants: {
    rows: [["Test", "F1 score", "F2 score"], ...plain.map((r, i): Row => [r[0]!, 0.6 + i / 200, 0.7 + i / 300])],
    report: "# Two scores\n\nThe F1 score and the F2 score of each model.",
  },
  marks: {
    rows: [["Pupil", "Component 1 mark", "Component 2 mark"], ...plain.map((r, i): Row => [r[0]!, 40 + ((i * 7) % 45), 38 + ((i * 11) % 50)])],
    report: "# GCSE marks\n\nComponent 1 is the written paper and component 2 the practical.",
  },
  few: {
    rows: [
      ["Site", "PC1", "PC2"],
      ["A", 1, 2],
      ["B", 3, 3],
      ["C", -5, 1],
    ],
    report: "# Three sites\n\nA PCA of three sites.",
  },
  size: {
    rows: [["Box", "Dimension 1", "Dimension 2"], ...plain.map((r, i): Row => [r[0]!, 20 + ((i * 7) % 45), 30 + ((i * 11) % 50)])],
    report: "# Boxes\n\nThe length and width of each box in cm.",
  },
};
