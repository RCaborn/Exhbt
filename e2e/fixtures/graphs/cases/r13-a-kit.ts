/** Small made-up files for `tracks`: what it offers for each, and the picture it makes. */
import { formOf } from "@/lib/graphs/forms/all";
import { fill } from "@/components/graphs/draw/text";
import { Graph } from "@/components/graphs/draw/scene";
import { marksIn, aboutOf, stripsOf, type Lag, type Mark, type Strip } from "@/lib/graphs/forms/tracks-say";
import type { Checked } from "@/components/graphs/draw";
import type { Material } from "@/lib/graphs/forms/types";
import { drawn, keeps, material, type Keep } from "./forms-kit";
import { is } from "@/e2e/graphs";

export type Row = (string | number)[];
export type File = { name: string; head: Row; rows: Row[]; text: string };
export const read = (f: File): Promise<Material> => material(`${f.name.replace(/\W+/g, "_")}.csv`, [f.head, ...f.rows], f.text);
export const offered = (m: Material) => m.tables.flatMap((t) => formOf("tracks")!.offers(t, m));
export const graph = (g: Checked): Graph => new Graph(g.recipe, g.data!);
export const range = (n: number, f: (i: number) => Row): Row[] => Array.from({ length: n }, (_, i) => f(i));
export const hump = (i: number, at: number, wide: number): number => Math.exp(-(((i - at) / wide) ** 2));
export const round = (v: number, d = 1): number => Number(v.toFixed(d));

/** A file that needs the form: offered as `as`, drawn, and held to every rule a form keeps. */
export async function needs(f: File, as: string, title: string, keep?: Keep): Promise<Checked | null> {
  const m = await read(f),
    o = offered(m);
  is(`${f.name}: offered as ${as}`, o.length === 1 && o[0]!.set?.as === as, JSON.stringify(o));
  if (!o.length) return null;
  const g = drawn("tracks", m, { title });
  is(`${f.name}: its own title stands`, !!g && fill(g.recipe.title, g.recipe) === title, g ? fill(g.recipe.title, g.recipe) : "none");
  if (g) keeps(f.name, g, keep ?? {});
  return g;
}
/** A file near to one that needs it and which must not set it off. */
export async function spares(f: File, why: string, as?: string): Promise<void> {
  const o = offered(await read(f));
  is(`${f.name}: ${why}`, !o.some((q) => !as || q.set?.as === as), JSON.stringify(o));
}
export const marked = (g: Checked): { marks: Mark[]; lag: Lag | null; S: Strip[]; dark: string[] } => {
  const G = graph(g),
    S = stripsOf(G),
    t = fill(g.recipe.title, g.recipe),
    A = aboutOf(G, S, t);
  return { ...marksIn(G, S, A, t), S, dark: A.dark.map((s) => s.name) };
};
