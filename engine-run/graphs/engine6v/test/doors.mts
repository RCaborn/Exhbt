/**
 * What a server loads to judge an answer or to draw doesn't bring the readers of files with it: with their PDF and Word parts they weigh more than all the rest.
 * The site asks the same of every one of its pages (e2e/graphs-switch.spec.ts), so this one stays here.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { end, is } from "./ok";

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), "..");
/** How a file gets to another through imports that carry code; a type carries none. */
function way(door: string, to: string): string[] | null {
  const from = new Map<string, string | null>([[door, null]]),
    todo = [door];
  for (let f = todo.shift(); f; f = todo.shift()) {
    if (f === to) {
      const path = [f];
      for (let p = from.get(f); p; p = from.get(p)) path.unshift(p);
      return path;
    }
    const text = readFileSync(join(ENGINE, f), "utf8");
    for (const m of text.matchAll(/^(?:import|export)\s+(?!type\b)([^;]*?\s+from\s+)?"(\.[^"]+)";/gm)) {
      // "import { type A, type B }" carries nothing either.
      const named = /\{([^}]*)\}/
        .exec(m[1] ?? "")?.[1]
        ?.split(",")
        .filter((s) => s.trim());
      if (named?.length && named.every((s) => /^\s*type\s/.test(s)) && !/^\w/.test(m[1]!)) continue;
      const base = join(dirname(f), m[2]!),
        next = [`${base}.ts`, join(base, "index.ts")].find((x) => existsSync(join(ENGINE, x)));
      if (next && !from.has(next)) {
        from.set(next, f);
        todo.push(next);
      }
    }
  }
  return null;
}
for (const door of [
  "look5.ts",
  "plan.ts",
  "mend.ts",
  "offers.ts",
  "recount.ts",
  "cant.ts",
  "forms/names.ts",
  "forms/all.ts",
  "forms/one.ts",
  "draw/index.ts",
  "draw/figure.ts",
]) {
  const by = way(door, "read.ts");
  is(`${door} doesn't bring the readers of files`, !by, by?.join(" > "));
}
is("a door that needs them has them, so the walk sees", !!way("graph5.ts", "read.ts"));
for (const door of ["forms/one.ts", "draw/index.ts", "draw/figure.ts"]) {
  const by = way(door, "recipe.ts");
  is(`${door}: a page fetches no checker of shapes`, !by, by?.join(" > "));
}
end();
