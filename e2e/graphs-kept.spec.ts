import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { drawGraph } from "../components/graphs/drawn";
import { chartIssues, type Chart } from "../lib/exhbt/charts";
import { checkGraph } from "../lib/graph-check";
import { looseNumbers, quotesFor } from "../lib/graph-words";
import { graphOf, planOf, readAll } from "../lib/graphs";
import { behind } from "../lib/graphs/behind";
import { deep } from "../lib/graphs/every";
import { recheck } from "../lib/graphs/recheck";
import { cases } from "./fixtures/graphs/cases/round5-split-files";
import { DEFAULT_THEME } from "../lib/portfolio-themes";
import { FIXTURES, is } from "./graphs";

// The server's own check against the graphs the engine made from real write-ups (round five), one file for each
// kind of drawing and more. Every one is kept as it is and drawn as the engine drew it, and one with a false number,
// two rows swapped, another unit or a field nobody knows is not. No page is opened.

type Kept = Record<"every" | "plain", Checked | undefined> & { id: string; project: string; show: "every" | "plain" | "none" };
const KEPT = join(FIXTURES, "kept"), files = readdirSync(KEPT).sort();
const graphs = files.flatMap((f) => {
  const k = JSON.parse(readFileSync(join(KEPT, f), "utf8")) as Kept;
  return (["every", "plain"] as const).flatMap((which) => (k[which] ? [{ name: `${k.id} ${which}`, project: k.project, g: k[which] }] : []));
});
const named = (name: string) => structuredClone(graphs.find((q) => q.name === name)!.g);
/** The write-up a graph was made from, where this repository has it as plain text. */
const writeUp = (project: string) => {
  const dir = ["samples", "more"].map((d) => join(FIXTURES, d, project)).find(existsSync);
  return dir && !readdirSync(dir).some((f) => /\.(?:pdf|docx)$/.test(f)) ? readdirSync(dir).filter((f) => /\.(?:md|txt)$/.test(f)).map((f) => readFileSync(join(dir, f), "utf8")).join("\n") : null;
};
const WIDTHS = [320, 520, 720];
const drawn = (g: Checked) => figure(structuredClone(g), WIDTHS, { id: "g" }).html;
const why = (g: Checked, quotes?: string[]) => {
  const c = checkGraph(g.recipe, g.data, quotes ? { quotes, strict: true } : {});
  return c.ok ? "" : c.why;
};
/** What the check says once one thing about the graph is changed. */
const after = (g: Checked, change: (g: Checked) => void, quotes?: string[]) => {
  const x = structuredClone(g);
  change(x);
  return why(x, quotes);
};
/** The text once for each number in it, with that number's last digit changed. What code fills in, "{F1}", is left alone. */
const misread = (s = "") =>
  [...s.matchAll(/\{\w+\}|\d+(?:[.,]\d+)*/g)].flatMap((m) => (m[0].startsWith("{") ? [] : [`${s.slice(0, m.index)}${m[0].slice(0, -1)}${(Number(m[0].at(-1)) + 3) % 10}${s.slice(m.index + m[0].length)}`]));

test("every graph the engine kept passes as it is, and is drawn as the engine drew it", () => {
  test.setTimeout(120_000);
  // A smallest value left behind when its line was replaced: nothing points at it, so it goes, and only the numbers table loses a word.
  const stale = ["07 every", "08 every", "12 every", "26 every", "31 every", "81 every"], noTable = (h: string) => h.replace(/<table>[^]*?<\/table>/g, "");
  expect(graphs.length).toBeGreaterThan(55);
  for (const { name, g } of graphs) {
    const c = checkGraph(g.recipe, g.data);
    is(`${name} is kept`, c.ok, c.ok ? "" : c.why);
    if (!c.ok) continue;
    const again = recheck(c.recipe, c.rows);
    is(`${name} passes again from what was kept`, again.ok, again.ok ? "" : again.why);
    if (!again.ok) continue;
    const was = drawn(g), now = drawn({ recipe: { ...again.graph.recipe, data: undefined }, data: again.graph.data } as Checked);
    is(`${name} is drawn as it was`, stale.includes(name) ? noTable(was) === noTable(now) : was === now);
    is(`${name} has a plain chart that could be published`, chartIssues(c.chart, "chart").length === 0, JSON.stringify(c.chart));
  }
});

