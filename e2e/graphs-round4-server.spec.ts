import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { drawGraph } from "../components/graphs/drawn";
import { chartIssues } from "../lib/exhbt/charts";
import { checkGraph } from "../lib/graph-check";
import { choose, readAll, settle, type Settled } from "../lib/graphs";
import type { Pick } from "../lib/graphs/recipe";
import { recheck } from "../lib/graphs/recheck";
import { DEFAULT_THEME } from "../lib/portfolio-themes";
import { FIXTURES, is } from "./graphs";

// What the server does with the graphs of round four's made-up projects: keeps them with every number settled by
// their rows, and refuses one whose dark group, total or steps were changed on the way (lib/graphs/recheck.ts).
// No page is opened. What the engine makes of the projects is e2e/graphs-round4-{read,say,join}.spec.ts.

type Case = { id: string; report: string; files: [string, string][]; answer: Pick };
const NONE: Pick = { form: "marks", table: "T1", x: "", y: [], by: "", mark: "", also: [], title: "", note: "", line: "", tested: "", names: [] };
const load = async (files: [string, string][]) => settle(await readAll(files.map(([name, s]) => ({ name, bytes: new TextEncoder().encode(s) }))));

/** Each project, read, with the answer a careful reader would give. */
async function* projects(): AsyncGenerator<[string, Settled, Pick]> {
  for (const f of ["cases6", "cases7", "cases8"])
    for (const c of JSON.parse(readFileSync(join(FIXTURES, `${f}.json`), "utf8")) as Case[]) {
      const m = await load([...c.files, ["report.md", c.report]]);
      // "<61" is the stated number that starts with 61.
      const id = (q: string) => (q.startsWith("<") ? m.ids(m.said.find((s) => s.text.startsWith(q.slice(1)))!) : q);
      yield [c.id, m, { ...NONE, ...c.answer, y: c.answer.y.map(id), mark: id(c.answer.mark) }];
    }
  const answers = JSON.parse(readFileSync(join(FIXTURES, "ten/answers.json"), "utf8")) as Record<string, Pick>;
  for (const [id, q] of Object.entries(answers)) {
    const at = join(FIXTURES, "ten", id);
    yield [id, await load(readdirSync(at).map((f) => [f, readFileSync(join(at, f), "utf8")])), { ...NONE, ...q }];
  }
}
const refused = (g: Checked, change: (q: Checked) => void) => {
  const q = structuredClone(g);
  change(q);
  const c = checkGraph(q.recipe, q.data);
  return c.ok ? "" : c.why;
};

test("every project's graph is kept with nothing left unread, and has a chart that could be published", async () => {
  test.setTimeout(120_000);
  const seen = { graphs: 0, strong: 0, holds: 0 };
  for await (const [id, m, q] of projects()) {
    for (const [who, o] of [["the answer", choose(m, q)], ["code alone", choose(m)]] as const) {
      const g = o.graph;
      if (!g) continue;
      seen.graphs++;
      const r = recheck(g.recipe, g.data), k = checkGraph(g.recipe, g.data);
      is(`${id}, ${who}: its rows settle every number`, r.ok && (!r.unread.length || g.recipe.form === "few"), JSON.stringify(r).slice(0, 300));
      is(`${id}, ${who}: it is kept`, k.ok, k.ok ? "" : k.why);
      if (!k.ok) continue;
      is(`${id}, ${who}: its chart could be published`, chartIssues(k.chart, "chart").length === 0, JSON.stringify(k.chart));
      const table = drawGraph(k.recipe, k.rows, DEFAULT_THEME)!.html.split('class="gx-sr"')[1]!.replace(/<[^>]+>/g, " ");
      is(`${id}, ${who}: no code word is printed`, !/undefined|NaN|\bF\d+\b/.test(`${JSON.stringify(k.chart)} ${table}`));
      if (g.recipe.strong) {
        seen.strong++;
        is(`${id}, ${who}: a dark group nobody is in is refused`, /Nothing in the graph is called/.test(refused(g, (x) => (x.recipe.strong = "Nobody"))) || !g.recipe.by);
      }
      if (g.recipe.holds) {
        seen.holds++;
        is(`${id}, ${who}: a bigger total is refused`, /nothing with it gives that number/.test(refused(g, (x) => (x.recipe.holds = x.recipe.holds!.replace(/^[\d,]+/, "9,412")))));
        is(`${id}, ${who}: a total no bigger than its rows is refused`, !!refused(g, (x) => (x.recipe.holds = x.recipe.holds!.replace(/^[\d,]+/, "1"))));
      }
    }
  }
  expect(seen.graphs).toBeGreaterThan(90);
  expect(seen.strong).toBeGreaterThan(3);
  expect(seen.holds).toBeGreaterThan(1);
});

test("steps that aren't even keep their places, and a moved one is refused", async () => {
  const m = await load([
    ["pain.csv", "When,Pain score\nBaseline,7.1\n6 weeks,4.2\n6 months,2.9\n"],
    ["report.md", "# Knee pain after a walking plan\n\nPain fell most in the first six weeks.\n"],
  ]);
  const g = choose(m, { ...NONE, form: "time", x: "When", y: ["Pain score"], title: "Pain fell most in the first six weeks" }).graph!, when = g.data!.cols.find((c) => c.at)!;
  expect(when.levels).toEqual(["Baseline", "6 weeks", "6 months"]);
  expect(when.at![0]).toBe(0);
  // Six months is much further off than six weeks, and the axis has to show it.
  expect(when.at![2]! / when.at![1]!).toBeGreaterThan(4);
  expect(refused(g, () => {})).toBe("");
  const moved = (at: number[] | undefined, levels?: string[]) => refused(g, (x) => Object.assign(x.data!.cols.find((c) => c.at)!, { at }, levels && { levels }));
  for (const at of [[0, 183, 42], [1, 42, 183], [0, 42], [0, 42, 42], [0, 42, 183, 200]]) expect(moved(at), String(at)).toContain("where each step stands");
  // Left out, the steps are even, as they were before this field.
  expect(moved(undefined)).toBe("");
});
