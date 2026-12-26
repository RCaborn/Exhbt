import { rowsOf, table, type Case } from "./kit";
const md = (...l: string[]) => l.join("\n"),
  none = { text: "", on: "", at: "" };
const wide = (id: string, why: string, corner: string, steps: string[], title: string, a: string, b: string): Case => ({
  id,
  rule: "older: the name of the bottom scale",
  why,
  files: {
    "README.md": md(
      "# Which cup keeps tea hot?",
      "",
      table(
        `${corner} | ${steps.join(" | ")}`,
        "Paper cup | 85 | 71 | 60 | 52 | 46",
        "Steel cup | 85 | 80 | 76 | 72 | 69",
        "Glass | 85 | 74 | 65 | 57 | 51",
      ),
      "",
      "Tea temperature in °C, read every five minutes. The paper cup lost the most heat.",
    ),
  },
  answer: {
    finding: "The paper cup lost the most heat",
    kind: "pairs",
    measure: "Tea temperature (°C)",
    across: [a, b],
    rows: rowsOf("Paper cup | 85 | 46", "Steel cup | 85 | 69", "Glass | 85 | 51"),
    rowIs: "cup",
    rowsAre: "cups",
    strong: ["Paper cup"],
    title,
    note: none,
    tested: "One cup of each, read every five minutes",
  },
});
export default [
  wide(
    "X1",
    "Steps are bare numbers under a blank corner",
    "",
    ["0", "5", "10", "15", "20"],
    "The paper cup lost the most heat in 20 minutes",
    "0",
    "20",
  ),
  wide("X2", "The corner cell names the cups", "Cup", ["0", "5", "10", "15", "20"], "The paper cup lost the most heat in 20 minutes", "0", "20"),
  wide(
    "X3",
    "The corner says 'Cup / minutes'",
    "Cup \\ minutes",
    ["0", "5", "10", "15", "20"],
    "The paper cup lost the most heat in 20 minutes",
    "0",
    "20",
  ),
  wide(
    "X4",
    "Headings are '0 min', '5 min'",
    "Cup",
    ["0 min", "5 min", "10 min", "15 min", "20 min"],
    "The paper cup lost the most heat in 20 minutes",
    "0 min",
    "20 min",
  ),
  wide("X5", "Headings are years", "", ["2019", "2020", "2021", "2022", "2023"], "The paper cup lost the most between 2019 and 2023", "2019", "2023"),
] satisfies Case[];
