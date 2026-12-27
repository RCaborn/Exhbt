import { expect, test, type Page } from "@playwright/test";
import type { SectionOf } from "../lib/exhbt/blocks";
import { numbers } from "../components/graphs/numbers";
import { twinOf } from "../lib/graph-twin";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import { keptWhole, mayScroll, tableLetters } from "../components/charts/table-letters";
import { project, sectionOf } from "./graphs-reading";

/*
 * A small table on a visitor's page, and the one behind "See the numbers". A word is never cut in two to make a column fit
 * a phone: the letters get smaller, and past that the table scrolls in its own box, where a finger and a keyboard can both
 * reach the rest of it.
 */

const LOOKS = ["exhbt2", "plate", "night2", "ledger2", "exhbt", "mono"];
const table = (columns: string[], rows: string[][]): SectionOf<"graph"> => ({ id: "graph", kind: "graph", chart: { kind: "table", title: "What each group said", columns, rows, highlight: 0 } });
const LONG = table(
  ["Recommendation", "Respondents", "Concentration", "Temperature", "Understanding"],
  [
    ["Refrigerated overnight", "Undergraduates", "Overconcentrated", "Uncomfortable", "Misunderstood"],
    ["Room temperature", "Postgraduates", "0.25", "21", "Straightforward"],
  ],
);
const SHORT = table(["Desk", "Wait, minutes"], [["West", "4"], ["East", "9"]]);
const UNITS = table(["Batch", "Fill weight", "Lower limit", "Middle", "Upper limit"], [["Batch 1", "341.1 g", "335.6 g", "340.5 g", "345.4 g"], ["Batch 2", "339.8 g", "335.6 g", "340.5 g", "345.4 g"]]);

/** Words that stand on more than one line, and boxes wider than the room they have that nobody can scroll. */
const broken = (page: Page, box: string) =>
  page.locator(box).evaluateAll((all) => {
    const out: string[] = [];
    for (const t of all.flatMap((e) => [...e.querySelectorAll("table")])) {
      const walk = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        // The caption is for a screen reader, in a box one pixel wide.
        if (n.parentElement!.closest("caption")?.clientWidth === 1) continue;
        for (const m of (n.textContent ?? "").matchAll(/\S+/g)) {
          const r = document.createRange();
          r.setStart(n, m.index);
          r.setEnd(n, m.index + m[0].length);
          const tops = new Set([...r.getClientRects()].filter((b) => b.width > 0).map((b) => Math.round(b.top)));
          // A hyphen is somewhere a word may end a line.
          if (tops.size > 1 && !/[-\u2013\u2014/]/.test(m[0])) out.push(`"${m[0]}" is cut in two`);
        }
        const td = n.parentElement!.closest("td"), figure = /^[-+\u2212]?[£$€]?\d[\d,.]*[\s\u00a0]\S{1,8}$/.test(td?.textContent?.trim() ?? "");
        const all = document.createRange();
        all.selectNodeContents(n);
        if (figure && new Set([...all.getClientRects()].filter((b) => b.width > 0).map((b) => Math.round(b.top))).size > 1) out.push(`"${n.textContent}" is parted from its unit`);
      }
      const room = t.parentElement!;
      if (t.offsetWidth > room.clientWidth + 1 && !/auto|scroll/.test(getComputedStyle(room).overflowX)) out.push(`the table is ${t.offsetWidth - room.clientWidth} px past its box`);
      if (room.scrollWidth > room.clientWidth + 1 && room.tabIndex !== 0) out.push("a keyboard can't reach the rest of it");
    }
    if (document.documentElement.scrollWidth > innerWidth) out.push("the page scrolls sideways");
    return out;
  });

