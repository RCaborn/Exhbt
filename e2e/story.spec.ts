import { expect, test } from "@playwright/test";
import { emptyDoc, plain, text, validateForPublish, type FlowStep, type RichText } from "../lib/exhbt/blocks";
import { turnSaid } from "../lib/exhbt/said";
import { draftTurn, moveTurn, openingOf, shownSteps, splitReflection, stepLines, STEP_WORDS, storyOf, turnAt } from "../lib/exhbt/story";
import { sampleDocs } from "../lib/exhbt/sample";
import { keptRuns } from "../lib/tiles/fit";
import { tileOf } from "../lib/tiles/tile";

// What a project's line of steps shows and what opens at a press (decision 0053). No page is opened.

const words = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;

const POWER: FlowStep[] = [
  { step: "Matched demand to weather", detail: "26,304 hours" },
  { step: "Built the baselines", detail: "calendar only", said: "Everything later had to beat these." },
  { step: "Fitted a heat-loss term", detail: "two parameters", turn: "The clocks changed", turnSaid: "Every error doubled for one week in March." },
  { step: "Tested on a held-out winter", detail: "from October to March" },
  { step: "Error down from 4.1% to 2.6%" },
];

test("a number leads, and its step opens under it", () => {
  const { steps, finding } = storyOf(POWER, { axis: ["October", "March"] });
  expect(steps.map((s) => s.lead)).toEqual(["26,304 hours", "Built the baselines", "Fitted a heat-loss term", "Tested on a held-out winter"]);
  expect(steps.map((s) => s.at)).toEqual([0, 1, 2, 3]);
  expect(steps[0]!.more).toEqual(["Matched demand to weather"]);
  // A step that already holds a number leads itself.
  expect(shownSteps([{ step: "Cleaned 5 winters", detail: "14,200 rows" }])[0]).toEqual({ lead: "Cleaned 5 winters", beside: "14,200 rows", more: [] });
  expect(finding).toEqual({ at: 4, lead: "Error down from 4.1% to 2.6%", more: [] });
});

test("a detail leads only when it says something without its step", () => {
  const lead = (detail: string) => shownSteps([{ step: "Did the work", detail }])[0]!.lead;
  for (const d of ["5 winters, half-hourly", "34-hour thermal lag", "26,304 hours", "88 days of takings", "7 days over 10%", "about 40 interviews", "208 sheets"]) expect(lead(d), d).toBe(d);
  for (const d of ["up 4.6%", "on 3 July", "in week 11", "for 26 weeks", "2,337 of them", "2019 to 2024", "May 2025", "12.6%", "from 12 schools", "the 3rd"]) expect(lead(d), d).toBe("Did the work");
});

test("the graph's own axis says a detail once, and only when it says all of it", () => {
  const step = { step: "Tested on a held-out winter", detail: "from October to March" };
  expect(shownSteps([step], ["October", "March"])[0]).toEqual({ lead: step.step, beside: "", more: [] });
  expect(shownSteps([step], ["1 October", "31 March"])[0]!.beside).toBe("");
  expect(shownSteps([step], ["October"])[0]!.beside).toBe(step.detail);
  expect(shownSteps([step])[0]!.beside).toBe(step.detail);
  expect(shownSteps([{ step: "Walked", detail: "to and from" }], ["October"])[0]!.beside).toBe("to and from");
});

test(`details sit beside their steps while all of them hold ${STEP_WORDS} words, else they open`, () => {
  const steps = (n: number): FlowStep[] => Array.from({ length: n }, () => ({ step: "Three words here", detail: "one more", said: "What I said." }));
  expect(shownSteps(steps(3))).toEqual(Array(3).fill({ lead: "Three words here", beside: "one more", more: ["What I said."] }));
  expect(shownSteps(steps(4))).toEqual(Array(4).fill({ lead: "Three words here", beside: "", more: ["one more", "What I said."] }));
});

