/*
 * Reads a finished production build and asks: will every server action run where it is sent?
 *
 * Next lists, for each action, the pages and routes whose code holds it. A page asked for an action it doesn't hold passes
 * the request on to the first name on that list. If that fails, the browser is handed an empty answer and nothing is
 * logged, so a person's change is lost without a word. The development server holds every action on every page, so no test
 * there can show it. Two rules keep it from happening (December 2026, components/site/LastSaves.tsx):
 *
 *   1. No route handler holds a server action: a route can't run one, and it may come first on the list. Put the work in a
 *      plain module, and let the action and the route each call that.
 *   2. Every page of the app holds the editors' saves, which are sent as someone leaves an editor, from wherever they go.
 *
 *   npm run build && npm run check:actions
 */
import { existsSync, readFileSync } from "node:fs";

const SAVES = ["saveDraft", "saveJobLinkPage", "savePortfolioAction"];

const built = `${process.argv[2] ?? ".next"}/server`;
if (!existsSync(`${built}/server-reference-manifest.json`)) {
  console.error(`check:actions: no production build in ${built}. Run npm run build first.`);
  process.exit(1);
}
const read = (name) => JSON.parse(readFileSync(`${built}/${name}`, "utf8"));
const { node, edge } = read("server-reference-manifest.json");
const actions = [...Object.values(node), ...Object.values(edge)].map((a) => ({ name: a.exportedName, file: a.filename, heldBy: Object.keys(a.workers) }));
const pages = Object.keys(read("app-paths-manifest.json")).filter((p) => p.startsWith("/(app)/") && p.endsWith("/page")).map((p) => `app${p}`);

const wrong = [];
for (const { name, file, heldBy } of actions) {
  for (const route of heldBy.filter((h) => h.endsWith("/route"))) wrong.push(`${route}.ts holds ${name} (${file}). A route can't run a server action: move the work into a plain module that both call.`);
}
for (const save of SAVES) {
  const action = actions.find((a) => a.name === save);
  if (!action) {
    wrong.push(`The build has no server action called ${save}. If it has a new name, change it here and in components/site/LastSaves.tsx.`);
    continue;
  }
  const without = pages.filter((p) => !action.heldBy.includes(p));
  if (without.length) wrong.push(`${save} is missing from ${without.length} of the app's ${pages.length} pages, ${without[0]} first. components/site/LastSaves.tsx should put it on all of them.`);
}

if (!actions.length || !pages.length) wrong.push("The build lists no actions, or no pages of the app: has Next changed its manifests?");
if (wrong.length) {
  console.error(`check:actions: a change someone makes could be lost.\n\n${wrong.map((w) => `  ${w}`).join("\n")}\n`);
  process.exit(1);
}
console.log(`check:actions: ok (${actions.length} server actions, none held by a route; the ${SAVES.length} saves are on all ${pages.length} pages of the app)`);
