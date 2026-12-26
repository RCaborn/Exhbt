import "../lib/graphs/forms/all";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { standsOn } from "../components/exhbt-editor/figures/graph/edit";
import { checkGraph, newGraphSection } from "../lib/graph-check";
import { sayRight } from "../lib/graph-recipe";
import { repairDraft, toDoc, type Draft } from "../lib/ai/draft-answer";
import { emptyDoc, findingsOf, LIMITS, plain, validateForPublish, wordCount, type ExhbtDoc, type SectionOf } from "../lib/exhbt/blocks";
import { isReading, type Chart } from "../lib/exhbt/charts";
import { aiVersionOf } from "../lib/exhbt/draft-blocks";
import { withGraph } from "../lib/exhbt/graph-in";
import { checkRows, numbersAsWritten } from "../lib/exhbt/numbers";
import { numbersInDoc } from "../lib/exhbt/verify";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/*
 * A graph drawn from the person's files goes into a project that was drafted a moment before. Found on 26 December 2026 by putting nine made-up students
 * through the whole of it: three of them couldn't publish, because the table the graph keeps of itself had taken the page past its 200 words, and the list
 * of numbers to check tore the times on it apart. No page is opened.
 */

const table = (title: string, columns: string[], rows: string[][]): Chart => ({ kind: "table", title, columns, rows }) as Chart;
/** Only that there is a recipe is asked of it here. */
const ours = (chart: Chart, id = "g"): SectionOf<"graph"> => ({ id, kind: "graph", chart, recipe: { form: "asked" } }) as unknown as SectionOf<"graph">;
const PRICES = table("Kelderby grew dearer than Aldmoor", ["Year of sale", "Aldmoor", "Kelderby"], [["2019", "£1,965", "£2,024"], ["2022", "£2,270", "£2,340"], ["2024", "£2,391", "£2,512"]]);

test("what a graph prints beside its marks is a reading, and a name isn't", () => {
  for (const t of ["£1,965", "2019", "1:03", "0:38", "49.7", "−3.5", "20 °C", "3.58 m", "5.0 cm", "12 mg/L", "120 m²", "7%", "under 1%", "44 of 396 (11%)", "95 of 216", "5 to 7", "5–7", "3.2 ± 0.4"]) expect(isReading(t), t).toBe(true);
  for (const t of ["", "Aldmoor", "Site 1", "Up to 500 m", "8 mm holes", "Week 3", "Before 1670", "10 charts a week"]) expect(isReading(t), t).toBe(false);
});

test("the words of a graph of ours are its title and its names; in a table somebody typed every cell counts", () => {
  const of = (s: SectionOf<"graph">) => wordCount({ ...emptyDoc(), sections: [s] }) - wordCount({ ...emptyDoc(), sections: [] });
  expect(of(ours(PRICES))).toBe("Kelderby grew dearer than Aldmoor Year of sale Aldmoor Kelderby".split(" ").length);
  expect(of({ id: "g", kind: "graph", chart: PRICES })).toBe(of(ours(PRICES)) + 9);
});

const drafted = (name: string) => {
  const { material, answer } = JSON.parse(readFileSync(join(__dirname, "fixtures", "drafts", `${name}.json`), "utf8")) as { material: string; answer: Draft };
  const doc = toDoc(repairDraft(answer, "seven", { story: true }) as Draft, material);
  return { doc, ai: aiVersionOf(doc, material) };
};
const many = (n: number, word: string) => Array.from({ length: n }, () => word).join(" ");
/** A graph whose names hold `n` words. */
const wordy = (n: number) => ours(table("Second fell", ["Kind", "Before", "After"], [["First", "12", "14"], [many(n, "second"), "11%", "9%"]]));
/** One that takes this draft twelve words past the page's limit. */
const tooLong = (doc: ExhbtDoc) => wordy(LIMITS.totalWords + 13 - wordCount(withGraph(doc, wordy(1))!.doc));

