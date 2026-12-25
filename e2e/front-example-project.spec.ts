import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";
import { demoNotes } from "../lib/exhbt";
import { barsOf, foundTitle } from "../lib/front/example-graphs";
import { exampleOf, exampleOrder, exampleProject } from "../lib/front/example-project";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { asItWas } from "./as-it-was";
import { expect, test } from "./editor-test";
import { buildAhead, warm } from "./helpers";

/*
 * The example's four project pages at /demo/<slug> (decision 0051): the look a visitor picked follows onto each, and back, as
 * a person's look does (0018). The page at /demo is e2e/front-example.spec.ts, and the rules that open no page are
 * e2e/front-example-rules.spec.ts. The graphs go by EXHBT_GRAPHS, so these run with it on and with it off.
 */

const GRAPHS = process.env.EXHBT_GRAPHS === "on";
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const SAYS = "Example project. Alex McNeil is real, but this project, its numbers and its checks are made up, so there’s no file to open.";
const FIRST = NEW_THEMES[0]!, NIGHT = NEW_THEMES.find((t) => t.name === "Night")!;
const ORDER = exampleOrder(FIRST).map(exampleOf);
const EARLIER = PORTFOLIO_THEMES.filter((t, i, all) => all.findIndex((o) => o.look === t.look) === i);
/** What a look adds to an address. */
const query = (id: string, all: readonly { id: string }[] = NEW_THEMES) => (id === all[0]!.id ? "" : `?look=${id}`);

const looks = (page: Page) => page.getByRole("navigation", { name: "Look", exact: true });
const worn = (page: Page) => page.locator(".front-example-page");
const title = (page: Page) => page.getByRole("heading", { level: 1 });
/** The way back, which stands in the person's card where there is room and under the work where there isn't. */
const back = (page: Page) => page.getByRole("link", { name: "All the work", exact: true }).filter({ visible: true });
const pager = (page: Page) => page.getByRole("navigation", { name: "Other projects" });
const at = (page: Page) => {
  const { pathname, search } = new URL(page.url());
  return pathname + search;
};
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function themes(page: Page, to: "on" | "off") {
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await page.request.get(`/dev/themes?set=${to}`, { maxRedirects: 0 });
}
async function open(page: Page, path: string) {
  await themes(page, "on");
  await page.goto(path);
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/demo", "/demo/small-planets", "/dev/home", "/dev/themes", "/dev/parity"]);
  await request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await request.get("/dev/themes?set=on", { maxRedirects: 0 });
  await warm(request, ["/demo", ...NEW_THEMES.map((t) => `/demo/small-planets${query(t.id)}`)]);
});

test("each look goes with the visitor from the example onto a project, on to the next, and back", async ({ page }) => {
  test.setTimeout(240_000);
  for (const [i, t] of NEW_THEMES.entries()) {
    // Two of the four in each look, so that between them the looks open all four from the example and by Next.
    const n = i % 3, { slug, doc } = ORDER[n]!, after = ORDER[n + 1]!, q = query(t.id);
    await open(page, `/demo${q}`);
    await page.locator(`[data-portfolio-home] a[href="/demo/${slug}${q}"]`).click();
    await expect(title(page), t.id).toHaveText(doc.title);
    expect(at(page)).toBe(`/demo/${slug}${q}`);
    await expect(worn(page), t.id).toHaveAttribute("data-theme", t.id);
    await expect(looks(page).getByRole("status"), t.id).toContainText(t.name);
    await expect(looks(page).locator("[aria-current]"), t.id).toHaveCount(1);
    await pager(page).getByRole("link", { name: /^Next/ }).click();
    await expect(title(page), t.id).toHaveText(after.doc.title);
    expect(at(page)).toBe(`/demo/${after.slug}${q}`);
    await expect(worn(page), t.id).toHaveAttribute("data-theme", t.id);
    await back(page).click();
    await expect(title(page), t.id).toHaveText("Alex McNeil");
    expect(at(page)).toBe(`/demo${q}`);
    await expect(page.locator("[data-portfolio-home]"), t.id).toHaveAttribute("data-theme", t.id);
  }
});

