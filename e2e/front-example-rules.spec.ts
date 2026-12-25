import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";
import { demoExhbts } from "../lib/exhbt";
import { numbersIn, numbersInDoc } from "../lib/exhbt/verify";
import { WINTER_DAYS } from "../lib/front/example-data";
import { checked } from "../components/graphs/drawn";
import { barsOf, EXAMPLES, foundTitle, graphOf } from "../lib/front/example-graphs";
import { exampleOf, exampleOrder, exampleProject } from "../lib/front/example-project";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { arrangeTiles } from "../lib/portfolio-tiles";
import { reached, ROOT } from "./imports";

/* The example, as What is an exhbt?, How to read an exhbt and /demo show it (decision 0051). It opens no page. */

const power = demoExhbts.find((e) => e.slug === "power-demand")!;
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");
const REPORT = "components/front/Report.tsx";
/** The report's words, without its code. */
const report = read(REPORT)
  .slice(read(REPORT).indexOf("return ("))
  .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
  .replace(/<Said \/>/g, "34 hours")
  .replace(/<ExampleGraph[^>]*\/>|<[^>]+>/g, " ");

test("the sentence the line starts from says what the third step says", () => {
  expect(read(REPORT)).toContain('<span className="front-report-said">34 hours</span>');
  // what.css marks the third step, and the line ends there.
  expect(power.doc.flow[2]).toEqual({ step: "Fitted a heat-loss term", detail: "34-hour thermal lag" });
});

test("every number in the report is the project's, but for three nobody else says", () => {
  const known = new Set([...numbersInDoc(power.doc), String(WINTER_DAYS.heat.length)]);
  // The delays Alex tried (0 to 96) and the half-hours in an ordinary day.
  const own = ["0", "96", "48"];
  const strange = [...new Set(numbersIn(report))].map((n) => n.replace("%", "")).filter((n) => ![...known].some((k) => k.replace("%", "") === n));
  // "Figure 1".
  expect(strange.filter((n) => n !== "1").sort()).toEqual([...own].sort());
});

test("its figure's caption is right: 182 days, 4.1% on average by the calendar and 2.6% with heat loss", () => {
  const mean = (of: readonly number[]) => (of.reduce((a, b) => a + b, 0) / of.length / 100).toFixed(1);
  expect(WINTER_DAYS.heat).toHaveLength(182);
  expect([mean(WINTER_DAYS.calendar), mean(WINTER_DAYS.heat)]).toEqual(["4.1", "2.6"]);
  expect(foundTitle("power-demand")).toBe("Error down from 4.1% to 2.6%");
});

test("every new theme has a place for each of the four projects, and the rows are full", () => {
  expect(NEW_THEMES).toHaveLength(8);
  for (const t of NEW_THEMES) {
    const places = arrangeTiles(t.parts!.vars, EXAMPLES.length).map((p) => p.wide);
    const rows = new Map<number, number>();
    for (const p of places) rows.set(p.row, (rows.get(p.row) ?? 0) + p.span);
    expect([...rows.values()], t.id).toEqual([...rows.values()].map(() => 12));
  }
});

/** Runs with the two switches as given, then puts them back. */
function withSwitches<T>(story: string | undefined, graphs: string | undefined, run: () => T): T {
  const was = { EXHBT_STORY: process.env.EXHBT_STORY, EXHBT_GRAPHS: process.env.EXHBT_GRAPHS };
  const put = (all: Record<string, string | undefined>) => {
    for (const [k, v] of Object.entries(all)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  };
  try {
    put({ EXHBT_STORY: story, EXHBT_GRAPHS: graphs });
    return run();
  } finally {
    put(was);
  }
}

test("a project's page has the graph its tile has, and the engine's only while graphs are on", () => {
  for (const key of EXAMPLES) {
    const graphIn = (d: ReturnType<typeof exampleProject>["doc"]) => d.sections.filter((s) => s.kind === "graph");
    const [off, on] = [undefined, "on"].map((graphs) => withSwitches("on", graphs, () => exampleProject(key)));
    expect(graphIn(off!.doc).map((s) => [s.chart, s.recipe]), key).toEqual([[barsOf(key), undefined]]);
    expect(off!.files.size, key).toBe(0);
    const [graph] = graphIn(on!.doc);
    expect(graph!.chart, key).toEqual(barsOf(key));
    // What is handed to the drawing holds up, whether its rows are in the project or beside it.
    const data = graph!.recipe!.data!;
    const rows = "in" in data ? data.in : on!.files.get(data.file)!.rows;
    expect(rows, key).toBe(graphOf(key).rows);
    expect(checked(graph!.recipe, rows), key).not.toBeNull();
  }
});

test("nothing else of a project is changed on its page: its words, its steps and the rest of its sections", () => {
  for (const key of EXAMPLES) {
    const { doc } = exampleOf(key);
    const [told, plain] = ["on", undefined].map((story) => withSwitches(story, undefined, () => exampleProject(key).doc));
    expect([told!.story, plain!.story], key).toEqual([true, undefined]);
    for (const got of [told!, plain!]) {
      const rest = (d: typeof doc) => ({ ...d, story: undefined, sections: d.sections.filter((s) => s.kind !== "graph") });
      expect(rest(got), key).toEqual(rest(doc));
    }
  }
});

test("the projects follow one another in the order the example's page has them", () => {
  for (const t of [...NEW_THEMES, ...PORTFOLIO_THEMES]) expect([...exampleOrder(t)].sort(), t.id).toEqual([...EXAMPLES].sort());
  expect(exampleOrder(NEW_THEMES[0]!)).toEqual(["small-planets", "galaxy-distances", "power-demand", "volunteer-rota"]);
  expect(exampleOrder(PORTFOLIO_THEMES[0]!)).toEqual(EXAMPLES);
});

test("no project page is sent the check of a whole project for the sake of its pictures' captions", () => {
  // Words are drawn in the browser too, under a picture that opens larger. The check of a link has a file of its own for that.
  const sent = reached("components/portfolio/ImageZoom.tsx", "browser");
  expect([...sent.keys()]).toContain("components/exhbt/RichText.tsx");
  expect([...sent.keys()].filter((f) => f === "lib/exhbt/blocks.ts")).toEqual([]);
});

test("a project stands in the column a person's own project page has", () => {
  const column = /mx-auto max-w-\[64rem\] [^"]*/;
  const theirs = column.exec(read("app/(portfolio)/p/[username]/[slug]/layout.tsx"))![0];
  expect(theirs).toContain("sm:pt-12");
  expect(read("components/front/ExampleProject.tsx")).toContain(`"${theirs} print:max-w-none print:p-0"`);
});
