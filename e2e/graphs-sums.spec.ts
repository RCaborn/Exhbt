import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { cellText, rowsOf, withCell, withRows, type GraphSection } from "../components/exhbt-editor/figures/graph/edit";
import type { Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { checkGraph, newGraphSection } from "../lib/graph-check";
import { askAgain, graphOf, lookAt, planOf } from "../lib/graphs";
import type { Fact } from "../lib/graphs/recipe";
import { FIXTURES, is } from "./graphs";

// Numbers a title works out for itself: two bills added up, a gap said in seconds over a column of times, everybody in a
// column, a number written as a word. The site's own check counts each again from the rows, so a true one passes and the
// same graph with a false one is turned away. A cell typed over in the editor is read the way its column was written, and
// every sum it is part of is counted again. No page is opened.

type Said = { title: string; report: string; answer: Record<string, unknown> };
const rows = (...l: string[]) => l.map((t) => { const [name, ...values] = t.split("|"); return { name: name!, values }; });
const table = (head: string, ...l: string[]) => [head, head.split("|").map(() => "---").join("|"), ...l].map((r) => `|${r}|`).join("\n");

const BALL = ["Food|640", "Venue|435", "Band|300", "Posters|45"], HILLS = ["Priya|26:10|25:02", "Sam|24:31|24:20", "Jo|29:05|28:30", "Lee|27:44|27:40"];
const HOMES = ["North|212", "South|285", "East|240", "West|236"], SHOP = ["2022|£640k", "2023|£850k", "2024|£1.2m", "2025|£1.35m"];
const BRIDGES = ["Mill|14 May 1911", "Station|2 June 1934", "Ring road|30 September 1968", "Quay|11 March 2002"], WAITS = ["7|9", "12|21", "38|14", "41|11"], PETS = ["Dogs|36", "Cats|48", "Rabbits|20"];
const SAYS: Record<string, Said> = {
  ball: {
    title: "Food and the venue together cost £1,075",
    report: `# What did the summer ball cost?\n\nI added up the bills, in pounds.\n\n${table("Bill|Cost, £", ...BALL)}\n\nFood and the venue together cost £1,075.`,
    answer: { measure: "Cost, £", rowIs: "bill", rowsAre: "bills", rows: rows(...BALL), strong: ["Food", "Venue"] },
  },
  hills: {
    title: "Priya ran 68 seconds faster after the training",
    report: `# Did eight weeks of hills make us faster?\n\nFour of us ran the same 5 km before and after. Times are in minutes and seconds.\n\n${table("Runner|Before|After", ...HILLS)}\n\nPriya ran 68 seconds faster after the training.`,
    answer: { measure: "Time over 5 km, min", across: ["Before", "After"], rowIs: "runner", rowsAre: "runners", rows: rows(...HILLS), strong: ["Priya"] },
  },
  homes: {
    title: "A home in the south cost £73,000 more than one in the north",
    report: `# What does a home cost across the county?\n\nThe middle price of the homes sold last year, in thousands of pounds.\n\n${table("Area|Middle price, £k", ...HOMES)}\n\nA home in the south cost £73,000 more than one in the north.`,
    answer: { measure: "Middle price, £k", rowIs: "area", rowsAre: "areas", rows: rows(...HOMES), strong: ["South"] },
  },
  shop: {
    title: "Takings grew from £640k to £1.35m",
    report: `# How fast did the shop grow?\n\nTakings in each of our first four years.\n\n${table("Year|Takings", ...SHOP)}\n\nWe took £1.35m in 2025, up from £640k in 2022.`,
    answer: { kind: "lines", measure: "Takings", across: ["2022", "2023", "2024", "2025"], acrossName: "Year", rows: rows("The shop|£640k|£850k|£1.2m|£1.35m") },
  },
  bridges: {
    title: "The Quay bridge opened 91 years after the Mill bridge",
    report: `# When did our bridges open?\n\nThe four bridges in town, and the day each opened.\n\n${table("Bridge|Opened", ...BRIDGES)}\n\nThe Quay bridge opened 91 years after the Mill bridge.`,
    answer: { kind: "dates", measure: "Opened", rowIs: "bridge", rowsAre: "bridges", rows: rows(...BRIDGES) },
  },
  bus: {
    title: "Only the 12 kept people waiting past fifteen minutes",
    report: `# Which bus runs late?\n\nI timed the wait at my stop for a week. The council says nobody should wait more than fifteen minutes.\n\n${table("Bus|Average wait, minutes", ...WAITS)}`,
    answer: { measure: "Average wait, minutes", rowIs: "bus", rowsAre: "buses", rows: rows(...WAITS), strong: ["12"], limit: { value: "15", name: "The council's limit", on: "" } },
  },
  pets: {
    title: "Cats were nearly half of the 104 animals taken in",
    report: `# Who came to the shelter in May?\n\nWe counted every animal that was taken in.\n\n${table("Animal|Taken in", ...PETS)}\n\nCats were nearly half of them.`,
    answer: { measure: "Animals taken in", rowIs: "animal", rowsAre: "animals", rows: rows(...PETS), strong: ["Cats"] },
  },
};
/** The project as the app draws it: the plan, the second look with every line called true, the graph. */
async function drawn(name: string): Promise<Checked> {
  const { title, report, answer } = SAYS[name]!, { paper } = await planOf([{ name: "report.md", bytes: new TextEncoder().encode(report) }]);
  const a = { finding: "", kind: "dots", measure: "", across: [], acrossName: "", rowIs: "", rowsAre: "", strong: [], limit: { value: "", name: "", on: "" }, note: { text: "", on: "", at: "" }, tested: "", file: { table: "", form: "", x: "", y: [""], by: "" }, ...answer, title };
  paper.looks = true;
  askAgain(a, paper);
  const ask = lookAt(paper, a, undefined), seen = ask ? { lines: ask.lines.map((_, i) => ({ line: i + 1, check: "", answer: "true" as const, wrong: "", better: "" })) } : undefined;
  const d = graphOf(paper.m, paper, a, undefined, seen);
  return structuredClone((d.plain ?? d.every)!) as Checked;
}
const why = (g: Checked) => {
  const c = checkGraph(g.recipe, g.data);
  return c.ok ? "" : c.why;
};
const titleOf = (g: Checked) => fill(g.recipe.title, g.recipe);
/** The same graph with one of its worked-out numbers changed. */
const other = (g: Checked, kind: Fact["kind"], change: Partial<Fact>): Checked => ({ ...g, recipe: { ...g.recipe, facts: g.recipe.facts.map((f) => (f.kind === kind ? { ...f, ...change } : f)) } });
/** The graph after one of its cells is typed over in the editor. */
function typed(g: Checked, col: string, row: number, text: string): Checked & { says: string } {
  const c = checkGraph(g.recipe, g.data);
  if (!c.ok) throw new Error(c.why);
  const s: GraphSection = newGraphSection("graph-1", c, c.rows && { in: c.rows }), e = withCell(s.recipe!, rowsOf(s.recipe)!, col, row, text), m = e.ok ? withRows(s, e.recipe, e.rows) : e;
  if (!m.ok) throw new Error(m.why);
  const recipe = m.section.recipe!, now = { recipe, data: rowsOf(recipe)! } as Checked;
  return { ...now, says: titleOf(now) };
}

test("a title's own sums are counted again from the rows, and true ones pass", async () => {
  for (const [name, { title }] of Object.entries(SAYS)) {
    const g = await drawn(name);
    is(`${name}: the title stands`, titleOf(g) === title, titleOf(g));
    is(`${name}: accepted`, why(g) === "", why(g));
  }
});

test("the same graphs with a false sum are turned away", async () => {
  const ball = await drawn("ball"), hills = await drawn("hills"), homes = await drawn("homes"), shop = await drawn("shop"), bridges = await drawn("bridges"), pets = await drawn("pets");
  const refused = (name: string, g: Checked, says: RegExp) => is(`${name}: refused`, says.test(why(g)), why(g) || "accepted");
  refused("two bills that don't come to that", other(ball, "count", { value: 1175, text: "£1,175" }), /rows don't give that/);
  refused("words and value apart", other(ball, "count", { text: "£1,175" }), /prints as £1,175 and is 1075/);
  refused("a gap of 86 seconds", other(hills, "diff", { value: -86, text: "86 seconds" }), /rows don't give that/);
  refused("68 minutes for 68 seconds", other(hills, "diff", { text: "68 min" }), /F\d says 68 min/);
  refused("seconds counted a hundred to the minute", other(hills, "diff", { step: 100, value: -113.34, text: "113 seconds" }), /says 113 seconds/);
  refused("£75,000", other(homes, "diff", { value: 75000, text: "£75,000" }), /rows don't give that/);
  refused("£73m for £73,000", other(homes, "diff", { text: "£73m" }), /£73m/);
  refused("101 years", other(bridges, "diff", { value: 101, text: "101" }), /rows don't give that/);
  refused("months called years", other(bridges, "diff", { step: 30.44 }), /rows don't give that/);
  const cell = (g: Checked, text: string, value: number): Checked => ({ ...g, recipe: { ...g.recipe, facts: g.recipe.facts.map((f) => (f.text === "£1.35m" ? { ...f, text, value } : f)) } });
  refused("£1.45m where the cell says £1.35m", cell(shop, "£1.45m", 1350), /£1.45m/);
  const said = structuredClone(shop);
  for (const c of said.data!.cols) if (c.say) c.say = c.say.map((t) => (t === "£1.35m" ? "£1.45m" : t));
  refused("a cell typed as another number than it is", { ...cell(said, "£1.45m", 1350) }, /£1.45m/);
  is("the total is a sum of the rows here", pets.recipe.facts.some((f) => f.kind === "count" && !f.where), JSON.stringify(pets.recipe.facts));
  refused("114 animals", other(pets, "count", { value: 114, text: "114" }), /rows don't give that/);
});

test("a number in words must be in its sentence", async () => {
  const g = await drawn("bus"), s = g.recipe.stated.find((q) => q.text === "15");
  expect(s, JSON.stringify(g.recipe.stated)).toBeTruthy();
  const quote = (t: string): Checked => ({ ...g, recipe: { ...g.recipe, stated: g.recipe.stated.map((q) => (q === s ? { ...q, quote: t } : q)) } });
  expect(why(quote("Nobody should wait more than fifteen minutes."))).toBe("");
  expect(why(quote("Nobody should wait more than fifty minutes."))).toContain("its sentence doesn't");
  expect(why(quote("Nobody should wait more than twenty-five minutes."))).toContain("its sentence doesn't");
});

const at = (g: Checked, col: string, i: number) => cellText(g.data!.cols.find((c) => c.name === col), i);

test("a cell typed over changes every sum it is part of", async () => {
  const ball = typed(await drawn("ball"), "Cost", 0, "700"), homes = typed(await drawn("homes"), "Middle price", 1, "290"), pets = typed(await drawn("pets"), "Animals taken in", 0, "40"), bridges = typed(await drawn("bridges"), "Opened", 3, "2004-03-11");
  expect(ball.says).toBe("Food and the venue together cost £1,135");
  expect(homes.says).toBe("A home in the south cost £78,000 more than one in the north");
  expect(pets.says).toBe("Cats were nearly half of the 108 animals taken in");
  expect(bridges.says).toBe("The Quay bridge opened 93 years after the Mill bridge");
  for (const g of [ball, homes, pets, bridges]) expect(why(g)).toBe("");
  // The day is said again where the graph says what it stands on.
  expect(bridges.recipe.facts.find((f) => f.where === "Bridge = Quay")!.text).toBe("11 Mar 2004");
});

test("a time is shown the way it was written, and another is typed the same way", async () => {
  const hills = await drawn("hills");
  expect([0, 1, 2, 3].map((i) => at(hills, "After", i))).toEqual(["25:02", "24:20", "28:30", "27:40"]);
  const faster = typed(hills, "After", 0, "24:50");
  expect(faster.says).toBe("Priya ran 80 seconds faster after the training");
  expect([0, 1, 2, 3].map((i) => at(faster, "After", i))).toEqual(["24:50", "24:20", "28:30", "27:40"]);
  expect(faster.data!.cols.find((c) => c.name === "After")!.v!.slice(1)).toEqual(hills.data!.cols.find((c) => c.name === "After")!.v!.slice(1));
  expect(faster.recipe.facts.find((f) => f.text === "24:50")!.say).toBe("24\u00a0min\u00a050\u00a0s");
  expect(why(faster)).toBe("");
  // A bare number beside times is that many minutes.
  expect(at(typed(hills, "After", 0, "24.5"), "After", 0)).toBe("24:30");
  const asked = withCell(hills.recipe, hills.data!, "After", 0, "fast");
  expect(asked.ok ? "" : asked.why).toBe("Type a time as 25:02.");
  // Words that go with another time than the one beside them are turned away.
  const said = { ...faster, recipe: { ...faster.recipe, facts: faster.recipe.facts.map((f) => (f.text === "24:50" ? { ...f, say: "25 min 2 s" } : f)) } };
  expect(why(said)).toContain("25 min 2 s");
});

test("money in thousands and millions is read in its own size", async () => {
  const shop = await drawn("shop"), after = (t: string) => { const g = typed(shop, "Takings", 3, t); return [g.says, at(g, "Takings", 3), why(g)]; };
  expect(at(shop, "Takings", 3)).toBe("£1.35m");
  expect(after("£1.5m")).toEqual(["Takings grew from £640k to £1.5m", "£1.5m", ""]);
  expect(after("£910k")).toEqual(["Takings grew from £640k to £910k", "£910k", ""]);
  expect(after("900")).toEqual(["Takings grew from £640k to £900k", "£900k", ""]);
  const asked = withCell(shop.recipe, shop.data!, "Takings", 3, "lots");
  expect(asked.ok ? "" : asked.why).toBe("Type a number.");
});

test("a nought on a scale that grows tenfold, and a day no calendar holds, are turned away before anything is drawn", async () => {
  const kept = (JSON.parse(readFileSync(join(FIXTURES, "kept", "64.json"), "utf8")) as { every: Checked }).every, bridges = await drawn("bridges");
  const cell = (g: Checked, col: string, v: number): Checked => ({ ...g, data: { ...g.data!, cols: g.data!.cols.map((c) => (c.name === col ? { ...c, v: [v, ...c.v!.slice(1)] } : c)) } });
  expect(kept.recipe.log).toEqual(["x", "y"]);
  expect(why(kept)).toBe("");
  const t = performance.now();
  for (const col of [kept.recipe.x!, kept.recipe.y[0]!]) expect(why(cell(kept, col, 0))).toContain("a value the scale can't show");
  expect(why(cell(bridges, "Opened", 9e15))).toContain("a day no calendar holds");
  expect(performance.now() - t).toBeLessThan(1000);
});