test("on group work the person's own steps are marked, and only where some are theirs and some aren't", () => {
  const flow = (...mine: boolean[]): FlowStep[] => mine.map((m, i) => ({ step: `Step ${i}`, ...(m ? { mine: true as const } : {}) }));
  const marks = (f: FlowStep[]) => { const s = storyOf(f); return [...s.steps, s.finding!].map((q) => q.mine ?? false); };
  expect(marks(flow(true, false, true))).toEqual([true, false, true]);
  expect(marks(flow(true, true, true))).toEqual([false, false, false]);
  expect(marks(flow(false, false, false))).toEqual([false, false, false]);
  // An empty box is no step, so it can't be the one that isn't theirs.
  expect(marks([...flow(true, true), { step: " " }])).toEqual([false, false]);
});

test("a turn is drawn before what was found, never after it", () => {
  const { steps, finding } = storyOf(POWER);
  expect(steps.map((s) => s.turn?.words)).toEqual([undefined, undefined, "The clocks changed", undefined]);
  expect(plain(steps[2]!.turn!.said)).toBe("Every error doubled for one week in March.");
  const late = storyOf([{ step: "a" }, { step: "b" }, { step: "Found it", turn: "Then it broke" }]);
  expect(late.steps.map((s) => s.turn?.words)).toEqual([undefined, "Then it broke"]);
  expect(late.finding).toEqual({ at: 2, lead: "Found it", more: [] });
  // One box alone: its turn has no line to sit on, and its words still open.
  expect(storyOf([{ step: "Found it", turn: "Then it broke", turnSaid: "It did." }]).finding!.more).toEqual(["Then it broke", "It did."]);
  expect(storyOf([])).toEqual({ steps: [], finding: null, next: [] });
  expect(finding!.lead).toContain("2.6%");
  expect(storyOf([{ step: "a" }, { step: "Found it" }, { step: " " }]).finding!.at).toBe(1);
});

test("a turn takes its sentence from the reflection only when it has none of its own", () => {
  const reflection: RichText = [{ t: "It went well. " }, { t: "The clocks changed", b: true }, { t: " and I missed it. Next I'd add wind" }];
  const flow: FlowStep[] = [{ step: "a", turn: "the clocks changed" }, { step: "b" }];
  const { steps, next } = storyOf(flow, { reflection });
  expect(steps[0]!.turn!.said).toEqual([{ t: "The clocks changed", b: true }, { t: " and I missed it." }]);
  expect(plain(next)).toBe("It went well. Next I'd add wind");
  // Its own sentence stands, and the reflection is left whole.
  const own = storyOf([{ ...flow[0]!, turnSaid: "I had to start again." }, flow[1]!], { reflection });
  expect(plain(own.steps[0]!.turn!.said)).toBe("I had to start again.");
  expect(own.next).toEqual(reflection);
});

test("the reflection is parted without losing a word", () => {
  for (const all of ["One. Two! Three?", "No stop at the end", "One. Two has 3.5 in it. And then", "  Spaces.  Round.  "]) {
    for (const turn of ["two", "a two", "three", "3.5", "end", "", "nothing like it"]) {
      const { why, next } = splitReflection(text(all), turn);
      const bag = (s: string) => s.split(/\s+/).filter(Boolean).sort().join(" ");
      expect(bag(`${plain(why)} ${plain(next)}`), `${all} / ${turn}`).toBe(bag(all));
    }
  }
  expect(plain(splitReflection(text("I ran it. The gear slipped. I ran it again."), "A gear slipped").why)).toBe("The gear slipped.");
  expect(plain(splitReflection(text("I ran it. The gear slipped. I ran it again."), "The gear jammed").why)).toBe("");
});

