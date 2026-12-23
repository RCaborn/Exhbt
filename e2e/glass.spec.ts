import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { withoutFinish } from "./helpers";

/*
 * Glass on what floats, and buttons that answer (decision 0043), on /dev/glass, where every strength and every button
 * is drawn. What the words on each strength come to is worked out by scripts/check-tokens.mjs.
 * Run: E2E_PORT=3352 npx playwright test e2e/glass.spec.ts --workers=1
 */
const BLUR = "blur(9px) saturate(1.7)";

async function open(page: Page) {
  await page.goto("/dev/glass");
  await expect(page.getByRole("heading", { level: 1, name: "Glass and buttons" })).toBeVisible();
  await expect(page.locator("[data-row=kinds] .astryx-button").first()).toBeEnabled();
}
const paint = (page: Page, selector: string, pseudo?: "::before") =>
  page.locator(selector).first().evaluate(
    (el, pseudo) => {
      const s = getComputedStyle(el, pseudo);
      return { blur: s.getPropertyValue("backdrop-filter") || s.getPropertyValue("-webkit-backdrop-filter"), ground: s.backgroundColor };
    },
    pseudo ?? null,
  );

test("each strength is glass, and a bar that holds menus keeps its glass behind it", async ({ page }) => {
  await open(page);
  for (const [name, ground] of [
    ["glass-panel", "rgba(255, 255, 255, 0.92)"],
    ["glass-ink", "rgba(14, 15, 18, 0.9)"],
    ["glass-mint", "rgba(79, 233, 180, 0.68)"],
  ] as const)
    expect(await paint(page, `#strengths [data-sample="${name}"], #strengths .${name}`), name).toEqual({ blur: BLUR, ground });
  expect(await paint(page, ".glass-bar.glass-behind", "::before")).toEqual({ blur: BLUR, ground: "rgba(255, 255, 255, 0.74)" });
  expect(await paint(page, ".glass-bar.glass-behind"), "the bar itself").toMatchObject({ blur: "none" });
  // The mint button inside it is a tint, never glass on glass.
  expect(await paint(page, ".glass-behind .glass-mint")).toEqual({ blur: "none", ground: "rgba(79, 233, 180, 0.55)" });
});

/** A bar's own box, and the boxes its glass and its edge are drawn in, with how the glass is cut back. */
const pill = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const glass = getComputedStyle(el, "::before");
    const edge = getComputedStyle(el, "::after");
    const bar = el.getBoundingClientRect();
    return {
      bar: { width: bar.width, height: bar.height },
      glass: { width: parseFloat(glass.width), height: parseFloat(glass.height), border: glass.borderTopWidth, cut: glass.clipPath },
      edge: { width: parseFloat(edge.width), height: parseFloat(edge.height), shadow: edge.boxShadow },
    };
  });

