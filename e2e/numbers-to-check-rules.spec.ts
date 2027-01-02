import { expect, test } from "@playwright/test";
import { emptyDoc, publicDoc, text, type ExhbtDoc, type Section } from "../lib/exhbt/blocks";
import type { Chart } from "../lib/exhbt/charts";
import { aiVersionOf, readAiVersion, replaceBlock, sameBlock } from "../lib/exhbt/draft-blocks";
import { figureSentence } from "../lib/exhbt/drafted";
import { withMarks } from "../lib/exhbt/marks";
import { aiNumbers, checkRows, leftToCheck, notFoundLeft, numbersAsWritten, QUOTE_CHARS, rowWords, thingsLeft, tickNumbers, withNewNumbers, withSources } from "../lib/exhbt/numbers";
import { withWorkVisual } from "../lib/exhbt/sections";
import { normaliseNumber, numbersIn } from "../lib/exhbt/verify";
import { diffEntry, applyUndo } from "../components/exhbt-editor/undo";

/**
 * The rules for what is left to check on an AI draft (decision 0048): lib/exhbt/numbers.ts and what uses it. No page is
 * opened here; the same list on the screen, and publishing, are in numbers-to-check.spec.ts.
 */

const findings = (...items: string[]): Section => ({ id: "findings", kind: "findings", items: items.map((t) => text(t)) });
const bar = (...values: number[]): Chart => ({ kind: "bar", title: "Waits", rows: values.map((value, i) => ({ label: `Week ${"abcdefgh"[i]}`, value })) }) as Chart;
const graph = (chart: Chart): Section => ({ id: "graph-1", kind: "graph", chart });
const doc = (more: Partial<ExhbtDoc> = {}): ExhbtDoc => ({ ...emptyDoc(), title: "Why do people wait?", flow: [], sections: [], ...more });
/** A draft made under the new rules, before its list is worked out. */
const fresh = (more: Partial<ExhbtDoc> = {}) => doc({ checks: {}, ...more });
const listed = (d: ExhbtDoc, source: string, quotes: { value: string; sourceQuote: string }[] = []) => {
  const got = aiNumbers(d, quotes, source);
  return { ...got, doc: { ...d, unverified: got.toCheck } };
};

