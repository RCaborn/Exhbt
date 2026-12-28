import "../lib/graphs/forms/all";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { graphSteps } from "../lib/graph-maker/steps";
import { aboutTitle, asItReads, swapPair, titleBears, toldNow, type GraphAsk } from "../lib/graph-recipe";
import { printed } from "../lib/graphs/eye";
import type { Recipe } from "../lib/graphs/recipe";
import { eyeFor, ROAD_PLANS } from "./graph-roads";

// A line about a number of the title is true of every picture under that title, and only while the title has the number. The engine keeps such a line with
// the picture drawn as asked alone (lib/graphs/eye.ts), and the fuller picture is the one that opens in most pairs, so the site gives it to whichever is on
// show (choose, lib/graph-maker/steps.ts) and takes it away when the student writes a title without the number (toldNow, lib/graph-recipe.ts). No page is opened.

const ROADS = join(__dirname, "fixtures/graphs/roads");
const LINE = "Your write-up says 35.7. Your file gives 35.6, so the title says that. Check which is right.";
/** The gym's files, with a write-up that says 35.7 weeks where the file's own average is 35.6. */
const gym = () =>
  readdirSync(join(ROADS, "gym-members-staying")).map((f) => {
    const bytes = new Uint8Array(readFileSync(join(ROADS, "gym-members-staying", f)));
    return { name: f, bytes: f === "report.md" ? new TextEncoder().encode(`${new TextDecoder().decode(bytes)}\n\nMembers on the free induction stayed 35.7 weeks on average.\n`) : bytes };
  });
const TITLE = "Members on the free induction stayed 35.7 weeks on average";
async function pictures(also = ["O1"], title = TITLE) {
  const steps = graphSteps();
  await steps.paper(gym());
  const made = await steps.pictures({ ...ROAD_PLANS["gym-members-staying"]!, title, finding: title, also });
  if (!("shown" in made)) throw new Error(JSON.stringify(made));
  return { steps, shown: made.shown };
}

test("the fuller picture of a pair opens with the line about the title's number, and the plain one has it too", async () => {
  const { steps, shown } = await pictures();
  expect(shown.map((s) => (s.g.recipe as Recipe).form)).toEqual(["asked", "stay"]);
  // Both stand under the one title, which has the file's number and not the write-up's.
  for (const s of shown) expect(printed(s.g).title).toBe("Members on the free induction stayed 35.6 weeks on average");
  for (const letter of ["A", "B"]) {
    const took = steps.choose(eyeFor(letter, shown.length));
    if (!("graph" in took)) throw new Error(took.cant);
    // Whichever the eye calls best, the fuller one opens, and it says what was changed.
    expect((took.graph.recipe as Recipe).form, letter).toBe("stay");
    expect(took.graph.ask.told, letter).toEqual([LINE]);
    expect(took.graph.ask.toldOther, letter).toEqual([LINE]);
    // So it is still there after a swap to the plain picture, once and not twice.
    const swapped = swapPair({ recipe: took.graph.recipe as Recipe, other: took.graph.other as Recipe, ask: took.graph.ask });
    expect(swapped.ask?.told).toEqual([LINE]);
    expect(toldNow(swapped.ask, true, false, asItReads((swapped.recipe as Recipe).title, swapped.recipe as Recipe))).toEqual([LINE]);
  }
});

test("a better title keeps the line about a number it still has, and loses the line about one it hasn't", async () => {
  const side = { told: "", true: "yes", clear: "yes" } as const;
  for (const [title, told] of [["The average member with a free induction stayed for 35.6 weeks", [LINE]], ["At 26 weeks more induction members were still there", []]] as const) {
    // The curve marks the week its title names, so there a title with another number is another picture and is never put to anybody. The plain one stays as it is.
    const { steps, shown } = await pictures(told.length ? undefined : []);
    steps.choose(eyeFor("A", shown.length));
    const both = await steps.retitle({ result: "", told: "", wrong: [], missing: "", title, print: "new" }), letter = both?.question.pictures.find((p) => p.words.title === title)?.letter as "A" | "B";
    const kept = steps.pick({ A: side, B: side, pick: letter, margin: "clear" });
    expect(kept && asItReads((kept.recipe as Recipe).title, kept.recipe as Recipe), title).toBe(title);
    expect((kept!.ask.told ?? []).filter(aboutTitle), title).toEqual(told);
    // The picture beside it stands under the old title, which has the number.
    expect((kept!.ask.toldOther ?? []).filter(aboutTitle), title).toEqual([LINE]);
  }
});

