import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { subjectOf, wentPast } from "../lib/graphs/gates";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { readAll } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";

/** What holds for every form: equal rows are no picture, the marked point is the title's, the subject is dark, and a number for a group gives way to its name. */
test("what holds for every form", async () => {
  type Row = (string | number)[];
  type Said = {
    title: string;
    kind: string;
    measure: string;
    across: string[];
    rows: Row[];
    rowIs: string;
    acrossName?: string;
    limit?: [string, string];
    strong?: string[];
  };
  const answer = (s: Said) => ({
    finding: s.title,
    kind: s.kind,
    measure: s.measure,
    across: s.across,
    acrossName: s.acrossName ?? "",
    rows: s.rows.map(([name, ...v]) => ({ name: String(name), values: v.map(String) })),
    rowIs: s.rowIs,
    rowsAre: `${s.rowIs}s`,
    strong: s.strong ?? [],
    limit: s.limit ? { value: s.limit[0], name: s.limit[1], on: "values" } : { value: "", name: "", on: "" },
    title: s.title,
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "" },
  });
  async function go(s: Said, extra = "") {
    const heads: Row = [s.kind === "lines" ? (s.acrossName ?? "Step") : s.rowIs, ...(s.kind === "lines" ? s.rows.map((r) => r[0]!) : s.across)],
      body: Row[] = s.kind === "lines" ? s.across.map((a, i) => [a, ...s.rows.map((r) => r[i + 1]!)]) : s.rows,
      files = [
        csv("data.csv", [heads, ...body]),
        file("report.md", `# Report\n\n${s.title}. ${s.limit ? `The ${s.limit[1]} is ${s.limit[0]}. ` : ""}${extra}`),
      ],
      { paper } = await planOf(files);
    return graphOf(paper.m, paper, answer(s));
  }

  /* 1. The subject of the sentence is the dark one. */
  const YES: [string, [string, string], number][] = [
    ["Clay held more water than sand in all six pots", ["Sand", "Clay"], 1],
    ["Trams beat buses on every route into town", ["Buses", "Trams"], 1],
    ["Unlike sand, clay stayed wet for a week", ["Sand", "Clay"], 1],
    ["Night staff walked twice as far as day staff", ["Day staff", "Night staff"], 1],
    ["Compared with oak, pine burned out sooner", ["Oak", "Pine"], 1],
  ];
  for (const [t, n, k] of YES) is(`subject of "${t}"`, subjectOf(t, n) === k, String(subjectOf(t, n)));
  const NEITHER: [string, [string, string]][] = [
    ["Clay and sand both dried within a week", ["Sand", "Clay"]],
    ["More people chose tea or coffee", ["Tea", "Coffee"]],
    ["Clay held the most water", ["Sand", "Clay"]],
    ["Marks rose from March to June", ["March", "June"]],
    ["Both trams and buses ran late", ["Buses", "Trams"]],
  ];
  for (const [t, n] of NEITHER) is(`nobody in "${t}"`, subjectOf(t, n) === null, String(subjectOf(t, n)));

  /* 2. A line and its level. */
  const line = (title: string, vals: number[], limit: [string, string], o: Partial<Said> = {}): Said => ({
    title,
    kind: "lines",
    measure: "Level",
    across: vals.map((_, i) => String(i + 1)),
    acrossName: "Hour",
    rows: [["Level", ...vals]],
    rowIs: "line",
    limit,
    strong: ["Level"],
    ...o,
  });
  const LEVELS: [Said, string][] = [
    [line("The bridge deck swayed past its comfort limit", [0, 6, 14, 21, 27, 22, 13, 5, 0], ["20", "comfort limit"], { measure: "Sway, mm" }), "27"],
    [
      line("Noise at the stage went over the licence level", [70, 84, 91, 99, 103, 96, 88, 71], ["95", "licence level"], { measure: "Noise, dB" }),
      "103",
    ],
    [line("Oxygen in the tank fell below the safe level", [9, 8, 6, 4, 3, 5, 7, 8], ["4.5", "safe level"], { measure: "Oxygen, mg/l" }), "3"],
    [line("The river reached its flood level in the third hour", [1, 2, 5, 7, 9, 6, 3, 1], ["4", "flood level"], { measure: "River, m" }), "5"],
  ];
  const bigOf = (g: { recipe: { mark?: string; facts: { id: string; text: string }[] } }) =>
    g.recipe.facts.find((f) => f.id === g.recipe.mark)?.text ?? "";
  for (const [s, want] of LEVELS) {
    const d = await go(s),
      g = d.plain;
    is(`"${s.title}" is drawn`, !!g, d.misses.map((m) => m.what).join("; "));
    if (!g) continue;
    is(`"${s.title}" marks ${want}`, bigOf(g).startsWith(want), bigOf(g));
    is(`"${s.title}" keeps its title`, fill(g.recipe.title, g.recipe) === s.title, fill(g.recipe.title, g.recipe));
    const h = figure(g, [720], { id: "v" }).html;
    is(`"${s.title}" prints it`, new RegExp(`>${want}\\b`).test(h));
  }
  {
    const s = line("Noise at the stage never went over the licence level", [70, 84, 91, 90, 88, 86, 80, 71], ["95", "licence level"]),
      g = (await go(s)).plain;
    is("a level that was never reached moves nothing", !!g && !bigOf(g).startsWith("91"), g && bigOf(g));
    const e = (await go(line("The tank ended the day at 8 after its dip", [9, 8, 6, 4, 3, 5, 7, 8], ["5", "safe level"]))).plain;
    is("a title about the end keeps the end", !e || bigOf(e).startsWith("8") || bigOf(e) === "", e && bigOf(e));
    const o = (await go(line("Noise rose through the evening", [70, 84, 91, 99, 103], ["95", "licence level"]))).plain;
    is("a title with no word of the level is left alone", !!o);
    const two = (
      await go(
        line("Hall noise went over the licence level", [1, 2], ["95", "licence level"], {
          across: ["1", "2", "3", "4", "5"],
          rows: [
            ["Hall", 70, 98, 104, 90, 80],
            ["Yard", 60, 61, 63, 62, 60],
          ],
          strong: ["Hall"],
        }),
      )
    ).plain;
    is("of two lines only the one that is named is marked", !two || !/^6/.test(bigOf(two)), two && bigOf(two));
  }

  /* The point past the level is the large one, and neither the start nor the end of the line is. */
  {
    const vals = [9.3, 8.7, 7.9, 6.1, 4.2, 3.4, 4.6, 6.6, 7.5],
      big = async (title: string) => {
        const g = (await go(line(title, vals, ["5", "what the fish need"], { measure: "Oxygen, mg/l", strong: [] }))).plain;
        if (!g) return "not drawn";
        return [...figure(g, [720], { id: "v" }).html.matchAll(/<text[^>]*class="[^"]*\bgx-f\b[^"]*"[^>]*>([\d.]+)/g)].map((m) => m[1]).join();
      },
      past = await big("Oxygen in the tank fell below what the fish need"),
      whole = await big("Oxygen in the tank fell and came back over the day");
    is("the point past the level is the only large number", past === "3.4", past);
    is("a title about the whole day keeps its two ends", whole === "9.3,7.5", whole);
  }
  is("over the year passes nothing", !wentPast("Rent rose over the year") && !wentPast("Damp fell over the last three winters"));
  is("over the limit passes it", wentPast("Rent went over the limit in the last year") && !wentPast("Rent never went over the limit"));

  /* 3. Rows that are all equal. */
  const bars = (title: string, vals: number[], names: string[]): Said => ({
    title,
    kind: "dots",
    measure: "Plants found",
    across: ["Plants found"],
    rows: names.map((n, i) => [n, vals[i]!]),
    rowIs: "site",
  });
  for (const s of [
    bars("Only a few plants grew at all three sites", [48, 48, 48], ["Marsh", "Dune", "Heath"]),
    bars("Every ward had its own pattern of falls", [12, 12], ["North ward", "South ward"]),
    bars("A core of words is shared by four papers", [310, 310, 310, 310], ["Mail", "Post", "Echo", "Star"]),
    bars("One error turned up in every build", [1, 1, 1, 1, 1], ["Build A", "Build B", "Build C", "Build D", "Build E"]),
  ]) {
    const d = await go(s);
    is(`"${s.title}": equal rows are no picture`, !d.plain && !d.every, d.plain && fill(d.plain.recipe.title, d.plain.recipe));
  }
  for (const s of [
    bars("The marsh had the most plants", [52, 48, 48], ["Marsh", "Dune", "Heath"]),
    bars("North ward had one more fall than south", [13, 12], ["North ward", "South ward"]),
    {
      ...bars("Both clubs grew by the same amount", [0], [""]),
      kind: "pairs",
      across: ["2022", "2024"],
      rows: [
        ["Chess", 20, 30],
        ["Choir", 20, 30],
      ],
      rowIs: "club",
      measure: "Members",
    } as Said,
    bars("Star used the word most", [310, 310, 310, 311], ["Mail", "Post", "Echo", "Star"]),
  ])
    is(`"${s.title}" is drawn`, !!(await go(s)).plain);

  /* 4. A number for a group, named by its count. */
  const people = (n: number[], more: Row = []): Row[] => [
    ["Person", "Cond", "Score", ...more],
    ...n.flatMap((k, c) => Array.from({ length: k }, (_, i) => [`x${c}${i}`, c + 1, 3 + ((i * 7 + c) % 5)] as Row)),
  ];
  const named = async (rows: Row[], text: string) =>
    (await readAll([csv("scores.csv", rows), file("report.md", `# A test\n\n${text}`)])).tables[0]!.cols[1]!.levels!.join("|");
  const COUNTS: [number[], string, string][] = [
    [[31, 28], "After checks 59 were left (31 quiet room, 28 loud room). The mean score differed.", "Quiet room|Loud room"],
    [[24, 19, 22], "I kept 24 red light, 19 blue light and 22 white light. Scores were close.", "Red light|Blue light|White light"],
    [[40, 37], "The final sample was 40 paper form, 37 online form.", "Paper form|Online form"],
    [[16, 21], "There were 37 pots: 16 peat mix and 21 bark mix.", "Peat mix|Bark mix"],
  ];
  for (const [n, text, want] of COUNTS)
    is(`"${text.slice(0, 40)}" names the groups`, (await named(people(n), text)) === want, await named(people(n), text));
  const LEFT: [string, number[], string][] = [
    ["two groups of one size", [30, 30], "After checks 60 were left (30 quiet room, 30 loud room)."],
    ["counts of people only", [31, 28], "There were 31 women and 28 men who answered."],
    ["a count that isn't the file's", [31, 28], "After checks 59 were left (33 quiet room, 26 loud room)."],
    ["one group of two", [31, 28], "Of these, 31 quiet room answers were timed."],
  ];
  for (const [k, n, text] of LEFT)
    is(`${k}: the codes stay`, !/quiet|loud|women|\bmen\b/i.test(await named(people(n), text)), await named(people(n), text));
});