test.describe("a new draft's numbers", () => {
  test("a number is shown as the project writes it, else as its graph prints it", () => {
    const chart = { ...bar(14200, 7.9, 6.5, 1.23456), unit: "%" } as Chart;
    const shown = numbersAsWritten(fresh({ gap: text("We checked 14,200 records from 2019–2020 in 3 weeks."), sections: [graph(chart), graph({ ...bar(31), unit: "per 100" } as Chart)] }));
    expect(["14200", "7.9", "6.5", "1.23456", "–2020", "3", "31"].map(shown)).toEqual(["14,200", "7.9%", "6.5%", "1.23456", "2020", "3", "31 per 100"]);
  });
  test("a number with another meaning is listed with the line it came from", () => {
    const got = listed(fresh({ sections: [findings("Complaints fell 12%.")] }), "We ran it for a term.\nThere were 12 volunteers on the rota.");
    expect(got.toCheck).toEqual(["12%"]);
    expect(got.notFound).toEqual([]);
    expect(checkRows(got.doc, got.sources)).toEqual([{ kind: "found", numbers: ["12%"], path: "sections.0.items.0", quotes: ["There were 12 volunteers on the rota."] }]);
  });

  test("a number with no nought before its point is a number like any other", () => {
    const said = "r = .26, p<.05, a change of -.4 (R²=.88), SD=.9";
    const files = "File: a.docx\nWe found r = .62 and p < .001 over 1.26 hours.";
    expect(numbersIn(said).map(normaliseNumber)).toEqual(["0.26", "0.05", "0.4", "0.88", "0.9"]);
    for (const d of [fresh({ gap: text(said) }), doc({ gap: text(said) })]) expect(aiNumbers(d, [], files).toCheck).toEqual([".26", ".05", "-.4", ".88", ".9"]);
    // The same value, written either way.
    expect(aiNumbers(fresh({ gap: text("r = 0.62, p < .001") }), [], files).notFound).toEqual([]);
    expect(numbersIn("192.168.1.1 is 1.000.000, section 2.3.1, data.62")).toEqual(["192.168", "1.000", "2.3"]);
  });

  test("the live copy carries no list, even one a typed-over number is still on", () => {
    const d = fresh({ gap: text("Errors fell a lot."), unverified: ["18%"] });
    expect(leftToCheck(d)).toEqual([]);
    expect(publicDoc(d).unverified).toEqual([]);
  });

  test("a file's name makes no number found, and still does on an older draft", () => {
    const source = "File: report-5.pdf\nWe asked people about waiting.";
    expect(aiNumbers(fresh({ gap: text("We tried 5 ways.") }), [], source)).toEqual({ toCheck: ["5"], notFound: ["5"], sources: [] });
    expect(aiNumbers(doc({ gap: text("We tried 5 ways.") }), [], source)).toEqual({ toCheck: [], notFound: [], sources: [] });
  });

  test("the AI's quote is used only when it is in the files and holds the number", () => {
    const source = "Summary: 212 people replied.\nIn all, 212 people replied to the survey in May.\nThe average was 14 minutes.";
    const d = fresh({ sections: [findings("212 people replied.", "It took 14 minutes.")] });
    const quoteFor = (sourceQuote: string, value = "212") => aiNumbers(d, [{ value, sourceQuote }], source).sources.find((s) => s.value === value)?.quote;
    expect(quoteFor("212 people replied to the survey in May.")).toBe("212 people replied to the survey in May.");
    // In the files, about another number: the line that holds this one is shown.
    expect(quoteFor("The average was 14 minutes.")).toBe("Summary: 212 people replied.");
    // Nowhere in the files: the number wasn't found, however many times it is in them.
    const made = aiNumbers(d, [{ value: "212", sourceQuote: "212 people hated the queue." }], source);
    expect(made.notFound).toEqual(["212"]);
    expect(made.sources.map((s) => s.value)).toEqual(["14"]);
  });

  test("a bare number in a table gives way to a line that says what it is", () => {
    expect(aiNumbers(fresh({ gap: text("There were 12 of us.") }), [{ value: "12", sourceQuote: "12" }], "12\n12 volunteers came every week").sources).toEqual([{ value: "12", quote: "12 volunteers came every week" }]);
    expect(aiNumbers(fresh({ gap: text("There were 12 of us.") }), [], "12\n9").sources).toEqual([{ value: "12", quote: "12" }]);
  });

  test("a paragraph gives the sentence, and a long sentence is cut round the number", () => {
    expect(aiNumbers(fresh({ gap: text("212 visits.") }), [], "It took a term. I logged 212 visits by hand. Nobody helped.").sources[0]!.quote).toBe("I logged 212 visits by hand.");
    const line = `${"before ".repeat(60)}we saw 212 visits ${"after ".repeat(60)}`;
    const [source] = aiNumbers(fresh({ gap: text("212 visits.") }), [], line).sources;
    expect(source!.quote).toMatch(/^….*we saw 212 visits.*…$/);
    expect(source!.quote.length).toBeLessThanOrEqual(QUOTE_CHARS);
  });

  test("every number waits, the ones not found first, once each by value", () => {
    const got = listed(fresh({ title: "14,200 rows", gap: text("14200 rows, 18% wrong.") }), "A table of 14200 rows of data.");
    expect([got.toCheck, got.notFound]).toEqual([["18%", "14,200"], ["18%"]]);
    expect(notFoundLeft(got.doc, got.sources)).toEqual(["18%"]);
    expect(checkRows(got.doc, got.sources).map((r) => [r.kind, r.numbers])).toEqual([["missing", ["18%"]], ["found", ["14,200"]]]);
  });
});

