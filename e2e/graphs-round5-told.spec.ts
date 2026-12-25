import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { LASTS, nullWords } from "../lib/graphs/text";
import { is } from "./graphs";
import { rng } from "./fixtures/graphs/cases/round5-random";

/**
 * The finding, said over the rows and said again over every reading. A number in a title stays the number it was, a
 * length of time isn't a claim about each thing, and what every reading denies comes second. A timeline can be read
 * without seeing it. Made-up projects, none of them among the 48.
 */
test("what is left out is told", async () => {
  const T = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) }),
    r = (l: (string | number)[][]) => l.map(([name, ...values]) => ({ name: String(name), values: values.map(String) })),
    words = (g?: Checked) => (g ? fill(g.recipe.title, g.recipe) : "");
  const BASE = {
    finding: "",
    kind: "dots",
    measure: "",
    across: [] as string[],
    acrossName: "",
    rows: [] as unknown[],
    rowIs: "",
    rowsAre: "",
    strong: [] as string[],
    limit: { value: "", name: "", on: "" },
    title: "",
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [] as string[], by: "", groups: [], mark: "" },
  };
  const go = async (files: ReturnType<typeof T>[], a: Partial<typeof BASE>) => {
    const { paper } = await planOf(files);
    return graphOf(paper.m, paper, { ...BASE, ...a });
  };

  /* ---------------- counts behind shares: the 7 of a title isn't the 7 people of a row ---------------- */
  {
    const got: [string, number, number][] = [
        ["None", 9, 40],
        ["Up to 5", 7, 25],
        ["6 to 10", 13, 27],
        ["Over 10", 15, 20],
      ],
      lines: string[] = [];
    let n = 0;
    for (const [band, yes, of] of got) for (let i = 0; i < of; i++) lines.push(`${++n},${band},${i < yes ? "Under 7 minutes" : "7 minutes or more"}`);
    const files = [
      T("breaks.csv", `person,clubs a week,lunch\n${lines.join("\n")}\n`),
      T(
        "report.md",
        `# Lunch and clubs\n\nI asked 112 pupils how many clubs they go to and how long they take over lunch.\n\n| Clubs a week | Under 7 minutes | Pupils |\n|---|---|---|\n${got.map((l) => `| ${l.join(" | ")} |`).join("\n")}\n`,
      ),
    ];
    const a = {
      kind: "shares",
      measure: "Pupils who eat lunch in under 7 minutes",
      across: ["Under 7 minutes", "Pupils"],
      rows: r(got),
      rowIs: "clubs a week",
      rowsAre: "clubs a week",
      strong: ["Over 10"],
    };
    for (const [title, want] of [
      ["Pupils in over 10 clubs were likeliest to eat in under 7 minutes", ""],
      ["Quick lunches rose with clubs: 15 of 20, up from 9 of 40", ""],
      ["Quick lunches rose with clubs: 15 of 20, up from 9", ""],
    ] as const) {
      const d = await go(files, { ...a, title });
      is(`"${title}": every pupil is drawn`, !!d.every && d.every.recipe.form === "shares", JSON.stringify(d.misses));
      is(
        `"${title}": and the title is the one that was given, on every picture there is`,
        words(d.every) === title && (!d.plain || words(d.plain) === title) && !want,
        `${words(d.every)} | ${words(d.plain)}`,
      );
    }
  }

  /* ---------------- lengths of time, and claims about each ---------------- */
  for (const [s, left] of [
    ["repeats every 5.37 days", false],
    ["for all 80 hours", false],
    ["all six weeks", false],
    ["rose every day", false],
    ["not one at all", false],
    ["{F1} up on every {S2} \u00b0C", false],
    ["all 12 plants grew", true],
    ["every plant grew", true],
    ["all four of them", true],
    ["each jar lost water", true],
    ["all grew", true],
    ["all six wells", true],
    ["every one of the 9", true],
  ] as const)
    is(
      `"${s}": ${left ? "said of each thing" : "only how long or how often"}`,
      /\b(?:every|each|all)\b/i.test(s.replace(LASTS, " ")) === left,
      s.replace(LASTS, " "),
    );
  {
    const q = rng(41),
      jars: [string, number][] = [
        ["Cling film", 6],
        ["Lid", 2],
        ["Open", 14],
      ],
      hours = [0, 24, 48, 72],
      rows: string[] = [],
      mean = new Map<string, number[]>();
    for (const [name, rate] of jars)
      for (const h of hours) {
        const v = Array.from({ length: 5 }, () => Math.max(0, (rate * h) / 24 + (h ? (q() - 0.5) * 2.4 : 0))).map((x) => Number(x.toFixed(1)));
        v.forEach((x, k) => rows.push(`${name} ${k + 1},${name},${h},${x}`));
        mean.set(name, [...(mean.get(name) ?? []), v.reduce((p, x) => p + x, 0) / 5]);
      }
    const cells = jars.map(([name]) => [name, ...mean.get(name)!.map((x) => x.toFixed(1))]),
      files = [
        T("jars.csv", `jar,cover,hours,water lost (g)\n${rows.join("\n")}\n`),
        T(
          "report.md",
          `# Keeping stock\n\nI weighed 15 jars of stock at the start and at 24, 48 and 72 hours: five with cling film, five with a lid and five open. The limit was 8 g.\n\n| Cover | 0 h | 24 h | 48 h | 72 h |\n|---|---|---|---|---|\n${cells.map((l) => `| ${l.join(" | ")} |`).join("\n")}\n`,
        ),
      ];
    const a = {
        kind: "lines",
        measure: "Water lost, g",
        across: hours.map(String),
        acrossName: "Hours",
        rows: r(cells),
        rowIs: "cover",
        rowsAre: "covers",
        strong: ["Lid"],
        limit: { value: "8", name: "Limit", on: "values" },
      },
      long = await go(files, { ...a, title: "Only the lid stayed under the limit for all 72 hours" });
    is(
      "true for all 72 hours: said over every reading too",
      !!long.every &&
        words(long.every) === "Only the lid stayed under the limit for all 72 hours" &&
        words(long.plain) === words(long.every) &&
        long.show === "every",
      `${long.show} | ${words(long.every)} | ${words(long.plain)} | ${JSON.stringify(long.misses)}`,
    );
  }
  {
    // Every group's average is over the line, and not every reading is.
    const q = rng(8),
      beds: [string, number][] = [
        ["Clay", 24],
        ["Loam", 31],
        ["Sand", 26],
      ],
      rows: string[] = [],
      cells: [string, string][] = [];
    for (const [name, at] of beds) {
      const v = Array.from({ length: 12 }, () => Number((at + (q() - 0.5) * 16).toFixed(1)));
      v.forEach((x, k) => rows.push(`${name}-${k + 1},${name},${x}`));
      cells.push([name, (v.reduce((p, x) => p + x, 0) / 12).toFixed(1)]);
    }
    const files = [
        T("carrots.csv", `carrot,soil,length (cm)\n${rows.join("\n")}\n`),
        T(
          "report.md",
          `# Carrots\n\nI measured twelve carrots from each soil. The shop wants at least 20 cm.\n\n| Soil | Mean length, cm |\n|---|---|\n${cells.map((l) => `| ${l.join(" | ")} |`).join("\n")}\n`,
        ),
      ],
      d = await go(files, {
        kind: "dots",
        measure: "Mean length, cm",
        rows: r(cells),
        rowIs: "soil",
        rowsAre: "soils",
        limit: { value: "20", name: "Shop minimum", on: "values" },
        title: "Every carrot was longer than the shop's 20 cm",
      });
    const low = rows.some((l) => Number(l.split(",")[2]) < 20);
    is(
      "a claim about every one that some readings deny isn't on the picture of them",
      low && (!d.every || words(d.every) !== "Every carrot was longer than the shop's 20 cm"),
      `${low} | ${words(d.every)}`,
    );
    is(
      "and what the readings deny doesn't stand first over them",
      !d.every || d.show !== "every" || words(d.every) === words(d.plain),
      `${d.show} | ${words(d.every)} | ${words(d.plain)}`,
    );
  }

  /* ---------------- nothing happened ---------------- */
  for (const s of ["The phone did not lower recall", "Salt didn\u2019t slow the yeast", "It has not changed", "The rug did not really cut the echo"])
    is(`"${s}" says nothing happened`, nullWords(s));
  for (const s of [
    "Music doesn't improve scores",
    "The lid lowered the loss",
    "Salt slowed the yeast",
    "The one that did not fit was cut down",
    "Those who did not sleep were slower",
  ])
    is(`"${s}" doesn't`, !nullWords(s));
  for (const [gap, title, stands] of [
    [0, "A window seat did not lower recall", true],
    [0, "A window seat raised recall", false],
    [9, "A window seat raised recall", true],
    [9, "A window seat did not raise recall", false],
  ] as const) {
    const q = rng(77),
      csv = `person,seat,recall\n${Array.from({ length: 60 }, (_, i) => `P${i + 1},${i % 2 ? "Window" : "Aisle"},${Math.round(20 + (i % 2 ? gap : 0) + (q() - 0.5) * 12)}`).join("\n")}\n`,
      d = await go(
        [
          T("recall.csv", csv),
          T(
            "report.md",
            "# Seats\n\nI tested 60 people on a train: 30 by the window and 30 on the aisle. Each read a list of 40 words and wrote down what they could.\n",
          ),
        ],
        { kind: "file", rowIs: "person", rowsAre: "people", title, file: { ...BASE.file, table: "T1", form: "marks", y: ["recall"], by: "seat" } },
      ),
      g = d.every ?? d.plain;
    is(
      `${gap ? "nine words apart" : "no gap"}: "${title}" ${stands ? "stands" : "doesn't stand, and what the readings do say is said, or the person is asked"}`,
      stands
        ? words(g) === title
        : words(g) !== title &&
            (d.questions.length === 1 ||
              (!d.questions.length &&
                (gap ? /^Recall averaged 19 for aisle and 28 for window$/ : /^No clear difference in recall, 19 for aisle and 19 for window$/).test(
                  words(g),
                ))),
      `${words(g)} | ${d.questions.join()}`,
    );
  }

  /* ---------------- "every day", "always", "never": one day that says otherwise is enough ---------------- */
  {
    const D = ["Day 1", "Day 2", "Day 3", "Day 4"],
      W = ["Week 1", "Week 2", "Week 3", "Week 4"],
      jars = (...open: number[]) => [
        ["Open jar", ...open],
        ["Lidded jar", 2, 4, 12, 13],
      ],
      lid = (...l: number[]) => [
        ["Lidded jar", ...l],
        ["Open jar", 3, 9, 13, 21],
      ],
      cafe = (...l: number[]) => [
        ["Cafe", ...l],
        ["Stall", 120, 118, 110, 90],
      ];
    const kept = async (
      title: string,
      rows: (string | number)[][],
      across: string[],
      acrossName: string,
      measure: string,
      rowIs: string,
      limit = "",
    ) => {
      const md = `# Notes\n\nI kept a record${limit ? `, with a limit of ${limit} g` : ""}.\n\n| ${rowIs} | ${across.join(" | ")} |\n|---|${across.map(() => "---|").join("")}\n${rows.map((l) => `| ${l.join(" | ")} |`).join("\n")}\n`,
        d = await go([T("report.md", md)], {
          kind: "lines",
          measure,
          across,
          acrossName,
          rows: r(rows),
          rowIs,
          rowsAre: `${rowIs}s`,
          strong: [String(rows[0]![0])],
          title,
          ...(limit ? { limit: { value: limit, name: "Limit", on: "values" } } : {}),
        });
      return words(d.plain) === title;
    };
    const cases: [boolean, string, (string | number)[][], string[], string, string, string, string?][] = [];
    // On day 3 the open jar had lost 11 g and the lidded one 12 g.
    for (const [rows, is1] of [
      [jars(3, 9, 11, 21), false],
      [jars(3, 9, 13, 21), true],
    ] as const)
      for (const t of [
        "The open jar lost more than the lidded jar every day",
        "The open jar lost more than the lidded jar on all four days",
        "The open jar was always higher than the lidded jar",
        "The lidded jar lost less than the open jar each day",
        "The open jar lost more than the lidded jar throughout",
      ])
        cases.push([is1, t, rows, D, "Day", "Water lost, g", "jar"]);
    for (const t of [
      "The open jar lost more than the lidded jar by day 4",
      "The open jar lost more than the lidded jar",
      "The open jar lost more than the lidded jar on most days",
      "The open jar lost more than the lidded jar every day but one",
      "The open jar lost more than the lidded jar nearly every day",
      "The open jar did not lose more than the lidded jar every day",
    ])
      cases.push([true, t, jars(3, 9, 11, 21), D, "Day", "Water lost, g", "jar"]);
    for (const [rows, is1] of [
      [cafe(310, 340, 325, 390), false],
      [cafe(310, 340, 355, 390), true],
    ] as const)
      for (const t of ["Cafe takings rose every week", "Cafe takings grew week after week", "Cafe takings rose steadily"])
        cases.push([is1, t, rows, W, "Week", "Takings, \u00a3", "place"]);
    for (const t of ["Stall takings fell every week", "The cafe took more than the stall every week", "Cafe takings rose by week 4"])
      cases.push([true, t, cafe(310, 340, 325, 390), W, "Week", "Takings, \u00a3", "place"]);
    for (const [rows, is1] of [
      [lid(2, 4, 9, 7), false],
      [lid(2, 4, 6, 7), true],
    ] as const)
      for (const t of [
        "Only the lidded jar stayed under 8 g every day",
        "The lidded jar stayed under the 8 g limit on all four days",
        "The lidded jar never went over the limit",
        "The lidded jar stayed under the limit",
      ])
        cases.push([is1, t, rows, D, "Day", "Water lost, g", "jar", "8"]);
    for (const t of [
      "The open jar went over the limit by day 2",
      "The open jar stayed under the limit until day 2",
      "The lidded jar stayed under the limit until day 4",
    ])
      cases.push([true, t, lid(2, 4, 6, 7), D, "Day", "Water lost, g", "jar", "8"]);
    cases.push(
      [false, "The open jar stayed under the limit until day 4", lid(2, 4, 6, 7), D, "Day", "Water lost, g", "jar", "8"],
      [
        false,
        "The open jar lost more than the lidded jar every day, but the lidded jar held its lid",
        jars(3, 9, 11, 21),
        D,
        "Day",
        "Water lost, g",
        "jar",
      ],
    );
    // What the scale isn't in can't be told from here.
    cases.push(
      [
        true,
        "The cafe took more than the stall every day",
        cafe(310, 340, 325, 100),
        ["2021", "2022", "2023", "2024"],
        "",
        "Takings, \u00a3",
        "place",
      ],
      [
        false,
        "The cafe took more than the stall every year",
        cafe(310, 340, 325, 80),
        ["2021", "2022", "2023", "2024"],
        "",
        "Takings, \u00a3",
        "place",
      ],
    );
    for (const [want, title, rows, across, name, measure, rowIs, limit] of cases)
      is(
        `"${title}" ${want ? "stands" : "doesn't"} (${rows[0]!.slice(1).join(", ")})`,
        (await kept(title, rows, across, name, measure, rowIs, limit)) === want,
      );
  }

  /* ---------------- a timeline, read aloud ---------------- */
  {
    const list = [
        ["Notice posted", "4 March 1921"],
        ["Gates shut", "11 April 1921"],
        ["Relief kitchen opened", "2 May 1921"],
        ["Union signed", "30 June 1921"],
      ],
      d = await go(
        [
          T(
            "essay.md",
            "# The Colne lock-out\n\nThe masters posted the notice on 4 March 1921. The mill gates were shut on 11 April 1921, and the relief kitchen opened on 2 May 1921. The union signed on 30 June 1921, which ended it.\n",
          ),
        ],
        {
          kind: "dates",
          measure: "Dates in 1921",
          rows: r(list),
          rowIs: "event",
          rowsAre: "events",
          strong: ["Gates shut"],
          title: "The gates stayed shut from April until the end of June",
        },
      );
    const table = /<table>[\s\S]*?<\/table>/.exec(d.plain ? figure(d.plain, [720], { id: "t" }).html : "")?.[0] ?? "";
    is(
      "each event stands in the table with its own date",
      list.every(([a, b]) => table.includes(`>${a}</th><td>${b}</td>`)),
      table.slice(0, 500),
    );
    is("under names that say what they are", /<th scope="col">Event<\/th>/.test(table) && !/Median|Average/.test(table), table.slice(0, 200));
  }
});
