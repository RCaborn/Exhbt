import { RecipeSchema, type Recipe } from "./graphs/recipe";
import type { Sketch } from "@/components/graphs/draw/sketch";

/**
 * A graph recipe as a project keeps it (decision 0046, "How one is kept"). Pure and small: lib/exhbt/blocks.ts
 * reads every stored project through this, in the browser too.
 */

type Obj = Record<string, unknown>;
const isObject = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The recipe, or nothing when this copy of the code can't read it, so the plain `chart` beside it draws. The
 * object itself comes back, never the parsed copy: a field a later release added is still there after a save.
 */
export const readRecipe = (v: unknown): Recipe | undefined => (isObject(v) && RecipeSchema.safeParse(v).success ? (v as Recipe) : undefined);

/** A graph section as it was before recipes: its plain chart alone. */
export function withoutRecipe<T extends { recipe?: Recipe; twin?: string }>(section: T): T {
  const out = { ...section };
  delete out.recipe;
  delete out.twin;
  return out;
}

/** The stored file a recipe's rows are in, when there are too many to keep inside the project. */
export function rowsFileOf(recipe: unknown): string | null {
  const data = isObject(recipe) ? recipe.data : undefined;
  return isObject(data) && !("in" in data) && typeof data.file === "string" && data.file ? data.file : null;
}

/**
 * The recipe as the live page keeps it. The checks it failed on the way and the sentences it was read against
 * are the person's own business: nothing draws them, so nobody else is sent them.
 */
export function publicRecipe(recipe: Recipe): Recipe {
  return { ...recipe, misses: [], stated: recipe.stated.map((s) => ({ ...s, quote: "" })) };
}

/** The tile's small drawing, as the server stored it (lib/graph-check.ts works it out when a project is saved). Null when there isn't one. */
export function sketchOf(section: { chart: { protect?: unknown } | object; recipe?: Recipe }): Sketch | null {
  if ("protect" in section.chart && section.chart.protect) return null;
  const s = readRecipe(section.recipe)?.sketch;
  // Path data and nothing else: it is written into the page's SVG as it is.
  return s && [s.soft, s.strong, s.quiet, s.guide].every((d) => /^[MLHVCSQTAZmlhvcsqtaz\d\s.,-]*$/.test(d)) ? s : null;
}

/**
 * Whether a doc sent by the page is too long to be read. Its words get the 60,000 characters they always had. A
 * graph's recipe and rows have limits of their own (lib/graph-check.ts), so they are counted apart, with a ceiling
 * for the two together: a project of two graphs at their largest fits.
 */
export const docTooLong = (raw: unknown): boolean =>
  JSON.stringify(raw ?? null).length > 200_000 || JSON.stringify(raw ?? null, (key, v) => (key === "recipe" ? undefined : v)).length > 60_000;