test("Previous and Next go through the four in the order of the example's page, and every link in it keeps the look", async ({ page }) => {
  await open(page, "/demo?look=plate");
  const tiles = await page.locator('[data-portfolio-home] a[href^="/demo/"]').evaluateAll((a) => [...new Set(a.map((l) => l.getAttribute("href")!))]);
  expect(tiles).toEqual(ORDER.map((e) => `/demo/${e.slug}?look=plate`));
  for (const [i, href] of tiles.entries()) {
    await page.goto(href);
    await expect(pager(page).getByRole("link")).toHaveCount(i % 3 ? 2 : 1);
    if (i) await expect(pager(page).getByRole("link", { name: /^Previous/ })).toHaveAttribute("href", tiles[i - 1]!);
    if (i < 3) await expect(pager(page).getByRole("link", { name: /^Next/ })).toHaveAttribute("href", tiles[i + 1]!);
    const inside = await worn(page).locator('a[href^="/demo"]').evaluateAll((a) => a.map((l) => l.getAttribute("href")!));
    expect(inside.filter((h) => !h.endsWith("?look=plate"))).toEqual([]);
  }
  await expect(back(page)).toHaveAttribute("href", "/demo?look=plate");
});

test("a look pressed on a project's page changes that page, which stays where it was", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, "/demo/power-demand");
  await expect(worn(page)).toHaveAttribute("data-theme", FIRST.id);
  await page.evaluate(() => {
    Object.assign(window, { stayed: true });
    scrollTo(0, 200);
  });
  for (const t of [...NEW_THEMES.slice(1), FIRST]) {
    const link = looks(page).getByRole("link", { name: new RegExp(`^${t.name}, `) });
    await link.click();
    await expect(worn(page), t.id).toHaveAttribute("data-theme", t.id);
    await expect(link).toHaveAttribute("aria-current", "true");
    await expect(title(page)).toHaveText(exampleOf("power-demand").doc.title);
    expect(at(page)).toBe(`/demo/power-demand${query(t.id)}`);
    expect(await page.evaluate(() => [scrollY, (window as { stayed?: boolean }).stayed]), t.id).toEqual([200, true]);
  }
  // A look nobody is offered is the first, and so are the links on from it.
  await page.goto("/demo/power-demand?look=nothing");
  await expect(worn(page)).toHaveAttribute("data-theme", FIRST.id);
  await expect(back(page)).toHaveAttribute("href", "/demo");
});

test("while the new themes are off, the earlier looks follow onto a project too", async ({ page }) => {
  test.setTimeout(120_000);
  await themes(page, "off");
  for (const t of EARLIER) {
    const q = query(t.id, EARLIER);
    await page.goto(`/demo/small-planets${q}`);
    await expect(worn(page), t.id).toHaveAttribute("data-theme", t.id);
    await expect(back(page), t.id).toHaveAttribute("href", `/demo${q}`);
    // Their order is the drawing's: the forecast comes second.
    await expect(pager(page).getByRole("link"), t.id).toHaveAttribute("href", `/demo/power-demand${q}`);
    expect(await sideways(page), t.id).toBeLessThanOrEqual(0);
  }
});

test("the bar and the ticks say what is made up, and the page is kept out of search and snippets", async ({ page }) => {
  for (const { slug, doc } of ORDER) {
    await open(page, `/demo/${slug}?look=field`);
    const about = page.getByRole("complementary", { name: "About this example" });
    await expect(about.getByRole("paragraph"), slug).toHaveText(SAYS);
    await expect(about.getByRole("link", { name: "Get your own" }), slug).toHaveAttribute("href", /\/(build|portfolio|exhbts\/new)$/);
    await expect(page.locator("[data-checks-note]"), slug).toHaveText(demoNotes.ticks);
    await expect(page.locator("[data-checks]"), slug).toHaveCount(1);
    await expect(page, slug).toHaveTitle(`${doc.title} (example) · Exhbt`);
    await expect(page.locator('meta[name="robots"]'), slug).toHaveAttribute("content", /noindex/);
    const canonical = new URL((await page.locator('link[rel="canonical"]').getAttribute("href"))!);
    expect(canonical.pathname + canonical.search).toBe(`/demo/${slug}`);
    await expect(page.locator("[data-nosnippet] article[data-exhbt-page]"), slug).toHaveCount(1);
    // The rest of the page is the site's: one foot, and no button to a file that isn't there.
    await expect(page.getByRole("contentinfo"), slug).toHaveCount(1);
    await expect(page.getByRole("link", { name: /See the work/ }), slug).toHaveCount(0);
  }
});

