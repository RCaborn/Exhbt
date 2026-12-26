import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { WEBPACK_LAYERS } from "next/dist/lib/constants";
import { graphsOn } from "../lib/graphs-switch";
import nextConfig from "../next.config";
import { isActions, onServer, reached, ROOT, wayTo } from "./imports";

// The graph engine's switch (decision 0046), run exactly as it ships. No page is opened.

test("off unless EXHBT_GRAPHS is exactly on", () => {
  expect(graphsOn(undefined)).toBe(false);
  for (const v of ["", "off", "ON", "On", " on", "true", "1", "yes"]) expect(graphsOn(v), JSON.stringify(v)).toBe(false);
  expect(graphsOn("on")).toBe(true);
});

test("the variable is read when asked, so it changes without a deploy", () => {
  const was = process.env.EXHBT_GRAPHS;
  try {
    delete process.env.EXHBT_GRAPHS;
    expect(graphsOn()).toBe(false);
    process.env.EXHBT_GRAPHS = "on";
    expect(graphsOn()).toBe(true);
  } finally {
    if (was === undefined) delete process.env.EXHBT_GRAPHS;
    else process.env.EXHBT_GRAPHS = was;
  }
});

test("no page, route or action carries the half that reads files", () => {
  // It runs in a browser, once there are files to read. The lab's page asked the engine for one sentence and put all of it, with a reader for PDFs and
  // one for Word, on the server: a megabyte of the ten Cloudflare takes.
  const READS = "lib/graphs/read.ts";
  const files = (readdirSync(path.join(ROOT, "app"), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join("app", f));
  expect(files.length).toBeGreaterThan(150);
  expect(files.map((f) => reached(f, "build")).filter((from) => from.has(READS)).map((from) => wayTo(from, READS))).toEqual([]);
  // The same walk sees it from the two doors a browser opens.
  for (const door of ["lib/graph-maker/steps.ts", "components/exhbt-editor/figures/graph/from-files.ts"]) expect(reached(door, "build").has(READS), door).toBe(true);
});

type Rule = { test?: RegExp; layer?: string; issuerLayer?: string; use?: string; exclude?: unknown; oneOf?: Rule[] };
type Plugin = { apply(compiler: unknown): void };
/** What next.config.ts does to a build: the rule it adds, what it does to Next's own two sorts of rule, what it leaves out, and what it adds beside them. */
function built(isServer: boolean, nextRuntime?: string) {
  const forOne: Rule = { issuerLayer: "rsc", use: "a loader" }, forAll: Rule = { use: "a loader" }, only: Rule = { issuerLayer: "rsc" };
  const config = { module: { rules: [{ oneOf: [forOne, forAll] }, only] as Rule[] }, plugins: [] as Plugin[], resolve: { alias: {} as Record<string, unknown> } };
  nextConfig.webpack!(config, { isServer, nextRuntime } as never);
  const gone = Object.keys(config.resolve.alias).filter((name) => config.resolve.alias[name] === false);
  return { rules: config.module.rules.slice(2), passes: [forOne, forAll, only].map((r) => r.exclude), plugins: config.plugins, gone };
}
/** What those additions say of a build that holds these files. */
function saidOf(plugins: Plugin[], files: string[]) {
  const errors: Error[] = [];
  let finish = (modules: { resource?: string }[]) => void modules;
  const hooks = { finishModules: { tap: (_: string, fn: typeof finish) => void (finish = fn) } };
  for (const p of plugins) {
    p.apply({ hooks: { compilation: { tap: (_: string, fn: (c: unknown) => void) => fn({ errors, hooks }) } } });
    finish([{}, ...files.map((resource) => ({ resource }))]);
  }
  return errors.map((e) => e.message);
}
const filesIn = (folder: string) =>
  (readdirSync(path.join(ROOT, folder), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(folder, f));

test("what the server's build leaves out is asked for by nothing that runs there", () => {
  const { gone } = built(true, "nodejs"), left = gone.map((g) => (path.isAbsolute(g) ? path.relative(ROOT, g) : g));
  expect(left).toEqual(expect.arrayContaining(["unpdf", "mammoth", "jszip", "lib/graph-maker/steps.ts"]));
  for (const g of gone.filter((g) => path.isAbsolute(g))) expect(existsSync(g), g).toBe(true);
  // The ways in: the files Next calls by their names, and every action. A plain file in app/ that only a browser's component asks for is none.
  const called = filesIn("app").filter((f) => /^(?:page|layout|template|default|loading|error|global-error|not-found|route|sitemap|robots|manifest|icon|apple-icon|opengraph-image)\.tsx?$/.test(path.basename(f)));
  const asks = onServer([...called, "middleware.ts", ...["app", "lib", "components"].flatMap(filesIn).filter(isActions)]);
  expect(called.length).toBeGreaterThan(100);
  expect(asks.size).toBeGreaterThan(400);
  expect(asks.has("lib/store.ts")).toBe(true);
  expect([...asks].flatMap(([file, specs]) => specs.filter((s) => left.includes(s)).map((s) => `${file} asks for ${s}`))).toEqual([]);
  // A browser is sent all of it, and so is a server that runs at the edge.
  for (const other of [built(false), built(true, "edge")]) expect(other).toEqual({ rules: [], passes: [undefined, undefined, undefined], plugins: [], gone: [] });
});

test("the one copy of the engine has nothing in it that differs between a page, an action and a browser's component", () => {
  const { rules, passes } = built(true, "nodejs");
  expect(rules).toHaveLength(1);
  // A rule of Next's that asks who a file is for passes the engine by. The others, and one that brings no loader, stay as they were.
  expect(passes).toEqual([[rules[0]!.test], undefined, undefined]);
  // Next's own name. A new version that called it something else would build three copies again.
  expect(rules[0]!.layer).toBe(WEBPACK_LAYERS.shared);
  expect(WEBPACK_LAYERS.GROUP.bundled).toContain(WEBPACK_LAYERS.shared as never);
  const engine = ["lib/graphs", "components/graphs"].flatMap(filesIn).filter((f) => rules[0]!.test!.test(path.join(ROOT, f)));
  expect(engine.length).toBeGreaterThan(300);
  const parted = /^["']use (?:client|server)["']|from ["'](?:react|react-dom|next|server-only|client-only)(?:\/[^"']*)?["']|import ["'](?:server|client)-only["']/m;
  expect(engine.filter((f) => parted.test(readFileSync(path.join(ROOT, f), "utf8")))).toEqual([]);
});

test("a build that holds a file of the engine twice stops, and names the file", () => {
  // Each copy has its own list of the kinds of graph it can draw: one is filled and the other is asked, and every graph on the page is refused.
  const { plugins } = built(true, "nodejs"), forms = path.join(ROOT, "lib/graphs/forms/index.ts"), store = path.join(ROOT, "lib/store.ts");
  expect(saidOf(plugins, [forms, store, store])).toEqual([]);
  const [said, ...more] = saidOf(plugins, [forms, store, forms]);
  expect(more).toEqual([]);
  expect(said).toContain("lib/graphs/forms/index.ts is in the server's build twice");
});
