import "../lib/graphs/forms/all";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { lookName, namedFirst } from "../components/exhbt-editor/figures/graph/edit";
import { graphSteps } from "../lib/graph-maker/steps";
import { swapPair } from "../lib/graph-recipe";
import type { Recipe } from "../lib/graphs/recipe";
import { eyeFor, ROAD_PLANS } from "./graph-roads";

// The sheet names the two pictures of a pair and the student picks one. With a newer form in the pair the picked one used to be named first, so the name a
// person pressed jumped to the other place and the control under their finger, or a screen reader's cursor, was left unpicked under the other's name. Each
// name keeps its place now (namedFirst, components/exhbt-editor/figures/graph/edit.ts). No page is opened; e2e/editor-graph-mended.spec.ts presses it on one.

const FIXTURES = join(__dirname, "fixtures/graphs");
type Kept = Record<"every" | "plain", { recipe: Recipe } | null>;

test("the pair the engine makes for the gym is named in one order whichever picture is on show", async () => {
  const dir = join(FIXTURES, "roads", "gym-members-staying"), steps = graphSteps();
  await steps.paper(readdirSync(dir).map((f) => ({ name: f, bytes: new Uint8Array(readFileSync(join(dir, f))) })));
  const made = await steps.pictures(ROAD_PLANS["gym-members-staying"]!);
  if (!("shown" in made)) throw new Error(JSON.stringify(made));
  const took = steps.choose(eyeFor("B", made.shown.length));
  if (!("graph" in took)) throw new Error(took.cant);
  const shown = took.graph.recipe as Recipe, other = took.graph.other as Recipe;
  expect([lookName(shown), lookName(other)]).toEqual(["Who was left", "A dot for each"]);
  // The fuller picture is named first while it is on show, and still first once the other is.
  expect(namedFirst(shown, other)).toBe(true);
  const swapped = swapPair({ recipe: shown, other, ask: took.graph.ask });
  expect(namedFirst(swapped.recipe as Recipe, swapped.other as Recipe)).toBe(false);
});

test("of any two different graphs exactly one is named first, so a swap never moves a name", () => {
  const all = readdirSync(join(FIXTURES, "kept")).filter((f) => f.endsWith(".json")).flatMap((f) => {
    const k = JSON.parse(readFileSync(join(FIXTURES, "kept", f), "utf8")) as Kept;
    return [k.every?.recipe, k.plain?.recipe].filter((r): r is Recipe => !!r);
  });
  expect(all.length).toBeGreaterThan(20);
  let pairs = 0;
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      if (JSON.stringify(all[i]) === JSON.stringify(all[j])) continue;
      pairs++;
      expect(namedFirst(all[i]!, all[j]!), `${i} and ${j}`).toBe(!namedFirst(all[j]!, all[i]!));
    }
  expect(pairs).toBeGreaterThan(100);
});

test("a fuller picture comes before the one drawn as the plan asked, and two of one sort go by name", () => {
  const r = (form: string, more: object = {}) => ({ form, ...more }) as unknown as Recipe;
  expect(namedFirst(r("stay"), r("asked", { set: { shape: "dots" } }))).toBe(true);
  expect(namedFirst(r("asked", { set: { shape: "dots" } }), r("stay"))).toBe(false);
  // "From start to finish" before "Who was left".
  expect(namedFirst(r("spans"), r("stay"))).toBe(true);
  expect(namedFirst(r("stay"), r("spans"))).toBe(false);
});
