import { gzipSync } from "node:zlib";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Locator, type Page, type Response } from "@playwright/test";
import { loadBindings, minify } from "next/dist/build/swc";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { lookOf, WIDTHS } from "../components/graphs/drawn";
import { NEW_THEMES } from "../lib/every-theme";
import { luckWords } from "../components/graphs/luck-words";
import { amount, asBig, dealt, handOf } from "../lib/graphs/luck";
import { stagesOf } from "../lib/graphs/stages";
import { GROUPS, PAIRS, POINTS, staged, stagedSection } from "./graphs-depths";
import { project, sectionOf } from "./graphs-reading";

/*
 * "How it was done" and "Could it be luck?" under a graph, as a reader meets them (decision 0057). What the server hands
 * over is in graphs-depths-rules.spec.ts.
 */

const DOCS = { luck: project(stagedSection(GROUPS, true)), pairs: project(stagedSection(PAIRS, true)), points: project(stagedSection(POINTS, true)), unsaid: project(stagedSection(GROUPS)), story: project(stagedSection(GROUPS, true), { story: true }) };
async function put(request: APIRequestContext, look = "exhbt2", docs: Record<string, ExhbtDoc> = DOCS) {
  const username = `depth-${look}`;
  const r = await request.post("/dev/portfolio-parity", {
    data: { username, look, plan: "max", person: { name: "Alex McNeil", headline: "Computing student" }, featured: null, exhbts: Object.entries(docs).map(([key, doc]) => ({ key, slug: key, doc })) },
  });
  expect(r.ok(), await r.text()).toBe(true);
  return (key = "") => `/p/${username}/${key}`;
}
const how = (page: Page) => page.getByRole("button", { name: "How it was done" });
/** Its name is what a press on it does: "Hide the pile" once the pile is there. */
const luck = (page: Page) => page.locator("button[data-ask=luck]");
const bar = (page: Page) => page.getByRole("group", { name: "How it was done" });
const inBar = (page: Page, name: string) => bar(page).getByRole("button", { name });
const line = (page: Page) => bar(page).locator("p");
const at = (page: Page) => page.locator(".graph .gx-plot[data-main] svg.gx").evaluateAll((l) => [...new Set(l.map((s) => (s as SVGElement).dataset.at))].join());
const panel = (page: Page) => page.getByRole("region", { name: "Could it be luck?" });
const pile = (page: Page) => panel(page).locator(".graph-pile");
const nothingPastTheEdge = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
/** The page with its touch script in and nothing left to come, so what moves after is the press's own doing. */
async function open(page: Page, to: string, width = 1280) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto(to);
  await page.locator(".graph .gx-plot[data-main]").scrollIntoViewIfNeeded();
  await expect(page.locator(".graph .gx-tip")).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
}
/** How tall the graph and its row of buttons are, where the graph ends, and how long the page is. The row itself keeps to the window's foot while it is the bar. */
const places = (page: Page) =>
  page.evaluate(() => {
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect(), near = (n: number) => Math.round(n * 10) / 10;
    return { top: near(box(".graph").top + scrollY), foot: near(box(".graph").bottom + scrollY), row: near(box(".graph-asks").height), page: document.documentElement.scrollHeight };
  });
const tall = async (l: Locator) => (await l.boundingBox())!.height;

const HOW = stagesOf(staged[GROUPS]!, [320, 520, 680]);

