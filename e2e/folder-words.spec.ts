import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { AGAIN, CHOOSE, cantRead, countLine, DRAFTING, END, LEFT, leftOutLine, PROJECTS, READING, ROW, ROW_STATE, sendsLine, TROUBLE, problemLine } from "../app/(app)/exhbts/new/folder/words";

/**
 * The folder page's words (decision 0048): how many each screen shows at rest, which may fall and never rise, and each
 * form of the two lines that are put together from what the sort found. No page is opened.
 */

/** A word is anything between spaces that holds a letter or a digit. */
const count = (said: string[]) =>
  said
    .join(" ")
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** The approved picture's four projects. */
const PILES = [
  { name: "Galaxy distances", pile: { stacks: [[0]], newestOnTop: false }, line: "1 file", said: ["redshift-notebook.ipynb"], data: [] as string[] },
  { name: "Small planets", pile: { stacks: [[1, 2, 3, 4, 5]], newestOnTop: true }, line: "5 versions, newest on top", said: ["small-planets-final.pdf"], data: [] },
  { name: "Power demand", pile: { stacks: [[6], [7]], newestOnTop: false }, line: "2 files", said: ["demand-forecast.ipynb"], data: ["hourly_demand.csv"] },
  { name: "Volunteer rota", pile: { stacks: [[8], [9], [10]], newestOnTop: false }, line: "3 files", said: ["Handover notes.docx"], data: ["rota.xlsx", "rota-feedback.csv"] },
];
const names = PILES.map((p) => p.name);
const sends = PILES.map((p) => sendsLine(p.said, p.data));

/** The counts in the build spec's section 4. */
const SCREENS: [name: string, most: number, said: string[]][] = [
  ["the chooser's row", 21, [ROW.heading.folder, ROW.line, ROW.left(5), ROW.button.folder]],
  ["the chooser's row, by touch", 21, [ROW.heading.files, ROW.line, ROW.left(5), ROW.button.files]],
  ["choose, on a laptop", 34, [CHOOSE.back, CHOOSE.heading.folder, CHOOSE.line.folder, CHOOSE.box.folder, CHOOSE.drop.folder, CHOOSE.other.folder]],
  ["choose, on a phone", 21, [CHOOSE.back, CHOOSE.heading.files, CHOOSE.line.files, CHOOSE.box.files, CHOOSE.other.files]],
  ["reading", 9, [READING.heading(24), READING.count(9, 24), AGAIN.folder]],
  [
    "the projects",
    84,
    [PROJECTS.heading(4, 24), ...PILES.flatMap((p, i) => [p.name, countLine(p.pile), sends[i]!]), leftOutLine({ teaching: 8, papers: 5 }), PROJECTS.leaves(names), PROJECTS.draft(4), AGAIN.folder],
  ],
  ["the four Sends lines", 21, sends],
  ["drafting", 30, [DRAFTING.heading(4), DRAFTING.count(2, 4), DRAFTING.keepOpen, DRAFTING.steps, DRAFTING.stop]],
  ["one row while it is drafted", 3, ["Power demand", ROW_STATE.writing]],
  ["the end", 25, [END.heading(4), END.line(4), DRAFTING.steps, END.see(4)]],
];
for (const [name, most, said] of SCREENS) {
  test(`${name}: ${most} words at the most`, () => expect(count(said), said.join(" | ")).toBeLessThanOrEqual(most));
}

test("the count under a pile's name", () => {
  for (const p of PILES) expect(countLine(p.pile)).toBe(p.line);
  expect(countLine({ stacks: [[1, 2]], newestOnTop: false })).toBe("2 versions");
});

test("the left-out line, in each of its forms", () => {
  const cases: [Parameters<typeof leftOutLine>[0], string][] = [
    [{ teaching: 8, papers: 5 }, "Left out: 13 files, mostly lecture slides and published papers."],
    [{ teaching: 7, papers: 4, briefs: 2 }, "Left out: 13 files, mostly lecture slides and published papers."],
    [{ teaching: 10, papers: 1, unsure: 3 }, "Left out: 14 files, mostly lecture slides. We weren’t sure about 3 of them."],
    [{ teaching: 2, papers: 2, briefs: 2, closed: 2, pictures: 2, unsure: 1 }, "Left out: 11 files. We weren’t sure about one of them."],
    [{ unsure: 3 }, "Left out: 3 files we weren’t sure about."],
    [{ unsure: 1 }, "Left out: 1 file we weren’t sure about."],
    [{ personal: 1 }, "Left out: 1 file we didn’t open."],
    [{ teaching: 1 }, "Left out: 1 file."],
    [{ personal: 2, unsure: 1 }, "Left out: 3 files, mostly files we didn’t open. We weren’t sure about one of them."],
    [{ personal: 3, people: 2 }, "Left out: 5 files we didn’t open."],
    [{ yours: 2 }, "Left out: 2 files you took out."],
    [{ others: 3 }, "Left out: 3 files saved under another name."],
    [{}, ""],
  ];
  for (const [n, said] of cases) expect(leftOutLine(n)).toBe(said);
});

