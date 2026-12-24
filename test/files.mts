/** Files made by the programs students use, in test/files, read back: Office charts and slides, SPSS, Stata, R, MATLAB, old Excel, OpenDocument and JSON. Then the same files cut short and lied about. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import { readAll } from "../read-all";
import { readFile, type RawTable, type ReadFile } from "../read";
import { end, is as check } from "./ok";

const HERE = join(dirname(fileURLToPath(import.meta.url)), "files");
const is = (what: string, good: boolean, got?: unknown) => check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 900));
const raw = (name: string) => new Uint8Array(readFileSync(join(HERE, name))), read = (name: string, bytes = raw(name)): Promise<ReadFile> => readFile({ name, bytes });
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b), part = (r: ReadFile, p: string) => r.tables.find((t) => t.from.part === p), col = (t: RawTable | undefined, head: string) => { const i = t?.head.indexOf(head) ?? -1; return i < 0 ? undefined : t!.rows.map((q) => q[i]); };
/** A zip with some of its parts changed. */
async function rezip(name: string, edit: (z: JSZip) => Promise<void> | void): Promise<Uint8Array> { const z = await JSZip.loadAsync(raw(name)); await edit(z); return z.generateAsync({ type: "uint8array", compression: "DEFLATE" }); }

/* ---- charts and slides ---- */
{
  const r = await read("deck.pptx"), bed = part(r, "chart on slide 1"), light = part(r, "chart on slide 2"), ward = part(r, "slide 3"), two = part(r, "slide 4"), rent = part(r, "chart on slide 5");
  is("deck: nothing is wrong with it", r.problems.length === 0, r.problems);
  is("deck: a column chart's names and both its lines", same(bed?.head, ["Bed", "Yield / Compost (kg)", "Yield / No compost (kg)"]) && same(bed?.rows, [["Bed A", "4.2", "3.1"], ["Bed B", "5.1", "3.3"], ["Bed C", "4.8", "2.9"]]), bed);
  is("deck: its title", bed?.caption === "Yield by bed", bed);
  is("deck: a scatter with its own places for each line", same(light?.head, ["Light (klx)", "Growth (cm)", "Set"]) && light!.rows.length === 7 && same(light!.rows[6], ["55", "3.6", "Mint"]), light);
  is("deck: a chart with no title takes the slide's", light?.caption === "Light and growth", light);
  is("deck: a slide's table", same(ward?.head, ["Ward", "Before", "After"]) && same(ward!.rows[3], ["Elm & Oak", "11", "4"]) && ward!.caption === "Falls on four wards", ward);
  is("deck: joined headings over two rows", same(two?.head, ["Group", "2023 / Test 1", "2023 / Test 2", "2024 / Test 1", "2024 / Test 2"]) && two!.rows.length === 2, two);
  is("deck: bubbles keep their size", same(rent?.rows[1], ["20", "4.1", "9"]) && same(rent!.head, ["Distance (km)", "Rent", "Size"]), rent);
  is("deck: the sheet behind each chart isn't read twice", r.tables.length === 5, r.tables.map((t) => t.from.part));
  is("deck: the words on the slides and in the notes", /Compost raised the yield/.test(r.text) && /dropped on three of the four wards/.test(r.text), r.text);
}
{
  const r = await read("report-charts.docx"), by = part(r, "chart 1"), run = part(r, "chart 2"), went = part(r, "chart 3"), under = part(r, "a sheet kept inside it");
  is("report: charts are counted down the page", by?.caption === "Visitors by season" && run?.caption === "Mean sprint time by warm-up", r.tables.map((t) => [t.from.part, t.caption]));
  is("report: names in two rows under the axis", same(by?.rows, [["2023", "Spring", "120"], ["2023", "Summer", "340"], ["2024", "Spring", "150"], ["2024", "Summer", "410"]]), by);
  is("report: error bars are a column", same(run?.head, ["Warm-up", "Sprint time (s)", "Error"]) && same(run!.rows[2], ["15 min", "4.4", "0.15"]), run);
  is("report: dates and percentages as the chart shows them", same(went?.rows[1], ["2024-02-01", "84.5%", "90%"]) && went!.head[0] === "Month", went);
  is("report: the readings behind a chart of means", under?.rows.length === 12 && same(under.head, ["Runner", "Warm-up", "Sprint (s)"]), under);
  is("report: its words still come first", /Twelve runners/.test(r.text) && r.problems.length === 0, r.problems);
}
{
  const r = await read("charts.xlsx"), hid = part(r, "chart 2");
  is("workbook: a chart of a sheet that was read isn't read twice", r.tables.length === 2 && !part(r, "chart 1"), r.tables.map((t) => t.from.part));
  is("workbook: a chart of a hidden sheet is", same(hid?.head, ["Caffeine (mg)", "Reaction (ms)", "Error up", "Error down"]) && same(hid!.rows[0], ["0", "412", "11", "9"]), hid);
}
{
  // openpyxl and Google write a chart with no letters before its tags, and box plots have a form of their own.
  const strip = await rezip("deck.pptx", async (z) => { for (const n of Object.keys(z.files).filter((q) => /charts\/chart\d+\.xml$/.test(q))) z.file(n, (await z.file(n)!.async("string")).replace(/<(\/?)c:/g, "<$1")); });
  is("a chart with no letters before its tags", same(part(await read("deck.pptx", strip), "chart on slide 1")?.rows[0], ["Bed A", "4.2", "3.1"]));
  const box = `<cx:chartSpace xmlns:a="a" xmlns:cx="cx"><cx:chartData><cx:data id="0"><cx:strDim type="cat"><cx:lvl ptCount="4"><cx:pt idx="0">Oak</cx:pt><cx:pt idx="1">Oak</cx:pt><cx:pt idx="2">Ash</cx:pt><cx:pt idx="3">Ash</cx:pt></cx:lvl></cx:strDim><cx:numDim type="val"><cx:lvl ptCount="4" formatCode="General"><cx:pt idx="0">12.5</cx:pt><cx:pt idx="1">14</cx:pt><cx:pt idx="2">9.25</cx:pt><cx:pt idx="3">8</cx:pt></cx:lvl></cx:numDim></cx:data></cx:chartData><cx:chart><cx:title><cx:tx><cx:rich><a:p><a:r><a:t>Girth of trees</a:t></a:r></a:p></cx:rich></cx:tx></cx:title><cx:plotArea><cx:plotAreaRegion><cx:series layoutId="boxWhisker"><cx:tx><cx:txData><cx:v>Girth (cm)</cx:v></cx:txData></cx:tx><cx:dataId val="0"/></cx:series></cx:plotAreaRegion></cx:plotArea></cx:chart></cx:chartSpace>`;
  const t = (await read("report-charts.docx", await rezip("report-charts.docx", (z) => { z.file("word/charts/chartEx1.xml", box); }))).tables.find((q) => q.caption === "Girth of trees");
  is("a box plot keeps its readings", same(t?.head, ["Group", "Girth (cm)"]) && same(t!.rows[2], ["Ash", "9.25"]), t);
}
{
  const chart = "ppt/charts/", first = (z: JSZip) => Object.keys(z.files).filter((n) => n.startsWith(chart) && n.endsWith(".xml") && !n.includes("rels")).sort()[0]!;
  const lied = await read("deck.pptx", await rezip("deck.pptx", async (z) => { const n = first(z); z.file(n, (await z.file(n)!.async("string")).replace(/ptCount val="\d+"/g, 'ptCount val="4000000000"').replace(/idx="2"/g, 'idx="3999999999"')); }));
  is("a chart that claims four billion points", (lied.tables.find((t) => t.caption === "Yield by bed")?.rows.length ?? 0) <= 3, lied.tables.length);
  const open = await read("deck.pptx", await rezip("deck.pptx", (z) => { z.file(first(z), "<c:chartSpace><c:plotArea>" + "<c:barChart><c:ser><c:val><c:pt idx=\"0\">".repeat(80_000)); }));
  is("a chart of tags that never close loses that chart alone", open.tables.length >= 4, open.tables.length);
  const t0 = performance.now(), lots = await read("deck.pptx", await rezip("deck.pptx", (z) => { z.file("ppt/slides/slide1.xml", "<p:sp><a:p><a:fld><a:t>".repeat(100_000)); }));
  is("a slide of tags that never close is quick", performance.now() - t0 < 4000 && lots.tables.length >= 3, `${(performance.now() - t0).toFixed(0)} ms, ${lots.tables.length}`);
  const deep = await read("report-charts.docx", await rezip("report-charts.docx", async (z) => { const inner = await rezip("charts.xlsx", (y) => { y.file("xl/embeddings/again.xlsx", raw("charts.xlsx")); y.file("word/embeddings/again.xlsx", raw("charts.xlsx")); }); z.file("word/embeddings/Microsoft_Excel_Sheet1.xlsx", inner); }));
  is("a zip in a zip is read one deep", deep.tables.length <= 5, deep.tables.map((t) => t.from.part));
  const bomb = await read("deck.pptx", await rezip("deck.pptx", (z) => { z.file(first(z), new Uint8Array(60_000_000)); }));
  is("a chart that unpacks to 60 MB is left out, and said", bomb.tables.length >= 4 && bomb.problems.some((p) => /couldn't be read/.test(p)), bomb.problems);
  for (const name of ["deck.pptx", "report-charts.docx", "charts.xlsx"]) { const b = raw(name), r = await read(name, b.subarray(0, b.length >> 1)); is(`${name} cut in half is refused in words`, !r.tables.length && r.problems.length === 1 && r.problems[0]!.includes(name), r.problems); }
}
end();
