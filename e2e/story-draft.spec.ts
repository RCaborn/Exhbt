import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { on } from "./graphs-stores";
import { draftSchema, repairDraft, toDoc, type Draft, type DraftExtras } from "../lib/ai/draft-answer";
import { KNOWN_FILE } from "../lib/ai/story-stand-in";
import { emptyDoc, LIMITS, validateForPublish, wordCount, type FlowStep } from "../lib/exhbt/blocks";
import { claimSaid, sentenceSaid, turnSaid } from "../lib/exhbt/said";
import { keepStory } from "../lib/exhbt/story-keep";
import { misquoted, unverifiedNumbers } from "../lib/exhbt/verify";

// Drafting a project as a story (decision 0053), and a tile's words (decision 0050): what the AI is asked for, what may
// be kept, and that a site with both switches off asks for exactly what it did. No page is opened, and no AI is called.

on("memory"); // graphs-stores answers `server-only`, which the two files below carry.
/* eslint-disable @typescript-eslint/no-require-imports */
const ai = require("../lib/ai/exhbt-draft") as typeof import("../lib/ai/exhbt-draft");
const rewrite = require("../lib/ai/exhbt-rewrite") as typeof import("../lib/ai/exhbt-rewrite");
/* eslint-enable @typescript-eslint/no-require-imports */

test.beforeAll(() => {
  // The stand-in answers, whatever this machine holds.
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEYS;
});

const hash = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);
const INPUT = { text: "Some text 5%", notes: "n", link: "https://a.b", signals: { imageFiles: 1, pdfPages: 2, pdfPicturePages: 1 } };
const BOTH: DraftExtras = { story: true, tiles: true };

test.describe("What is asked for", () => {
  // The whole request as it was sent before a story existed. A change to a prompt or a shape changes these on purpose, and nothing else should.
  test("with neither asked for, the request is the one sent before, to the byte", () => {
    for (const off of [{}, { story: false, tiles: false }]) {
      expect(hash(ai.draftRequest({ ...INPUT, layouts: "three", ...off }))).toBe("ecc36913f925d360");
      expect(hash(ai.draftRequest({ ...INPUT, layouts: "seven", ...off }))).toBe("20cb87eda993b4f5");
    }
  });

  test("the answer's shape stays under what the API takes, with nothing nullable (decision 0029)", () => {
    const size = (schema: unknown) => {
      const s = JSON.stringify(schema);
      const walk = (n: unknown): number => (typeof n !== "object" || n === null ? 0 : Object.entries(n).reduce((sum, [k, v]) => sum + (k === "properties" ? Object.keys(v as object).length : 0) + walk(v), 0));
      expect(s).not.toContain('"null"');
      return walk(schema);
    };
    // 48 fields were accepted on 23 Nov 2026, with room for four more strings.
    const of = (l: "three" | "seven", x: DraftExtras) => size(ai.draftOutputConfig(l, x).format.schema);
    expect([of("three", {}), of("three", { story: true }), of("three", { tiles: true }), of("three", BOTH)]).toEqual([39, 42, 41, 44]);
    expect([of("seven", {}), of("seven", { story: true }), of("seven", { tiles: true }), of("seven", BOTH)]).toEqual([41, 44, 43, 46]);
  });

  test("a story's rules and a tile's are added at the end, and the numbers are still written last", () => {
    const plain = ai.draftRequest({ ...INPUT, layouts: "seven" }).system;
    const both = ai.draftRequest({ ...INPUT, layouts: "seven", ...BOTH }).system;
    expect(both.startsWith(plain)).toBe(true);
    expect(both).toContain("- turn: ");
    expect(both).toContain("- result: ");
    expect(ai.draftRequest({ ...INPUT, story: true }).system).not.toContain("- result: ");
    expect(ai.draftRequest({ ...INPUT, tiles: true }).system).not.toContain("- turn: ");
    const props = Object.keys((ai.draftOutputConfig("seven", BOTH).format.schema as { properties: object }).properties);
    expect(props.at(-1)).toBe("numbers");
  });

  test("something missing is none, and costs no draft", () => {
    const raw = { ...answer(), turn: undefined, turnSaid: 4, result: null, flow: [{ step: "a", detail: "" }] };
    expect(draftSchema("seven", BOTH).safeParse(raw).success).toBe(false);
    const fixed = repairDraft(raw, "seven", BOTH) as Draft;
    expect(draftSchema("seven", BOTH).safeParse(fixed).success).toBe(true);
    expect([fixed.turn, fixed.turnSaid, fixed.result, fixed.flow[0]!.said]).toEqual(["", "", "", ""]);
    // Not asked for, nothing is added.
    expect(Object.keys(repairDraft(answer({}), "seven") as object)).toEqual(Object.keys(answer({})));
  });
});

