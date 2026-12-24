import { expect, test, type Page } from "@playwright/test";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { AS_IT_WAS } from "./as-it-was";

// Home before the new one (decision 0051).
test.use({ storageState: AS_IT_WAS });

/*
 * Movement that answers (decision 0035): Home's looks melt into each other and your shape on the skill radar travels,
 * each only when pressed. With reduced motion asked for, nothing moves at all, not even Home's example exhbt, which
 * is otherwise put together as it is scrolled into view (decision 0036, e2e/example-parts.spec.ts): with motion on,
 * only its animations tied to the scroll are left out of what the page is animating. Choosing a look never moves or
 * resizes the frame round the page (from the first choice its window keeps the height it had, until its width
 * changes; on paper it takes the page's own height), and the travel moves nothing round the radar. The test tagged
 * @safari also runs in Safari's engine (the `safari` project in playwright.config.ts).
 */

const HERO = "section[aria-labelledby=hero]";
const RADAR = "section[aria-labelledby=gaps-example]";
const [, FIRST, NEXT] = PORTFOLIO_THEMES.map((t) => t.id) as [string, string, string];
/** The dark look: paper redraws its page light (printStyle in components/portfolio/themeFonts.ts), but not the window round it. */
const NIGHT = PORTFOLIO_THEMES.find((t) => t.look === "night")!.id;

/** A look's label (its radio is visually hidden inside it). */
const look = (page: Page, id: string) => page.locator(`${HERO} label`, { has: page.locator(`input[name=home-look][value="${id}"]`) });

/**
 * Chooses a look, pressed until the page takes it (a press before hydration does nothing), and lets any melt end and
 * the look's faces load (a look's face is fetched when it is first used, and the page takes its height when it comes).
 */
