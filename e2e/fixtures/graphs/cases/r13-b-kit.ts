/** What the round-thirteen tests of lines and shares hold in common: made-up files, what `family` offers of them, and a steady stream of small errors. */
import type { Material } from "@/lib/graphs/read-all";
import type { Checked } from "@/components/graphs/draw";
import { formOf, read } from "@/lib/graphs/forms/all";
import { fill } from "@/components/graphs/draw/text";
import { figure } from "@/components/graphs/draw/figure";
import { gainsaid } from "@/lib/graphs/gainsaid";
import { drawn, keeps, material, seen } from "./forms-kit";
import { is } from "@/e2e/graphs";

export { drawn, keeps, material, seen };
type Rows = (string | number)[][];
/** Errors between -1 and 1 that are the same on every run. */
export const errors = (seed = 7) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s / 2147483647) * 2 - 1;
  };
};
export const to = (v: number, dp: number) => Number(v.toFixed(dp));
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const kindsOf = (m: Material): string[] => m.tables.flatMap((t) => formOf("family")!.offers(t, m)).map((o) => String(o.set?.kind ?? ""));
/** A file that needs the picture: it is offered first, drawn, and each number asked for is among its own. */
export async function needs(
  what: string,
  kind: string,
  rows: Rows,
  report: string,
  title: string,
  facts: Record<string, number>,
  full: boolean | string[] = false,
): Promise<Checked | null> {
  const m = await material(`${what.replace(/\W+/g, "-")}.csv`, rows, report),
    K = kindsOf(m);
  is(
    `${what}: is offered`,
    K.includes(kind),
    K.join(", ") || "nothing",
    m.tables.map((t) => t.cols.map((c) => `${c.name}:${c.type}`).join(" ")).join(" / "),
  );
  if (!K.includes(kind)) return null;
  const g = drawn("family", m, { title }, K.indexOf(kind));
  is(`${what}: is drawn`, !!g);
  if (!g) return null;
  const F = formOf("family")!.facts(read(g));
  for (const [k, v] of Object.entries(facts)) {
    const f = F.find((q) => q.key === k);
    is(
      `${what}: ${k} is ${v}`,
      !!f && Math.abs(f.value - v) <= 0.5 * 10 ** -f.dp + 1e-9 + Math.abs(v) * 1e-3,
      f ? String(f.value) : F.map((q) => q.key).join(" "),
    );
  }
  is(
    `${what}: its title stands`,
    fill(g.recipe.title, g.recipe) === title.replace(/'/g, "\u2019") || fill(g.recipe.title, g.recipe) === title,
    fill(g.recipe.title, g.recipe),
  );
  is(`${what}: nothing gainsays its title`, gainsaid(g, title) === null, gainsaid(g, title) ?? "");
  for (const w of [340, 720]) {
    const html = figure(g, [w], { id: "k" }).html;
    is(`${what}: nothing is broken at ${w}`, !/NaN|undefined|Infinity/.test(html));
  }
  if (full) keeps(what, g, Array.isArray(full) ? { spare: full } : {});
  return g;
}
/** A file that looks like it and isn't: the picture is not offered. */
export async function leaves(what: string, kind: string, rows: Rows, report: string): Promise<void> {
  const m = await material(`${what.replace(/\W+/g, "-")}.csv`, rows, report),
    K = kindsOf(m);
  is(`${what}: ${kind} is left alone`, !K.includes(kind), K.join(", "));
}
