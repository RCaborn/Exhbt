import AxeBuilder from "./axe";
import { planLines, priceEach } from "../lib/entitlements";
import { openedOn } from "../lib/opened-switch";
import { PAYMENTS_NOT_OPEN } from "../lib/payments";
import { expect, test, type Locator, type Page } from "./editor-test";
import { buildAhead, uniqueEmail } from "./helpers";

/*
 * The new Pricing (decision 0051): the order on a phone, what each plan says, the buttons while payments are open and
 * closed, and the two pictures that can be pressed. The switches are this browser's own cookies. The graphs go by
 * EXHBT_GRAPHS, so these run with it on and with it off. The frame, axe at every width and the script's weight are
 * e2e/front-pass.spec.ts's.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const JOBS = ["Graduate data scientist", "Energy analyst", "Volunteer coordinator"];
const GRAPHS = process.env.EXHBT_GRAPHS === "on";

async function open(page: Page, { pay = true, start = false, themes = false, trial = true } = {}) {
  for (const to of ["/dev/home?switch=on", `/dev/payments?state=${pay ? "open" : "closed"}`, `/dev/start?switch=${start ? "on" : "off"}`, "/dev/portfolio-kind?kind=page", `/dev/themes?set=${themes ? "on" : "off"}`])
    await page.request.get(to, { maxRedirects: 0 });
  // With no free trial the plans' own buttons stand where its button does (decision 0069; with it, e2e/trial-pages.spec.ts).
  if (!trial) expect((await page.request.get(`/dev/pages?set=story.tiles.refresh.opened${GRAPHS ? ".graphs" : ""}`, { maxRedirects: 0 })).status()).toBe(307);
  await page.goto("/pricing");
  await expect(page.locator(".front")).toHaveCount(1);
}
const plan = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const lines = (page: Page, name: string) => plan(page, name).locator(".front-plan-lines li").allTextContents();
const top = async (l: Locator) => (await l.boundingBox())!.y;
/** The middle of a small page, across the picture it is in, once it has come to rest. */
const across = (page: Page, i: number) =>
  page.locator(".front-fan-pages > *").nth(i).evaluate((e) => {
    const a = e.getBoundingClientRect(), b = e.closest(".front-shot")!.getBoundingClientRect();
    return Math.round(((a.left + a.width / 2 - b.left) / b.width) * 10) / 10;
  });

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await buildAhead(request, ["/pricing", "/dev/payments?state=open", "/dev/start?switch=on", "/dev/themes?set=on", "/account/billing", "/roadmap/new"]);
});
test.beforeEach(() => void test.setTimeout(120_000));

test("each plan says its price and its own lines, and the figures are lib/entitlements.ts's", async ({ page }) => {
  for (const themes of [false, true]) {
    await open(page, { themes });
    for (const [id, name] of [["free", "Free"], ["premium", "Premium"], ["max", "Max"]] as const) {
      await expect(plan(page, name).locator(".front-plan-name p")).toHaveText(priceEach(id)!);
      expect(await lines(page, name)).toEqual(planLines(id, { newThemes: themes, opened: openedOn() }));
      await expect(page.locator(`section#${id}`)).toHaveAccessibleName(name);
    }
    expect(await lines(page, "Free")).not.toContain("Your address reserved for you");
    // Only Max's line about looks follows the themes.
    expect((await lines(page, "Max")).at(-1)).toBe(themes ? "Every look for your exhbt" : "Every look for your exhbt, in every colour");
  }
  // While the start is open, Free reserves an address, and says so.
  await open(page, { start: true });
  expect(await lines(page, "Free")).toEqual(planLines("free", { reserves: true }));
  expect(await lines(page, "Free")).toContain("Your address reserved for you");
});

