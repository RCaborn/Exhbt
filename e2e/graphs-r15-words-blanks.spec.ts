import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { byWide } from "../lib/graphs/forms/cross";
import { file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { SPRINT, drawnFrom, sprintReport, sprints } from "./fixtures/graphs/cases/r15-words-kit";

/** A blank stays blank, with no words about it, and code never draws a picture that nobody asked for. */
test("a blank stays blank, with no words about it, and code never draws a picture that nobody asked for", async () => {
  const ABOUT = /\bmissing\b|\bno (?:figures?|numbers?|values?|readings?) (?:at|for|between|where)\b|\bblank|\bempty\b|open ring|read as none/i;

  /* 1. A line with a month missing. */
  const rain = await drawnFrom(
    "# Rain\n\n| Month | Leeds (mm) | Hull (mm) |\n| --- | --- | --- |\n| January | 60 | 41 |\n| February | 55 | |\n| March | 48 | 39 |\n| April | 52 | 44 |\n| May | 61 | 47 |\n\nLeeds was wetter than Hull in each month.\n",
    "",
    {
      kind: "line",
      title: "Leeds was wetter than Hull",
      measure: "Rain (mm)",
      across: ["January", "February", "March", "April", "May"],
      rows: [
        ["Leeds", ["60", "55", "48", "52", "61"]],
        ["Hull", ["41", "", "39", "44", "47"]],
      ],
    },
  );
  is("the lines are drawn", !!rain.d.plain, rain.d.questions.join(" "));
  is("nothing is said of the gap", !ABOUT.test(rain.plain), rain.plain);
  const nums = rain.d.plain!.data!.cols.filter((c) => c.type === "number").flatMap((c) => c.v ?? []);
  is("the blank is nobody's number", nums.length === 0 || nums.includes(null), JSON.stringify(rain.d.plain!.data));
  const svg = figure(rain.d.plain!, [720], { id: "b" }).drawings[0]!.svg;
  is("no dashes stand in for it", !/stroke-dasharray/.test(svg) && !/gx-gap/.test(svg));

  /* 2. A row with one of its two numbers missing. */
  const towns = await drawnFrom(
    "# Rain\n\n| Town | Spring (mm) | Autumn (mm) |\n| --- | --- | --- |\n| Leeds | 60 | 81 |\n| Hull | 55 | |\n| York | 48 | 69 |\n\nAutumn was wetter than spring.\n",
    "",
    {
      kind: "bars",
      title: "Autumn was wetter than spring",
      measure: "Rain (mm)",
      across: ["Spring", "Autumn"],
      rows: [
        ["Leeds", ["60", "81"]],
        ["Hull", ["55", ""]],
        ["York", ["48", "69"]],
      ],
    },
  );
  is("nor of a number missing from a row", !!towns.d.plain && !ABOUT.test(towns.plain), towns.plain);

  /* 3. A blank the planner left where the source has a number is still a blank. */
  const left = await drawnFrom(
    "# Rain\n\n| Town | Spring (mm) | Autumn (mm) |\n| --- | --- | --- |\n| Leeds | 60 | 81 |\n| Hull | 55 | 93 |\n| York | 48 | 69 |\n\nAutumn was wetter than spring.\n",
    "",
    {
      kind: "bars",
      title: "Autumn was wetter than spring",
      measure: "Rain (mm)",
      across: ["Spring", "Autumn"],
      rows: [
        ["Leeds", ["60", "81"]],
        ["Hull", ["55", ""]],
        ["York", ["48", "69"]],
      ],
    },
  );
  is("code doesn't put the number in", !/\b93\b/.test(left.plain), left.plain);

  /* 4. An empty cell of a square of counts is no nought. */
  const { paper: square } = await planOf([
      file("report.md", "# Birds\n\nCounts.\n"),
      file("birds.csv", "Bird,Wood,Field\nWren,4,2\nLark,,9\nRook,3,\n"),
    ]),
    t = square.m.tables[0]!,
    cells = byWide(t, t.cols[0]!, t.cols.filter((c) => c.num).slice(0, 2), "count");
  is("empty stays empty", cells.cell[1]![0] === null && cells.cell[2]![1] === null, JSON.stringify(cells.cell));
  is("and nothing is said of it", !cells.notes.length);

  /* 5. No picture of code's own choice. */
  const { paper } = await planOf([
      file("report.md", sprintReport("They ran.")),
      file(
        "rows.csv",
        sprints("Pupil", (i) => `P${i + 1}`),
      ),
    ]),
    plan = (more: object) => ({
      finding: SPRINT.title,
      acrossName: "",
      rowIs: "",
      rowsAre: "",
      strong: [],
      limit: { value: "", name: "", on: "" },
      note: { text: "", on: "", at: "" },
      tested: "",
      across: [],
      ...SPRINT,
      rows: [] as { name: string; values: string[] }[],
      file: { table: "", form: "", x: "", y: [] as string[], by: "" },
      ...more,
    }),
    none = (what: string, a: unknown) => {
      const d = graphOf(paper.m, paper, a);
      is(what, !d.plain && !d.every, d.plain?.recipe.title ?? d.every?.recipe.title);
    };
  none("no answer: no picture", undefined);
  none("an answer that isn't one: no picture", { nonsense: true });
  none("a plan with no numbers and no columns: no picture", plan({}));
  none(
    "numbers the source hasn't got: no picture",
    plan({
      rows: [
        { name: "Before", values: ["31.7"] },
        { name: "After", values: ["28.4"] },
      ],
    }),
  );
  none("a column the file hasn't got: no picture", plan({ kind: "picture", file: { table: "T9", form: "O7", x: "", y: ["Speed"], by: "" } }));
});