const FILE = `File: report.pdf
Results
The new rota never halved the queue. Average wait fell from 11 to 4 minutes over two weeks.
Costs fell by 5 per cent. We cut almost half of the calls.
Could one more till cut the wait? We hoped it would save an hour a day.

- Moved drinks to a second till
- Sales rose by 12%, which the owner did not expect.

The trouble was a mislabelled sensor, so the first week was thrown away. It wasn't a power cut at all.
A **broken timer** cost us a day.

Notes:
I asked Dr. Shah which weeks to leave out.`;

test.describe("What the file says", () => {
  test("a sentence is kept whole and as written, or not at all", () => {
    expect(sentenceSaid(FILE, "the trouble was a mislabelled sensor so the first week was thrown away", 30)).toBe("The trouble was a mislabelled sensor, so the first week was thrown away.");
    // Under a heading, after a label, in a list, over a title with a stop in it, and with the file's own bold.
    expect(sentenceSaid(FILE, "The new rota never halved the queue.", 30)).toBe("The new rota never halved the queue.");
    expect(sentenceSaid(FILE, "I asked Dr. Shah which weeks to leave out.", 30)).toBe("I asked Dr. Shah which weeks to leave out.");
    expect(sentenceSaid(FILE, "Moved drinks to a second till", 30)).toBe("Moved drinks to a second till");
    expect(sentenceSaid(FILE, "A broken timer cost us a day.", 30)).toBe("A broken timer cost us a day.");
    // Two that stand together may stay together.
    expect(sentenceSaid(FILE, "Costs fell by 5 per cent. We cut almost half of the calls.", 30)).toBe("Costs fell by 5 per cent. We cut almost half of the calls.");
    for (const no of ["The first week was thrown away.", "so the first week was thrown away", "The trouble was a broken sensor, so the first week was thrown away.", "The new rota halved the queue.", "", "Results"]) {
      expect(sentenceSaid(FILE, no, 30), no).toBeNull();
    }
    expect(sentenceSaid(FILE, "The new rota never halved the queue.", 6)).toBeNull();
  });

  test("a result is refused where what was left out would change it", () => {
    expect(claimSaid(FILE, "wait fell from 11 to 4 minutes", 7)).toBe("Wait fell from 11 to 4 minutes");
    expect(claimSaid(FILE, "wait fell from 11 to 4 minutes", 6)).toBeNull();
    const no = {
      "a word that turns it round": "halved the queue",
      "half a range": "Average wait fell from 11",
      "a figure without its unit": "Costs fell by 5",
      "a figure cut from its unit": "from 11 to 4",
      "a word that softens it": "half of the calls",
      "a question": "cut the wait",
      "a hope": "save an hour a day",
      "a doubt later on": "Sales rose by 12%",
      "a word that leads on": "Average wait fell from",
      "two sentences": "over two weeks. Costs fell",
      "words that aren't there": "wait fell by 7 minutes",
      "part of a word": "ales rose",
    };
    for (const [why, words] of Object.entries(no)) expect(claimSaid(FILE, words, 10), why).toBeNull();
  });

  test("a result is refused where the rest of its sentence says who did it, takes some back, or holds the rest of a figure", () => {
    const no: [string, string][] = [
      ["Sales fell by half a point in March.", "Sales fell by half"],
      ["I cut waiting by half an hour.", "Cut waiting by half"],
      ["Sales rose by three per cent in May.", "Sales rose by three"],
      ["Costs fell by a third of a percent.", "Costs fell by a third"],
      ["We reached one in five customers.", "We reached one"],
      ["My manager cut costs by 30%.", "Cut costs by 30%"],
      ["Another team halved the error.", "Halved the error"],
      ["Smith (2019) halved the error.", "Halved the error"],
      ["They said I doubled sales.", "I doubled sales"],
      ["The paper claims it halved the error.", "It halved the error"],
      ["It halved the error, but I had leaked the test data.", "It halved the error"],
      ["It halved the error only in the easy cases.", "It halved the error"],
      ["I thought I had halved the error.", "Halved the error"],
      ["The model beat the baseline by chance.", "The model beat the baseline"],
    ];
    for (const [file, words] of no) expect(claimSaid(file, words, 14), file).toBeNull();
    const yes: [string, string][] = [
      ["In May I cut waiting by half.", "Cut waiting by half"],
      ["We have halved the error.", "Halved the error"],
      ["Sales fell by half in March.", "Sales fell by half"],
      ["The queue fell by 40% on Mondays.", "The queue fell by 40%"],
      ["Over two weeks the speed rose by 12%.", "Speed rose by 12%"],
      ["The heat-loss term cut the error from 4.1% to 2.6%.", "The heat-loss term cut the error"],
    ];
    for (const [file, words] of yes) expect(claimSaid(file, words, 14), file).toBe(words);
  });

  test("a turn is a thing the file names, and names as true", () => {
    expect(turnSaid(FILE, "a mislabelled sensor", 6)).toBe("A mislabelled sensor");
    expect(turnSaid(FILE, "a power cut", 6)).toBeNull();
    expect(turnSaid(FILE, "a faulty sensor", 6)).toBeNull();
    expect(turnSaid("A clock-change bug was not the cause.", "a clock-change bug", 6)).toBeNull();
  });
});

