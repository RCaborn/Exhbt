import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { figure } from "../components/graphs/draw/figure";
import { publicDoc, validateForPublish, type FigureBox, type SectionOf } from "../lib/exhbt/blocks";
import { checkGraph, checkGraphs, newGraphSection } from "../lib/graph-check";
import { CANT, redrawPdf, toldOf, type TheirsCant, type TheirsRead } from "../lib/graph-maker/redraw";
import { bare, drawnInstead, forVisitors, heldIn, NO_TITLE, speaksToStudent, THE_REPORT, titlesFor, toAnybody } from "../lib/graph-redraw";
import { readFile } from "../lib/graphs/read";
import { FIXTURES, is } from "./graphs";
import { ours, picture, project, reportBytes } from "./redraw-kit";

// "Is this your graph?" (decision 0058): the faults a second reader found in the first build, each tried here so that it
// can't come back. No page is opened. What a visitor reads of a redrawn graph, a picture that holds two graphs, the
// titles, and the figure's own tick.

/** A name a student might give a report: nothing of it may reach a visitor. */
const NAMED = "my dissertation final 20481.pdf";
const pdf = (n: string, dir = "drawn") => ({ name: NAMED, bytes: new Uint8Array(readFileSync(join(FIXTURES, dir, `${n}.pdf`))) });
const namesIn = (dir: string) => readdirSync(join(FIXTURES, dir)).filter((f) => f.endsWith(".pdf")).map((f) => f.slice(0, -4)).sort();
const gone = async () => null;

/** Every word a visitor's page holds of a redrawn graph, once the server has checked it, a save has kept it and it is published. */
async function published(read: TheirsRead): Promise<string[] | string> {
  const c = checkGraph(read.graph.recipe, read.graph.rows);
  if (!c.ok) return `the server refused it: ${c.why}`;
  const drafted = picture(), after = drawnInstead(project(drafted), drafted.id, newGraphSection("graph-new", c, c.rows && { in: c.rows }));
  if (!after) return "it didn't take the picture's place";
  const live = publicDoc(await checkGraphs(after, null, gone)).sections[0] as SectionOf<"graph"> | undefined;
  if (!live?.recipe) return "it didn't go live";
  const html = figure({ recipe: live.recipe, data: live.recipe.data && "in" in live.recipe.data ? live.recipe.data.in : undefined }, [320, 680], { id: "t" }).html;
  const svgSaid = [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]!);
  return [...html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "\n").split("\n"), ...svgSaid, JSON.stringify(live)].map((t) => t.trim()).filter(Boolean);
}

/** The boxes of every graph the reader finds on page 1, drawn again or not, and one box round them all. */
async function boxesOf(n: string): Promise<{ each: FigureBox[]; all: FigureBox }> {
  const read = await readFile(pdf(n));
  const found = [...read.tables.filter((t) => t.from.kind === "pdf-figure" && t.rings).map((t) => t.rings!.box), ...(read.stays ?? []).filter((s) => s.page === 1).map((s) => s.box)];
  const round = (b: readonly number[], by: number): FigureBox => ({ x: Math.max(0, b[0]! - by), y: Math.max(0, b[1]! - by), w: Math.min(1, b[2]! + by) - Math.max(0, b[0]! - by), h: Math.min(1, b[3]! + by) - Math.max(0, b[1]! - by) });
  const all = [Math.min(...found.map((b) => b[0])), Math.min(...found.map((b) => b[1])), Math.max(...found.map((b) => b[2])), Math.max(...found.map((b) => b[3]))];
  return { each: found.map((b) => round(b, 0.01)), all: round(all, 0.02) };
}

test("no redrawn graph speaks to the student on a visitor's page, or names their file there", async () => {
  test.setTimeout(400_000);
  let tried = 0;
  const faults: string[] = [], refused = new Map<string, number>();
  // The drawn files hold one page each. The reports in "shapes" hold their graph on the first page or the second.
  for (const [dir, page] of [["drawn", 1], ["shapes", 1], ["shapes", 2]] as const)
    for (const n of namesIn(dir))
      for (const titles of [[], ["What the graph shows"]]) {
        const read = await redrawPdf(pdf(n, dir), { page }, titles);
        if ("cant" in read) {
          refused.set(read.cant, (refused.get(read.cant) ?? 0) + 1);
          continue;
        }
        tried++;
        const words = await published(read);
        if (typeof words === "string") {
          faults.push(`${n}: ${words}`);
          continue;
        }
        // The fixtures' own words (titles, names, axes) hold none of these, so whatever does is a sentence of ours.
        for (const w of words) {
          if (/\b(?:you|your|yours|ours|we|us)\b/i.test(w)) faults.push(`${n} speaks to the student: ${w.slice(0, 160)}`);
          if (/dissertation|20481|\.pdf/i.test(w)) faults.push(`${n} names the file: ${w.slice(0, 160)}`);
        }
        if (read.graph.recipe.title === NO_TITLE) faults.push(`${n} is headed "${NO_TITLE}"`);
        if (!words.some((w) => /^Read (?:from|off) (?:\S.* of |a graph in |a picture in )?the report\b/.test(w))) faults.push(`${n} doesn't say it was read from the report`);
      }
  console.log(`published and read as a visitor: ${tried}; refused: ${[...refused].map(([why, k]) => `${k} × ${why}`).join(" | ")}`);
  is("none of them does", faults.length === 0, ...faults.slice(0, 20));
  is("and most graphs are still drawn again", tried > 120, tried);
});

