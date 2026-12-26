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

/** What next.config.ts does to a build: the files it gives a layer of their own, and what it leaves out. */
function built(isServer: boolean, nextRuntime?: string) {
  const config = { module: { rules: [] as { test: RegExp; layer: string }[] }, resolve: { alias: {} as Record<string, unknown> } };
  nextConfig.webpack!(config, { isServer, nextRuntime } as never);
  return { rules: config.module.rules, gone: Object.keys(config.resolve.alias).filter((name) => config.resolve.alias[name] === false) };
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
  for (const other of [built(false), built(true, "edge")]) expect(other).toEqual({ rules: [], gone: [] });
});

test("the one copy of the engine has nothing in it that differs between a page, an action and a browser's component", () => {
  const { rules } = built(true, "nodejs");
  expect(rules).toHaveLength(1);
  // Next's own name. A new version that called it something else would build three copies again.
  expect(rules[0]!.layer).toBe(WEBPACK_LAYERS.shared);
  expect(WEBPACK_LAYERS.GROUP.bundled).toContain(WEBPACK_LAYERS.shared as never);
  const engine = ["lib/graphs", "components/graphs"].flatMap(filesIn).filter((f) => rules[0]!.test.test(path.join(ROOT, f)));
  expect(engine.length).toBeGreaterThan(300);
  const parted = /^["']use (?:client|server)["']|from ["'](?:react|react-dom|next|server-only|client-only)(?:\/[^"']*)?["']|import ["'](?:server|client)-only["']/m;
  expect(engine.filter((f) => parted.test(readFileSync(path.join(ROOT, f), "utf8")))).toEqual([]);
});
