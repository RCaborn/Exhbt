import type { Checked } from "@/components/graphs/draw";
import { Graph } from "@/components/graphs/draw/scene";
import type { Recipe } from "../recipe";
import { MORE_FORMS } from "../limits";
import { singly } from "./ones";
import type { Form } from "./types";

/**
 * The forms this program has loaded. A server loads every one of them (all.ts). A page in a browser fetches the one its
 * graph is drawn in and no other (one.ts): a dozen ways of drawing weigh more than everything else a graph needs.
 */
const HELD = new Map<string, Form>();
export function hold(...forms: readonly Form[]): Form[] {
  return forms.map((f) => {
    const kept = singly(f);
    HELD.set(f.id, kept);
    return kept;
  });
}
export const held = (id: string): boolean => HELD.has(id);
/** Forms with a name and no module yet: a recipe that names one of them draws nothing. */
const UNMADE: readonly string[] = [];
/** The form of that name, or nothing where draw/ itself draws it. Asking before its code is there is a mistake in the page and says so: an empty picture in place of a good one would not. */
export function formOf(id: Recipe["form"] | string | undefined): Form | undefined {
  const f = id === undefined ? undefined : HELD.get(id);
  if (!f && (MORE_FORMS as readonly (string | undefined)[]).includes(id) && !UNMADE.includes(id!))
    throw new Error(`The code that draws "${id}" isn't loaded: fetchForm in one.ts, or all.ts`);
  return f;
}
const EMPTY = { rows: 0, cols: [] };
/** A finished graph as the forms read it. */
export const read = (g: Checked): Graph => new Graph(g.recipe, g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : EMPTY));
