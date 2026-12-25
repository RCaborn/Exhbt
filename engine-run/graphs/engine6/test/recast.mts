/** Files read the other way round (recast/): four made-up projects for each reading that need it, drawn and held to everything a form keeps, and four near misses that leave it alone. ONLY=arms,gain runs some. */
import { fill } from "../draw/text";
import { offersOf } from "../offers";
import { formOf } from "../forms/all";
import { read } from "../forms";
import { readAll } from "../read-all";
import { recastOffers, withRecasts } from "../recast";
import { across } from "../recast/across";
import { arms } from "../recast/arms";
import { blocks } from "../recast/blocks";
import { gain } from "../recast/gain";
import { joined } from "../recast/joined";
import { lengths } from "../recast/lengths";
import { levels } from "../recast/levels";
import { running } from "../recast/running";
import { sides } from "../recast/sides";
import { twice } from "../recast/twice";
import { MISSES, NEEDS } from "./recast-cases";
import { keeps, seen } from "./forms-kit";
import { end, is } from "./ok";

const ALL = { across, arms, twice, gain, levels, joined, sides, running, blocks, lengths } as const,
  only = process.env.ONLY?.split(",");
for (const [k, f] of Object.entries(ALL)) {
  if (only && !only.includes(k)) continue;
  let first = true;
  for (const [n, c] of Object.entries(NEEDS[k]!)) {
    const m = await readAll(await c.files),
      name = `${k}, ${n}`,
      got = f(m),
      o = recastOffers(m)[0];
    is(
      `${name}: is read the other way round`,
      got.length === 1,
      `${got.length}: ${m.tables.map((t) => `${t.id} ${t.n} (${t.cols.map((q) => `${q.name} ${q.type}`).join(", ")})`).join("; ")}`,
    );
    if (!o) {
      is(`${name}: is offered`, false);
      continue;
    }
    is(`${name}: is the first thing its table is offered as`, offersOf(m)[0]?.table === o.table, JSON.stringify(offersOf(m).slice(0, 2)));
    const q = formOf(o.form)!.fromFile(
      o,
      { strong: c.strong ?? [], title: c.title, ...(c.measure ? { measure: c.measure } : {}), ...(c.note ? { note: c.note } : {}) },
      withRecasts(m),
    );
    if (!("g" in q)) {
      is(`${name}: is drawn`, false, q.miss);
      continue;
    }
    is(
      `${name}: keeps the person's own title`,
      fill(q.g.recipe.title, q.g.recipe) === c.title,
      `${fill(q.g.recipe.title, q.g.recipe)} [${q.g.recipe.misses.join("; ")}]`,
    );
    const V = formOf(o.form)!.facts(read(q.g));
    for (const v of c.has ?? [])
      is(
        `${name}: comes to ${v}, as written`,
        V.some((x) => Math.abs(x.value - v) <= 0.55 * 10 ** -(String(v).split(".")[1]?.length ?? 0)),
        V.slice(0, 12)
          .map((x) => `${x.key} ${x.value.toFixed(x.dp)}`)
          .join(", "),
      );
    is(`${name}: says how it was read`, (q.g.recipe.notes ?? []).length > 0 || k === "levels" || k === "blocks", seen(q.g));
    if (first || process.env.FULL)
      keeps(name, q.g, {
        spare: [
          ...(/\d/.test(c.title) ? [] : ["edit"]) /* no number in the title to change */,
          ...(o.form === "ranges" ? ["words"] : []) /* every row keeps its name, which a forest plot is read by */,
        ],
      });
    first = false;
  }
  for (const [n, files] of Object.entries(MISSES[k]!)) {
    const m = await readAll(await files),
      got = f(m);
    is(`${k}, ${n}: is left alone`, !got.length, got.map((q) => `${q.head.join(", ")} ${JSON.stringify(q.rows[0])}`).join("; "));
  }
}
end();
