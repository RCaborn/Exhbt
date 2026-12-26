/** Files whose write-up fitted a line or a curve, and files that only sound as though it did. Made up for the tests of `curve`'s fits; none is a student's. */
import { material } from "./forms-kit";
import type { Material } from "@/lib/graphs/forms/types";
type R = (string | number)[][];
/** A wobble with no pattern in it, the same every run. */
const w = (k: number) => Math.sin(k * 12.9898) * 0.7 + Math.sin(k * 78.233) * 0.3,
  to = (v: number, dp: number) => Number(v.toFixed(dp));
const drug: R = [
  ["Time (h)", "Caffeine (mg/L)"],
  ...[0.5, 1, 2, 3, 4, 6, 8, 10, 12, 16].map((t, k) => [t, to(8.4 * Math.exp((-Math.LN2 * t) / 5.2) * (1 + 0.012 * w(k)), 2)]),
];
const speed: R = [
  ["trip", "speed_kmh", "fuel_l_per_100km"],
  ...Array.from({ length: 24 }, (_, k) => {
    const v = 40 + (k % 8) * 12;
    return [`T${k + 1}`, v, to(4.9 + 0.00062 * (v - 84) ** 2 + 0.03 * w(k + 3), 2)];
  }),
];
const leaf: R = [
  ["leaf", "light_umol", "co2_uptake"],
  ...["Shade", "Sun"].flatMap((g, a) =>
    [25, 50, 100, 200, 400, 800, 1200, 1600].flatMap((x, i) =>
      [0, 1].map((n) => [g, x, to(((a ? 24 : 11) * x) / ((a ? 380 : 120) + x) + 0.03 * w(i * 7 + n + a * 31), 2)]),
    ),
  ),
];
const flats: R = [
  ["flat", "walk_to_station_min", "rent_pcm"],
  ...Array.from({ length: 36 }, (_, k) => {
    const m = 2 + ((k * 7) % 27);
    return [`F${k + 1}`, m, k === 20 ? 2950 : Math.round(1240 - 12 * m + 14 * w(k + 11))];
  }),
];
const starch: R = [
  ["Temp (\u00b0C)", "Rate constant (per min)"],
  ...[10, 18, 26, 34, 42, 50].map((c, k) => [c, to(0.2 * Math.exp((-48200 / 8.314) * (1 / (c + 273.15) - 1 / 283.15)) * (1 + 0.008 * w(k)), 4)]),
];
const mass: R = [
  ["species", "body_mass_kg", "resting_power_w"],
  ...[
    ["Shrew", 0.01],
    ["Mouse", 0.025],
    ["Rat", 0.3],
    ["Rabbit", 2.4],
    ["Fox", 6],
    ["Dog", 18],
    ["Goat", 45],
    ["Pony", 210],
    ["Cow", 520],
  ].map(([n, m], k) => [n!, m!, to(3.4 * (m as number) ** 0.74 * (1 + 0.01 * w(k + 2)), 3)]),
];
const charge: R = [["Time (s)", "Voltage (V)"], ...Array.from({ length: 15 }, (_, k) => [k, to(9 * (1 - Math.exp(-k / 3.4)) + 0.03 * w(k), 2)])];
const tweeter: R = [
  ["Frequency (Hz)", "Input (V)", "Output (V)"],
  ...[100, 200, 400, 800, 1200, 1600, 2000, 2500, 3000, 4000, 6000, 10000, 20000].map((f, k) => {
    const r = f / 2620;
    return [f, 2, to(((2 * r) / Math.sqrt(1 + r * r)) * (1 + 0.004 * w(k)), 3)];
  }),
];
const shrimp: R = [
  ["salt_g_per_l", "hatched_pct"],
  ...[1, 2, 4, 8, 16, 32, 64, 128].flatMap((d, k) => [0, 1, 2].map((n) => [d, to(3 + 92 / (1 + (d / 14) ** 2) + 1.5 * w(k * 5 + n), 1)])),
];
const mugs: R = [
  ["Time (min)", "Steel (\u00b0C above room)", "China (\u00b0C above room)", "Flask (\u00b0C above room)"],
  ...[0, 5, 10, 15, 20, 30, 40, 50, 60].map((t, k) => [t, ...[14, 26, 88].map((h, g) => to(62 * 2 ** (-t / h) * (1 + 0.0005 * w(k + g * 9)), 2))]),
];
const cells: R = [
  ["Day", "Cells (thousand per ml)"],
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((d, k) => [d, to(5.2 * 2 ** (d / 1.6) * (1 + 0.006 * w(k)), 1)]),
];
export type Fit = { id: string; m: () => Promise<Material>; fam: string; title: string; says: string[] };
export const FITS: Fit[] = [
  {
    id: "caffeine",
    fam: "exp",
    title: "Caffeine in the blood halves every 5.2 hours",
    says: ["5.2 h", "halves it"],
    m: () =>
      material(
        "blood.csv",
        drug,
        "# How long does coffee last?\n\nI took ten samples after one strong coffee. I fitted an exponential decay to the readings. The half-life was 5.2 hours.",
      ),
  },
  {
    id: "speed",
    fam: "quad",
    title: "The van used least fuel at about 84 km/h",
    says: ["84 km/h", "the lowest point"],
    m: () =>
      material(
        "trips.csv",
        speed,
        "# The cheapest speed\n\nWe logged 24 trips. I fitted a quadratic curve to fuel use against speed. The minimum of the curve was at 84 km/h, where the van used 4.9 litres per 100 km.",
      ),
  },
  {
    id: "leaves",
    fam: "sat",
    title: "Sun leaves needed 380 units of light for half their top uptake",
    says: ["380", "120", "24", "11"],
    m: () =>
      material(
        "leaves.csv",
        leaf,
        "# Leaves in sun and shade\n\nI fitted a saturating curve (Michaelis-Menten) to each kind of leaf by non-linear least squares. Shade leaves had a maximum uptake of 11.0 and half-saturation at 120 \u00b5mol. Sun leaves had a maximum of 24.0 and half-saturation at 380 \u00b5mol.",
      ),
  },
  {
    id: "flats",
    fam: "straight",
    title: "Rent falls as the walk to the station grows",
    says: ["lower for every", "35 of 36 flats", "set aside"],
    m: () =>
      material(
        "flats.csv",
        flats,
        "# Rent and the walk to the station\n\nI fitted a straight line by least squares. Rent was about \u00a312 lower for every extra minute of walking. Flat F21 is a penthouse at \u00a32,950 so I left it out of the fit.",
      ),
  },
  {
    id: "starch",
    fam: "arr",
    title: "Breaking down starch has an activation energy of 48 kJ/mol",
    says: ["48.", "kJ/mol", "for every 10 \u00b0C"],
    m: () =>
      material(
        "starch.csv",
        starch,
        "# Heat and starch\n\nI made an Arrhenius plot of ln k against 1/T and fitted a straight line. The slope gave an activation energy of 48.3 kJ/mol.",
      ),
  },
  {
    id: "animals",
    fam: "power",
    title: "Resting power rises more slowly than body mass",
    says: ["exponent 0.74", "doubles"],
    m: () =>
      material(
        "animals.csv",
        mass,
        "# Big and small bodies\n\nI fitted a power law to the nine species on log-log axes. The exponent was 0.74, below 1.",
      ),
  },
  {
    id: "charge",
    fam: "rise",
    title: "The capacitor was 63% full after 3.4 seconds",
    says: ["3.4 s", "63%"],
    m: () =>
      material(
        "charge.csv",
        charge,
        "# Charging a capacitor\n\nI fitted an exponential rise to the voltage. The time constant was 3.4 s and the curve levelled off at 9.0 V.",
      ),
  },
  {
    id: "tweeter",
    fam: "filt",
    title: "The high-pass filter cuts off near where the design said",
    says: ["measured", "calculated", "3 dB down"],
    m: () =>
      material(
        "tweeter.csv",
        tweeter,
        "# A crossover for a tweeter\n\nI built a first-order high-pass filter with a calculated cut-off of 2650 Hz. The measured cut-off, where the gain is 3 dB down, was 2630 Hz.",
      ),
  },
  {
    id: "shrimp",
    fam: "sig",
    title: "Half the shrimp eggs failed to hatch at 13.9 g of salt",
    says: ["13.9 g/l", "half-way point"],
    m: () =>
      material(
        "shrimp.csv",
        shrimp,
        "# Salt and brine shrimp\n\nI fitted a four-parameter logistic curve to hatching against salt. The EC50 was 13.9 g per litre.",
      ),
  },
  {
    id: "mugs",
    fam: "exp",
    title: "The flask took far longer to lose half its heat",
    says: ["14 min", "26 min", "88 min", "To halve it", "past the last reading"],
    m: () =>
      material(
        "mugs.csv",
        mugs,
        "# Which mug keeps tea hot?\n\nI fitted an exponential decay to each mug. The half-life was 14 min for steel, 26 min for china and 88 min for the flask.",
      ),
  },
  {
    id: "cells",
    fam: "exp",
    title: "The algae doubled every 1.6 days",
    says: ["1.6 days", "thousand per ml", "doubles it", "twice", "4 times"],
    m: () => material("cells.csv", cells, "# Growing algae\n\nI fitted exponential growth to a week of counts. The doubling time was 1.6 days."),
  },
];
/** Nothing here fitted a curve that these readings give back, so no curve is drawn. */
export const NEAR: Record<string, () => Promise<Material>> = {
  "a half-life the readings don't give": () =>
    material("blood.csv", drug, "# How long does coffee last?\n\nI fitted an exponential decay to the readings. The half-life was 9.7 hours."),
  "a published exponent, not the project's": () =>
    material(
      "animals.csv",
      mass,
      "# Big and small bodies\n\nA textbook fits a power law with an exponent of 0.67 to mammals. We measured nine species and list them by size.",
    ),
  "a halving that nobody fitted": () =>
    material(
      "shop.csv",
      [["Month", "Umbrellas sold"], ...[1, 2, 3, 4, 5, 6, 7, 8].map((k) => [k, 420 - k * 31 + (k % 3) * 14])],
      "# Umbrellas\n\nSales halved between March and August. The best fit for the window display was the blue one.",
    ),
  "a correlation with no line": () =>
    material(
      "walks.csv",
      [["walker", "steps", "mood"], ...Array.from({ length: 30 }, (_, k) => [`W${k + 1}`, 3000 + ((k * 731) % 9000), 1 + ((k * 7) % 10)])],
      "# Steps and mood\n\nThirty people wore a counter for a week. Mood and steps had little to do with each other.",
    ),
  "a fitted kitchen": () =>
    material(
      "kitchens.csv",
      [["job", "area_m2", "cost"], ...Array.from({ length: 14 }, (_, k) => [`K${k + 1}`, 6 + k, 4000 + ((k * 977) % 5000)])],
      "# Fitted kitchens\n\nWe priced 14 fitted kitchens. The line of units along one wall was the cheapest, at \u00a34,000.",
    ),
  "a slope the readings don't give": () =>
    material(
      "flats.csv",
      flats,
      "# Rent and the walk to the station\n\nI fitted a straight line by least squares. Rent was about \u00a325 lower for every extra minute of walking.",
    ),
  "results of fits with no readings": () =>
    material(
      "fits.csv",
      [
        ["model", "half_life_h", "r2"],
        ["Decaf", 4.1, 0.98],
        ["Espresso", 5.3, 0.97],
        ["Tea", 4.9, 0.99],
      ],
      "# Half-lives\n\nI fitted an exponential to each drink. The half-life of espresso was 5.3 hours.",
    ),
};