test("each project is told as its story, and has the graph its tile has", async ({ page }) => {
  for (const { slug } of ORDER) {
    const key = slug as Parameters<typeof barsOf>[0];
    await open(page, `/demo/${slug}`);
    const story = page.locator("article [data-story]");
    await expect(story, slug).toHaveCount(1);
    await expect(story.getByRole("heading", { name: foundTitle(key), exact: true }), slug).toBeVisible();
    if (GRAPHS) await expect(story.locator(".graph svg.gx").first(), slug).toBeAttached();
    else {
      await expect(story.locator("[data-chart]"), slug).toHaveCount(1);
      await expect(page.locator("[class*='gx-']"), slug).toHaveCount(0);
      for (const { label } of barsOf(key).rows) await expect(story.getByText(label, { exact: true }).first(), `${slug}: ${label}`).toBeAttached();
    }
  }
});

test("an address that isn't one of the four is a page that isn't there, with the new Home on or off", async ({ page }) => {
  await themes(page, "on");
  const missing = async () => {
    for (const path of ["/demo/nothing", "/demo/nothing?look=plate", "/demo/Small-Planets", "/demo/small-planets/more", "/demo/constructor"]) {
      expect((await page.goto(path))!.status(), path).toBe(404);
      await expect(title(page), path).toHaveText("Page not found");
    }
  };
  await missing();
  await asItWas(page);
  await missing();
});

test("with the new Home off, today's page answers, whatever look is asked for", async ({ page }) => {
  await asItWas(page);
  for (const { slug, doc } of ORDER) {
    await page.goto(`/demo/${slug}?look=plate`);
    await expect(title(page)).toHaveText(doc.title);
    await expect(page.locator(".front, [data-look]"), slug).toHaveCount(0);
    await expect(page.locator("[data-demo-note]"), slug).toContainText(SAYS);
    await expect(page.locator("article [data-story]"), slug).toHaveCount(0);
  }
});

test("with scripts off the way there, the way on and the way back all work", async ({ browser, page, baseURL }) => {
  test.setTimeout(240_000);
  await open(page, "/demo");
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, storageState: await page.context().storageState() });
  try {
    context.setDefaultTimeout(30_000);
    const still = await context.newPage();
    await still.goto("/demo?look=logbook");
    // Scrolled clear of the row of looks first, as a person would: Safari's test tool can't scroll a second time with scripts off.
    const press = async (link: Locator) => {
      await link.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await link.click();
    };
    await press(still.locator(`[data-portfolio-home] a[href^="/demo/${ORDER[0]!.slug}"]`));
    await expect(worn(still)).toHaveAttribute("data-theme", "logbook");
    await looks(still).getByRole("link", { name: /^Night, / }).click();
    await expect(worn(still)).toHaveAttribute("data-theme", NIGHT.id);
    await press(pager(still).getByRole("link", { name: /^Next/ }));
    await expect(title(still)).toHaveText(ORDER[1]!.doc.title);
    await press(back(still));
    await expect(still).toHaveURL(new RegExp(`/demo\\?look=${NIGHT.id}$`));
  } finally {
    await context.close();
  }
});

