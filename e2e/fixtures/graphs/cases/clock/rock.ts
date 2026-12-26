import { lineOf, vector } from "@/lib/graphs/forms/clock-net";
import type { Case } from "./tables";
/** Made-up readings of planes and lines in rock, as geology students write them down. */
const dice = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const bell = (r: () => number) => {
    let s = 0;
    for (let k = 0; k < 12; k++) s += r();
    return s - 6;
  },
  turn = (v: number, by = 360) => ((v % by) + by) % by,
  clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)),
  three = (n: number) => String(n).padStart(3, "0"),
  two = (n: number) => String(n).padStart(2, "0"),
  P16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"],
  point = (a: number) => P16[Math.round(turn(a) / 22.5) % 16]!,
  quarter = (a: number) => ["N", "E", "S", "W"][Math.round(turn(a) / 90) % 4]!;
const about = (r: () => number, way: number, dip: number, a: number, d: number) => {
  const D = dip + bell(r) * d;
  return D > 90
    ? { at: Math.round(turn(way + 180 + bell(r) * a)), dip: Math.round(180 - D) }
    : { at: Math.round(turn(way + bell(r) * a)), dip: Math.round(clamp(D, 1, 90)) };
};
const s1 = dice(5),
  joints = Array.from({ length: 52 }, (_, i) => {
    const k = i < 26 ? 0 : i < 43 ? 1 : 2,
      p = about(s1, [312, 41, 150][k]!, [76, 84, 12][k]!, k === 2 ? 40 : 9, 6);
    return [`J${i + 1}`, turn(p.at - 90), p.dip, k + 1, Math.round(4 + s1() * 60) / 10];
  });
/** Beds round a fold whose axis goes down at 22 degrees towards 062. */
export const AXIS = { trend: 62, plunge: 22 };
const s2 = dice(12),
  ax = vector(AXIS.trend, AXIS.plunge),
  u = [Math.cos((AXIS.trend * Math.PI) / 180), -Math.sin((AXIS.trend * Math.PI) / 180), 0],
  w = [ax[1] * u[2]! - ax[2] * u[1]!, ax[2] * u[0]! - ax[0] * u[2]!, ax[0] * u[1]! - ax[1] * u[0]!];
const beds = Array.from({ length: 44 }, (_, i) => {
  const th = (((i % 2 ? 48 : 122) + bell(s2) * 17) * Math.PI) / 180,
    l = lineOf([0, 1, 2].map((k) => u[k]! * Math.cos(th) + w[k]! * Math.sin(th) + bell(s2) * 0.035) as [number, number, number]);
  return [i + 1, ["Gull Cove", "Long Scar", "Mill Beck"][i % 3]!, Math.round(turn(l.trend + 180)), Math.round(90 - l.plunge)];
});
const s3 = dice(9),
  cleave = Array.from({ length: 34 }, (_, i) => {
    const p = about(s3, 148, 63, 14, 7),
      s = turn(p.at - 90),
      flip = s3() < 0.5;
    return [i < 20 ? "quarry" : "road", `${three(flip ? turn(s + 180) : s)}/${two(p.dip)} ${quarter(p.at)}`];
  });
const s4 = dice(33),
  lines = Array.from({ length: 40 }, (_, i) => {
    const p = about(s4, 208, 18, 13, 6);
    return [`L-${two(i + 1)}`, `${p.dip}°`, i === 9 ? "" : `${three(p.at)}°`, i % 3 ? "quartz rods" : "mica streaks"];
  });
const s5 = dice(71),
  shale = Array.from({ length: 61 }, (_, i) => {
    const p = about(s5, 135, 34, 12, 5);
    return [Math.round(i * 2.5 * 10) / 10, `${p.dip}/${three(p.at)}`];
  });
const s6 = dice(27),
  faults = Array.from({ length: 28 }, (_, i) => {
    const p = about(s6, i % 4 ? 265 : 88, 67, 10, 6),
      s = turn(p.at - 90),
      h = s % 180,
      q = h <= 90 ? `N${two(h)}E` : `N${two(180 - h)}W`;
    return ["", q, `${p.dip}${point(p.at)}`, (i % 5) + 1];
  });
const s7 = dice(8),
  cutting = Array.from({ length: 300 }, (_, i) => {
    const p = i % 3 ? about(s7, 20, 81, 11, 5) : about(s7, 205, 38, 14, 6);
    return [i + 1, p.at, p.dip, i % 3 ? "joint" : "bedding"];
  });