async function choose(page: Page, id: string) {
  await expect(async () => {
    await look(page, id).click();
    await expect(page.locator(`${HERO} [data-portfolio-home]`)).toHaveAttribute("data-theme", id, { timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
  await page.waitForFunction((hero) => !document.querySelector<HTMLElement>(`${hero} [inert]`)?.style.viewTransitionName, HERO);
  await page.evaluate(() => document.fonts.ready.then(() => null));
}

/** One frame of the page. A box is [left, top from the top of the page, width, height]. */
type Frame = {
  pressed: boolean;
  /** The frame round Home's page, and the name the page takes while it melts ("" at rest). */
  frame: number[];
  melting: string;
  /** The names the site's bar and the dock of looks have. */
  held: string[];
  /**
   * What the document is animating (CSS, the Web Animations API, view transitions), as "target duration", leaving out
   * only the example exhbt's animations tied to the scroll: they wait for a scroll, never for time. One tied to the
   * scroll anywhere else is still here.
   */
  running: string[];
  /** Every animation tied to the scroll, the example exhbt's and any other: under reduced motion there are none. */
  scrolled: number;
  /** The radar's card; SVG's own animation in it, which the document's list leaves out; the copies that travel. */
  card: number[];
  smil: number;
  travel: number;
  /** Your shape on the radar: its points, and whether it is hidden under a travelling copy. */
  you: string | null;
  hidden: string | null;
};

/** Records a frame now and one at every frame after it, until a second after the next press. */
async function record(page: Page) {
  await page.evaluate(
    ([hero, radar]) => {
      const box = (el: Element | null | undefined) => {
        if (!el) return [];
        const r = el.getBoundingClientRect();
        return [r.x, r.y + scrollY, r.width, r.height];
      };
      const motion: { frames: Frame[]; done: boolean } = { frames: [], done: false };
      (window as unknown as { motion: typeof motion }).motion = motion;
      let pressed = 0;
      document.addEventListener("click", () => (pressed ||= performance.now()), { capture: true, once: true });
      /** Tied to the scroll inside the example exhbt (decision 0036), as e2e/a11y.spec.ts's wait reads it. */
      const inPicture = (a: Animation) => a.timeline !== document.timeline && !!(a.effect as KeyframeEffect | null)?.target?.closest("[data-example-parts]");
      const sample = () => {
        const you = document.querySelector(`${radar} polygon[data-series=you]`);
        motion.frames.push({
          pressed: pressed > 0,
          frame: box(document.querySelector(`${hero} figure > div`)),
          melting: document.querySelector<HTMLElement>(`${hero} [inert]`)?.style.viewTransitionName ?? "",
          held: [".site-nav", `${hero} .glass-bar`].map((s) => getComputedStyle(document.querySelector(s)!).viewTransitionName),
          running: document
            .getAnimations()
            .filter((a) => a.playState === "running" && !inPicture(a))
            .map((a) => {
              const e = a.effect as KeyframeEffect | null;
              return `${e?.pseudoElement ?? e?.target?.nodeName ?? "?"} ${e?.getTiming().duration}ms`;
            }),
          scrolled: document.getAnimations().filter((a) => a.timeline !== document.timeline).length,
          card: box(document.querySelector(`${radar} [data-hydrated]`)?.parentElement?.parentElement),
          smil: document.querySelectorAll(`${radar} :is(animate, animateTransform, animateMotion, set)`).length,
          travel: document.querySelectorAll(`${radar} [data-travel]`).length,
          you: you?.getAttribute("points") ?? null,
          hidden: you?.getAttribute("visibility") ?? null,
        });
        if (pressed && performance.now() - pressed > 1000) motion.done = true;
        else requestAnimationFrame(sample);
      };
      sample();
    },
    [HERO, RADAR],
  );
}

async function recorded(page: Page): Promise<Frame[]> {
  await page.waitForFunction(() => (window as unknown as { motion: { done: boolean } }).motion.done);
  return page.evaluate(() => (window as unknown as { motion: { frames: Frame[] } }).motion.frames);
}

test.describe("with reduced motion asked for", () => {
  test.use({ reducedMotion: "reduce" });

  test("nothing animates after choosing a look or pressing After, and the radar holds no animation", { tag: "@safari" }, async ({ page }) => {
    await page.goto("/");
    await choose(page, FIRST);
    await record(page);
    await look(page, NEXT).click();
    await expect(page.locator(`${HERO} [data-portfolio-home]`)).toHaveAttribute("data-theme", NEXT);
    const chosen = await recorded(page);
    await record(page);
    await page.locator(RADAR).getByRole("button", { name: "After the projects" }).click();
    const pressed = await recorded(page);
    for (const f of [...chosen, ...pressed]) expect(f).toMatchObject({ melting: "", running: [], scrolled: 0, smil: 0, travel: 0, hidden: null });
    // The look changed at once and the frame kept its box.
    for (const f of chosen) expect(f.frame).toEqual(chosen[0]!.frame);
    // Your shape changed at once, in the first frame after the press, and stayed.
    const shapes = [...new Set(pressed.filter((f) => f.pressed).map((f) => f.you))];
    expect(shapes).toHaveLength(1);
    expect(shapes[0]).not.toBe(pressed[0]!.you);
  });
});

test("with motion on, the melt never moves or resizes the frame round the page", async ({ page }) => {
  await page.goto("/");
  // The frame at rest, in the first look, once the page has hydrated and its faces are in.
  await expect(page.locator(`${RADAR} [data-hydrated=true]`)).toBeAttached();
  await page.evaluate(() => document.fonts.ready.then(() => null));
  // The frame is the hero's first figure's box; the page inside it has figures of its own.
  const rest = await page.locator(`${HERO} figure > div`).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return [r.x, r.y + scrollY, r.width, r.height];
  });
  // A shorter look, then a taller one, melting from one to the other.
  await choose(page, FIRST);
  await record(page);
  await look(page, NEXT).click();
  await expect(page.locator(`${HERO} [data-portfolio-home]`)).toHaveAttribute("data-theme", NEXT);
  const frames = await recorded(page);
  // The page melted: the browser faded a picture of the old look off the new one, and moved or resized no picture.
  const running = frames.flatMap((f) => f.running);
  expect(frames.some((f) => f.melting === "home-look")).toBe(true);
  expect(running).toContain("::view-transition-old(home-look) 320ms");
  expect(running.filter((r) => r.startsWith("::view-transition-group"))).toEqual([]);
  // The top bar and the dock of looks have names of their own while it runs, so they are drawn over the melt and hold
  // still. At rest the bar has none: a named part sees nothing of the page, so its glass would go plain.
  expect(running.filter((r) => /site-bar|home-dock/.test(r))).toEqual([]);
  for (const f of frames.filter((f) => f.running.some((r) => r.includes("(home-look)")))) expect(f.held).toEqual(["site-bar", "home-dock"]);
  expect(frames.at(-1)!.held).toEqual(["none", "none"]);
  // The frame's box, height and all, was the one it had at rest before, during and after the melt.
  for (const f of frames) expect(f.frame).toEqual(rest);
  // And the melt left nothing behind.
  expect(frames.at(-1)).toMatchObject({ melting: "", running: [] });
  // A new width lets the window's height go: the page takes its own height there.
  await page.setViewportSize({ width: 1000, height: 900 });
  const held = page.locator(`${HERO} [inert]`).first();
  await expect.poll(() => held.evaluate((el) => (el as HTMLElement).style.height)).toBe("");
  const [windowHeight, pageHeight] = await held.evaluate((el) => [el.getBoundingClientRect().height, el.firstElementChild!.getBoundingClientRect().height]);
  expect(windowHeight).toBeCloseTo(pageHeight!, 0);
});

test("on paper the window takes the page's own height, and back on screen it holds the height it had", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(`${RADAR} [data-hydrated=true]`)).toBeAttached();
  await page.evaluate(() => document.fonts.ready.then(() => null));
  const box = () =>
    page.locator(`${HERO} figure > div`).first().evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.x, r.y + scrollY, r.width, r.height];
    });
  const held = page.locator(`${HERO} [inert]`).first();
  const rest = await box();
  await choose(page, NIGHT);
  // Printed (or saved as a PDF), the layout is narrower and its type smaller, so the page is not the height held on
  // screen. The window still holds that height, but paper lets it go: no band of the look's ground under the page.
  await page.emulateMedia({ media: "print" });
  // Print keeps grounds exactly (globals.css), so the floor under the picture is left off paper.
  await expect(page.locator(`${HERO} [data-hero-floor]`)).toBeHidden();
  expect(await held.evaluate((el) => (el as HTMLElement).style.height)).not.toBe("");
  const [windowHeight, pageHeight] = await held.evaluate((el) => [el.getBoundingClientRect().height, el.firstElementChild!.getBoundingClientRect().height]);
  expect(windowHeight).toBeCloseTo(pageHeight!, 0);
  // Back on screen the frame is the box it was at rest, held height and all.
  await page.emulateMedia({ media: "screen" });
  expect(await box()).toEqual(rest);
});

