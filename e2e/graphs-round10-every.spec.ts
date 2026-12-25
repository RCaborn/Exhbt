import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { fill } from "../components/graphs/draw/text";
import { is } from "./graphs";

/** "Both", "each", "neither", "all three": a title that says so of every one stands where every one bears it out, and gives way where one doesn't. */
test("'Both', 'each', 'neither', 'all three'", async () => {
  const base = {
      finding: "",
      acrossName: "",
      rowIs: "",
      rowsAre: "",
      across: [] as string[],
      strong: [] as string[],
      limit: { value: "", name: "", on: "" },
      note: { text: "", on: "", at: "" },
      tested: "",
      file: { table: "", form: "", x: "", y: [], by: "" },
    },
    file = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) });
  const md = (head: string[], rows: string[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
  type T = { kind: string; measure: string; head: string[]; rows: string[][]; rowIs: string; rowsAre: string; more?: object; prose: string };
  const DESK: T = {
    kind: "pairs",
    measure: "Median wait, minutes",
    head: ["Desk", "Before", "After"],
    rows: [
      ["Front desk", "14", "9"],
      ["Side desk", "11", "8"],
    ],
    rowIs: "desk",
    rowsAre: "desks",
    prose: "We timed the queue at two desks before and after the new rota.",
  };
  const FOUR: T = {
    kind: "pairs",
    measure: "Median queue, minutes",
    head: ["Place", "Before", "After"],
    rows: [
      ["Front desk", "14", "9"],
      ["Side desk", "11", "8"],
      ["Phone line", "6", "9"],
      ["Web chat", "4", "7"],
    ],
    rowIs: "place",
    rowsAre: "places",
    prose: "We timed the queue at four places before and after the new rota.",
  };
  const SITE: T = {
    kind: "pairs",
    measure: "Visitors a day",
    head: ["Site", "2023", "2024"],
    rows: [
      ["Museum", "310", "360"],
      ["Library", "420", "455"],
      ["Theatre", "280", "240"],
    ],
    rowIs: "site",
    rowsAre: "sites",
    prose: "Three sites counted their visitors in two years.",
  };
  const WARD: T = {
    kind: "pairs",
    measure: "Falls a month",
    head: ["Ward", "Before", "After"],
    rows: [
      ["Ash", "12", "7"],
      ["Beech", "9", "6"],
      ["Cedar", "15", "8"],
    ],
    rowIs: "ward",
    rowsAre: "wards",
    prose: "Three wards tried the new checks.",
  };
  const LAMP: T = {
    kind: "list",
    measure: "Height, cm",
    head: ["Lamp", "Height, cm"],
    rows: [
      ["Red", "24"],
      ["Blue", "31"],
      ["White", "28"],
    ],
    rowIs: "lamp",
    rowsAre: "lamps",
    more: { limit: { value: "22", name: "Height without a lamp", on: "" } },
    prose: "Seedlings grew under three lamps. Without a lamp they reached 22 cm.",
  };
  const LINE: T = {
    kind: "lines",
    measure: "Members",
    head: ["Year", "Rowing", "Chess"],
    rows: [
      ["2020", "40", "22"],
      ["2021", "46", "25"],
      ["2022", "51", "31"],
      ["2023", "58", "36"],
    ],
    rowIs: "club",
    rowsAre: "clubs",
    prose: "Two clubs counted their members each year.",
  };
  async function why(t: T, title: string): Promise<{ fault: string; shown: string }> {
    const { paper } = await planOf([file("report.md", `${t.prose}\n\n${md(t.head, t.rows)}`)]),
      turned = t.kind === "lines",
      across = turned ? t.rows.map((r) => r[0]!) : t.head.slice(1),
      rows = turned
        ? t.head.slice(1).map((n, j) => ({ name: n, values: t.rows.map((r) => r[j + 1]!) }))
        : t.rows.map((r) => ({ name: r[0]!, values: r.slice(1) }));
    const d = graphOf(paper.m, paper, {
        ...base,
        kind: t.kind,
        measure: t.measure,
        across,
        acrossName: turned ? t.head[0]! : "",
        rows,
        rowIs: t.rowIs,
        rowsAre: t.rowsAre,
        title,
        ...t.more,
      }),
      g = d.plain;
    return { fault: g ? "" : "no graph", shown: g ? fill(g.recipe.title, g.recipe).replace(/\u00a0/g, " ") : "" };
  }
  const TRUE: [T, string][] = [
    [FOUR, "Queues fell at both desks"],
    [FOUR, "Both desks got quicker"],
    [FOUR, "Neither desk got slower"],
    [DESK, "Queues fell at both desks"],
    [DESK, "Both desks got quicker"],
    [WARD, "Falls dropped on all three wards"],
    [WARD, "Each ward had fewer falls after the checks"],
    [WARD, "Every ward had fewer falls"],
    [LAMP, "All three lamps beat no lamp"],
    [LINE, "Both clubs grew every year"],
    [LINE, "Neither club lost members"],
    [DESK, "Neither desk got slower"],
    [WARD, "None of the three wards had more falls"],
    [LINE, "Each club gained members"],
    [SITE, "Two of the three sites gained visitors"],
  ];
  const FALSE: [T, string][] = [
    [FOUR, "Queues grew at both desks"],
    [FOUR, "Queues fell at all four places"],
    [FOUR, "Neither desk got quicker"],
    [SITE, "Visitors rose at all three sites"],
    [SITE, "Every site gained visitors"],
    [SITE, "Each site had more visitors in 2024"],
    [DESK, "Queues grew at both desks"],
    [DESK, "Both desks got slower"],
    [WARD, "Each ward had more falls after the checks"],
    [SITE, "None of the three sites lost visitors"],
    [LINE, "Both clubs shrank"],
    [LINE, "Neither club grew"],
    [DESK, "Neither desk got quicker"],
    [WARD, "All three wards had more falls"],
    [LAMP, "All three lamps fell short of no lamp"],
  ];
  for (const [t, title] of TRUE) {
    const q = await why(t, title);
    is(`true: "${title}"`, q.shown === title, q.shown || q.fault);
  }
  for (const [t, title] of FALSE) {
    const q = await why(t, title);
    is(`false: "${title}"`, q.shown !== title, q.shown || q.fault);
  }
});
