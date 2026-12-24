import { expect, test } from "@playwright/test";
import { AIM_MAX_CHARS } from "../lib/aim";
import { normaliseLayout, publicLayout, sectionsOf, type PortfolioLayout } from "../lib/portfolio-layout";
import { startLayout, StartAnswersSchema, type StartAnswers } from "../lib/start-save";

/** What the start's answers put on an account (lib/start-save.ts, decision 0045), with no browser and no server. */

const answers = (a: unknown): StartAnswers => StartAnswersSchema.parse(a);
/** As the database gives it back: JSON, read by the layout's own reader. */
const readBack = (layout: PortfolioLayout) => normaliseLayout(JSON.parse(JSON.stringify(layout)));
/** What the server hands startLayout: the layout as stored, without the aim. */
const storedAs = (raw: unknown) => publicLayout(normaliseLayout(raw));
const STUDY = "Physics, University of Leeds, 2027";

test("a brand-new account, whose layout is empty, reads its studies back", () => {
  for (const stored of [null, {}, { v: 1, slots: [], tiles: {}, header: {} }]) {
    const { layout, wrote } = startLayout(storedAs(stored), "", answers({ aim: "Data and tech", studyLine: STUDY }));
    expect(wrote).toEqual({ aim: true, studies: true, about: false });
    const back = readBack(layout);
    expect(back.tiles.education?.lines).toEqual([STUDY]);
    expect(back.aim).toBe("Data and tech");
    expect(sectionsOf(back)).toEqual(sectionsOf(normaliseLayout(stored)));
  }
});

test("only what is empty is filled in", () => {
  const theirs = storedAs({ v: 1, slots: ["featured", "work", "about"], tiles: { education: { lines: ["BA History, York, 2024"] } }, header: {} });
  const { layout, wrote } = startLayout(theirs, "Museum archivist", answers({ aim: "Law", studyLine: STUDY }));
  expect(wrote).toEqual({ aim: false, studies: false, about: false });
  const back = readBack(layout);
  expect(back.tiles.education?.lines).toEqual(["BA History, York, 2024"]);
  expect(back.aim).toBe("Museum archivist");
  // Nothing given: nothing written, and the aim that is there stays.
  expect(startLayout(theirs, "Law", {}).wrote).toEqual({ aim: false, studies: false, about: false });
  expect(startLayout(theirs, "Law", {}).layout.aim).toBe("Law");
});

test("the sizes of their tiles stay, whatever is filled in (decision 0050)", () => {
  const hang = { size: { a: 4, b: 1 }, shows: { a: "number" } } as const;
  const theirs = publicLayout(normaliseLayout({ v: 1, slots: ["work"], tiles: {}, header: {}, hang }), ["a", "b"]);
  for (const said of [{ aim: "Law" }, { studyLine: STUDY }, {}]) expect(readBack(startLayout(theirs, "", answers(said)).layout).hang).toEqual(hang);
});

test("someone who took About you off their page gets it back with their studies, and it is said", () => {
  const without = storedAs({ v: 1, slots: ["featured", "contact"], tiles: {}, header: {} });
  expect(sectionsOf(without)).not.toContain("about");
  const { layout, wrote } = startLayout(without, "", answers({ studyLine: STUDY }));
  expect(wrote).toEqual({ aim: false, studies: true, about: true });
  expect(sectionsOf(readBack(layout))).toEqual(["featured", "about", "contact"]);
  expect(readBack(layout).tiles.education?.lines).toEqual([STUDY]);
  // An aim on its own brings nothing back.
  expect(sectionsOf(startLayout(without, "", answers({ aim: "Law" })).layout)).toEqual(sectionsOf(without));
});

test("answers are tidied and held to the page's own limits", () => {
  expect(answers({ name: "  Priya   Shah " }).name).toBe("Priya Shah");
  // A roadmap's job can be a whole description: cut between words, never refused.
  expect(answers({ aim: `Data analyst ${"somewhere ".repeat(40)}` }).aim!.length).toBeLessThanOrEqual(AIM_MAX_CHARS);
  expect(StartAnswersSchema.safeParse({ studyLine: Array.from({ length: 60 }, () => "word").join(" ") }).success).toBe(false);
  expect(StartAnswersSchema.safeParse({ name: "x".repeat(500) }).success).toBe(false);
  expect(StartAnswersSchema.safeParse({ aim: 7 }).success).toBe(false);
  expect(answers({ email: "a@example.com" })).toEqual({});
});
