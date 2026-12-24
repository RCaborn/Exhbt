import { emptyDoc, type ExhbtDoc } from "../lib/exhbt/blocks";
import type { Chart } from "../lib/exhbt/charts";
import { NEW_THEMES } from "../lib/every-theme";
import { expect, test } from "@playwright/test";
import { dimWords } from "./contrast";
import { is } from "./graphs";

/**
 * A reader's own contrast theme (forced colours). The browser puts every word and every box in the reader's colours, and
 * takes the paint off any box that isn't in one of them: a bar is such a box, so without a rule of its own a chart keeps its
 * numbers and loses its bars. These draw every kind of chart in every look, on a black page and on a white one.
 */
const text = (t: string) => [{ t }];
const project = (title: string, charts: Chart[]): ExhbtDoc => ({
  ...emptyDoc(),
  title,
  gap: text("Lunch queues ran long. Would a second till help?"),
  flow: [{ step: "Timed the queue" }, { step: "Opened a second till" }, { step: "Timed it again" }],
  sections: [{ id: "findings", kind: "findings", items: [text("Waits fell."), text("Sales held steady.")] }, ...charts.map((chart, i) => ({ id: `graph-${i + 1}`, kind: "graph" as const, chart }))],
});
const months = ["March", "April", "May"];
const PROJECTS = {
  bars: project("Shorter lunch queues", [
    { kind: "beforeAfter", title: "Wait at the till", beforeLabel: "One till", afterLabel: "Two tills", lowerIsBetter: true, unit: "min", rows: [{ label: "Noon", before: 11, after: 4 }, { label: "One", before: 9, after: 5 }] },
    { kind: "bar", title: "Average wait", unit: "min", highlight: 0, rows: [{ label: "Till A", value: 11 }, { label: "Till B", value: 4 }, { label: "Till C", value: 6 }] },
    { kind: "groupedBar", title: "Marks by term", series: ["Spring", "Summer", "Autumn", "Winter"], rows: [{ label: "Sciences", values: [62, 71, 66, 58] }, { label: "Arts", values: [64, 60, 69, 61] }] },
  ]),
  lines: project("Where the hours went", [
    { kind: "stackedBar", title: "Hours by task", series: ["Sorting", "Driving", "Lifting", "Calls"], rows: months.map((label, i) => ({ label, values: [30 - i, 12 + i, 8, 6] })) },
    { kind: "line", title: "Weekly visits", xTitle: "Month", series: ["Visits", "Calls", "Letters", "Emails"], rows: months.map((label, i) => ({ label, values: [120 + 9 * i, 80 - 4 * i, 40, 20 + 6 * i] })) },
    { kind: "scatter", title: "Revision and marks", xTitle: "Hours revised", yTitle: "Exam mark", points: [{ x: 2, y: 48 }, { x: 5, y: 61, label: "Ana" }, { x: 9, y: 74 }] },
  ]),
} satisfies Record<string, ExhbtDoc>;

for (const look of ["exhbt", "classic", "night", "mono", ...NEW_THEMES.map((t) => t.id)])
  test(`every kind of chart shows its marks in a reader's own colours: ${look}`, async ({ browser, request, baseURL, browserName }) => {
    test.skip(browserName !== "chromium", "only Chromium draws a page in a reader's own colours");
    const username = `contrast-${look}`;
    const res = await request.post("/dev/portfolio-parity", {
      data: { username, plan: "max", look, person: { name: "Alex McNeil", headline: "Physics graduate" }, exhbts: Object.entries(PROJECTS).map(([key, doc]) => ({ key, slug: key, doc })), featured: null },
    });
    expect(res.status(), await res.text()).toBe(200);
    for (const [colorScheme, ground] of [["dark", "#000"], ["light", "#fff"]] as const) {
      const c = await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 }, forcedColors: "active", colorScheme, reducedMotion: "reduce" }), page = await c.newPage();
      for (const [slug, least] of [["bars", 17], ["lines", 30]] as const) {
        await page.goto(`/p/${username}/${slug}`);
        await expect(page.locator("[data-chart]")).toHaveCount(3);
        const { marks, dim } = await page.evaluate(dimWords, { at: "[data-chart]", ground });
        is(`${slug}, ${colorScheme}: every mark and every word shows`, marks >= least && !dim.length, `${marks} marks. ${[...new Set(dim)].join("; ")}`);
      }
      await c.close();
    }
  });