test("a pill's glass runs on past its edge all the way round and is cut back to it, so words are soft right up to the edge", async ({ page }) => {
  await open(page);
  const p = await pill(page, "#bar .glass-pill");
  // A blur sees only its own box, so there is 14px more on every side. More than that would reach past the side of the window.
  expect(p.glass.width).toBeCloseTo(p.bar.width + 28, 1);
  expect(p.glass.height).toBeCloseTo(p.bar.height + 28, 1);
  expect(p.glass.border).toBe("14px");
  expect(p.glass.cut).toMatch(/^inset\(14px round /);
  // The line round it and its shadow are not in the part that is cut, or they would go with it.
  expect(p.edge.width).toBeCloseTo(p.bar.width, 1);
  expect(p.edge.height).toBeCloseTo(p.bar.height, 1);
  expect(p.edge.shadow).not.toBe("none");
});

test("a menu opened from a glass bar is glass over the page, and one with a red choice is thicker", async ({ page }) => {
  await open(page);
  const bar = page.locator("#bar .glass-bar");
  await bar.getByRole("button", { name: "Look" }).click();
  const menu = page.locator(".astryx-dropdown-menu").filter({ visible: true });
  await expect(menu).toHaveCSS("background-color", "rgba(255, 255, 255, 0.74)");
  await expect(menu).toHaveCSS("backdrop-filter", BLUR);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await bar.getByRole("button", { name: "More" }).click();
  await expect(menu).toHaveCSS("background-color", "rgba(255, 255, 255, 0.92)");
});

const isSolid = async (page: Page) => {
  for (const [selector, pseudo] of [["#strengths .glass-panel"], ["#strengths .glass-ink"], ["#strengths .glass-mint"], [".glass-bar.glass-behind", "::before"]] as const) {
    const now = await paint(page, selector, pseudo);
    expect(now.blur, selector).toBe("none");
    expect(now.ground, selector).toMatch(/^rgb\(/); // No share: nothing shows through.
  }
};

test("glass is solid for less transparency", async ({ page }) => {
  // Playwright has no name for this setting, so it is asked for in Chromium's own words.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
  await open(page);
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-transparency: reduce)").matches)).toBe(true);
  await isSolid(page);
});

for (const [name, media] of [
  ["more contrast", { contrast: "more" }],
  ["forced colours", { forcedColors: "active" }],
  ["paper", { media: "print" }],
] as const)
  test(`glass is solid for ${name}`, async ({ page }) => {
    await page.emulateMedia(media);
    await open(page);
    await isSolid(page);
  });

const PRESSED = "matrix(0.97, 0, 0, 0.97, 0, 0)";
const AT_REST = "matrix(1, 0, 0, 1, 0, 0)";

test("a button gives when it is pressed, by mouse, by the space bar and by Enter, and nothing beside it moves", async ({ page }) => {
  await open(page);
  const button = page.getByRole("button", { name: "Get my free roadmap" });
  const boxes = () => page.locator("#buttons .astryx-button").evaluateAll((els) => els.map((e) => [(e as HTMLElement).offsetLeft, (e as HTMLElement).offsetTop, (e as HTMLElement).offsetWidth]));
  const rest = await boxes();
  await button.hover();
  expect(await button.evaluate((el) => el.style.getPropertyValue("--light-x"))).toMatch(/px$/);
  await expect(button.locator(".lucide-arrow-right")).toHaveCSS("translate", "3px");
  await page.mouse.down();
  await expect(button).toHaveCSS("transform", PRESSED);
  expect(await boxes()).toEqual(rest);
  // Let go somewhere else and it comes back.
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await expect(button).toHaveCSS("transform", AT_REST);
  await button.focus();
  await page.keyboard.down(" ");
  await expect(button).toHaveCSS("transform", PRESSED);
  await page.keyboard.up(" ");
  await expect(button).toHaveCSS("transform", AT_REST);
  // Enter has no "held down": the button is marked for 90ms. How far it had gone down when the mark came off.
  await expect(async () => {
    const down = button.evaluate(
      (el) =>
        new Promise<number>((done) => {
          const size = () => new DOMMatrix(getComputedStyle(el).transform).a;
          const late = setTimeout(() => done(1), 2_000);
          new MutationObserver((_, watch) => {
            const now = size();
            if (el.hasAttribute("data-pressed")) return;
            watch.disconnect();
            clearTimeout(late);
            done(now);
          }).observe(el, { attributeFilter: ["data-pressed"] });
        }),
    );
    await page.keyboard.press("Enter");
    expect(await down).toBeLessThan(0.985);
  }).toPass({ timeout: 15_000 });
  await expect(button).not.toHaveAttribute("data-pressed");
  await expect(button).toHaveCSS("transform", AT_REST);
});

test("a button that is off or busy doesn't give", async ({ page }) => {
  await open(page);
  for (const button of [page.getByRole("button", { name: "Not yet" }), page.locator("[data-row=kinds] [aria-busy=true]")]) {
    await expect(button).toHaveCount(1);
    await button.scrollIntoViewIfNeeded();
    const b = (await button.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(200);
    expect(["none", AT_REST]).toContain(await button.evaluate((el) => getComputedStyle(el).transform));
    await page.mouse.up();
  }
});

test("a finger brings no light", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page);
  const button = page.getByRole("button", { name: "Get my free roadmap" });
  await button.tap();
  expect(await button.evaluate((el) => [el.style.getPropertyValue("--light-x"), getComputedStyle(el, "::after").content])).toEqual(["", "none"]);
  await context.close();
});

test("with reduced motion a press moves nothing, and there is no light", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const button = page.getByRole("button", { name: "Get my free roadmap" });
  await button.hover();
  await page.mouse.down();
  await expect(button).toHaveCSS("transform", "none");
  await expect(button.locator(".lucide-arrow-right")).toHaveCSS("translate", "none");
  expect(await button.evaluate((el) => [getComputedStyle(el, "::after").content, el.style.getPropertyValue("--light-x")])).toEqual(["none", ""]);
  await page.mouse.up();
});

test("axe finds nothing wrong with the buttons, and can judge every one of them at rest", async ({ page }) => {
  await open(page);
  // The mint button's own top light is an image, which axe can't measure; the light under the pointer must not be one more.
  await withoutFinish(page);
  const { violations, incomplete } = await new AxeBuilder({ page }).include("[data-row=kinds]").include("[data-row=icons]").withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  expect(incomplete.filter((v) => v.id === "color-contrast").flatMap((v) => v.nodes.map((n) => `unjudged: ${n.target}`))).toEqual([]);
});
