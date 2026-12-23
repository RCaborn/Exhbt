import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { emptyDoc, ExhbtDocSchema, GraphSectionSchema, normaliseDoc, publicDoc, text, validateForPublish, wordCount, type ExhbtDoc } from "../lib/exhbt/blocks";
import { chartIssues, chartTexts, chartValues, type Chart } from "../lib/exhbt/charts";
import { fileIdsIn, withoutFiles } from "../lib/exhbt/doc-files";
import { numbersIn, normaliseNumber } from "../lib/exhbt/verify";
import { checkGraph, checkGraphs, graphSection, RECIPE_LIMITS, type GraphChecked } from "../lib/graph-check";
import { docTooLong, sketchOf } from "../lib/graph-recipe";
import { markOf, twinOf } from "../lib/graph-twin";
import { bySimple, choose, readAll, settle } from "../lib/graphs";
import type { PlotData } from "../lib/graphs/recipe";
import { sameJson } from "../lib/json";
import { DEFAULT_THEME } from "../lib/portfolio-themes";
import { drawGraph } from "../components/graphs/drawn";
import { fill } from "../components/graphs/draw/text";
import { asShown } from "./fixtures/graphs/cases/shown";
import { dirs, filesOf, FIXTURES, is } from "./graphs";
import { asStored } from "./graphs-stores";

// How a graph drawn from a person's rows is kept in a project (decision 0046, "How one is kept"): the optional
// `recipe` beside `chart`, its plain twin, what the server checks before it keeps one, and what goes live.
// No page is opened. The storage is e2e/graphs-rows.spec.ts.

const answers = JSON.parse(readFileSync(join(FIXTURES, "haiku-answers.json"), "utf8")) as Record<string, unknown>;
const made = new Map<string, Checked>();
/** One sample's graph from the model's own answer. */
async function sample(n: string): Promise<Checked> {
  if (!made.has(n)) {
    const m = settle(await readAll(filesOf(dirs().find((q) => q.startsWith(n))!)));
    made.set(n, choose(m, asShown(n, m, answers[n])).graph!);
  }
  return structuredClone(made.get(n)!);
}
const good = (g: Checked): GraphChecked => {
  const c = checkGraph(g.recipe, g.data);
  if (!c.ok) throw new Error(c.why);
  return c;
};
const inside = (c: GraphChecked) => graphSection("graph-1", c, c.rows && { in: c.rows });
const project = (...sections: ExhbtDoc["sections"]): ExhbtDoc => ({ ...emptyDoc(), title: "Does glass weaken concrete?", gap: text("Why it matters"), sections });
const gone = async () => null;
const refused = (g: { recipe: unknown; data?: unknown }) => {
  const c = checkGraph(g.recipe, g.data);
  return c.ok ? "" : c.why;
};

test("a project with no recipe reads, saves and publishes as it always has", () => {
  const chart: Chart = { kind: "bar", title: "Sales", rows: [{ label: "a", value: 1 }, { label: "b", value: 2 }] };
  const section = { id: "graph-1", kind: "graph" as const, chart };
  expect(JSON.stringify(GraphSectionSchema.parse(section))).toBe(JSON.stringify(section));
  const doc = project(section);
  expect(JSON.stringify(ExhbtDocSchema.parse(doc))).toBe(JSON.stringify(doc));
  expect(JSON.stringify(normaliseDoc(doc))).toBe(JSON.stringify(doc));
  expect(JSON.stringify(publicDoc(doc).sections)).toBe(JSON.stringify([section]));
  expect(withoutFiles(doc, new Set())).toBe(doc);
});

test("a recipe this copy of the code can't read is dropped, and the plain chart stays", async () => {
  const s = inside(good(await sample("03"))), doc = project(s);
  const keeps = (recipe: unknown) => normaliseDoc({ ...doc, sections: [{ ...s, recipe }] }).sections[0]!;
  expect(keeps(s.recipe)).toEqual(s);
  for (const [name, recipe] of Object.entries({
    "a later version": { ...s.recipe, v: 2 },
    "a form nobody here has drawn": { ...s.recipe, form: "spiral" },
    "one with no numbers": { ...s.recipe, facts: undefined },
    "text": "recipe",
    "nothing": null,
  })) {
    const read = keeps(recipe);
    expect(read, name).toEqual({ id: s.id, kind: "graph", chart: s.chart });
    // The schema the server parses a save with says the same, and never refuses the save.
    expect(ExhbtDocSchema.parse({ ...doc, sections: [{ ...s, recipe }] }).sections[0], name).toEqual(read);
    expect(GraphSectionSchema.parse({ ...s, recipe }).chart, name).toEqual(s.chart);
  }
});

