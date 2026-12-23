import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { expect } from "@playwright/test";

/** What the graph specs share. The specs that open no page are pure: files in, a graph out. */
export const FIXTURES = join(process.cwd(), "e2e/fixtures/graphs");
export const SAMPLES = join(FIXTURES, "samples");

/** Twelve made-up student projects, one folder each: the files a person would send. */
export const dirs = () => readdirSync(SAMPLES).sort();
/** One project's files, ready for the reader. The one big table is kept zipped. */
export const filesOf = (dir: string) =>
  readdirSync(join(SAMPLES, dir)).map((f) => {
    const b = readFileSync(join(SAMPLES, dir, f));
    return { name: f.replace(/\.gz$/, ""), bytes: new Uint8Array(f.endsWith(".gz") ? gunzipSync(b) : b) };
  });

/** One check with a name. All of a test's checks run, so one failure doesn't hide the next. */
export const is = (name: string, ok: boolean, more = "") => expect.soft(ok, more ? `${name}\n${more}` : name).toBe(true);
