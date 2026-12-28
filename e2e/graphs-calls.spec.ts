import "../lib/graphs/forms/all";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { graphSteps } from "../lib/graph-maker/steps";
import { fitEye, fitReason } from "../lib/graph-wire";
import { planOf } from "../lib/graphs";
import { ASKED_RULES, askedAgain } from "../lib/graphs/asked";
import * as engine from "../lib/graphs/eye";
import { EYE_RULES, eyeMessage, printedOn } from "../lib/graphs/eye-ask";
import { BESIDE, besideMain, MAIN_RULES } from "../lib/graphs/main-ask";
import { eyeFor, ROAD_PLANS } from "./graph-roads";
import { filesOf, FIXTURES } from "./graphs";
import { on } from "./graphs-stores";

// The server asks about the pictures without loading the engine that drew them (its readers of PDFs and Word files alone
// are more than the site has room for). The engine keeps the question in a file that loads nothing but zod, and the site reads that one.

/* Server-only, a marker graphs-stores.ts answers as it loads, so this comes after it. */
on("memory");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { graphRequest, limitsOf } = require("../lib/ai/graph-plan") as typeof import("../lib/ai/graph-plan");

const ROOT = join(__dirname, "..");
type Part = { type: string; text?: string; source?: { data: string } };
/** What one call sends: its rules, and its one message in parts, with each picture as the letter its PNG stands for here. */
const sentBy = (r: ReturnType<typeof graphRequest>) => ({ rules: r.system, parts: (r.messages[0]!.content as Part[]).map((p) => (p.type === "text" ? { text: p.text } : { picture: p.source!.data })) });

test("a title is worth a shorter wait than the graph under it", () => {
  const words = { title: "West was quickest", over: [], on: [], under: [], behind: [] }, pictures = [{ letter: "A", words }], paper = "<write_up>\nWest was quickest.\n</write_up>", pngs = {};
  const [plan, look, title, pick] = [
    limitsOf({ step: "plan", material: "" }), limitsOf({ step: "eye", asks: "look", question: { finding: "West", proof: "", pictures, paper }, pngs }),
    limitsOf({ step: "title", question: { pictures, paper }, pngs }), limitsOf({ step: "pick", question: { pictures, paper }, pngs }),
  ].map((l) => l.timeout) as [number, number, number, number];
  expect([look, pick]).toEqual([plan, title]);
  expect(2 * title).toBeLessThan(plan);
});

test("the questions about the pictures and their titles have one copy each, and they load nothing but zod and the plain limits", () => {
  expect(existsSync(join(ROOT, "lib/graph-eye.ts"))).toBe(false);
  const loads = (f: string) => [...readFileSync(join(ROOT, f), "utf8").matchAll(/^import (type )?[^;]*? from "([^"]+)";/gm)].filter((m) => !m[1]).map((m) => m[2]);
  expect([loads("lib/graphs/eye-ask.ts"), loads("lib/graphs/main-ask.ts"), loads("lib/graphs/title-ask.ts"), loads("lib/graphs/limits.ts")]).toEqual([["zod"], ["zod", "./eye-ask"], ["zod", "./eye-ask", "./limits"], []]);
  // Both sides of the call take it from there, and the server's side never from the file that draws.
  for (const f of ["lib/ai/graph-plan.ts", "lib/graph-wire.ts", "lib/ai/graph-stand-in.ts"]) {
    const src = readFileSync(join(ROOT, f), "utf8");
    expect(src, f).toMatch(/from "(?:@\/lib|\.)\/graphs\/eye-ask"/);
    expect(src, f).not.toMatch(/graphs\/eye"/);
  }
});

test("what the site sends about a project's pictures is the engine's message, part for part", async () => {
  test.setTimeout(120_000);
  for (const [name, plan] of Object.entries(ROAD_PLANS)) {
    const { paper } = await planOf(filesOf(name, join(FIXTURES, "roads"))), list = engine.candidates(paper.m, paper, plan, await engine.askedGraph(paper.m, paper, plan));
    expect(list.length, name).toBeGreaterThan(1);
    const { parts } = engine.eyeAsk(plan, paper, list), last = parts.at(-1)!;
    const ours = eyeMessage({ finding: plan.finding, proof: plan.proof, pictures: list.map(({ letter, g }) => ({ letter, words: engine.printed(g) })), paper: "text" in last ? last.text : "" });
    expect(ours, name).toEqual(parts);
  }
});

test("one look is two calls: the look hears the finding and the check never does", async () => {
  test.setTimeout(120_000);
  // One whose table is typed out, and one with a long file, which goes as a card with the facts code worked out of it.
  for (const [name, table] of [["drinking-fountains", "<small_tables>"], ["gym-members-staying", "<long_files>"]] as const) {
    const plan = ROAD_PLANS[name]!, steps = graphSteps();
    await steps.paper(filesOf(name, join(FIXTURES, "roads")));
    const made = await steps.pictures(plan);
    if (!("shown" in made)) throw new Error("nothing was drawn");
    const question = fitEye(made.question)!, pngs = Object.fromEntries(question.pictures.map((p) => [p.letter, p.letter]));
    const [look, main] = (["look", "main"] as const).map((asks) => sentBy(graphRequest({ step: "eye", asks, question, pngs })));
    expect(look).toEqual({ rules: EYE_RULES, parts: eyeMessage(question) });
    expect(question.paper).toContain(table);

    const writeUp = question.paper.slice(0, question.paper.indexOf("</write_up>") + "</write_up>".length);
    expect(main).toEqual({
      rules: MAIN_RULES,
      parts: [{ text: writeUp }, ...question.pictures.flatMap(({ letter, words }) => [{ text: `Picture ${letter}` }, { picture: letter }, { text: printedOn(letter, words) }])],
    });
    // The title is printed on the picture, and a plan's finding may say the same. What it was to prove is nowhere.
    const said = JSON.stringify(main);
    for (const no of [plan.proof, "<finding>", "<proof>", "<small_tables>", "<long_files>", "<pictures>", "Table T1"]) expect(said, no).not.toContain(no);
    expect(JSON.stringify(look)).toContain(plan.proof);
  }
});

test("what the project found goes back to Haiku whole, however much a picture lacks, and is known for what it is", async () => {
  const { main } = eyeFor("A", 1), lacks = ["waiting time in minutes, average for each clinic", "all nine clinics by name", "before the change", "after the change", "the target of 30 minutes", "the two clinics that got slower", "patients seen in a day", "the week it began"];
  const answer = {
    ...main,
    result: "Across the nine clinics the average wait fell from 48.2 to 31.7 minutes once people could book online, and it fell most at the two that had been slowest, although one small clinic kept its old wait and another got slower by four minutes.",
    pictures: [{ letter: "A", holds: [], lacks, shows: "piece" as const }],
    better: "Two dots for each of the nine clinics, before and after, on one scale in minutes with a line at the target, and the two that got slower picked out",
  };
  const reason = besideMain(answer, "A");
  // The longest of 279 made from real answers was 646 characters.
  expect(reason.length).toBeGreaterThan(750);
  expect(fitReason(reason)).toBe(reason);
  const { system, messages } = graphRequest({ step: "again", material: "x", before: { answer: "{}", reason: fitReason(reason) } });
  expect(system).toBe(ASKED_RULES);
  expect(messages[2]!.content).toBe(askedAgain(reason));
  expect(messages[2]!.content).toMatch(new RegExp(`^${BESIDE}`));
  expect(messages[2]!.content).not.toContain("gave no graph");
});
