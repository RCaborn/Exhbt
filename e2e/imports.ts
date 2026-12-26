import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/*
 * Follows the imports in the app's own files, for the tests that say one file must stay out of another's reach. It opens
 * no page.
 */

export const ROOT = path.resolve(__dirname, "..");

function fileOf(from: string, spec: string): string | null {
  if (!/^(@\/|\.)/.test(spec)) return null;
  const at = spec.startsWith("@/") ? path.join(ROOT, spec.slice(2)) : path.resolve(ROOT, path.dirname(from), spec);
  const file = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((x) => at + x).find((f) => existsSync(f) && statSync(f).isFile());
  return file && /\.tsx?$/.test(file) ? path.relative(ROOT, file) : null;
}

const STATIC = /^(?:import|export)\s+(?!type\b)(?:[^;"']*?\sfrom\s+)?["']([^"']+)["']/gm;
const LAZY = /\bimport\(\s*["']([^"']+)["']\s*\)/g;

export const isActions = (file: string) => /^"use server"/m.test(readFileSync(path.join(ROOT, file), "utf8"));

/**
 * Every file reached by imports that are not `import type`, each with the file that imports it.
 *   "browser"  what a browser is sent at once: not what `import()` holds back, and nothing past a server action's file,
 *              which is a call to the server.
 *   "server"   what the server can run: both of those as well.
 *   "build"    what the server's build must put with it: past an action's file, but not what `import()` holds back.
 */
export function reached(entry: string, where: "browser" | "server" | "build" = "browser"): Map<string, string> {
  const from = new Map([[entry, ""]]);
  for (const file of from.keys()) {
    if (where === "browser" && isActions(file)) continue;
    const code = readFileSync(path.join(ROOT, file), "utf8");
    for (const [, spec] of [...code.matchAll(STATIC), ...(where === "server" ? code.matchAll(LAZY) : [])]) {
      const next = fileOf(file, spec!);
      if (next && !from.has(next)) from.set(next, file);
    }
  }
  return from;
}

/** Files that a browser draws ("use client"). The server draws them too, once, and calls nothing in them. */
const isBrowsers = (file: string) => /^["']use client["']/m.test(readFileSync(path.join(ROOT, file), "utf8"));

/**
 * What the server's own code asks for: each file that can run there, with everything it imports, now or later, as it is written.
 * The way in is every page, route and action. It stops at a browser's component.
 */
export function onServer(files: readonly string[]): Map<string, string[]> {
  const asks = new Map<string, string[]>(), next = files.filter((f) => !isBrowsers(f));
  for (const file of next) {
    if (asks.has(file)) continue;
    const code = readFileSync(path.join(ROOT, file), "utf8"), specs = [...code.matchAll(STATIC), ...code.matchAll(LAZY)].map(([, spec]) => spec!);
    asks.set(file, specs.map((spec) => fileOf(file, spec) ?? spec));
    next.push(...specs.flatMap((spec) => fileOf(file, spec) ?? []).filter((f) => !isBrowsers(f)));
  }
  return asks;
}

/** The style sheets a browser is sent with those files. */
export const stylesOf = (entry: string): string[] =>
  [...reached(entry).keys()].flatMap((file) =>
    [...readFileSync(path.join(ROOT, file), "utf8").matchAll(STATIC)].flatMap(([, spec]) => (spec!.endsWith(".css") ? [spec!.startsWith("@/") ? spec!.slice(2) : path.join(path.dirname(file), spec!)] : [])),
  );

export const wayTo = (from: Map<string, string>, file: string): string => (from.get(file) ? `${wayTo(from, from.get(file)!)} > ${file}` : file);