test("while plans can be bought, each has its button, and Billing asks a stranger to log in and shows a person their plan", async ({ page }) => {
  await open(page, { trial: false });
  for (const name of ["Premium", "Max"]) await expect(plan(page, name).getByRole("link", { name: `Choose ${name}` })).toHaveAttribute("href", "/account/billing");
  await expect(plan(page, "Free").getByRole("link", { name: "Build your roadmap" })).toHaveAttribute("href", "/roadmap/new");
  await expect(page.getByText(PAYMENTS_NOT_OPEN)).toHaveCount(0);
  await page.getByText("How does paying work?").click();
  await expect(page.getByText(`By card, through Stripe. Premium is ${priceEach("premium")} and Max is ${priceEach("max")}, and each renews until you cancel.`)).toBeVisible();

  await plan(page, "Premium").getByRole("link", { name: "Choose Premium" }).click();
  await page.waitForURL((url) => url.pathname === "/login" && url.searchParams.get("next") === "/account/billing");
  // The same page for someone logged in: the same buttons, which lead to the plan they have.
  await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("price"))}&next=/pricing`);
  await expect(page).toHaveURL(/\/pricing$/);
  await plan(page, "Max").getByRole("link", { name: "Choose Max" }).click();
  await expect(page).toHaveURL(/\/account\/billing$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("main").getByText("Free", { exact: false }).first()).toBeVisible();
});

test("while nobody can pay, the page says so where the buttons were and offers nothing to buy", async ({ page }) => {
  await open(page, { pay: false, trial: false });
  await expect(page.locator("[data-payments-closed]")).toHaveText([PAYMENTS_NOT_OPEN, PAYMENTS_NOT_OPEN]);
  for (const name of ["Premium", "Max"]) await expect(plan(page, name).getByRole("link")).toHaveCount(0);
  await expect(page.getByRole("main").locator('a[href*="billing"]')).toHaveCount(0);
  await expect(page.getByText("How does paying work?")).toHaveCount(0);
  // The prices stay, and so do the other two questions.
  await expect(plan(page, "Premium").locator(".front-plan-name p")).toHaveText(priceEach("premium")!);
  await page.getByText("What if I move to a smaller plan?").click();
  await expect(page.getByText("Nothing is deleted. Your exhbt shows as many published projects as your new plan allows, in your order. On Free your exhbt isn’t public")).toBeVisible();
  await expect(page.locator(".front-qs details")).toHaveCount(2);
});

test("Free leads to the start once its ways in are open", async ({ page }) => {
  await open(page, { start: true });
  await expect(plan(page, "Free").getByRole("link")).toHaveText(["Build your exhbt"]);
  await expect(plan(page, "Free").getByRole("link")).toHaveAttribute("href", /\/build$/);
});

test("on a phone the names and prices come first and lead to their plans, and on a laptop the plans are in view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const three = page.locator(".front-three a");
  await expect(three).toHaveText(["Free £0", `Premium ${priceEach("premium")}`, `Max ${priceEach("max")}`]);
  // All three are on the first screen, over the first picture.
  const last = (await three.last().boundingBox())!;
  expect(last.y + last.height).toBeLessThan(400);
  expect(await top(page.locator(".front-shot").first())).toBeGreaterThan(last.y);
  for (const box of await three.all()) expect((await box.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await three.last().click();
  await expect(page).toHaveURL(/#max$/);
  // Under the bar and not behind it.
  await expect.poll(() => top(page.locator("#max"))).toBeGreaterThanOrEqual(56);
  expect(await top(page.locator("#max"))).toBeLessThan(120);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/pricing");
  await expect(page.locator(".front-three")).toBeHidden();
  // The names, the prices and the buttons are on the first screen, but for the height of the preview's own strip.
  const strip = await top(page.locator(".front"));
  for (const name of ["Free", "Premium", "Max"]) {
    const button = (await plan(page, name).getByRole("link").boundingBox())!;
    expect(button.y + button.height - strip).toBeLessThanOrEqual(900);
  }
  const tops = await Promise.all(["Free", "Premium", "Max"].map((n) => top(plan(page, n).getByRole("heading"))));
  expect(new Set(tops.map(Math.round)).size).toBe(1);
});

for (const script of [true, false]) {
  test(`the glass over Free slides down and back, and Max's pages change places, ${script ? "by press and by key" : "with no script"}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: script, reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    try {
      const page = await context.newPage();
      await open(page);
      const cover = page.locator(".front-cover");
      const box = page.getByRole("checkbox", { name: "Only you can see it" });
      await expect(box).toBeChecked();
      const down = await top(cover);
      await cover.click();
      await expect(box).not.toBeChecked();
      expect(await top(cover)).toBeGreaterThan(down + 150);
      await expect(cover.locator("span")).toBeHidden();
      // What is left of it in view puts it back.
      await cover.click({ position: { x: 40, y: 20 } });
      await expect(box).toBeChecked();
      expect(Math.round(await top(cover))).toBe(Math.round(down));

      const jobs = page.getByRole("radiogroup", { name: "A page for each job" }).getByRole("radio");
      const next = page.locator(".front-fan-next").filter({ visible: true });
      const pill = page.locator(".front-fan .front-shot-pill span").filter({ visible: true });
      for (let i = 0; i < 4; i++) {
        await expect(jobs.nth(i % 3)).toBeChecked();
        await expect(pill).toHaveText([JOBS[i % 3]!]);
        // That job's page is in the middle, the next to its right and the other to its left.
        expect(await across(page, i % 3)).toBe(0.5);
        expect(await across(page, (i + 1) % 3)).toBeGreaterThan(0.5);
        expect(await across(page, (i + 2) % 3)).toBeLessThan(0.5);
        await expect(next).toHaveCount(1);
        await next.click();
      }
      if (script) {
        await box.focus();
        await page.keyboard.press("Space");
        await expect(box).not.toBeChecked();
        await expect(cover).toHaveCSS("outline-style", "solid");
        await jobs.nth(1).focus();
        await page.keyboard.press("ArrowRight");
        await expect(jobs.nth(2)).toBeChecked();
        await expect(pill).toHaveText([JOBS[2]!]);
        await expect(next).toHaveCSS("outline-style", "solid");
      }
    } finally {
      await context.close();
    }
  });
}

