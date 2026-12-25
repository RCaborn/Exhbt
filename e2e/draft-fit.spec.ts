import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { repairDraft, toDoc, type Draft } from "../lib/ai/draft-answer";
import { fitted } from "../lib/ai/draft-fit";
import { aiVersionOf, asDrafted, blocksOf } from "../lib/exhbt/draft-blocks";
import { exhbtSummary, findingsOf, LIMITS, plain, text, validateForPublish, wordCount, type ExhbtDoc, type Section } from "../lib/exhbt/blocks";
import { withWorkVisual } from "../lib/exhbt/sections";

/*
 * A draft that can be published as it comes (decision 0056). On 24 December 2026 nine drafts out of nine ran past the page's
 * 200 words, so a student's first job was to cut what our own AI had written. Page-less: the fit is code, with no AI in it.
 *
 * The four in e2e/fixtures/drafts are answers Claude Haiku gave to the app's own request, each with the material it was
 * asked about. The students and their work are made up.
 */

const DRAFTS = ["nursing", "chemistry", "bees", "costume"] as const;
const read = (name: string) => JSON.parse(readFileSync(join(__dirname, "fixtures", "drafts", `${name}.json`), "utf8")) as { material: string; answer: Draft };
const drafted = (name: string) => {
  const { material, answer } = read(name);
  return { material, answer, doc: toDoc(repairDraft(answer, "seven", { story: true }) as Draft, material) };
};
const many = (n: number, word = "word") => Array.from({ length: n }, () => word).join(" ");
const section = <K extends Section["kind"]>(d: ExhbtDoc, kind: K) => d.sections.find((s): s is Extract<Section, { kind: K }> => s.kind === kind);

for (const name of DRAFTS) {
  test(`${name}: the draft can go live as it comes, and nothing on it is a cut sentence`, () => {
    const { answer, doc } = drafted(name);
    expect(validateForPublish(doc)).toEqual([]);
    expect(wordCount(doc)).toBeLessThanOrEqual(LIMITS.totalWords);
    // Close to the limit: it stopped as soon as the page fitted.
    expect(wordCount(doc)).toBeGreaterThan(LIMITS.totalWords - 30);
    // Every finding and every line of what comes next is one the AI wrote, whole.
    const wrote = (s: string) => s.replace(/\*/g, "");
    for (const f of findingsOf(doc)) expect(answer.findings.map(wrote)).toContain(plain(f));
    const next = section(doc, "reflection");
    if (next) expect(wrote(answer.next).startsWith(plain(next.text))).toBe(true);
    if (next) expect(plain(next.text)).toMatch(/[.!?]$/);
    expect(doc.flow.map((s) => s.step)).toEqual(answer.flow.map((s) => s.step));
    expect(doc.title).toBe(answer.title);
  });
}

test("what the page says twice goes first", () => {
  // The last box has the same four numbers as the first finding, so the finding goes and the other two stay.
  const nursing = drafted("nursing");
  expect(nursing.doc.flow.at(-1)!.step).toBe("24 hour balance went from 17 out of 40 to 22 out of 40");
  expect(findingsOf(nursing.doc).map(plain)).toEqual(nursing.answer.findings.slice(1).map((f) => f.replace(/\*/g, "")));
  // The title asks what the aim says.
  expect(drafted("chemistry").answer.aim).not.toBe("");
  expect(section(drafted("chemistry").doc, "aim")).toBeUndefined();
});

test("a finding that adds a count in words isn't the last box said twice", () => {
  const doc: ExhbtDoc = { ...drafted("bees").doc, summary: "", flow: [{ step: "Drilled the holes" }, { step: "Checked them each Sunday" }, { step: "8 mm holes were sealed most, at 76%" }], sections: [{ id: "f", kind: "findings", items: [text("8 mm came top in six of the eight hotels."), text("8 mm holes were sealed most, at 76%."), text(`${many(180)}.`)] }] };
  expect(findingsOf(fitted(doc)).map(plain)[0]).toBe("8 mm came top in six of the eight hotels.");
  expect(findingsOf(fitted(doc)).map(plain)).not.toContain("8 mm holes were sealed most, at 76%.");
});