test.describe("the rows", () => {
  test("one for each part of the page, a graph as one, and a line that shows two numbers once", () => {
    const source = "The wait fell from 23 minutes to 14 minutes.\nWeek one was 31 and week two was 29.\nWe asked 40 people twice.";
    const d = fresh({
      flow: [{ step: "Asked 40 people" }, { step: "Moved the desk", detail: "After 31 days" }],
      sections: [findings("It fell from 23 to 14 minutes."), graph(bar(23, 14, 29))],
    });
    const got = listed(d, source);
    // A number on the page twice is listed where it is first.
    expect(checkRows(got.doc, got.sources)).toEqual([
      { kind: "found", numbers: ["40"], path: "flow.0.step", quotes: ["We asked 40 people twice."] },
      { kind: "found", numbers: ["31"], path: "flow.1.detail", quotes: ["Week one was 31 and week two was 29."] },
      { kind: "found", numbers: ["23", "14"], path: "sections.0.items.0", quotes: ["The wait fell from 23 minutes to 14 minutes."] },
      { kind: "found", numbers: ["29"], path: expect.stringMatching(/^sections\.1\.chart/), quotes: ["Week one was 31 and week two was 29."] },
    ]);
  });

  test("a graph of eight numbers is one row with three lines at most, and one tick takes them all", () => {
    const values = [21, 22, 23, 24, 25, 26, 27, 28];
    const got = listed(fresh({ sections: [graph(bar(...values))] }), values.map((v) => `Somebody waited ${v} minutes.`).join("\n"));
    const rows = checkRows(got.doc, got.sources);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.numbers).toEqual(values.map(String));
    expect(rows[0]!.quotes).toHaveLength(3);
    expect(leftToCheck(tickNumbers(got.doc, rows[0]!.numbers))).toEqual([]);
  });

  test("a time is one thing to check, however many numbers it is written with, and its tick takes both", () => {
    const got = listed(fresh({ gap: text("The trip took 1:03, then 0:38."), sections: [findings("It fell to 0:38 over 5 trips.")] }), "It took 1 hour.\nTrips were 0:38 and 1:03 long.\nWe made 5 trips.");
    // What is kept, and what waits, is every number, as it was.
    expect(got.toCheck).toEqual(["1", "03", "0", "38", "5"]);
    expect(thingsLeft(got.doc).numbers).toBe(3);
    const rows = checkRows(got.doc, got.sources);
    expect(rows.map((r) => [r.kind, r.path, rowWords(got.doc, r)])).toEqual([["found", "gap", ["1:03", "0:38"]], ["found", "sections.0.items.0", ["5"]]]);
    // The line that holds the time, not the first one with a 1 in it.
    expect(rows[0]!.quotes).toEqual(["Trips were 0:38 and 1:03 long."]);
    expect(leftToCheck(tickNumbers(got.doc, rows[0]!.numbers))).toEqual(["5"]);
  });

  test("a time with one half in the files is not found, and is on one row with one tick", () => {
    const got = listed(fresh({ gap: text("The trip took 1:47.") }), "We made 1 trip.");
    const rows = checkRows(got.doc, got.sources);
    expect(rows.map((r) => [r.kind, rowWords(got.doc, r)])).toEqual([["missing", ["1:47"]]]);
    expect(leftToCheck(tickNumbers(got.doc, rows[0]!.numbers))).toEqual([]);
    // Where it came from can't be read: still one row.
    expect(checkRows(got.doc, null).map((r) => [r.kind, rowWords(got.doc, r)])).toEqual([["unknown", ["1:47"]]]);
  });

  test("the count is what the list shows: times that share a number, and one that stands alone as well", () => {
    const shown = (gap: string) => {
      const got = listed(fresh({ gap: text(gap) }), gap);
      const each = checkRows(got.doc, got.sources).flatMap((r) => rowWords(got.doc, r));
      expect(thingsLeft(got.doc).numbers, gap).toBe(each.length);
      return each;
    };
    expect(shown("It was 0:30, 1:00 and 1:30.").sort()).toEqual(["0:30", "1:00", "1:30"]);
    expect(shown("In 3 weeks it fell to 1:03.").sort()).toEqual(["1:03", "3"]);
    expect(shown("It took 1:02:03 on day 9.").sort()).toEqual(["1:02:03", "9"]);
    // Not a time.
    expect(shown("A ratio of 1:4.").sort()).toEqual(["1", "4"]);
    // A draft from before the rule keeps its list to the letter.
    expect(thingsLeft(doc({ gap: text("It took 1:03."), unverified: ["1", "03"] })).numbers).toBe(2);
  });

  test("then read, then we", () => {
    expect(checkRows(fresh({ checks: { read: true, we: true } }), []).map((r) => r.kind)).toEqual(["read", "we"]);
  });

  test("an older draft: every one is not found. An AI version that can't be read: nothing is said of any", () => {
    const old = doc({ gap: text("Up 18%."), unverified: ["18%", "7"] });
    expect(checkRows(old, null).map((r) => [r.kind, r.path])).toEqual([["missing", "gap"], ["missing", null]]);
    const now = { ...old, checks: {} };
    expect(checkRows(now, null)).toEqual([{ kind: "unknown", numbers: ["18%"], path: "gap", quotes: [] }]);
    expect(notFoundLeft(now, null)).toEqual([]);
    expect(notFoundLeft(old, null)).toEqual(["18%", "7"]);
  });

  test("a draft with no numbers waits to be read, and the graph is only said to be from the files when we know", () => {
    expect(aiNumbers(fresh(), [], "Nothing here.").toCheck).toEqual([]);
    const got = listed(fresh({ sections: [graph(bar(23, 14))] }), "From 23 to 14.");
    const claim = /the graph uses numbers from your files/;
    expect(figureSentence(got.doc, "none", got.sources)).toMatch(claim);
    expect(figureSentence(got.doc, "none", null)).not.toMatch(claim);
    expect(figureSentence(got.doc, "none", [])).not.toMatch(claim);
  });
});

