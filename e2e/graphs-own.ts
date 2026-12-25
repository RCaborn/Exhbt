import type { Checked } from "../components/graphs/draw";
import { numbers } from "../components/graphs/numbers";
import { chartIssues } from "../lib/exhbt/charts";
import { checkGraph } from "../lib/graph-check";
import "../lib/graphs/forms/all";

/**
 * What the site does with a graph in a form that is a module of its own (lib/graphs/forms): the server keeps it as it was made, with a
 * plain chart the app can print and the table behind "See the numbers", and refuses it once one of its numbers is another.
 * Every graph of the engine's own form tests goes through this (cases/forms-kit.ts).
 */
export function kept(say: (what: string, ok: boolean, more?: string) => void, g: Checked): void {
  const stored = JSON.parse(JSON.stringify(g)) as Checked, c = checkGraph(stored.recipe, stored.data);
  say("server keeps it", c.ok, c.ok ? "" : `${c.why} ${JSON.stringify(g.recipe.facts)} ${JSON.stringify(g.recipe.stated)}`);
  if (!c.ok) return;
  const wrong = chartIssues(c.chart, "chart");
  say("plain chart is one the app can print", !wrong.length, JSON.stringify([wrong, c.chart]));
  const t = numbers({ recipe: c.recipe, data: c.rows }), rows = t.match(/<tr>/g)?.length ?? 0;
  say("table behind the press has its rows and no holes", rows > 1 && !/NaN|undefined|\[object/.test(t), t.slice(0, 400));
  if (process.env.E2E_SETS) { // TEMP-FUZZ
    const set = stored.recipe.set ?? {}, slow: string[] = [];
    for (const k of Object.keys(set)) for (const v of [1e12, -1e12, 1e-9, 0, "", []]) {
      console.log("SETTING", stored.recipe.form, k, String(v));
      const t = performance.now(); checkGraph({ ...stored.recipe, set: { ...set, [k]: v } }, stored.data);
      if (performance.now() - t > 8000) slow.push(`${stored.recipe.form} ${k}=${v}`);
    }
    say("no setting is slow", !slow.length, slow.join(", "));
  } // END-FUZZ
  const [f] = stored.recipe.facts;
  if (f) {
    const other = checkGraph({ ...stored.recipe, facts: stored.recipe.facts.map((q) => (q === f ? { ...q, value: q.value * 2 + 7 } : q)) }, stored.data), said = checkGraph({ ...stored.recipe, facts: stored.recipe.facts.map((q) => (q === f ? { ...q, text: "98,765" } : q)) }, stored.data);
    say("server refuses it with another number", !other.ok && !said.ok);
  }
}