test("what the engine says to the student about the two graphs is said to anybody before it is kept", async () => {
  is("words ours leaves out", toAnybody("Your graph also says “n = 24”, “n = 58” and “n = 15”. Ours leaves them out.") === "The original graph also says “n = 24”, “n = 58” and “n = 15”. This one leaves them out.");
  is("one word left out", toAnybody("Your graph also says “R² = 0.98”. Ours leaves it out.") === "The original graph also says “R² = 0.98”. This one leaves it out.");
  is("bars that didn't start at nought", toAnybody("Your bars start at 12.5. Ours start at 0, so twice the length is twice the amount.") === "The original bars start at 12.5. These start at 0, so twice the length is twice the amount.");
  is("boxes of differing width", toAnybody("Your boxes differ in width. Ours are all one width.") === "The original boxes differ in width. These are all one width.");
  is("a sentence it doesn't know is left as it is, and is seen to speak to the student", toAnybody("Yours has a twist.") === "Yours has a twist." && speaksToStudent("Yours has a twist."));
  for (const t of ["The line runs as yours does", "Your graph", "Ours leaves them out.", "as you drew it"]) is(`"${t}" speaks to the student`, speaksToStudent(t));
  for (const t of ["Each point on the line is one reading", "The original graph also says “your”-free words.".replace("“your”-free ", ""), "Colours of the hours", "Yourself"]) is(`"${t}" doesn't`, !speaksToStudent(t));
  const kept = forVisitors({ from: { kind: "pdf-figure", file: NAMED, part: "figure 5 on page 2" }, notes: ["Your boxes differ in width. Ours are all one width."], title: "T" });
  is("what is kept names the report and never the file", kept.from.file === THE_REPORT && kept.from.part === "figure 5 on page 2" && !JSON.stringify(kept).includes("dissertation"));
  is("and its notes speak to anybody", kept.notes!.join() === "The original boxes differ in width. These are all one width.");

  // The engine's own words on real graphs: its sentence to the student stays in the sheet, and the kept one is plain.
  let boxes = await redrawPdf(pdf("v2-row-over", "shapes"), { page: 1 }, ["Reaction times"]);
  if ("cant" in boxes) boxes = await redrawPdf(pdf("v2-row-over", "shapes"), { page: 2 }, ["Reaction times"]);
  expect("cant" in boxes ? boxes.cant : "").toBe("");
  if (!("cant" in boxes)) {
    is("the sheet still says it to the student", boxes.told.some((t) => /^Your graph also says/.test(t)), boxes.told.join(" / "));
    is("the kept graph says it to anybody", (boxes.graph.recipe.notes ?? []).some((t) => /^The original graph also says .* This one leaves them out\.$/.test(t)) && !(boxes.graph.recipe.notes ?? []).some(speaksToStudent), (boxes.graph.recipe.notes ?? []).join(" / "));
  }
  // A single line with no marks: the engine's line under the title speaks to the student, and only the engine can change it.
  const line = await redrawPdf(pdf("p23-dates"), { page: 1 }, ["River level"]);
  const lineSaid = "cant" in line ? [] : await published(line);
  is("a graph whose own line would say “as yours does” stays the student's picture until the engine says it plainly", "cant" in line ? line.cant === CANT.visitor : Array.isArray(lineSaid) && !lineSaid.some((w) => /\byours?\b/i.test(w)), "cant" in line ? line.cant : "");
  // A caption with a number the graph doesn't bear out, and nothing else to call it.
  const stacked = await redrawPdf(pdf("p12-stacked"), { page: 1 }, titlesFor("How 300 pupils travel", null, ""));
  is("no graph is ever headed “Your graph”", "cant" in stacked ? stacked.cant === CANT.title : stacked.graph.recipe.title !== NO_TITLE, "cant" in stacked ? stacked.cant : stacked.graph.recipe.title);
});