test.describe("when the words change", () => {
  const source = "The wait fell from 23 minutes to 14 minutes over 6 weeks.";
  const start = listed(fresh({ gap: text("Waits were 23 minutes."), sections: [findings("They fell to 14 minutes.", "It took 6 weeks.")] }), source).doc;

  test("a number typed over leaves the list, and an undo of a tick brings back only what it ticked", () => {
    expect(leftToCheck(start)).toEqual(["23", "14", "6"]);
    expect(leftToCheck({ ...start, gap: text("Waits were long.") })).toEqual(["14", "6"]);
    const ticked = tickNumbers(start, ["14"]);
    const { doc: back } = applyUndo({ doc: ticked, keys: [] }, diffEntry("confirm 14", start, ticked));
    expect([...leftToCheck(back)].sort()).toEqual(["14", "23", "6"]);
  });

  test("a rewrite keeps the ticks already given and adds its new numbers, found or not", () => {
    const ticked = tickNumbers(start, ["23", "14"]);
    const next = replaceBlock(ticked, "findings", [text("From 23 to 14, or 39% less."), text("We checked 88 times.")], ["39%"]);
    expect(next.unverified).toEqual(["39%", "88"]);
    // One that had gone and comes back hasn't been checked where it is now.
    expect(replaceBlock({ ...ticked, gap: text("Long waits.") }, "gap", text("Waits were 23 minutes."), []).unverified).toContain("23");
  });

  test("a rewrite with no numbers of its own leaves the draft to be read, unless the person had finished the list", () => {
    const words = [text("They fell."), text("It took weeks.")];
    const one = tickNumbers(start, ["23"]);
    expect(thingsLeft(replaceBlock({ ...one, gap: text("Long waits.") }, "findings", words, []))).toEqual({ numbers: 0, read: true, we: false });
    expect(thingsLeft(replaceBlock(tickNumbers(start, ["23", "14", "6"]), "findings", words, []))).toEqual({ numbers: 0, read: false, we: false });
  });

  test("an older draft keeps the rule it was made under", () => {
    const old = doc({ gap: text("Up 18% on 23."), unverified: ["18%"] });
    expect(withNewNumbers(old, { ...old, gap: text("Up 18% on 23 and 44.") }, ["7"]).unverified).toEqual(["18%", "7"]);
    expect(replaceBlock(old, "gap", text("No numbers."), [])).not.toHaveProperty("checks");
  });

  test("a figure takes the graph's place and the last numbers with it: the draft still waits to be read", () => {
    const d = listed(fresh({ sections: [findings("They fell."), graph(bar(23, 14))] }), source).doc;
    const visual = { fileId: "f", alt: "A graph", kind: "graph" as const, picked: { from: "report.pdf", shareOk: false } };
    const placed = withWorkVisual(d, visual);
    expect(placed.removed).toHaveLength(1);
    expect(thingsLeft(placed.doc)).toEqual({ numbers: 0, read: true, we: false });
    // Ticked before the figure came: that tick stands.
    expect(thingsLeft(withWorkVisual(tickNumbers(d, ["23", "14"]), visual).doc).read).toBe(false);
    // An older draft gains nothing.
    expect(withWorkVisual({ ...d, checks: undefined }, visual).doc.checks).toBeUndefined();
  });
});

