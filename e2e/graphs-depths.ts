import "../lib/graphs/forms/all";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Checked } from "../components/graphs/draw";
import { sketch } from "../components/graphs/draw/sketch";
import type { SectionOf } from "../lib/exhbt/blocks";
import { twinOf } from "../lib/graph-twin";
import { STAGED } from "./fixtures/graphs/cases/where";

/** The finished graphs the engine keeps for "How it was done". Some of them can be asked whether luck would do it. */
export const staged = JSON.parse(gunzipSync(readFileSync(STAGED)).toString()) as Record<string, Checked>;
export const withLuck = Object.entries(staged).filter(([, g]) => g.recipe.luck?.shown);

/** Two groups dealt into each other, pairs whose differences change sign, and two measures of the same things. */
export const GROUPS = "206-every*", PAIRS = "332-every*", POINTS = "326-every*";

/** One of them as a project stores it. `apart` is the student's yes, that every row stands by itself. */
export function stagedSection(id: string, apart?: true): SectionOf<"graph"> {
  const { recipe: made, data } = staged[id]!, recipe = made.luck ? { ...made, luck: { ...made.luck, apart } } : made;
  return { id: "graph", kind: "graph", chart: twinOf(recipe, data), recipe: { ...recipe, sketch: sketch({ recipe, data }) ?? undefined, ...(data ? { data: { in: data } } : {}) } };
}
