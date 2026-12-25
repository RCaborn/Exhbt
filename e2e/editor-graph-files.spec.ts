import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Request } from "@playwright/test";
import { emptyDoc } from "../lib/exhbt/blocks";
import { checkGraph, newGraphSection } from "../lib/graph-check";
import { sayRight } from "../lib/graph-recipe";
import { expect, test } from "./editor-test";
import { FIXTURES } from "./graphs";
import { freshName, openDoc } from "./page-editor";

// A graph from a file of the person's own is made in their browser (decision 0046): the reader comes only once a file is
// chosen, nothing is sent until a graph is, and a file nobody can read is answered in words. Each kind of file goes through
// the whole of it here, because the engine's own tests read files outside a browser.

const at = (...p: string[]) => readFileSync(join(FIXTURES, ...p));
const section = () => {
  const k = JSON.parse(at("kept", "97.json").toString()) as { plain: { recipe: never; data: never }; every: { recipe: never; data: never } | null; show: string }, g = k.show === "every" ? k.every! : k.plain;
  const c = checkGraph(g.recipe, g.data);
  if (!c.ok) throw new Error(c.why);
  return sayRight(newGraphSection("graph-1", c, c.rows && { in: c.rows }, { ask: { questions: [], marked: [] } }));
};
/** What went out that isn't one of the site's own scripts, faces or pictures being fetched. */
const isCode = (r: Request) => /\/_next\/static\//.test(r.url());

for (const [what, name, bytes, says] of [
  ["a PDF", "paints.pdf", () => at("pdf", "t-two-col.pdf"), null],
  ["a Word file", "paint.docx", () => at("files", "paint.docx"), /Days to fade/],
  // Two tables, one of them under headings on two lines with cells joined, and words that say what neither of them holds.
  ["a report with two tables in it", "reminders.docx", () => at("files", "reminders.docx"), /^Use this graph: /],
  ["a spreadsheet", "paint.xlsx", () => at("files", "paint.xlsx"), /Days to fade/],
  ["a CSV", "paint.csv", () => at("files", "paint.csv"), /Days to fade/],
  ["sixty pages of PDF", "sixty.pdf", () => at("files", "sixty.pdf"), /^Use this graph: Week 1, Week 2 and \d+ more$/],
  ["a scan", "scan.pdf", () => at("pdf", "scan.pdf"), "scan.pdf looks like a scan: it holds pictures of pages, so there are no numbers to read."],
  ["a locked file", "locked.pdf", () => at("small", "locked.pdf"), "locked.pdf is locked with a password. Save a copy without the password and add that."],
  ["an empty file", "marks.xlsx", () => Buffer.alloc(0), "marks.xlsx is empty. Open it to check, then save it again and add that."],
  ["a file cut short", "marks.xlsx", () => at("files", "paint.xlsx").subarray(0, 2000), "We couldn't read marks.xlsx."],
] as const)
  test(`${what} is read in the browser, and nothing is sent until a graph is chosen`, async ({ page }) => {
    await openDoc(page, freshName("graphread"), { ...emptyDoc(), title: "Which depth wins?", sections: [section()] });
    await page.getByRole("button", { name: "Edit graph: Graph 1", exact: true }).click();
    const s = page.locator('dialog[data-sheet="chart"]');
    await expect(s.locator(".graph")).toBeVisible();
    const part = s.locator("summary", { hasText: /^Numbers$/ });
    await part.click();
    await page.waitForLoadState("networkidle");
    const code: number[] = [], sent: string[] = [];
    const size = async (r: Request) => (await r.response())?.body().then((b) => b.length, () => 0) ?? 0;
    const heard: Promise<unknown>[] = [];
    page.on("request", (r) => {
      if (isCode(r)) heard.push(size(r).then((n) => code.push(n)));
      else if (!/^(?:blob|data):/.test(r.url())) sent.push(`${r.method()} ${r.url()}`);
    });
    const from = Date.now();
    await s.getByLabel("A file with your numbers").setInputFiles({ name, mimeType: "application/octet-stream", buffer: bytes() });
    if (typeof says === "string") await expect(s).toContainText(says, { timeout: 30_000 });
    else {
      const first = s.getByRole("list", { name: "Graphs to choose from" }).getByRole("listitem").first();
      await expect(first).toBeVisible({ timeout: 30_000 });
      if (says) await expect(first.getByRole("button")).toHaveAccessibleName(says);
      await expect(first.locator("svg").first(), "with its picture to choose by").toBeVisible();
    }
    const took = Date.now() - from;
    await Promise.all(heard);
    console.log(`READ ${name}: ${took} ms, ${code.length} scripts, ${Math.round(code.reduce((a, b) => a + b, 0) / 1024)} KB of code before it is packed`);
    expect(code.length, "the reader comes with the file and wasn't there before").toBeGreaterThan(0);
    expect(sent, "nothing goes out while the file is read").toEqual([]);
    expect(took, "a long file isn't a long wait").toBeLessThan(20_000);
  });