test("the plain chart beside each kind of graph says the same thing", () => {
  const chart = (name: string) => {
    const g = named(name), c = checkGraph(g.recipe, g.data);
    if (!c.ok) throw new Error(`${name}: ${c.why}`);
    return c.chart;
  };
  // Averages along a scale, a line for each group, from an average that isn't in the recipe as well as the ones that are.
  expect(chart("01 every")).toMatchObject({ kind: "line", xTitle: "Pendulum length", unit: "s", series: ["Day 1", "Day 2"], rows: [{ label: "30 cm", values: [11.26, 10.99] }, { label: "50 cm" }, { label: "70 cm" }, { label: "90 cm" }, { label: "110 cm", values: [21.55, 21.04] }] });
  // The same numbers copied from the write-up's own table. The axis has the unit its steps leave out.
  expect(chart("01 plain")).toMatchObject({ kind: "line", xTitle: "Pendulum length, cm", rows: [{ label: "30", values: [11.26, 10.99] }, {}, {}, {}, { label: "110", values: [21.55, 21.04] }] });
  // Two measures in one unit.
  expect(chart("02 every")).toMatchObject({ kind: "bar", yTitle: "Average", unit: "ms", rows: [{ label: "Phone on desk", value: 450 }, { label: "Phone in other room", value: 436 }] });
  // Shares, and the two counts where the whole is too small for a percentage or the title counts them.
  expect(chart("07 plain")).toMatchObject({ kind: "bar", unit: "%", rows: [{ value: 59 }, { value: 81 }, { value: 74 }] });
  expect(chart("11 plain")).toMatchObject({ kind: "groupedBar", series: ["Let in", "Decisions"], rows: [{ values: [2, 18] }, { values: [8, 18] }] });
  // Dates are a table, and never big numbers. One known only by its year says only its year.
  expect(chart("09 plain")).toMatchObject({ kind: "table", rows: [["Grant cut to church schools", "1876"], ["Lowe ruling", "14 November 1879"], {}, {}, {}, {}] });
  // Times on a clock are minutes, whichever way they were kept.
  for (const which of ["every", "plain"]) expect(chart(`83 ${which}`)).toMatchObject({ kind: "bar", unit: "min", rows: [{ label: "Middle of main path", value: 13.13 }, { value: 7.63 }, { value: 5.27 }, { value: 2.4 }, { value: 1.53 }] });
  expect(chart("96 plain")).toMatchObject({ kind: "numbers", tiles: [{ value: 7.43, label: "R7, fast start", unit: "min" }, { value: 7.23, label: "R7, even pace", unit: "min" }, {}, {}] });
  // Below nothing stays below nothing.
  expect(chart("63 plain")).toMatchObject({ kind: "bar", unit: "%", rows: [{ value: -1.8 }, { value: -3 }, { value: -6.2 }, { value: -3.9 }, { value: -5.1 }, { value: -1.8 }] });
  expect(chart("72 plain")).toMatchObject({ kind: "line", unit: "£", rows: expect.arrayContaining([{ label: "1", values: [-1701] }, { label: "7", values: [389] }]) });
  // More lines than a plain chart has: the one the graph is about.
  expect(chart("28 plain")).toMatchObject({ kind: "line", unit: "mg/l", series: ["R6 Footbridge (below works)"] });
  // Where each began and ended, when there are five of them, named by what the steps are.
  for (const which of ["every", "plain"]) expect(chart(`65 ${which}`)).toMatchObject({ kind: "groupedBar", series: ["Hours under the lamp 0", "Hours under the lamp 80"], rows: [{ label: "Madder", values: [0, 6.9] }, {}, { label: "Indigo", values: [0, 3.7] }, {}, {}] });
  // No chart calls a number only "from the write-up", or "the main number", beside one with a name.
  for (const { name } of graphs) {
    const c = chart(name) as Extract<Chart, { kind: "numbers" }>;
    if (c.kind === "numbers") is(`${name} names each number`, c.tiles.every((t) => !/^(?:Also )?from the write-up$|^The main number$|^Numbers? /i.test(t.label)), JSON.stringify(c.tiles));
  }
});

