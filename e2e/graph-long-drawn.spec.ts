import "../lib/graphs/forms/all";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createElement, type FunctionComponent, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { projectDress } from "../components/exhbt/project-dress";
import type { SectionOf } from "../lib/exhbt/blocks";
import { themeById } from "../lib/every-theme";
import { rowsFileOf } from "../lib/graph-recipe";
import type { PlotData } from "../lib/graphs/recipe";
import { sectionOf } from "./graphs-reading";

// What a visitor's page draws for a graph with more than 400 rows, without a browser: the page is handed the rows of the graph's own file (graphFiles,
// lib/graph-store.ts) and draws the graph itself, in a newer look and an earlier one. Without the file the plain chart stands in. So the editor and the
// publish step have nothing to say about a plain version any more. The pages themselves are e2e/graph-long.spec.ts.

const FILE = "11111111-2222-4333-8444-555555555555";
/** The largest sample, 4,986 readings, as the site keeps it: the recipe points at a file, and the rows are apart. */
function long(): { section: SectionOf<"graph">; rows: PlotData } {
  const g = sectionOf("06"), rows = (g.recipe!.data as { in: PlotData }).in;
  return { section: { ...g, recipe: { ...g.recipe!, data: { file: FILE, rows: rows.rows } } }, rows };
}
const theme = (id: string) => themeById(id)!;
/**
 * The test runner gives JSX a form of its own. React's own elements are made of it here, and a component is handed to React to call, so that one with
 * hooks (the graph's touch) is drawn as a server draws it.
 */
const made = new Map<unknown, FunctionComponent<object>>();
const real = (n: unknown): ReactNode => {
  if (Array.isArray(n)) return n.map(real);
  if (!n || typeof n !== "object" || !("__pw_type" in n)) return n as ReactNode;
  const { type, props, key } = n as unknown as { type: string | ((p: object) => unknown); props: { children?: unknown }; key?: string };
  if (typeof type !== "function") return createElement(type, { ...props, key }, ...[props.children].flat().map(real));
  if (!made.has(type)) made.set(type, (p: object) => real(type(p)));
  return createElement(made.get(type)!, { ...props, key });
};
const drawn = (id: string, files?: Parameters<typeof projectDress>[1]) => {
  const { section } = long();
  return renderToStaticMarkup(real(projectDress(theme(id), files).chart!(section.chart, section)));
};

for (const look of ["exhbt2", "night2", "ledger2", "exhbt", "mono"])
  test(`${look}: with its file a long graph is drawn as the graph, and without it as the plain chart`, () => {
    const { section, rows } = long();
    expect(rows.rows).toBeGreaterThan(400);
    expect(rowsFileOf(section.recipe)).toBe(FILE);
    const html = drawn(look, new Map([[FILE, { rows, url: "/dev/files/rows" }]]));
    expect(html).toContain("gx-plot");
    expect(html).toMatch(/class="[^"]*\bgraph\b/);
    expect(html).toContain("1,207");
    expect(html).not.toMatch(/NaN|undefined/);
    // The file can't be read: no drawing from rows, and the numbers of the title are still there.
    for (const none of [undefined, new Map()]) {
      const plain = drawn(look, none);
      expect(plain).not.toContain("gx-plot");
      expect(plain).toContain("1,207");
    }
  });

test("neither the editor's sheet nor the publish step speaks of a plain version", () => {
  const at = "components/exhbt-editor/figures/graph/";
  for (const f of ["GraphBody.tsx", "PublishGraphs.tsx"]) expect(readFileSync(at + f, "utf8"), f).not.toMatch(/plain version|data-publish-plain|more than 400 rows, so/);
  // The publish step draws a long graph from the rows in its file, as the page will.
  expect(readFileSync(`${at}PublishGraphs.tsx`, "utf8")).toMatch(/rowsOnce\(file, fetch\)/);
});
