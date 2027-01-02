import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { checkGraph } from "../lib/graph-check";
import { graphSteps } from "../lib/graph-maker/steps";
import { printed } from "../lib/graphs/eye";
import { eyeFor, ROAD_PLANS } from "./graph-roads";
import { filesOf, FIXTURES } from "./graphs";

// A line that Haiku calls untrue is taken off the picture, and the picture may then make the same claim in other words
// that Haiku was never shown (asLookedAt, lib/graph-maker/steps.ts). Every line of every picture of eleven projects is called untrue
// here, one at a time.

const round = (g: Checked) => {
  const p = printed(g);
  return [...p.over, ...p.under, ...p.behind].flatMap((s) => s.split(/(?<=[.!?])\s+/));
};

/** What each of these came back as before: the claim as it was called untrue, and the new words for it. */
const CAME_BACK: [road: string, said: string, back: RegExp][] = [
  ["knee-angle-agreement", "One line per pair.", /42 (?:pairs|readings), one line each/],
  ["cafe-profit-bridge", "Each stroke is £500 of profit.", /Each stroke is £500, pointing/],
  ["extension-programme", "Thin lines were the plan, dashes what happened.", /The thin line is the plan/],
  ["union-election-odds", "Times the odds, and the range, 95% sure.", /The dot is how many times the odds/],
  ["soil-texture", "Nearer a corner means more of it.", /The nearer a corner, the more/],
];

for (const [road, plan] of Object.entries(ROAD_PLANS)) {
  test(`with a line taken off, nothing is said that wasn't looked at: ${road}`, async () => {
    test.setTimeout(90_000);
    const steps = graphSteps();
    await steps.paper(filesOf(road, join(FIXTURES, "roads")));
    const made = await steps.pictures(plan);
    if (!("shown" in made)) throw new Error("no pictures");
    let taken = 0;
    for (const { letter, g } of made.shown) {
      const was = printed(g), said = round(g);
      for (const untrue of new Set([...was.over, ...was.under, ...was.behind, ...said])) {
        const answer = eyeFor(letter, made.shown.length);
        for (const p of answer.look.pictures) Object.assign(p, p.letter === letter ? { untrue: [{ said: untrue, source: "something else" }] } : { shows: "no" });
        const came = steps.choose(answer);
        if ("cant" in came) continue;
        taken++;
        const { recipe, rows, ask } = came.graph, now = { recipe, data: rows } as Checked, kept = checkGraph(recipe, rows, { quotes: ask.quotes, strict: true });
        expect(round(now).filter((s) => !said.includes(s)), untrue).toEqual([]);
        expect(round(now), untrue).not.toContain(untrue);
        expect(printed(now).title).toBe(was.title);
        expect(kept.ok ? "" : kept.why, "the server takes it").toBe("");
        for (const [at, claim, back] of CAME_BACK) if (at === road && untrue === claim) expect(round(now).join(" ")).not.toMatch(back);
      }
    }
    expect(taken, "a line can go and the graph stays").toBeGreaterThan(0);
    for (const [at, claim] of CAME_BACK) if (at === road) expect(made.shown.flatMap(({ g }) => [...round(g), ...printed(g).over]), "the claim is still one the picture makes").toContain(claim);
  });
}
