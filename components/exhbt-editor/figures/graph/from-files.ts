import { byCode, FOUND_ASK, readAll, settle, TITLE_ASK, type Outcome } from "@/lib/graphs";
import { colOf, compose, type View } from "@/lib/graphs/choose";
import type { InFile } from "@/lib/graphs/read";
import { isForm, type PlotData, type Recipe } from "@/lib/graphs/recipe";
import { lessOf, refigured, rowsOf, type GraphSection } from "./edit";
import { checkGraph } from "@/lib/graph-check";

/*
 * Graphs from a file the person has just chosen, or a sentence they have just typed, made in the browser with no AI
 * (decision 0046). Loaded only when one is: it brings the whole reader with it.
 */

export type Choice = { id: string; name: string; recipe: Recipe; rows?: PlotData };
export type Found = { choices: Choice[]; /** What to ask next, when nothing could be drawn. */ question: string | null };

/** The most a person is asked to choose from. */
export const CHOICES = 3;

/**
 * The same graph with the rows of another file, where it has the same columns: the words stay, and every number in them is
 * worked out again. Null when the file hasn't got them, or the words no longer hold.
 */
function same(m: ReturnType<typeof settle>, s: GraphSection): Choice | null {
  const r = s.recipe, was = rowsOf(r), form = r?.form, small = r?.small;
  // A form that is a module of its own (lib/graphs/forms) isn't set out by compose(), and neither are two sides.
  if (!r || !was || form === "few" || !isForm(form) || small === "sides") return null;
  const need = [r.x, r.by, ...r.y].filter((n): n is string => !!n);
  for (const t of m.tables) {
    if (!need.every((n) => colOf(t, n))) continue;
    const view: View = { form, table: t.id, ...(r.x ? { x: r.x } : {}), y: r.y, ...(r.by ? { by: r.by } : {}), only: [], score: 0, ...(small ? { small } : {}) };
    const g = compose(m, view, { origin: "person", ids: m.ids });
    if (!g.data) continue;
    const extra = Object.fromEntries((["thin", "clamp", "notes"] as const).flatMap((k) => (g.recipe[k] ? [[k, g.recipe[k]]] : [])));
    const recipe = { ...refigured(lessOf(r, ["data", "thin", "clamp", "notes", "only", "holds", "gap"]), was, g.data), ...extra, table: g.recipe.table, from: g.recipe.from };
    if (checkGraph(recipe, g.data).ok) return { id: "same", name: "The same graph", recipe, rows: g.data };
  }
  return null;
}

/** Up to three graphs these files or words can give, the same one as `like` first where they can give that. */
export async function graphsFrom(files: InFile[], like?: GraphSection): Promise<Found> {
  const m = settle(await readAll(files)), first = like && same(m, like), out: Outcome = byCode(m);
  const all = [...(first ? [first] : []), ...[out.graph, ...(out.options ?? [])].flatMap((g, i) => (g ? [{ id: `new-${i}`, name: "", recipe: { ...g.recipe, data: undefined } as Recipe, ...(g.data ? { rows: g.data } : {}) }] : []))];
  const seen = new Set<string>(), choices = all.filter((c) => {
    const key = JSON.stringify([c.recipe.form, c.recipe.small, c.recipe.x, c.recipe.y, c.recipe.by]);
    if (seen.has(key) || !checkGraph(c.recipe, c.rows).ok) return false;
    seen.add(key);
    return true;
  }).slice(0, CHOICES);
  // A graph is on offer, so what it is called can be typed once it is chosen.
  return { choices, question: choices.length ? null : (out.questions.find((q) => q !== TITLE_ASK) ?? FOUND_ASK) };
}
