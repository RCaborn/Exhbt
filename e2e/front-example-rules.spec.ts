import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";
import { demoExhbts } from "../lib/exhbt";
import { numbersIn, numbersInDoc } from "../lib/exhbt/verify";
import { WINTER_DAYS } from "../lib/front/example-data";
import { EXAMPLES, foundTitle } from "../lib/front/example-graphs";
import { arrangeTiles } from "../lib/portfolio-tiles";
import { ROOT } from "./imports";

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
