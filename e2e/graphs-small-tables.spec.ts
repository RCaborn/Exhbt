import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { drawGraph } from "../components/graphs/drawn";
import type { Checked } from "../components/graphs/draw";
import { emptyDoc, ExhbtDocSchema, publicDoc, text, type ExhbtDoc } from "../lib/exhbt/blocks";
import { chartIssues, chartValues, protectModes, type Chart } from "../lib/exhbt/charts";
import { checkGraph, graphSection } from "../lib/graph-check";
import { protectedTwin, twinOf } from "../lib/graph-twin";
import { choose, readAll, settle, type Settled } from "../lib/graphs";
import { recheck } from "../lib/graphs/recheck";
import { DEFAULT_THEME } from "../lib/portfolio-themes";
import { CASES, filesFor, type Case } from "./fixtures/graphs/cases/cases3";
import { CASES4 } from "./fixtures/graphs/cases/cases4";
import { CASES5, CASES6, CASES7, RIGHT5, RIGHT6, RIGHT7 } from "./fixtures/graphs/cases/cases5";
import { answer, RIGHT4, type Q4 } from "./fixtures/graphs/cases/picks4";
import { FIXTURES, is } from "./graphs";
import { asStored, on, STORES } from "./graphs-stores";

// Graphs of a table of a few rows, and wide tables turned round (Recipe.small), once the engine has made them: kept,
// given a plain chart, protected, and drawn again from what was kept. And recipes kept before those existed.
// No page is opened. What the engine chooses to draw is e2e/graphs-round3.spec.ts and e2e/graphs-sceptic.spec.ts.

const settled = new Map<string, Settled>();
const read = async (c: Case) => settled.get(c.id + c.what) ?? settled.set(c.id + c.what, settle(await readAll(filesFor(c)))).get(c.id + c.what)!;
const known = (id: string) => (/^[svw]\d$/.test(id) ? CASES : [...CASES4, ...CASES5, ...CASES6, ...CASES7]).find((c) => c.id === id)!;
/** What code draws for one made-up project, or what a true answer to it draws. */
async function graph(id: string, right = false): Promise<Checked> {
  const m = await read(known(id)), q = right ? [...RIGHT4, ...RIGHT5, ...RIGHT6, ...RIGHT7].find((x) => x[0] === id)![1] : null;
  return structuredClone((q ? answer(m, q as Q4) : choose(m)).graph!);
}
const kept = (g: Checked) => {
  const c = checkGraph(g.recipe, g.data);
  if (!c.ok) throw new Error(c.why);
  return c;
};
const refused = (g: Checked) => {
  const c = checkGraph(g.recipe, g.data);
  return c.ok ? "" : c.why;
};
const project = (...sections: ExhbtDoc["sections"]): ExhbtDoc => ({ ...emptyDoc(), title: "Which wax burns longest?", gap: text("Why it matters"), sections });
const sent = (d: ExhbtDoc) => ExhbtDocSchema.parse(JSON.parse(JSON.stringify(d))) as ExhbtDoc;
/** Every number in the rows, as it is. */
const cells = (g: Checked) => g.data!.cols.filter((c) => c.v && !c.levels && c.type !== "date").map((c) => ({ name: c.name, v: c.v!.map((v) => (v === null ? null : v / 10 ** (c.dp ?? 0))) }));