test("by keys alone: the row of looks comes before the project, and the project's own links after it", async ({ page }) => {
  // On a phone the way back is under the work, after its other links.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/demo/small-planets?look=drawing");
  await page.getByRole("link", { name: "Get your own" }).focus();
  await page.keyboard.press("Tab");
  await expect(looks(page).getByRole("link").first()).toBeFocused();
  for (let i = 0; i < 7; i++) await page.keyboard.press("Tab");
  await expect(looks(page).getByRole("link").last()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(back(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/demo\?look=drawing$/);
});

/** Every element drawn in a project's main column, and the way back beside it: where it stands from the column's corner, how large it is and how its words are set. */
const drawnColumn = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    const column = document.querySelector("article[data-exhbt-page] .xp-title")!.parentElement!;
    const from = column.getBoundingClientRect();
    const back = document.querySelector("article[data-exhbt-page] .xp-card a:not(:has(img))");
    return [...column.querySelectorAll("*"), ...(back ? [back] : [])]
      // The drawing inside a graph goes by its box, and an id in it by the graph.
      .filter((e) => !e.closest("svg, style") && e.checkVisibility())
      .map((e) => {
        // The title is measured by its words: in the first look its box has a little more room here (example.css).
        const words = document.createRange();
        words.selectNodeContents(e);
        const b = (e.matches("h1") ? words : e).getBoundingClientRect(), s = getComputedStyle(e);
        // How far down the way back stands goes by what the person says of themselves above it.
        return [e.tagName, ...[b.x - from.x, e === back ? 0 : b.y - from.y, b.width, b.height].map((v) => Math.round(v * 2) / 2), s.color, s.backgroundColor, s.fontFamily, s.fontSize, s.fontWeight, s.lineHeight, s.letterSpacing].join(" ");
      });
  });

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`at ${width}, a project is drawn in each look as it would be on a person's own page`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await themes(page, "on");
    // Stored for a person just as the example has it. The rota's graph is small enough to be kept inside the project, so with graphs on both pages have the engine's.
    const slug = GRAPHS ? "volunteer-rota" : "small-planets", { doc } = exampleProject(slug);
    const settled = async () => {
      await expect(title(page)).toHaveText(doc.title);
      if (GRAPHS) await expect(page.locator("article .graph [data-ready]")).toBeAttached();
    };
    const username = `example${width}${Date.now().toString(36).slice(-5)}`;
    for (const t of NEW_THEMES) {
      const seeded = await page.request.post("/dev/parity", { data: { username, slug, doc: { ...doc, story: true }, look: t.id } });
      expect(seeded.status(), await seeded.text()).toBe(200);
      await page.goto(((await seeded.json()) as { url: string }).url);
      await expect(page.locator(`[data-theme="${t.id}"]`).first()).toBeAttached();
      await settled();
      const theirs = await drawnColumn(page);
      await page.goto(`/demo/${slug}${query(t.id)}`);
      await settled();
      const ours = await drawnColumn(page);
      expect(theirs.length, t.id).toBeGreaterThan(40);
      expect(ours, t.id).toEqual(theirs);
    }
  });

  test(`at ${width}, axe finds nothing in three looks, and in all eight nothing goes sideways and the row covers nothing at the foot`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const [i, t] of NEW_THEMES.entries()) {
      await open(page, `/demo/${ORDER[i % 4]!.slug}${query(t.id)}`);
      await expect(page).toHaveTitle(/Exhbt/);
      await page.evaluate(() => document.fonts.ready);
      expect(await sideways(page), t.id).toBeLessThanOrEqual(0);
      // The title is on the first screen, clear of the row that floats over its foot.
      const [h1, floats] = [(await title(page).boundingBox())!, (await looks(page).boundingBox())!];
      expect(h1.y + h1.height, t.id).toBeLessThanOrEqual(floats.y);
      if ([FIRST.id, NIGHT.id, "ledger2"].includes(t.id)) {
        const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`), t.id).toEqual([]);
      }
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const [row, last] = [(await looks(page).boundingBox())!, (await pager(page).boundingBox())!];
      expect(row.y, t.id).toBeGreaterThanOrEqual(last.y + last.height);
    }
  });
}

test("on the narrowest phone no project goes past the edge in any look, and the row is a finger wide", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const [i, t] of NEW_THEMES.entries())
    for (const { slug } of [ORDER[i % 4]!, ORDER[(i + 1) % 4]!]) {
      await open(page, `/demo/${slug}${query(t.id)}`);
      await page.evaluate(() => document.fonts.ready);
      expect(await sideways(page), `${t.id} ${slug}`).toBeLessThanOrEqual(0);
      const boxes = await looks(page).getByRole("link").evaluateAll((l) => l.map((a) => a.getBoundingClientRect().toJSON() as DOMRect));
      expect(Math.min(...boxes.flatMap((b) => [b.width, b.height])), t.id).toBeGreaterThanOrEqual(44);
    }
});

test("on paper: the bar's words and the project, on a light ground in Night too, and no row, button or pager", async ({ page }) => {
  await open(page, `/demo/galaxy-distances?look=${NIGHT.id}`);
  const ground = () => worn(page).evaluate((e) => getComputedStyle(e).backgroundColor.match(/[\d.]+/g)!.slice(0, 3).map(Number));
  expect(Math.max(...(await ground()))).toBeLessThan(80);
  await page.emulateMedia({ media: "print" });
  expect(Math.min(...(await ground()))).toBeGreaterThan(230);
  await expect(page.getByText(SAYS)).toBeVisible();
  await expect(title(page)).toBeVisible();
  await expect(looks(page)).toBeHidden();
  await expect(pager(page)).toBeHidden();
  await expect(page.getByRole("link", { name: "Get your own" })).toBeHidden();
  // The project has the paper's full width, as a person's own does: it starts and ends where the bar's words may.
  const [bar, article] = await Promise.all([page.locator(".front-example-bar"), page.locator("article[data-exhbt-page]")].map(async (l) => (await l.boundingBox())!));
  expect([article!.x, article!.width]).toEqual([bar!.x, bar!.width]);
});
