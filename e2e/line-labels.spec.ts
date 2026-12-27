import { expect, test } from "@playwright/test";
import { LIMITS, SCHEMA_VERSION } from "../lib/exhbt/blocks";

/*
 * The labels along the foot of a line graph in the earlier looks (components/charts/LineChart.tsx): those that show never run
 * into each other, and the first and the last are always there. One page holds a graph for every number of points a line graph
 * may have, and each test has labels of another length. Before this, weeks with a long name ran into one another on a phone.
 */

const { min, max } = LIMITS.charts.line.rows;
const POINTS = Array.from({ length: max - min + 1 }, (_, k) => min + k);
const SAID: Record<string, (j: number) => string> = {
  "a number": (j) => `${j + 1}`,
  "a week": (j) => `Week ${j + 1}`,
  "a day": (j) => `${j + 11} October`,
  "a whole week": (j) => `${j + 1} to ${j + 7} Nov`,
};

for (const [name, say] of Object.entries(SAID)) {
  test(`the labels under a line graph keep apart: ${name}`, async ({ page }) => {
    const username = `weeks-${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`;
    const graphs = POINTS.map((n) => ({
      id: `graph-${n}`,
      kind: "graph",
      chart: { kind: "line", title: `Visits, ${n} points`, series: ["This year"], rows: Array.from({ length: n }, (_, j) => ({ label: say(j), values: [40 + ((j * 17) % 23)] })) },
    }));
    const doc = {
      schemaVersion: SCHEMA_VERSION,
      title: "Would a second till help?",
      context: "Year 2 module",
      skills: [],
      gap: [{ t: "Queues ran long at lunch." }],
      flow: [{ step: "Timed the queue" }, { step: "Added a till" }, { step: "Timed it again" }],
      sections: graphs,
    };
    const made = await page.request.post("/dev/parity", { data: { username, slug: "weeks", doc } });
    expect(made.status(), await made.text()).toBe(200);
    await page.goto(`/p/${username}/weeks`);
    await expect(page.locator("article[data-exhbt-page]")).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    for (const width of [360, 390, 820, 1100, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const seen = await page.evaluate((labels) => {
        const graphs = [...document.querySelectorAll("article[data-exhbt-page] figure")];
        return graphs.map((g) =>
          [...g.querySelectorAll("span")]
            .filter((s) => labels.includes(s.textContent ?? "") && getComputedStyle(s).position === "absolute" && s.getClientRects().length > 0)
            .map((s) => ({ says: s.textContent!, left: s.getBoundingClientRect().left, right: s.getBoundingClientRect().right }))
            .sort((a, b) => a.left - b.left),
        );
      }, Array.from({ length: max }, (_, j) => say(j)));
      expect(seen.length, `${width} wide`).toBe(POINTS.length);
      for (const [k, labels] of seen.entries()) {
        const n = POINTS[k]!, where = `${n} points, ${width} wide: ${labels.map((l) => l.says).join(" | ")}`;
        expect(labels[0]?.says, where).toBe(say(0));
        expect(labels.at(-1)?.says, where).toBe(say(n - 1));
        for (let i = 1; i < labels.length; i++) expect(labels[i]!.left - labels[i - 1]!.right, where).toBeGreaterThan(1);
      }
    }
  });
}
