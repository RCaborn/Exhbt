import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { checkGraph } from "../lib/graph-check";
import { graphSteps, type ToKeep } from "../lib/graph-maker/steps";
import { printed } from "../lib/graphs/eye";
import { besideMain, type MainAnswer } from "../lib/graphs/main-ask";
import { eyeFor, ROAD_PLANS } from "./graph-roads";
import { filesOf, FIXTURES } from "./graphs";

// What the browser's steps make of Haiku's two answers about a plan's pictures (decision 0046): which one is kept, which one may stand beside it, and
// what still stands when no better plan is to come. The files and the drawings are real, and the answers are written by hand. The road is graphs-planning.spec.ts.

const NAME = "drinking-fountains", PLAN = ROAD_PLANS[NAME]!;
/** Another graph of the same project: three boroughs. */
const OTHERS = [["Tower Hamlets", "28.4"], ["Islington", "22.2"], ["Waltham Forest", "1.8"]].map(([name, v]) => ({ name: name!, values: [v!] }));
/** The project's steps with its pictures drawn: A is the plan as it was asked for, B a map of the same numbers. */
async function drawn() {
  const steps = graphSteps();
  await steps.paper(filesOf(NAME, join(FIXTURES, "roads")));
  const draw = async (title: string, rows = PLAN.rows) => {
    const made = await steps.pictures({ ...PLAN, title, rows });
    if (!("shown" in made)) throw new Error(JSON.stringify(made));
    expect(made.shown.map((s) => `${s.letter} ${s.g.recipe.form}`)).toEqual(["A asked", "B places"]);
  };
  await draw(PLAN.title);
  return { steps, draw };
}
type Tells = [shows: MainAnswer["pictures"][number]["shows"], ...lacks: string[]];
/** Both answers: the look calls every picture right, and the check says this of each. */
const seen = (tells: Record<string, Tells>) => {
  const both = eyeFor("A", 2);
  return { ...both, main: { ...both.main, better: "Every borough on the map", pictures: Object.entries(tells).map(([letter, [shows, ...lacks]]) => ({ letter, holds: [], lacks, shows })) } };
};
const forms = (came: ReturnType<ReturnType<typeof graphSteps>["choose"]>) => {
  if (!("graph" in came)) throw new Error(came.cant);
  return [came.graph.recipe, came.graph.other].map((r) => (r as { form: string } | undefined)?.form);
};
const titleOf = (g: ToKeep) => printed({ recipe: g.recipe, data: g.rows } as Checked).title;

test("only a picture of what the project found is kept, and only another such one stands beside it", async () => {
  const { steps } = await drawn();
  expect(forms(steps.choose(seen({ A: ["main"], B: ["main"] })))).toEqual(["places", "asked"]);
  // The look calls both right each time, and would have kept the map.
  for (const b of [["piece", "every borough"], ["piece"], ["side"]] as Tells[]) expect(forms(steps.choose(seen({ A: ["main"], B: b }))), b.join()).toEqual(["asked", undefined]);
  expect(forms(steps.choose(seen({ A: ["side"], B: ["main"] })))).toEqual(["places", undefined]);
  // One the second reader says nothing of is no picture of the result.
  expect(forms(steps.choose(seen({ A: ["main"] })))).toEqual(["asked", undefined]);
});

test("where neither is one, the reason is the project's own result, what the picture lacks and what a better one would show", async () => {
  const { steps } = await drawn(), answer = seen({ A: ["piece", "every borough", "the average"], B: ["side"] });
  expect(steps.choose(answer)).toEqual({ cant: besideMain(answer.main, "A") });
});

test("an answer from before there was a second reader, or half of one, is no look at the pictures", async () => {
  const { steps } = await drawn(), { look, main } = seen({ A: ["main"], B: ["main"] });
  for (const bad of [look, { look }, { main }, { look, main: null }, { look, main: { ...main, pictures: [{ letter: "A", holds: [], lacks: [], shows: "yes" }] } }, null]) expect(steps.choose(bad)).toEqual({ cant: "The pictures weren't looked at" });
  expect(steps.last(), "and nothing stands on it").toBeNull();
});

test("the last word: a piece that lacks nothing, of the second plan first, and then of the first", async () => {
  const again = "Tower Hamlets had 28.4 drinking fountains for every 100,000 residents", whole: Tells = ["piece"], part: Tells = ["piece", "every borough"];
  for (const [first, second, title] of [
    [whole, whole, again],
    [whole, part, PLAN.title],
    [whole, ["side"], PLAN.title],
    [part, whole, again],
    [part, part, null],
    [["side"], ["side"], null],
  ] as [Tells, Tells, string | null][]) {
    const { steps, draw } = await drawn(), what = `${first} then ${second}`;
    expect("cant" in steps.choose(seen({ A: first, B: ["side"] })), what).toBe(true);
    await draw(again, OTHERS);
    expect("cant" in steps.choose(seen({ A: second, B: ["side"] })), what).toBe(true);
    const g = steps.last();
    expect(g && titleOf(g), what).toBe(title);
    if (!g) continue;
    expect(forms({ graph: g }), "what the check calls beside the matter doesn't stand next to it").toEqual(["asked", undefined]);
    const kept = checkGraph(g.recipe, g.rows, { quotes: g.ask.quotes, strict: true });
    expect(kept.ok ? "" : kept.why).toBe("");
  }
});

test("a graph that both plans drew stands at the last only where neither look turned it away, whatever its title is", async () => {
  const lie = (said: string) => [{ said, source: "nothing of the kind" }];
  for (const title of [PLAN.title, "Inner London had 13.7 drinking fountains for every 100,000 residents, and outer London 4.8"])
    for (const [second, how, stands] of [[["piece"], {}, true], [["side"], {}, false], [["piece", "every borough"], {}, false], [["piece"], { untrue: lie("4.8") }, false], [["piece"], { shows: "no" }, false]] as [Tells, object, boolean][])
      for (const turned of [false, true]) {
        const { steps, draw } = await drawn(), what = JSON.stringify([title, second, how, turned]);
        const good = seen({ A: ["piece"], B: ["side"] }), other = seen({ A: second, B: ["side"] });
        Object.assign(other.look.pictures[0]!, how);
        // The better of the two answers came first, or it came second.
        expect("cant" in steps.choose(turned ? other : good), what).toBe(true);
        await draw(title);
        expect("cant" in steps.choose(turned ? good : other), what).toBe(true);
        expect(steps.last() !== null, what).toBe(stands);
      }
});

test("the last word goes over the first plan's own pictures, though the second plan drew none", async () => {
  const { steps } = await drawn();
  steps.choose(seen({ A: ["piece"], B: ["side"] }));
  expect(await steps.pictures({ ...PLAN, rows: [{ name: "Inner London", values: ["98765"] }] })).toHaveProperty("cant");
  expect(titleOf(steps.last()!)).toBe(PLAN.title);
});

test("a piece that says something untrue doesn't stand at the last either, and nor does one nobody looked at", async () => {
  const { steps } = await drawn();
  expect(steps.last()).toBeNull();
  const { look, main } = seen({ A: ["piece"], B: ["side"] });
  look.pictures[0]!.untrue = [{ said: PLAN.title, source: "9.1 for every 100,000" }];
  steps.choose({ look, main });
  expect(steps.last()).toBeNull();
});
