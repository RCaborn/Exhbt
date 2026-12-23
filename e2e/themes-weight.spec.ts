import { expect, test } from "@playwright/test";
import { reached, wayTo } from "./imports";

/*
 * What a page on an earlier look downloads (decision 0047). The eight new themes are 100 KB of data, styles and drawing
 * code, and with the switch off nobody may be sent it: browser code gets a theme's data from the server and its drawing
 * code by `import()` (components/portfolio/themes/pages-lazy.tsx). This follows the imports a browser would, from each
 * entry that is drawn in the browser, and names the way in if one of the new themes' own files can be reached.
 */

const ENTRIES = [
  "components/home/LookPreview.tsx",
  "components/portfolio-editor/PortfolioGate.tsx",
  "components/portfolio-editor/PortfolioEditor.tsx",
  "components/exhbt-editor/EditorShell.tsx",
  "app/(app)/portfolio/Builder.tsx",
];
const HELD_BACK = [/^lib\/(every-theme|portfolio-themes-new|name-fit|name-widths)\.ts$/, /^components\/portfolio\/themes\/(?!pages-lazy)/, /^components\/charts\/themed\//, /^components\/portfolio\/Theme(Swatch|Dock)\.tsx$/, /\/(ThemesPanel|StepTheme)\.tsx$/, /^components\/exhbt\/project-(dress|sheet)\.tsx?$/];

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
