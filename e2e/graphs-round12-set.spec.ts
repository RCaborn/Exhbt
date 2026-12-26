import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { layout, type Checked } from "../components/graphs/draw";
import { is } from "./graphs";
import { KEPT, OWN } from "./fixtures/graphs/cases/where";
import "../lib/graphs/forms/all";

/** A graph sent by hand can carry any setting at all. The site tries the drawing before it keeps a graph and refuses one that throws, so throwing is an answer here. Drawing without end is not: it would hold the server up. */
test("a graph sent by hand can carry any setting at all", async () => {
  const all = [
      ...(JSON.parse(readFileSync(OWN, "utf8")) as Checked[]),
      ...(JSON.parse(readFileSync(join(KEPT, "forms-ten.json"), "utf8")) as Checked[]),
    ],
    ODD = [1e12, -1e12, 1e-9, 0, "", []];
  for (const g of all) {
    const set = (g.recipe as unknown as { set?: Record<string, unknown> }).set ?? {},
      slow: string[] = [],
      big: string[] = [];
    for (const k of Object.keys(set))
      for (const v of ODD) {
        if (typeof v !== typeof set[k] || Array.isArray(v) !== Array.isArray(set[k])) continue;
        const t0 = performance.now(),
          what = `${k} = ${JSON.stringify(v)}`;
        try {
          const l = layout({ ...g, recipe: { ...g.recipe, set: { ...set, [k]: v } } } as unknown as Checked, 340);
          if (l.svg.length > 2e6) big.push(what);
        } catch {
          /* Refused by the site. */
        }
        if (performance.now() - t0 > 8000) slow.push(what);
      }
    is(`${g.recipe.form}: no setting makes it draw for ever or fill the page`, !slow.length && !big.length, [...slow, ...big].join(" | "));
  }
});
