import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { cellIn, cellText, copiedRow, gridCols, rowMore, rowOut, rowsOf, rowsSaid, standsOn, withRow, type GraphSection, type Made } from "../components/exhbt-editor/figures/graph/edit";
import { wordsOf } from "../components/exhbt-editor/figures/graph/words";
import type { Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { checkGraph, checkGraphs, newGraphSection } from "../lib/graph-check";
import { isSaid, publicRecipe, sayRight } from "../lib/graph-recipe";
import { cantIn, heldBack, impossible, unsettled } from "../lib/graph-values";
import { looseNumbers } from "../lib/graph-words";
import "../lib/graphs/forms/all";
import type { PlotData, Recipe } from "../lib/graphs/recipe";

/*
 * What happens to a newer kind of graph once somebody has typed in its rows: the engine's own help after an edit (lib/graphs/recount.ts,
 * lib/graphs/cant.ts), as the editor gives it and as the server holds a page to it.
 */
const own = JSON.parse(readFileSync("e2e/fixtures/graphs/own.json", "utf8")) as (Checked & { id: string })[];
const sectionFrom = (recipe: Recipe, data?: PlotData): GraphSection => {
  const c = checkGraph(recipe, data);
  if (!c.ok) throw new Error(c.why);
  return newGraphSection("graph-1", c, c.rows && { in: c.rows }, {}) as GraphSection;
};
const sectionOf = (id: string) => { const g = own.find((q) => q.id === id)!; return sectionFrom(g.recipe, g.data); };
const did = (m: Made) => { if (!m.ok) throw new Error(m.why); return m; };
const col = (s: GraphSection, name: string) => rowsOf(s.recipe)!.cols.find((c) => c.name === name)!;
const at = (s: GraphSection, name: string, i: number) => cellText(col(s, name), i);
const title = (s: GraphSection) => wordsOf(s.recipe!.title, s.recipe!).text;
/** The rows with one cell set by hand, past the editor, as a changed request could. */
const forced = (d: PlotData, name: string, i: number, to: number): PlotData => ({ ...d, cols: d.cols.map((c) => (c.name === name ? { ...c, v: c.v!.map((v, k) => (k === i ? Math.round(to * 10 ** (c.dp ?? 0)) : v)) } : c)) });

test("a total that was the sum of its lines is worked out again when one of them changes, and goes back with it", () => {
  const s = sectionOf("226"), last = rowsOf(s.recipe)!.rows - 1, m = did(cellIn(s, "before", 1, "204601"));
  expect(at(m.section, "before", last)).not.toBe(at(s, "before", last));
  expect(m.told).toContain("was the sum of the lines above it, so it has been worked out again");
  expect(unsettled(m.section.recipe!, rowsOf(m.section.recipe)!)).toBe("");
  // Typed a figure at a time, as it is on the page.
  let q: GraphSection = m.section;
  for (const t of ["2", "20", "204", at(s, "before", 1)]) q = did(cellIn(q, "before", 1, t)).section;
  expect(q).toEqual(s);
  // A total they type over is theirs: the graph asks about it and doesn't put it back.
  const typed = did(cellIn(s, "before", last, "1"));
  expect(at(typed.section, "before", last)).toBe("1");
  expect(unsettled(typed.section.recipe!, rowsOf(typed.section.recipe)!)).toMatch(/Which line needs putting right\?$/);
});

test("a number in the line under a graph goes along with its row, and the person is asked if that is right", () => {
  const s = sectionOf("211"), hi = col(s, "high").v!.map((v, i) => [v! / 10 ** (col(s, "high").dp ?? 0), i] as const).find(([v]) => v === 8.176)![1];
  const m = did(cellIn(s, "high", hi, "9.1"));
  expect(s.recipe!.tested).toContain("2.4 to 8.2");
  expect(m.section.recipe!.tested).toContain("2.4 to 9.1");
  expect(m.told).toContain("The line under the graph gave 8.2 and now gives 9.1");
  // Another row's number is no business of the line's.
  const other = did(cellIn(s, "high", hi === 0 ? 1 : 0, "3.9"));
  expect(other.section.recipe!.tested).toBe(s.recipe!.tested);
  expect(other.told ?? "").not.toContain("The line under the graph");
  expect(did(cellIn(m.section, "high", hi, "8.176")).section).toEqual(s);
});

test("a value no graph of its kind can hold is refused in every kind the engine has a rule for, and one that can be so is let be", () => {
  for (const [id, name, i, bad, good] of [
    ["209", "s1", 0, "-4", null], ["213", "hit", 0, "3", null], ["214", "n", 0, "-2", "12"], ["219", "n", 0, "0", "7"], ["230", "was", 0, "9999", null], ["235", "p", 0, "3", null], ["223", "a", 0, "-5", null], ["232", "n", 0, "0", null], ["222", "at", 0, "400", "12"], ["224", "b1", 4, "2024-10-01", null], ["225", "t", 2, "2108", null],
  ] as const) {
    const s = sectionOf(id);
    if (!rowsOf(s.recipe)!.cols.some((c) => c.name === name)) continue;
    const m = cellIn(s, name, i, bad);
    expect(m.ok, `${id} ${name} ${bad}`).toBe(false);
    if (!m.ok) expect(m.why, id).toMatch(/^[A-Z].{15,}\.$/);
    // Nothing was changed, so nothing has come off the graph.
    if (!m.ok) expect(m.why, id).not.toContain("isn't drawn");
    if (good) expect(cellIn(s, name, i, good).ok, `${id} ${name} ${good}`).toBe(true);
  }
  // Nothing anybody was given is called impossible.
  for (const g of own) if (g.data) expect(impossible(g.recipe, g.data), g.id).toBe("");
});

test("a row more says once that it is empty, beside the row, and is on the graph when it has its numbers", () => {
  const s = sectionOf("211"), n = rowsOf(s.recipe)!.rows, m = did(rowMore(s));
  expect(m.told).toBeUndefined();
  expect(rowsSaid(m.section.recipe!, rowsOf(m.section.recipe)!)[n]).toBe("This row is empty, so it isn't on the graph yet.");
  let q = m.section;
  for (const [c, t] of [["name", "Commutes"], ["est", "1.4"], ["low", "0.9"], ["high", "2.1"]] as const) { const r = did(cellIn(q, c, n, t)); expect(r.told, c).toBeUndefined(); q = r.section; }
  expect(rowsSaid(q.recipe!, rowsOf(q.recipe)!)[n]).toBe("");
  // A cell emptied in a row they had is another matter: it takes something off the graph.
  expect(did(cellIn(s, "est", 1, "")).told).toMatch(/Lives in halls: There is no number under/);
});

test("shares are typed one at a time: a row that doesn't come to the whole yet is said, and stops nobody typing", () => {
  const s = sectionOf("209"), m = did(cellIn(s, "s1", 0, "90")), rows = rowsOf(m.section.recipe)!;
  expect(rowsSaid(m.section.recipe!, rows)[0]).not.toBe("");
  expect(did(cellIn(m.section, "s1", 0, at(s, "s1", 0))).section).toEqual(s);
});

test("the server takes the yes off a graph that holds a value that can't be, however it was sent, and the rest of the save stands", async () => {
  const s = sectionOf("211"), bad = forced(rowsOf(s.recipe)!, "low", 0, 50);
  expect(cantIn(s.recipe!, bad)[0]!.why).toBe("The low end is above the high end.");
  const wrong = sectionFrom({ ...s.recipe!, facts: s.recipe!.facts.filter((f) => !/low/.test(f.key ?? "")), tested: undefined, data: undefined }, bad), doc = (g: GraphSection) => ({ sections: [g] }) as unknown as ExhbtDoc;
  const first = (d: ExhbtDoc) => d.sections[0] as GraphSection, none = async () => null;
  const sent = first(await checkGraphs(doc(sayRight(wrong)), null, none));
  expect(sent.recipe).toBeTruthy();
  expect(isSaid(sent)).toBe(false);
  // Kept first as nobody's, and then only said to be right.
  const kept = await checkGraphs(doc(wrong), null, none), again = first(await checkGraphs(doc(sayRight(first(kept))), kept, none));
  expect(isSaid(again)).toBe(false);
  // One that can be so keeps the yes, and one that was said before this rule existed isn't taken off anybody's page.
  expect(isSaid(first(await checkGraphs(doc(sayRight(s)), null, none)))).toBe(true);
  const old = doc(sayRight(first(kept)));
  expect(isSaid(first(await checkGraphs(old, old, none)))).toBe(true);
});

test("a row taken out takes the total with it, and a title that gives way is told in the engine's words", () => {
  const s = sectionOf("226"), m = did(rowOut(s, 1));
  expect(unsettled(m.section.recipe!, rowsOf(m.section.recipe)!)).toBe("");
  const t = sectionOf("211"), est = col(t, "est"), top = est.v!.indexOf(Math.max(...est.v!.map((v) => v!)));
  let q = t;
  for (const [c, to] of [["low", "0.2"], ["est", "0.3"], ["high", "0.4"]] as const) q = did(cellIn(q, c, top, to)).section;
  const said = did(cellIn(q, "high", top, "0.5"));
  if (title(q) !== title(t)) expect(said.told).toContain(`The title said “${title(t)}”`);
});

test("the count under a survey's title is true of every statement after one of them is edited", () => {
  const s = sectionOf("209"), says = (g: GraphSection) => figure({ recipe: { ...g.recipe!, data: undefined }, data: rowsOf(g.recipe)! }, [720], { id: "c" }).html.replace(/<[^>]+>/g, " ");
  const all = rowsOf(s.recipe)!.cols.filter((c) => /^s\d$/.test(c.name)), sum = (i: number) => all.reduce((n, c) => n + c.v![i]!, 0);
  const i = Array.from({ length: rowsOf(s.recipe)!.rows }, (_, k) => k).find((k) => sum(k) === 118)!, m = did(cellIn(s, "s5", i, String(all[4]!.v![i]! - 10)));
  expect(says(m.section)).toContain("Between 108 and 118");
  expect(says(m.section)).not.toMatch(/(?<!and )118 (?:answered|student)[^.]*one dash/);
});

test("the sheet calls each number and each column what the engine calls it", () => {
  const list = (id: string) => standsOn(sectionOf(id).recipe!, rowsOf(sectionOf(id).recipe)), what = (id: string) => list(id).map((q) => q.what);
  expect(list("226").find((q) => q.text === "Food sales")?.what).toMatch(/^Budgeted £[\d,]+, Actual £[\d,]+, Added or taken away −£[\d,]+$/);
  expect(gridCols(sectionOf("226").recipe!, rowsOf(sectionOf("226").recipe)!).map((c) => c.name)).toEqual(expect.arrayContaining(["Budgeted", "Actual"]));
  for (const { id } of own) for (const w of what(id)) expect(w, id).not.toBe("Worked out from your rows");
});

test("two graphs with the same words and different rows are never taken for one another", () => {
  // A row taken out leaves these words as they were, so only the rows tell the two apart.
  const s = sectionOf("226"), out = did(rowOut(s, 8)), m = did(cellIn(sectionOf("226"), "after", 0, "230000"));
  expect(title(m.section)).not.toBe(title(s));
  expect(did(cellIn(m.section, "after", 0, at(s, "after", 0))).section).toEqual(s);
  expect(rowsOf(out.section.recipe)!.rows).toBe(rowsOf(s.recipe)!.rows - 1);
});

const CHANCE = "p = 0.31: a gap this size could be chance";
/** One of the older forms, small enough to type in: three groups and what each came to. */
const oldOne = (more: Partial<Recipe> = {}): GraphSection => sectionFrom({ v: 1, form: "marks", small: "names", table: "t", y: ["score"], by: "group", names: { score: "Score", group: "Group" }, title: "The evening group scored highest", minis: [], facts: [], stated: [], from: { file: "a.csv", kind: "csv" }, origin: "ai", misses: [], ...more } as unknown as Recipe, { rows: 3, cols: [{ name: "group", type: "group", levels: ["Morning", "Noon", "Evening"], v: [0, 1, 2] }, { name: "score", type: "number", dp: 0, v: [40, 44, 51] }] } as PlotData);
test("the line that says a gap could be chance is drawn, checked and kept like the note, and goes with the numbers it was worked out from", async () => {
  for (const [s, name, i, to] of [[sectionFrom({ ...own.find((g) => g.id === "211")!.recipe, chance: CHANCE }, own.find((g) => g.id === "211")!.data), "est", 0, "4.5"], [oldOne({ chance: CHANCE }), "score", 1, "46"]] as const) {
    const html = (g: GraphSection) => figure({ recipe: { ...g.recipe!, data: undefined }, data: rowsOf(g.recipe)! }, [720], { id: "c" }).html;
    expect(html(s)).toContain("data-doubt");
    // A number in it that nothing bears out is marked for the person, and one a sentence of theirs has isn't.
    expect(looseNumbers(s.recipe!, rowsOf(s.recipe)).map((q) => q.field)).toContain("chance");
    expect(looseNumbers(s.recipe!, rowsOf(s.recipe), ["A t test gave p = 0.31."]).filter((q) => q.field === "chance")).toEqual([]);
    const doc = { sections: [sayRight(s)] } as unknown as ExhbtDoc, saved = (await checkGraphs(doc, null, async () => null)).sections[0] as GraphSection;
    expect(saved.recipe!.chance).toBe(CHANCE);
    expect(publicRecipe(saved.recipe!).chance).toBe(CHANCE);
    const m = did(cellIn(s, name, i, to));
    expect(m.section.recipe!.chance).toBeUndefined();
    expect(m.told).toContain(CHANCE);
    expect(html(m.section)).not.toContain("0.31");
    // Told for as long as it is off, and back with the number.
    const again = did(cellIn(m.section, name, i, `${to}1`));
    expect(again.told).toContain(CHANCE);
    expect(did(cellIn(again.section, name, i, at(s, name, i))).section).toEqual(s);
    // A row that is only called something else has the same numbers.
    expect(did(cellIn(s, name === "est" ? "name" : "group", 0, "Another name")).section.recipe!.chance).toBe(CHANCE);
  }
});

test("a new row that starts as a copy says so where two equal rows can be real data, until one of its cells is typed in", () => {
  // Readings with no name of their own: nothing in the rows tells a copy from two that came out the same.
  const s = sectionFrom({ v: 1, form: "marks", table: "t", y: ["score"], by: "group", names: { score: "Score", group: "Group" }, title: "The evening group scored highest", minis: [], facts: [], stated: [], from: { file: "a.csv", kind: "csv" }, origin: "ai", misses: [] } as unknown as Recipe, { rows: 12, cols: [{ name: "group", type: "group", levels: ["Morning", "Evening"], v: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1] }, { name: "score", type: "number", dp: 0, v: [40, 44, 41, 39, 42, 40, 51, 55, 57, 52, 50, 50] }] } as PlotData);
  const n = 12, told = (g: GraphSection) => rowsSaid(g.recipe!, rowsOf(g.recipe)!);
  expect(told(s).every((t) => !t)).toBe(true);
  const m = did(rowMore(s));
  expect(told(m.section)[n]).toBe("This new row is a copy of the one above. Type its own numbers, or remove it.");
  // It could be real, so it doesn't stop anybody saying the graph is right.
  expect(copiedRow(rowsOf(m.section.recipe)!)).toBe(-1);
  // Another row's number leaves it a copy, and a row taken out above it takes the words along.
  const other = did(cellIn(m.section, "score", 0, "43"));
  expect(told(other.section)[n]).toContain("is a copy");
  const less = did(rowOut(other.section, 1));
  expect(told(less.section)[n - 1]).toContain("is a copy");
  const typed = did(cellIn(m.section, "score", n, "58"));
  expect(told(typed.section).every((t) => !t)).toBe(true);
  // Every newer kind whose new row starts as a copy says it one way or the other.
  for (const { id } of own) {
    const g = sectionOf(id);
    if (!rowsOf(g.recipe) || rowsOf(g.recipe)!.rows > 400) continue;
    const k = rowsOf(g.recipe)!.rows, starts = withRow(g.recipe!, rowsOf(g.recipe)!).cols.some((c) => c.v && !c.levels && c.v[k] !== null), q = rowMore(g);
    if (starts && q.ok) expect(told(q.section)[k], id).toMatch(/copy of the one above/);
  }
});