test("a number that isn't true is refused, whichever part of the graph it is in", () => {
  test.setTimeout(180_000);
  const seen = { words: 0, facts: 0, stated: 0, units: 0 }, passed: string[] = [];
  for (const { name, project, g } of graphs) {
    const text = writeUp(project), quotes = text === null ? null : quotesFor(g.recipe, g.data, text), r = g.recipe;
    if (quotes) {
      is(`${name} passes with the sentences its numbers came from`, why(g, quotes) === "", why(g, quotes));
      for (const field of ["title", "note", "tested"] as const)
        for (const t of misread(r[field])) {
          seen.words++;
          if (!after(g, (x) => (x.recipe[field] = t), quotes)) passed.push(t);
        }
      for (const t of misread(r.guide?.name)) {
        seen.words++;
        is(`${name}: a line called "${t}" is refused`, !!after(g, (x) => (x.recipe.guide!.name = t), quotes));
      }
    }
    // The fact as it prints, and the fact and its number together.
    r.facts.forEach((f, i) => {
      if (f.kind === "min") return;
      seen.facts++;
      const other = misread(f.text)[0]!;
      is(`${name}: ${f.id} printed as ${other} is refused`, !!after(g, (x) => (x.recipe.facts[i]!.text = other)));
      is(`${name}: another ${f.kind} than ${f.text} is refused`, !!after(g, (x) => Object.assign(x.recipe.facts[i]!, { value: f.value * 1.13 + 0.7, text: f.text.replace(/\d[\d.,]*/, (f.value * 1.13 + 0.7).toFixed(3)) })));
      if (f.value) is(`${name}: ${f.id} a thousand times out is refused`, !!after(g, (x) => (x.recipe.facts[i]!.value *= 1000)));
    });
    // A limit, or any number copied from the write-up, against its own sentence.
    r.stated.forEach((s, i) => {
      const other = misread(s.text)[0];
      if (!other || !(quotes || s.quote)) return;
      seen.stated++;
      if (!after(g, (x) => Object.assign(x.recipe.stated[i]!, { text: other, value: Number(other.replace(/[^\d.]/g, "")) }), quotes ?? undefined)) passed.push(`${s.text} as ${other}`);
    });
    // The rows said to be in another unit than the numbers printed from them.
    const y = g.data!.cols.find((c) => c.name === r.y[0]), times = ({ ms: "s", s: "ms", g: "kg", mm: "m", MPa: "kPa", W: "kW", "mg/l": "g/l" } as Record<string, string>)[y?.unit ?? ""];
    if (y && times && r.facts.some((f) => f.cols[0] === y.name && !["share", "percent", "count"].includes(f.kind))) {
      seen.units++;
      is(`${name}: ${y.unit} said to be ${times} is refused`, !!after(g, (x) => (x.data!.cols.find((c) => c.name === y.name)!.unit = times)));
    }
  }
  // What gets by is another number of the same project, in the words alone: the graph can't know which of two true numbers was meant.
  expect(passed.sort()).toEqual([
    "12 hedges, mostly 1 visits each: width against species per site",
    "18 as 11",
    "Five breads, six slices each, against 3% control",
    "Two wards, 26 weekly one-hour audits, against weeks 1-13",
    "Two wards, 26 weekly one-hour audits, against weeks 4-10",
  ]);
  expect(seen.words).toBeGreaterThan(70);
  expect(seen.facts).toBeGreaterThan(200);
  expect(seen.stated).toBeGreaterThan(50);
  expect(seen.units).toBeGreaterThan(8);
});

test("rows swapped under a number, an average that isn't one, and a field nobody knows are refused", () => {
  // The two mixes' strengths the other way round: the marked one is no longer what the graph says.
  const swap = (g: Checked, a: number, b: number) => {
    const v = g.data!.cols.find((c) => c.name === g.recipe.y[0])!.v!;
    [v[a], v[b]] = [v[b]!, v[a]!];
  };
  for (const [name, a, b] of [["24 plain", 0, 2], ["49 plain", 3, 4], ["97 plain", 5, 6], ["02 plain", 0, 1], ["63 plain", 0, 2]] as const) {
    expect(after(named(name), () => {}), name).toBe("");
    expect(after(named(name), (x) => swap(x, a, b)), `${name} swapped`).not.toBe("");
  }
  // Two readings from different groups: both averages move.
  const bars = named("24 every"), group = bars.data!.cols.find((c) => c.name === bars.recipe.by || c.name === bars.recipe.x)!.v!, last = group.findIndex((k) => k !== group[0]);
  expect(after(bars, (x) => swap(x, 0, last))).not.toBe("");

  for (const { name, g } of graphs) {
    const n = g.recipe.facts.findIndex((f) => f.kind === "mean" && f.value);
    if (n >= 0) is(`${name}: an average said to be the largest is refused`, !!after(g, (x) => (x.recipe.facts[n]!.kind = "max")));
    const top = g.recipe.facts.findIndex((f) => f.kind === "max" || f.kind === "p95");
    if (top >= 0) is(`${name}: the largest said to be an average is refused`, !!after(g, (x) => (x.recipe.facts[top]!.kind = "mean")));
    const odd: [string, (x: Checked) => void][] = [
      ["the recipe", (x) => Object.assign(x.recipe, { blend: 1 })],
      ["a fact", (x) => Object.assign(x.recipe.facts[0] ?? x.recipe, { sure: true })],
      ["a column", (x) => Object.assign(x.data!.cols[0]!, { email: "x" })],
      ["the rows", (x) => Object.assign(x.data!, { more: [] })],
    ];
    for (const [where, change] of odd) is(`${name}: a field nobody knows in ${where} is refused`, /nobody here knows/.test(after(g, change)));
  }
});

