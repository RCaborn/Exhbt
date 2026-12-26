import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { drawGraph } from "../components/graphs/drawn";
import { figure } from "../components/graphs/draw/figure";
import { publicDoc, type SectionOf } from "../lib/exhbt/blocks";
import { checkGraph, checkGraphs, newGraphSection } from "../lib/graph-check";
import { CANT, redrawPdf, type TheirsRead } from "../lib/graph-maker/redraw";
import { isSaid } from "../lib/graph-recipe";
import { drawnInstead, titlesFor } from "../lib/graph-redraw";
import { DEFAULT_THEME } from "../lib/portfolio-themes";
import { FIXTURES, is } from "./graphs";
import { picture, project, reportBytes } from "./redraw-kit";

// The road for a graph drawn in a PDF (decision 0058): from the stored file, the page and the box to a graph beside theirs,
// with no AI call and nothing sent anywhere. No page is opened: this is what the worker runs (lib/graph-maker/redraw.ts).

const drawnPdf = (n: string) => ({ name: `${n}.pdf`, bytes: new Uint8Array(readFileSync(join(FIXTURES, "drawn", `${n}.pdf`))) });
const gone = async () => null;
/** The section the server would answer with, kept in a project and published. */
async function kept(read: TheirsRead) {
  const c = checkGraph(read.graph.recipe, read.graph.rows);
  if (!c.ok) return { why: c.why };
  const section = newGraphSection("graph-new", c, c.rows && { in: c.rows }), drafted = picture(), after = drawnInstead(project(drafted), drafted.id, section);
  if (!after) return { why: "It didn't take the picture's place." };
  const saved = await checkGraphs(after, null, gone), g = saved.sections[0] as SectionOf<"graph">;
  if (!g.recipe || !isSaid(g)) return { why: "A save didn't keep it as said to be right." };
  const live = publicDoc(saved).sections[0] as SectionOf<"graph"> | undefined;
  if (!live?.recipe) return { why: "It didn't go live." };
  const rows = live.recipe.data && "in" in live.recipe.data ? live.recipe.data.in : undefined;
  return drawGraph(live.recipe, rows, DEFAULT_THEME) ? { live } : { why: "The live page couldn't draw it." };
}

test("a graph drawn in a PDF is read from the file and drawn beside theirs, and nothing is asked of anybody", async () => {
  const asked: string[] = [], real = globalThis.fetch;
  globalThis.fetch = ((...a: Parameters<typeof fetch>) => {
    asked.push(String(a[0]));
    return Promise.reject(new Error("no call is made on this road"));
  }) as typeof fetch;
  try {
    const drafted = picture().picked!, titles = titlesFor("Every volunteer peaked within two hours", "Figure 5: Plasma ibuprofen", "Figure 5");
    const read = await redrawPdf({ name: "report.pdf", bytes: reportBytes() }, { page: drafted.page!, box: drafted.box }, titles);
    expect("cant" in read ? read.cant : "").toBe("");
    if ("cant" in read) return;
    is("no request left the reader", asked.length === 0, ...asked);
    is("every reading has a ring: 63 of them", read.rings.length === 63, read.rings.length);
    is("each ring stands inside the graph's own box", read.rings.every((r) => r.x > 0 && r.x < 1 && r.y > 0 && r.y < 1));
    is("the six volunteers are named as we read them, in their order", read.sets.join() === "V1,V2,V3,V4,V5,V6", read.sets.join());
    is("a pressed reading says its name, place and value", read.rings[2]!.says === "V1, Time (h) 1, Plasma ibuprofen (mg/L) 39.71", read.rings[2]!.says);
    is("the title is the student's own", /^Every volunteer peaked within /.test(read.graph.recipe.title), read.graph.recipe.title);
    is("the page is told how finely it could be read", read.told.some((t) => /read off/.test(t)), read.told.join(" / "));
    is("the figure is on page 2", read.page === 2 && read.box.every((v) => v > 0 && v < 1));

    const k = await kept(read);
    expect("why" in k ? k.why : "").toBe("");
    if (!("live" in k) || !k.live) return;
    const live = k.live;
    const html = figure({ recipe: live.recipe!, data: live.recipe!.data && "in" in live.recipe!.data ? live.recipe!.data.in : undefined }, [680], { id: "t" }).html;
    is("an employer is told it was read from a figure of the report", /How the data was read<\/summary><ul><li>Read (?:off|from) [^<]*figure 1 on page 2\.<\/li>/.test(html), /<details class="gx-more">[\s\S]*?<\/details>/.exec(html)?.[0]);
    is("and never that every number is from a data file", !/every number|from the file|\.csv|\.xlsx/i.test(html.replace(/<svg[\s\S]*?<\/svg>/g, "")));
    is("and never the name of the student's file", !/report\.pdf/i.test(html) && !JSON.stringify(live).includes("report.pdf"));

    // A title with a number the picture doesn't bear out is passed over for the next of the student's own.
    const wrong = await redrawPdf({ name: "report.pdf", bytes: reportBytes() }, { page: 2, box: drafted.box }, ["Ibuprofen peaked at 99 mg/L", "Plasma ibuprofen for each volunteer"]);
    is("a title the picture doesn't bear out is passed over", !("cant" in wrong) && wrong.graph.recipe.title === "Plasma ibuprofen for each volunteer", "cant" in wrong ? wrong.cant : wrong.graph.recipe.title);
    const none = await redrawPdf({ name: "report.pdf", bytes: reportBytes() }, { page: 2, box: drafted.box }, []);
    is("with no words of the student's the graph still has a name", !("cant" in none) && none.graph.recipe.title.length > 0);
  } finally {
    globalThis.fetch = real;
  }
});