function answer(over: Partial<Draft> = { turn: "", turnSaid: "", result: "", line: "" }): Draft {
  return {
    format: "case-study",
    formatReason: "default",
    title: "Did it work?",
    summary: "It did.",
    context: "",
    whereWhen: "",
    skills: ["Python"],
    gap: "A gap.",
    gapHighlight: "",
    flow: [{ step: "Timed the queue", detail: "", ...("turn" in over ? { said: "" } : {}) }, { step: "Moved the till", detail: "", ...("turn" in over ? { said: "" } : {}) }, { step: "Waits fell", detail: "", ...("turn" in over ? { said: "" } : {}) }],
    findings: ["One.", "Two."],
    charts: [],
    quote: { text: "", name: "", role: "" },
    next: "",
    aim: "",
    aimIsHypothesis: false,
    conclusion: "",
    references: [],
    pullquote: "",
    myRole: "",
    numbers: [],
    ...over,
  };
}

test.describe("The answer as a project", () => {
  test("not asked for, nothing of a story or a tile is on it", () => {
    const doc = toDoc(answer({}), FILE);
    expect(Object.keys(doc)).toEqual(["schemaVersion", "title", "context", "whereWhen", "summary", "skills", "gap", "flow", "sections"]);
    expect(doc.flow).toEqual([{ step: "Timed the queue" }, { step: "Moved the till" }, { step: "Waits fell" }]);
  });

  test("code puts the turn after the last step, and its sentence only if the turn is in it", () => {
    const sentence = "The trouble was a mislabelled sensor, so the first week was thrown away.";
    const doc = toDoc(answer({ turn: "a mislabelled sensor", turnSaid: sentence }), FILE);
    expect(doc.story).toBe(true);
    expect(doc.flow[1]).toEqual({ step: "Moved the till", turn: "A mislabelled sensor", turnSaid: sentence });
    expect(doc.flow[0]).toEqual({ step: "Timed the queue" });
    // A true sentence about something else isn't where the turn came from.
    expect(toDoc(answer({ turn: "a mislabelled sensor", turnSaid: "Costs fell by 5 per cent." }), FILE).flow[1]).toEqual({ step: "Moved the till", turn: "A mislabelled sensor" });
    // A sentence with no turn is nothing.
    expect(toDoc(answer({ turn: "a made-up fault", turnSaid: sentence }), FILE).flow[1]).toEqual({ step: "Moved the till" });
  });

  test("each step's sentence is the student's, and said once", () => {
    const said = "Average wait fell from 11 to 4 minutes over two weeks.";
    const flow = [
      { step: "Timed the queue", detail: "", said },
      { step: " ", detail: "", said: "Costs fell by 5 per cent." },
      { step: "Moved the till", detail: "", said },
      { step: "Waits fell", detail: "", said: "The team loved it." },
    ];
    expect(toDoc(answer({ turn: "", flow }), FILE).flow).toEqual([{ step: "Timed the queue", said }, { step: "Moved the till" }, { step: "Waits fell" }]);
  });

  test("a tile's words are kept only when the file says them, and the line isn't the result again", () => {
    const kept = toDoc(answer({ result: "Costs fell by 5 per cent", line: "wait fell from 11 to 4 minutes" }), FILE);
    expect([kept.result, kept.line]).toEqual(["Costs fell by 5 per cent", "Wait fell from 11 to 4 minutes"]);
    const none = toDoc(answer({ result: "Queue halved", line: "halved the queue" }), FILE);
    expect("result" in none || "line" in none || "story" in none).toBe(false);
    expect("line" in toDoc(answer({ result: "Costs fell by 5 per cent", line: "costs fell by 5 per cent" }), FILE)).toBe(false);
  });

  test("a draft too long to publish gives up its longest step sentences, whole", () => {
    const long = Array.from({ length: 4 }, (_, i) => `${["Alpha", "Bravo", "Charlie", "Delta"][i]} ${Array.from({ length: 18 + i }, () => "word").join(" ")}.`);
    const flow = [...long.map((said, i) => ({ step: `Step ${i}`, detail: "", said })), { step: "Found", detail: "", said: "" }];
    const findings = Array.from({ length: 4 }, () => Array.from({ length: 34 }, () => "word").join(" "));
    const doc = toDoc(answer({ turn: "", flow, findings }), long.join("\n\n"));
    expect(wordCount(doc)).toBeLessThanOrEqual(LIMITS.totalWords);
    const kept = doc.flow.flatMap((s) => (s.said ? [s.said] : []));
    expect(kept.length).toBeGreaterThan(0);
    expect(kept).toEqual(long.slice(0, kept.length));
  });
});

