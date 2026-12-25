/** What the two r15-eye tests are tried on: one small made-up project, its plan, and the picture as asked, drawn by hand because asked.ts is another part's. */
import type { Checked } from "@/components/graphs/draw";
import type { EyePlan } from "@/lib/graphs/eye";
import { planOf } from "@/lib/graphs/graph5";

const file = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) });
const LIGHTS: [string, number[]][] = [
  ["Window", [11, 13, 12, 14, 10, 12]],
  ["Lamp", [17, 19, 18, 16, 20, 18]],
  ["Shade", [6, 8, 7, 9, 5, 7]],
];
export const REPORT = `# Light and the height of basil

I grew 18 trays of basil for five weeks, six under each light, and measured each tray's average height at the end.

| Light | Average height (cm) |
| --- | --- |
| Window | 12.0 |
| Lamp | 18.0 |
| Shade | 7.0 |

Basil under the lamp grew tallest, 18.0 cm against 12.0 cm by the window. The trays were all watered on the same days.
`;
/** The trays, and the week's temperature beside them, which the plan doesn't measure. */
const CSV = [
  "Tray,Light,Height (cm),Soil temperature (C)",
  ...LIGHTS.flatMap(([l, v], k) => v.map((h, i) => `T${k * 6 + i + 1},${l},${h},${18 + ((k + i) % 4)}`)),
].join("\n");
export const project = async () => (await planOf([file("report.md", REPORT), file("trays.csv", CSV)])).paper;
export const PLAN: EyePlan = {
  finding: "Basil under the lamp grew tallest.",
  proof: "The average height under each light.",
  kind: "bars",
  title: "Basil grew tallest under the lamp",
  measure: "Average height (cm)",
  across: [],
  acrossName: "",
  rows: [
    { name: "Window", values: ["12.0"] },
    { name: "Lamp", values: ["18.0"] },
    { name: "Shade", values: ["7.0"] },
  ],
  file: { table: "", x: "", y: [], by: "", how: "" },
  strong: ["Lamp"],
  note: { text: "", on: "", at: "" },
  oneIs: "one tray",
  tested: "",
};
/** The plan as asked: three averages, a row each. */
export const asked = (more: Partial<Checked["recipe"]> = {}): Checked =>
  ({
    recipe: {
      v: 1,
      form: "marks",
      table: "T1",
      y: ["y"],
      by: "x",
      names: { y: "Average height, cm", x: "Light", row: "light", rows: "lights" },
      title: PLAN.title,
      notes: [],
      minis: [],
      stated: [],
      facts: [],
      from: { kind: "typed" },
      ...more,
    },
    data: {
      rows: 3,
      cols: [
        { name: "y", type: "number", dp: 1, unit: "cm", v: [120, 180, 70] },
        { name: "x", type: "group", levels: ["Window", "Lamp", "Shade"], v: [0, 1, 2] },
      ],
    },
  }) as unknown as Checked;

/** A table of odds, each with the range it could be in, and how many children were asked. */
const ODDS = [
  "Food,Odds ratio,Lower 95% limit,Upper 95% limit,Children asked",
  "Nuts,2.4,1.5,3.8,120",
  "Eggs,1.9,1.2,3.0,131",
  "Milk,1.3,0.8,2.1,140",
  "Wheat,1.1,0.7,1.8,152",
  "Soya,0.9,0.5,1.6,163",
].join("\n");
export const odds = async () =>
  (
    await planOf([
      file(
        "report.md",
        "# Foods and eczema\n\nThe odds of eczema were highest with a nut allergy, 2.4 times the odds without one (95% confidence interval 1.5 to 3.8).\n",
      ),
      file("odds.csv", ODDS),
    ])
  ).paper;
/** A plan that measures one column of it, and names the picture that has every range. */
export const oddsPlan = (y: string, also: string[]): EyePlan => ({
  ...PLAN,
  title: "Nuts went with the highest odds of eczema",
  measure: y,
  rows: [],
  file: { table: "T1", x: "Food", y: [y], by: "", how: "" },
  strong: ["Nuts"],
  also,
});
