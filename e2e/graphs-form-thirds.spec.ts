import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf, read } from "../lib/graphs/forms/all";
import { find } from "../lib/graphs/forms/thirds-read";
import { recounted } from "../lib/graphs/recount";
import { offersOf } from "../lib/graphs/offers";
import { readAll } from "../lib/graphs/read-all";
import { file } from "./fixtures/graphs/cases/book";
import { drawn, edited, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { NOT, TABLES, WRITTEN } from "./fixtures/graphs/cases/thirds-tables";

/** Three parts of a whole: read however a table holds them, drawn through everything a form keeps, and never offered for what isn't one. */
test("the thirds form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const f = formOf("thirds")!,
    title = (g: { recipe: { title: string } } | null) => (g ? fill(g.recipe.title, g.recipe as never) : ""),
    only = undefined as string | undefined;
  const all = Object.fromEntries(
    await Promise.all(
      Object.entries(TABLES).map(async ([k, v]) => {
        const m = await material(`${k}.csv`, v.rows, v.report);
        return [k, { v, m, g: drawn("thirds", m, { strong: [], ...v }) }] as const;
      }),
    ),
  );
  for (const [k, { m, g, v }] of Object.entries(all)) {
    if (only && only !== k) continue;
    const o = offersOf(m).filter((q) => q.form === "thirds");
    is(`${k}: one offer, in 14 words at most`, o.length === 1 && o[0]!.says.split(/\s+/).length <= 14, o.map((q) => q.says).join(" | "));
    is(`${k}: the title given stands`, title(g) === v.title, `${title(g)} (${g?.recipe.misses.join("; ")})`);
    keeps(k, g, /\{F/.test(g?.recipe.title ?? "") ? {} : { /* its title gives no number for an edit to change */ spare: ["edit"] });
  }
  if (!only) {
    for (const [k, rows] of Object.entries(NOT)) {
      const m = await material(`t.csv`, rows, "# A project\n\nSome words about it.");
      is(
        `${k}: no triangle is offered`,
        m.tables.every((t) => !f.offers(t, m).length),
      );
    }
    {
      const m = await readAll([file("report.md", WRITTEN.report)]),
        g = drawn("thirds", m, { title: WRITTEN.title });
      is("a table in the write-up alone", title(g) === WRITTEN.title, title(g));
      keeps("written", g);
    }
    /* what was read */
    const three = (k: string) => find(all[k]!.m.tables[0]!, all[k]!.v.report)!;
    is(
      "a party keeps its capital and quartz has none",
      three("wards").parts[0] === "Harbour Party" && three("rocks").parts[0] === "quartz",
      `${three("wards").parts} ${three("rocks").parts}`,
    );
    is("shares written 0 to 1", Math.abs(three("rocks").cases[0]!.v[0]) > 40);
    is("a row for each part of each case", three("hours").cases.length === 16 && three("hours").by[0]!.levels.length === 2);
    is(
      "the parts down the side",
      three("valleys").cases.length === 8 && three("valleys").cases[0]!.name === "Ash Dale",
      JSON.stringify(three("valleys").cases[0]),
    );
    /* the classes, only from a system somebody named */
    const sys = (k: string) => all[k]!.g?.recipe.set?.sys;
    is("USDA when the write-up says so", sys("horizons") === "usda");
    is("England and Wales when only its names fit the file's own", sys("classed") === "ew");
    is("none for three things that aren't soil", !sys("rocks") && !sys("wards"));
    const bare = await material("t.csv", TABLES.horizons!.rows, "# Pits\n\nI put each on the texture triangle. Most of the subsoil was clay loam."),
      b = drawn("thirds", bare, { title: "Most of the subsoil was clay loam" });
    is("no system named, no classes, and a title that names one gives way", !!b && !b.recipe.set?.sys && !/clay loam/.test(title(b)), title(b));
    const other = await material(
      "t.csv",
      TABLES.classed!.rows.map((r, i) => (i ? [...r.slice(0, 4), "Clay"] : r)),
      "# Cores\n\nWe used the England and Wales triangle.",
    );
    is("the file's own classes don't fit the system named, so none is drawn", !drawn("thirds", other, { title: "Sand led" })?.recipe.set?.sys);
    /* titles a student might write, and some the data can't bear out */
    const rows = TABLES.horizons!.rows,
      say = async (k: string, t: string, strong: string[] = []) => {
        const g = drawn("thirds", all[k]!.m, { ...all[k]!.v, title: t, strong });
        return [g, title(g)] as const;
      };
    void rows;
    for (const [k, t] of [
      ["horizons", "Subsoil averaged 44% clay against 17% in topsoil"],
      ["horizons", "Clay rose from 17% in the topsoil to 44% below it"],
      ["horizons", "Every subsoil sample had more clay than any topsoil sample"],
      ["horizons", "Topsoil is mostly loam and subsoil mostly clay"],
      ["classed", "Most cores were sandy silt loam"],
      ["classed", "60% of cores were sandy silt loam"],
      ["wards", "The Harbour Party led in three quarters of the wards"],
      ["wards", "No party had over half the vote in 9 of 12 wards"],
      ["rocks", "Upper sandstone averaged 78% quartz"],
      ["diets", "Runners got the least protein of the three squads"],
      ["grains", "Coarse grains made up 24% of west beach sand"],
      ["valleys", "Grass covered 81% of Cold Gill"],
    ] as const) {
      const [g, s] = await say(k, t);
      is(`"${t}" stands`, s === t, `${s} (${g?.recipe.misses.join("; ")})`);
      if (g) keeps(t, g, { spare: ["edit"] });
    }
    for (const [k, t] of [
      ["horizons", "Topsoil held more clay than subsoil"],
      ["horizons", "Subsoil averaged 71% clay"],
      ["classed", "Most cores were clay loam"],
      ["classed", "All ten cores were silty clay"],
      ["wards", "The Bridge Party led in 9 of the 12 wards"],
      ["rocks", "Upper sandstone held less quartz than the lower"],
      ["valleys", "Mostly crops grew in the valleys"],
    ] as const)
      is(`"${t}" can't stand`, (await say(k, t))[1] !== t);
    /* an edit */
    const g = all.wards!.g!,
      next = recounted(edited(g, { part: "a", row: 0, to: 80 }));
    is(
      "a case put out of true leaves the picture, and the page says why to whoever reads it",
      /Alder isn.t drawn because its three parts don.t add up to 100%/.test(seen(next)),
      seen(next),
    );
    is("and the count in the title follows", /8 of the 11/.test(title(next)), title(next));
    void read;
  }
});