test("a picture that holds two graphs is never redrawn as one of them", async () => {
  test.setTimeout(240_000);
  const box = (x: number, y: number, r: number, b: number) => ({ page: 1, box: [x, y, r, b] as const });
  const two = [box(0.1, 0.2, 0.45, 0.5), box(0.55, 0.2, 0.9, 0.5)];
  is("a box round both holds two", heldIn(two, { page: 1, box: { x: 0.05, y: 0.15, w: 0.9, h: 0.4 } }) === 2);
  is("a box round one, with its margin, holds one", heldIn(two, { page: 1, box: { x: 0.08, y: 0.18, w: 0.4, h: 0.34 } }) === 1);
  is("a box round one and the edge of the next holds one", heldIn(two, { page: 1, box: { x: 0.08, y: 0.18, w: 0.5, h: 0.34 } }) === 1);
  is("a box round one and most of the next holds two", heldIn(two, { page: 1, box: { x: 0.08, y: 0.18, w: 0.7, h: 0.34 } }) === 2);
  is("the whole page holds every graph on it", heldIn(two, { page: 1 }) === 2 && heldIn(two, { page: 2 }) === 0);

  for (const n of ["p27-two", "r15-facet-lines", "g05-side-by-side", "r14-facet", "s12-wide-key"]) {
    const { each, all } = await boxesOf(n);
    is(`${n}: the reader finds more than one graph on the page`, each.length > 1, each.length);
    const both = await redrawPdf(pdf(n), { page: 1, box: all }, ["What the graph shows"]);
    is(`${n}: a picture of them all stays the student's own, and says why`, "cant" in both && both.cant === CANT.several, "cant" in both ? both.cant : `drew one of ${each.length}`);
    const whole = await redrawPdf(pdf(n), { page: 1 }, ["What the graph shows"]);
    is(`${n}: so does the whole page`, "cant" in whole && whole.cant === CANT.several, "cant" in whole ? whole.cant : "drew one");
  }
  // One graph of the two, cut out by itself, is still read: the rule is about what the picture holds.
  const { each } = await boxesOf("p27-two");
  const answers: (TheirsRead | TheirsCant)[] = [];
  for (const one of each) answers.push(await redrawPdf(pdf("p27-two"), { page: 1, box: one }, ["What the graph shows"]));
  is("each graph of p27 cut out by itself is read, or stays for a reason of its own", answers.every((a) => !("cant" in a) || a.cant !== CANT.several) && answers.some((a) => !("cant" in a)), answers.map((a) => ("cant" in a ? a.cant : "read")).join(" / "));
  is("the reason is two plain sentences that say what to do", CANT.several === "This picture holds more than one graph. We can redraw one at a time, so it stays as your own picture.");
});

test("which words become ours' title, and the sheet is told when the caption couldn't", async () => {
  is("a label goes with its colon", bare("Figure 5: Plasma ibuprofen over time.") === "Plasma ibuprofen over time");
  is("and with a dash or a full stop", bare("Fig. 2 - Yield by day") === "Yield by day" && bare("Figure 3. Yield by day") === "Yield by day");
  is("a caption that is a sentence about the figure keeps its start", bare("Figure 5 shows that ibuprofen fell") === "Figure 5 shows that ibuprofen fell");
  is("so does one about two figures", bare("Figure 5 and 6: ibuprofen") === "Figure 5 and 6: ibuprofen");
  is("a label alone is no title", bare("Figure 5") === "" && titlesFor("Figure 5", null, "").length === 0);
  is("braces never reach a title", bare("Plasma {F1} ibuprofen") === "Plasma F1 ibuprofen");
  is("a caption over 120 characters isn't tried", titlesFor("x".repeat(121), null, "").length === 0 && titlesFor("x".repeat(120), null, "").length === 1);

  const at = { page: 2 }, file = () => ({ name: "report.pdf", bytes: reportBytes() });
  const own = await redrawPdf(file(), at, titlesFor("Plasma ibuprofen for each volunteer", null, ""));
  is("the student's caption is the title, and the sheet has nothing to say about it", !("cant" in own) && own.titled === 0 && own.graph.recipe.title === "Plasma ibuprofen for each volunteer", "cant" in own ? own.cant : `${own.titled} ${own.graph.recipe.title}`);
  const numbered = await redrawPdf(file(), at, titlesFor("Plasma ibuprofen after a 400 mg tablet", null, ""));
  is("a caption with a number the graph doesn't show isn't the title, and the sheet is told so", !("cant" in numbered) && numbered.titled === -1 && numbered.graph.recipe.title !== "Plasma ibuprofen after a 400 mg tablet" && numbered.graph.recipe.title !== NO_TITLE, "cant" in numbered ? numbered.cant : `${numbered.titled} ${numbered.graph.recipe.title}`);
  const braces = await redrawPdf(file(), at, titlesFor("Plasma {F1} ibuprofen", null, ""));
  is("a caption with braces is read without them, and never ends in “didn’t pass our own checks”", !("cant" in braces) && braces.titled === 0 && braces.graph.recipe.title === "Plasma F1 ibuprofen", "cant" in braces ? braces.cant : `${braces.titled} ${braces.graph.recipe.title}`);
  const second = await redrawPdf(file(), at, ["Ibuprofen peaked at 99 mg/L", "Plasma ibuprofen for each volunteer"]);
  is("the second of two titles is known as the second", !("cant" in second) && second.titled === 1);
  is("the words that count towards the page's limit come with it", !("cant" in own) && own.chart.title === own.graph.recipe.title);
});

