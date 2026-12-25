import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { expect } from "@playwright/test";

/** What the graph specs share. The specs that open no page are pure: files in, a graph out. */
export const FIXTURES = join(process.cwd(), "e2e/fixtures/graphs");
export const SAMPLES = join(FIXTURES, "samples");

/** Made-up student projects, one folder each: the files a person would send. Twelve in samples, thirty-six in more. */
export const dirs = (from = SAMPLES) => readdirSync(from).sort();
/** The number a project's folder starts with. */
export const nameOf = (dir: string) => /^\d+/.exec(dir)?.[0] ?? dir;
/** One project's files, ready for the reader. A big table is kept zipped. */
export const filesOf = (dir: string, from = SAMPLES) =>
  readdirSync(join(from, dir)).map((f) => {
    const b = readFileSync(join(from, dir, f));
    return { name: f.replace(/\.gz$/, ""), bytes: new Uint8Array(f.endsWith(".gz") ? gunzipSync(b) : b) };
  });

/** One check with a name, and what was found for whoever reads the failure. All of a test's checks run, so one failure doesn't hide the next. */
export const is = (name: string, ok: boolean, ...found: (string | number | null | undefined)[]) => {
  const more = found.filter((f) => f !== "" && f !== null && f !== undefined).join("\n");
  expect.soft(ok, more ? `${name}\n${more}` : name).toBe(true);
};