test("the Sends line, in each of its forms", () => {
  const cases: [string[], string[], string][] = [
    [["a.pdf"], [], "Sends a.pdf"],
    [["a.ipynb"], ["d.csv"], "Sends a.ipynb and the headings of d.csv"],
    [["a.docx"], ["d.csv", "e.xlsx"], "Sends a.docx and the headings of 2 data files"],
    [["a.docx", "b.py"], [], "Sends a.docx and b.py"],
    [["a.docx", "b.py", "c.py", "d.py"], ["d.csv"], "Sends a.docx, b.py and 2 more, and the headings of d.csv"],
  ];
  for (const [said, data, line] of cases) expect(sendsLine(said, data)).toBe(line);
});

test("what is sent is said of the projects that are ticked", () => {
  expect(PROJECTS.leaves([])).toBe("Nothing leaves this device until you press Draft.");
  expect(PROJECTS.leaves(["Small planets"])).toBe("Nothing leaves this device until you press Draft. Then we send Small planets to our AI and keep it with your draft.");
  expect(PROJECTS.leaves(names)).toBe("Nothing leaves this device until you press Draft. Then we send these 4 projects to our AI and keep them with your drafts.");
  expect([PROJECTS.pick(1, 4), PROJECTS.pick(2, 4), PROJECTS.pick(4, 4)]).toEqual(["Pick 1 to draft.", "Pick up to 2 to draft.", "Pick which to draft."]);
  expect(PROJECTS.over(2, 3)).toBe("Your plan has room for 2 more. Untick 1 first.");
});

test("each kind of file that can't be read says what to do", () => {
  const cases: [string, Parameters<typeof cantRead>[0]["state"], string][] = [
    ["scan.pdf", "scan", "A scan, so there are no words to read."],
    ["a.pdf", "no-pdf", "This browser can’t open PDFs here. Update your device, or"],
    ["a.pdf", "closed", "This file won’t open. It may be damaged."],
    ["old plan.ppt", "closed", "We can’t read .ppt files."],
    ["a.docx", "slow", "This took too long to open. Open it once, then choose the folder again."],
    ["a.docx", "locked", "Locked with a password."],
    ["a.docx", "away", "Not on this device. Open it once, then choose the folder again."],
    ["Plan.gdoc", "closed", "A Google Doc. Download it as Word first."],
    ["Plan.gsheet", "closed", "A Google Sheet. Download it as Excel first."],
    ["Plan.gslides", "closed", "Google Slides. Download it as PowerPoint first."],
    ["Plan.pages", "closed", "We can’t read .pages files yet. Export it as Word or PDF."],
    ["Plan.key", "closed", "We can’t read .key files yet. Export it as PowerPoint or PDF."],
    ["Plan.numbers", "closed", "We can’t read .numbers files yet. Export it as Excel or PDF."],
    ["old.zip", "closed", "A zip file. Unzip it, then choose the folder again."],
    ["room.blend", "closed", "We can’t read .blend files."],
    ["a.docx", "empty", "This file is empty."],
    ["a.pdf", "too-big", "Too big to open here."],
    ["a.min.js", "made", "Made by a program, so we leave it out."],
  ];
  for (const [name, state, said] of cases) expect(cantRead({ name, state }, "folder")?.why).toBe(said);
  expect(cantRead({ name: "old.zip", state: "closed" }, "files")?.why).toBe("A zip file. Unzip it, then choose its files.");
  expect(cantRead({ name: "a.pdf", state: "ready" }, "folder")).toBeNull();
});

test("one file is spoken of as one", () => {
  expect([PROJECTS.addAllLine(1), PROJECTS.addAllLine(3)]).toEqual(["This sends it to us now. We’ll ask before our AI reads a photo or scan.", "This sends them to us now. We’ll ask before our AI reads a photo or scan."]);
});

test("an apostrophe is a curly one", () => {
  const code = readFileSync(join(__dirname, "../app/(app)/exhbts/new/folder/words.ts"), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  expect(code.match(/.*[a-z]'[a-z].*/gi) ?? []).toEqual([]);
});

test("nothing on the page says that somebody didn't write a file", () => {
  const said = [
    ...LEFT.flatMap((g) => [g.heading, g.under ?? ""]),
    ...LEFT.flatMap((g) => [leftOutLine({ [g.kind]: 4 }), leftOutLine({ [g.kind]: 4, unsure: 1 })]),
    ...(["nothing", "too-many", "zip", "failed"] as const).flatMap((c) => [problemLine(c, "folder", "Projects.zip"), problemLine(c, "files")]),
    ...Object.values(TROUBLE).filter((t): t is string => typeof t === "string"),
  ].join("\n");
  expect(said).not.toMatch(/\b(not|n’t) (your|yours|written|write|wrote)\b|other people’s|someone else’s|somebody else’s|belongs? to/i);
});
