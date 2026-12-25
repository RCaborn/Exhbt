import { rowsOf, table, type Case } from "./kit";
const md = (...l: string[]) => l.join("\n"),
  none = { text: "", on: "", at: "" };
const wide = (id: string, why: string, corner: string, steps: string[], title: string, a: string, b: string, more: Partial<Case> = {}): Case => ({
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
      "Tea temperature in °C, read every five minutes. The paper cup cooled to 46 °C.",
    ),
  },
  answer: {
    finding: "The paper cup cooled to 46 °C",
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
  ...more,
});
const t = "Tea in the paper cup cooled to 46 °C in 20 minutes";
export default [
  wide("Y1", "Steps are bare numbers under a blank corner", "", ["0", "5", "10", "15", "20"], t, "0", "20"),
  wide("Y2", "The corner cell names the cups", "Cup", ["0", "5", "10", "15", "20"], t, "0", "20"),
  wide("Y3", "The corner says 'Cup / minutes'", "Cup / minutes", ["0", "5", "10", "15", "20"], t, "0", "20"),
  wide("Y4", "Headings are '0 min', '5 min'", "Cup", ["0 min", "5 min", "10 min", "15 min", "20 min"], t, "0 min", "20 min"),
  wide(
    "Y5",
    "Headings are 'Minute 0', 'Minute 5'",
    "Cup",
    ["Minute 0", "Minute 5", "Minute 10", "Minute 15", "Minute 20"],
    t,
    "Minute 0",
    "Minute 20",
  ),
  {
    ...wide("Y6", "A csv with the same", "Cup", ["0", "5", "10", "15", "20"], t, "0", "20"),
    files: {
      "README.md": md(
        "# Which cup keeps tea hot?",
        "",
        "Tea temperature in °C, read every five minutes. The paper cup cooled from 85 °C to 46 °C, the steel cup to 69 °C and the glass to 51 °C.",
      ),
      "tea.csv": "Cup,0,5,10,15,20\nPaper cup,85,71,60,52,46\nSteel cup,85,80,76,72,69\nGlass,85,74,65,57,51\n",
    },
  },
  {
    ...wide("Y7", "Long form, minutes as a column", "Cup", ["0", "5", "10", "15", "20"], t, "0", "20"),
    files: {
      "README.md": md(
        "# Which cup keeps tea hot?",
        "",
        "Tea temperature in °C, read every five minutes. The paper cup cooled from 85 °C to 46 °C, the steel cup to 69 °C and the glass to 51 °C.",
      ),
      "tea.csv":
        "Number of minutes since the tea was poured,Paper cup,Steel cup,Glass\n0,85,85,85\n5,71,80,74\n10,60,76,65\n15,52,72,57\n20,46,69,51\n",
    },
  },
] satisfies Case[];
