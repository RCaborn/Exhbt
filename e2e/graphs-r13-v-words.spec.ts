import { test } from "@playwright/test";
import { fill, plural } from "../components/graphs/draw/text";
import { Graph } from "../components/graphs/draw/scene";
import { rowsOf, type Checked } from "../components/graphs/draw";
import { formOf } from "../lib/graphs/forms/all";
import { drawn, edited, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { recounted } from "../lib/graphs/recount";
import { plainName } from "../lib/graphs/num";
import { byCode, settle, smallOnes } from "../lib/graphs";
import { readAll } from "../lib/graphs/read-all";
import { book, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";

/** What a visitor reads that wasn't meant for them, or that doesn't read: a heading made plural, a way of doing it spoken of as people, a heading of the file's own given up for "Row", a line for the student on the page. */
test("what a visitor reads that wasn't meant for them, or that doesn't read", async () => {
  const sheet = (g: Checked | null) => (g ? formOf(g.recipe.form)!.table(new Graph(g.recipe, rowsOf(g))) : { heads: [], rows: [] }),
    report = (t: string) => `# Work\n\n${t}`;

  // A noun made plural. The last word of a heading isn't always the noun.
  for (const [one, two] of [
    ["team of", "teams"],
    ["class in", "classes"],
    ["age group (years)", "age groups (years)"],
    ["runs in", "runs"],
    ["children in", "children"],
    ["based at", "based at"],
    ["paid for", "paid for"],
    ["check in", "check ins"],
    ["bed in", "beds"],
    // and what was right already
    ["part of the house", "parts of the house"],
    ["person", "people"],
    ["city", "cities"],
    ["day out", "day outs"],
    ["time in bed", "times in bed"],
    ["house", "houses"],
  ] as const)
    is(`more than one "${one}" is "${two}"`, plural(one, 2) === two, plural(one, 2));
  is("one of it is left as it is", plural("team of", 1) === "team of");

  // A heading with its unit after a comma leaves the comma behind too.
  for (const [h, want] of [
    ["Energy, kWh", "Energy"],
    ["Burn time, hours", "Burn time"],
    ["Energy (kWh)", "Energy"],
    ["Yes, no or maybe", "Yes, no or maybe"],
  ] as const)
    is(`"${h}" is called "${want}"`, plainName(h) === want, plainName(h));

  // A report's tables are drawn where a person has handed the report over for a graph, and not where its words are being read for a finding.
  {
    const m = settle(
      await readAll([
        file(
          "report.md",
          "# Reminders\n\nI sent reminders all year.\n\n| Month | Sent |\n| --- | --- |\n| Sept | 40 |\n| Oct | 85 |\n| Nov | 120 |\n| Dec | 25 |\n\nAnd what each kind cost.\n\n| Kind | Pence each |\n| --- | --- |\n| Letter | 85 |\n| Text | 4 |\n| Call | 60 |\n",
        ),
      ]),
    );
    is(
      "a report of two tables that says no finding is asked for one",
      byCode(m).graph === null && !byCode(m).options,
      JSON.stringify(byCode(m).questions),
    );
    const g = smallOnes(m, true);
    is(
      "and its tables can be drawn for whoever chose it",
      ["Sent", "Pence each"].every((n) => g.some((q) => q.recipe.names[q.recipe.y[0]!] === n)),
      JSON.stringify(g.map((q) => q.recipe.title)),
    );
  }

  // Two groups of headings with the same names under each: without the top row nobody can tell them apart.
  {
    const rows = (title: boolean) => [
        ...(title ? [["Library footfall, autumn term"], []] : []),
        ["", "Weekday", null, "Weekend", null],
        ["Site", "Before 5pm", "After 5pm", "Before 5pm", "After 5pm"],
        ["Main", 812, 301, 410, 95],
        ["Law", 330, 287, 120, 88],
        ["Music", 140, 61, 33, 12],
      ],
      at = (n: number) => [`B${n}:C${n}`, `D${n}:E${n}`],
      heads = async (r: (string | number | null)[][], merged: string[]) =>
        settle(await readAll([await book("footfall.xlsx", [{ name: "Counts", rows: r, merged }])]))
          .tables[0]!.cols.map((c) => c.name)
          .join("; "),
      want = "Site; Weekday / Before 5pm; Weekday / After 5pm; Weekend / Before 5pm; Weekend / After 5pm";
    const a = await heads(rows(true), ["A1:E1", ...at(3)]),
      b = await heads(rows(false), at(1));
    is("headings that come twice keep the ones over them, under a sheet's title", a === want, a);
    is("and with no title", b === want, b);
    // A line over a table that tells nothing apart is still a note.
    const c = await heads(
      [
        ["Library footfall, autumn term"],
        [],
        ["", "Counted by Jo", null, "Week 6", null],
        ["Site", "Mon", "Tue", "Wed", "Thu"],
        ["Main", 812, 301, 410, 95],
        ["Law", 330, 287, 120, 88],
        ["Music", 140, 61, 33, 12],
      ],
      ["A1:E1", ...at(3)],
    );
    is("near miss: a note over headings that are each their own", c === "Site; Mon; Tue; Wed; Thu", c);
  }

  // Who works with whom, with a column that says which team each is in.
  const net = async (head: string) => {
    const who = Array.from({ length: 24 }, (_, i) => `P${String(i + 1).padStart(2, "0")}`),
      team = (i: number) => ["Kitchen", "Floor", "Office"][Math.floor(i / 8)]!,
      asks = who.map((_, i) => [1, 3, 5].map((k) => Math.floor(i / 8) * 8 + ((i + k) % 8)));
    asks[3]!.push(9);
    asks[12]!.push(20);
    const g = drawn(
      "net",
      await material(
        "asks.csv",
        [["Person", head, "Asks"], ...who.map((n, i) => [n, team(i), asks[i]!.map((k) => who[k]!).join("; ")])],
        report("I asked 24 people whom they ask."),
      ),
      { title: "Only 2 of 74 links cross between teams", strong: [], rowIs: "person", rowsAre: "people" },
    );
    return g;
  };
  for (const [head, want, never] of [
    ["Team of", /Team\b/, /\bofs\b|\bteam of\b/i],
    // "Works in" names no group of anything, so the picture is of the people alone and nobody makes a plural of it.
    ["Works in", /Person/, /\bins\b|\bworkses\b/i],
    ["Team", /Team\b/, /\bteamss\b/i],
  ] as const) {
    const g = await net(head),
      all = `${g ? seen(g) : ""} ${sheet(g).heads.join(" | ")} ${(g ? formOf("net")!.facts(new Graph(g.recipe, rowsOf(g))) : []).map((f) => f.says).join(" ")}`;
    if (g) is(`"${head}" over the groups reads as words`, want.test(all) && !never.test(all), all.slice(0, 600));
    else is(`"${head}" over the groups is read`, false, "no graph");
  }

  // Who is left, under a title of code's own. What was done isn't who was left.
  const left = async (a: string, b: string) => {
    const g = drawn(
      "stay",
      await material("left.csv", [["Week", a, b], ...[0, 1, 2, 3, 4, 5].map((w) => [w, 40 - 2 * w, 40 - 5 * w])], report("Most stayed.")),
      { title: "Nothing at all of the sort happened in 1999", rowIs: "volunteer", rowsAre: "volunteers" },
    );
    return g ? fill(g.recipe.title, g.recipe) : "";
  };
  for (const [a, b, want] of [
    ["Text reminder", "No reminder", /^Text reminder had 7?\d% left at week \d, against \d+% for (?:n|N)o reminder$/],
    ["Drug A", "Drug B", /^Drug A had \d+% left/],
    ["Women", "Men", /^\d+% of women were left at week \d, against \d+% of men$/i],
    ["Nest boxes", "Old trees", /^\d+% of nest boxes were left/i],
    // "No reminder had 75% left" says that nobody had, so the other one is spoken of, even where it did worse.
    ["No reminder", "Text reminder", /^Text reminder had 38% left at week \d, against 75% for (?:n|N)o reminder$/],
    ["None", "Text", /^Text had 38% left at week \d, against 75% for none$/],
    ["With a mentor", "Without a mentor", /^75% were left at week \d with a mentor, against 38% without a mentor$/],
    // The word both end with goes, but not from "Under 30s", which would leave "Under".
    ["Under 30", "Over 30", /^75% were left at week \d under 30, against 38% over 30$/],
    ["Nottingham", "Derby", /^Nottingham had 75% left/],
  ] as const) {
    const t = await left(a, b);
    is(`${a} against ${b}: "${t}"`, want.test(t));
  }

  // The file's own heading over the names, and a plain word where it has only a program's.
  const ranges = async (head: string, rowIs?: string) =>
    sheet(
      drawn(
        "ranges",
        await material(
          "model.csv",
          [
            [head, "Odds ratio", "Lower", "Upper"],
            ["Lives alone", 2.1, 1.4, 3.2],
            ["Over 65", 1.3, 0.9, 1.9],
            ["Owns a car", 0.6, 0.4, 0.9],
            ["Has a garden", 0.8, 0.6, 1.2],
          ],
          report("Living alone went with twice the odds of joining."),
        ),
        { title: "Living alone went with higher odds", strong: ["Lives alone"], ...(rowIs ? { rowIs, rowsAre: `${rowIs}s` } : {}) },
      ),
    ).heads[0];
  for (const [head, rowIs, want] of [
    ["Factor", undefined, "Factor"],
    ["Predictor", "row", "Predictor"],
    ["What we asked about", "row", "What we asked about"],
    ["term", "row", "Name"],
    ["Factor", "habit", "Habit"],
  ] as const) {
    const h = await ranges(head, rowIs);
    is(`"${head}"${rowIs ? `, each a ${rowIs}` : ""}: the table is headed ${want}`, h === want, String(h));
  }
  const spread = sheet(
    drawn(
      "boxes",
      await material(
        "spread.csv",
        [
          ["Bakery", "Median", "Q1", "Q3", "Min", "Max"],
          ["Hill St", 12, 9, 16, 4, 25],
          ["Quay", 18, 14, 22, 8, 30],
          ["Mill", 9, 7, 12, 3, 19],
        ],
        report("Quay took longest."),
      ),
      { title: "Quay took longest", strong: ["Quay"] },
    ),
  );
  is("boxes: the file's heading is the table's", spread.heads[0] === "Bakery", spread.heads.join());

  // A case an edit put out of true: the page says why it isn't there, to somebody who never saw it before.
  const meals = drawn(
    "thirds",
    await material(
      "meals.csv",
      [
        ["Meal", "Carbohydrate %", "Protein %", "Fat %"],
        ["Meal 1", 50, 20, 30],
        ["Meal 2", 45, 25, 30],
        ["Meal 3", 60, 15, 25],
        ["Meal 4", 40, 30, 30],
        ["Meal 5", 55, 20, 25],
        ["Meal 6", 35, 35, 30],
      ],
      report("Every meal was a third fat or less."),
    ),
    { title: "Every meal was a third fat or less", rowIs: "meal", rowsAre: "meals" },
  );
  if (meals) {
    const t = seen(recounted(edited(meals, { part: "a", row: 0, to: 62 })));
    is(
      "the page says why a meal isn't drawn, as a fact and not a change",
      /Meal 1 isn.t drawn because its three parts don.t add up to 100%/.test(t) && !/no longer/.test(t),
      t,
    );
  } else is("meals make a triangle", false);

  // A long table says how many rows it leaves out.
  const many = Array.from({ length: 140 }, (_, i) => [
      `Bench ${i + 1}`,
      51.4 + (i % 14) * 0.004,
      -0.2 + Math.floor(i / 14) * 0.006,
      10 + ((i * 7) % 60),
    ]),
    benches = drawn(
      "places",
      await material("benches.csv", [["Bench", "Latitude", "Longitude", "Visits a day"], ...many], report("Benches by the river were busiest.")),
      {
        title: "Some benches were busier than others",
        rowIs: "bench",
        rowsAre: "benches",
      },
    ),
    cut = sheet(benches);
  if (benches)
    is(
      "the table and what it leaves out come to every bench",
      cut.rows.filter((r) => /^Bench/.test(r[0]!)).length + (cut.more ?? 0) === 140,
      `${cut.rows.length} ${cut.more}`,
    );
  else is("benches make a map", false);
});
