import { expect, test } from "@playwright/test";
import { curly, leadOf, linesOf, nowOf, shareOf, troubleOf } from "../lib/start/build-words";
import { newStart, whoOf, type StartFile, type StartState, type Who } from "../lib/start/state";
import { foundLine, numbersOf, numbersOnPage, type Run } from "../lib/start/numbers";

/** What the start finds in a file and says while it builds (decision 0045). Pure: no page and no server. */

const WHO: Who = whoOf(null);
const found = (line: string) => numbersOf(line).map((n) => n.t);

test("a number that says something about the work is found, whole", () => {
  expect(found("Error fell from 4.1% to 2.6%, over 1,240 homes.")).toEqual(["4.1%", "2.6%", "1,240"]);
  expect(found("A single 5% rise, 46, 50 and 182 days.")).toEqual(["5%", "46", "50", "182"]);
  // A comma that ends the clause isn't the number's.
  expect(found("Of 312, 40 replied")).toEqual(["312", "40"]);
});

test("years, dates, lone digits and the numbers of figures and sections are passed over", () => {
  expect(found("In 2024 we ran 3 tests")).toEqual([]);
  expect(found("from 21 January to 24 March")).toEqual([]);
  expect(found("18 to 24 January")).toEqual([]);
  expect(found("the 14th of May, 14th May")).toEqual([]);
  expect(found("Figure 12 and Table 10, page 14, Section 22, eq. 31")).toEqual([]);
  expect(found("CO2 and H20, v1.24.3")).toEqual([]);
  // A share is a result, whatever stands before it.
  expect(found("Figure 12%")).toEqual(["12%"]);
});

test("a number's box is where it lies on the page, across the runs a line is made of", () => {
  const run = (t: string, x: number, w = t.length * 5): Run => ({ t, x, base: 100, w, size: 10 });
  const page = numbersOnPage([run("Error fell to ", 50), run("2.", 120), run("6%", 130), run("today", 145)], 500, 700);
  expect(page.nums.map((n) => [n.t, ...[n.x, n.y, n.w, n.h].map((v) => +v.toFixed(4))])).toEqual([["2.6%", 0.24, 0.1828, 0.04, 0.0228]]);
  expect(page.ends!.map((n) => +n.toFixed(3))).toEqual([0.1, 0.18, 0.34, 0.206]);
  expect(page.ratio).toBe(1.4);
  // A gap a word could fit in is a space: two columns of a table are two numbers.
  expect(numbersOnPage([run("46", 50), run("50", 90)], 500, 700).nums.map((n) => n.t)).toEqual(["46", "50"]);
  // Another line is another line.
  expect(numbersOnPage([run("4", 50), { ...run("6", 55), base: 120 }], 500, 700).nums).toEqual([]);
  expect(numbersOnPage([], 500, 700)).toEqual({ nums: [], ends: null, ratio: 1.4 });
});

test("the line under the page counts what has been marked", () => {
  expect(foundLine(["46"])).toBe("Found 46");
  expect(foundLine(["46", "50"])).toBe("Found 46 and 50");
  expect(foundLine(["46", "50", "7%"])).toBe("Found 46, 50 and 7%");
  expect(foundLine(["46", "50", "7%", "12", "31"])).toBe("Found 12, 31 and 3 more");
});

const file = (p: Partial<StartFile>): StartFile => ({ id: "a", name: "Report.pdf", bytes: 10, status: "ready", counts: { words: 6240, pages: 14, visuals: 0 }, why: "", fileId: null, refused: false, ...p });
const at = (p: Partial<StartState>, build: Partial<StartState["build"]> = {}): StartState => {
  const s = newStart(WHO, "b");
  return { ...s, step: "build", files: [file({})], ...p, build: { ...s.build, begun: true, ...build } };
};
const said = (s: StartState) => linesOf(s).map((l) => l.say);
const project = { id: "p", title: "T", format: "case-study" as const, found: 9, flagged: 0 };

