import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { type Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { formOf, read } from "../lib/graphs/forms/all";
import "../lib/graphs/forms/two-ends";
import "../lib/graphs/read";

/** Round nine, the shared rules: a year inside a block of years, and who answered a set of statements. Every project here is made up for this file. */
test("what the main review of round nine found, held for good", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : JSON.stringify(got));
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any,
    none = { table: "", form: "", x: "", y: [], by: "" };
  const answer = (a: object) => ({
    kind: "lines",
    rowIs: "",
    rowsAre: "",
    across: [],
    acrossName: "",
    strong: [],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: none,
    ...a,
  });
  const title = (g?: Checked | null) => (g ? fill(g.recipe.title, g.recipe) : "");

  /* ---- blocks of years ---- */
  const BLOCKS = ["1800-04", "1805-09", "1810-14", "1815-19", "1820-24", "1825-29"],
    MADE = [40, 52, 47, 66, 71, 90],
    SOLD = [45, 41, 58, 50, 55, 61];
  const pots = `# Pots\n\nI counted the pots a village made and sold in each five-year block. Pots made stayed ahead of pots sold from 1815.\n\n| | ${BLOCKS.join(" | ")} |\n|${"---|".repeat(7)}\n| Made | ${MADE.join(" | ")} |\n| Sold | ${SOLD.join(" | ")} |\n`;
  const draw = async (t: string) => {
    const { paper } = await planOf([file("report.md", pots)]);
    return graphOf(
      paper.m,
      paper,
      answer({
        finding: t,
        title: t,
        measure: "Pots",
        across: BLOCKS,
        acrossName: "Years",
        rows: [
          ["Made", MADE],
          ["Sold", SOLD],
        ].map(([name, v]) => ({ name, values: (v as number[]).map(String) })),
        rowIs: "count",
        rowsAre: "counts",
        strong: ["Made"],
      }),
    ).plain;
  };
  const TRUE = "Made stayed ahead of sold in every block from 1815",
    FALSE = "Made stayed ahead of sold in every block from 1805";
  is("a year names the block it falls in, so a title that's true from there on stands", title(await draw(TRUE)) === TRUE, title(await draw(TRUE)));
  is("and one that isn't gives way", title(await draw(FALSE)) !== FALSE, title(await draw(FALSE)));
  is(
    "a year inside a block counts as that block",
    title(await draw("Made stayed ahead of sold in every block from 1817")) !== "" &&
      title(await draw("Made stayed ahead of sold in every block from 1812")) !== "Made stayed ahead of sold in every block from 1812",
  );

  /* ---- who answered ---- */
  const SAID = ["Strongly disagree", "Disagree", "Neither agree nor disagree", "Agree", "Strongly agree"];
  const S = ["The room was warm enough", "I could hear the speaker", "I would come again"],
    csv = [
      ["Person", ...S],
      ...Array.from({ length: 30 }, (_, i) => [`P${i + 1}`, ...S.map((_, j) => SAID[Math.max(0, Math.min(4, 4 - j - ((i * (j + 3)) % 3)))]!)]),
    ]
      .map((r) => r.join(","))
      .join("\n");
  const { paper } = await planOf([
      file("report.md", "# Talks\n\nI asked 30 visitors how far they agreed with three statements after a talk."),
      file("answers.csv", csv),
    ]),
    offer = paper.offers?.find((o) => o.form === "scale");
  is("three statements rated by thirty people are offered on their scale", !!offer, paper.offers?.map((o) => o.says).join(" | "));
  for (const rowsAre of ["statements", "survey questions", "", "visitors"]) {
    const g = graphOf(
        paper.m,
        paper,
        answer({
          kind: "picture",
          title: "Fewest agreed that they would come again",
          finding: "Fewest agreed that they would come again",
          measure: "Agreement",
          rowIs: rowsAre.replace(/s$/, ""),
          rowsAre,
          rows: [],
          strong: ["I would come again"],
          file: { ...none, form: offer?.id ?? "" },
        }),
      ).every,
      says = g ? formOf("scale")!.count(read(g), false) : "";
    is(
      `the line under the title counts people and not ${rowsAre || "rows"}`,
      /30 visitors/.test(says) && !/30 (?:statement|survey|question)/.test(says),
      says,
    );
  }
  /* ---- a rating in numbers, and the ways a write-up says what they mean ---- */
  const CODES = [
    ["Person", "Q1 The room was warm", "Q2 I could hear", "Q3 I would come again"],
    ...Array.from({ length: 40 }, (_, i) => [`P${i + 1}`, ...[0, 1, 2].map((j) => String(Math.max(1, Math.min(5, 5 - j - ((i * (j + 3)) % 3)))))]),
  ]
    .map((r) => r.join(","))
    .join("\n");
  const scaled = async (how: string) =>
    (
      await planOf([file("report.md", `# Talks\n\nI asked 40 visitors to rate three statements ${how}, after a talk.`), file("answers.csv", CODES)])
    ).paper.offers?.some((o) => o.form === "scale") ?? false;
  for (const how of [
    "from 1, strongly disagree, to 5, strongly agree",
    "(1 = strongly disagree, 5 = strongly agree)",
    "1 (strongly disagree) to 5 (strongly agree)",
    "from 1 for strongly disagree to 5 for strongly agree",
    "with 1 being strongly disagree and 5 strongly agree",
    "where 1 is strongly disagree and 5 is strongly agree",
    "on a five-point Likert scale from strongly disagree to strongly agree",
    "on a 5-point scale (strongly disagree to strongly agree)",
    "scored 1 to 5, strongly disagree to strongly agree",
    "from strongly disagree (1) to strongly agree (5)",
    "from 1 (never) to 5 (always)",
  ])
    is(`"${how}" is read as a scale`, await scaled(how));
  for (const how of ["after 1 hour, often at night, and 5 more after that", "from 1 to 5", "and 5 agreed to come back"])
    is(`"${how}" isn't`, !(await scaled(how)));
  /* ---- a day is no stretch, and a code goes with its noun ---- */
  const { CUT, holdsEnds } = await import("../lib/graphs/forms/two-ends");
  const { readFile } = await import("../lib/graphs/read");
  void readFile;
  for (const d of ["2006-03-24", "24-03-06", "2006-3-4"]) is(`${d} is a day and not a stretch`, !CUT.test(d));
  for (const d of ["1702\u20131714", "1702-1714", "07:00-15:00", "4-9 cm", "3 to 7", "May-June"]) is(`${d} is a stretch`, CUT.test(d));
  void holdsEnds;
  const runs = [
    ["Player", "Sprint (s)", "Jump (cm)"],
    ...Array.from({ length: 24 }, (_, i) => [`A${i + 1}`, (4 + ((i * 7) % 10) / 10).toFixed(1), String(40 + ((i * 5) % 17))]),
  ]
    .map((r) => r.join(","))
    .join("\n");
  const gone = (
    await planOf([
      file("report.md", "# Sprints\n\nI timed 24 players over 30 m and measured their jump. I left out A17, who had a cold."),
      file("players.csv", runs),
    ])
  ).paper.m.tables.flatMap((t) => t.notes);
  is(
    "a row left out goes by its code and what it is",
    gone.some((n) => /^Player A17 left out/.test(n)),
    gone.join(" | "),
  );

  /* ---- three times aren't three parts, a site's number is no reading, two goes at one reading are no curve ---- */
  const made = async (name: string, rows: (string | number)[][], text = "I measured these.") =>
    (await planOf([file("report.md", `# A project\n\n${text}`), file(name, rows.map((r) => r.join(",")).join("\n"))])).paper.offers ?? [];
  const many = (n: number, f: (i: number) => (string | number)[]) => Array.from({ length: n }, (_, i) => f(i));
  for (const heads of [
    ["8am", "1pm", "7pm"],
    ["08:00", "13:00", "19:00"],
    ["2001", "2011", "2021"],
    ["Week 1", "Week 6", "Week 12"],
    ["Monday", "Wednesday", "Friday"],
  ])
    is(
      `${heads.join(", ")} make no triangle`,
      !(
        await made(
          "cars.csv",
          [["Street", ...heads], ...many(14, (i) => [`Street ${i + 1}`, 5 + ((i * 7) % 11), 9 + ((i * 5) % 13), 14 + ((i * 3) % 17)])],
          "I counted the parked cars on 14 streets.",
        )
      ).some((o) => o.form === "thirds"),
    );
  is(
    "carbohydrate, protein and fat still do",
    (
      await made(
        "diets.csv",
        [
          ["Person", "Carbohydrate (%)", "Protein (%)", "Fat (%)"],
          ...many(14, (i) => {
            const p = 14 + ((i * 5) % 12),
              f = 22 + ((i * 7) % 13);
            return [`P${i + 1}`, 100 - p - f, p, f];
          }),
        ],
        "Each person's diet as shares of energy.",
      )
    ).some((o) => o.form === "thirds"),
  );
  const path = many(12, (i) => [i + 1, i * 90, (3.6 - i * 0.19).toFixed(2)]);
  const walk = await made("path.csv", [["Site", "Distance (m)", "Width (m)"], ...path], "I measured a path's width every 90 m from the car park.");
  is("a site's own number is no reading", walk.length > 0 && !walk.some((o) => /^site\b/i.test(o.says)), walk.map((o) => o.says).join(" | "));
  is(
    "and the width is what is offered",
    walk.some((o) => /width along distance/i.test(o.says)),
    walk.map((o) => o.says).join(" | "),
  );
  const twice = await made(
    "titres.csv",
    [["Day", "Titre 1 (cm3)", "Titre 2 (cm3)"], ...many(12, (i) => [i, (12.4 - i * 0.16).toFixed(2), (12.5 - i * 0.15).toFixed(2)])],
    "I set titre 1 against titre 2 to see that they agreed, on twelve days.",
  );
  is(
    "two goes at one reading are no curve",
    !twice.some((o) => o.form === "curve" && /titre 1 along titre 2|titre 2 along titre 1/i.test(o.says)),
    twice.map((o) => o.says).join(" | "),
  );
});
