import "../lib/graphs/forms/all";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { z } from "zod/v4";
import { EYE_RULES, eyeMessage, EyeSchema } from "../lib/graph-eye";
import { planOf } from "../lib/graphs";
import * as engine from "../lib/graphs/eye";
import { ROAD_PLANS } from "./graph-roads";
import { filesOf, FIXTURES } from "./graphs";

// The server asks about the pictures without loading the engine that drew them (its readers of PDFs and Word files alone
// are more than the site has room for), so lib/graph-eye.ts holds the engine's own question again. These hold the two together.

test("the rules and the answer's shape are the engine's, letter for letter", () => {
  expect(EYE_RULES).toBe(engine.EYE_RULES);
  // The app reads zod by its other name, so the two shapes are compared as what is sent.
  expect(z.toJSONSchema(EyeSchema)).toEqual(z.toJSONSchema(engine.EyeSchema as unknown as typeof EyeSchema));
});

test("the message about a project's pictures is the engine's, part for part", async () => {
  test.setTimeout(120_000);
  for (const [name, plan] of Object.entries(ROAD_PLANS)) {
    const { paper } = await planOf(filesOf(name, join(FIXTURES, "roads"))), list = engine.candidates(paper.m, paper, plan, await engine.askedGraph(paper.m, paper, plan));
    expect(list.length, name).toBeGreaterThan(1);
    const { parts } = engine.eyeAsk(plan, paper, list), last = parts.at(-1)!;
    const ours = eyeMessage({ finding: plan.finding, proof: plan.proof, pictures: list.map(({ letter, g }) => ({ letter, words: engine.printed(g) })), paper: "text" in last ? last.text : "" });
    expect(ours, name).toEqual(parts);
  }
});