test("the build says only what has happened", () => {
  expect(said(at({}))).toEqual(["Read 14 pages, 6,240 words"]);
  expect(said(at({ link: "alexmcneil" }))).toEqual(["Read 14 pages, 6,240 words"]);
  expect(said(at({ link: "alexmcneil" }, { link: "yours" }))[1]).toBe("alexmcneil.exhbt.co.uk is reserved for you");
  const wrote = at({}, { project });
  expect(said(wrote)).toEqual(["Read 14 pages, 6,240 words", "Wrote your project", "Checked 9 numbers. All 9 are in the file"]);
  expect(said(at({}, { project: { ...project, flagged: 2 } }))[2]).toBe("Checked 9 numbers. 2 need your eye");
  expect(said(at({}, { project: { ...project, flagged: 1 } }))[2]).toBe("Checked 9 numbers. 1 needs your eye");
  expect(said(at({}, { project: { ...project, found: 1 } }))[2]).toBe("Checked 1 number. It is in the file");
  expect(said(at({}, { project, figure: "placed", figurePage: 6 })).at(-1)).toBe("Chose a graph from page 6");
  expect(said(at({}, { project, figure: "placed" })).at(-1)).toBe("Chose a graph from your file");
  // No figure and some numbers: there is nothing to say. No numbers either: it says what would bring a graph.
  expect(said(at({}, { project, figure: "none" }))).toHaveLength(3);
  expect(said(at({}, { project: { ...project, found: 0 }, figure: "none" })).at(-1)).toBe("We found how you did it but no results in this file. Add them and the graph follows.");
});

test("a file, a link or a scan that failed is a line of its own, and the rest goes on", () => {
  const two = [file({}), file({ id: "b", name: "Dissertation.pdf", refused: true })];
  expect(said(at({ files: two }))).toContain("We couldn’t store Dissertation.pdf. Your project will be built from the rest.");
  expect(said(at({ link: "alex" }, { link: "taken" }))).toContain("alex was taken while you signed up. Pick another when this is done.");
  expect(linesOf(at({ files: [file({}), file({ id: "s", status: "bad", why: "We couldn't find any words in scan.pdf.", fileId: "f" })] })).find((l) => l.bad)?.say).toBe("We couldn’t find any words in scan.pdf.");
});

test("what is happening now, and how it changes when the draft takes long", () => {
  expect(nowOf(at({}), 0)).toBe("Storing your file");
  expect(nowOf(at({ link: "alex" }), 0)).toBe("Reserving your link");
  const out = at({}, { sentAt: 1 });
  expect([0, 20_000, 45_000, 120_000].map((ms) => nowOf(out, ms))).toEqual(["Writing up your project", "Still writing. Longer files take longer.", "Still going. Keep this page open.", "This is taking much longer than it should."]);
  expect(nowOf(at({}, { project, figure: "todo" }), 0)).toBe("Choosing a graph from your file");
  expect(nowOf(at({}, { project, figure: "none", intros: [] }), 0)).toBe("Done");
  expect(shareOf(at({}))).toBe(0);
  // Their link is the first thing done, so the bar moves in the first second or two.
  expect(shareOf(at({ link: "alex", noLink: false }))).toBe(0);
  expect(shareOf(at({ link: "alex", noLink: false }, { link: "yours" }))).toBeCloseTo(1 / 6);
  expect(shareOf(at({ files: [file({ fileId: "f" })] }, { saved: true, project, figure: "none", intros: [] }))).toBe(1);
});

test("each failure has its words, and offers only what can work", () => {
  const t = (kind: NonNullable<StartState["trouble"]>["kind"], say?: string, online = true) => troubleOf(at({ trouble: { kind, say } }), online)!;
  expect(t("draft")).toEqual({ say: "We couldn’t write up your project just now. Your file is stored, and this hasn’t used your draft.", again: true, open: true });
  expect(t("again")).toEqual({ say: "It still isn’t working. The fault is ours and your file is fine. Try again later from this browser.", again: false, open: true });
  expect(t("store").say).toBe("We couldn’t store your file. Nothing was lost; it’s still in this browser.");
  expect(t("offline", undefined, false)).toEqual({ say: "You’re offline. We’ll carry on when you’re back.", again: false, open: false });
  expect(t("offline").again).toBe(true);
  for (const kind of ["draft", "again", "store", "offline", "refused", "save"] as const) expect(t(kind).open, `${kind} has a way out`).toBe(true);
  expect(t("refused", "You've used your free draft.")).toEqual({ say: "You’ve used your free draft.", again: false, open: true });
  expect(troubleOf(at({}), true)).toBeNull();
});

test("the first PDF leads, and an apostrophe is a curly one", () => {
  const word = file({ id: "w", name: "Notes.docx" });
  expect(leadOf({ files: [word, file({})] })?.id).toBe("a");
  expect(leadOf({ files: [word] })?.id).toBe("w");
  expect(leadOf({ files: [file({ status: "bad" })] })).toBeNull();
  expect(curly("You've read 'this', and it's yours")).toBe("You’ve read ‘this’, and it’s yours");
});