test("a number put back leaves the column with the decimals it had, and the words come back with it", () => {
  for (const s of [oldOne({ chance: CHANCE }), sectionOf("223"), sectionOf("226")]) {
    const name = rowsOf(s.recipe)!.cols.find((c) => c.v && !c.levels && c.type !== "date" && !c.dp && c.name !== "way")!.name, was = at(s, name, 0), m = did(cellIn(s, name, 0, `${was}.25`));
    // Other numbers of the column print as finely as the one just typed, and no longer than it stands.
    expect(at(m.section, name, 1)).toMatch(/\.00$/);
    const back = did(cellIn(m.section, name, 0, was)).section;
    expect(back.recipe).toEqual(s.recipe);
    expect(back.chart).toEqual(s.chart);
    // The same when the finer number was one of two that were typed over, and only it is put back.
    const two = did(cellIn(m.section, name, 1, "7")).section, one = did(cellIn(two, name, 0, was)).section;
    expect(at(one, name, 1)).toBe("7");
  }
});

test("a title whose own number is worked out again is told, with what it says now", () => {
  // Words quoted inside the title take single marks, and a year has no comma in it.
  for (const [id, name, i, v, reads] of [["214", "n", 8, "34", /The title now reads \u201c\u2018hid\u2019 was taken for \u2018heed\u2019 \d+% of the time\u201d\. You can write your own under Words\.$/], ["225", "t", 11, "1994", /The title now reads \u201cEvery Act after 1994 gave private renters more protection\u201d\./]] as const) {
    const s = sectionOf(id), m = did(cellIn(s, name, i, v));
    expect(title(m.section), id).not.toBe(title(s));
    expect(m.told, id).toMatch(reads);
  }
  const inside = (t: string) => t.replace(/\u201c/g, "\u2018").replace(/\u201d/g, "\u2019");
  // Nobody is told they can write a title without hearing what became of theirs.
  for (const g of own) {
    if (!g.data) continue;
    const q = sectionOf(g.id), out = rowOut(q, 0);
    if (out.ok && title(out.section) !== title(q)) expect(out.told, g.id).toContain(`\u201c${inside(title(out.section))}\u201d`);
  }
});

