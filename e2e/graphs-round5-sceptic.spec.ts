import { test } from "@playwright/test";
import { askAgain, graphOf, planOf } from "../lib/graphs/graph5";
import { linesOf } from "../lib/graphs/look5";
import { copied } from "../lib/graphs/copied";
import { otherUnit } from "../lib/graphs/held";
import { is } from "./graphs";
import { fill } from "../components/graphs/draw/text";

test("round5-sceptic", async () => {
  /** What the last reviewers got past the checks: another number of the write-up as a row's value, the other table's rows, a unit nobody measured in, and a made-up number in the second look's own words. */
  type Row = [string, string];
  const T = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) });
  const answer = (rows: Row[], more: object = {}) => ({
    finding: "The west desk was quickest.",
    kind: "dots",
    measure: "Minutes waited",
    across: [],
    acrossName: "",
    rows: rows.map(([name, v]) => ({ name, values: [v] })),
    rowIs: "desk",
    rowsAre: "desks",
    strong: ["West"],
    limit: { value: "", name: "", on: "" },
    title: "The west desk had the shortest wait",
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "" },
    ...more,
  });
  const printed = (d: { every?: { data?: unknown }; plain?: { data?: unknown }; show: string }): string =>
    JSON.stringify((d.show === "every" ? d.every : d.plain)?.data ?? null);
  const values = (d: ReturnType<typeof graphOf>) => {
    const g = d.show === "every" ? d.every : d.plain,
      c = g?.data?.cols.find((q) => q.v && !q.levels);
    return { v: c?.v, unit: c?.unit, name: g ? (g.recipe.names[g.recipe.y[0]!] ?? "") : "" };
  };

  const WORDS =
      "I timed how long people waited at three library desks for one week in March. The west desk was quickest at 4 minutes. The east desk took 9 minutes and the main desk took 12 minutes. The survey cost £15 and 30 people helped.",
    CSV = "Desk,Minutes waited,Staff\nWest,4,2\nEast,9,3\nMain,12,5\n",
    RIGHT: Row[] = [
      ["West", "4"],
      ["East", "9"],
      ["Main", "12"],
    ];
  const desks = async (looks = true) => {
    const { paper } = await planOf([T("report.md", WORDS), T("queues.csv", CSV)]);
    paper.looks = looks;
    return paper;
  };

  /* ---------------- another number of the write-up ---------------- */
  {
    const paper = await desks(),
      bad = answer([
        ["West", "4"],
        ["East", "15"],
        ["Main", "30"],
      ]),
      more = askAgain(bad, paper) ?? "",
      d = graphOf(paper.m, paper, bad);
    is("£15 and 30 people aren't minutes: asked back once", /15/.test(more) && /30/.test(more), more);
    is("and neither is drawn", !/\b(?:15|30)\b/.test(printed(d)), printed(d));
    const one = answer([
        ["West", "4"],
        ["East", "9"],
        ["Main", "30"],
      ]),
      e = graphOf(paper.m, paper, one);
    is(
      "one of them: a gap, and a question about it",
      !/\b30\b/.test(printed(e)) && e.questions.some((q) => /Main/.test(q) && /30/.test(q)),
      JSON.stringify([values(e), e.questions]),
    );
    is(
      "the right ones are asked nothing and stand",
      askAgain(answer(RIGHT), paper) === null && values(graphOf(paper.m, paper, answer(RIGHT))).v?.join() === "4,9,12",
      askAgain(answer(RIGHT), paper) ?? "",
    );
    const words = (
      await planOf([
        T(
          "report.md",
          "The west desk was quickest at 4 minutes and the east desk took 9 minutes. The survey cost £15 and 30 people helped at the main desk's counter all week.",
        ),
      ])
    ).paper;
    words.looks = true;
    const f = graphOf(
      words.m,
      words,
      answer([
        ["West", "4"],
        ["East", "9"],
        ["North", "15"],
      ]),
    );
    is(
      "no table to settle it: the person is shown the number",
      f.show === "none" || !/\b15\b/.test(printed(f)) || !!f.marked?.some((m) => /15/.test(m)),
      JSON.stringify([printed(f), f.marked, f.questions]),
    );
  }

  /* ---------------- the other table ---------------- */
  {
    const files = [
        T(
          "report.md",
          "I timed three desks in March and in June. In March West took 4 minutes, East 9 and Main 12. In June West took 11 minutes, East 6 and Main 5. In June the main desk was quickest.",
        ),
        T("march.csv", "Desk,Minutes\nWest,4\nEast,9\nMain,12\n"),
        T("june.csv", "Desk,Minutes\nWest,11\nEast,6\nMain,5\n"),
      ],
      { paper } = await planOf(files);
    paper.looks = true;
    const june = answer(RIGHT, { title: "In June the west desk was quickest", measure: "Minutes waited in June" }),
      more = askAgain(june, paper) ?? "";
    is("June in the words over the numbers of March: asked back", /june\.csv/.test(more), more);
    const d = graphOf(paper.m, paper, june),
      title = (d.show === "every" ? d.every : d.plain)?.recipe.title ?? "";
    is("and never drawn so", d.show === "none" || !/June/.test(`${title} ${values(d).name}`), JSON.stringify([d.show, title, values(d)]));
    const march = answer(RIGHT, { title: "In March the west desk was quickest" });
    is("March over March stands", askAgain(march, paper) === null, askAgain(march, paper) ?? "");
    const both = answer(RIGHT, { title: "The west desk was quicker in March than in June" });
    is("words that name both are left", !/june\.csv/.test(askAgain(both, paper) ?? ""), askAgain(both, paper) ?? "");
  }

  /* ---------------- units ---------------- */
  for (const [a, b] of [
    ["Wh", "kWh"],
    ["MWh", "kWh"],
    ["GWh", "MWh"],
    ["Wh", "W"],
    ["h", "min"],
    ["s", "ms"],
    ["days", "h"],
    ["mph", "km/h"],
    ["m/s", "km/h"],
    ["£", "£k"],
    ["J", "kJ"],
    ["lux", "dB"],
    ["mmHg", "kPa"],
  ] as const) {
    is(`${a} isn't ${b}`, otherUnit(a, b) && otherUnit(b, a));
    is(`${a} is ${a}`, !otherUnit(a, a));
  }
  for (const [a, b] of [
    ["mg/l", "mg/L"],
    ["ml", "mL"],
    ["MPa", "N/mm2"],
    ["hours", "h"],
    ["day", "days"],
    ["marks", "points"],
  ] as const)
    is(`${a} may stand for ${b}`, !otherUnit(a, b));
  for (const [head, said, unit] of [
    ["Used (kWh)", "Energy used, Wh", "kWh"],
    ["Used (kWh)", "Energy used, MWh", "kWh"],
    ["Minutes waited", "Time waited, hours", "min"],
    ["Minutes waited", "Time waited, seconds", "min"],
    ["Minutes waited", "Hours waited", "min"],
  ] as const) {
    const { paper } = await planOf([
      T("report.md", "I compared three things, and A had the least."),
      T("t.csv", `Thing,${head}\nA,2.4\nB,3.1\nC,5.2\n`),
    ]);
    paper.looks = true;
    const d = graphOf(
        paper.m,
        paper,
        answer(
          [
            ["A", "2.4"],
            ["B", "3.1"],
            ["C", "5.2"],
          ],
          { measure: said, title: "A had the least", strong: ["A"], rowIs: "thing", rowsAre: "things" },
        ),
      ),
      got = values(d);
    is(`${head} called ${said}: in ${unit}`, got.unit === unit && !/hour|second/i.test(got.name), JSON.stringify(got));
  }
  {
    const paper = await desks(false),
      says = (o: Partial<ReturnType<typeof answer>>) => {
        const d = graphOf(paper.m, paper, answer(RIGHT, o)),
          r = (d.show === "every" ? d.every : d.plain)?.recipe;
        return { t: r ? fill(r.title, r) : "", note: r?.note ? fill(r.note, r) : "", tested: r?.tested ? fill(r.tested, r) : "", asks: d.questions };
      };
    for (const [measure, title] of [
      ["Hours waited", "People waited 4 hours at the west desk"],
      ["Minutes waited", "People waited 4 hours at the west desk"],
      ["Wait, seconds", "The west desk took 4 seconds"],
      ["Minutes waited", "The west desk took four hours"],
      ["Minutes waited", "The west desk took only 4 days"],
    ] as const) {
      const q = says({ measure, title });
      is(
        `"${title}" over minutes isn't printed, and the person is asked`,
        !!q.t && !/hour|second|day/i.test(q.t) && q.asks.length > 0,
        JSON.stringify(q),
      );
    }
    for (const title of [
      "The west desk took 4 minutes",
      "The west desk took only 4 min",
      "The west desk took four minutes",
      "The west desk was quickest, at 4",
    ]) {
      const q = says({ title });
      is(`"${title}" stands`, q.t === title, JSON.stringify(q));
    }
    {
      const { paper } = await planOf([
        T("report.md", WORDS.replace("at 4 minutes", "at 3 minutes")),
        T("queues.csv", CSV.replace("West,4", "West,3")),
      ]);
      paper.looks = false;
      const d = graphOf(
          paper.m,
          paper,
          answer(
            [
              ["West", "3"],
              ["East", "9"],
              ["Main", "12"],
            ],
            { title: "The west desk took 3 hours" },
          ),
        ),
        r = (d.show === "every" ? d.every : d.plain)?.recipe;
      is("three hours isn't three desks", !!r && !/hour/i.test(fill(r.title, r)), r && fill(r.title, r));
    }
    const told = await (async () => {
        const { paper } = await planOf([T("report.md", `${WORDS} The desk had opened 4 hours before.`), T("queues.csv", CSV)]);
        paper.looks = false;
        return paper;
      })(),
      g = graphOf(told.m, told, answer(RIGHT, { title: "The west desk opened 4 hours before" })),
      r = (g.show === "every" ? g.every : g.plain)?.recipe;
    is(
      "hours the write-up does say are left alone",
      !g.misses.some((m) => /4 hours/.test(m.what)),
      JSON.stringify([r && fill(r.title, r), g.misses]),
    );
  }

  /* ---------------- a note and a test line that nobody read a second time ---------------- */
  {
    const paper = await desks(),
      r = (o: Partial<ReturnType<typeof answer>>) => {
        const d = graphOf(paper.m, paper, answer(RIGHT, o)),
          q = (d.show === "every" ? d.every : d.plain)!.recipe;
        return { note: q.note ? fill(q.note, q) : "", tested: q.tested ? fill(q.tested, q) : "" };
      };
    for (const text of ["closed for a fire drill", "short of staff", "next to the lift", "open for 2 hours", "busy in June"])
      is(
        `a note nobody wrote isn't printed: "${text}"`,
        r({ note: { text, on: "Main", at: "" } }).note === "",
        r({ note: { text, on: "Main", at: "" } }).note,
      );
    for (const text of ["people waited longest here", "12 minutes at the main desk"])
      is(
        `a note in the write-up's own words stands: "${text}"`,
        r({ note: { text, on: "Main", at: "" } }).note !== "",
        JSON.stringify(graphOf(paper.m, paper, answer(RIGHT, { note: { text, on: "Main", at: "" } })).misses),
      );
    for (const tested of [
      "30 desks timed over a year",
      "12 people timed the desks",
      "four weeks in March",
      "timed in May",
      "each desk timed for a year",
      "30 desks timed in March",
      "timed for 9 weeks",
    ])
      is(`a test line nobody wrote isn't printed: "${tested}"`, r({ tested }).tested === "", r({ tested }).tested);
    for (const tested of [
      "30 people helped",
      "three desks timed for one week in March",
      "timed for one week",
      "one week in March, 30 people helped",
      "3 desks, one week",
    ])
      is(
        `one in the write-up's own words stands: "${tested}"`,
        r({ tested }).tested !== "",
        JSON.stringify(graphOf(paper.m, paper, answer(RIGHT, { tested })).misses),
      );
  }

  /* ---------------- what the second look puts right ---------------- */
  {
    const paper = await desks(),
      a = answer(RIGHT),
      p = copied(a, paper).plan!,
      l = linesOf(p),
      look = (part: string, better: string) => ({
        lines: l.map((q, i) => ({
          line: i + 1,
          check: "",
          answer: q.part === part ? "false" : "true",
          wrong: q.part === part ? "x" : "",
          better: q.part === part ? better : "",
        })),
      });
    const d = graphOf(paper.m, paper, a, undefined, look("measure", "Waits over 77 days, minutes"));
    is("a number nobody wrote isn't put in the measure's name", !/77/.test(JSON.stringify(d.plain ?? d.every)), values(d).name);
    is("and the measure is left for the person to look at", !!d.marked?.some((m) => /Minutes waited/.test(m)), JSON.stringify(d.marked));
    const e = graphOf(paper.m, paper, a, undefined, look("measure", "Wait at the 3 desks, minutes"));
    is(
      "a name without one is still put right",
      values(graphOf(paper.m, paper, a, undefined, look("measure", "Wait at each desk, minutes"))).name === "Wait at each desk",
      values(e).name,
    );
  }
});