for (const look of LOOKS)
  test(`${look}: a table's headings and cells break only between words, at every width`, async ({ page, request }) => {
    const username = `tables-${look}`, r = await request.post("/dev/portfolio-parity", {
      data: { username, look, plan: "max", person: { name: "Alex McNeil", headline: "Student" }, featured: null, jobLinks: [], exhbts: [["long", LONG], ["short", SHORT], ["units", UNITS], ["numbers", sectionOf("97")]].map(([key, s]) => ({ key, slug: key, doc: project(s as SectionOf<"graph">) })) },
    });
    expect(r.ok(), await r.text()).toBe(true);
    for (const width of [320, 390, 820, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      for (const key of ["long", "short", "units"]) {
        await page.goto(`/p/${username}/${key}`);
        await expect(page.locator('[data-part="graph"] table').first()).toBeAttached();
        await page.evaluate(() => document.fonts.ready);
        expect(await broken(page, '[data-part="graph"]'), `${key} at ${width}`).toEqual([]);
      }
      if (look === "exhbt" || look === "mono") continue;
      await page.goto(`/p/${username}/numbers`);
      const see = page.locator(".graph button.graph-see");
      await see.click();
      await expect(see).toHaveAttribute("aria-expanded", "true");
      expect(await broken(page, ".graph .gx-sr"), `See the numbers at ${width}`).toEqual([]);
    }
  });

test("a table is called wide by its longest words, headings and all", () => {
  expect(tableLetters(["Desk", "Wait, minutes"], [["West", "4"]])).toBe(4 + 7);
  expect(tableLetters(["a", "b"], [["one-two three", ""]])).toBe(7 + 1);
  // A number and its unit are one word here, and "4 of 5" is still three.
  expect(tableLetters(["a", "b"], [["x", "341.1 g"]])).toBe(1 + 7);
  expect([keptWhole("341.1 g"), keptWhole("\u22123 °C"), keptWhole("4 of 5"), keptWhole("2 green teas"), keptWhole("West 4")]).toEqual(["341.1\u00a0g", "\u22123\u00a0°C", "4 of 5", "2 green teas", "West 4"]);
  const c = LONG.chart as { columns: string[]; rows: string[][] };
  expect(mayScroll(tableLetters(c.columns, c.rows), c.columns.length)).toBe(true);
  expect(mayScroll(tableLetters(["Desk", "Wait, minutes"], [["West", "4"]]), 2)).toBe(false);
});

/** Benches in a park, one row each, on a graph whose own table leaves some of them out past a number. */
const benches = async (n: number) => {
  const rows = Array.from({ length: n }, (_, i) => [`Bench ${i + 1}`, 51.4 + (i % 14) * 0.004, -0.2 + Math.floor(i / 14) * 0.006, 10 + ((i * 7) % 60)]);
  const m = await material("benches.csv", [["Bench", "Latitude", "Longitude", "Visits a day"], ...rows], "# Benches\n\nSome benches were busier than others.");
  return drawn("places", m, { title: "Some benches were busier than others", rowIs: "bench", rowsAre: "benches" })!;
};
test("a table that leaves rows out says how many, and one that leaves none out says nothing", async () => {
  const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const long = await benches(140), t = numbers(long), shown = t.split('<tr><th scope="row">').length - 1, all = /The first (\d+) of (\d+) rows\. (\d+) more aren't shown\./.exec(words(t))!;
  expect(all, words(t).slice(-300)).toBeTruthy();
  const [, first, every, left] = all.map(Number) as [number, number, number, number];
  expect(first).toBe(shown);
  expect(first + left).toBe(every);
  expect(every).toBeGreaterThanOrEqual(140);
  const twin = twinOf(long.recipe, long.data), few = await benches(12);
  if (twin.kind !== "table") throw new Error(twin.kind);
  const last = /^And (\d+) more rows$/.exec(twin.rows.at(-1)![0]!)!;
  expect(last, twin.rows.at(-1)![0]).toBeTruthy();
  expect(twin.rows.length - 1 + Number(last[1])).toBe(every);
  expect(words(numbers(few))).not.toMatch(/aren't shown|isn't shown/);
});