test("a line that isn't about the title goes with the title it was said under", async () => {
  // Under the first title the graph claims a gap at a moment, so the student hears why nobody is offered the luck button. The second claims none.
  const { steps, shown } = await pictures([], "At 26 weeks more induction members were still there"), side = { told: "", true: "yes", clear: "yes" } as const;
  const first = steps.choose(eyeFor("A", shown.length)), title = "The average member with a free induction stayed for 35.6 weeks";
  expect("graph" in first && first.graph.ask.told).toEqual([expect.stringContaining("Could it be luck?")]);
  const both = await steps.retitle({ result: "", told: "", wrong: [], missing: "", title, print: "new" });
  const kept = steps.pick({ A: side, B: side, pick: both!.question.pictures.find((p) => p.words.title === title)!.letter as "A" | "B", margin: "clear" });
  expect(kept).not.toBeNull();
  expect(kept!.ask.told).toBeUndefined();
});

test("a plan whose title needed no change says nothing about it on either picture", async () => {
  const steps = graphSteps();
  await steps.paper(gym());
  const made = await steps.pictures(ROAD_PLANS["gym-members-staying"]!);
  if (!("shown" in made)) throw new Error(JSON.stringify(made));
  const took = steps.choose(eyeFor("B", made.shown.length));
  if (!("graph" in took)) throw new Error(took.cant);
  expect([...(took.graph.ask.told ?? []), ...(took.graph.ask.toldOther ?? [])].filter(aboutTitle)).toEqual([]);
});

test("every line of the engine that asks the student to check a number is one this reads as about the title", () => {
  // The engine gives its lines no kind, so the site goes by their words. If the engine words one another way, this says so before a student meets it.
  const src = readFileSync(join(__dirname, "../lib/graphs/asked-draw.ts"), "utf8"), lines = src.split("\n").filter((l) => l.includes("Check which is right."));
  expect(lines.length).toBeGreaterThanOrEqual(2);
  for (const l of lines) expect(l).toContain(", so the title says that. Check which is right.");
  expect(aboutTitle("Your write-up says 27. The two figures for 1845 are 28 apart, so the title says that. Check which is right.")).toBe(true);
  expect(aboutTitle(LINE)).toBe(true);
  expect(aboutTitle("Before and after, or two times of year, aren\u2019t two separate groups: other things change with time too.")).toBe(false);
});

test("a line about the title's number goes when the student writes a title without the number, and comes back with it", () => {
  const file = "Your write-up says 1155 ms. Your file gives 1,153 ms, so the title says that. Check which is right.";
  const gap = "Your write-up says 27. The two figures for 1845 are 28 apart, so the title says that. Check which is right.";
  const luck = "Each mark here stands for several readings. So readers aren\u2019t offered \u201cCould it be luck?\u201d.";
  const ask: GraphAsk = { questions: [], marked: [], told: [file, luck] };
  expect(toldNow(ask, true, false, "Upside-down letters took 1,153 ms to read")).toEqual([file, luck]);
  // Their own words round the same number: still true.
  expect(toldNow(ask, true, false, "Reading a turned letter took 1153 ms")).toEqual([file, luck]);
  // A title of their own with no number in it, or with another: "so the title says that" would be false, and the line about luck still holds.
  expect(toldNow(ask, true, false, "It takes longer to read a turned letter")).toEqual([luck]);
  expect(toldNow(ask, true, false, "Upside-down letters took 11,153 ms to read")).toEqual([luck]);
  expect(toldNow(ask, true, false, "Upside-down letters took 1,153.5 ms to read")).toEqual([luck]);
  // The number of the line is the one the title was given, not the write-up's and not a year named on the way.
  expect(titleBears(gap, "The gap in 1845 was 28 points")).toBe(true);
  expect(titleBears(gap, "The gap in 1845 was 27 points")).toBe(false);
  expect(titleBears(gap, "The gap was wide in 1845")).toBe(false);
  // Nothing else about when it shows has changed: not after the yes, not once a row is typed over, and with no title given every line shows.
  expect(toldNow(ask, false, false, "Upside-down letters took 1,153 ms to read")).toEqual([]);
  expect(toldNow(ask, true, true, "Upside-down letters took 1,153 ms to read")).toEqual([]);
  expect(toldNow(ask, true, false)).toEqual([file, luck]);
});

test("a stored title reads with its tied numbers in place", () => {
  const r = { facts: [{ id: "F1", text: "1153.2", say: "1,153" }], stated: [{ id: "S1", text: "180" }] } as unknown as Recipe;
  expect(asItReads("Upside-down letters took {F1} ms at {S1} degrees", r)).toBe("Upside-down letters took 1,153 ms at 180 degrees");
  expect(asItReads("It takes longer to read a turned letter", r)).toBe("It takes longer to read a turned letter");
  expect(asItReads("A number that is gone {F9}", r)).toBe("A number that is gone ");
});
