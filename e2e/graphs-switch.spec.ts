import { readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { graphsOn } from "../lib/graphs-switch";
import { reached, ROOT, wayTo } from "./imports";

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
