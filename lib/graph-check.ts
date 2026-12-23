import { sketch } from "@/components/graphs/draw/sketch";
import { isProtected, type Chart } from "./exhbt/charts";
import type { ExhbtDoc, SectionOf } from "./exhbt/blocks";
import { readRecipe, rowsFileOf, withoutRecipe } from "./graph-recipe";
import { markOf, protectedTwin, twinOf } from "./graph-twin";
import { PLOT_LIMITS, type PlotData, type Recipe } from "./graphs/recipe";
import { recheck } from "./graphs/recheck";
import { stableJson } from "./json";

/**
 * What the server does with a graph recipe before it is kept (decision 0046). The browser sends a recipe and its
 * rows, and neither is taken on trust: the shape, the sizes and the text are checked, every number is worked out
 * again from the rows, and the tile's drawing and the plain twin are made here. Pure, so the stores and the tests
 * share it. lib/graph-store.ts adds the storage.
 */

/** The most a recipe may hold. The largest real one is 2.6 KB without its rows. */
export const RECIPE_LIMITS = {
  /** Characters of JSON, rows left out. */
  recipeChars: 12_000,
  /** Characters of JSON in rows kept inside the project. Wider or longer rows go to a file. */
  inlineChars: 30_000,
  /** Any one piece of text. */
  textChars: 400,
  /** Decimal places a column may keep. */
  places: 10,
} as const;

export type GraphChecked = {
  ok: true;
  /** As sent, with the server's own sketch, only the columns it uses, and no rows. */
  recipe: Recipe;
  /** The rows, or none for a graph of a few stated numbers. */
  rows?: PlotData;
  /** Whether the rows have to go in a file. */
  long: boolean;
  chart: Chart;
};
export type GraphRefused = { ok: false; why: string };
const no = (why: string): GraphRefused => ({ ok: false, why });

/** Characters nothing honest needs: controls, marks that turn text round or hide in it, and half a character. */
const HOSTILE = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\uffff]/;
const bad = (s: string) => HOSTILE.test(s) || !s.isWellFormed();

/** The first thing wrong with any text or number in `v`, however deep, or null. */
function wrongIn(v: unknown, depth = 0): string | null {
  if (typeof v === "string") return bad(v) ? "It holds characters that can't be shown." : v.length > RECIPE_LIMITS.textChars ? "One of its texts is too long." : null;
  if (typeof v === "number") return Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER ? null : "One of its numbers can't be drawn.";
  if (!v || typeof v !== "object") return null;
  if (depth > 6) return "It isn't in the right shape.";
  for (const [k, q] of Object.entries(v)) {
    const wrong = (Array.isArray(v) ? null : k === "__proto__" ? "It isn't in the right shape." : wrongIn(k)) ?? wrongIn(q, depth + 1);
    if (wrong) return wrong;
  }
  return null;
}

/** The columns the recipe names, by themselves or in a slice. A column nothing draws would be the person's data on show for no reason. */
function onlyUsed(recipe: Recipe, rows: PlotData): PlotData {
  const said: string[] = [];
  const read = (v: unknown) => {
    if (typeof v === "string") said.push(v.toLowerCase());
    else if (v && typeof v === "object") Object.values(v).forEach(read);
  };
  read({ ...recipe, data: 0, names: 0, misses: 0, notes: 0, title: 0, note: 0, tested: 0, stated: 0, from: 0, sketch: 0 });
  const cols = rows.cols.filter((c) => c.type === "label" || said.some((s) => s === c.name.toLowerCase() || (/[=<>]/.test(s) && s.includes(c.name.toLowerCase()))));
  if (cols.length === rows.cols.length) return rows;
  const less = { ...rows, cols }, still = recheck(recipe, less);
  return still.ok && !still.unread.length ? less : rows;
}

/**
 * Checks a recipe and its rows. `rows` is needed when they aren't inside the recipe: an answer from the engine
 * (Outcome.graph), or a recipe whose rows are in a file.
 */
