import { expect, test } from "@playwright/test";
import { ExhbtDocSchema, graphsLeft, liveDoc, normaliseDoc, publicDoc, type ExhbtDoc, type SectionOf } from "../lib/exhbt/blocks";
import { fileIdsIn, withoutFiles } from "../lib/exhbt/doc-files";
import { checkGraphs, protectGraphs } from "../lib/graph-check";
import { isSaid, retyped } from "../lib/graph-recipe";
import { canRedraw, drawnInstead, edgesOf, figureCalled, hasMine, mineAgain, overlap, pickedAmong, roadOf, titlesFor } from "../lib/graph-redraw";
import { is } from "./graphs";
import { FILE, graphsOf, ours, picture, project } from "./redraw-kit";

// "Is this your graph?" (decision 0058): what is stored when a student's own graph is drawn again in our style, and what
// never leaves. No page is opened. The sheet itself is e2e/redraw-sheet.spec.ts.

const graphIn = (d: ExhbtDoc) => d.sections.find((s): s is SectionOf<"graph"> => s.kind === "graph");
const gone = async () => null;

test("which pictures are offered the redraw, and by which road", () => {
  const drafted = picture(), d = project(drafted);
  is("a graph Exhbt cut out of the report is offered it", canRedraw(d, drafted));
  is("a picture added by hand isn't, until the student says it is a graph", !canRedraw(project(picture({ picked: undefined })), picture({ picked: undefined })));
  for (const kind of ["table", "other", undefined] as const) is(`nor is one picked as ${kind ?? "nothing"}`, !canRedraw(d, picture({ picked: { ...drafted.picked!, kind } })));
  is("nor is a graph section", !canRedraw(d, { id: "graph-1", kind: "graph", chart: { kind: "bar", title: "", rows: [] } }));
  const full: ExhbtDoc = project(drafted, { id: "graph-1", kind: "graph", chart: { kind: "bar", title: "One", rows: [{ label: "a", value: 1 }] } }, { id: "graph-2", kind: "graph", chart: { kind: "bar", title: "Two", rows: [{ label: "a", value: 1 }] } }, { id: "graph-3", kind: "graph", chart: { kind: "bar", title: "Three", rows: [{ label: "a", value: 1 }] } });
  is("nor where the layout has no room for one more graph", !canRedraw(full, drafted));

  is("a graph on a page of a stored PDF is read from the file", roadOf(drafted.picked!) === "pdf");
  is("a picture inside a Word file is a picture", roadOf({ sourceFileId: FILE.report, media: "word/media/image3.png" }) === "picture");
  is("so is one with no stored file", roadOf({ page: 2 }) === "picture");
  is("and a screenshot added by hand", roadOf({}) === "picture");
});

test("nothing changes until the yes, and the yes keeps the student's own picture with the graph", async () => {
  const drafted = picture(), d = project({ id: "aim-1", kind: "aim", text: [] }, drafted), graph = await ours();
  is("the graph the server answers with is one nobody has said is right", !isSaid(graph) && graphsLeft(project(graph)).length === 1);
  is("their picture is on the page, and goes live", publicDoc(d).sections.some((s) => s.kind === "image" && s.fileId === FILE.picture));

  const after = drawnInstead(d, drafted.id, graph)!, g = graphIn(after)!;
  is("ours stands where theirs stood, under its id", after.sections.map((s) => `${s.kind} ${s.id}`).join() === "aim aim-1,graph image-1");
  is("it is marked as said to be right, so it counts and publishes like any other", isSaid(g) && g.said !== "" && !graphsLeft(after).length);
  is("the student's own picture is kept with it exactly as it stood", hasMine(g) && JSON.stringify(g.mine) === JSON.stringify(drafted));
  is("the project reads back the same", JSON.stringify(normaliseDoc(after)) === JSON.stringify(after) && ExhbtDocSchema.safeParse(after).success);
  is("the picture's file still counts as the project's, so nothing deletes it", fileIdsIn(after).includes(FILE.picture));

  const back = mineAgain(after, g.id)!;
  is("Use my picture again puts back exactly what was there", JSON.stringify(back) === JSON.stringify(d));
  is("a graph with no picture kept has nothing to go back to", mineAgain(project(graph), graph.id) === null);
  is("a picture that is gone, or isn't a graph, changes nothing", drawnInstead(d, "image-9", graph) === null && drawnInstead(project(picture({ picked: undefined })), "image-1", graph) === null);
  is("nor does a graph with nothing drawn from readings", drawnInstead(d, drafted.id, { id: "g", kind: "graph", chart: g.chart }) === null);
});

