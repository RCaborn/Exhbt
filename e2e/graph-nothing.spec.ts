import "../lib/graphs/forms/all";
import { expect, test } from "@playwright/test";
import { graphsFrom } from "../components/exhbt-editor/figures/graph/from-files";
import { checkGraph } from "../lib/graph-check";
import type { PlotData, Recipe } from "../lib/graphs/recipe";

// The form "nothing" is the engine's way of saying that two groups don't clearly differ, or that two measures don't go together. The server's check used to
// take the form on trust, so a graph whose title has no number could be sent again as "nothing" and say that of rows that plainly differ. Now the rows are asked.

const bytes = (s: string) => new TextEncoder().encode(s);
const wobble = (i: number) => ((i * 37) % 23) - 11;
const csv = (gap: number) => `${["Shop,Group,Takings", ...Array.from({ length: 60 }, (_, i) => `S${i + 1},${i % 2 ? "With the card" : "Before the card"},${400 + wobble(i) * 6 + (i % 2 ? gap : 0)}`)].join("\n")}\n`;
const cloud = (slope: number) => `${["Shop,Footfall,Takings", ...Array.from({ length: 60 }, (_, i) => `S${i + 1},${100 + ((i * 53) % 97)},${400 + wobble(i) * 6 + slope * ((i * 53) % 97)}`)].join("\n")}\n`;
const from = async (name: string, text: string) => (await graphsFrom([{ name, bytes: bytes(text) }])).choices.map((c) => ({ recipe: c.recipe, rows: c.rows }));
const as = (g: { recipe: Recipe; rows?: PlotData }, over: Partial<Recipe>) => checkGraph({ ...g.recipe, ...over }, g.rows);
const DIFFER = "The rows do differ, so the graph can't say nothing changed.";

test("groups that plainly differ can't be sent again as a graph of no difference", async () => {
  const apart = (await from("takings.csv", csv(120))).find((g) => g.recipe.form === "marks" && g.recipe.by && !g.recipe.x && !g.recipe.small);
  expect(apart, "the engine draws the two groups as marks").toBeTruthy();
  expect(as(apart!, {})).toMatchObject({ ok: true });
  // The same graph under a title with no number in it, and the form that says nothing changed.
  expect(as(apart!, { title: "The card made no difference to takings" })).toMatchObject({ ok: true });
  expect(as(apart!, { form: "nothing", title: "The card made no difference to takings" })).toEqual({ ok: false, why: DIFFER });
  expect(as(apart!, { form: "nothing" })).toEqual({ ok: false, why: DIFFER });
});

test("groups the scatter could make are still a graph of no difference, the engine's own and one renamed", async () => {
  const all = await from("takings.csv", csv(2)), own = all.find((g) => g.recipe.form === "nothing"), marks = all.find((g) => g.recipe.form === "marks" && g.recipe.by && !g.recipe.x && !g.recipe.small);
  expect(own ?? marks, all.map((g) => g.recipe.form).join(" ")).toBeTruthy();
  if (own) expect(as(own, {})).toMatchObject({ ok: true });
  if (marks) expect(as(marks, { form: "nothing", title: "The card made no clear difference to takings" })).toMatchObject({ ok: true });
});

test("two measures that go together can't be sent as a graph of nothing either, and two that don't still can", async () => {
  const tied = (await from("footfall.csv", cloud(3))).find((g) => g.recipe.form === "cloud" && g.recipe.x);
  expect(tied, "the engine draws the two measures as a cloud").toBeTruthy();
  expect(as(tied!, {})).toMatchObject({ ok: true });
  expect(as(tied!, { form: "nothing", title: "Footfall had nothing to do with takings" })).toEqual({ ok: false, why: DIFFER });
  const loose = await from("footfall.csv", cloud(0)), free = loose.find((g) => g.recipe.x && (g.recipe.form === "nothing" || g.recipe.form === "cloud"));
  if (free) expect(as(free, { form: "nothing", title: "Footfall had nothing to do with takings" })).toMatchObject({ ok: true });
});

test("among three groups the two the marked gap is between are asked, so one far group can't hide behind two alike", async () => {
  const G = ["Before", "After", "With the card"];
  const three = (card: number, after = 0) => `${["Shop,Group,Takings", ...Array.from({ length: 90 }, (_, i) => `S${i + 1},${G[i % 3]},${400 + wobble(i) * 6 + (i % 3 === 2 ? card : i % 3 === 1 ? after : 0)}`)].join("\n")}\n`;
  const marks = async (text: string) => (await from("takings.csv", text)).find((g) => g.recipe.form === "marks" && g.recipe.by && !g.recipe.x && !g.recipe.small);
  // Before and After alike, and "With the card" 900 higher: the graph marks the gap between Before and With the card.
  const far = await marks(three(900));
  expect(far, "the engine draws the three groups as marks").toBeTruthy();
  const gap = far!.recipe.facts.find((f) => f.id === far!.recipe.mark)!;
  expect(gap.parts?.map((id) => far!.recipe.facts.find((f) => f.id === id)?.where)).toEqual(["Group = Before", "Group = With the card"]);
  expect(as(far!, {})).toMatchObject({ ok: true });
  expect(as(far!, { form: "nothing", title: "The card made no difference to takings" })).toEqual({ ok: false, why: DIFFER });
  // All three alike: the marked pair doesn't differ, and the graph may say so.
  const alike = await marks(three(3));
  expect(alike).toBeTruthy();
  expect(as(alike!, { form: "nothing", title: "The card made no clear difference to takings" })).toMatchObject({ ok: true });
  // Every pair apart was refused before, and still is.
  const all = await marks(three(900, 200));
  expect(as(all!, { form: "nothing", title: "The card made no difference to takings" })).toEqual({ ok: false, why: DIFFER });
});
