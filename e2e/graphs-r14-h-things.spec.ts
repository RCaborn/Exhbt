import { test } from "@playwright/test";
import { formOf } from "../lib/graphs/forms/all";
import { countedAs } from "../lib/graphs/forms/things";
import { material, type Rows } from "./fixtures/graphs/cases/r14-h-kit";
import { is } from "./graphs";

test("r14-h-things", async () => {
  /* A line joins what has an order in time, distance, depth or dose. Thirty people put in order are thirty loose dots. */
  const n = [2, -1, 3, 0, -2, 1, 2, -3];
  const list = (heads: string[], k: number, f: (i: number) => (string | number)[]): Rows => [heads, ...Array.from({ length: k }, (_, i) => f(i))];
  const curves = async (what: string, rows: Rows, report: string) => {
    const m = await material(`${what}.csv`, rows, report);
    return { m, o: m.tables.flatMap((t) => formOf("curve")!.offers(t, m)) };
  };
  const people: [string, Rows, string][] = [
    [
      "rowers by time",
      list(["Rower", "Completion time (s)", "Height (cm)"], 24, (i) => [`R${i + 1}`, 380 + i * 3.1, 196 - i * 0.7 + n[i % 8]! * 0.3]),
      "# Do taller rowers go faster?\n\nTaller rowers had a shorter completion time over 2 km.",
    ],
    [
      "sunflowers",
      list(["Stem length (cm)", "Leaves"], 26, (i) => [30 + i * 2.2, Math.round(8 + i * 0.5 + n[i % 8]! * 0.2)]),
      "# Do long stems carry more leaves?\n\nI measured 26 garden plants and sorted them by stem length. Leaves went up with stem length.",
    ],
    [
      "cafes by distance",
      list(["Distance from station (m)", "Rent (£)"], 20, (i) => [50 + i * 40, 3000 - i * 80 + n[i % 8]! * 12]),
      "# Is rent lower further out?\n\nI rang 20 independent cafes and asked what rent they pay. Rent fell with distance from the station.",
    ],
    [
      "students by hours",
      list(["Volume of notes (pages)", "Mark (%)"], 30, (i) => [4 + i * 2, 45 + i * 1.3 + n[i % 8]! * 0.4]),
      "# Do more notes mean a better mark?\n\nThirty second-year students counted their pages. The mark rose with the volume of notes.",
    ],
  ];
  for (const [what, rows, report] of people) {
    const { o } = await curves(what, rows, report);
    is(`${what}: no line joins them`, !o.some((q) => q.set?.kind === "line"), JSON.stringify(o));
  }
  const lines: [string, Rows, string][] = [
    [
      "titration",
      list(["Volume added (ml)", "pH"], 26, (i) => [i, Number((3 + 8 / (1 + Math.exp(-(i - 13)))).toFixed(2))]),
      "# Vinegar and soda\n\nThe pH rose slowly, then jumped near 13 ml.",
    ],
    [
      "spring",
      list(["Extension (mm)", "Load (N)"], 20, (i) => [i * 2, Number((i * 1.9 + n[i % 8]! * 0.05).toFixed(2))]),
      "# A spring from a pen\n\nLoad rose with extension. Six people took turns to read the scale.",
    ],
    [
      "slope",
      list(["Distance along path (m)", "Soil moisture (%)"], 22, (i) => [i * 5, Number((40 - i * 1.1 + n[i % 8]! * 0.2).toFixed(1))]),
      "# Drier uphill\n\nSoil moisture fell with distance along the path. There are 40 houses at the foot of it.",
    ],
    [
      "one person's pulse",
      list(["Time (min)", "Pulse (bpm)"], 24, (i) => [i, Math.round(150 * Math.exp(-i / 14) + 60)]),
      "# Getting my breath back\n\nI measured my pulse for 24 minutes after a run. Pulse fell with time.",
    ],
  ];
  for (const [what, rows, report] of lines) {
    const { o } = await curves(what, rows, report);
    is(
      `${what}: keeps its line`,
      o.some((q) => q.set?.kind === "line"),
      JSON.stringify(o),
    );
  }
  const { m } = await curves("count", people[1]![1], "# x\n\nThere were 26 readings from 3 plants, 126 plants in all, and 26 days of plants.");
  is("26 readings of three plants are no 26 plants", !countedAs(26, m));
});
