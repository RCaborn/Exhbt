import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { layout, type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { firstView, offShape, redrawn, sameAsTheirs } from "../lib/graphs/first";
import { readFile, type RawTable } from "../lib/graphs/read";
import { seenIn } from "../lib/graphs/seen";
import { asked, askedOf } from "./fixtures/graphs/cases/r16-first-kit";
import { ask, besideWhich, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";
import { everyGraph } from "./fixtures/graphs/cases/r16-shape-kit";
import { SHAPED } from "./fixtures/graphs/cases/where";

/**
 * Which picture opens first, with a data file and the student's own graph in the report. Theirs decides the shape, and any other view waits as "how". Where they drew
 * no graph, a scale of tens waits too, unless the write-up speaks of one or the values run over more than a thousandfold.
 */
test("which picture opens first, with a data file and the student's own graph in the report", async () => {
  test.setTimeout(240_000);
  const report = await readFile({ name: "report.pdf", bytes: new Uint8Array(readFileSync(join(SHAPED, "521-report.pdf"))) }),
    theirs = report.tables.filter((t) => t.theirs),
    graph = theirs[0]!,
    WROTE = "Six volunteers took one tablet each. The peak came between one and two hours, and every line had fallen a long way by eight hours.",
    rows = graph.rows.map((r): (string | number)[] => [r[2]!, Number(r[0]), Number(r[1])]),
    data = await withFile("plasma.csv", [["Volunteer", "Time (h)", "Plasma ibuprofen (mg/L)"], ...rows], WROTE),
    file = { table: "T1", y: "Plasma ibuprofen (mg/L)", x: "Time (h)", by: "Volunteer" },
    words = {
      kind: "lines" as const,
      title: "Every volunteer had a peak within two hours",
      measure: "Plasma ibuprofen (mg/L)",
      oneIs: "volunteer",
      acrossName: "Time (h)",
    },
    plainView = ask(data, { ...words, file });
  is("the file's own numbers draw the lines", !!plainView.g, plainView.cant);
  const g = plainView.g!;
  is("their graph is found by its readings", sameAsTheirs(g, theirs) === graph);
  const other = { ...graph, rows: graph.rows.map((r) => [r[0]!, String(Number(r[1]) * 1.4 + 3), r[2]!]) } as RawTable;
  is("a graph of other numbers isn't it", sameAsTheirs(g, [other]) === null);

  /* The scale of tens, asked for over the file's readings. */
  const ten: Checked = { ...g, recipe: { ...g.recipe, set: { ...g.recipe.set, log: "log" } } },
    views = firstView([ten, g], theirs);
  is("two views come back", views.views.length === 2 && views.theirs === graph);
  is(
    "the first keeps their shape",
    views.views[0]!.view === "first" && offShape(graph, views.views[0]!.g).length === 0,
    ...offShape(graph, views.views[0]!.g),
  );
  is(
    "and it is ours from the file, not a copy of their picture",
    views.views[0]!.g.recipe.set!.theirs !== true && !views.views[0]!.g.recipe.set!.log,
  );
  is("the scale of tens waits", views.views[1]!.view === "how" && views.views[1]!.g === ten);
  const alone = firstView([ten], theirs);
  is(
    "with nothing of ours in their shape their own graph is drawn again",
    alone.views.length === 2 && alone.views[0]!.g.recipe.set!.theirs === true && alone.views[0]!.view === "first" && alone.views[1]!.view === "how",
  );
  const none = firstView([ten, g], [other]);
  is("with no graph of theirs the order stays", none.views[0]!.g === ten && none.views[0]!.view === "first" && !none.theirs);

  /* The names go with the file's. */
  const long = await withFile(
      "plasma.csv",
      [["Volunteer", "Time (h)", "Plasma ibuprofen (mg/L)"], ...rows.map((r) => [`Person ${String(r[0]).slice(1)}`, r[1]!, r[2]!])],
      WROTE,
    ),
    renamed = ask(long, { ...words, file });
  is("lines the file calls something else are still theirs", !!renamed.g && sameAsTheirs(renamed.g, theirs) === graph, renamed.cant);
  const v2 = firstView([renamed.g!], theirs);
  is("and keep their shape", v2.views.length === 1 && v2.views[0]!.g.recipe.set!.theirs !== true, v2.views.length);

  /* A lost reading. */
  const bad = { ...graph, theirs: { ...graph.theirs!, missing: ["a fitted line"] } } as RawTable,
    no = redrawn(bad);
  is("a graph with something we can't place stays a picture", "cant" in no && /a fitted line/.test(no.cant));
  const cant = firstView([ten], [bad]);
  is("and then nothing of ours opens first", !!cant.cant && cant.views.every((v) => v.view === "how"));

  /* A scale of tens with no graph of theirs. */
  const cells = (last: string) => [
      ["Day 0", "120", "90"],
      ["Day 1", "340", "210"],
      ["Day 2", "1100", "600"],
      ["Day 3", last, "1700"],
    ],
    table = (last: string) =>
      `| Day | Strain A | Strain B |\n|---|---|---|\n${cells(last)
        .map((r) => `| ${r.join(" | ")} |`)
        .join("\n")}\n`,
    grown = async (text: string, last = "3600") =>
      askedOf(await wrote(`${text}\n\n${table(last)}`), {
        kind: "lines",
        title: "Strain A grew faster than strain B",
        measure: "Cells",
        across: ["Day 0", "Day 1", "Day 2", "Day 3"],
        scale: "log",
        oneIs: "strain",
        rows: [
          ["Strain A", "120", "340", "1100", last],
          ["Strain B", "90", "210", "600", "1700"],
        ],
      }),
    scaleOf = (c: Checked) => layout(c, 720).scene.shown!.up,
    quiet = await grown("We counted the cells of two strains each day. The doubling time was 15 hours.");
  is("with no word of it the plain scale opens", asked(quiet) && scaleOf(quiet.g) === "numbers");
  is("and the scale of tens is the second view", asked(quiet) && !!quiet.how && scaleOf(quiet.how) === "tens");
  for (const text of [
    "We plotted the counts on a log scale.",
    "Counts are shown on a logarithmic axis.",
    "The semi-log plot is a straight line.",
    "Growth ran over two orders of magnitude.",
  ]) {
    const q = await grown(text);
    is(`it opens at once after "${text}"`, asked(q) && scaleOf(q.g) === "tens" && !q.how);
  }
  const wide = await grown("We counted the cells each day.", "360000");
  is("and where the values run over more than a thousandfold", asked(wide) && scaleOf(wide.g) === "tens");
  for (const text of ["We logged the counts each day.", "The log book holds the counts.", "The half-life was two days."]) {
    const q = await grown(text);
    is(`but not after "${text}"`, asked(q) && scaleOf(q.g) === "numbers");
  }

  /* Names where the lines stand apart. */
  const namesOn = (c: Checked) => {
      const { scene, svg } = layout(c, 720),
        all = seenIn(scene.shown!, svg).named;
      return { all, right: scene.shown!.frame[2], xs: all.map((n) => Math.max(...n.marks.map((k) => scene.shown!.marks[k]!.x))) };
    },
    beside = besideWhich(g);
  is(
    "six lines that end together are each named beside their own line",
    beside.length === 6 && beside.every((n) => n.inside && n.nearest === n.name),
    ...beside.map((n) => `${n.name} beside ${n.nearest}`),
  );
  is("so that no sentence has to say where the names stand", !/named at/.test(plainView.words), plainView.words.slice(0, 200));
  // The heading over the names says what they are: a line is called a site only where the student calls it one.
  const apart = await wrote("| Site | 1 | 2 | 3 |\n|---|---|---|---|\n| North | 10 | 14 | 30 |\n| South | 12 | 13 | 15 |\n"),
    two = ask(apart, {
      kind: "lines",
      title: "North passed South",
      measure: "Visits",
      across: ["1", "2", "3"],
      acrossName: "Week",
      oneIs: "site",
      rows: [
        ["North", "10", "14", "30"],
        ["South", "12", "13", "15"],
      ],
    });
  is(
    "lines that end apart are named at their ends",
    !!two.g &&
      namesOn(two.g).all.length === 2 &&
      namesOn(two.g).xs.every((x) => Math.abs(x - namesOn(two.g!).right) < 1) &&
      /Each line is one site/.test(two.words),
    two.cant,
  );

  /* Bars of theirs, and a picture of ours that says the same numbers with dots. */
  const all = await everyGraph(),
    barsOf = all.find((o) => o.id === "p13-bars-err#0")!.table,
    each = barsOf.rows.map((r) => [r[0]!, r[1]!]),
    dots = ask(await withFile("groups.csv", [["Group", "Height (cm)"], ...each], "We measured each group."), {
      kind: "dots",
      title: "The groups differ",
      measure: "Height (cm)",
      oneIs: "group",
      file: { table: "T1", y: "Height (cm)", x: "", by: "Group" },
    });
  is("dots of the same numbers are drawn", !!dots.g, dots.cant);
  is("their bars are found by the numbers", !!dots.g && sameAsTheirs(dots.g, [barsOf]) === barsOf);
  if (dots.g) {
    const v = firstView([dots.g], [barsOf]).views;
    is("but bars don't become dots", v.length === 2 && v[0]!.g.recipe.set!.theirs === true && v[1]!.view === "how", v.length);
  }

  /* Small numbers on a scale of tens. */
  const tens = all.find((o) => o.id === "p26-log#0")!.table,
    little = {
      ...tens,
      rows: tens.rows.map((r) => [r[0]!, String(Number(r[1]) * 1e-6), ...r.slice(2)]),
      theirs: { ...tens.theirs!, up: { ...tens.theirs!.up, ends: tens.theirs!.up.ends.map((v) => v * 1e-6) as [number, number] } },
    } as RawTable,
    q = redrawn(little);
  is("small numbers on a scale of tens are drawn", !("cant" in q), "cant" in q ? q.cant : "");
  if (!("cant" in q)) {
    const { html } = figure(q.g, [720], { id: "little" });
    is(
      "and none of them is written as nought",
      !/<td>0\.?0*<\/td>/.test(html) && /<td>\d(?:\.\d)?\u00a0\u00d7\u00a010\u207b[\u2070\u00b9\u00b2\u00b3\u2074-\u2079]/.test(html),
      (html.match(/<td>[^<]*/g) ?? []).slice(0, 5).join(" "),
    );
  }
});