test.describe("The stand-in", () => {
  test("a file it knows comes back as a whole story, every word of it from the file", async () => {
    const r = await ai.draftExhbt({ text: KNOWN_FILE, layouts: "seven", ...BOTH });
    expect(r.leftOff).toEqual([]);
    expect(r.doc.story).toBe(true);
    expect(r.doc.flow.map((s) => Boolean(s.said))).toEqual([true, true, true, false, false]);
    expect(r.doc.flow[3]).toMatchObject({ turn: "A clock-change bug", turnSaid: "Most early error was a clock-change bug: two days a year have 46 or 50 half-hours." });
    expect(r.doc.flow.at(-1)!.step).toBe("Average next-day error cut from 4.1% to 2.6%");
    expect([r.doc.result, r.doc.line]).toEqual(["Next-day error from 4.1% to 2.6%", "The same-day-last-week forecast was out by 5.4%"]);
    expect(validateForPublish(r.doc)).toEqual([]);
    expect([unverifiedNumbers(r.doc, KNOWN_FILE), misquoted(r.numbers, KNOWN_FILE)]).toEqual([[], []]);
  });

  test("each switch adds its own part and nothing of the other's", async () => {
    const story = (await ai.draftExhbt({ text: KNOWN_FILE, story: true })).doc;
    expect([story.story, "result" in story, "line" in story]).toEqual([true, false, false]);
    const tiles = (await ai.draftExhbt({ text: KNOWN_FILE, tiles: true })).doc;
    expect(["story" in tiles, tiles.flow.some((s) => "said" in s || "turn" in s), Boolean(tiles.result)]).toEqual([false, false, true]);
  });

  test("with neither, the same file gets the placeholder draft it always did", async () => {
    const { doc } = await ai.draftExhbt({ text: KNOWN_FILE });
    expect(doc.title).toContain("Development preview");
    expect(Object.keys(doc)).toEqual(["schemaVersion", "title", "context", "whereWhen", "summary", "skills", "gap", "flow", "sections"]);
  });

  test("made-up words are all left off", async () => {
    const r = await ai.draftExhbt({ text: KNOWN_FILE, notes: "stand-in: invent", ...BOTH });
    expect(r.leftOff).toEqual(["3 step sentences", "turn", "turn's sentence", "result", "line"]);
    expect(r.doc.flow).toEqual([{ step: "Read the material" }, { step: "Drafted the blocks" }, { step: "Checked every number" }]);
    expect("result" in r.doc || "line" in r.doc).toBe(false);
  });
});

