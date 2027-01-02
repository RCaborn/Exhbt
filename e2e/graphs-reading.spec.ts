import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { drawGraph } from "../components/graphs/drawn";
import { numbers } from "../components/graphs/numbers";
import { keyFigureOf } from "../lib/portfolio-home";
import { contrastRatio, ALL_THEMES, DEFAULT_THEME } from "../lib/portfolio-themes";
import { NEW_THEMES } from "../lib/every-theme";
import { graphPairs, graphVars } from "../lib/graph-vars";
import type { Checked } from "../components/graphs/draw";
import { project, sectionOf } from "./graphs-reading";
import { FIXTURES, is } from "./graphs";

// What a reader is given with a graph (decision 0046): the numbers and where they were read from, the small drawing on
// a person's page, and marks that can be seen. No page is opened; e2e/graphs-reading-page.spec.ts opens them.

type Kept = { id: string; show: string } & Partial<Record<"every" | "plain", Checked>>;
const kept = readdirSync(join(FIXTURES, "kept")).sort().map((f) => JSON.parse(readFileSync(join(FIXTURES, "kept", f), "utf8")) as Kept);
const shown = kept.map((k) => ({ id: k.id, g: (k.show === "every" ? k.every : k.plain) ?? k.plain ?? k.every! }));
const of = (id: string) => shown.find((k) => k.id.startsWith(id))!.g;
const cells = (html: string) => html.replace(/<\/t[hd]>/g, "|").replace(/<\/tr>/g, "\n").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<");

test("the numbers say what they were read from and which part of it, and never by the file's own name", () => {
  for (const { id, g } of shown) {
    const { from } = g.recipe, said = /<p>([^<]*)<\/p>$/.exec(numbers(g))?.[1] ?? "";
    if (from.kind === "typed") is(`${id} is from the write-up`, said === "These numbers are in the write-up.", said);
    else is(`${id} names no file`, !!from.file && !said.includes(from.file) && / comes? from \S/.test(said), said);
  }
  const last = (id: string) => /<p>([^<]*)<\/p>$/.exec(numbers(of(id)))![1];
  expect(last("01")).toBe("Pendulum length and time for 10 swings come from the data file.");
  expect(last("04")).toBe("Width and species come from the sheet “Visits” of the data file.");
  expect(last("26")).toBe("Autumn and gain in marks come from the sheet “3H and 3W” of the data file.");
  expect(last("12")).toBe("Distance along the beach from the west end and mean roundness (0–1) come from figure 2 on page 3 of the report.");
});

test("the numbers hold what the graph prints, and no number that only places a line", () => {
  // A row of dates is its events, each as the write-up dates it.
  expect(cells(numbers(of("09")))).toContain("Lowe ruling|14 November 1879|");
  // A reading below what the meter can tell is printed as it was written, never as the limit itself.
  expect(cells(numbers(of("28")))).toContain("R1 Spring head|<0.1|");
  expect(cells(numbers(of("21")))).toContain("|15.6|30.1|");
  // Where one stretch ends and the next begins is a place on the axis.
  for (const id of ["07", "08", "26", "31"]) is(`${id} lists no edge`, !/\|Smallest\|(?:10\.5|3 Jul 2025|15|7\.5)\|/.test(cells(numbers(of(id)))), cells(numbers(of(id))));
});

test("the small print is each drawing's own where they differ", () => {
  const drawn = shown.map(({ id, g }) => ({ id, html: drawGraph(g.recipe, g.data, DEFAULT_THEME)!.html }));
  const own = drawn.filter((d) => /<span data-said(?: data-few="\d+")?><span data-size="phone">/.test(d.html));
  expect(own.map((d) => d.id.slice(0, 2))).toContain("03");
  for (const { id, html } of own) for (const size of ["phone", "mid", "wide"]) is(`${id}: ${size}`, html.split("<figcaption")[1]!.includes(`<span data-size="${size}">`));
});

test("a card shows the graph's small drawing, and a project without one its chart", () => {
  const s = sectionOf("08"), figure = keyFigureOf(project(s));
  expect(figure).toMatchObject({ kind: "chart", chart: s.chart, sketch: { value: s.recipe!.sketch!.value } });
  const plain = { ...s, recipe: undefined };
  expect(keyFigureOf(project(plain))).toEqual({ kind: "chart", chart: s.chart });
  // Protected numbers are never sketched, whatever the project holds.
  expect(keyFigureOf(project({ ...s, chart: { ...s.chart, protect: "index" } as typeof s.chart }))).not.toHaveProperty("sketch");
  expect(keyFigureOf(project({ ...s, recipe: { ...s.recipe!, sketch: { ...s.recipe!.sketch!, soft: '"/><script>' } } }))).not.toHaveProperty("sketch");
});

test("every look's marks can be told from its card and from each other", () => {
  const short: string[] = [];
  for (const t of [...ALL_THEMES, ...NEW_THEMES]) {
    const v = graphVars(t), on = (c: string) => contrastRatio(c, v["--g-ground"]!);
    is(`${t.id}: the finding`, on(v["--g-strong"]!) >= 4.5, on(v["--g-strong"]!).toFixed(2));
    is(`${t.id}: the words`, on(v["--g-muted"]!) >= 4.5 && on(v["--g-ink"]!) >= 7, on(v["--g-muted"]!).toFixed(2));
    const { more, paper } = graphPairs(t);
    is(`${t.id}: more contrast`, on(more.soft) >= 3 && on(more.strong) >= 4.5, `${on(more.soft).toFixed(2)}`);
    is(`${t.id}: on paper`, contrastRatio(paper.soft, "#ffffff") >= 3 && contrastRatio(paper.strong, "#ffffff") >= 4.5);
    if (on(v["--g-soft"]!) < 3) short.push(t.id);
  }
  // The brand's own lighter green is as DESIGN.md has it, with a darker pair for paper and for a reader who asks.
  expect(short).toEqual(["exhbt", "exhbt2"]);
});