test("the kept picture never leaves: not in a published copy, not under a protected graph, not as somebody else's file", async () => {
  const drafted = picture(), after = drawnInstead(project(drafted), drafted.id, await ours())!, g = graphIn(after)!;
  const flat = (v: unknown) => JSON.stringify(v);
  const live = publicDoc(after);
  is("the published copy holds our graph", live.sections.length === 1 && live.sections[0]!.kind === "graph" && !!graphIn(live)!.recipe);
  is("and nothing of the picture: no file, no words, no place in the report", !flat(live).includes(FILE.picture) && !flat(live).includes(FILE.report) && !flat(live).includes("mine") && !flat(live).includes(drafted.alt));
  is("its files are the graph's alone", !fileIdsIn(live).includes(FILE.picture));
  is("a copy some other hand wrote is cleaned of it on the way out", !flat(liveDoc({ ...after })).includes(FILE.picture));

  // Protecting the numbers of a line graph: the reading goes, and only the index is left.
  const shut = { ...g, chart: { ...g.chart, protect: "index" as const } }, guarded = protectGraphs({ ...after, sections: [shut] }), kept = graphIn(guarded)!;
  is("under protected numbers the working copy lets the reading go", !kept.recipe && !kept.other && !kept.ask);
  is("and keeps the picture for its owner", hasMine(kept));
  const livePlain = publicDoc(guarded);
  is("the published copy of a protected graph has no reading and no picture", !flat(livePlain).includes(FILE.picture) && !flat(livePlain).includes("recipe") && !flat(livePlain).includes("mine"));
  is("nor has the copy as it leaves a store", !flat(liveDoc(guarded)).includes(FILE.picture));

  is("a chart changed by hand keeps the way back", hasMine(retyped(g, { ...g.chart, title: "Another title" })));
  is("a picture whose file isn't the person's own is let go, and the graph stays", (() => { const own = withoutFiles(after, new Set([FILE.other])), s = graphIn(own); return !!s && !!s.recipe && !("mine" in s); })());
  is("with the file theirs, nothing changes", withoutFiles(after, new Set([FILE.picture])) === after);

  // What a store does with the project on every save.
  const saved = await checkGraphs(after, null, gone), again = await checkGraphs(saved, saved, gone);
  is("a save keeps the graph, the yes and the picture", !!graphIn(saved)?.recipe && isSaid(graphIn(saved)!) && flat(graphIn(saved)!.mine) === flat(drafted));
  is("and the next save changes nothing", flat(again) === flat(saved));
  const forged = await checkGraphs({ ...after, sections: [{ ...g, mine: { ...drafted, fileId: 7 } as never }] }, null, gone);
  is("a kept picture that isn't a picture section is dropped as it is read", !("mine" in normaliseDoc(forged).sections[0]!));
});

test("what the figure is called, the titles that are tried, and which graph on the page is the picked one", async () => {
  expect(figureCalled("Figure 5: Plasma ibuprofen over 12 hours")).toBe("Figure 5");
  expect(figureCalled("Fig. 3.2 Yield by kiln")).toBe("Figure 3.2");
  expect(figureCalled("Plasma ibuprofen over 12 hours")).toBe("your graph");
  expect(figureCalled(undefined)).toBe("your graph");
  expect(titlesFor("Plasma ibuprofen for each volunteer.", "Figure 5: Plasma ibuprofen over time", "Figure 5")).toEqual(["Plasma ibuprofen for each volunteer", "Plasma ibuprofen over time", "Figure 5"]);
  expect(titlesFor("", "Figure 5", "Figure 5")).toEqual(["Figure 5"]);
  expect(titlesFor("", null, "your graph")).toEqual([]);

  expect(overlap([0, 0, 1, 1], [0, 0, 1, 1])).toBe(1);
  expect(overlap([0, 0, 0.5, 0.5], [0.5, 0.5, 1, 1])).toBe(0);
  const [t] = await graphsOf(), found = [{ page: t!.rings!.page, box: t!.rings!.box }], drafted = picture().picked!;
  is("the reader's graph is on the picked page, inside the picked box", pickedAmong(found, { page: 2, box: drafted.box }) === 0, JSON.stringify(found), JSON.stringify(edgesOf(drafted.box!)));
  is("another page holds none", pickedAmong(found, { page: 1, box: drafted.box }) === -1);
  is("a box elsewhere on the page is another figure", pickedAmong(found, { page: 2, box: { x: 0.1, y: 0.7, w: 0.8, h: 0.25 } }) === -1);
  is("a whole page with one graph is that graph", pickedAmong(found, { page: 2 }) === 0);
  is("a whole page with two is neither", pickedAmong([...found, { page: 2, box: [0.1, 0.7, 0.9, 0.95] as const }], { page: 2 }) === -1);
});
