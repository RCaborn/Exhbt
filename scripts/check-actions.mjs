/*
 * No route handler may reach a file of server actions ("use server"), by its own imports or by theirs.
 *
 * Next lists, for every action, the pages and routes whose code holds it. When a page that doesn't hold an action asks
 * for it (the portfolio editor sending its last change from the page the person has just gone to), Next's server passes
 * the request on to the first name on that list. A route handler can't run an action: it answers 404 or 405, the browser
 * is given an empty answer, and the change is lost without a word in the log. It happened in December 2026, to every
 * action of the portfolio's: a development route had borrowed one of them, and only a production build passes requests
 * on, so nothing on the development server showed it.
 *
 * So the work an action does lives in a plain module, and the action and the route each call that.
 *
 *   npm run check:actions
 */
import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";

const root = resolve(process.argv[2] ?? ".");
const ENDS = ["", ".ts", ".tsx", ".mts", ".js", ".mjs", ".jsx", "/index.ts", "/index.tsx"];

/** The file of ours an import names, or null for a package's. */
function fileOf(name, from) {
  const at = name.startsWith("@/") ? join(root, name.slice(2)) : name.startsWith(".") ? resolve(dirname(from), name) : null;
  if (!at) return null;
  for (const end of ENDS) if (existsSync(at + end) && statSync(at + end).isFile()) return at + end;
  return null;
}

const typesOnly = (bindings) => !!bindings && ts.isNamedImports(bindings) && bindings.elements.length > 0 && bindings.elements.every((e) => e.isTypeOnly);

const read = new Map();
/** Whether a file is one of server actions, and the files of ours it runs code from: an import of types alone is gone once built. */
function fileInfo(file) {
  if (read.has(file)) return read.get(file);
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, false, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const uses = [];
  let actions = false;
  for (const s of source.statements) {
    if (!ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression)) break;
    if (s.expression.text === "use server") actions = true;
  }
  const visit = (node) => {
    if (ts.isImportDeclaration(node)) {
      const c = node.importClause;
      if (!c?.isTypeOnly && !(c && !c.name && typesOnly(c.namedBindings))) uses.push(node.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const all = node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause.elements : null;
      if (!node.isTypeOnly && !(all?.length && all.every((e) => e.isTypeOnly))) uses.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) uses.push(node.arguments[0].text);
    ts.forEachChild(node, visit);
  };
  visit(source);
  const info = { actions, files: [...new Set(uses.map((u) => fileOf(u, file)).filter(Boolean))].filter((f) => /\.[mc]?[jt]sx?$/.test(f)) };
  read.set(file, info);
  return info;
}

const routes = globSync("app/**/route.{ts,tsx,js}", { cwd: root }).map((r) => join(root, r)).sort();
const wrong = [];
for (const route of routes) {
  const from = new Map([[route, null]]);
  for (const file of from.keys()) {
    const info = fileInfo(file);
    if (info.actions) {
      const way = [];
      for (let f = file; f; f = from.get(f)) way.unshift(relative(root, f));
      wrong.push(way);
      continue;
    }
    for (const next of info.files) if (!from.has(next)) from.set(next, file);
  }
}

if (wrong.length) {
  console.error("A route handler reaches server actions, so Next may pass someone's save to the route, where it is lost (scripts/check-actions.mjs):\n");
  for (const way of wrong) console.error(`  ${way.join("\n    -> ")}\n`);
  console.error("Move the work into a plain module, and call that from the action and from the route. Mark an import of types with `type`.");
  process.exit(1);
}
console.log(`check:actions: ok (${routes.length} route handlers, none of them reaches a server action)`);