export function checkGraph(raw: unknown, rowsRaw?: unknown): GraphChecked | GraphRefused {
  try {
    const recipe = readRecipe(raw);
    if (!recipe) return no("The graph isn't in the right shape.");
    const { data, sketch: _drawn, ...bare } = recipe;
    void _drawn;
    if (JSON.stringify(bare).length > RECIPE_LIMITS.recipeChars) return no("The graph holds too much text.");
    const rows = rowsRaw ?? (data && "in" in data ? data.in : undefined);
    const wrong = wrongIn(bare) ?? wrongIn(rows);
    if (wrong) return no(wrong);
    if (rows !== undefined && new TextEncoder().encode(JSON.stringify(rows)).length > PLOT_LIMITS.fileBytes) return no("The graph has too many rows to keep.");

    const read = recheck(bare, rows);
    if (!read.ok) return no(read.why);
    const kept = read.graph.data;
    // The rows settle every number unless they were cut down from a longer file, which only happens past what a project holds.
    const cut = bare.thin && bare.thin.of > bare.thin.shown;
    if (bare.thin && (!kept || bare.thin.shown !== kept.rows || (cut && kept.rows <= PLOT_LIMITS.inlineRows))) return no("The graph says it was cut down, and its rows don't agree.");
    if (read.unread.length && !cut) return no(`The rows can't settle ${read.unread.join(", ")}.`);
    if (kept?.cols.some((c) => c.dp !== undefined && (c.dp < 0 || c.dp > RECIPE_LIMITS.places))) return no("A column has too many decimal places.");

    const used = kept && bare.form !== "few" ? onlyUsed(bare, kept) : undefined;
    const graph = { recipe: { ...read.graph.recipe, data: undefined }, data: used };
    return {
      ok: true,
      recipe: { ...bare, sketch: sketch(graph) },
      ...(used ? { rows: used } : {}),
      long: !!used && (used.rows > PLOT_LIMITS.inlineRows || JSON.stringify(used).length > RECIPE_LIMITS.inlineChars),
      chart: twinOf(bare, used),
    };
  } catch (e) {
    // Anything the drawing trips over is refused here, and never reaches a page.
    console.error("graph refused", (e as Error).message);
    return no("The graph can't be drawn.");
  }
}

/** A graph section holding this recipe, its plain chart and that chart's mark. `data` says where the rows are. */
export const graphSection = (id: string, g: GraphChecked, data: Recipe["data"]): SectionOf<"graph"> => ({
  id,
  kind: "graph",
  chart: g.chart,
  recipe: data ? { ...g.recipe, data } : g.recipe,
  twin: markOf(g.chart),
});

/** The recipe without the drawing the server adds, for asking whether two are the same. */
const bareJson = (r: Recipe) => stableJson({ ...r, sketch: undefined });

/**
 * The doc with no recipe on a graph whose numbers are protected, and none of its figures in the title code wrote.
 * Both stores do this first, before anything else is asked of a recipe.
 */
export function protectGraphs(doc: ExhbtDoc): ExhbtDoc {
  const at = (s: ExhbtDoc["sections"][number]) => s.kind === "graph" && !!(s.recipe || s.twin) && isProtected(s.chart);
  if (!doc.sections.some(at)) return doc;
  return { ...doc, sections: doc.sections.map((s) => (s.kind === "graph" && at(s) ? withoutRecipe(s.recipe ? { ...s, chart: protectedTwin(s.chart, s.recipe) } : s) : s)) };
}

/**
 * The doc with every graph recipe checked, for the one place each store writes a doc. Saving is never blocked: a
 * recipe that doesn't hold up is taken out, its plain chart stays, and the rest of the save goes through.
 *
 *  - numbers protected: the recipe goes, so nothing of the rows is kept (protectGraphs);
 *  - the plain chart changed by hand since it was made (its mark no longer fits): the person's chart wins;
 *  - the same recipe as the one stored: the stored graph is kept, with nothing worked out again, so an autosave
 *    costs nothing;
 *  - otherwise checked against its rows, with the twin and the sketch made again.
 *
 * `rowsOf` reads a stored rows file, or answers null when it isn't this project's.
 */
export async function checkGraphs(
  doc: ExhbtDoc,
  stored: ExhbtDoc | null | undefined,
  rowsOf: (fileId: string) => Promise<unknown>,
): Promise<ExhbtDoc> {
  doc = protectGraphs(doc);
  if (!doc.sections.some((s) => s.kind === "graph" && (s.recipe || s.twin))) return doc;
  const had = new Map((stored?.sections ?? []).flatMap((s) => (s.kind === "graph" && s.recipe?.sketch && s.twin ? [[bareJson(s.recipe), s] as const] : [])));
  const sections = await Promise.all(
    doc.sections.map(async (s) => {
      if (s.kind !== "graph" || !(s.recipe || s.twin)) return s;
      if (!s.recipe || (s.twin && s.twin !== markOf(s.chart))) return withoutRecipe(s);
      const same = had.get(bareJson(s.recipe));
      if (same) return { ...same, id: s.id };
      const file = rowsFileOf(s.recipe), rows = file ? await rowsOf(file) : undefined;
      const g: GraphChecked | GraphRefused = file && !rows ? no("The graph's rows aren't there.") : checkGraph(s.recipe, rows);
      // Rows sent inside the project stay there or go: only lib/graph-store.ts writes a file.
      if (g.ok && (file || !g.long)) return graphSection(s.id, g, file && s.recipe.data && "file" in s.recipe.data ? { ...s.recipe.data, rows: g.rows?.rows ?? 0 } : g.rows && { in: g.rows });
      console.error("graph recipe not kept", g.ok ? "its rows belong in a file" : g.why);
      return withoutRecipe(s);
    }),
  );
  return { ...doc, sections };
}