test("a field a later release added is still there after a save", async () => {
  const s = inside(good(await sample("03")));
  const recipe = { ...s.recipe!, blend: { of: ["a", 2] }, facts: s.recipe!.facts.map((f, i) => (i ? f : { ...f, sure: true })) };
  const parsed = ExhbtDocSchema.parse(JSON.parse(JSON.stringify(project({ ...s, recipe })))) as ExhbtDoc;
  // Retyped, so it is checked afresh, and read back in the database's key order.
  const typed = parsed.sections[0]!;
  if (typed.kind !== "graph") throw new Error("not a graph");
  const saved = asStored(await checkGraphs({ ...parsed, sections: [{ ...typed, recipe: { ...typed.recipe!, title: "Less strength with more glass" } }] }, null, gone));
  const out = normaliseDoc(saved).sections[0] as typeof s;
  expect(out.recipe).toMatchObject({ title: "Less strength with more glass", blend: { of: ["a", 2] } });
  expect(out.recipe!.facts[0]).toMatchObject({ sure: true });
  expect(out.chart.title).toBe("Less strength with more glass");
});

test("every sample gets a plain twin that could be published, holding only the graph's own numbers", async () => {
  test.setTimeout(90_000);
  const seen: string[] = [];
  const twins: [string, Checked][] = [];
  for (const n of Object.keys(answers)) twins.push([n, await sample(n)]);
  for (const n of ["04", "06", "11"]) twins.push([`${n} from stated numbers`, bySimple(settle(await readAll(filesOf(dirs().find((d) => d.startsWith(n))!)))).graph!]);
  for (const [n, g] of twins) {
    if (!g) continue;
    const c = twinOf(g.recipe, g.data), own = `${n} ${JSON.stringify(c)}`;
    seen.push(c.kind);
    is(`${n} could be published`, chartIssues(c, "chart").length === 0, `${own}\n${JSON.stringify(chartIssues(c, "chart"))}`);
    is(`${n} has its title, numbers filled in`, c.title === fill(g.recipe.title, new_(g)) && !/[{}]/.test(c.title), own);
    // Each value is one the recipe holds: as printed, as kept, or the whole a count is out of.
    const known = new Set(
      [...g.recipe.facts, ...g.recipe.stated].flatMap((q) => [q.value, q.of, ...[q.text, q.say ?? ""].flatMap((t) => numbersIn(t).map((m) => Number(normaliseNumber(m))))]).filter((v) => v !== undefined).map((v) => Math.abs(v)),
    );
    known.add(g.recipe.thin?.of ?? g.data?.rows ?? 0);
    is(`${n} has no number of its own`, chartValues(c).every((v) => known.has(Math.abs(v))), `${own}\n${[...known].join(" ")}`);
    is(`${n} is short`, chartTexts(c).join(" ").split(/\s+/).filter(Boolean).length <= 32, own);
    is(`${n} is the same from its stored copy`, markOf(twinOf(asStored(g.recipe), asStored(g.data))) === markOf(asStored(c)));
  }
  expect(new Set(seen)).toEqual(new Set(["beforeAfter", "bar", "numbers"]));

  // A slope is never cut down to a plain amount, and groups measured differently never share a scale.
  const birds = await sample("04"), text4 = JSON.stringify(twinOf(birds.recipe, birds.data));
  expect(text4).toContain("per m");
  const cache = twinOf((await sample("06")).recipe, (await sample("06")).data);
  expect(cache).toMatchObject({ kind: "beforeAfter", beforeLabel: "No cache", afterLabel: "Cache", unit: "ms", rows: [{ before: 1207, after: 296 }] });
  // A title too long for a plain chart gives way to what was measured. It is never cut.
  const g = await sample("03");
  expect(twinOf({ ...g.recipe, title: `${g.recipe.title} ${"and on it goes ".repeat(5)}` }, g.data).title).toBe("Strength");
});
/** The recipe with its numbers as the page prints them. */
const new_ = (g: Checked) => ({ facts: g.recipe.facts, stated: g.recipe.stated });

