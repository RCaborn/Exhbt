import "../lib/graphs/forms/all";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { planOf } from "../lib/graphs";
import * as engine from "../lib/graphs/eye";
import { eyeMessage } from "../lib/graphs/eye-ask";
import { ROAD_PLANS } from "./graph-roads";
import { filesOf, FIXTURES } from "./graphs";

// The server asks about the pictures without loading the engine that drew them (its readers of PDFs and Word files alone
// are more than the site has room for). The engine keeps the question in a file that loads nothing but zod, and the site reads that one.

const ROOT = join(__dirname, "..");

test("the question about the pictures has one copy, and it loads nothing but zod", () => {
  expect(existsSync(join(ROOT, "lib/graph-eye.ts"))).toBe(false);
  const loads = [...readFileSync(join(ROOT, "lib/graphs/eye-ask.ts"), "utf8").matchAll(/^import (type )?[^;]*? from "([^"]+)";/gm)].filter((m) => !m[1]).map((m) => m[2]);
  expect(loads).toEqual(["zod"]);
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
