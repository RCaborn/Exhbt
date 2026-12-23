/**
 * The graph engine's part before the drawing: files in, a checked recipe and its rows out.
 *
 *   const m = settle(await readAll(files));   // in the person's browser
 *   const card = cardOf(m);                    // sent with the material
 *   const out = choose(m, answer);             // the model's answer checked, or code's own choice without one
 *
 * `out.graph` is exactly what draw/index.ts takes: { recipe, data }.
 */
export { readAll, type Material } from "./read-all";
export { settle, cardOf, cardText, promptOf, SYSTEM_LINE, type Settled } from "./card";
export { choose, byCode, bySimple, repairPick, found, TITLE_ASK, type Outcome, type Miss } from "./check";
export { readFile, type InFile } from "./read";
export { again, lost } from "./again";