const was = { ...process.env };
test.afterAll(() => {
  for (const k of ["EXHBT_GRAPHS", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) {
    if (was[k] === undefined) delete process.env[k];
    else process.env[k] = was[k];
  }
});

/** One of each: the case, how it is drawn, and the plain chart it gets. */
const EACH: [string, string, Chart["kind"]][] = [
  ["a1", "names", "bar"],
  ["e4", "pair", "groupedBar"],
  ["f2", "run", "line"],
  ["b1", "run", "line"],
  ["w2", "run", "groupedBar"],
  ["s6", "points", "line"],
  ["a5", "points", "line"],
  ["s7", "points", "bar"],
];

test("each kind of small table gets a plain chart of its own rows", async () => {
  for (const [id, small, kind] of EACH) {
    const g = await graph(id), c = kept(g).chart;
    expect(g.recipe.small, id).toBe(small);
    expect(c.kind, id).toBe(kind);
    expect(chartIssues(c, "chart"), id).toEqual([]);
    expect(protectModes(c.kind).length, `${id} can be protected`).toBeGreaterThan(0);
    // Every number in it stands in a row.
    const all = new Set(cells(g).flatMap((q) => q.v));
    expect(chartValues(c).filter((v) => !all.has(v)), id).toEqual([]);
  }
  expect(kept(await graph("a1")).chart).toEqual({
    kind: "bar", title: "Burn time for each wax", xTitle: "Wax", yTitle: "Burn time", unit: "hours", highlight: 3,
    rows: [{ label: "Paraffin", value: 38 }, { label: "Soy", value: 52 }, { label: "Rapeseed", value: 47 }, { label: "Beeswax", value: 61 }],
  });
  // Two bars a name, the later one picked out.
  expect(kept(await graph("e4")).chart).toMatchObject({ unit: "£", highlight: 1, series: ["Rent 2023", "Rent 2024"], rows: [{ label: "Millbank", values: [710, 805] }, {}, {}, {}, {}] });
  // Years along the bottom, printed as years.
  expect(kept(await graph("f2")).chart).toMatchObject({ xTitle: "Year", rows: [{ label: "2018", values: [34] }, {}, {}, {}, {}, { label: "2023", values: [18] }] });
  // A line for each of four, with the one the title is about picked out.
  expect(kept(await graph("b1", true)).chart).toMatchObject({ highlight: 1, series: ["Ada", "Bryn", "Cal", "Dee"], unit: "s" });
  // Five things are too many lines: where each started and ended. £578m never becomes £578.
  expect(kept(await graph("w2")).chart).toMatchObject({ yTitle: "Sales, £m", series: ["2018", "2023"], rows: [{}, { label: "Brightwell", values: [301, 578] }, {}, {}, {}] });
  expect(kept(await graph("w2")).chart).not.toHaveProperty("unit");
  // Points with names say where each stands across, in that order.
  expect(kept(await graph("s7")).chart).toMatchObject({ xTitle: "Town, buses an hour", rows: [{ label: "Wexley, 2", value: 6 }, {}, {}, {}, { label: "Cressing, 12", value: 28 }] });
});

test("rows that don't fit a plain chart give way to the numbers the words use", async () => {
  // Seven pairs are more than a plain chart holds.
  const seven = kept(await graph("f3")).chart;
  expect(seven).toMatchObject({ kind: "numbers", tiles: [{ value: 6, label: "Speed on paper minus glass, out of 7" }, {}] });
  // A name keeps its capital, and a turned table counts its things and not its cells.
  const g = await graph("b4");
  g.recipe.names.Stall = "Stall";
  g.data!.cols.find((c) => c.levels)!.levels![0] = "A name far too long for any label on a plain chart";
  const long = twinOf(g.recipe, g.data);
  expect(long).toMatchObject({ kind: "numbers", tiles: [{ value: 118, label: "Value, Fish, Sat" }, { value: 4, label: "Stalls measured" }] });
  expect(chartIssues(long, "chart")).toEqual([]);
});

for (const which of STORES)
  test(`${which} store: a small table's graph is kept, comes back drawn, and leaves none of its numbers once protected`, async () => {
    process.env.EXHBT_GRAPHS = "on";
    const s = on(which);
    for (const [id] of EACH) {
      const g = await graph(id), userId = `dev-small-${id}@example.com`, own = await s.store.createExhbt(userId, emptyDoc());
      const saved = await s.saveGraph(userId, own, "graph-1", g.recipe, g.data);
      if (!saved.ok) throw new Error(`${id} ${saved.reason}`);
      expect(await s.store.saveExhbtDraft(own, userId, sent(project(saved.section)))).toBe(true);
      const back = (await s.store.getExhbt(own))!.doc.sections[0]!;
      if (back.kind !== "graph") throw new Error("not a graph");
      expect(back, id).toEqual(JSON.parse(JSON.stringify(saved.section)));
      expect(back.recipe!.small, id).toBe(g.recipe.small);
      const page = await s.graphToDraw(back, { id: own, userId }, DEFAULT_THEME);
      if (page.kind !== "graph") throw new Error(`${id} wasn't drawn`);
      expect(page.html, id).toBe(drawGraph(g.recipe, g.data, DEFAULT_THEME)!.html.replaceAll(drawGraph(g.recipe, g.data, DEFAULT_THEME)!.id, page.id));

      // Protected: the shape stays, and no number from the rows, in either copy.
      const hidden = { ...back, chart: { ...back.chart, protect: "index" } as Chart };
      await s.store.saveExhbtDraft(own, userId, sent(project(hidden)));
      if (id === "s6") {
        // It starts at nothing, and an index is a share of the start. The app's rule for every protected chart holds: it isn't published.
        expect(chartIssues(hidden.chart, "chart")).toMatchObject([{ path: "chart.protect" }]);
        expect(await s.store.publishExhbt(own, userId, "small-s6")).toBe(false);
        continue;
      }
      expect(await s.store.publishExhbt(own, userId, `small-${id}`)).toBe(true);
      const working = (await s.store.getExhbt(own))!.doc.sections[0] as typeof back, live = publicDoc((await s.store.getExhbt(own))!.doc).sections[0] as typeof back;
      expect(working, id).not.toHaveProperty("recipe");
      expect(chartIssues(live.chart, "chart"), id).toEqual([]);
      // The person's own copy holds the figures they typed, as any protected chart's does. Nobody else gets one.
      const said = JSON.stringify([live.chart, s.raw(own).published]), figures = cells(g).flatMap((q) => q.v).filter((v): v is number => v !== null && v >= 10 && v !== 100);
      expect(figures.length, id).toBeGreaterThan(3);
      const shown = new Set(chartValues(live.chart));
      for (const v of figures) if (!shown.has(v)) expect(said, `${id} ${v}`).not.toMatch(new RegExp(`(?<![\\d.])${String(v).replace(".", "\\.")}(?![\\d.])`));
      expect(said, id).not.toContain("recipe");
    }
  });

test("protected, a small table keeps no row's name and nothing it was measured across", async () => {
  const hide = async (id: string, change?: (c: Extract<Chart, { rows: unknown }>) => void, right = false) => {
    const k = kept(await graph(id, right)), q = graphSection("graph-1", k, { in: k.rows! }), c = structuredClone(q.chart) as Extract<Chart, { rows: unknown }>;
    change?.(c);
    return protectedTwin({ ...c, protect: "index" } as Chart, q.recipe!);
  };
  // A name becomes a number, on a bar and on a line alike.
  expect(await hide("a1")).toMatchObject({ rows: [{ label: "Wax 1" }, { label: "Wax 2" }, { label: "Wax 3" }, { label: "Wax 4" }] });
  expect(await hide("s7")).toMatchObject({ xTitle: "Town", rows: [{ label: "Town 1" }, {}, {}, {}, { label: "Town 5" }] });
  expect(await hide("e4")).toMatchObject({ series: ["Rent 2023", "Rent 2024"], rows: [{ label: "Area 1" }, {}, {}, {}, {}] });
  // When it was stays, and a wide table's title loses the two ends of it with the figures.
  expect(await hide("b1", undefined, true)).toMatchObject({ series: ["Swimmer 1", "Swimmer 2", "Swimmer 3", "Swimmer 4"], rows: [{ label: "Lap 1" }, {}, {}, {}, {}, {}] });
  expect(await hide("w2")).toMatchObject({ title: "Sales", series: ["2018", "2023"], rows: [{ label: "Company 1" }, {}, {}, {}, {}] });
  // A load is a measurement, so its place in the order is all that is left, and the axis says so.
  expect(await hide("s6")).toMatchObject({ xTitle: "In order of load", rows: [{ label: "1" }, { label: "2" }, { label: "3" }, {}, {}, {}, { label: "7" }] });
  // "Four of six taps" is a true number, and "Beeswax" is a row.
  for (const id of ["f12", "a1", "b1", "a2"]) {
    const g = await graph(id, true), title = (await hide(id, undefined, true)).title, names = g.data!.cols.flatMap((c) => c.text ?? (c.name === g.recipe.by ? c.levels ?? [] : []));
    is(`${id} its title gives nothing away: ${title}`, !/\d|\b(?:two|three|four|five|six)\b/i.test(title) && !names.some((n) => title.toLowerCase().includes(n.toLowerCase())));
  }
  // A label or a title someone typed is theirs, and the rest still go.
  expect(await hide("s7", (c) => { (c.rows[0] as { label: string }).label = "Our town, 2024"; c.title = "Wexley is falling behind"; })).toMatchObject({ title: "Wexley is falling behind", rows: [{ label: "Our town, 2024" }, { label: "Town 2" }, {}, {}, {}] });
});

test("a number the rows give is the one the write-up says, a line stands where the graph is cut, and a day is its day", async () => {
  test.setTimeout(90_000);
  let numbers = 0, lines = 0, days = 0, signs = 0, rounded = 0, moved = 0;
  for (const c of [...CASES, ...CASES4, ...CASES5, ...CASES6, ...CASES7]) {
    const m = await read(c), first = choose(m);
    for (const g of [first.graph, ...(first.options ?? [])]) {
      if (!g || g.recipe.form === "few" || !recheck(g.recipe, g.data).ok) continue;
      const lie = (change: (q: Checked) => void) => { const q = structuredClone(g); change(q); return recheck(q.recipe, q.data); };
      for (const s of g.recipe.stated) {
        if (!g.recipe.facts.some((f) => f.agrees === s.id)) continue;
        numbers++;
        const up = (v: number) => (s.text.match(/[\d,]*\.?\d+/)![0].includes(".") ? v + 1.5 : v + 7);
        // The number changed, and the sentence it came from changed with it.
        const r = lie((q) => { const t = q.recipe.stated.find((x) => x.id === s.id)!; t.value = up(t.value); t.text = String(t.value); delete t.say; delete t.of; t.quote = `It was ${t.text}.`; });
        is(`${c.id} ${s.id} is no longer the rows' number`, !r.ok);
      }
      const at = g.recipe.facts.find((f) => f.id === g.recipe.guide?.at && f.kind === "min" && !f.where);
      if (at) {
        lines++;
        const col = g.data!.cols.find((q) => q.name === at.cols[0])!, by = col.type === "date" ? 1 : 0.3;
        is(`${c.id} its line can't be moved`, !lie((q) => { const f = q.recipe.facts.find((x) => x.id === at.id)!; f.value += by; if (col.type !== "date") f.text = String(f.value); }).ok);
      }
      for (const f of g.recipe.facts) if (/^\d{1,2} [A-Z][a-z]+ \d{4}$/.test(f.text)) {
        days++;
        is(`${c.id} ${f.id} is its own day`, !lie((q) => { q.recipe.facts.find((x) => x.id === f.id)!.text = "30 February 1999"; }).ok);
      }
      for (const f of g.recipe.facts) {
        const put = (change: (x: Checked["recipe"]["facts"][number]) => void) => !lie((q) => change(q.recipe.facts.find((x) => x.id === f.id)!)).ok;
        if (f.text.startsWith("\u2212")) {
          signs++;
          is(`${c.id} ${f.id} keeps its minus`, put((x) => { x.text = x.text.slice(1); delete x.say; }));
        }
        // 87% isn't "90%", however round that is.
        const [n, places] = f.text.match(/^\d+(\.\d+)?/) ?? [];
        if (n && !places && f.value % 10 > 1 && f.value % 10 < 9 && f.kind !== "count") {
          rounded++;
          is(`${c.id} ${f.id} isn't rounded to look better`, put((x) => { x.text = x.text.replace(n, String(Math.round(x.value / 10) * 10)); delete x.say; }));
        }
        // A gap between two groups, said to be of a third.
        const said = f.parts?.length === 2 && f.kind !== "change" && /^(.+ = )(.+)$/.exec(f.where ?? "");
        if (said) {
          moved++;
          is(`${c.id} ${f.id} is said of its own rows`, put((x) => { x.where = `${said[1]}nobody`; }));
        }
      }
    }
  }
  expect(numbers).toBeGreaterThan(40);
  expect(lines).toBeGreaterThan(0);
  expect(days).toBeGreaterThan(0);
  expect(signs).toBeGreaterThan(5);
  expect(rounded).toBeGreaterThan(5);
  expect(moved).toBeGreaterThan(0);
});

test("every made-up project's graph is kept with nothing left unread, and has a chart that could be published", async () => {
  test.setTimeout(90_000);
  let n = 0;
  const right = [...RIGHT4, ...RIGHT5, ...RIGHT6, ...RIGHT7];
  for (const c of [...CASES, ...CASES4, ...CASES5, ...CASES6, ...CASES7]) {
    const m = await read(c), first = choose(m), outs = [first.graph, ...(first.options ?? []), ...(CASES.includes(c) ? [] : right.filter((q) => q[0] === c.id).map((q) => answer(m, q[1] as Q4).graph))];
    for (const g of outs) {
      if (!g) continue;
      n++;
      const r = recheck(g.recipe, g.data);
      is(`${c.id} ${n} its rows settle every number`, r.ok && (!r.unread.length || g.recipe.form === "few"), JSON.stringify(r).slice(0, 300));
      const k = checkGraph(g.recipe, g.data);
      is(`${c.id} ${n} is kept`, k.ok, k.ok ? "" : k.why);
      if (!k.ok) continue;
      is(`${c.id} ${n} has a chart that could be published`, chartIssues(k.chart, "chart").length === 0, JSON.stringify(k.chart));
      is(`${c.id} ${n} has no code word in its chart or its numbers`, !/undefined|NaN|00:00|[{}]|\bF\d+\b/.test(`${JSON.stringify(k.chart).replace(/[{}]/g, "")} ${k.chart.title} ${drawGraph(k.recipe, k.rows, DEFAULT_THEME)!.html.split('class="gx-sr"')[1]!.replace(/<[^>]+>/g, " ")}`));
    }
  }
  expect(n).toBeGreaterThan(120);
});

test("one cell and a distance from a line are worked out again, and a false one is refused", async () => {
  // A single cell: "Beeswax burned for 61 hours".
  const wax = await graph("a1", true), one = (g: Checked) => g.recipe.facts.find((f) => f.kind === "value")!;
  expect(refused(wax)).toBe("");
  const lied = structuredClone(wax);
  Object.assign(one(lied), { value: 90, text: "90 hours" });
  expect(refused(lied)).toContain("the rows don't give that");
  // The row under it changed.
  const row = structuredClone(wax), at = row.data!.cols.find((c) => c.name === one(row).cols[0])!;
  at.v = at.v!.map((v) => (v === null ? v : v + 50 * 10 ** (at.dp ?? 0)));
  expect(refused(row)).toContain("the rows don't give that");
  // A slice that leaves more than one row isn't one cell.
  const wide = structuredClone(wax);
  delete one(wide).where;
  expect(refused(wide)).toContain("can't settle");

  // How far a cell stands from a level the write-up names.
  const far = structuredClone(wax), from = one(far), v = from.value;
  far.recipe.stated.push({ id: "S90", text: "40 hours", value: 40, unit: "hours", quote: "" } as Checked["recipe"]["stated"][number]);
  far.recipe.facts.push({ ...from, id: "F90", kind: "past", value: v - 40, text: `${v - 40} hours`, parts: [from.id], against: "S90", agrees: undefined });
  expect(refused(far)).toBe("");
  const wrong = structuredClone(far);
  Object.assign(wrong.recipe.facts.at(-1)!, { value: 5, text: "5 hours" });
  expect(refused(wrong)).toContain("the rows don't give that");
  const nowhere = structuredClone(far);
  nowhere.recipe.facts.at(-1)!.against = "S91";
  expect(refused(nowhere)).toContain("S91");
  // It is named in the numbers under the graph.
  expect(drawGraph(far.recipe, far.data, DEFAULT_THEME)!.html).toContain("Distance from the line");
});

test("a number made of itself, or of one that isn't there, is refused and never followed round", async () => {
  const g = await graph("a1"), f = g.recipe.facts.find((q) => q.parts)!;
  const made = (parts: string[], other?: string[]) => {
    const q = structuredClone(g);
    q.recipe.facts.find((p) => p.id === f.id)!.parts = parts;
    if (other) q.recipe.facts.find((p) => p.id === parts[0])!.parts = other;
    expect(drawGraph(q.recipe, q.data, DEFAULT_THEME)).toBeNull();
    return refused(q);
  };
  expect(made([f.id, f.id])).toContain("made of numbers");
  expect(made(["F98", "F99"])).toContain("made of numbers");
  expect(made(f.parts!, [f.id])).toContain("made of numbers");
});

test("the numbers under a small table are its rows", async () => {
  const table = async (id: string, right = false) => {
    const g = await graph(id, right);
    return drawGraph(g.recipe, g.data, DEFAULT_THEME)!.html.split('class="gx-sr"')[1]!.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replace(/\u00a0/g, " "); // A number holds on to its unit.
  };
  expect(await table("a1")).toContain("|Wax|Burn time|Paraffin|38 hours|Soy|52 hours|Rapeseed|47 hours|Beeswax|61 hours|");
  // A year is a year, and a wide table keeps its shape.
  expect(await table("b2")).toContain("|Country|2005|2010|2015|2020|2022|Norland|41%|46%|52%|61%|66%|");
  expect(await table("w2")).toContain("|Brightwell|£301m|£344m|£371m|£455m|£510m|£578m|");
  expect(await table("s5")).toContain("|Day|pH|");
  expect(await table("e4", true)).toContain("|Rent 2024 minus 2023, Millbank|Measured|£95|");
  // "Fell by 41%" in the title is the change itself, once.
  const loans = await table("a7", true);
  expect(loans).toContain("|Change|−41%|");
  expect(loans).not.toContain("|Change|41%|");
  // A gap says which two cells it is between.
  expect(await table("b1")).toContain("|Bryn, Lap 1 to Lap 6|Difference|7.5 s|");
  // One yes or no for each row: every group's own share, which the picture prints beside it.
  expect(await table("h6")).toContain("|Form|Number|Out of|Share|Paper|33|60|55.0%|Online|52|60|86.7%|");
  // A log by the minute, cut at a day, says the day.
  expect(await table("d2")).toMatch(/before 15 July 2024/i);
});

test("recipes kept before small tables still read, check and draw", () => {
  const old = JSON.parse(readFileSync(join(FIXTURES, "old-recipes.json"), "utf8")) as Record<string, Checked>;
  expect(Object.keys(old)).toHaveLength(11);
  for (const [n, g] of Object.entries(old)) {
    const c = checkGraph(g.recipe, g.data);
    is(`${n} still passes the server's check`, c.ok, c.ok ? "" : c.why);
    if (!c.ok) continue;
    expect(c.recipe.small, n).toBeUndefined();
    is(`${n} has a chart that could be published`, chartIssues(c.chart, "chart").length === 0, JSON.stringify(c.chart));
    // From the project as the database hands it back.
    const doc = ExhbtDocSchema.parse(asStored(project(graphSection("graph-1", c, c.rows && { in: c.rows })))) as ExhbtDoc, s = doc.sections[0]!;
    if (s.kind !== "graph") throw new Error("not a graph");
    is(`${n} keeps its recipe`, !!s.recipe);
    const drawn = drawGraph(s.recipe, undefined, DEFAULT_THEME);
    is(`${n} is drawn at each width`, (drawn?.html.match(/<div data-size="(?:phone|mid|wide)"><svg/g) ?? []).length >= 3);
  }
});
