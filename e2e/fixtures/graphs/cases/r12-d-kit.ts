import { fill } from "@/components/graphs/draw/text";
import { formOf } from "@/lib/graphs/forms/all";
import { read } from "@/lib/graphs/forms";
import { offersOf } from "@/lib/graphs/offers";
import { readAll } from "@/lib/graphs/read-all";
import { withRecasts, type Reading } from "@/lib/graphs/recast";
import type { csv } from "./book";
import { keeps } from "./forms-kit";
import { is } from "@/e2e/graphs";

export type Files = { name: string; bytes: Uint8Array }[];
export type Need = {
  files: Files | Promise<Files>;
  title: string;
  strong?: string[];
  measure?: string;
  form: string;
  /** Numbers the picture has to come to. */ has: number[];
};
/** Each project that needs a reading is read so once, offered so first, drawn under its own title and comes to the write-up's numbers. The near misses leave it alone. */
export async function check(k: string, f: Reading, needs: Record<string, Need>, misses: Record<string, Files | Promise<Files>>): Promise<void> {
  let first = true;
  for (const [n, c] of Object.entries(needs)) {
    const m = await readAll(await c.files),
      got = f(m),
      name = `${k}, ${n}`,
      o = offersOf(m)[0];
    is(
      `${name}: is read so`,
      got.length === 1,
      `${got.length}: ${m.tables.map((t) => `${t.id} ${t.n} (${t.cols.map((q) => `${q.name} ${q.type}`).join(", ")})`).join("; ")}`,
    );
    if (!got.length) continue;
    is(`${name}: is offered so first`, o?.form === c.form && o.table.startsWith("R"), JSON.stringify(offersOf(m).slice(0, 2)));
    if (!o || o.form !== c.form) continue;
    const q = formOf(o.form)!.fromFile(o, { strong: c.strong ?? [], title: c.title, ...(c.measure ? { measure: c.measure } : {}) }, withRecasts(m));
    if (!("g" in q)) {
      is(`${name}: is drawn`, false, q.miss);
      continue;
    }
    is(
      `${name}: keeps its own title`,
      fill(q.g.recipe.title, q.g.recipe) === c.title,
      `${fill(q.g.recipe.title, q.g.recipe)} [${q.g.recipe.misses.join("; ")}]`,
    );
    const V = formOf(o.form)!.facts(read(q.g));
    for (const v of c.has)
      is(
        `${name}: comes to ${v}`,
        V.some((x) => Math.abs(x.value - v) <= 0.55 * 10 ** -(String(v).split(".")[1]?.length ?? 0)),
        V.slice(0, 12)
          .map((x) => `${x.key} ${x.value.toFixed(x.dp)}`)
          .join(", "),
      );
    if (first || process.env.FULL) keeps(name, q.g, { spare: /\d/.test(c.title) ? [] : ["edit"] });
    first = false;
  }
  for (const [n, files] of Object.entries(misses)) {
    const got = f(await readAll(await files));
    is(`${k}, ${n}: is left alone`, !got.length, got.map((q) => `${q.head.join(", ")} ${JSON.stringify(q.rows[0])}`).join("; "));
  }
}