test.describe("A rewrite of the steps", () => {
  const FLOW: FlowStep[] = [{ step: "Timed it", said: "One." }, { step: "Moved it", detail: "a till", said: "Two.", turn: "It broke", turnSaid: "It broke on Monday." }, { step: "It worked" }];

  test("keeps the person's sentences and the turn", () => {
    expect(keepStory(FLOW, [{ step: "A" }, { step: "B", detail: "x" }, { step: "C" }])).toEqual([{ step: "A", said: "One." }, { step: "B", detail: "x", said: "Two.", turn: "It broke", turnSaid: "It broke on Monday." }, { step: "C" }]);
    // A step still there keeps its own words, wherever it went.
    expect(keepStory(FLOW, [{ step: "New" }, { step: "timed it" }, { step: "It worked" }])[1]!.said).toContain("One.");
    // Fewer steps, or more: nothing is lost, and the turn stays before what was found.
    for (const n of [1, 2, 4, 6]) {
      const out = keepStory(FLOW, Array.from({ length: n }, (_, i) => ({ step: `s${i}` })));
      expect(out.map((s) => s.said ?? "").join(" ")).toMatch(/One\..*Two\./);
      expect(out.filter((s) => s.turn).map((s) => s.turnSaid)).toEqual(["It broke on Monday."]);
      if (n > 1) expect(out.at(-1)!.turn).toBeUndefined();
    }
    const plain = [{ step: "a" }, { step: "b" }];
    expect(keepStory([{ step: "x" }], plain)).toEqual(plain);
  });

  test("the app's own rewrite carries them, and asks for a story's last step only of a story", async () => {
    const doc = { ...emptyDoc(), flow: FLOW };
    const r = await rewrite.rewriteBlock({ block: "flow", source: FILE, doc, attempt: 1 });
    expect((r.value as FlowStep[]).map((s) => s.said)).toEqual(["One.", "Two.", undefined]);
    const system = (d: typeof doc, block: "flow" | "gap" = "flow") => rewrite.rewriteRequest({ block, source: "x", doc: d, attempt: 1 }).system;
    expect(system(doc)).not.toContain("Keep the same number of steps");
    expect(system({ ...doc, story: true } as typeof doc)).toContain("Keep the same number of steps");
    expect(system({ ...doc, story: true } as typeof doc, "gap")).toBe(system(doc, "gap"));
  });
});
