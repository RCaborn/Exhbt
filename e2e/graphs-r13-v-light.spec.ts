import { test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { layout, miniOf, type Checked } from "../components/graphs/draw";
import { first, holdFirst } from "../components/graphs/draw/first";
import { LIST } from "../lib/graphs/forms/all";
import { DRAW, OWN } from "./fixtures/graphs/cases/where";
import { is } from "./graphs";

/** A visitor's page with one of the newer kinds doesn't fetch the drawing code of the kinds that came first. This holds it to that: what the page starts from never imports it, and every newer kind draws, small ones and all, with it taken away. */
test("a visitor's page with one of the newer kinds doesn't fetch the drawing code of the kinds that came first", async () => {
  const seen = new Set<string>(),
    walk = (f: string): void => {
      if (seen.has(f)) return;
      seen.add(f);
      const s = readFileSync(join(DRAW, f), "utf8").replace(/^import type [\s\S]*?;$/gm, "");
      for (const m of s.matchAll(/(?:from|import) "\.\/([\w-]+)"/g)) if (existsSync(join(DRAW, `${m[1]}.ts`))) walk(`${m[1]}.ts`);
    };
  walk("feel.ts");
  is("what makes a graph answer a hand is there", seen.has("core.ts") && seen.has("scene.ts"), [...seen].join(" "));
  const heavy = ["index.ts", "first-all.ts", "lines.ts", "strips.ts", "rows.ts", "parts.ts", "whole.ts", "run.ts", "plane.ts"].filter((f) =>
    seen.has(f),
  );
  is("and it doesn't bring the kinds that came first", heavy.length === 0, heavy.join(" "));

  const all = first(),
    own = Object.entries(JSON.parse(readFileSync(OWN, "utf8")) as Record<string, Checked>),
    draws = (g: Checked) => [320, 520, 680].map((w) => layout(g, w, { id: "g" }).svg);
  is(
    "there are graphs of many newer kinds to try",
    new Set(own.map(([, g]) => g.recipe.form)).size >= Math.min(10, LIST.length),
    own.map(([k]) => k).join(" "),
  );
  const before = own.map(([, g]) => draws(g));
  holdFirst(null as never);
  try {
    own.forEach(([k, g], i) => {
      let got: string[] = [],
        why = "";
      try {
        got = draws(g);
        for (let n = 0; n < (g.recipe.minis?.length ?? 0); n++) miniOf(g, n);
      } catch (e) {
        why = String(e);
      }
      is(`${k} (${g.recipe.form}) is the same picture without them`, got.join() === before[i]!.join(), why);
    });
  } finally {
    holdFirst(all);
  }
});