test("the word count, the number check and search read the twin and never the recipe", async () => {
  const s = inside(good(await sample("03"))), plain = project({ id: s.id, kind: "graph", chart: s.chart }), full = project(s);
  expect(wordCount(full)).toBe(wordCount(plain));
  expect(validateForPublish(full)).toEqual(validateForPublish(plain));
});

test("the server works every number out again, and refuses what doesn't agree", async () => {
  test.setTimeout(90_000);
  for (const n of Object.keys(answers)) is(`${n} is kept`, checkGraph((await sample(n)).recipe, (await sample(n)).data).ok);
  const g = await sample("03"), c = good(g);
  const change = (patch: (q: Checked) => void) => {
    const q = structuredClone(g);
    patch(q);
    return refused(q);
  };
  expect(change((q) => (q.recipe.facts[0]!.value = 60))).not.toBe("");
  expect(change((q) => Object.assign(q.recipe.facts[0]!, { value: 60, text: "60.0 N/mm²" }))).toContain("the rows don't give that");
  expect(change((q) => (q.data!.cols[0]!.v![27] = 700))).toContain("the rows don't give that");
  expect(change((q) => (q.recipe.mark = "F99"))).toContain("F99");
  // Saying a graph was cut down from a longer file doesn't get its numbers past the check.
  const cut = (q: Parameters<Parameters<typeof change>[0]>[0]) => { q.recipe.thin = { shown: 30, of: 3000, how: "even" }; Object.assign(q.recipe.facts[0]!, { value: 40, text: "40.0 N/mm²" }); };
  expect(change(cut)).toContain("the write-up says 34.3");
  // Nor does changing the write-up's own number to match.
  expect(change((q) => { cut(q); Object.assign(q.recipe.stated.find((s) => s.id === q.recipe.facts[0]!.agrees)!, { value: 40, text: "40.0", say: undefined, quote: "It was 40.0 N/mm²." }); })).toContain("cut down");
  // A number the rows can't settle is refused too, unless they really were cut down.
  expect(change((q) => (q.recipe.facts[0]!.where = "Colour = green"))).toContain("can't settle");

  // The drawing is the server's own, whatever was sent.
  const sent = checkGraph({ ...g.recipe, sketch: { soft: "M0 0h.01", strong: "\"/><script>alert(1)</script>", quiet: "", guide: "", value: "9" } }, g.data) as GraphChecked;
  expect(sent.recipe.sketch).toEqual(c.recipe.sketch);
  expect(sent.recipe.sketch!.strong).not.toContain("script");
  // And a stored one that isn't path data is never handed to a tile.
  expect(sketchOf(inside(c))).toEqual(c.recipe.sketch);
  expect(sketchOf({ chart: c.chart, recipe: { ...c.recipe, sketch: { ...c.recipe.sketch!, soft: "M0 0\"/><script>" } } })).toBeNull();
  expect(sketchOf({ chart: { ...c.chart, protect: "index" }, recipe: c.recipe })).toBeNull();
});