test.describe("the AI's version", () => {
  test("keeps the sources, and has none when it was saved without them or they can't be read", () => {
    const numbers = [{ value: "14", quote: "to 14 minutes" }];
    const read = (v: object) => readAiVersion(JSON.stringify({ blocks: {}, unverified: {}, ...v }));
    expect(read({ numbers }).numbers).toEqual(numbers);
    for (const v of [{}, { numbers: "14" }, { numbers: [{ value: 14 }] }]) expect(read(v)).not.toHaveProperty("numbers");
    expect(aiVersionOf(fresh(), "")).not.toHaveProperty("numbers");
    expect(withSources(numbers, [{ value: "9", quote: "9 of us" }], ["14.0"])).toEqual([{ value: "9", quote: "9 of us" }]);
    expect(withSources(undefined, numbers, [])).toBeUndefined();
  });
});

test.describe("steps marked as theirs", () => {
  const flow = [{ step: "Asked people" }, { step: "Moved the desk" }, { step: "Timed it again" }];

  test("a mark is not a change to the AI's words", () => {
    const marked = withMarks(fresh({ flow }), [1]);
    expect(sameBlock(marked.flow, flow)).toBe(true);
    expect(sameBlock(marked.flow, flow.slice(1))).toBe(false);
  });

  test("a new flowchart keeps the mark on a step whose words are the same, and gives none", () => {
    const marked = withMarks(fresh({ flow }), [1]);
    const mine = (d: ExhbtDoc) => d.flow.filter((s) => s.mine).map((s) => s.step);
    const next = replaceBlock(marked, "flow", [{ step: "Moved the desk" }, { step: "Wrote it up", mine: true }], []);
    expect(mine(next)).toEqual(["Moved the desk"]);
    expect(next.checks).toEqual({ we: true });
    // None of theirs is left, so there is no "we" to look at.
    const gone = replaceBlock(marked, "flow", [{ step: "Wrote it up" }, { step: "Sent it" }], []);
    expect([mine(gone), gone.checks]).toEqual([[], {}]);
    // Answered already, and still some of the steps: not asked twice.
    expect(replaceBlock({ ...marked, checks: {} }, "flow", [flow[1]!, { step: "Sent it" }], []).checks).toEqual({});
  });
});