test("what is only odd in a file stops nobody saying their graph is right, and is still asked about when it is typed", async () => {
  const names = (n: number) => ({ name: "name", type: "category", levels: Array.from({ length: n }, (_, i) => `Act ${i + 1}`), v: Array.from({ length: n }, (_, i) => i) });
  const base = (form: string, y: string, set: object) => ({ v: 1, form, table: "t", y: [y], names: {}, title: "What the years hold", minis: [], facts: [], stated: [], from: { file: "a.csv", kind: "csv" }, origin: "ai", misses: [], set }) as unknown as Recipe;
  // A target for 2050 among laws that have passed, and a day oil was sold for less than nothing.
  const years = { rows: 4, cols: [names(4), { name: "t", type: "number", dp: 0, v: [1990, 2008, 2019, 2050] }] } as unknown as PlotData;
  const oil = { rows: 3, cols: [names(3), ...([["o", [20, 5, 9]], ["h", [22, 8, 11]], ["l", [18, -40, 8]], ["c", [19, -37, 10]]] as const).map(([name, v]) => ({ name, type: "number", dp: 0, v }))] } as unknown as PlotData;
  for (const [r, d] of [[base("events", "t", {}), years], [base("prices", "c", {}), oil]] as const) {
    expect(cantIn(r, d), r.form).toEqual([]);
    expect(heldBack(r, d), r.form).toBe("");
  }
  // What can never be so holds a graph back wherever it came from.
  expect(heldBack(base("prices", "c", {}), { ...oil, cols: oil.cols.map((c) => (c.name === "l" ? { ...c, v: [18, 60, 8] } : c)) })).toContain("Act 2: The low is above the high.");
  const s = sectionOf("225"), typed = cellIn(s, "t", 2, "2108");
  expect(typed.ok).toBe(false);
});

