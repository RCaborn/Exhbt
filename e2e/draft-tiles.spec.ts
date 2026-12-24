import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { fullFixture, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { buildAhead } from "./helpers";
import { atRest, settle } from "./page-editor";
import { HOME, READY, call, expect, fresh, inWords, lowContrast, openEditor, test } from "./portfolio-editor";

/**
 * What an AI draft says on its owner's page until nothing is left to check (decision 0048, components/portfolio-editor/tiles/
 * DraftBadge.tsx), and that nobody else sees any of it. The rules for what is left are in numbers-to-check-rules.spec.ts.
 */

type Exhbt = PortfolioFixture["exhbts"][number];
const doc = (e: Exhbt) => e.doc as Record<string, unknown> & { title: string };
/** The exhbt as a draft with these numbers left, each one its words hold, as one that has gone from them isn't left. No `checks`: drafted before decision 0048, or written by hand. */
const draft = (e: Exhbt, unverified: string[], checks: object | null = {}): Exhbt => ({ ...e, draft: true, doc: { ...doc(e), unverified, ...(checks ? { checks } : {}) } });

/** Paid: two live, then a draft with two numbers left, one still to read, and one with nothing left. */
function paid(look: string | null, tag: string): PortfolioFixture {
  const f = fresh(fullFixture("pp-full", look, "max"), tag);
  const [a, b, poster, rota, survey] = f.exhbts as [Exhbt, Exhbt, Exhbt, Exhbt, Exhbt];
  return { ...f, exhbts: [a, b, draft(poster, ["14", "29"]), draft(rota, [], { read: true }), draft(survey, [])] };
}
/** Free: all drafts, the first in the band. */
function free(look: string | null, tag: string): PortfolioFixture {
  const f = fresh(fullFixture("pp-full", look, "free"), tag);
  const [queue, library, poster, rota, survey] = f.exhbts as [Exhbt, Exhbt, Exhbt, Exhbt, Exhbt];
  return { ...f, exhbts: [draft(queue, ["11", "4"]), draft(library, ["96"]), draft(poster, [], { we: true }), draft(rota, []), draft(survey, [], null)] };
}

const tileOf = (page: Page, id: string) => page.locator(`${READY} [data-owner="owner-only"][data-tile="${id}"]`);
/** The project's own card, inside the dashed line. */
const CARD = "[data-draft] > div:first-child";
const folderOn = (page: Page, set = "on") => page.request.get(`/dev/folder?set=${set}`, { maxRedirects: 0 });
/** Whether the dashed line is drawn over this tile's card. */
const dashed = (page: Page, sel: string) => page.locator(sel).evaluate((el) => getComputedStyle(el, "::after").borderTopStyle === "dashed" && getComputedStyle(el, "::after").content !== "none");

test.beforeAll(async ({ request }) => {
  test.setTimeout(600_000);
  await buildAhead(request, ["/dev/folder", "/dev/portfolio-kind?kind=page", "/portfolio", "/p/nobody-here", "/p/nobody-here/nothing", "/api/portfolio/editor"]);
});

test("paid: the line, the count and the link; then only the line; then a tick", async ({ page }) => {
  await folderOn(page);
  const f = paid(null, "tiles");
  const { ids } = await openEditor(page, f);
  const [numbers, read, done] = ["poster", "rota", "survey"].map((k) => ids[k]!) as [string, string, string];
  for (const [id, state, link, line] of [[numbers, "numbers", "Check 2 numbers", true], [read, "read", "Read it through", true], [done, "done", "Finish and publish", false]] as const) {
    const tile = tileOf(page, id);
    await expect(tile.locator("[data-pe-chip=draft]")).toHaveText("Draft");
    await expect(tile).toContainText("Only you can see this");
    await expect(tile.getByRole("link")).toHaveCount(1);
    await expect(tile.getByRole("link", { name: link, exact: true })).toHaveAttribute("href", `/exhbts/${id}/edit${state === "done" ? "" : "#check"}`);
    expect(await dashed(page, `${READY} [data-tile="${id}"] [data-draft="${state}"]`), state).toBe(line);
    // The project's own tile, not a box with its name in.
    await expect(tile.getByRole("heading", { level: 3 })).toHaveCount(1);
    await expect(tile.locator(CARD)).toHaveCount(1);
    await expect(tile.locator("[data-card]")).toHaveCount(0);
  }
  const circle = tileOf(page, numbers).locator("[data-draft-count]");
  await expect(circle).toHaveText("2");
  // The link says it in words, so a screen reader isn't told twice.
  await expect(circle).toHaveAttribute("aria-hidden", "true");
  await expect(tileOf(page, done).locator("[data-draft-tick]")).toHaveText("Nothing left to check");
  await expect(page.locator(`${READY} [data-draft-count]`)).toHaveCount(1);
  await expect(page.locator(`${READY} [data-draft-tick]`)).toHaveCount(1);
  // The circle is on the corner and the page is no wider for it.
  const [c, card] = [(await circle.boundingBox())!, (await tileOf(page, numbers).locator(CARD).boundingBox())!];
  expect(c.x + c.width / 2).toBeLessThan(card.x + card.width + c.width / 2);
  expect(c.y).toBeLessThan(card.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("the loading view draws the same tiles, so nothing moves as the editor arrives", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route(/PortfolioEditor/, async (route) => {
    await held;
    await route.continue();
  });
  const { ids } = await openEditor(page, paid(null, "loading"), { wait: false });
  const boxes = () =>
    page.locator(`[data-editor="portfolio"] [data-owner="owner-only"]`).evaluateAll((els) =>
      els.map((el) => {
        const top = el.closest("ul, ol")!.getBoundingClientRect().top;
        return [el, ...el.querySelectorAll("[data-pe-chip], [data-draft-count], [data-draft-tick], a")].map((x) => {
          const r = x.getBoundingClientRect();
          return [r.left, r.top - top, r.width, r.height].map((n) => Math.round(n));
        });
      }),
    );
  await expect(page.locator(`[data-loading] [data-tile="${ids.poster}"] [data-draft-count]`)).toBeVisible();
  await settle(page);
  const before = await boxes();
  expect(before).toHaveLength(3);
  release();
  await expect(page.locator(READY)).toBeAttached();
  await expect.poll(boxes).toEqual(before);
});

test("one number is said as one, and more than the circle holds as 99+", async ({ page }) => {
  const f = paid(null, "count");
  const many = Array.from({ length: 120 }, (_, i) => `${1000 + i}`);
  const survey = f.exhbts[4]!;
  f.exhbts[2] = draft(f.exhbts[2]!, ["14"]);
  // An entry that isn't a number stays on the list until it is ticked, so no page of a hundred numbers is needed.
  f.exhbts[4] = draft(survey, many.map((n) => `about ${n} or so`));
  const { ids } = await openEditor(page, f);
  await expect(tileOf(page, ids.poster!).getByRole("link", { name: "Check 1 number", exact: true })).toBeVisible();
  await expect(tileOf(page, ids.survey!).locator("[data-draft-count]")).toHaveText("99+");
  await expect(tileOf(page, ids.survey!).getByRole("link", { name: "Check 120 numbers", exact: true })).toBeVisible();
});

test("Free: a second chip says what is left, in the band and on a tile", async ({ page }) => {
  await folderOn(page);
  const { ids } = await openEditor(page, free(null, "free"));
  const chips = (sel: string) => page.locator(`${READY} ${sel}`).locator("[data-pe-chip]");
  await expect(chips('[data-section-frame="featured"]')).toHaveText(["Draft", "2 numbers to check"]);
  const frame = (k: string) => `[data-tile-frame="${ids[k]}"]`;
  await expect(chips(frame("library"))).toHaveText(["Draft", "1 number to check"]);
  await expect(chips(frame("poster"))).toHaveText(["Draft", "Read it through"]);
  await expect(chips(frame("rota"))).toHaveText(["Draft"]);
  await expect(page.locator(`${READY} ${frame("rota")} [data-draft-tick]`)).toHaveText("Nothing left to check");
  await expect(chips(frame("survey"))).toHaveText(["Draft"]);
  for (const [k, on] of [["library", true], ["poster", true], ["rota", false], ["survey", false]] as const) expect(await dashed(page, `${READY} ${frame(k)}`), k).toBe(on);
  // No bare number, and the band has no line round it.
  await expect(page.locator(`${READY} [data-draft-count]`)).toHaveCount(0);
  await expect(page.locator(`${READY} [data-section-frame="featured"] [data-dashed]`)).toHaveCount(0);
});

test("one written by hand, an older draft and a live one with changes waiting look as they did", async ({ page }) => {
  const f = fresh(fullFixture("pp-full", null, "max"), "asbefore");
  const [a, b, poster, rota, survey] = f.exhbts as [Exhbt, Exhbt, Exhbt, Exhbt, Exhbt];
  // Live, and drafted again since: the published copy is what the tile shows, and its owner's changes are the editor's business.
  f.exhbts = [a, { ...b, working: { ...doc(b), unverified: ["96"], checks: { read: true } } }, draft(poster, [], null), draft(rota, ["4"], null), survey];
  const markup: string[] = [];
  for (const set of ["off", "on"]) {
    await folderOn(page, set);
    const { ids } = await openEditor(page, f);
    await expect(page.locator(`${READY} :is([data-draft], [data-dashed], [data-draft-count], [data-draft-tick])`)).toHaveCount(0);
    for (const k of ["poster", "rota"]) {
      const tile = tileOf(page, ids[k]!);
      await expect(tile.getByRole("link")).toHaveText("Finish and publish");
      await expect(tile.locator(CARD)).toHaveCount(0);
    }
    const html = (await page.locator(`${READY} [data-section="work"]`).innerHTML()).replace(/ (?:id|aria-[a-z]+|for)="[^"]*"/g, "");
    // React numbers the ids it makes as it draws, so a page it began twice has higher ones. Each becomes its place in the order they come.
    const made = [...new Set(html.match(/_r_[0-9a-z]+_/g) ?? [])];
    markup.push(html.replace(/_r_[0-9a-z]+_/g, (id) => `useid-${made.indexOf(id) + 1}`));
  }
  expect(markup[1]).toBe(markup[0]);
});

/** Everything a stranger's browser is sent for this address: the page as served, and as drawn. */
async function strangerGets(browser: Browser, baseURL: string, path: string) {
  const ctx = await browser.newContext({ baseURL });
  try {
    const page = await ctx.newPage();
    const res = await page.goto(path);
    return { status: res!.status(), sent: await res!.text(), drawn: await page.content() };
  } finally {
    await ctx.close();
  }
}

test("a visitor sees finished projects only, and no badge: as the owner previews it and as a stranger's browser is sent it", async ({ page, browser, baseURL }) => {
  await folderOn(page);
  const f = paid(null, "visitor");
  const { ids, username } = await openEditor(page, f);
  const drafts = f.exhbts.filter((e) => e.draft);
  await expect(page.locator(`${READY} [data-owner="owner-only"]`)).toHaveCount(drafts.length);
  /** What gives a draft away: its name, its id, its address, or anything the badge draws. */
  const marks = [...drafts.flatMap((e) => [doc(e).title, ids[e.key]!, e.slug]), "data-draft", "data-dashed", "pe-draft", "pe-count", "Only you can see this", "Nothing left to check", "Read it through", "numbers to check", "vision-folder"];

  await call(page, "seeAsVisitor", true);
  await expect(page.locator(`${READY} [data-owner="owner-only"]`)).toHaveCount(0);
  const preview = await page.locator(`${READY} ${HOME}`).innerHTML();
  for (const m of marks) expect(preview.includes(m), `the preview has "${m}"`).toBe(false);

  const seen = await strangerGets(browser, baseURL!, `/p/${username}`);
  expect(seen.status).toBe(200);
  for (const e of f.exhbts.filter((x) => !x.draft)) expect(seen.sent).toContain(doc(e).title.replace("?", ""));
  for (const m of marks) for (const [how, html] of [["sent", seen.sent], ["drawn", seen.drawn]] as const) expect(html.includes(m), `${how}: "${m}"`).toBe(false);
  // What waits to be checked is nobody else's either.
  expect(seen.sent).not.toMatch(/\\?"unverified\\?"|\\?"checks\\?":\{/);
  // Not by its own address: the same answer as an address that was never there.
  for (const e of drafts) {
    const own = await strangerGets(browser, baseURL!, `/p/${username}/${e.slug}`);
    expect([own.status, own.sent.includes(doc(e).title)], e.slug).toEqual([404, false]);
  }

  // Free, where every project is a draft: nobody has a page of theirs to open.
  const f2 = free(null, "freevisitor");
  await openEditor(page, f2);
  const none = await strangerGets(browser, baseURL!, `/p/${f2.username}`);
  expect(none.status).toBe(404);
  for (const e of f2.exhbts) expect(none.sent.includes(doc(e).title), e.slug).toBe(false);
});

test("every look: the count and the tick can be read, rows use words, and axe finds nothing", async ({ page }) => {
  test.setTimeout(420_000);
  const luminance = (c: string) => {
    const [r, g, b] = (c.match(/[\d.]+/g) ?? []).map((n) => Number(n) * (c.startsWith("color(") ? 1 : 1 / 255)).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const on = (page: Page, sel: string) =>
    page.locator(sel).evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.color, s.backgroundColor] as const;
    });
  for (const theme of PORTFOLIO_THEMES) {
    const f = paid(theme.id, `look${theme.id}`);
    const { ids } = await openEditor(page, f);
    const rows = theme.treatment.work !== "cards";
    const badges = page.locator(`${READY} :is([data-draft-count], [data-draft-tick], [data-dashed])`);
    if (rows) {
      await expect(badges, theme.id).toHaveCount(0);
      for (const [k, link] of [["poster", "Check 2 numbers"], ["rota", "Read it through"], ["survey", "Finish and publish"]] as const) {
        await expect(tileOf(page, ids[k]!).getByRole("link", { name: link, exact: true }), theme.id).toBeVisible();
        await expect(tileOf(page, ids[k]!), theme.id).toContainText("Draft");
      }
    } else {
      for (const part of ["count", "tick"]) {
        const [fg, bg] = await on(page, `${READY} [data-draft-${part}]`);
        const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
        expect((hi! + 0.05) / (lo! + 0.05), `${theme.id}: ${part}, ${fg} on ${bg}`).toBeGreaterThanOrEqual(part === "count" ? 4.5 : 3);
      }
    }
    await atRest(page);
    for (const id of [ids.poster!, ids.rota!, ids.survey!]) expect(await lowContrast(page, `${READY} [data-tile="${id}"]`), theme.id).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).include(`${READY} [data-section="work"]`).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(inWords(violations), theme.id).toEqual([]);
  }
});

test("an empty exhbt offers to start from a folder, second and only while the switch is on", async ({ page }) => {
  const empty = () => ({ ...fresh(fullFixture("pp-full", null, "max"), "empty"), exhbts: [], jobLinks: [], publishedAt: undefined });
  const second = page.locator(`${READY} [data-owner="vision-folder"]`);
  for (const set of ["off", "quiet"]) {
    await folderOn(page, set);
    await openEditor(page, empty());
    await expect(page.locator(`${READY} [data-owner="vision"]`)).toBeVisible();
    await expect(second).toHaveCount(0);
  }
  await folderOn(page);
  await openEditor(page, empty());
  await expect(second).toHaveAttribute("href", "/exhbts/new?start=folder");
  await expect(second).toHaveAccessibleName("Start from a folder");
  // Second in the band: the first-run strip puts the focus on the first.
  expect(await page.locator(`${READY} [data-section="featured"] a`).evaluateAll((els) => els.map((e) => e.getAttribute("data-owner")))).toEqual(["vision", "vision-folder"]);
  expect(await lowContrast(page, `${READY} [data-section="featured"]`)).toEqual([]);
  // No room for another project: neither.
  await openEditor(page, { ...free(null, "full"), featured: null });
  await expect(second).toHaveCount(0);
});

test.describe("on the narrowest phone", () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
  const over = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  test("the chips never meet a tool, the link is a finger's size, and the page is no wider", async ({ page }) => {
    await openEditor(page, free(null, "chips"));
    const tiles = page.locator(`${READY} [data-tile-frame]`);
    // Four tiles with tools of their own, and the band's, whose tools are its section's.
    await expect(tiles).toHaveCount(5);
    await expect(tiles.locator('[data-act="more"]')).toHaveCount(4);
    for (const tile of await tiles.all()) {
      await tile.scrollIntoViewIfNeeded();
      const own = tile.locator('[data-act="more"]');
      if (await own.count()) await expect.poll(() => own.evaluate((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))).toBe(true);
      const { chips, met } = await tile.evaluate((el) => {
        const chips = [...el.querySelectorAll("[data-pe-chip]")].map((c) => c.getBoundingClientRect());
        const tools = [...document.querySelectorAll("[data-pe-tools] button")].filter((b) => b.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((b) => b.getBoundingClientRect());
        return { chips: chips.length, met: chips.flatMap((c) => tools.filter((t) => c.left < t.right && t.left < c.right && c.top < t.bottom && t.top < c.bottom)).length };
      });
      expect(chips).toBeGreaterThan(0);
      expect(met).toBe(0);
    }
    expect(await over(page)).toBeLessThanOrEqual(0);

    const { ids } = await openEditor(page, paid(null, "narrow"));
    expect((await tileOf(page, ids.poster!).getByRole("link").boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const circle = (await page.locator(`${READY} [data-draft-count]`).boundingBox())!;
    expect(circle.x + circle.width).toBeLessThanOrEqual(320);
    expect(await over(page)).toBeLessThanOrEqual(0);
  });

  test("an empty exhbt asks for files, as a phone gives no folder", async ({ page }) => {
    await folderOn(page);
    await openEditor(page, { ...fresh(fullFixture("pp-full", null, "max"), "files"), exhbts: [], jobLinks: [] });
    await expect(page.locator(`${READY} [data-owner="vision-folder"]`)).toHaveAccessibleName("Start from your files");
  });
});
