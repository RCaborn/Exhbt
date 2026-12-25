import { expect, test } from "@playwright/test";
import { emptyDoc, plain, text, validateForPublish, type FlowStep, type RichText } from "../lib/exhbt/blocks";
import { turnSaid } from "../lib/exhbt/said";
import { countAt, draftTurn, moveTurn, shownSteps, splitReflection, stepLines, stepWords, storyOf, turnAt } from "../lib/exhbt/story";
import { sampleDocs } from "../lib/exhbt/sample";
import { keptRuns } from "../lib/tiles/fit";
import { tileOf } from "../lib/tiles/tile";

// What a project's line of steps shows, and the one thing that opens at a press (decision 0053). No page is opened.

const words = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;

const POWER: FlowStep[] = [
  { step: "Matched demand to weather", detail: "26,304 hours" },
  { step: "Built the baselines", detail: "calendar only", said: "Everything later had to beat these." },
  { step: "Fitted a heat-loss term", detail: "two parameters", turn: "The clocks changed", turnSaid: "Every error doubled for one week in March." },
  { step: "Tested on a held-out winter", detail: "from October to March" },
  { step: "Error down from 4.1% to 2.6%" },
];

test("a step's own name leads, and its detail stands beside it", () => {
  // Until 24 Dec 2026 "26,304 hours" led and the step opened under it, so a stranger read a count and not what was done.
  const { steps, finding } = storyOf(POWER, { axis: ["October", "March"] });
  expect(steps.map((s) => s.lead)).toEqual(["Matched demand to weather", "Built the baselines", "Fitted a heat-loss term", "Tested on a held-out winter"]);
  expect(steps.map((s) => s.at)).toEqual([0, 1, 2, 3]);
  expect(steps.map((s) => s.beside)).toEqual(["26,304 hours", "calendar only", "two parameters", ""]);
  expect(steps[0]!.more).toEqual([]);
  expect(finding).toEqual({ at: 4, lead: "Error down from 4.1% to 2.6%", more: [] });
});

test("only a step with no name lets its detail lead", () => {
  for (const d of ["16 participants", "22 Sundays", "5 winters, half-hourly", "up 4.6%", "on 3 July"]) {
    expect(shownSteps([{ step: "Did the work", detail: d }])[0], d).toEqual({ lead: "Did the work", beside: d, more: [] });
    expect(shownSteps([{ step: " ", detail: d }])[0], d).toEqual({ lead: d, beside: "", more: [] });
  }
});

test("the first count in a step is set larger, and not a year, a nought, one end of a range or a size", () => {
  const larger = (step: string) => step.split(" ")[countAt(step.split(" "))] ?? "";
  expect(larger("Counted 22 Sundays of holes")).toBe("22");
  expect(larger("Asked 16 people, twice each")).toBe("16");
  expect(larger("Kept 88% of the readings")).toBe("88%");
  expect(larger("A 34-hour thermal lag")).toBe("34-hour");
  expect(larger("Rated pain from 0 to 10 after each go")).toBe("");
  expect(larger("Took between 5 and 9 readings")).toBe("");
  // The page ties a number to its unit, so the range's other end is one word: "5 °C".
  expect(larger("Ice water kept between 3 and 5\u00a0°C")).toBe("");
  expect(larger("Drilled 8 mm holes in 30 blocks")).toBe("30");
  expect(larger("Read the 1851 census")).toBe("");
  expect(larger("Wrote it up")).toBe("");
});

test("the graph's own axis says a detail once, and only when it says all of it", () => {
  const step = { step: "Tested on a held-out winter", detail: "from October to March" };
  expect(shownSteps([step], ["October", "March"])[0]).toEqual({ lead: step.step, beside: "", more: [] });
  expect(shownSteps([step], ["1 October", "31 March"])[0]!.beside).toBe("");
  expect(shownSteps([step], ["October"])[0]!.beside).toBe(step.detail);
  expect(shownSteps([step])[0]!.beside).toBe(step.detail);
  expect(shownSteps([{ step: "Walked", detail: "to and from" }], ["October"])[0]!.beside).toBe("to and from");
});

test("every detail stands beside its step, however many there are, and only the person's own sentence opens", () => {
  // Until 25 Dec 2026 the details went behind the press once the steps passed 36 words, and twelve people judging the pages didn't press.
  const eight: FlowStep[] = Array.from({ length: 8 }, () => ({ step: "Six words stand in this step", detail: "six more stand here beside it", said: " What I said. " }));
  expect(shownSteps(eight)).toEqual(Array(8).fill({ lead: "Six words stand in this step", beside: "six more stand here beside it", more: ["What I said."] }));
  expect(shownSteps([{ step: "a", detail: "b" }])).toEqual([{ lead: "a", beside: "b", more: [] }]);
});