test("code puts a drafted turn before the finding, and leaves one the student has placed", () => {
  const steps: FlowStep[] = [{ step: "a" }, { step: "b" }, { step: "Found it" }];
  expect(draftTurn(steps, " It broke ", "It did.")).toEqual([{ step: "a" }, { step: "b", turn: "It broke", turnSaid: "It did." }, { step: "Found it" }]);
  expect(draftTurn(steps, "")).toEqual(steps);
  const placed = [{ step: "a", turn: "mine" }, { step: "b" }, { step: "Found it" }];
  expect(draftTurn(placed, "x")).toEqual(placed);
  expect(turnAt(placed)).toBe(0);
  expect(moveTurn(placed, 0, 1)).toEqual([{ step: "a" }, { step: "b", turn: "mine" }, { step: "Found it" }]);
  expect(moveTurn([{ step: "a", turn: "t", turnSaid: "s" }, { step: "b", said: "keep" }], 0, 1)).toEqual([{ step: "a" }, { step: "b", said: "keep", turn: "t", turnSaid: "s" }]);
  for (const [from, to] of [[0, 9], [1, 0], [0, 0], [7, 0]] as const) expect(moveTurn(placed, from, to)).toEqual(placed);
});

test("a turn moved onto a step that has one, or only its sentence, takes its place", () => {
  const two = [{ step: "a", turn: "First", turnSaid: "Mine one." }, { step: "b", turn: "Second", turnSaid: "Mine two." }, { step: "Found it" }];
  expect(moveTurn(two, 0, 1)).toEqual([{ step: "a", turn: "Second", turnSaid: "Mine two." }, { step: "b", turn: "First", turnSaid: "Mine one." }, { step: "Found it" }]);
  expect(moveTurn([{ step: "a", turn: "First" }, { step: "b", turnSaid: "Mine, with no turn." }], 0, 1)).toEqual([{ step: "a", turnSaid: "Mine, with no turn." }, { step: "b", turn: "First" }]);
});

test("a page filled with marks, letters or spaces is read at once, and one endless word can't be published", () => {
  const n = 60_000;
  for (const [name, fill] of Object.entries({ marks: "!", stops: ".", letters: "a", quotes: '."', dashes: "-", spaces: ". " })) {
    const long = `Why? ${fill.repeat(n / fill.length)}a`;
    const flow = [{ step: long, detail: long, said: long, turn: "x", turnSaid: "" }, { step: long, detail: `5 ${long}` }, { step: long }];
    const doc = { ...emptyDoc(), title: "Marks", story: true as const, gap: text(long), result: long, line: long, flow, sections: [{ id: "next", kind: "reflection" as const, text: text(long) }] };
    const from = performance.now();
    storyOf(flow, { axis: [long], reflection: text(long) });
    openingOf(text(long));
    turnSaid(long, "a turn", 6);
    const tile = tileOf({ title: "Marks", figure: { kind: "none" } } as never, doc);
    for (const words of [tile.work.result, tile.work.line]) keptRuns(words);
    // Half a second is a hundred times what it takes. Each mark tried from each other mark took six.
    expect(performance.now() - from, name).toBeLessThan(500);
    const refused = validateForPublish(doc).map((i) => i.path);
    expect(refused, name).toEqual(expect.arrayContaining(["gap", "result", "line", "flow.0.step", "flow.0.detail", "flow.0.said", "sections.0.text"]));
  }
});

test("no word of any sample project is lost: each is shown, or opens, or is on the axis it was given", () => {
  for (const doc of sampleDocs) {
    const { steps, finding } = storyOf(doc.flow);
    const said = [...steps.flatMap((s) => [s.lead, s.beside, ...s.more]), finding?.lead ?? "", ...(finding?.more ?? [])].join(" ");
    for (const box of doc.flow) for (const part of [box.step, box.detail ?? ""]) expect(said, doc.title).toContain(part.trim());
    expect(steps.reduce((n, s) => n + words(s.lead), 0), doc.title).toBeLessThan(60);
  }
});

test("a tile reads a project's steps, without its finding, and none when the flowchart is off the page", () => {
  const doc = { ...sampleDocs[0]!, flow: [{ step: "" }, ...POWER] };
  expect(stepLines(doc)).toEqual(["26,304 hours", "Built the baselines", "Fitted a heat-loss term", "Tested on a held-out winter"]);
  expect(stepLines({ ...doc, flowOff: true })).toEqual([]);
});