test.describe("at a phone's width", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("choosing each look in turn leaves the frame's box as it was at rest", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(`${RADAR} [data-hydrated=true]`)).toBeAttached();
    await page.evaluate(() => document.fonts.ready.then(() => null));
    const box = () =>
      page.locator(`${HERO} figure > div`).first().evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [r.x, r.y + scrollY, r.width, r.height];
      });
    const rest = await box();
    // Every look but the first, which is the one at rest; at this width Mono is the tallest and Classic professional the shortest.
    const looks = await page.locator(`${HERO} input[name=home-look]`).evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    expect(looks.length).toBeGreaterThan(2);
    for (const id of looks.slice(1)) {
      await choose(page, id);
      expect(await box(), id).toEqual(rest);
    }
  });
});

test("with motion on, your shape travels over its final self when pressed, and the card round it holds still", async ({ page }) => {
  await page.goto("/");
  const radar = page.locator(RADAR);
  await expect(radar.getByRole("button", { name: "After the projects" })).toBeVisible();
  // Nothing travels when the page arrives.
  await expect(radar.locator("[data-travel], animate")).toHaveCount(0);
  await record(page);
  await radar.getByRole("button", { name: "After the projects" }).click();
  const frames = await recorded(page);
  const pressed = frames.filter((f) => f.pressed);
  // The real shape is final from the first frame after the press (e2e/radar.spec.ts reads it straight away) and hidden
  // while a copy travels to it; then the copy goes and the real shape shows.
  expect(new Set(pressed.map((f) => f.you)).size).toBe(1);
  expect(pressed.some((f) => f.travel > 0 && f.smil > 0 && f.hidden === "hidden")).toBe(true);
  expect(frames.at(-1)).toMatchObject({ travel: 0, smil: 0, hidden: null });
  // The card keeps its place and size in both views.
  await record(page);
  await radar.getByRole("button", { name: "Now" }).click();
  const back = await recorded(page);
  for (const f of [...frames, ...back]) expect(f.card).toEqual(frames[0]!.card);
});
