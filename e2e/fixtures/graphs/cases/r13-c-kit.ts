/** What the six clouds of round thirteen's part c are all held to, on made-up files: drawn under a true title, refused under a false one, and nothing at all where the near misses are. */
import { layout, speak, type Checked } from "@/components/graphs/draw";
import { cant } from "@/lib/graphs/cant";
import { fill } from "@/components/graphs/draw/text";
import { gainsaid } from "@/lib/graphs/gainsaid";
import { formOf, read } from "@/lib/graphs/forms/all";
import { columnName, namedFacts } from "@/lib/graphs/forms/names";
import type { Told } from "@/lib/graphs/forms/types";
import { besideNames, figure } from "@/components/graphs/draw/figure";
import { drawn, keeps, material, seen } from "./forms-kit";
import { is } from "@/e2e/graphs";
export type Rows = (string | number)[][];
export type Case = {
  name: string;
  file: string;
  rows: Rows;
  report: string;
  told: Partial<Told> & { title: string };
  /** Words the picture must have in view, or in what is spoken of it. */ says: string[];
  /** Titles that say the opposite, or a number the file hasn't got. */ false: string[];
  /** Other titles that are true of it, and have to stand. */ also?: string[];
  spare?: string[];
};
export type Miss = { name: string; file: string; rows: Rows; report: string };
/** Numbers that look like chance and are the same on every machine. */
export function dice(seed: number) {
  let a = seed;
  const u = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { u, n: (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(u() || 1e-9)) * Math.cos(2 * Math.PI * u()) };
}
export async function hold(form: string, C: Case[], N: Miss[]): Promise<Map<string, Checked>> {
  const out = new Map<string, Checked>(),
    f = formOf(form)!;
  for (const c of C) {
    const m = await material(c.file, c.rows, c.report),
      g = drawn(form, m, c.told);
    keeps(c.name, g, { spare: ["edit", ...(c.spare ?? [])] /* No one row of a cloud turns its words round. */ });
    if (!g) continue;
    out.set(c.name, g);
    const G = read(g),
      page = `${seen(g)} ${speak(g)}`;
    is(`${c.name}: keeps its own title`, g.recipe.origin !== "code", `${fill(g.recipe.title, g.recipe)} | ${g.recipe.misses?.join("; ")}`);
    // A name that stands on its own dots isn't counted among the words in view, as a list's names aren't.
    const words = besideNames(
      figure(g, [720], { id: "w" })
        .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
        .replace(/<div class="gx-sr">[\s\S]*$/, " ")
        .replace(/ aria-label="[^"]*"/g, ""),
    );
    is(`${c.name}: forty words in view at most`, words <= 40, `${words}: ${seen(g)}`);
    for (const w of c.says) is(`${c.name}: says "${w}"`, page.includes(w), page.slice(0, 700));
    for (const t of c.false) is(`${c.name}: refuses "${t}"`, drawn(form, m, { ...c.told, title: t })?.recipe.origin === "code");
    for (const t of c.also ?? []) {
      const q = drawn(form, m, { ...c.told, title: t });
      is(`${c.name}: lets "${t}" stand`, !!q && q.recipe.origin !== "code" && !gainsaid(q, t), q?.recipe.misses?.join("; "));
    }
    is(
      `${c.name}: a name for every number and column`,
      namedFacts(G).every((v) => !!v.name) && g.data!.cols.every((q) => columnName(G, q.name).trim() && columnName(G, q.name) !== q.name),
    );
    const T = f.table(G);
    is(
      `${c.name}: its table is whole`,
      T.rows.length > 0 && T.heads.every((h) => h.trim()) && T.rows.every((r) => r.length === T.heads.length),
      JSON.stringify(T.heads),
    );
    is(
      `${c.name}: every mark can be pressed, laptop and phone`,
      [720, 340].every((w) => {
        const q = layout(g, w);
        return (
          q.hits.x.length > 0 &&
          q.hits.x.every((_, i) => {
            const r = q.hits.read(i);
            return !!r.title && r.rows.length > 0 && !/undefined|NaN|null/.test(JSON.stringify(r));
          })
        );
      }),
    );
    is(`${c.name}: its own file breaks no rule for a cell`, cant(G).length === 0, JSON.stringify(cant(G).slice(0, 2)));
  }
  for (const n of N) {
    const m = await material(n.file, n.rows, n.report);
    is(
      `near miss, ${n.name}: ${form} isn't offered`,
      m.tables.every((t) => !f.offers(t, m).length),
    );
  }
  return out;
}