test("a p-value no test gives is held back, and one written with a power of ten isn't", async () => {
  const s = sectionOf("211"), d = rowsOf(s.recipe)!, p = d.cols.find((c) => c.name === "p")!, withP = (t: string): PlotData => ({ ...d, cols: d.cols.map((c) => (c === p ? { ...c, levels: c.levels!.map((l, k) => (k === 1 ? t : l)) } : c)) });
  for (const t of ["3.7", "-0.2", "1.01"]) expect(heldBack(s.recipe!, withP(t)), t).toMatch(/: A p-value runs from 0 to 1\.$/);
  for (const t of ["1.2e-5", "3 \u00d7 10\u207b\u2074", "2.4 x 10^-6", "under 0.001", "<0.05", "1", "0"]) expect(heldBack(s.recipe!, withP(t)), t).toBe("");
  const bad = sectionFrom({ ...s.recipe!, data: undefined }, withP("3.7")), sent = (await checkGraphs({ sections: [sayRight(bad)] } as unknown as ExhbtDoc, null, async () => null)).sections[0] as GraphSection;
  expect(isSaid(sent)).toBe(false);
});

test("the server keeps the yes the button gives: rows in a file aren't asked about sums nobody can put right on the page", async () => {
  const g = own.find((q) => q.id === "226")!, last = g.data!.rows - 1, rows = forced(g.data!, "after", last, 7), c = checkGraph(g.recipe, rows);
  if (!c.ok) throw new Error(c.why);
  const here = newGraphSection("graph-1", c, { in: rows }, {}) as GraphSection, away = newGraphSection("graph-1", c, { file: "f1", rows: rows.rows } as Recipe["data"], {}) as GraphSection;
  const said = async (x: GraphSection) => isSaid((await checkGraphs({ sections: [sayRight(x)] } as unknown as ExhbtDoc, null, async () => rows)).sections[0] as GraphSection);
  for (const x of [here, away]) expect(await said(x)).toBe(!heldBack(x.recipe!, rows));
  expect([await said(here), await said(away)]).toEqual([false, true]);
});