test("a number typed into the words is found in the write-up, or named for the person to look at", () => {
  const g = named("06 plain"), text = writeUp("06-web-cache")!;
  expect(looseNumbers(g.recipe, g.data).map((q) => [q.field, q.words])).toEqual([["tested", "2,500 requests"]]);
  const quotes = quotesFor(g.recipe, g.data, text);
  expect(quotes).toHaveLength(1);
  expect(text).toContain(quotes[0]!);
  expect(looseNumbers(g.recipe, g.data, quotes)).toEqual([]);
  // Without the sentence the graph is kept, and the words are named.
  const c = checkGraph(g.recipe, g.data);
  expect(c.ok && c.look).toEqual(["2,500 requests"]);
  expect(why({ ...g, recipe: { ...g.recipe, tested: "2,600 requests replayed once" } }, quotes)).toBe("Nothing in the write-up or the rows has 2,600 requests.");
  // A title may use the name of the row it is about, and not of another. "Day 4" is no day of a graph of two.
  const bread = named("49 plain"), of = (title: string) => looseNumbers({ ...bread.recipe, title }, bread.data).map((q) => q.words);
  expect(of(bread.recipe.title)).toEqual([]);
  expect(of(bread.recipe.title.replace("3%", "7%"))).toEqual(["7% psyllium"]);
  const swing = named("01 plain");
  expect(looseNumbers({ ...swing.recipe, title: "Day 4 swings were longer" }, swing.data, ["Each day had 4 lengths and 40 runs."]).map((q) => q.words)).toEqual(["4 swings"]);
});

test("a reading far out of range is refused, or drawn with every place worked out", () => {
  const bad: string[] = [], theme = DEFAULT_THEME;
  for (const { name, g } of graphs) {
    for (const [c, col] of (g.data?.cols ?? []).entries()) {
      if (col.type === "group" || !col.v?.length) continue;
      for (const v of [-1, 9e15]) {
        const x = structuredClone(g);
        x.data!.cols[c]!.v![0] = v;
        const k = checkGraph(x.recipe, x.data);
        const at = k.ok && /(?:x|y|cx|cy|r|d|viewBox|height|width|points|transform)="[^"]*(?:NaN|Infinity)[^"]*"/.exec(drawGraph(k.recipe, k.rows, theme)?.html ?? "NaN");
        if (at) bad.push(`${name}, column ${c} at ${v}: ${at[0].slice(0, 60)}`);
      }
    }
  }
  expect(bad).toEqual([]);
});

test("a run of readings with averages over it stands on stems, and a gap that may be chance is said once, in view", () => {
  const plain = (html: string) => html.replace(/<details[\s\S]*?<\/details>/g, " ").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  const cafe = drawn(named("08 every"));
  expect(plain(cafe).match(/could be chance/g)?.length).toBeGreaterThan(0);
  expect(new Set(plain(cafe).match(/[^.]*could be chance[^.]*\./g))).toHaveProperty("size", 1);
  // The days go up from nought, a line each, 14 of them darker, and nothing joins one to the next.
  const stems = [...cafe.matchAll(/ d="((?:M[\d.]+ [\d.]+V[\d.]+){20,})"/g)].map((m) => m[1]!.split("M").length - 1);
  expect(stems).toEqual(Array(WIDTHS.length).fill(74));
  expect(cafe).not.toMatch(/class="gx-hair gx-s-soft"[^>]*d="M[^"]*L/);
});