test("what an employer decides on outlasts the rest: how sure the result is, what limits it, and what the work concluded", () => {
  const steps = [{ step: "Audited 40 charts", detail: "two weeks in September", said: `${many(28)}.` }, { step: "Added a line to the handover sheet", detail: "from 12 October" }, { step: "Audited 40 more", detail: "two weeks in November" }, { step: "Balances rose from 17 to 22 charts" }];
  const sure = "The test gave p of about 0.37, so the rise could be chance.";
  const doc: ExhbtDoc = {
    ...drafted("nursing").doc,
    story: true,
    title: "Does a handover reminder get fluid charts finished?",
    summary: "Balances rose from 17 to 22 of 40 charts after a reminder was added to the sheet.",
    flow: steps,
    sections: [
      { id: "f", kind: "findings", items: [text("Balances were worked out on 22 of 40 charts, up from 17."), text(sure), text(`Totals were added up more often ${many(70)}.`)] },
      { id: "c", kind: "conclusion", text: text("The line should stay on the sheet for six months.") },
      { id: "n", kind: "reflection", text: text("Audit again in spring. Forty charts is too few to rule out chance.") },
    ],
  };
  expect(wordCount(doc)).toBeGreaterThan(LIMITS.totalWords);
  const out = fitted(doc);
  expect(wordCount(out)).toBeLessThanOrEqual(LIMITS.totalWords);
  // Gone: the sentence behind a press, and the line for cards, which this page doesn't show.
  expect(out.flow.some((s) => s.said)).toBe(false);
  expect(out.summary).toBe("");
  // Kept, though it isn't the first: the finding that says how sure the result is.
  expect(findingsOf(out).map(plain)).toContain(sure);
  expect(section(out, "conclusion")).toBeDefined();
  expect(plain(section(out, "reflection")!.text)).toBe("Audit again in spring. Forty charts is too few to rule out chance.");
  // A card or a link's preview then says what was found.
  expect(exhbtSummary(out)).toBe("Balances rose from 17 to 22 charts");
});

test("a skill too long to publish is left off, and the others stay", () => {
  const { answer, doc } = drafted("costume");
  expect(answer.skills).toContain("Ink and wax drawing");
  expect(doc.skills).toEqual(answer.skills.filter((s) => s !== "Ink and wax drawing"));
});

const base: ExhbtDoc = { ...drafted("bees").doc, sections: [], flow: [{ step: "Built it" }, { step: "Tested it" }, { step: "It held" }], skills: ["Joinery"], gap: text("Nobody had tried."), summary: "It held.", result: undefined, line: undefined };

test("a page that fits is left alone", () => {
  expect(fitted(base)).toBe(base);
});

test("a hypothesis stays when an aim would go, and the marked gap stays when the rest of its line goes", () => {
  const long: ExhbtDoc = {
    ...base,
    title: "Does it hold?",
    gap: [{ t: "Nobody had tried.", b: true }, { t: ` It matters. ${many(60)}.`.replace("word", "Word") }],
    sections: [
      { id: "aim-1", kind: "aim", heading: "hypothesis", text: text("It will hold for a year.") },
      { id: "findings", kind: "findings", items: [text(`${many(70)}.`), text(`${many(60)}.`)] },
    ],
  };
  const out = fitted(long);
  expect(section(out, "aim")).toBeDefined();
  expect(plain(out.gap)).toBe("Nobody had tried. It matters.");
  expect(out.gap[0]).toEqual({ t: "Nobody had tried.", b: true });
  expect(findingsOf(out)).toHaveLength(2);
  expect(wordCount(out)).toBeLessThanOrEqual(LIMITS.totalWords);
});

test("where the line's last sentence holds the marked gap, the line is left whole", () => {
  const gap = [{ t: "It is an old rule. " }, { t: "Nobody had tested it.", b: true }];
  const out = fitted({ ...base, gap, sections: [{ id: "findings", kind: "findings", items: [text(`${many(110)}.`), text(`${many(90)}.`)] }] });
  expect(out.gap).toEqual(gap);
});

test("a picture's caption doesn't take a fresh draft past its words, and a page somebody has typed in is left as it is", () => {
  const { material, doc } = drafted("costume");
  const ai = aiVersionOf(doc, material);
  const put = (d: ExhbtDoc) => withWorkVisual(d, { fileId: "f1", kind: "other", alt: "The finished costume on the second night.", caption: "The finished costume, wet through on the second night in June.", picked: { from: "evaluation.docx", shareOk: false } }).doc;
  expect(wordCount(put(doc))).toBeGreaterThan(LIMITS.totalWords);
  // As the figure route does it (app/api/exhbts/[id]/figure/route.ts).
  expect(asDrafted(doc, ai)).toBe(true);
  const out = fitted(put(doc));
  expect(wordCount(out)).toBeLessThanOrEqual(LIMITS.totalWords);
  expect(section(out, "image")!.caption.map((r) => r.t).join("")).toContain("wet through");
  // The kept AI version follows, so a new draft isn't offered its own longer words as something to go back to.
  expect(asDrafted(out, { ...ai, blocks: blocksOf(out) })).toBe(true);
  // One word typed, in any part the AI wrote, and it is the person's page.
  for (const typed of [{ ...doc, title: `${doc.title} ` }, { ...doc, skills: doc.skills.slice(1) }, { ...doc, flow: doc.flow.slice(1) }, { ...doc, gap: text("Mine.") }]) expect(asDrafted(typed, ai)).toBe(false);
  expect(asDrafted(doc, null)).toBe(false);
});
