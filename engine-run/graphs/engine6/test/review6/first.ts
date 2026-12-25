import { rowsOf, table, type Case } from "./kit";
import { csv, readings } from "./gen";
const md = (...l: string[]) => l.join("\n"),
  none = { text: "", on: "", at: "" },
  mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const home = [...readings(24, 21, 5, 2, 71), 412.5],
  away = readings(25, 26, 5, 2, 72);
const york = readings(160, 64, 18, 0, 73),
  leeds = readings(160, 60, 18, 0, 74),
  hull = readings(160, 121, 18, 0, 75),
  derby = readings(160, 38, 9, 0, 76),
  shops: [string, number[]][] = [
    ["York", york],
    ["Leeds", leeds],
    ["Hull", hull],
    ["Derby", derby],
  ];
const few: [string, number[]][] = [
  ["Old label", readings(210, 6.1, 1.9, 0, 77)],
  ["New label", readings(210, 6.4, 1.9, 0, 78)],
];
export default [
  {
    id: "T1",
    rule: "which picture comes first",
    why: "One wild reading among fifty stretches the scale until the gap can't be seen",
    files: {
      "README.md": md(
        "# Do students who live away spend more on food?",
        "",
        table(
          "Lives | Average week's food (£) | Median (£)",
          `At home | ${mean(home).toFixed(2)} | ${[...home].sort((a, b) => a - b)[12]!.toFixed(2)}`,
          `Away | ${mean(away).toFixed(2)} | ${[...away].sort((a, b) => a - b)[12]!.toFixed(2)}`,
        ),
        "",
        "I used the median because one student at home had paid for a party. Students who live away spent more.",
      ),
      "food.csv": csv("student,lives,week_food_gbp", [
        ...home.map((v, i) => [`H${i + 1}`, "At home", v]),
        ...away.map((v, i) => [`A${i + 1}`, "Away", v]),
      ]),
    },
    answer: {
      finding: "Students who live away spent more",
      kind: "dots",
      measure: "Median week's food, £",
      across: [],
      rows: rowsOf(`At home | ${[...home].sort((a, b) => a - b)[12]!.toFixed(2)}`, `Away | ${[...away].sort((a, b) => a - b)[12]!.toFixed(2)}`),
      rowIs: "group",
      rowsAre: "groups",
      strong: ["Away"],
      title: "Students who live away spent more on food",
      note: none,
      tested: "25 students in each group",
    },
  },
  {
    id: "T2",
    rule: "which picture comes first",
    why: "The title is about two close rows out of four, and the other two are far off",
    files: {
      "README.md": md(
        "# Which depot delivers fastest?",
        "",
        table("Depot | Average delivery (min)", ...shops.map(([n, v]) => `${n} | ${mean(v).toFixed(0)}`)),
        "",
        "Leeds was four minutes quicker than York.",
      ),
      "deliveries.csv": csv(
        "depot,minutes",
        shops.flatMap(([n, v]) => v.map((x) => [n, x])),
      ),
    },
    answer: {
      finding: "Leeds was four minutes quicker than York",
      kind: "dots",
      measure: "Average delivery, minutes",
      across: [],
      rows: rowsOf(...shops.map(([n, v]) => `${n} | ${mean(v).toFixed(0)}`)),
      rowIs: "depot",
      rowsAre: "depots",
      strong: ["Leeds", "York"],
      title: "Leeds delivered four minutes faster than York",
      note: none,
      tested: "160 deliveries from each depot",
    },
  },
  {
    id: "T3",
    rule: "which picture comes first",
    why: "A gap of a sixth of the spread among 420 whole marks",
    files: {
      "README.md": md(
        "# Does a new label make the drink seem sweeter?",
        "",
        table("Label | Average sweetness out of 10", ...few.map(([n, v]) => `${n} | ${mean(v).toFixed(1)}`)),
        "",
        "Tasters rated the new label slightly sweeter.",
      ),
      "tasting.csv": csv(
        "label,sweetness",
        few.flatMap(([n, v]) => v.map((x) => [n, x])),
      ),
    },
    answer: {
      finding: "The new label was rated 6.4 and the old 6.1",
      kind: "dots",
      measure: "Average sweetness out of 10",
      across: [],
      rows: rowsOf(...few.map(([n, v]) => `${n} | ${mean(v).toFixed(1)}`)),
      rowIs: "label",
      rowsAre: "labels",
      strong: ["New label"],
      title: "The new label tasted slightly sweeter",
      note: none,
      tested: "210 tasters for each label",
    },
  },
] satisfies Case[];