test("a graph that can't be read comes back as one plain reason, and nothing half-read", async () => {
  const heat = await redrawPdf(drawnPdf("p38-heat"), { page: 1 });
  is("a graph that is a picture inside the file", "cant" in heat && heat.cant === "Part of this graph is a picture inside the file, so there are no marks to measure." && Object.keys(heat).length === 1, JSON.stringify(heat).slice(0, 200));
  const twin = await redrawPdf(drawnPdf("p36-twin"), { page: 1, box: { x: 0.08, y: 0.1, w: 0.84, h: 0.86 } });
  is("a graph with two scales", "cant" in twin && /two different scales/.test(twin.cant), JSON.stringify(twin).slice(0, 200));
  const shade = await redrawPdf(drawnPdf("r12-gg-lm"), { page: 1 });
  is("a graph the engine won't draw again says why in its own words", "cant" in shade && /^It has a shaded area, which we can't draw again, so it stays as your own picture\.$/.test(shade.cant), JSON.stringify(shade).slice(0, 200));
  const pie = await redrawPdf(drawnPdf("p37-pie"), { page: 1 });
  is("a page with no graph we can read", "cant" in pie && pie.cant === CANT.none);
  const elsewhere = await redrawPdf({ name: "report.pdf", bytes: reportBytes() }, { page: 1 });
  is("the wrong page", "cant" in elsewhere && elsewhere.cant === CANT.none);
  const many = await redrawPdf(drawnPdf("p30-small-multiples"), { page: 1 });
  is("a whole page of four graphs is none of them, and says that it holds more than one", "cant" in many && many.cant === CANT.several);
  // With the student's caption for its title: this small graph has no words of its own to be called by, and none is ever headed "Your graph" (e2e/redraw-mend.spec.ts).
  const one = await redrawPdf(drawnPdf("p30-small-multiples"), { page: 1, box: { x: 0.07, y: 0.11, w: 0.42, h: 0.38 } }, ["What the graph shows"]);
  is("and the box says which", !("cant" in one) && one.rings.length > 0, JSON.stringify(one).slice(0, 200));
  const bare = await redrawPdf(drawnPdf("p30-small-multiples"), { page: 1, box: { x: 0.07, y: 0.11, w: 0.42, h: 0.38 } });
  is("with no caption and no words of its own it asks for a caption", "cant" in bare && bare.cant === CANT.title, JSON.stringify(bare).slice(0, 200));
  const broken = await redrawPdf({ name: "report.pdf", bytes: new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10, 1, 2, 3]) }, { page: 1 });
  is("a file that isn't a PDF after all", "cant" in broken && broken.cant === CANT.none, JSON.stringify(broken).slice(0, 200));
  for (const r of [heat, twin, shade, pie]) is("every reason is one or two plain sentences", "cant" in r && r.cant.split(/(?<=[.!?])\s+/).length <= 2 && !/[\u2014!]/.test(r.cant), "cant" in r ? r.cant : "");
});

test("every graph of the tests' own files is either kept by the server as it is redrawn, or stays the student's picture with a reason", async () => {
  test.setTimeout(240_000);
  const names = readdirSync(join(FIXTURES, "drawn")).filter((f) => f.endsWith(".pdf")).map((f) => f.slice(0, -4)).sort();
  let drawn = 0, stays = 0;
  const lost: string[] = [];
  for (const n of names) {
    const read = await redrawPdf(drawnPdf(n), { page: 1 }, ["What the graph shows"]);
    if ("cant" in read) {
      stays++;
      if (!read.cant.trim() || read.cant === CANT.checks || read.cant === CANT.broke) lost.push(`${n}: ${read.cant}`);
      continue;
    }
    const k = await kept(read);
    if ("why" in k) lost.push(`${n}: ${k.why}`);
    else drawn++;
  }
  console.log(`redrawn and kept: ${drawn} of ${names.length}; staying the student's own picture: ${stays}`);
  is("none is lost between the reader and the page", lost.length === 0, ...lost);
  is("most of them are redrawn", drawn > names.length / 3, drawn);
});