for (const name of ["nursing", "chemistry", "bees", "costume"]) {
  test(`${name}: a draft nobody has typed in makes room for its graph, and can be published`, () => {
    const { doc, ai } = drafted(name), long = tooLong(doc), out = withGraph(doc, long, ai)!;
    expect(wordCount(withGraph(doc, long)!.doc)).toBe(LIMITS.totalWords + 12);
    expect(out.cut).toBeGreaterThanOrEqual(12);
    expect(wordCount(out.doc)).toBeLessThanOrEqual(LIMITS.totalWords);
    expect(out.doc.sections.find((s) => s.id === out.id)).toMatchObject({ kind: "graph", chart: long.chart, recipe: long.recipe });
    // Whole things went, and nothing was written: each finding left is one the draft had.
    for (const f of findingsOf(out.doc)) expect(findingsOf(doc).map(plain)).toContain(plain(f));
    expect(out.doc.title).toBe(doc.title);
    // Somebody has typed in it: their words stay, every one, and the count over the page says it is too long.
    const typed = { ...doc, title: `${doc.title} again` }, kept = withGraph(typed, long, ai)!;
    expect(kept.cut).toBe(0);
    expect(wordCount(kept.doc)).toBeGreaterThan(LIMITS.totalWords);
    expect(kept.doc.flow).toEqual(typed.flow);
    // Nor is anything taken where the AI's version isn't known.
    expect(withGraph(doc, long)!.cut).toBe(0);
  });
}

test("with a real graph of seven long names, what goes in can go live", async () => {
  const names = ["Bright paper by the front door", "Plain paper by the front door", "Bright paper beside the kitchen sink", "Plain paper beside the kitchen sink", "Bright paper above the office printer", "Plain paper above the office printer", "No sign in the back corridor"];
  const r = ask(await wrote(`# Signs\n\n${names.map((n, i) => `${n}: ${12 + 3 * i} people stopped.`).join("\n")}`), {
    kind: "dots",
    title: "More people stopped where there was no sign at all",
    finding: "More people stopped in the back corridor.",
    measure: "People who stopped to read, in one lunch hour each",
    rows: names.map((n, i) => [n, `${12 + 3 * i}`]),
    strong: [names[6]!],
    oneIs: "sign",
  });
  expect(r.cant).toBe("");
  const c = checkGraph(r.g!.recipe, r.g!.data);
  if (!c.ok) throw new Error(c.why);
  const section = sayRight(newGraphSection("g", c, { in: c.rows! }));
  // The bees' draft, with a note on its second step that leaves ten words too few for this graph.
  const { doc: bees } = drafted("bees"), room = LIMITS.totalWords - wordCount(withGraph(bees, section)!.doc);
  const doc: ExhbtDoc = { ...bees, flow: bees.flow.map((f, i) => (i === 1 ? { ...f, detail: many(room + 10 + (f.detail ?? "").split(/\s+/).filter(Boolean).length, "word") } : f)) }, ai = aiVersionOf(doc, "");
  const over = (d: ExhbtDoc) => validateForPublish(d).filter((i) => i.path === "");
  expect(over(withGraph(doc, section)!.doc)).toHaveLength(1);
  const out = withGraph(doc, section, ai)!;
  expect(out.cut).toBeGreaterThan(0);
  expect(over(out.doc)).toEqual([]);
});

test("a graph with few words takes nothing out", () => {
  const { doc, ai } = drafted("nursing"), short = { ...doc, sections: doc.sections.filter((s) => s.kind !== "reflection") }, own = { ...ai, blocks: { ...ai.blocks } };
  const out = withGraph(short, ours(table("Balances rose", ["Audit", "Worked out"], [["1", "17"], ["2", "22"]])), own)!;
  expect(out.cut).toBe(0);
  expect(out.doc.flow).toEqual(short.flow);
});

/* ---------------- The list of numbers to check ---------------- */

const listed = (d: ExhbtDoc, quotes: { value: string; quote: string }[] = []) => {
  const doc = { ...d, checks: {} } as ExhbtDoc;
  return checkRows({ ...doc, unverified: [...new Set(numbersInDoc(doc))] }, quotes);
};

