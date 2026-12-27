import { emptyDoc, type ExhbtDoc } from "../lib/exhbt/blocks";
import type { Chart } from "../lib/exhbt/charts";
import { NEW_THEMES } from "../lib/every-theme";
import { expect, test, type Locator } from "@playwright/test";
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

/** What is only a ground and no line loses its shape there: the browser paints every ground in one colour. */
test("buttons keep an edge in a reader's own colours, and what is pressed or switched on can be told", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium draws a page in a reader's own colours");
  const username = "contrast-buttons";
  const res = await page.request.post("/dev/portfolio-parity", { data: { username, plan: "max", look: null, person: { name: "Alex McNeil", headline: "Physics graduate", contactEmail: "alex@example.com" }, exhbts: [{ key: "bars", slug: "bars", doc: PROJECTS.bars }], featured: null } });
  expect(res.status(), await res.text()).toBe(200);
  await page.emulateMedia({ forcedColors: "active", colorScheme: "dark", reducedMotion: "reduce" });
  const edged = async (button: Locator) => {
    await expect(button).toHaveCSS("border-top-width", "1px");
    await expect(button).toHaveCSS("border-top-style", "solid");
    await expect(button).not.toHaveCSS("border-top-color", /^rgb\(0, 0, 0\)$|^rgba/); // The page's black, or clear.
  };
  await page.goto("/pricing");
  await edged(page.locator("main .astryx-button[data-variant=primary]").first());
  await page.goto(`/p/${username}`);
  await edged(page.getByRole("link", { name: "Get in touch" }).first());

  await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 });
  await page.goto(`/auth/dev?email=${username}@example.com&next=/portfolio`);
  await page.locator('[data-editor="portfolio"][data-ready]').waitFor();
  const share = page.locator("[data-bar]").getByRole("button", { name: "Share", exact: true });
  await edged(share);
  await share.click();
  const hide = page.getByRole("switch", { name: /Hide from search/ });
  const knob = hide.locator("xpath=ancestor-or-self::*[.//*[contains(@class, 'astryx-switch-thumb')]][1]//*[contains(@class, 'astryx-switch-thumb')]");
  const colours = () => knob.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e.parentElement!).backgroundColor]);
  for (const on of [false, true]) {
    if (on) await hide.press("Space");
    await expect(hide).toBeChecked({ checked: on });
    await expect.poll(async () => new Set(await colours()).size, { message: `the knob shows when the switch is ${on ? "on" : "off"}` }).toBe(2);
  }

  const { ids } = (await res.json()) as { ids: Record<string, string> };
  await page.goto(`/exhbts/${ids.bars}/edit`);
  const asVisitor = page.locator(".xe-topbar").getByRole("button", { name: "See as a visitor" });
  const ground = () => asVisitor.evaluate((e) => getComputedStyle(e).backgroundColor);
  await expect(asVisitor).toHaveAttribute("aria-pressed", "false");
  const before = await ground();
  await asVisitor.click();
  await expect(asVisitor).toHaveAttribute("aria-pressed", "true");
  await expect.poll(ground).not.toBe(before);
});