test("a detail that only says words of its own step again is left out, and one that adds a word stays", () => {
  const first = (step: string, detail: string) => shownSteps([{ step, detail }])[0]!;
  expect(first("Refitted the costume over three fittings", "three fittings")).toEqual({ lead: "Refitted the costume over three fittings", beside: "", more: [] });
  expect(first("Refitted the costume over three fittings", "Three fittings, in June").beside).toBe("Three fittings, in June");
  expect(first("Timed 22 walks", "22 walks, one a day").beside).toBe("22 walks, one a day");
  // The same words, letter for letter, and nothing that only looks like them once its signs are gone.
  for (const [step, detail] of [["Ported the parser from C", "C++"], ["Tuned it from 5 to 3", "3 to 5"], ["Change of 5 \u00b0C", "\u22125 \u00b0C"], ["Tried 12 shapes", "2 shapes"], ["Sampled at 3.5 Hz", "3"], ["Measured the wind", "win"]] as const)
    expect(first(step, detail).beside, `${step} / ${detail}`).toBe(detail);
  for (const [step, detail] of [["Kept it at 5 \u00b0C, day and night", "5 \u00b0C"], ["Three fittings, then a dress rehearsal", "three fittings."], ["Wrote it in Python (NumPy)", "NumPy"]] as const) expect(first(step, detail).beside, `${step} / ${detail}`).toBe("");
  expect(storyOf([{ step: "a" }, { step: "Two in three came back", detail: "two in three" }]).finding).toEqual({ at: 1, lead: "Two in three came back", more: [] });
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
  // One box alone: its turn has no line to sit on, and its words stand under what was found.
  expect(storyOf([{ step: "Found it", turn: "Then it broke", turnSaid: "It did." }]).finding!.more).toEqual(["Then it broke", "It did."]);
  // A sentence that is the turn over again isn't said twice.
  expect(storyOf([{ step: "a", turn: "On the second night it rained", turnSaid: "On the second night it rained." }, { step: "Found it" }]).steps[0]!.turn).toEqual({ words: "On the second night it rained", said: [] });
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
    turnSaid(long, "a turn", 6);
    const tile = tileOf({ title: "Marks", figure: { kind: "none" } } as never, doc);
    for (const words of [tile.work.result, tile.work.line]) keptRuns(words);
    // Half a second is a hundred times what it takes. Each mark tried from each other mark took six.
    expect(performance.now() - from, name).toBeLessThan(500);
    const refused = validateForPublish(doc).map((i) => i.path);
    expect(refused, name).toEqual(expect.arrayContaining(["gap", "result", "line", "flow.0.step", "flow.0.detail", "flow.0.said", "sections.0.text"]));
  }
});

test("a tile is headed by what was found only once the last box says it, and knows each step by its detail too", () => {
  const work = (...flow: FlowStep[]) => tileOf({ title: "Bees", figure: { kind: "none" } } as never, { ...emptyDoc(), title: "Bees", story: true as const, flow }).work;
  const steps = [{ step: "Drilled the hotels", detail: "22 Sundays" }, { step: "Counted over three weeks", detail: "three weeks" }];
  expect(work(...steps, { step: "8 mm was the favourite" })).toMatchObject({ found: "8 mm was the favourite", steps: ["Drilled the hotels", "Counted over three weeks"], details: ["22 Sundays", "three weeks"] });
  // While that box is empty the last step isn't the result.
  expect(work(...steps, { step: " " }).found).toBe("");
});

test("no word of any sample project is lost: each is shown, or is the sentence behind its step, or is on the axis it was given", () => {
  for (const doc of sampleDocs) {
    const { steps, finding } = storyOf(doc.flow);
    const said = [...steps.flatMap((s) => [s.lead, s.beside, ...s.more]), finding?.lead ?? "", ...(finding?.more ?? [])].join(" ");
    for (const box of doc.flow) for (const part of [box.step, box.detail ?? ""]) expect(said, doc.title).toContain(part.trim());
    expect(steps.reduce((n, s) => n + words(s.lead), 0), doc.title).toBeLessThan(60);
  }
});

test("a tile reads a project's steps, without its finding, and none when the flowchart is off the page", () => {
  const doc = { ...sampleDocs[0]!, flow: [{ step: "" }, ...POWER] };
  expect(stepLines(doc)).toEqual(["Matched demand to weather", "Built the baselines", "Fitted a heat-loss term", "Tested on a held-out winter"]);
  expect(stepLines({ ...doc, flowOff: true })).toEqual([]);
});

test("a tile leads with what was found, and with a quote only where nothing was", () => {
  const said = { id: "q", kind: "quote" as const, text: "The clearest forecast we were shown", name: "Dr Hale", role: "supervisor" };
  const doc = { ...emptyDoc(), title: "Can the weather forecast demand?", flow: POWER, sections: [said] };
  const has = (d: typeof doc) => tileOf({ title: d.title, figure: { kind: "none" } } as never, d).has;
  expect(has({ ...doc, story: true })).toEqual(["words", "quote"]);
  expect(has(doc)).toEqual(["quote", "words"]); // Not told as a story, so nothing says which box was the finding.
  expect(has({ ...doc, story: true, flow: POWER.slice(-1) })).toEqual(["quote", "words"]); // No steps to stand under it.
});

test("a stored job match may still quote a detail that led a step before 24 December 2026", () => {
  const doc = { ...sampleDocs[0]!, flow: POWER };
  expect(stepWords(doc)).toEqual([...stepLines(doc), "26,304 hours", "calendar only", "two parameters", "from October to March"]);
  expect(stepWords({ ...doc, flowOff: true })).toEqual([]);
});
