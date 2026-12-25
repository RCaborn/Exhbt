/** Made-up processes for test/form-control.mts, tidy and messy. */
import type { Told } from "@/lib/graphs/forms/types";
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const norm = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()),
  fix = (v: number, d: number) => Number(v.toFixed(d)),
  day = (k: number, from = "2025-03-03") => new Date(Date.parse(from) + k * 864e5).toISOString().slice(0, 10);
export type Case = {
  name: string;
  file: string;
  rows: (string | number)[][];
  report: string;
  told: Partial<Told> & { title: string };
  edit?: { part: string; row: number; to: number };
};
const a = rng(5),
  b = rng(12),
  c = rng(23),
  d = rng(37),
  e = rng(41),
  f = rng(58),
  h = rng(66),
  k = rng(79);
export const CASES: Case[] = [
  {
    name: "jars",
    file: "jars.csv",
    rows: [["Batch", "Fill weight (g)"], ...Array.from({ length: 40 }, (_, i) => [i + 1, fix(i === 26 ? 347.4 : 340 + norm(a) * 1.5, 1)])],
    report:
      "# Filling jam jars\n\nWe weighed one jar from each of 40 batches and drew a control chart. Batch 27 was above the upper control limit: the sensor had been knocked. Every other batch stayed in.\n",
    edit: { part: "v", row: 26, to: 340.1 },
    told: { title: "One batch in 40 was overfilled, and the machine was knocked", measure: "Fill weight" },
  },
  {
    name: "bread",
    file: "loaves.csv",
    rows: [
      ["Sample", "Loaf 1", "Loaf 2", "Loaf 3", "Loaf 4", "Loaf 5"],
      ...Array.from({ length: 25 }, (_, i) => [i + 1, ...Array.from({ length: 5 }, () => fix(812 + (i >= 15 ? 7.5 : 0) + norm(b) * 5, 0))]),
    ],
    report:
      "# Loaves at the campus bakery\n\nEvery half hour we weighed five loaves and plotted the average on an x-bar chart. The weight in grams crept up over the last ten samples, a sign that the divider was wearing.\n",
    edit: { part: "v", row: 100, to: 700 },
    told: { title: "The loaves crept heavier as the divider wore", measure: "Average weight, g" },
  },
  {
    name: "till",
    file: "refunds.csv",
    rows: [
      ["Week starting", "Orders", "Returned"],
      ...Array.from({ length: 30 }, (_, i) => {
        const n = 180 + Math.round(b() * 160),
          p = i === 11 ? 0.17 : i === 12 ? 0.15 : 0.06;
        return [day(i * 7), n, Math.round(n * p + norm(c) * Math.sqrt(n * p * (1 - p)))];
      }),
    ],
    report:
      "# Parcels sent back\n\nWe charted the share of parcels returned each week on a p-chart. In two weeks in May the share went above the upper control limit, just after the size guide was taken down.\n",
    told: { title: "Returns jumped in the two weeks the size guide was down", measure: "Share of orders returned" },
  },
  {
    name: "ward",
    file: "falls.csv",
    rows: [
      ["Month", "Falls"],
      ...Array.from({ length: 24 }, (_, i) => [day(i * 30.44 + 1, "2023-01-01").slice(0, 7), Math.max(0, Math.round(9 + norm(d) * 2.6))]),
    ],
    report:
      "# Falls on one ward\n\nA control chart of falls each month. No month was outside the limits, so the rise in August that worried staff is ordinary variation.\n",
    told: { title: "August's rise in falls was within the usual range", measure: "Falls each month" },
  },
  {
    name: "nozzle",
    file: "coating.csv",
    rows: [
      ["Notes: gauge zeroed each morning", ""],
      ["Run no.", "Thickness (µm)"],
      ...Array.from({ length: 44 }, (_, i) => [i + 1, fix((i < 22 ? 63.5 : 60.1) + norm(e) * (i < 22 ? 1.9 : 0.8), 1)]),
    ],
    report:
      "# Coating thickness\n\nWe measured each of 44 runs and used an individuals chart. A new nozzle was fitted after run 22. The coating came back to the 60 µm it was meant to be and varied less.\n",
    told: { title: "The new nozzle brought the coating back to 60 µm", measure: "Coating thickness" },
  },
  {
    name: "queue",
    file: "calls.csv",
    rows: [
      ["phase", "date", "wait_mins"],
      ...Array.from({ length: 36 }, (_, i) => [
        i < 18 ? "One queue for all" : "A queue for each course",
        day(i),
        fix(Math.max(1, (i < 18 ? 14 : 8.4) + norm(f) * 1.8), 1),
      ]),
    ],
    report:
      "# Waiting at the student office\n\nWe timed the longest wait each day for 36 days and plotted a Shewhart chart, before and after the single queue was split by course.\n",
    edit: { part: "v", row: 20, to: 60 },
    told: { title: "Splitting the queue cut the longest wait to about 8 minutes", measure: "Longest wait, minutes" },
  },
  {
    name: "labs",
    file: "ph.csv",
    rows: [
      ["sample", "rep", "pH"],
      ...Array.from({ length: 20 }, (_, i) => [1, 2, 3].map((r) => [i + 1, r, fix((i === 7 ? 7.62 : 7.2) + norm(h) * 0.06, 2)])).flat(),
    ],
    report:
      "# Holding a fermenter at pH 7.2\n\nThree readings at each of 20 samples. The control chart had one special cause, at sample 8, when the acid pump airlocked.\n",
    told: { title: "The fermenter left its limits once, when the acid pump airlocked", measure: "pH" },
  },
  {
    name: "rolls",
    file: "cloth.csv",
    rows: [
      ["Roll", "Metres inspected", "Flaws"],
      ...Array.from({ length: 28 }, (_, i) => {
        const n = 40 + Math.round(k() * 50);
        return [`R${101 + i}`, n, i === 19 ? 16 : Math.max(0, Math.round(n * 0.07 + norm(k) * Math.sqrt(n * 0.07)))];
      }),
    ],
    report:
      "# Flaws in woven cloth\n\nFlaws were counted on 28 rolls of different lengths, so I used a u-chart of flaws per metre. Roll R120 was above the upper limit.\n",
    edit: { part: "v", row: 19, to: 4 },
    told: { title: "One roll in 28 had far more flaws than chance explains", measure: "Flaws per metre" },
  },
];
/** Tables that must not be offered: nobody speaks of limits, or there is nothing in order. */
export const NOT: { name: string; file: string; rows: (string | number)[][]; report: string }[] = [
  {
    name: "a plain logger",
    file: "temps.csv",
    rows: [["Day", "Temp"], ...Array.from({ length: 30 }, (_, i) => [i + 1, fix(12 + norm(a), 1)])],
    report: "# Greenhouse\n\nI read the temperature for 30 days.\n",
  },
  {
    name: "a control group",
    file: "plants.csv",
    rows: [["Plant", "Group", "Height"], ...Array.from({ length: 30 }, (_, i) => [i + 1, i % 2 ? "control" : "fed", fix(12 + norm(a), 1)])],
    report: "# Fertiliser\n\nPlants in the control group were shorter. Light was kept under control.\n",
  },
  {
    name: "six readings",
    file: "few.csv",
    rows: [["Batch", "Weight"], ...Array.from({ length: 6 }, (_, i) => [i + 1, 20 + i])],
    report: "# Six\n\nA control chart would need more than this.\n",
  },
];
