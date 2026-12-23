import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

/*
 * What a page on an earlier look downloads (decision 0047). The eight new themes are 100 KB of data, styles and drawing
 * code, and with the switch off nobody may be sent it: browser code gets a theme's data from the server and its drawing
 * code by `import()` (components/portfolio/themes/pages-lazy.tsx). This follows the imports a browser would, from each
 * entry that is drawn in the browser, and names the way in if one of the new themes' own files can be reached.
 */

const ROOT = path.resolve(__dirname, "..");
const ENTRIES = [
  "components/home/LookPreview.tsx",
  "components/portfolio-editor/PortfolioGate.tsx",
  "components/portfolio-editor/PortfolioEditor.tsx",
  "components/exhbt-editor/EditorShell.tsx",
  "app/(app)/portfolio/Builder.tsx",
];
const HELD_BACK = [/^lib\/(every-theme|portfolio-themes-new|name-fit|name-widths)\.ts$/, /^components\/portfolio\/themes\/(?!pages-lazy)/, /^components\/charts\/themed\//, /^components\/portfolio\/Theme(Swatch|Dock)\.tsx$/, /\/(ThemesPanel|StepTheme)\.tsx$/, /^components\/exhbt\/project-(dress|sheet)\.tsx?$/];

function fileOf(from: string, spec: string): string | null {
  if (!/^(@\/|\.)/.test(spec)) return null;
  const at = spec.startsWith("@/") ? path.join(ROOT, spec.slice(2)) : path.resolve(ROOT, path.dirname(from), spec);
  const file = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((x) => at + x).find((f) => existsSync(f) && statSync(f).isFile());
  return file && /\.tsx?$/.test(file) ? path.relative(ROOT, file) : null;
}

/** Every file reached by imports that are neither `import type` nor `import()`, each with the file that imports it. A server action's file is a call to the server, so nothing past it is sent. */
function reached(entry: string): Map<string, string> {
  const from = new Map([[entry, ""]]);
  for (const file of from.keys()) {
    const code = readFileSync(path.join(ROOT, file), "utf8");
    if (/^"use server"/m.test(code)) continue;
    for (const [, spec] of code.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^;"']*?\sfrom\s+)?["']([^"']+)["']/gm)) {
      const next = fileOf(file, spec!);
      if (next && !from.has(next)) from.set(next, file);
    }
  }
  return from;
}
const wayTo = (from: Map<string, string>, file: string): string => (from.get(file) ? `${wayTo(from, from.get(file)!)} > ${file}` : file);

for (const entry of ENTRIES) {
  test(`${entry} is sent nothing that only a new theme needs`, () => {
    const from = reached(entry);
    expect(from.size, "the imports were followed").toBeGreaterThan(20);
    expect([...from.keys()].filter((f) => HELD_BACK.some((x) => x.test(f))).map((f) => wayTo(from, f))).toEqual([]);
  });
}

test("the same walk finds them from the server's own file, so it can see what it is for", () => {
  const found = [...reached("components/portfolio/themes/pages.tsx").keys()].filter((f) => HELD_BACK.some((x) => x.test(f)));
  expect(found).toContain("components/portfolio/themes/home-css.ts");
  expect(found).toContain("components/charts/themed/ThemedChart.tsx");
});
