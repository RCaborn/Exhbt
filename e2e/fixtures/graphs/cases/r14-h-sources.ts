import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { FORMS } from "./where";

const root = FORMS,
  walk = (d: string): string[] =>
    readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : f.endsWith(".ts") ? [join(d, f)] : []));
/** Every form's code, comments left out, so that a test can look at the words it prints. */
export const SOURCES: [string, string][] = walk(root).map((f) => [
  f.slice(root.length + 1),
  readFileSync(f, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, ""),
]);
