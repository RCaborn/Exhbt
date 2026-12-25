import { byCode, FOUND_ASK, readAll, settle, smallOnes, TITLE_ASK, type Outcome } from "@/lib/graphs";
import { colOf, compose, type View } from "@/lib/graphs/choose";
import { formOf } from "@/lib/graphs/forms";
import "@/lib/graphs/forms/all";
import type { Offer } from "@/lib/graphs/forms/types";
import { offersOf } from "@/lib/graphs/offers";
import type { InFile } from "@/lib/graphs/read";
import { isForm, type PlotData, type Recipe } from "@/lib/graphs/recipe";
import { lessOf, refigured, rowsOf, type GraphSection } from "./edit";
import { asRead } from "@/lib/graph-as-read";
import { checkGraph } from "@/lib/graph-check";

/*
 * Graphs from a file the person has just chosen, or a sentence they have just typed, made in the browser with no AI
 * (decision 0046). Loaded only when one is: it brings the whole reader with it.
 */

export type Choice = { id: string; name: string; recipe: Recipe; rows?: PlotData };
export type Found = { choices: Choice[]; /** What to ask next, when nothing could be drawn. */ question: string | null; /** What stopped a file being read, in the reader's own words, where nothing could be drawn: a scan, a locked file. */ why?: string };

/** The most a person is asked to choose from. */
export const CHOICES = 3;

/**
 * The same graph with the rows of another file, where it has the same columns: the words stay, and every number in them is
 * worked out again. Null when the file hasn't got them, or the words no longer hold.
 */
function same(m: ReturnType<typeof settle>, s: GraphSection): Choice | null {
  const r = s.recipe, was = rowsOf(r), form = r?.form, small = r?.small;
  // Two sides aren't set out by compose().
  if (r && was && !isForm(r.form)) return sameOwn(m, r, was);
  if (!r || !was || form === "few" || !isForm(form) || small === "sides") return null;
  const need = [r.x, r.by, ...r.y].filter((n): n is string => !!n);
  for (const t of m.tables) {
    if (!need.every((n) => colOf(t, n))) continue;
    const view: View = { form, table: t.id, ...(r.x ? { x: r.x } : {}), y: r.y, ...(r.by ? { by: r.by } : {}), only: [], score: 0, ...(small ? { small } : {}) };
    const g = compose(m, view, { origin: "person", ids: m.ids });
    if (!g.data) continue;
    const extra = Object.fromEntries((["thin", "clamp", "notes"] as const).flatMap((k) => (g.recipe[k] ? [[k, g.recipe[k]]] : [])));
    const recipe = { ...refigured(lessOf(r, ["data", "thin", "clamp", "notes", "only", "holds", "gap", "chance", "unclear"]), was, g.data), ...extra, table: g.recipe.table, from: g.recipe.from };
    if (checkGraph(recipe, g.data).ok) return { id: "same", name: "The same graph", recipe, rows: g.data };
  }
  return null;
}

/** What a newer form makes of a table, under a title of code's own, or null. */
function madeOf(o: Offer, m: ReturnType<typeof settle>, strong: string[] = []): { recipe: Recipe; rows: PlotData } | null {
  try {
    const got = formOf(o.form)!.fromFile(o, { title: "", strong }, m);
    return "g" in got && got.g.data ? { recipe: { ...got.g.recipe, data: undefined } as Recipe, rows: got.g.data } : null;
  } catch {
    return null;
  }
}
const alike = (a: string | undefined, b: string | undefined) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
/**
 * The same for a form that is a module of its own (lib/graphs/forms): the form reads the file itself, and it is the same
 * graph where every part has a column of the same name. The person's words are then worked out from the new rows, and
 * give way to a title of the graph's own where the rows don't bear them out.
 */
function sameOwn(m: ReturnType<typeof settle>, r: Recipe, was: PlotData): Choice | null {
  for (const o of offersOf(m).filter((q) => q.form === r.form)) {
    const got = madeOf(o, m, r.strongs);
    if (!got || !got.recipe.y.every((y) => alike(got.recipe.names[y], r.names[y])) || got.recipe.y.length !== r.y.length || got.rows.cols.map((c) => c.name).join() !== was.cols.map((c) => c.name).join()) continue;
    const kept = lessOf(r, ["data", "thin", "notes", "tested", "chance", "unclear", "note", "noteOn", "set"]), names = new Set(got.rows.cols.flatMap((c) => c.levels ?? []));
    const recipe = refigured({ ...kept, ...(got.recipe.set ? { set: got.recipe.set } : {}), ...(r.strongs ? { strongs: r.strongs.filter((n) => names.has(n)) } : {}), stated: [], table: got.recipe.table, from: got.recipe.from }, was, got.rows);
    if (checkGraph(recipe, got.rows).ok) return { id: "same", name: "The same graph", recipe, rows: got.rows };
    if (checkGraph(got.recipe, got.rows).ok) return { id: "same", name: "The same graph", ...got };
  }
  return null;
}

/** Up to three graphs these files or words can give, the same one as `like` first where they can give that. */
export async function graphsFrom(files: InFile[], like?: GraphSection): Promise<Found> {
  const m = settle(await readAll(files)), first = like && same(m, like), out: Outcome = byCode(m);
  // A report's own tables are passed over where its words don't say what was found in them. Here the person has handed the report over for a graph, so its tables are what they want drawn.
  const old = [out.graph, ...(out.options ?? (out.graph ? [] : smallOnes(m, true)))].flatMap((g, i): Choice[] => (g ? [{ id: `new-${i}`, name: "", recipe: { ...g.recipe, data: undefined } as Recipe, ...(g.data ? { rows: g.data } : {}) }] : []));
  // What the newer forms make of it. One offers itself only for a table that fits it, such as odds with their ranges, so the best of them comes before the plainer graphs.
  const [best, ...more] = offersOf(m).flatMap((o): Choice[] => { const got = madeOf(o, m); return got ? [{ id: `form-${o.id}`, name: "", ...got }] : []; });
  // A column of p-values drawn by itself tells a reader nothing the newer form's graph doesn't.
  const plain = best ? old.filter((c) => !c.recipe.y.some((y) => /^p(?:[- ]?values?)?$/i.test(c.recipe.names[y] ?? y))) : old;
  const all = [...(first ? [first] : []), ...(best ? [best] : []), ...plain, ...more];
  const seen = new Set<string>(), choices = all.filter((c) => {
    const key = JSON.stringify([c.recipe.form, c.recipe.small, c.recipe.x, c.recipe.y, c.recipe.by]);
    if (seen.has(key) || !checkGraph(c.recipe, c.rows).ok) return false;
    seen.add(key);
    return true;
  }).slice(0, CHOICES).map((c): Choice => ({ ...c, recipe: asRead(c.recipe, c.rows) }));
  // A graph is on offer, so what it is called can be typed once it is chosen.
  return { choices, question: choices.length ? null : (out.questions.find((q) => q !== TITLE_ASK) ?? FOUND_ASK), ...(!choices.length && m.problems[0] ? { why: m.problems[0] } : {}) };
}
