import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { cellIn, cellText, copiedRow, rowMore, rowOut, rowsOf, rowsSaid, standsOn, type GraphSection } from "../components/exhbt-editor/figures/graph/edit";
import { graphsFrom } from "../components/exhbt-editor/figures/graph/from-files";
import { wordsOf } from "../components/exhbt-editor/figures/graph/words";
import type { Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { numbers } from "../components/graphs/numbers";
import { chartIssues } from "../lib/exhbt/charts";
import { checkGraph, newGraphSection } from "../lib/graph-check";
import { twinOf } from "../lib/graph-twin";
import { unsettled } from "../lib/graph-values";
import "../lib/graphs/forms/all";

/*
 * A student must never be led to publish something untrue, and a reader must never read it: what an edit of a newer kind of graph refuses,
 * what it takes away and says so, what the check sheet calls each number, and what stands in for the graph where it can't be drawn.
 */
const own = JSON.parse(readFileSync("e2e/fixtures/graphs/own.json", "utf8")) as (Checked & { id: string })[];
function sectionOf(id: string): GraphSection {
  const g = own.find((q) => q.id === id)!, c = checkGraph(g.recipe, g.data);
  if (!c.ok) throw new Error(c.why);
  return newGraphSection("graph-1", c, c.rows && { in: c.rows }, {}) as GraphSection;
}
const title = (s: GraphSection) => wordsOf(s.recipe!.title, s.recipe!).text;
const was = (s: GraphSection, col: string, i: number) => cellText(rowsOf(s.recipe)!.cols.find((c) => c.name === col)!, i);

test("a value that can't be is refused, each with its own reason", () => {
  const no: [string, string, number, string, string][] = [
    ["211", "low", 0, "9", "The low end is above the high end."],
    ["211", "est", 0, "20", "The estimate is above its own range."],
    ["212", "time", 0, "-3", "A time can't be below nought."],
    ["213", "hit", 0, "3", "Fell within 6 months is 0 or 1 in every other row, so it can't be 3 here."],
    ["222", "at", 0, "400", "A direction has to be from 0 to 360°."],
    ["223", "a", 0, "-5", "A share can't be below nought, so this row isn't drawn."],
    ["224", "b1", 4, "2024-10-01", "The end is before the start."],
    ["225", "t", 2, "2108", "This year is still to come, and the graph shows what has happened."],
    ["230", "was", 0, "9999", "Goniometer is an angle, so it can't be past 360 degrees."],
  ];
  for (const [id, col, i, to, why] of no) expect(cellIn(sectionOf(id), col, i, to), `${id} ${col}`).toEqual({ ok: false, why });
});

test("a row the graph has to leave out says so beside it", () => {
  const m = cellIn(sectionOf("223"), "a", 0, "90");
  if (!m.ok) throw new Error(m.why);
  expect(rowsSaid(m.section.recipe!, rowsOf(m.section.recipe)!)[0]).toBe("The three parts come to 176%, and they have to come to 100%, so this row isn't drawn.");
  const more = rowMore(sectionOf("219"));
  if (!more.ok) throw new Error(more.why);
  expect(rowsSaid(more.section.recipe!, rowsOf(more.section.recipe)!).at(-1)).toBe("This row is empty, so it isn't on the graph yet.");
});

test("a row that starts as a copy says so until it has its own numbers, and is never passed off as measured", () => {
  const s = sectionOf("209"), n = rowsOf(s.recipe)!.rows, m = rowMore(s);
  if (!m.ok) throw new Error(m.why);
  const rows = rowsOf(m.section.recipe)!;
  expect(copiedRow(rowsOf(s.recipe)!)).toBe(-1);
  expect(m.told).toContain("The new row is on the graph as a copy of the last one. Type its own numbers, or remove it.");
  expect(copiedRow(rows)).toBe(n);
  expect(rowsSaid(m.section.recipe!, rows).at(-1)).toBe("This row is still a copy of the one above. Type its own numbers, or remove it.");
  const typed = cellIn(m.section, "s1", n, "1");
  if (!typed.ok) throw new Error(typed.why);
  expect(copiedRow(rowsOf(typed.section.recipe)!)).toBe(-1);
  const out = rowOut(m.section, n);
  expect(out.ok && out.section).toEqual(s);
  for (const g of own) if (g.data) expect(copiedRow(g.data), g.id).toBe(-1);
});

test("steps that no longer come to the last total are put to the person, and settled when the rows agree again", () => {
  for (const g of own) if (g.data) expect(unsettled(g.recipe, g.data), g.id).toBe("");
  // The total itself, typed over. A line of the sum takes the total along (graphs-hand-edit.spec.ts).
  const s = sectionOf("226"), last = rowsOf(s.recipe)!.rows - 1, m = cellIn(s, "before", last, "9000");
  if (!m.ok) throw new Error(m.why);
  expect(unsettled(m.section.recipe!, rowsOf(m.section.recipe)!)).toMatch(/^The steps from .+ come to .+, but the last total is .+\. Which line needs putting right\?$/);
  const back = cellIn(m.section, "before", last, was(s, "before", last));
  if (!back.ok) throw new Error(back.why);
  expect(unsettled(back.section.recipe!, rowsOf(back.section.recipe)!)).toBe("");
});

test("a number changed in a network leaves the people and their links alone, and a person taken out takes theirs", () => {
  const s = sectionOf("219"), m = cellIn(s, "n", 0, "7");
  if (!m.ok) throw new Error(m.why);
  expect(title(m.section)).toBe(title(s));
  for (const n of ["name", "from", "to"]) expect(rowsOf(m.section.recipe)!.cols.find((c) => c.name === n)).toEqual(rowsOf(s.recipe)!.cols.find((c) => c.name === n));
  const out = rowOut(s, 0);
  expect(out.ok && out.told).toContain("S01 has gone, with the 13 links they had.");
});

test("a branch with others hanging from it can't go before they do, and the reason says how many", () => {
  const s = sectionOf("220"), rows = rowsOf(s.recipe)!, up = rows.cols.find((c) => c.name === "up")!, name = rows.cols.find((c) => c.name === "name")!;
  const i = name.v!.findIndex((v) => up.v!.includes(v)), m = rowOut(s, i);
  expect(m.ok ? "" : m.why).toMatch(/rows? hangs? from .+\. Move (it|them) to another branch or remove (it|them), and then this row can go\.$/);
});

test("a line whose number has changed gives the new one, the person is asked, and it is back with the number", () => {
  const s = sectionOf("214"), m = cellIn(s, "n", 0, "73");
  if (!m.ok) throw new Error(m.why);
  expect(s.recipe!.tested).toContain("702 answers");
  expect(m.section.recipe!.tested).toBe("710 answers from 22 learners on eight words");
  expect(m.told).toBe("The line under the graph gave 702 and now gives 710: “710 answers from 22 learners on eight words”. Is that right?");
  const back = cellIn(m.section, "n", 0, "65");
  expect(back.ok && back.section).toEqual(s);
  // The write-up's own sentence, which a press on the arrow would say.
  const arrow = cellIn(sectionOf("235"), "est", 0, "-0.59");
  expect(arrow.ok && arrow.told).toMatch(/A sentence from your write-up gives a number that has changed, so a press no longer shows it: “[^”]*0\.37[^”]*” Change your write-up too\./);
  if (!arrow.ok) throw new Error(arrow.why);
  // What a reader can see or press, at both widths, with the table behind the press.
  const g = { recipe: arrow.section.recipe!, data: rowsOf(arrow.section.recipe)! }, read = figure(g, [340, 720], { id: "t" }).html + numbers(g);
  expect(read).toContain("0.59");
  expect(read).not.toContain("0.37");
  const words = g.data.cols.find((c) => c.name === "words")!;
  expect(words.v!.map((v) => (v === null || v === undefined ? "" : words.levels![v]!)).join(" ")).not.toContain("0.37");
});

test("a title the rows no longer bear out gives way, and the person is told what the graph says now", () => {
  const s = sectionOf("226"), m = cellIn(s, "after", 0, "230000");
  if (!m.ok) throw new Error(m.why);
  expect(title(m.section)).not.toBe(title(s));
  expect(m.told).toContain(`The title said “${title(s)}”, and the numbers no longer show that. It now reads “${title(m.section)}”.`);
  const back = cellIn(m.section, "after", 0, was(s, "after", 0));
  expect(back.ok && back.told).toBe("Your title fits these numbers again, so it is back.");
  // A row that is only called something else keeps the title.
  const renamed = cellIn(sectionOf("211"), "name", 0, "In a club");
  expect(renamed.ok && title(renamed.section)).toBe(title(sectionOf("211")));
});

test("the check sheet calls each number something a person would, never a list of search words", () => {
  for (const { id } of own) {
    const s = sectionOf(id);
    for (const q of standsOn(s.recipe!, rowsOf(s.recipe))) {
      expect(q.what.trim(), `${id}: ${q.text}`).not.toBe("");
      expect(q.what, `${id}: ${q.text}`).not.toMatch(/\b(?:lost less below|gone, lost|cost lost|under over|ended, over)\b/);
    }
  }
  expect(standsOn(sectionOf("226").recipe!, rowsOf(sectionOf("226").recipe)).some((q) => /food sales/i.test(q.what))).toBe(true);
});

test("the line of where the numbers came from names every column by the file's own words", () => {
  const line = (id: string) => /<p>([^<]*)<\/p>$/.exec(numbers({ recipe: sectionOf(id).recipe!, data: rowsOf(sectionOf(id).recipe) }).replace(/<\/div>$/, ""))?.[1] ?? "";
  for (const { id } of own) expect(line(id), id).not.toMatch(/\b(?:[ab][01]|s\d|undefined)\b/);
  expect(line("224")).toContain("Planned start, planned finish, actual start and actual finish");
  expect(line("209")).toContain("Strongly disagree, disagree, neither agree nor disagree, agree and strongly agree");
});

test("the plain chart that stands in holds the rows and the columns its title is about", () => {
  const holds: Record<string, string[]> = {
    "209": ["I had time to get my proficiencies…", "31%"],
    "211": ["In a society", "4.4×"],
    "215": ["Inner, together", "13.7", "Outer, together", "4.8"],
    "224": ["Steel frame", "Handover", "20 days late"],
    "225": ["Renters' Rights Act", "2025"],
    "226": ["Food sales", "−£14,600", "Wages", "−£9,300"],
    "229": ["Folk"],
    "223": ["Top field", "River field", "Clay"],
  };
  for (const g of own) {
    const t = twinOf(g.recipe, g.data);
    expect(chartIssues(t, "chart"), g.id).toEqual([]);
    if (t.kind === "table") expect(new Set(t.columns.map((c) => c.toLowerCase())).size, `${g.id}: two columns under one heading`).toBe(t.columns.length);
    for (const w of holds[g.id] ?? []) expect(JSON.stringify(t).replace(/’/g, "'"), `${g.id}: ${w}`).toContain(w);
  }
});

test("another file with the same columns gives a newer kind again, with its own numbers", async () => {
  const file = (name: string, rows: (string | number)[][]) => ({ name, bytes: new TextEncoder().encode([["Factor", "Odds ratio", "95% CI lower", "95% CI upper", "p"], ...rows].map((r) => r.join(",")).join("\n")) });
  const first = await graphsFrom([file("one.csv", [["Has a mentor", 2.4, 1.5, 3.9, 0.001], ["Lives at home", 0.7, 0.4, 1.2, 0.2], ["Works weekends", 0.5, 0.3, 0.8, 0.01], ["First in family", 1.1, 0.7, 1.8, 0.6]])]);
  const made = first.choices.find((c) => c.recipe.form === "ranges")!, c = checkGraph(made.recipe, made.rows);
  if (!c.ok) throw new Error(c.why);
  const s = newGraphSection("graph-1", c, { in: c.rows! }, {}) as GraphSection;
  const again = await graphsFrom([file("two.csv", [["Has a mentor", 3.4, 1.9, 5.9, 0.001], ["Lives at home", 0.8, 0.4, 1.4, 0.3], ["Works weekends", 0.6, 0.3, 0.9, 0.02], ["First in family", 1.2, 0.7, 1.9, 0.5]])], s);
  expect(again.choices[0]).toMatchObject({ id: "same", recipe: { form: "ranges", from: { file: "two.csv" } } });
  expect(again.choices[0]!.recipe.facts.map((f) => f.text)).toContain("3.4");
});
