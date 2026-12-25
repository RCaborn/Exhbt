/**
 * Every known plan, with the look that was made of it: the fair set, the 48, 81 to 104, 105 to 116 and the 35 kinds.
 * `set` is the letter the readers' pictures have ("b04", "c92", "e208"). Nothing here calls a model.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Drawn } from "../plan";
import { graphOf, planOf } from "../graph5";
import type { Paper } from "../paper";
import { dirs, filesOf, nameOf } from "../run-samples.mts";

const G = join(dirname(fileURLToPath(import.meta.url)), "../.."),
  N = join(G, ".."),
  json = (f: string): Record<string, unknown> => (existsSync(join(G, f)) ? JSON.parse(readFileSync(join(G, f), "utf8")) : {});
const OLD = [join(G, "samples"), ...["fresh", "fresh2", "fresh3", "fresh4"].map((d) => join(N, d, "samples"))],
  F5 = join(N, "fresh5/samples"),
  F6 = join(N, "fresh6/samples"),
  COVER = join(G, "cover/samples");
type Set1 = { set: string; from: string[]; answers: Record<string, unknown>; looks: Record<string, unknown>; ids?: string[] };
export const SETS: Set1[] = [
  { set: "a", from: [...OLD, F5], answers: json("round5/fair/answers-6.json"), looks: json("round5/fair/looks-6.json") },
  { set: "b", from: OLD, answers: json("engine5/test/haiku48.json"), looks: json("round5/look/looks48.json") },
  { set: "c", from: [...OLD, F5], answers: json("round5/sealed/answers-9.json"), looks: json("round5/sealed/looks-11.json") },
  { set: "d", from: [F6], answers: json("round5/sealed/answers-13.json"), looks: json("round5/sealed/looks-12.json") },
  { set: "e", from: [COVER], answers: { ...json("cover/a.json"), ...json("cover/b.json") }, looks: {} },
];
export type Known = {
  id: string;
  nn: string;
  dir: string;
  /** The folder it is in, and what the model is sent for it. */ from: string;
  system: string;
  user: string;
  paper: Paper;
  first: unknown;
  second?: unknown;
  look?: unknown;
  draw: () => Drawn;
};
/** Every known plan, or those whose id (or set) is in `only`. */
export async function* known(only: string[] = []): AsyncGenerator<Known> {
  for (const s of SETS)
    for (const from of s.from.map((f) => resolve(f)).filter(existsSync))
      for (const dir of dirs(from)) {
        const nn = nameOf(dir),
          id = s.set + nn,
          given = s.answers[nn];
        if (given === undefined || (only.length && !only.includes(id) && !only.includes(s.set))) continue;
        const { paper, system, user } = await planOf(filesOf(dir, from));
        paper.looks = true;
        const [first, second] = Array.isArray(given) ? given : [given],
          look = s.looks[nn];
        yield { id, nn, dir, from, system, user, paper, first, second, look, draw: () => graphOf(paper.m, paper, first, second, look) };
      }
}