test("hostile text and sizes are refused, and markup is only ever text", async () => {
  const g = await sample("03");
  const title = (t: string) => refused({ recipe: { ...g.recipe, title: t }, data: g.data });
  for (const t of ["null \u0000", "bell \u0007", "turned \u202E round", "hidden \u200B space", "half \uD800"]) expect(title(t), JSON.stringify(t)).toContain("can't be shown");
  expect(title("é £ − ² ° 5 of 6\u00a0ms")).toBe("");
  expect(title("w".repeat(RECIPE_LIMITS.textChars + 1))).toContain("too long");
  const level = structuredClone(g);
  level.data!.cols[1]!.levels![0] = "0%\u202E";
  expect(refused(level)).toContain("can't be shown");
  expect(refused({ recipe: { ...g.recipe, later: Array.from({ length: 60 }, () => "x".repeat(300)) }, data: g.data })).toContain("too much text");
  expect(refused({ recipe: JSON.parse(JSON.stringify(g.recipe).replace('"v":1', '"v":1,"__proto__":{"a":1}')), data: g.data })).not.toBe("");
  const wide = structuredClone(g);
  wide.data!.cols[0]!.dp = 400;
  expect(refused(wide)).not.toBe("");
  // Over the file's 128 KB.
  const n = 6000, big: PlotData = { rows: n, cols: [0, 1, 2, 3].map((k) => ({ name: `c${k}`, type: "number" as const, dp: 3, v: Array.from({ length: n }, (_, i) => 1_000_000 + i) })) };
  expect(refused({ recipe: g.recipe, data: big })).toContain("too many rows");

  // Markup in every place a person's words go comes out as words.
  const nasty = '<img src=x onerror=alert(1)>', q = structuredClone(g);
  Object.assign(q.recipe, { title: `${nasty} in glass`, note: `{${g.recipe.facts[0]!.id}} ${nasty}`, tested: nasty, notes: [nasty], from: { kind: "csv", file: nasty } });
  Object.assign(q.recipe.names, { row: nasty, "Strength N/mm2": nasty, "Glass % (of sand)": nasty });
  q.data!.cols[0]!.unit = "N/mm²";
  const kept = good(q), html = drawGraph(kept.recipe, kept.rows, DEFAULT_THEME)!.html;
  expect(html).toContain("&lt;img src=x");
  expect(html).not.toMatch(/<img|<script/i);
});

test("a column nothing draws is left out before the rows are kept", async () => {
  const g = await sample("03"), q = structuredClone(g);
  q.data!.cols.push({ name: "Student email", type: "group", levels: ["a@b.test"], v: Array(q.data!.rows).fill(0) });
  const c = good(q);
  expect(c.rows!.cols.map((k) => k.name)).toEqual(g.data!.cols.map((k) => k.name));
  expect(JSON.stringify(inside(c))).not.toContain("Student email");
});

test("a graph's rows don't use up the length a project's words may have", async () => {
  const s = inside(good(await sample("03"))), words = (n: number) => ({ ...project(s), gap: text("w".repeat(n)) }), of = (...sections: unknown[]) => ({ ...project(), sections });
  expect(docTooLong(words(50_000))).toBe(false);
  expect(docTooLong(words(60_000))).toBe(true);
  const heavy = { ...s, recipe: { ...s.recipe!, later: "x".repeat(45_000) } };
  expect(docTooLong(of(heavy, { ...heavy, id: "graph-2" }))).toBe(false);
  expect(docTooLong(of({ ...s, recipe: { ...s.recipe!, later: "x".repeat(200_000) } }))).toBe(true);
});

test("saving keeps the chart and the recipe together, and never blocks", async () => {
  const s = inside(good(await sample("03"))), save = (section: unknown, stored: ExhbtDoc | null) => checkGraphs(ExhbtDocSchema.parse(project(section as typeof s)) as ExhbtDoc, stored, gone);
  const first = await save({ id: "graph-1", kind: "graph", chart: { kind: "bar", title: "Anything", rows: [] }, recipe: { ...s.recipe, sketch: undefined } }, null);
  expect(first.sections[0]).toEqual(JSON.parse(JSON.stringify(s)));

  // The same again, from the database's copy: the stored section is kept as it is.
  const stored = asStored(first), again = await save({ ...s, recipe: { ...s.recipe, sketch: undefined } }, stored);
  expect(again.sections[0]).toEqual(stored.sections[0]);
  // A page left open with an older chart beside the new recipe doesn't put it back.
  const old: Chart = { kind: "numbers", title: "Older", tiles: [{ value: 1, label: "a" }, { value: 2, label: "b" }] };
  expect((await save({ ...s, chart: old, twin: markOf(old) }, stored)).sections[0]).toEqual(stored.sections[0]);

  // A retyped title: the twin follows.
  const typed = (await save({ ...s, recipe: { ...s.recipe, title: "Glass costs strength" } }, stored)).sections[0] as typeof s;
  expect(typed.chart.title).toBe("Glass costs strength");
  expect(typed.twin).toBe(markOf(typed.chart));

  // The plain chart changed by hand, as the classic editor does: the person's chart wins.
  const mine = { ...s.chart, title: "My own title" };
  expect((await save({ ...s, chart: mine }, stored)).sections[0]).toEqual({ id: s.id, kind: "graph", chart: mine });
  // Undone, the graph is back.
  expect((await save(s, project({ id: s.id, kind: "graph", chart: mine }))).sections[0]).toEqual(JSON.parse(JSON.stringify(s)));

  // A number that isn't true costs the recipe, and nothing else in the save.
  const recipe = structuredClone(s.recipe!);
  Object.assign(recipe.facts[0]!, { value: 60, text: "60.0 N/mm²" });
  const lied = await save({ ...s, recipe }, stored);
  expect(lied.title).toBe("Does glass weaken concrete?");
  expect(lied.sections[0]).toEqual({ id: s.id, kind: "graph", chart: s.chart });
});

