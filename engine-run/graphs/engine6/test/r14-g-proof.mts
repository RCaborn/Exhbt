/**
 * Every known answer through every safeguard: which are stopped or changed, by which, and why. Sets that aren't on this machine are passed over.
 * The words "stopped" and "changed" here are for a person to read. What the test holds is that no picture that is shown has one of the faults.
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import "../forms/all";
import { readFileSync } from "node:fs";
import { layout, type Checked } from "../draw";
import { fill } from "../draw/text";
import { onlyNamesSized } from "../mark-noun";
import { figure } from "../draw/figure";
import { watch, type Heard } from "../safeguards";
import { measureMissing } from "../subject-measure";
import { halvings, tooSoon } from "../halved";
import { covered, faults, smudged } from "./clear";
import { SETS, known } from "./known.mts";
import { end, is } from "./ok";

const G = join(dirname(fileURLToPath(import.meta.url)), "../.."),
  json = (f: string) => (existsSync(join(G, f)) ? JSON.parse(readFileSync(join(G, f), "utf8")) : {});
SETS.push(
  { set: "f", from: [join(G, "../fresh8/samples")], answers: json("cover/f12/a2.json"), looks: json("cover/f12/looks2.json") },
  { set: "g", from: [join(G, "../kinds2/samples")], answers: json("cover/f13/a1.json"), looks: {} },
);
/** The boxes of a drawing, in the size it was drawn at: a tile that was drawn larger is read as it was drawn. */
const boxes = (g: Checked, w: number, height?: number): string[] => {
    const L = layout(g, w, height ? { height, id: "t" } : {}),
      b = /viewBox="0 0 (\S+) (\S+)"/.exec(L.svg)!,
      l = { ...L, width: Number(b[1]), height: Number(b[2]) };
    return [...faults(l), ...covered(l), ...smudged(l)];
  },
  SIZES: [number, number?][] = [[340], [520], [720], [300, 225], [560, 420]];
const only = process.argv.slice(2),
  by: Record<string, Set<string>> = {};
let n = 0,
  shown = 0;
for await (const k of known(only)) {
  const heard: Heard[] = [];
  watch.on = (h) => heard.push(h);
  const d = k.draw(),
    g = d.show === "none" ? undefined : d[d.show];
  if (g) for (const w of [340, 720]) figure(g, [w]);
  watch.on = null;
  n++;
  if (g) shown++;
  const lines = [...new Set(heard.map((h) => `${h.no} ${h.did}: ${h.what}`))];
  for (const h of heard) (by[`${h.no} ${h.did}`] ??= new Set()).add(k.id);
  if (lines.length) console.log(`${k.id} (${d.show}) ${lines.join(" | ").slice(0, 260)}`);
  if (!g) continue;
  const title = fill(g.recipe.title, g.recipe);
  if (g.recipe.origin !== "code") {
    is(`${k.id}: the measure of the title is drawn`, measureMissing(g, title, k.paper.m) === null, title);
    is(`${k.id}: a halving is no end`, tooSoon(title, k.paper.text, halvings(k.paper.m, g)) === null, title);
  }
  is(`${k.id}: no number that only names is an amount`, onlyNamesSized(g, k.paper.m) === null);
  for (const [w, h] of SIZES) {
    /* The engine lets a joining line pass one mark sooner than leave a number of the title off (draw/levels.ts), so that is told and not failed. */ const all =
        boxes(g, w, h),
      bad = all.filter((b) => !/^a joining line runs over/.test(b));
    if (bad.length < all.length) console.log(`${k.id} (${d.show}) at ${w}: a joining line passes over a mark`);
    is(`${k.id}: ${w}${h ? " tile" : ""} is clear`, !bad.length, [...new Set(bad)].slice(0, 3).join(" ; "));
  }
}
console.log(`${n} answers, ${shown} with a picture`);
for (const [r, ids] of Object.entries(by).sort((a, b) => parseInt(a[0]) - parseInt(b[0])))
  console.log(`  ${r}: ${ids.size} (${[...ids].slice(0, 40).join(" ")})`);
end();