export const ROCK: Record<string, Case> = {
  sets: {
    title: "Joint set 1 dips steeply to the north-west",
    rowIs: "joint",
    rowsAre: "joints",
    rows: [["Joint", "Strike", "Dip", "Set", "Spacing (m)"], ...joints],
    report:
      "# Will the quarry face hold?\n\nI measured 52 joints with a compass clinometer, right-hand rule. They fall in three sets. Set 1 dips steeply to the north-west, out of the face.",
  },
  fold: {
    title: "The beds are folded about an axis plunging gently to the north-east",
    rowIs: "bed",
    rowsAre: "beds",
    rows: [["Field notebook 3"], ["No.", "Place", "Dip direction", "Dip"], ...beds],
    report:
      "# The fold at Gull Cove\n\nI took 44 readings of bedding on both limbs. The poles lie on a curve, and the fold axis plunges gently to the north-east.",
  },
  cleavage: {
    title: "Most cleavage dips more than 55° to the south-east",
    rowIs: "reading",
    rowsAre: "readings",
    rows: [["Stop", "Cleavage (strike/dip)"], ...cleave],
    report: "# Cleavage in the slate\n\nCleavage strikes north-east and dips to the south-east.",
  },
  rods: {
    title: "Most lineations plunge gently to the south-west",
    rowIs: "lineation",
    rowsAre: "lineations",
    rows: [["ID", "Plunge", "Trend", "What it is"], ...lines],
    report: "# Which way did the rock flow?\n\nThe stretching lineation plunges gently south-south-west across the whole outcrop.",
  },
  shale: {
    title: "The shale dips 32° to the south-east on average",
    rowIs: "reading",
    rowsAre: "readings",
    rows: [["Metres along", "Bedding dip / dip direction"], ...shale],
    report: "# Shale at the weir\n\nThe beds dip about 32° to the south-east.",
  },
  faults: {
    title: "21 of 28 faults dip steeply to the west",
    rowIs: "fault",
    rowsAre: "faults",
    rows: [["Remarks", "Strike", "Dip", "Day"], ...faults],
    report: "# Faults on the shore\n\nThe faults strike roughly north and most dip steeply to the west.",
  },
  cutting: {
    title: "Joints dip more steeply than the bedding",
    rowIs: "plane",
    rowsAre: "planes",
    rows: [["n", "DipDir", "Dip", "Type"], ...cutting],
    report: "# The cutting\n\nI measured 200 joints and 100 bedding planes. The joints dip more steeply than the bedding.",
  },
};
export const NOT_ROCK: Record<string, { rows: (string | number)[][]; report?: string }> = {
  reruns: {
    rows: [
      ["part", "old", "new"],
      ...["door", "hinge", "latch", "frame", "bolt", "pane", "sill", "lock"].map((k, i) => [k, `${2 + i}/49`, `${i % 3}/50`]),
    ],
    report: "# Which joint fails?\n\nI pulled every joint fifty times and counted the failures. The dip in failures came after the new glue.",
  },
  pickets: {
    rows: [["Year", "Strike", "Dip"], ...Array.from({ length: 12 }, (_, i) => [2008 + i, 40 + 31 * i, 1 + i])],
    report: "# Days lost to strikes\n\nEach strike brought a dip in sales.",
  },
  panels: {
    rows: [["Roof", "Inclination", "Bearing", "Output (kWh)"], ...Array.from({ length: 20 }, (_, i) => [`R${i}`, 10 + 2 * i, 90 + 9 * i, 900 + i])],
    report: "# Which roof is best for panels?\n\nOutput was highest on roofs that face south.",
  },
  sauces: {
    rows: [
      ["Dip", "Votes"],
      ["Salsa", 12],
      ["Hummus", 31],
      ["Guacamole", 22],
      ["Aioli", 9],
      ["Tzatziki", 14],
      ["Raita", 8],
    ],
    report: "# Best dip\n\nMost people liked hummus.",
  },
  slopes2: {
    rows: [["Site", "Dip"], ...Array.from({ length: 20 }, (_, i) => [i, 3 * i])],
    report: "# Dip along the beach\n\nThe beds dip more steeply inland.",
  },
  scores: {
    rows: [["Team", "Score"], ...Array.from({ length: 12 }, (_, i) => [`T${i}`, `${10 + i}/${20 + i}`])],
    report: "# Joints of beef\n\nThe joint that won scored 21/31.",
  },
  pressure: {
    rows: [["Patient", "BP"], ...Array.from({ length: 20 }, (_, i) => [`P${i}`, `${110 + i}/${70 + (i % 12)}`])],
    report: "# Blood pressure and sore joints\n\nPeople with sore joints had higher readings.",
  },
};
