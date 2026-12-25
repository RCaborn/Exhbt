/**
 * The graph engine's part before the drawing: files in, a checked recipe and its rows out.
 *
 * Round five, where the model copies out the few numbers and code does the rest:
 *
 *   const { system, user, paper } = await planOf(files);    // what the model is sent (answered to PlanSchema)
 *   paper.looks = true;                                       // a second look will read the words, so the follow-up asks about numbers only
 *   const more = askAgain(answer, paper);                     // the one follow-up, or null
 *   const look = lookAt(paper, answer, second);               // { system, user }, or null (answered to LookSchema)
 *   const drawn = graphOf(paper.m, paper, answer, second, looked);    // { every, plain, show, questions, first, marked, misses }
 *
 * Round four, where the model points at a card. Code's own choice comes from here, and stands in when an answer can't be used:
 *
 *   const m = settle(await readAll(files));   // in the person's browser
 *   const card = cardOf(m);                    // sent with the material
 *   const out = choose(m, answer);             // the model's answer checked, or code's own choice without one
 *
 * `out.graph` is exactly what draw/index.ts takes: { recipe, data }.
 */
export { readAll, type Material } from "./read-all";
export { settle, cardOf, cardText, promptOf, SYSTEM_LINE, type Settled } from "./card";
export { choose, byCode, bySimple, smallOnes, repairPick, found, TITLE_ASK, type Outcome, type Miss } from "./check";
export { readFile, type InFile } from "./read";
export { again, lost } from "./again";
export { planOf, askAgain, lookAt, graphOf, faults, FOUND_ASK } from "./graph5";
export { LookSchema, LOOK_RULES, type Look } from "./look5";
export { again5 } from "./again5";
export { copied, type Read } from "./copied";
export { plain, recounted } from "./plain";
export { paperOf, type Paper } from "./paper";
export { PlanSchema, PLAN_RULES, PLAN_LIMITS, type Plan, type Copied, type Drawn } from "./plan";
/** A student's own graph drawn again. These two look at the drawing before anybody sees it. `asTheirs` doesn't, and stays inside the engine. */
export { redrawn, firstView, type View } from "./first";
export type { Redrawn, Says } from "./as-theirs";