test("a redrawn graph is held to the figure's own tick before it is published", async () => {
  const graph = await ours();
  const unticked = picture({ picked: { ...picture().picked!, shareOk: false } }), ticked = picture();
  const base = project(unticked), held = drawnInstead(base, unticked.id, graph)!, free = drawnInstead(project(ticked), ticked.id, graph)!;
  const about = (d: typeof held) => validateForPublish({ ...d, context: "A study" }).filter((i) => /shareOk/.test(i.path));
  is("the picture itself can't be published unticked", about(base).length === 1 && about(base)[0]!.message === "Tick that you may share this figure, or remove it.");
  is("nor can the graph drawn from it", about(held).length === 1 && about(held)[0]!.path === "sections.0.mine.picked.shareOk", JSON.stringify(about(held)));
  is("and the message says what to do", about(held)[0]?.message === "This graph was drawn from a figure in your report. Use my picture again, tick that you may share it, then draw it again.");
  is("a graph drawn from a ticked figure publishes", about(free).length === 0);
});

test("the sheet doesn't say that dots are left out where ours draws every one", async () => {
  const said = (n: string) => `${n} beyond the lines of the boxes. The furthest dot each way counts as its group's lowest or highest, and any others are left out.`;
  const four = { set: { loose: [0, 0.44, 0, 6.3, 0, 0.98, 0, 5] } } as never, none = { set: {} } as never;
  is("four dots, four drawn", toldOf([said("4 loose dots stand")], four)[0] === "4 loose dots stand beyond the lines of the boxes. The furthest dot each way counts as its group's lowest or highest. Ours draws every one of them.");
  is("one dot, one drawn", toldOf([said("One loose dot stands")], { set: { loose: [1, 9.2] } } as never)[0] === "One loose dot stands beyond the lines of the boxes. The furthest dot each way counts as its group's lowest or highest. Ours draws it.");
  is("where ours doesn't draw them all the reader's sentence stands", toldOf([said("4 loose dots stand")], none)[0] === said("4 loose dots stand") && toldOf([said("4 loose dots stand")], { set: { loose: [0, 1] } } as never)[0] === said("4 loose dots stand"));
  is("the same sentence is said once", toldOf(["A.", "A.", "B."], none).join() === "A.,B.");
  // On a real graph of boxes with loose dots.
  let boxes = await redrawPdf(pdf("v2-row-over", "shapes"), { page: 1 }, ["Reaction times"]);
  if ("cant" in boxes) boxes = await redrawPdf(pdf("v2-row-over", "shapes"), { page: 2 }, ["Reaction times"]);
  expect("cant" in boxes ? boxes.cant : "").toBe("");
  if ("cant" in boxes) return;
  const loose = boxes.told.filter((t) => /loose dots? stands? beyond/.test(t));
  is("v2-row-over says how many loose dots there are, and that ours draws them", loose.length === 1 && /Ours draws (?:it|every one of them)\.$/.test(loose[0]!) && !/left out/.test(loose[0]!), boxes.told.join(" / "));
});

test("the reasons a picture stays are plain, and say that it stays once", () => {
  for (const [k, why] of Object.entries(CANT)) {
    is(`${k}: one or two plain sentences`, why.split(/(?<=[.!?])\s+/).length <= 2 && !/[\u2014!]/.test(why), why);
    is(`${k}: no guess that it is a scan or a photo`, !/scan|photo/i.test(why), why);
  }
});