test("the pictures move only when they are pressed, and not at all under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  const moving = () => page.locator(".front-cover, .front-fan-pages > *").evaluateAll((all) => all.flatMap((e) => e.getAnimations()).length);
  expect(await moving()).toBe(0);
  await page.locator(".front-fan-next").filter({ visible: true }).click();
  expect(await moving()).toBeGreaterThan(0);
  await expect.poll(moving).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".front-fan-next").filter({ visible: true }).click();
  expect(await moving()).toBe(0);
});

test("the pages in the pictures are pictures: nothing in them is read out, found or copied", async ({ page }) => {
  await open(page, { themes: true });
  await expect(page.locator(".front-mini")).toHaveCount(5);
  expect(await page.locator(".front-mini").evaluateAll((all) => all.every((e) => e.getAttribute("aria-hidden") === "true" && e.textContent!.trim() === ""))).toBe(true);
  // Each wears its look: Max's is on Night's ground, and its graph is in Night's gold.
  await expect(page.locator(".front-shot-max .front-mini-page").first()).toHaveCSS("background-color", "rgb(9, 13, 25)");
  // Four drawings for all twenty graphs, or none while the engine is off.
  await expect(page.locator(".front-mini-marks symbol")).toHaveCount(GRAPHS ? 4 : 0);
  await expect(page.locator(".front-mini use")).toHaveCount(GRAPHS ? 20 : 0);
  await expect(page.locator(".front-mini .front-chart")).toHaveCount(GRAPHS ? 0 : 20);
  if (GRAPHS) for (const href of await page.locator(".front-mini use").evaluateAll((u) => u.map((e) => e.getAttribute("href")!))) await expect(page.locator(`symbol${href}`)).toHaveCount(1);
});

test("the graph in each picture is drawn in its look's own colours", async ({ page }) => {
  await open(page, { themes: true });
  const shot = await page.locator(".front-fan-pages > * .front-mini-lead .front-mini-graph").first().screenshot();
  // Night's gold, somewhere in it: a mark that lost its colour would be black on black.
  const gold = await page.evaluate(async (png) => {
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    await img.decode();
    const c = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }).getContext("2d")!;
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i]! > 150 && d[i]! > d[i + 2]! + 60) n++;
    return n;
  }, shot.toString("base64"));
  expect(gold).toBeGreaterThan(20);
});

test("on paper the plans are whole, and the page is out from under its glass", async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".front-cover")).toBeHidden();
  for (const name of ["Free", "Premium", "Max"]) expect((await lines(page, name)).length).toBeGreaterThan(3);
  // Every answer is printed, though none is open. Asked of the browser: Playwright calls what a closed question holds hidden in Safari.
  const answers = page.locator(".front-qs summary + *");
  await expect(answers).toHaveCount(4);
  expect(await answers.evaluateAll((all) => all.map((e) => (e as HTMLElement).checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) && e.getBoundingClientRect().height > 20))).toEqual([true, true, true, true]);
});

test("with everything on, axe finds nothing, glass down and up", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, { themes: true, start: true });
  await expect(page).toHaveTitle(/Exhbt/);
  for (const pressed of [false, true]) {
    if (pressed) {
      await page.locator(".front-cover").click();
      await page.locator(".front-fan-next").filter({ visible: true }).click();
    }
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  }
});
