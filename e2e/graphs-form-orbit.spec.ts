import { test } from "@playwright/test";
import { speak } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { formOf, read } from "../lib/graphs/forms/all";
import { offersOf } from "../lib/graphs/offers";
import { drawn, keeps, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { MISSES, TABLES } from "./fixtures/graphs/cases/orbit-tables";

/** `orbit`: two measures that move together, drawn one against the other as a path: runs that settle or part, loops, rounds, paths through the years and tracks. */
test("the orbit form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  type G = NonNullable<ReturnType<typeof drawn>>;
  const f = formOf("orbit")!,
    all = new Map<string, G>(),
    title = (g: G) => fill(g.recipe.title, g.recipe),
    only = process.argv.slice(2);
  // Titles that give no reading say what a whole path does: no single cell makes one untrue. What does is tried further down.
  const cell = (g: G) => {
    const c = g.data!.cols.find((q) => q.name === "y")!,
      row = c.v!.findIndex((v) => v !== null);
    return { part: c.name, row, to: c.v![row]! / 10 ** (c.dp ?? 0) };
  };
  for (const [id, c] of Object.entries(TABLES)) {
    if (only.length && !only.includes(id)) continue;
    const m = await c.of(),
      o = offersOf(m).filter((q) => q.form === "orbit");
    is(`${id}: offered once, as a ${c.kind}`, o.length === 1 && o[0]!.set?.kind === c.kind, JSON.stringify(o));
    is(
      `${id}: comes first, and no curve through the same pair beside it`,
      offersOf(m)[0]?.form === "orbit" && !offersOf(m).some((q) => q.form === "curve" && q.parts.x === o[0]?.parts.x && q.parts.y === o[0]?.parts.y),
      JSON.stringify(offersOf(m)),
    );
    const g = drawn("orbit", m, c.told);
    if (g) {
      all.set(id, g);
      is(`${id}: keeps its title`, title(g) === c.told.title, `${title(g)} ${JSON.stringify(g.recipe.misses)}`);
    }
    keeps(id, g, g && !/\{F/.test(g.recipe.title) ? { spare: ["edit"], edit: cell(g) } : {});
    for (const t of c.more ?? []) {
      const q = drawn("orbit", m, { title: t });
      is(`${id}: "${t}" stands`, !!q && title(q) === t, q ? `${title(q)} ${JSON.stringify(q.recipe.misses)}` : "");
    }
    for (const t of c.never ?? []) {
      const q = drawn("orbit", m, { title: t });
      is(`${id}: "${t}" doesn't stand`, !!q && (title(q) !== t || f.means(read(q), { title: t }).length > 0), q ? title(q) : "");
    }
  }
  if (!only.length)
    for (const [n, of] of Object.entries(MISSES)) {
      const m = await of(),
        o = m.tables.flatMap((t) => f.offers(t, m));
      is(`${n}: no path is offered`, !o.length, JSON.stringify(o));
    }

  /* what each one found, from the rows and never from the write-up */
  const says = (id: string, ...words: string[]) => {
    const g = all.get(id);
    if (!g) return;
    const s = `${speak(g)} ${seen(g)}`;
    for (const w of words) is(`${id}: says ${w}`, s.includes(w), s);
  };
  says("cylinder", "60.5 J");
  says("band", "0.65 J", "39%", "Loading", "Unloading");
  says("sweep", "0.27 V", "0.21 V", "\u00b5A");
  says("ring", "0.73 T", "with no field");
  says("prices", "1966", "1983", "1973", "1975");
  says("wood", "Voles rise", "Owls fall", "round 4 times");
  says("night", "185 m");
  says("ants", "Ant 3", "24 cm");
  says("cafes", "101 of 144", "43 of 144", "Bean only", "Leaf only");
  says("swing", "All 3 end here", "deg/s");
  says("life", "2016", "2020");
  /* an end that moves changes the count, and the title with it */
  {
    const g = all.get("cafes");
    if (g) {
      const c = drawn("orbit", await TABLES.cafes!.of(), { title: "101 of 144 starts end with Bean alone" });
      is("a count of starts is tied", !!c && /\{F/.test(c.recipe.title), c?.recipe.title);
    }
  }
});
