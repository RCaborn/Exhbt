/**
 * The graph engine's part before the drawing: files in, a checked recipe and its rows out.
 *
 * Round five, where the model copies out the few numbers and code does the rest:
 *
 *   const { system, user, paper } = await planOf(files);    // what the model is sent (answered to PlanSchema)
 *   const more = askAgain(answer, paper);                     // the one follow-up, or null
 *   const drawn = graphOf(paper.m, paper, answer, second);    // { every, plain, show, questions, misses }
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
export { choose, byCode, bySimple, repairPick, found, TITLE_ASK, type Outcome, type Miss } from "./check";
export { readFile, type InFile } from "./read";
export { again, lost } from "./again";
export { planOf, askAgain, graphOf, faults, FOUND_ASK } from "./graph5";
export { again5 } from "./again5";
export { copied, type Read } from "./copied";
export { plain, recounted } from "./plain";
export { paperOf, type Paper } from "./paper";
export { PlanSchema, PLAN_RULES, PLAN_LIMITS, type Plan, type Copied, type Drawn } from "./plan";