test("a graph whose numbers are protected goes live as today's chart, with no row, row name or column", async () => {
  const g = await sample("08"), s = inside(good(g));
  expect(s.chart.kind).toBe("bar");
  const doc = project({ ...s, chart: { ...s.chart, protect: "index" } as Chart });
  const names = g.data!.cols.flatMap((c) => [c.name, ...(c.levels ?? [])]);
  for (const [where, out] of [["the live copy", publicDoc(doc)], ["the working copy", await checkGraphs(doc, project(s), gone)]] as const) {
    const said = JSON.stringify(out);
    expect(out.sections[0], where).not.toHaveProperty("recipe");
    expect(out.sections[0], where).not.toHaveProperty("twin");
    expect(said, where).not.toContain("cafe_takings");
    // "shrinks to 4.6%" was in the title code wrote.
    if (where === "the working copy") expect((out.sections[0] as typeof s).chart.title, where).toBe("Takings");
    expect(said, where).not.toContain(names[0]!);
    expect(said, where).not.toContain(g.data!.cols[0]!.v!.slice(0, 3).join(","));
  }
  expect(chartValues((publicDoc(doc).sections[0] as typeof s).chart)[0]).toBe(100);
});

test("an open graph goes live with its rows and without what is only the person's", async () => {
  const g = await sample("04"), s = inside(good(g)), live = publicDoc(project(s)).sections[0] as typeof s;
  expect(s.recipe!.misses.length).toBeGreaterThan(0);
  expect(live.recipe!.misses).toEqual([]);
  expect(live.recipe!.stated.map((q) => q.quote).join("")).toBe("");
  expect(live).not.toHaveProperty("twin");
  expect(sameJson(live.recipe!.data, s.recipe!.data)).toBe(true);
  // It draws the same: only the ids, which come from the recipe, are different.
  const drawn = (r: unknown) => {
    const d = drawGraph(r, undefined, DEFAULT_THEME)!;
    return d.html.replaceAll(d.id, "id");
  };
  expect(drawn(live.recipe)).toBe(drawn(s.recipe));
});

test("a rows file is one of the project's files, and losing it costs the recipe alone", async () => {
  const c = good(await sample("06")), id = "0b8f3b4e-5c3a-4c39-9a55-0d0a4e0c1a11";
  expect(c.long).toBe(true);
  const s = graphSection("graph-1", c, { file: id, rows: c.rows!.rows }), doc = project(s);
  expect(fileIdsIn(doc)).toEqual([id]);
  expect(withoutFiles(doc, new Set([id]))).toBe(doc);
  expect(withoutFiles(doc, new Set()).sections).toEqual([{ id: s.id, kind: "graph", chart: s.chart }]);
  // Rows sent inside the project when they belong in a file aren't kept: only the server writes the file.
  expect((await checkGraphs(project(graphSection("graph-1", c, { in: c.rows! })), null, gone)).sections[0]).toEqual({ id: s.id, kind: "graph", chart: s.chart });
  // A file whose rows say something else.
  const rows = structuredClone(c.rows!);
  rows.cols[0]!.v = rows.cols[0]!.v!.map((v) => (v === null ? v : v * 2));
  expect((await checkGraphs(doc, null, async () => rows)).sections[0]).not.toHaveProperty("recipe");
  expect((await checkGraphs(doc, null, async () => c.rows)).sections[0]).toHaveProperty("recipe");
});
