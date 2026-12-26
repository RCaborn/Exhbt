import { expect, test } from "@playwright/test";
import { isReading } from "../lib/exhbt/charts";
import { checkGraph, newGraphSection } from "../lib/graph-check";
import { graphSteps } from "../lib/graph-maker/steps";
import { ask, plan, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { eyeFor } from "./graph-roads";

// The engine draws a graph in the student's browser and the server checks it again before it is kept (decision 0046). Where the two read a write-up
// differently, the graph is drawn, looked at and then turned away without a word, and the student never hears of it. Every project here is made up.

type Asked = Parameters<typeof ask>[1];
async function kept(m: Awaited<ReturnType<typeof wrote>>, some: Asked) {
  const r = ask(m, some);
  if (!r.g) throw new Error(r.cant);
  const g = { recipe: structuredClone(r.g.recipe), rows: structuredClone(r.g.data) };
  return { ...g, checked: checkGraph(g.recipe, g.rows) };
}
const two = (title: string, measure: string, rows: [string, string][]): Asked => ({ kind: "dots", title, measure, rows, strong: [rows[0]![0]] });

test("a title may say a number of the write-up shorter, and the server takes the sentence it came from", async () => {
  const text = (said: string) => `# Cold water\n\n${said}\n\n| Word | Seconds in the water |\n|---|---|\n| Swear word | 41.8 |\n| Neutral word | 31.9 |\n| No word | 30.2 |\n`;
  for (const [said, title] of [
    ["People kept their hand in for 9.9 seconds longer when they swore.", "Swearing added about 10 seconds in cold water"],
    ["People kept their hand in for ten seconds longer when they swore.", "Swearing added 10 seconds in cold water"],
    ["People kept their hand in for 10 seconds longer when they swore.", "Swearing added 10 seconds in cold water"],
  ] as const) {
    const { checked, recipe } = await kept(await wrote(text(said)), two(title, "Time in the water, seconds", [["Swear word", "41.8"], ["Neutral word", "31.9"], ["No word", "30.2"]]));
    expect(checked, said).toMatchObject({ ok: true });
    // The sentence goes with it, for the student to see what was made shorter.
    expect(recipe.stated.map((s) => s.quote).join(" "), said).toContain(said);
  }
});

test("a share given in hundredths, or as a longer percentage, is taken too", async () => {
  for (const [said, title] of [
    ["Our schedule index was 0.84, so we were behind.", "We finished 84% of the planned work"],
    ["We finished 83.8% of the planned work by May.", "We finished 84% of the planned work"],
  ] as const) {
    const m = await wrote(`# The bridge\n\n${said}\n\n| Month | Tasks done |\n|---|---|\n| March | 12 |\n| April | 19 |\n| May | 31 |\n`);
    const { checked } = await kept(m, two(title, "Tasks done", [["May", "31"], ["April", "19"], ["March", "12"]]));
    expect(checked, said).toMatchObject({ ok: true });
  }
});

test("a sentence that gives another number is still no proof", async () => {
  const m = await wrote("# Cold water\n\nPeople kept their hand in for 9.9 seconds longer when they swore.\n\n| Word | Seconds in the water |\n|---|---|\n| Swear word | 41.8 |\n| Neutral word | 31.9 |\n| No word | 30.2 |\n");
  const { recipe, rows, checked } = await kept(m, two("Swearing added about 10 seconds in cold water", "Time in the water, seconds", [["Swear word", "41.8"], ["Neutral word", "31.9"], ["No word", "30.2"]]));
  expect(checked.ok).toBe(true);
  expect(recipe.stated).toHaveLength(1);
  for (const quote of ["People kept their hand in for 8.9 seconds longer when they swore.", "People kept their hand in longer when they swore.", "Of 90 people 9 swore."])
    expect(checkGraph({ ...recipe, stated: recipe.stated.map((s) => ({ ...s, quote })) }, rows), quote).toEqual({ ok: false, why: "S1 says 10 seconds, and its sentence doesn't." });
});

test("errors from a fifth down to a millionth of a billionth are kept, and print in powers of ten", async () => {
  // Halving the step halves one method's error and cuts the other's to a sixteenth.
  const steps = [0.2, 0.1, 0.05, 0.025, 0.0125, 0.00625, 0.003125, 0.0015625, 0.00078125], rows = steps.map((h, i) => [h, 0.19 / 2 ** i, 1.04e-6 / 16 ** i].map((v) => (v < 1e-4 ? v.toExponential(6) : String(v))));
  const m = await withFile("errors.csv", [["step size", "euler error", "rk4 error"], ...rows], "# Two ways to solve one equation\n\nI halved the step eight times and wrote down the error of both methods at the end point.\n");
  const { checked } = await kept(m, { kind: "lines", title: "Euler's error halved with each halving of the step", measure: "Error at the end point", scale: "log both", strong: ["euler error"], file: { table: "T1", y: ["euler error", "rk4 error"], x: "step size" } });
  if (!checked.ok) throw new Error(checked.why);
  const chart = newGraphSection("g", checked, { in: checked.rows! }).chart;
  if (chart.kind !== "table") throw new Error(chart.kind);
  const cells = chart.rows.flatMap((r) => r.slice(1)).filter((c) => c.trim());
  expect(cells.some((c) => /10⁻/.test(c)), cells.join(" ")).toBe(true);
  for (const c of cells) expect(isReading(c), c).toBe(true);
  // A number no file could hold is turned away as before.
  const col = checked.rows!.cols.find((c) => c.name === "v")!;
  for (const v of [Infinity, NaN, 1e31]) expect(checkGraph(checked.recipe, { ...checked.rows!, cols: checked.rows!.cols.map((c) => (c === col ? { ...c, v: [v, ...c.v!.slice(1)] } : c)) }).ok, String(v)).toBe(false);
});

/** A project through the browser's own steps, with the first picture taken: what POST /api/exhbts/[id]/graph is sent, and what the server says of it, asked as strictly as it does. */
async function road(files: Record<string, string>, some: Asked) {
  const s = graphSteps();
  await s.paper(Object.entries(files).map(([name, text]) => ({ name, bytes: new TextEncoder().encode(text) })));
  const p = await s.pictures(plan({ finding: some.title, proof: "The first row stands above the rest.", ...some }));
  if (!("shown" in p)) return { cant: "none" in p ? "none" : p.cant };
  const c = s.choose(eyeFor("A", p.shown.length));
  if (!("graph" in c)) return { cant: c.cant };
  const { recipe, rows, ask: more } = JSON.parse(JSON.stringify(c.graph));
  return { recipe, more, checked: checkGraph(recipe, rows, { quotes: more.quotes, strict: !!more.quotes }) };
}
const SOIL = "| Field | Clay, % |\n|---|---|\n| River field | 28 |\n| Middle field | 19 |\n| Top field | 11 |\n", soil = (tested: string): Asked => ({ ...two("River field soil held 28% clay", "Clay, %", [["River field", "28"], ["Middle field", "19"], ["Top field", "11"]]), tested });

test("the quiet line may add two groups up, give a p-value without its nought and count a file's rows, and the server agrees", async () => {
  const said = "# Clay in two fields\n\nI took 16 samples from the top field and 14 from the river field. The difference held up (p = .006).\n\n";
  for (const tested of ["30 soil samples: 16 top field, 14 river field", "14 and 16 samples, p = .006", "14 and 16 samples, p = 0.006"]) {
    const { recipe, checked } = await road({ "report.md": said + SOIL }, soil(tested));
    expect(checked, tested).toMatchObject({ ok: true });
    expect(recipe.tested, tested).toBe(tested);
  }
  const visits = ["day,visitors", ...Array.from({ length: 41 }, (_, i) => `${i + 1},${120 + ((i * 37) % 60)}`)].join("\n");
  const { recipe, more, checked } = await road({ "report.md": `# Visitors\n\n${said}${SOIL}`, "visits.csv": visits }, soil("41 days counted"));
  expect(checked).toMatchObject({ ok: true });
  expect(recipe.tested).toBe("41 days counted");
  expect(more.quotes).toContain("The table has 41 rows.");
});

test("a quiet line with a number nobody can show goes, and the graph stays", async () => {
  const said = "# Clay in two fields\n\nI took 16 samples from the top field and 14 from the river field.\n\n";
  for (const tested of ["31 soil samples from two fields", "16 and 14 samples, p = .04"]) {
    const { recipe, checked } = await road({ "report.md": said + SOIL }, soil(tested));
    expect(checked, tested).toMatchObject({ ok: true });
    expect(recipe.tested, tested).toBeUndefined();
  }
});

test("a peak read off a table whose unit stands in its head goes into the title with its unit", async () => {
  const rows = ["| Oats | Volunteers | Average peak rise, mmol/L | Area under the curve |", "|---|---|---|---|", "| Instant | 12 | 2.7 | 158 |", "| Jumbo | 12 | 1.6 | 99 |", "| Steel-cut | 12 | 1.9 | 112 |"].join("\n");
  const { cant, recipe, checked } = await road({ "report.md": `# Oats and blood sugar\n\nInstant oats gave the higher peak.\n\n${rows}\n` }, two("Instant oats raised blood sugar 2.7 mmol/L at the peak, jumbo 1.6 mmol/L", "Area under the curve", [["Instant", "158"], ["Jumbo", "99"], ["Steel-cut", "112"]]));
  expect(cant).toBeUndefined();
  expect(recipe.stated.length).toBeGreaterThan(0);
  expect(checked).toMatchObject({ ok: true });
});
