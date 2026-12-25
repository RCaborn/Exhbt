import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { on } from "./graphs-stores";
import { draftSchema, repairDraft, toDoc, type Draft, type DraftExtras } from "../lib/ai/draft-answer";
import { KNOWN_FILE } from "../lib/ai/story-stand-in";
import { emptyDoc, LIMITS, validateForPublish, wordCount, type FlowStep } from "../lib/exhbt/blocks";
import { sentenceSaid, turnSaid } from "../lib/exhbt/said";
import { keepStory } from "../lib/exhbt/story-keep";
import { misquoted, unverifiedNumbers } from "../lib/exhbt/verify";

// Drafting a project as a story (decision 0053): what the AI is asked for, what may be kept, and that a site with the
// switch off asks for exactly what it did. No page is opened, and no AI is called.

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
const STORY: DraftExtras = { story: true };

test.describe("What is asked for", () => {
  // The whole request as it was sent before a story existed. A change to a prompt or a shape changes these on purpose, and nothing else should.
  test("not asked for a story, the request is the one sent before, to the byte", () => {
    for (const off of [{}, { story: false }]) {
      expect(hash(ai.draftRequest({ ...INPUT, layouts: "three", ...off }))).toBe("f833a5fb64116000");
      expect(hash(ai.draftRequest({ ...INPUT, layouts: "seven", ...off }))).toBe("0f071c310bbb3bc4");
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
    expect([of("three", {}), of("three", STORY)]).toEqual([39, 42]);
    expect([of("seven", {}), of("seven", STORY)]).toEqual([41, 44]);
  });

  test("a story's rules are added at the end, no words are asked for its tile, and the numbers are still written last", () => {
    const plain = ai.draftRequest({ ...INPUT, layouts: "seven" }).system;
    const story = ai.draftRequest({ ...INPUT, layouts: "seven", ...STORY }).system;
    expect(story.startsWith(plain)).toBe(true);
    expect(story).toContain("- turn: ");
    expect(story).not.toContain("- result: ");
    const props = Object.keys((ai.draftOutputConfig("seven", STORY).format.schema as { properties: object }).properties);
    expect(props.at(-1)).toBe("numbers");
    expect(props.filter((p) => p === "result" || p === "line")).toEqual([]);
  });

  test("something missing is none, and costs no draft", () => {
    const raw = { ...answer(), turn: undefined, turnSaid: 4, flow: [{ step: "a", detail: "" }] };
    expect(draftSchema("seven", STORY).safeParse(raw).success).toBe(false);
    const fixed = repairDraft(raw, "seven", STORY) as Draft;
    expect(draftSchema("seven", STORY).safeParse(fixed).success).toBe(true);
    expect([fixed.turn, fixed.turnSaid, fixed.flow[0]!.said]).toEqual(["", "", ""]);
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

  test("a turn is a thing the file names, and names as true", () => {
    expect(turnSaid(FILE, "a mislabelled sensor", 6)).toBe("A mislabelled sensor");
    expect(turnSaid(FILE, "a power cut", 6)).toBeNull();
    expect(turnSaid(FILE, "a faulty sensor", 6)).toBeNull();
    expect(turnSaid("A clock-change bug was not the cause.", "a clock-change bug", 6)).toBeNull();
    // A remark somebody made says nothing by itself, and nor do words that only say it was a surprise.
    for (const s of ["Then she said \"well, a heron would like it\" and I drew it again.", "Then she said \u201cwell, a heron would like it\u201d and I drew it again.", "She said \"No. Well, a heron would like it. Sorry.\" So I drew it again."]) expect(turnSaid(s, "well, a heron would like it", 6), s).toBeNull();
    expect(turnSaid("This is not what I expected, so I looked for a mistake.", "This is not what I expected", 6)).toBeNull();
    expect(turnSaid("The \"quick\" fix broke the build, so I went back.", "broke the build", 6)).toBe("Broke the build");
    // A name that starts small is left.
    expect(turnSaid("The trouble was (iPhone clocks drift) all along.", "iPhone clocks drift", 6)).toBe("iPhone clocks drift");
  });
});

function answer(over: Partial<Draft> = { turn: "", turnSaid: "" }): Draft {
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
  test("not asked for, nothing of a story is on it", () => {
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

  test("a finding that only says the last step again is left out, unless it is the only one", () => {
    const flow = ["Timed the queue", "Moved the till", "Waits fell from 31 to 14 minutes, which could be chance"].map((step) => ({ step, detail: "", said: "" }));
    const found = (findings: string[], turn = "") => toDoc(answer({ turn, flow, findings }), FILE).sections.flatMap((s) => (s.kind === "findings" ? s.items.map((i) => i.map((r) => r.t).join("")) : []));
    const again = "The average wait fell from **31 to 14 minutes**.";
    expect(found([again, "Nobody waited over an hour."])).toEqual(["Nobody waited over an hour."]);
    expect(found([again])).toEqual(["The average wait fell from 31 to 14 minutes."]);
    expect(found(["Waits were 14 minutes with the new till.", "Nobody waited over an hour."])).toEqual(["Nobody waited over an hour."]);
    // What limits the result stays, though its figures are the result's own.
    const late = ["Sent a text the day before", "Counted a term", "Late returns fell from 41 to 23"].map((step) => ({ step, detail: "", said: "" }));
    const kept = (findings: string[]) => toDoc(answer({ turn: "", flow: late, findings }), FILE).sections.flatMap((s) => (s.kind === "findings" ? s.items : []));
    for (const limit of ["The fall from 41 to 23 was self-reported.", "The fall from 41 to 23 is an estimate.", "Returns fell from 41 to 23 before the texts began.", "Staff also changed as returns fell from 41 to 23."])
      expect(kept([limit, "Nobody complained."]), limit).toHaveLength(2);
    // Another figure, a doubt, or other news about the same ones is a finding of its own.
    for (const more of ["Waits fell from 31 to 14 minutes, a drop of 55%.", "The fall to 14 minutes was not significant.", "Waits of 14 minutes came in six of the eight weeks.", "Of the customers who had waited 31 minutes, most came back later and told friends about the 14 they had seen."]) {
      expect(found([more, "Nobody waited over an hour."]), more).toHaveLength(2);
    }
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
    const r = await ai.draftExhbt({ text: KNOWN_FILE, layouts: "seven", ...STORY });
    expect(r.leftOff).toEqual([]);
    expect(r.doc.story).toBe(true);
    expect(r.doc.flow.map((s) => Boolean(s.said))).toEqual([true, true, true, false, false]);
    expect(r.doc.flow[3]).toMatchObject({ turn: "A clock-change bug", turnSaid: "Most early error was a clock-change bug: two days a year have 46 or 50 half-hours." });
    expect(r.doc.flow.at(-1)!.step).toBe("Average next-day error cut from 4.1% to 2.6%");
    // Its tile is headed by what it found, until the person types words of their own (lib/tiles/tile.ts).
    expect("result" in r.doc || "line" in r.doc).toBe(false);
    expect(validateForPublish(r.doc)).toEqual([]);
    expect([unverifiedNumbers(r.doc, KNOWN_FILE), misquoted(r.numbers, KNOWN_FILE)]).toEqual([[], []]);
  });

  test("not asked for a story, the same file gets the placeholder draft it always did", async () => {
    const { doc } = await ai.draftExhbt({ text: KNOWN_FILE });
    expect(doc.title).toContain("Development preview");
    expect(Object.keys(doc)).toEqual(["schemaVersion", "title", "context", "whereWhen", "summary", "skills", "gap", "flow", "sections"]);
  });

  test("made-up words are all left off", async () => {
    const r = await ai.draftExhbt({ text: KNOWN_FILE, notes: "stand-in: invent", ...STORY });
    expect(r.leftOff).toEqual(["3 step sentences", "turn", "turn's sentence"]);
    expect(r.doc.flow).toEqual([{ step: "Read the material" }, { step: "Drafted the blocks" }, { step: "Checked every number" }]);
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