test.describe("How it was done, and Could it be luck?", () => {
  test.slow();

  test("both stand under a graph on its project's page and nowhere else, at every width", async ({ page, request }) => {
    const to = await put(request);
    for (const width of [1440, 820, 390, 320])
      for (const key of ["luck", "story"]) {
        await open(page, to(key), width);
        for (const b of [how(page), luck(page)]) {
          await expect(b).toHaveCount(1);
          expect(await tall(b), `${key} ${width}`).toBeGreaterThanOrEqual(44);
        }
        await expect(luck(page)).toHaveText("Could it be luck?");
        expect(await nothingPastTheEdge(page), `${key} ${width}`).toBe(true);
      }
    await expect(page.getByRole("button", { name: "See the numbers" })).toHaveCount(0);
    // The person's page has the small drawing, which has neither.
    await page.goto(to());
    await expect(page.locator(".gs").first()).toBeVisible();
    await expect(how(page)).toHaveCount(0);
    await expect(luck(page)).toHaveCount(0);
  });

  test("until the student says yes there is no question of luck, and no trace of one in the page", async ({ page, request }) => {
    const to = await put(request);
    const sent = await (await request.get(to("unsaid"))).text();
    expect(sent).toContain("How it was done");
    expect(sent).not.toMatch(/\bluck\b|\bapart\b/i);
    await open(page, to("unsaid"));
    await expect(how(page)).toBeVisible();
    await expect(luck(page)).toHaveCount(0);
  });

  test("the stages change the picture and move nothing, from the first press to Close", async ({ page, request }) => {
    const to = await put(request);
    for (const width of [1440, 820, 390, 320])
      for (const key of ["luck", "story", "pairs"]) {
        await open(page, to(key), width);
        const stages = stagesOf(staged[key === "pairs" ? PAIRS : GROUPS]!, [320, 520, 680]), rest = await places(page), same = async (when: string) => expect(await places(page), `${key} ${width} ${when}`).toEqual(rest);
        expect(await at(page)).toBe("finding");
        await how(page).click();
        await expect(line(page)).toHaveText(stages[0]!.says);
        await same("at the first stage");
        await expect(inBar(page, "Back")).toHaveAttribute("aria-disabled", "true");
        await expect(inBar(page, "Next")).toHaveAttribute("aria-disabled", "false");
        for (let i = 1; i < stages.length; i++) {
          await bar(page).getByRole("button", { name: "Next" }).click();
          // The picture and its line change together, at once.
          await expect(line(page)).toHaveText(stages[i]!.says);
          expect(await at(page)).toBe(stages[i]!.at);
          await same(`at stage ${i + 1}`);
          expect(await nothingPastTheEdge(page)).toBe(true);
        }
        await expect(inBar(page, "Next")).toHaveAttribute("aria-disabled", "true");
        await bar(page).getByRole("button", { name: "Back" }).click();
        await expect(line(page)).toHaveText(stages.at(-2)!.says);
        await bar(page).getByRole("button", { name: "Close" }).click();
        await expect(bar(page)).toHaveCount(0);
        expect(await at(page)).toBe("finding");
        await expect(how(page)).toBeFocused();
        await same("once closed");
      }
  });

  test("it plays by itself once it is pressed, and a press on the graph stops it", async ({ page, request }) => {
    const to = await put(request);
    await open(page, to("luck"));
    await page.waitForTimeout(2500);
    expect(await at(page), "nothing plays before a press").toBe("finding");
    await how(page).click();
    await expect(line(page)).toHaveText(HOW[0]!.says);
    await expect(line(page)).toHaveText(HOW[1]!.says, { timeout: 15_000 });
    await expect(line(page)).toHaveText(HOW.at(-1)!.says, { timeout: 30_000 });
    // It ends there, and the focus is where the reader left it.
    await expect(inBar(page, "Next")).toBeFocused();
    await expect(inBar(page, "Next")).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");
    await how(page).click();
    await expect(line(page)).toHaveText(HOW[0]!.says);
    await page.locator(".graph .gx-plot[data-main]").click({ position: { x: 200, y: 60 } });
    await page.waitForTimeout(5000);
    await expect(line(page)).toHaveText(HOW[0]!.says);
    expect(await at(page)).toBe("marks");
  });

  test("Enter pressed again and again, or held, ends at the last stage and goes nowhere else", async ({ page, request }) => {
    const to = await put(request);
    await open(page, to("luck"));
    await how(page).focus();
    await page.keyboard.press("Enter");
    await expect(line(page)).toHaveText(HOW[0]!.says);
    for (let i = 0; i < 8; i++) await page.keyboard.press("Enter");
    await expect(line(page)).toHaveText(HOW.at(-1)!.says);
    await expect(inBar(page, "Next")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(how(page)).toBeFocused();
    await page.waitForTimeout(500);
    // Held down: one press, and then the keyboard's own repeats of it.
    for (let i = 0; i < 12; i++) await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(line(page)).toHaveText(HOW[0]!.says);
    await expect(inBar(page, "Next")).toBeFocused();
    await inBar(page, "Close").focus();
    for (let i = 0; i < 6; i++) await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(how(page)).toBeFocused();
    await expect(bar(page)).toHaveCount(0);
  });

  test("it waits while the graph is out of sight, and goes on when the reader is back", async ({ page, request }) => {
    const to = await put(request);
    await open(page, to("luck"), 390);
    await how(page).click();
    await expect(line(page)).toHaveText(HOW[0]!.says);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await expect.poll(() => page.locator(".graph .gx-plot[data-main]").evaluate((p) => p.getBoundingClientRect().bottom)).toBeLessThan(0);
    await page.waitForTimeout(6000);
    expect(await at(page)).toBe("marks");
    await page.locator(".graph .gx-plot[data-main]").evaluate((p) => p.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(line(page)).toHaveText(HOW[1]!.says, { timeout: 15_000 });
  });

  test("a press at the foot of a phone's window brings the pile to where it can be read", async ({ page, request }) => {
    const to = await put(request);
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      await page.emulateMedia({ reducedMotion });
      await open(page, to("luck"), 390);
      // The row of buttons stands at the foot, so what opens under it opens past the window's edge.
      await page.locator(".graph-asks").evaluate((r) => scrollBy({ top: r.getBoundingClientRect().top - (innerHeight - 74), behavior: "instant" }));
      await luck(page).click();
      await expect(luck(page)).toHaveText("Hide the pile");
      await expect(panel(page).locator("p").first()).toBeInViewport({ ratio: 1 });
      await expect(pile(page)).toBeInViewport({ ratio: 1 });
      await expect(luck(page)).toBeInViewport({ ratio: 1 });
      await page.waitForTimeout(500);
      await luck(page).click();
      await expect(luck(page)).toHaveText("Could it be luck?");
      // Where there is room for it under the row, the page stays where it is. This page ends too soon under its graph for that, so it is made longer.
      await page.waitForTimeout(500);
      await page.locator(".graph-asks").evaluate((r) => {
        document.body.style.paddingBottom = "100vh";
        scrollBy({ top: r.getBoundingClientRect().top - 20, behavior: "instant" });
      });
      const top = () => page.locator(".graph-asks").evaluate((r) => Math.round(r.getBoundingClientRect().top)), was = await top();
      expect(was).toBeGreaterThan(0);
      expect(was).toBeLessThan(40);
      // With what follows the graph in sight, a browser that kept that still would send the pile and its button off the top.
      await luck(page).click();
      await expect(panel(page)).toBeVisible();
      await page.waitForTimeout(600);
      expect(await top()).toBe(was);
      await panel(page).getByRole("button", { name: "Close" }).click();
      await expect(panel(page)).toHaveCount(0);
      await page.waitForTimeout(300);
      expect(await top()).toBe(was);
      const see = page.locator(".graph .graph-see");
      await see.click();
      await expect(see).toHaveAttribute("aria-expanded", "true");
      await page.waitForTimeout(300);
      expect(await top()).toBe(was);
    }
  });

  test("a second press while the script is on the way, or as a double tap, doesn't shut what the first opens", async ({ page, request }) => {
    const to = await put(request);
    await open(page, to("luck"), 390);
    await page.route(/\/_next\/static\/chunks\/.*\.js/, async (r) => { await new Promise((go) => setTimeout(go, 2500)); await r.continue(); });
    await luck(page).click();
    await expect(luck(page)).toHaveText("Loading");
    await luck(page).click();
    await expect(panel(page)).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(3000);
    await expect(panel(page)).toBeVisible();
    await expect(luck(page)).toHaveText("Hide the pile");
    await luck(page).click();
    await expect(panel(page)).toHaveCount(0);
    await page.waitForTimeout(500);
    await luck(page).dblclick();
    await page.waitForTimeout(500);
    await expect(panel(page)).toBeVisible();
  });

  test("a keyboard alone goes through both, and Escape gives the focus back", async ({ page, request, browserName }) => {
    const to = await put(request);
    await open(page, to("luck"));
    await how(page).focus();
    await page.keyboard.press("Enter");
    await expect(bar(page).getByRole("button", { name: "Next" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(line(page)).toHaveText(HOW[1]!.says);
    await expect(line(page)).toHaveAttribute("aria-live", "polite");
    await page.keyboard.press("Escape");
    await expect(how(page)).toBeFocused();
    expect(await at(page)).toBe("finding");

    // Safari's Tab goes past buttons until a person turns that on, so there the focus is put where Tab would take it.
    if (browserName === "webkit") await luck(page).focus();
    else await page.keyboard.press("Tab");
    await expect(luck(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(luck(page)).toHaveAttribute("aria-expanded", "true");
    await pile(page).focus();
    const read = panel(page).locator("small").last();
    // What a dot is stands over the pile, and only what a press reads is said each time.
    await expect(read).toBeEmpty();
    await expect(read).toHaveAttribute("aria-live", "polite");
    await page.keyboard.press("Home");
    await expect(read).toHaveText(/^\u2212?[\d,.]+\u00a0ms, one of 1,000$/);
    const least = await read.textContent();
    await page.keyboard.press("ArrowRight");
    await expect(read).not.toHaveText(least!);
    await page.keyboard.press("ArrowLeft");
    await expect(read).toHaveText(least!);
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(luck(page)).toBeFocused();
    await expect(luck(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("the pile is the server's own deals, under the graph, and a press on a dot reads it", async ({ page, request }) => {
    const to = await put(request);
    for (const width of [1440, 820, 390, 320]) {
      await open(page, to("pairs"), width);
      await luck(page).click();
      const g = staged[PAIRS]!, says = luckWords(g)!, d = dealt(handOf(g.recipe.luck!, g.data!)!), big = d.dealt.filter((_, k) => asBig(d, k)).length;
      await expect(panel(page)).toContainText(says.ask);
      await expect(panel(page)).toContainText(says.found);
      await expect(panel(page)).toContainText(says.each);
      await pile(page).scrollIntoViewIfNeeded();
      // Each dot is drawn by one "M", dark for the deals as big as the real one.
      const dots = (kind: string) => pile(page).locator(`.graph-${kind}`).evaluate((p) => p.getAttribute("d")!.split("M").length - 1);
      await expect.poll(async () => [await dots("pale"), await dots("dark")], { timeout: 15_000 }).toEqual([d.dealt.length - big, big]);
      expect(await nothingPastTheEdge(page), `${width}`).toBe(true);
      // The graph is above the panel, and nothing covers it.
      const plot = (await page.locator(".graph .gx-plot[data-main]").boundingBox())!, under = (await panel(page).boundingBox())!;
      expect(under.y).toBeGreaterThanOrEqual(plot.y + plot.height);
      const read = panel(page).locator("small").last(), before = await tall(read);
      const box = (await pile(page).boundingBox())!;
      await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.75);
      const said = d.dealt.map((v) => `${amount(v * says.times, says.dp, says.unit)}, one of 1,000`);
      expect(said).toContain(await read.textContent());
      expect(await tall(read)).toBe(before);
      await luck(page).click();
      await expect(panel(page)).toHaveCount(0);
    }
  });

  test("a slope in the pile is the one on the graph", async ({ page, request }) => {
    const to = await put(request);
    await open(page, to("points"), 390);
    await expect(page.locator(".graph .gx-plot[data-main]")).toContainText("2.5 points");
    await luck(page).click();
    await expect(pile(page).locator(".graph-name")).toHaveText("\u22122.5\u00a0points");
    await expect(panel(page)).toContainText("for every 10% more of private rent");
  });

  test("one is open at a time", async ({ page, request }) => {
    const to = await put(request);
    await open(page, to("luck"), 390);
    await luck(page).click();
    await expect(panel(page)).toBeVisible();
    await how(page).click();
    await expect(panel(page)).toHaveCount(0);
    await expect(bar(page)).toBeVisible();
    await expect(luck(page)).toBeHidden();
    await bar(page).getByRole("button", { name: "Close" }).click();
    // The numbers open right under the button, as they always did, and not past the foot of the pile.
    await luck(page).click();
    await page.getByRole("button", { name: "See the numbers" }).click();
    await expect(panel(page)).toHaveCount(0);
    await expect(page.locator(".graph .gx-sr table").first()).toBeInViewport({ ratio: 0.01 });
  });

  test("a window that changes size keeps the stage it is at", async ({ page, request }) => {
    const to = await put(request);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, to("luck"));
    await how(page).click();
    await expect(line(page)).toHaveText(HOW[0]!.says);
    await page.setViewportSize({ width: 700, height: 844 });
    await expect.poll(() => page.locator(".graph .gx-plot[data-main] svg.gx").first().getAttribute("viewBox")).toBeTruthy();
    await page.waitForTimeout(600);
    expect(await at(page)).toBe("marks");
  });

  test("with less motion asked for nothing plays, the marks are simply there and so is the pile", async ({ page, request }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const to = await put(request);
    await open(page, to("luck"));
    await how(page).click();
    await expect(line(page)).toHaveText(HOW[0]!.says);
    await page.waitForTimeout(4000);
    await expect(line(page)).toHaveText(HOW[0]!.says);
    await bar(page).getByRole("button", { name: "Next" }).click();
    expect(await page.locator(".graph").evaluate((g) => g.getAnimations({ subtree: true }).length)).toBe(0);
    await page.keyboard.press("Escape");
    await luck(page).click();
    await expect(pile(page)).toBeVisible();
    expect(await pile(page).locator("g path").evaluateAll((l) => l.reduce((n, p) => n + p.getAttribute("d")!.split("M").length - 1, 0))).toBe(1000);
  });

  test("paper has the finished graph and neither button", async ({ page, request, browserName }) => {
    const to = await put(request);
    await open(page, to("luck"));
    await how(page).click();
    await expect(line(page)).toHaveText(HOW[0]!.says);
    await page.evaluate(() => dispatchEvent(new Event("beforeprint")));
    await page.emulateMedia({ media: "print" });
    expect(await at(page)).toBe("finding");
    for (const t of ["How it was done", "Could it be luck?", "Next"]) await expect(page.getByText(t, { exact: true })).toBeHidden();
    if (browserName === "chromium") expect((await page.pdf()).length).toBeGreaterThan(1000);
  });

  test("with scripts off there is neither button, and no gap where they were", async ({ browser, request, baseURL }) => {
    const to = await put(request), off = await browser.newContext({ javaScriptEnabled: false, baseURL }), page = await off.newPage();
    await page.goto(to("luck"));
    await expect(page.locator(".graph")).toBeVisible();
    await expect(page.locator(".graph-asks")).toBeHidden();
    expect(await at(page)).toBe("finding");
    await off.close();
  });

  test("where the script can't be fetched the button says so, and the next press works", async ({ page, request }) => {
    const to = await put(request);
    await open(page, to("luck"));
    let refused = 0;
    await page.route(/\/_next\/static\/chunks\/.*\.js/, (r) => (refused++ ? r.fallback() : r.abort()));
    await luck(page).click();
    const again = page.getByRole("button", { name: "That didn\u2019t load. Press again." });
    await expect(again).toBeVisible();
    expect(refused).toBe(1);
    await again.click();
    await expect(panel(page)).toBeVisible();
    await expect(luck(page)).toBeVisible();
  });

  test("in a contrast theme the deals differ by more than their colour", async ({ page, request }) => {
    // With less motion the dots are there at once, so none is changed for another while it is looked at.
    await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
    const to = await put(request);
    await open(page, to("pairs"));
    await luck(page).click();
    const look = (kind: string) => pile(page).locator(`.graph-${kind}`).evaluate((p) => { const s = getComputedStyle(p); return [s.fill === "none", s.stroke === "none"]; });
    test.skip(!(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)), "This browser has no contrast themes to try");
    expect(await look("pale")).toEqual([true, false]);
    expect(await look("dark")).toEqual([false, true]);
  });

  for (const theme of NEW_THEMES) {
    const { id } = theme, first = stagesOf(staged[GROUPS]!, WIDTHS, lookOf(theme))[0]!.says;
    test(`${id}: both can be read, by eye and by a screen reader`, async ({ page, request }) => {
      const to = await put(request, id);
      for (const width of [1280, 390]) {
        await open(page, to("luck"), width);
        const clean = async (what: string) => {
          const r = await new AxeBuilder({ page }).include(".graph").analyze();
          expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`), `${what} at ${width}`).toEqual([]);
        };
        await clean("at rest");
        await how(page).click();
        // In the look's own word for a mark: "one dot each", "one circle each".
        await expect(line(page)).toHaveText(first);
        await bar(page).getByRole("button", { name: "Next" }).click();
        await page.waitForTimeout(700);
        await clean("the stages");
        await page.keyboard.press("Escape");
        await luck(page).click();
        await pile(page).scrollIntoViewIfNeeded();
        await page.waitForTimeout(1800);
        await clean("the pile");
        expect(await nothingPastTheEdge(page)).toBe(true);
      }
    });
  }

  test("a page loads next to nothing for them before a press, and a page with no graph nothing", async ({ page, request }) => {
    const to = await put(request, "exhbt2", { ...DOCS, plain: project({ ...sectionOf("08"), recipe: undefined }) });
    const asked: Response[] = [];
    page.on("response", (r) => void (r.request().resourceType() === "script" && asked.push(r)));
    await open(page, to("luck"));
    const before = asked.length;
    await how(page).click();
    await expect(bar(page)).toBeVisible();
    const come = asked.slice(before);
    expect(come.length, "a script comes, and only now").toBeGreaterThan(0);
    // On a finished build, what a press costs: the bar, the pile and the sums, zipped as they are sent. The tests' own build keeps
    // every name in the code at its full length (next.config.ts), so Next's own shortener does it here first, as it does for the live site.
    if (process.env.E2E_BUILT) {
      await loadBindings();
      const sizes = await Promise.all(come.map(async (r) => gzipSync((await minify(await r.text(), { compress: true, mangle: true })).code).length));
      expect(sizes.reduce((a, b) => a + b), come.map((r, i) => `${new URL(r.url()).pathname.split("/").at(-1)} ${sizes[i]}`).join(", ")).toBeLessThanOrEqual(6 * 1024);
    }
    // Both are in it, so the other button asks for nothing.
    const now = asked.length;
    await bar(page).getByRole("button", { name: "Close" }).click();
    await luck(page).click();
    await expect(pile(page)).toBeVisible();
    expect(asked.length).toBe(now);
    await page.goto(to("plain"));
    await expect(page.locator(".graph-asks")).toHaveCount(0);
    expect(await page.content()).not.toContain("graph-asks");
  });
});
