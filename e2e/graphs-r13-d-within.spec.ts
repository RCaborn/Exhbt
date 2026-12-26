import { test } from "@playwright/test";
import { besideNames, figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { formOf, read } from "../lib/graphs/forms/all";
import { readAll } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** Answers in steps from people in groups: shares within each group, everybody a dot, and a codebook kept as a table of its own. */
test("answers in steps from people in groups", async () => {
  type Row = (string | number)[];
  /** People in groups, so many for each step: { Bus: [3, 4, 5] }. */
  const people = (G: Record<string, number[]>, steps: readonly (string | number)[]): Row[] => {
    const all = Object.entries(G).flatMap(([g, n]) => n.flatMap((k, j) => Array.from({ length: k }, () => [g, steps[j]!] as Row)));
    return all.map((_, i) => all[(i * 11) % all.length]!).map((r, i) => [i + 1, ...r]);
  };
  const pct = (n: number[], from: number) => Math.round((100 * n.slice(from).reduce((a, b) => a + b, 0)) / n.reduce((a, b) => a + b, 0));
  const bus = { Bus: [6, 14, 38, 22], Train: [16, 20, 18, 7], Bicycle: [21, 12, 5, 2], Tram: [2, 3, 2, 1] },
    wards = { Medical: [9, 21, 44, 33], Surgical: [11, 30, 25, 9], "Day unit": [18, 14, 6, 2] },
    crops = { "Clay soil": [8, 19, 27], "Sandy soil": [25, 17, 9], "Chalk soil": [17, 21, 13] };
  const CASES = [
    {
      name: "late",
      rows: [["id", "How they came", "Late this month"], ...people(bus, ["Never", "Rarely", "Sometimes", "Often"])],
      text: `# Who is late for work\n\nI asked 189 workers. ${pct(bus.Bus, 2)}% of workers who came by bus were late sometimes or often, against ${pct(bus.Train, 2)}% by train and ${pct(bus.Bicycle, 2)}% of workers on a bicycle.`,
      title: "Workers who came by bus were late more often than those by train",
      lie: "Workers who came by bus were late less often than those by train",
    },
    {
      name: "sleep",
      rows: [["id", "Ward", "Slept badly"], ...people(wards, ["Never", "Rarely", "Some nights", "Most nights"])],
      text: `# Sleep on three wards\n\nOf 222 patients, ${pct(wards.Medical, 3)}% on the medical ward slept badly most nights, ${pct(wards.Surgical, 3)}% on the surgical ward and ${pct(wards["Day unit"], 3)}% of patients in the day unit.`,
      title: `${pct(wards.Medical, 3)}% of medical patients slept badly most nights`,
      lie: "Medical patients slept badly less often than surgical ones",
    },
    {
      name: "damage",
      rows: [["plot", "Soil", "Damage"], ...people(crops, ["Low", "Medium", "High"])],
      text: `# Slugs and soil\n\nDamage was high in ${pct(crops["Clay soil"], 2)}% of plots on clay, ${pct(crops["Sandy soil"], 2)}% on sand and ${pct(crops["Chalk soil"], 2)}% on chalk.`,
      title: "Clay had high damage more often than sandy or chalk soil",
      lie: "Clay had high damage less often than sandy or chalk soil",
    },
  ];
  for (const c of CASES) {
    const m = await material(`${c.name}.csv`, c.rows as Row[], c.text),
      offers = m.tables.flatMap((t) => formOf("within")!.offers(t, m));
    is(`${c.name}: is offered`, offers.length === 1, JSON.stringify(offers));
    const g = drawn("within", m, { title: c.title, strong: [] });
    // One answer of a hundred turns no "more" into "less". The names of the groups and of the steps stay, as a list's rows do, and are counted just below.
    const col = (n: string) => g!.data!.cols.find((q) => q.name === n)!.v!;
    keeps(
      c.name,
      g,
      /\d/.test(c.title) && g
        ? { edit: { part: "step", row: col("name").findIndex((v, i) => v === 0 && col("step")[i] === 0), to: 1 }, spare: ["words"] }
        : { spare: ["words", "edit"] },
    );
    if (g)
      for (const w of [720, 340]) {
        const n = besideNames(
          figure(g, [w], { id: "v" })
            .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
            .replace(/<div class="gx-sr">[\s\S]*$/, " ")
            .replace(/ aria-label="[^"]*"/g, ""),
        );
        is(`${c.name}: beside the groups' names there are 40 words at most at ${w}`, n <= 40, String(n));
      }
    is(`${c.name}: the student's title stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
    const lie = drawn("within", m, { title: c.lie, strong: [] });
    is(`${c.name}: a title that says the opposite gives way`, lie?.recipe.origin === "code", lie ? fill(lie.recipe.title, lie.recipe) : "");
  }
  {
    const m = await material("late.csv", CASES[0]!.rows as Row[], CASES[0]!.text),
      g = drawn("within", m, { title: CASES[0]!.title, strong: [] });
    is(
      "a group of eight has no share",
      !!g &&
        !formOf("within")!
          .facts(read(g))
          .some((f) => f.key === "share:Tram"),
    );
    is("and everybody is still a dot", !!g && figure(g, [720], { id: "v" }).drawings[0]!.hits.x.length === 189);
  }

  /* the same answers in codes, with the codebook on a sheet of its own */
  const codes = people(bus, [1, 2, 3, 4]).map((r, i) => [r[0]!, Object.keys(bus).indexOf(String(r[1])) + 1, i % 31 === 30 ? 99 : r[2]!] as Row),
    book: Row[] = [
      ["variable", "question", "code", "meaning"],
      ["Q1_came", "How do you come to work?", 1, "Bus"],
      ["Q1_came", "How do you come to work?", 2, "Train"],
      ["Q1_came", "How do you come to work?", 3, "Bicycle"],
      ["Q1_came", "How do you come to work?", 4, "Tram"],
      ["Q2_late", "How often were you late this month?", 1, "Never"],
      ["Q2_late", "How often were you late this month?", 2, "Rarely"],
      ["Q2_late", "How often were you late this month?", 3, "Sometimes"],
      ["Q2_late", "How often were you late this month?", 4, "Often"],
      ["Q2_late", "How often were you late this month?", 99, "No answer"],
    ];
  const report = "# Who is late\n\nI asked 189 workers how they came to work and how often they were late.",
    survey = (heads: string[]) => csv("survey.csv", [heads, ...codes]);
  {
    const m = await readAll([survey(["id", "Q1_came", "Q2_late"]), csv("codebook.csv", book), file("report.md", report)]),
      t = m.tables.find((q) => q.n > 100)!,
      [came, late] = ["Q1_came", "Q2_late"].map((n) => t.cols.find((c) => c.name === n)!);
    is(
      "codes read as the words of the codebook",
      came!.levels!.join() === "Bus,Train,Bicycle,Tram" && late!.levels!.join() === "Never,Rarely,Sometimes,Often",
      `${came!.levels} / ${late!.levels}`,
    );
    is("a code that only names something has no size left", !came!.num && !came!.ordered);
    is("steps keep their order", !!late!.ordered);
    is("no answer is a gap, never an answer", late!.gaps === codes.filter((r) => r[2] === 99).length, String(late!.gaps));
    is("a column is called what it asks", came!.say === "How do you come to work", came!.say);
  }
  {
    const m = await readAll([
        survey(["id", "Q1_came", "Q2_late"]),
        csv(
          "codebook.csv",
          book.filter((r) => r[2] !== 4),
        ),
        file("report.md", report),
      ]),
      t = m.tables.find((q) => q.n > 100)!;
    is("a code the codebook doesn't have leaves the column as it is", !t.cols.find((c) => c.name === "Q1_came")!.levels?.includes("Bus"));
  }
  {
    const m = await readAll([
        survey(["id", "Q1_came", "Q2_late"]),
        csv("prices.csv", [
          ["item", "note", "code", "meaning"],
          ["Desk", "for one", 1, "Bus"],
          ["Desk", "for two", 2, "Train"],
          ["Lamp", "small", 3, "Bicycle"],
          ["Lamp", "large", 4, "Tram"],
        ]),
        file("report.md", report),
      ]),
      t = m.tables.find((q) => q.n > 100)!;
    is("a list that names none of the columns is no codebook", !t.cols.find((c) => c.name === "Q1_came")!.levels?.includes("Bus"));
  }
  const NOT: [string, Row[], string][] = [
    ["no shares in the write-up", CASES[0]!.rows as Row[], "# Who is late\n\nI asked 189 workers how they came and how often they were late."],
    ["shares that aren't the file's", CASES[0]!.rows as Row[], "# Who is late\n\nNationally 91% of workers drive, 3% take the train and 1% cycle."],
    [
      "answers with no order",
      [["id", "Town", "Drink"], ...people({ Hull: [20, 10, 10], York: [10, 20, 10] }, ["Tea", "Coffee", "Water"])],
      "# Drinks\n\n50% of people in Hull had tea, and 25% of people in York.",
    ],
    [
      "one group alone",
      [["id", "Town", "Late"], ...people({ Hull: [20, 10, 10] }, ["Never", "Sometimes", "Often"])],
      "# Late\n\n25% of people in Hull were often late and 50% never were.",
    ],
  ];
  for (const [name, rows, text] of NOT) {
    const m = await material("notes.csv", rows, text);
    is(`${name}: no such offer`, !m.tables.some((t) => formOf("within")!.offers(t, m).length));
  }
});