test("a time of day or of a race is one number in the list, as the graph prints it", () => {
  const doc: ExhbtDoc = { ...emptyDoc(), sections: [ours(table("Hands stayed in longer after swearing", ["Neutral word", "Swear word"], [["1:03", "1:36"], ["0:38", "0:37"]]))] };
  const rows = listed(doc).filter((r) => r.kind === "found");
  expect(rows).toHaveLength(1);
  expect(rows[0]!.drawn).toBe(true);
  expect(rows[0]!.shown).toEqual(["1:03", "1:36", "0:38", "0:37"]);
});

test("a year in the words stays a year beside a price of the same digits, and the year's sentence is no proof of the price", () => {
  const years = "I used every sale between January 2019 and December 2024.";
  const doc: ExhbtDoc = { ...emptyDoc(), context: "House prices to 2024", sections: [ours(PRICES)] };
  const quotes = ["2019", "2024"].map((value) => ({ value, quote: years })), rows = listed(doc, quotes);
  expect(numbersAsWritten(doc)("2024")).toBe("2024");
  // Without the words, the number is the graph's alone.
  expect(numbersAsWritten({ ...doc, context: "" })("1965")).toBe("£1,965");
  const graph = rows.find((r) => r.drawn)!;
  expect(graph.shown).toContain("£2,340");
  const only: ExhbtDoc = { ...emptyDoc(), sections: [ours(table("Kelderby grew dearer", ["Town", "Price"], [["Kelderby", "£2,024"]]))] };
  expect(listed(only, quotes).find((r) => r.drawn)).toMatchObject({ shown: ["£2,024"], quotes: [] });
  // A sentence that has the price is shown.
  const said = "In Kelderby a square metre cost £2,024 at the start.";
  expect(listed(only, [{ value: "2024", quote: said }]).find((r) => r.drawn)!.quotes).toEqual([said]);
});

/* ---------------- Where its numbers came from ---------------- */

test("the list under a graph prints each number as the graph does, with the line the title names and both ends", async () => {
  const years = [2019, 2020, 2021, 2022, 2023, 2024], towns = { Aldmoor: 1964.627, Kelderby: 2024.413 };
  const rows = [["year", "town", "price"], ...years.flatMap((y, i) => Object.entries(towns).map(([t, v]) => [`${y}`, t, (v + 61.37 * i * (t === "Kelderby" ? 1.4 : 1)).toFixed(3)]))];
  const r = ask(await withFile("sales.csv", rows, "# Two towns\n\nKelderby's prices pulled away from Aldmoor's."), {
    kind: "lines",
    title: "Kelderby's prices pulled away from Aldmoor's",
    finding: "Kelderby's prices pulled away from Aldmoor's.",
    measure: "Average price per square metre, £",
    file: { table: "sales.csv", y: ["price"], x: "year", by: "town", how: "average" as const, rowIs: "sale" },
    strong: ["Kelderby"],
    oneIs: "sale",
  });
  expect(r.cant).toBe("");
  const list = standsOn(r.g!.recipe, r.g!.data);
  expect(list.length).toBeGreaterThan(1);
  expect(list[0]).toMatchObject({ text: "2019", from: "sales.csv" });
  expect(list.map((q) => q.text)).toContain("2024");
  expect(list[0]!.what).toMatch(/£1,965/);
  expect(JSON.stringify(list)).not.toMatch(/1,?964\.6/);
});

test("rows our AI copied out of the write-up are said to be from there, and never to have been typed in", async () => {
  const r = ask(await wrote("# Bus stops\n\nAt Elm Road the wait was 4 minutes, at Mill Lane 9 minutes and at Quay Street 6 minutes."), {
    kind: "dots",
    title: "Mill Lane had the longest wait",
    finding: "Mill Lane had the longest wait.",
    measure: "Wait, minutes",
    rows: [["Elm Road", "4"], ["Mill Lane", "9"], ["Quay Street", "6"]],
    strong: ["Mill Lane"],
    oneIs: "stop",
  });
  expect(r.cant).toBe("");
  const list = standsOn(r.g!.recipe, r.g!.data);
  expect(list.map((q) => q.text)).toEqual(expect.arrayContaining(["Elm Road", "Mill Lane", "Quay Street"]));
  expect(new Set(list.map((q) => q.from))).toEqual(new Set(["Your write-up"]));
  // Each row once.
  expect(new Set(list.map((q) => q.text)).size).toBe(list.length);
});