test("a fall is printed without its minus only where the words say which way it goes", async () => {
  const rows = [["Ama", "3.25", "3.13"], ["Bea", "3.14", "3.07"], ["Cal", "3.18", "3.14"], ["Dev", "3.21", "3.16"], ["Eve", "3.07", "3.05"], ["Fin", "3.13", "3.12"]];
  const report = `# Six weeks of jump training\n\nTwenty metre sprint time, in seconds, before and after.\n\n| Player | Before (s) | After (s) |\n|---|---|---|\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n\nEvery player was quicker after six weeks. The biggest gain was Ama's, 0.12 s faster.\n`;
  const { paper } = await planOf([{ name: "report.md", bytes: new TextEncoder().encode(report) }]);
  const g = graphOf(paper.m, paper, {
    finding: "Every player was quicker after six weeks.", kind: "pairs", measure: "20 m sprint time, s", across: ["Before", "After"], acrossName: "",
    rows: rows.map(([name, ...values]) => ({ name, values })), rowIs: "player", strong: [], limit: { value: "", name: "", on: "" },
    title: "Every player was quicker after six weeks", note: { text: "Biggest gain, 0.12 s faster", on: "Ama", at: "After" }, tested: "", file: { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" },
  }).plain!;
  const fall = g.recipe.facts.find((f) => f.kind === "diff")!;
  expect(g.recipe.note).toBe(`Biggest gain, {${fall.id}} faster`);
  expect([fall.text, Math.round(fall.value * 100)]).toEqual(["0.12 s", -12]);
  expect(why(g)).toBe("");
  const says = (note: string) => after(g, (x) => (x.recipe.note = note.replace("#", `{${fall.id}}`)));
  for (const note of ["Fell # in six weeks", "Shaved # off", "A gap of #", "# ahead of the first run"]) expect(says(note), note).toBe("");
  for (const note of ["Up # in six weeks", "Rose by #", "The gap grew by #", "# at the end"]) expect(says(note), note).toContain("prints as 0.12 s");
});

test("a share either side of a line is held to where the line stands, which side it is of, and the words for both", async () => {
  const night = named("93 every"), stated = (g: Checked) => g.recipe.stated[0]!, share = (g: Checked, i = 0) => g.recipe.facts[i]!;
  expect(why(night)).toBe("");
  // An hour later the line is not midnight, and called one o'clock it is not where the shares are cut.
  expect(after(night, (g) => { stated(g).value += 1 / 24; })).toContain("prints as Midnight");
  expect(after(night, (g) => { stated(g).value += 1 / 24; stated(g).text = "1 am"; })).toContain("line isn't where the shares are taken");
  expect(after(night, (g) => { g.recipe.names.share = "after midnight"; })).toContain("shares are of the other side");
  // A side said with a "not", or in a word of their own, is theirs to answer for.
  for (const words of ["not after midnight", "early"]) expect(after(night, (g) => { g.recipe.names.share = words; }), words).toBe("");
  expect(after(night, (g) => { Object.assign(share(g, 1), { where: share(g, 1).where!.replace("<", ">="), value: 70.6897, text: "71%" }); })).toContain("both sides of the line");
  expect(after(night, (g) => { [share(g, 0).where, share(g, 1).where] = [share(g, 1).where, share(g, 0).where]; })).toContain("the rows don't give that");
  expect(after(night, (g) => { const at = g.data!.cols.find((c) => c.type === "date")!; at.v = at.v!.map((v) => (v === null ? v : v + 1 / 24)); })).toContain("the rows don't give that");
  const kept = checkGraph(night.recipe, night.data);
  // A line at a time is kept as a count of days, and no reader is shown one.
  expect(kept.ok && kept.chart).toEqual({ kind: "bar", title: "Hedgehogs came before midnight, foxes mostly after", xTitle: "Species", yTitle: "Before midnight", unit: "%", highlight: 0, rows: [{ label: "Hedgehog", value: 64 }, { label: "Fox", value: 29 }] });

  // Fifteen made-up projects with a line at a number, a time or a date.
  let n = 0;
  for (const k of await cases()) {
    const m = await readAll(k.files), g = deep(k.c, behind(k.c, m)!, m)?.every as Checked | undefined;
    is(`${k.id} is drawn`, !!g);
    if (!g) continue;
    n++;
    const c = checkGraph(g.recipe, g.data);
    is(`${k.id} is kept`, c.ok, c.ok ? "" : c.why);
    if (!c.ok) continue;
    is(`${k.id} is drawn as it was`, drawn(g) === drawn({ recipe: { ...c.recipe, data: undefined }, data: c.rows } as Checked));
    const shares = g.recipe.facts.filter((f) => f.kind === "share").map((f) => Math.round(f.value));
    is(`${k.id} has the same shares in its plain chart`, chartIssues(c.chart, "chart").length === 0 && (c.chart.kind === "bar" ? c.chart.rows.map((r) => r.value).join() === shares.join() : c.chart.kind === "numbers" && c.chart.tiles[0]!.value === shares[0]), JSON.stringify(c.chart));
  }
  expect(n).toBe(15);
});
