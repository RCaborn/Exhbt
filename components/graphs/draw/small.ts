import { points, run } from "./lines";
import { names, pair, sides } from "./rows";
import type { Graph, Scene } from "./scene";

/**
 * Tables of a few rows. Every row is a thing with a name, so every row is named, drawn large and has
 * its number printed. One or two are strong. Nothing is smoothed and nothing is left to a key.
 */
export function small(s: Scene, g: Graph) {
  if (g.r.small === "names") names(s, g);
  else if (g.r.small === "pair") pair(s, g);
  else if (g.r.small === "sides") sides(s, g);
  else if (g.r.small === "run") run(s, g);
  else points(s, g);
}
