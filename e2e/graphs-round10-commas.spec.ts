import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { figure } from "../components/graphs/draw/figure";
import { layout } from "../components/graphs/draw";
import { commas, fill } from "../components/graphs/draw/text";
import { is } from "./graphs";
import "../lib/graphs/forms/all";

/** Large amounts have their comma wherever they are said, and the numbers things go by don't. */
test("large amounts have their comma wherever they are said, and the numbers things go by don't", async () => {
  const base = {
    finding: "",
    acrossName: "",
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    strong: [] as string[],
    file: { table: "", form: "", x: "", y: [], by: "" },
  };
  type T = {
    kind: string;
    measure: string;
    head: string[];
    rows: string[][];
    rowIs: string;
    rowsAre: string;
    title: string;
    limit?: { value: string; name: string; on: string };
    note?: { text: string; on: string; at: string };
  };
  const T: [string, T][] = [
    [
      "steps",
      {
        kind: "list",
        measure: "Steps",
        head: ["Day", "Steps"],
        rows: [
          ["Monday", "18250"],
          ["Tuesday", "21400"],
          ["Wednesday", "16900"],
          ["Thursday", "20150"],
          ["Friday", "14700"],
        ],
        rowIs: "day",
        rowsAre: "days",
        limit: { value: "20000", name: "Target", on: "" },
        title: "Only Tuesday and Thursday passed 20000 steps",
        note: { text: "The most, 1400 over 20000", on: "Tuesday", at: "" },
      },
    ],
    [
      "name",
      {
        kind: "list",
        measure: "Steps",
        head: ["Day", "Steps"],
        rows: [
          ["Monday", "18250"],
          ["Tuesday", "21400"],
          ["Wednesday", "16900"],
          ["Thursday", "20150"],
          ["Friday", "14700"],
        ],
        rowIs: "day",
        rowsAre: "days",
        limit: { value: "20000", name: "20000 step target", on: "" },
        title: "Two of five days passed the step target",
      },
    ],
    [
      "pairs",
      {
        kind: "pairs",
        measure: "Visits",
        head: ["Page", "May", "June"],
        rows: [
          ["Home", "20350", "31200"],
          ["Shop", "12000", "19800"],
          ["Blog", "9400", "8900"],
        ],
        rowIs: "page",
        rowsAre: "pages",
        limit: { value: "25000", name: "Aim for June", on: "June" },
        title: "Only Home passed 25000 visits in June",
      },
    ],
    [
      "lines",
      {
        kind: "lines",
        measure: "Time, ms",
        head: ["List size, items", "Linear", "Binary"],
        rows: [
          ["1024", "13", "2"],
          ["16384", "208", "3"],
          ["65536", "844", "3"],
          ["262144", "3346", "4"],
        ],
        rowIs: "method",
        rowsAre: "methods",
        title: "Linear search slowed as lists grew and binary search didn't",
        note: { text: "", on: "", at: "" },
      },
    ],
    [
      "groups",
      {
        kind: "list",
        measure: "Time, ms",
        head: ["List size, items", "Time, ms"],
        rows: [
          ["1024", "13"],
          ["16384", "208"],
          ["65536", "844"],
          ["262144", "3346"],
        ],
        rowIs: "list size",
        rowsAre: "list sizes",
        title: "The largest list took longest",
      },
    ],
    [
      "batches",
      {
        kind: "list",
        measure: "Weight, g",
        head: ["Batch", "Weight, g"],
        rows: [
          ["120325", "498"],
          ["120326", "505"],
          ["120327", "471"],
        ],
        rowIs: "batch",
        rowsAre: "batches",
        title: "One batch came out light",
      },
    ],
  ];
  const plain = (h: string) =>
    h
      .replace(/<style[\s\S]*?<\/style>/g, " ")
      .replace(/<[^>]+>/g, "|")
      .replace(/&nbsp;|\u00a0/g, " ");
  for (const [id, t] of T) {
    const { paper } = await planOf([
        {
          name: "report.md",
          bytes: new TextEncoder().encode(
            `We wrote down every one.${t.limit ? ` The target was ${t.limit.value}.` : ""}\n\n${[t.head, t.head.map(() => "---"), ...t.rows].map((r) => `| ${r.join(" | ")} |`).join("\n")}`,
          ),
        },
      ]),
      turned = t.kind === "lines";
    const { head, rows: all, ...rest } = t,
      across = turned ? all.map((r) => r[0]!) : head.slice(1),
      rows = turned
        ? head.slice(1).map((name, j) => ({ name, values: all.map((r) => r[j + 1]!) }))
        : all.map((r) => ({ name: r[0]!, values: r.slice(1) })),
      g = graphOf(paper.m, paper, { ...base, ...rest, across, rows, acrossName: turned ? head[0]! : "" }).plain;
    if (!g) {
      is(`${id}: drawn`, false);
      continue;
    }
    const L = layout(g, 720, { id: "a" }),
      reads = L.hits.x
        .flatMap((_, i) => {
          const q = L.hits.read(i);
          return [q.title, ...q.rows.map((r) => r.text)];
        })
        .join(" | "),
      page = `${plain(figure(g, [340, 720], { id: "q" }).html)} ${plain(L.svg)} ${reads}`,
      bare = [...page.matchAll(/(?<![\d.,])\d{5,}/g)].map((m) => m[0]);
    if (id === "batches") is("batches: a batch keeps its number as it was given", page.includes("Batch 120325") && !page.includes("120,325"));
    else is(`${id}: no large amount without its comma`, bare.length === 0, bare.join(" "));
    if (/\d{5}/.test(t.title)) is(`${id}: the title too`, /\d\d,\d{3}/.test(fill(g.recipe.title, g.recipe)), fill(g.recipe.title, g.recipe));
  }
  const known = [{ value: 20000 }, { value: 2019 }, { value: 1250 }, { value: 120325 }];
  for (const [a, b] of [
    ["Over 20000 steps", "Over 20,000 steps"],
    ["Fell from 2019", "Fell from 2019"],
    ["Read from line_120325.csv", "Read from line_120325.csv"],
    ["Lot-20000 failed", "Lot-20000 failed"],
    ["MJD 60586", "MJD 60586"],
    ["1250 g on day 3", "1,250 g on day 3"],
    ["No event after c. 1250", "No event after c. 1250"],
    ["The tower has stood since 1250", "The tower has stood since 1250"],
    ["Read over 1250 g", "Read over 1,250 g"],
    ["20000.5 g", "20000.5 g"],
    ["20,000 already", "20,000 already"],
  ] as const)
    is(a, commas(a, known) === b, commas(a, known));
});
