import AxeBuilder from "./axe";
import { expect, test, type Page } from "@playwright/test";
import { buildAhead } from "./helpers";

/*
 * The strip of glass on the new Home (components/front/feed, decision 0051): a scroll feeds the two spreadsheets through it,
 * and a mouse, a finger or the keys drag it. The graphs' switch is the server's, so the first screen is looked at with them on
 * and off on /dev/front/top, and Home itself as the server has it. The rules with no page open are e2e/front-feed-rules.spec.ts.
 */

const TOP = "/dev/front/top";
const LAPTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const slider = (page: Page, of: "scroll" | "hand" = "scroll") => page.locator(`[data-feed="${of}"]`).getByRole("slider");
const bar = (page: Page, of: "scroll" | "hand" = "scroll") => page.locator(`[data-feed="${of}"] .front-pane-hold`);
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

const drawn = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const scrollTo = async (page: Page, y: number) => {
  await page.evaluate((y) => window.scrollTo(0, y), y);
  await drawn(page);
};

/** The line that says a preview isn't public yet isn't on the live site, and takes room from a first screen. */
const asLive = async (page: Page) => {
  await page.evaluate(() => [...document.querySelectorAll("p, div")].filter((e) => e.textContent!.trim().startsWith("Private preview.") && e.textContent!.length < 120)[0]?.remove());
  await drawn(page);
};

/** Where everything in a feed is, in pixels from its own top. */
const read = (page: Page, of: "scroll" | "hand" = "scroll") =>
  page.evaluate((of) => {
    const feed = document.querySelector<HTMLElement>(`[data-feed="${of}"]`)!;
    const top = feed.getBoundingClientRect().top;
    const pane = feed.querySelector("[data-pane]")!.getBoundingClientRect();
    const cuts = [...feed.querySelectorAll("[data-cut]")].map((el) => {
      const box = el.getBoundingClientRect(), face = el.querySelector(".front-face")!.getBoundingClientRect(), page = el.querySelector(".front-face > div")!.getBoundingClientRect();
      return { top: box.top - top, tall: box.height, out: face.bottom - box.top, drift: page.top - box.top, low: el.querySelector(".front-file")!.getBoundingClientRect().top - box.top, heads: (el.querySelector(".front-file-heads")?.getBoundingClientRect().top ?? NaN) - top };
    });
    const names = [...feed.querySelectorAll<HTMLElement>(".front-pane-name b")].filter((b) => getComputedStyle(b).visibility === "visible").map((b) => b.textContent);
    return { glass: pane.top + pane.height / 2 - top, paneTop: pane.top, paneFoot: pane.bottom, paneTall: pane.height, tall: feed.offsetHeight, cuts, names, hand: feed.hasAttribute("data-hand"), y: scrollY };
  }, of);
type Seen = Awaited<ReturnType<typeof read>>;

/** Each page is out as far as the middle of the glass and no further, and lies still while its window moves. */
function right(at: Seen, says: string, off = 1.5) {
  for (const [i, c] of at.cuts.entries()) {
    expect(Math.abs(c.out - Math.max(0, Math.min(c.tall, at.glass - c.top))), `${says}: page ${i + 1} ends at the glass (${JSON.stringify(at)})`).toBeLessThanOrEqual(off);
    expect(Math.abs(c.drift), `${says}: page ${i + 1} lies still`).toBeLessThanOrEqual(off);
  }
}
const whole = (at: Seen) => at.cuts.every((c) => Math.abs(c.out - c.tall) <= 1.5 && Math.abs(c.drift) <= 1.5);
const ready = (page: Page) => expect(page.locator("[data-feed]").last()).toHaveAttribute("data-ready", "");

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await buildAhead(request, ["/", TOP]);
});
test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
});

for (const [name, viewport] of [["a laptop", LAPTOP], ["a phone", PHONE], ["a short phone", { width: 390, height: 664 }], ["a small phone", { width: 360, height: 640 }], ["the narrowest phone", { width: 320, height: 640 }], ["a small laptop", { width: 1024, height: 768 }]] as const) {
  for (const graphs of ["on", "off"]) {
    test(`${name}, graphs ${graphs}: the first screen has the heading, what was found and the button, and nothing scrolls sideways`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`${TOP}?graphs=${graphs}`);
      await ready(page);
      await asLive(page);
      const at = await read(page);
      right(at, "at rest");
      expect(at.paneFoot, "all of the glass is in the first screen").toBeLessThanOrEqual(viewport.height + 22);
      const button = await page.locator("[data-pane] a").first().boundingBox();
      expect(button!.y + button!.height, "all of the button is in the first screen").toBeLessThanOrEqual(viewport.height);
      const found = await page.locator(".front-found").first().boundingBox();
      expect(found!.y + found!.height, "what was found is clear of the glass").toBeLessThanOrEqual(at.paneTop + 1);
      const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
      expect(heading!.y).toBeGreaterThan(0);
      if (graphs === "off" && viewport.width >= 360) {
        const title = page.locator(".front-chart-title").first();
        expect(await title.evaluate((el) => el.getClientRects()[0]!.height / parseFloat(getComputedStyle(el).lineHeight)), "the graph's title is one line").toBeLessThan(1.5);
      }
      expect(await sideways(page)).toBeLessThanOrEqual(0);
      await expect(page.locator('[data-feed="hand"]')).toHaveCount(graphs === "on" ? 1 : 0);
    });
  }
}

for (const [name, viewport] of [["a laptop", LAPTOP], ["a phone", PHONE], ["the narrowest phone", { width: 320, height: 640 }]] as const)
  test(`${name}, graphs off: the second project follows the first with no blank between them`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(`${TOP}?graphs=off`);
    await ready(page);
    const blank = await page.evaluate(() => {
      const [first, second] = document.querySelectorAll('[data-feed="scroll"] .front-cut');
      // Both pages have the same line of sight, whatever of them is out: from the page's own box.
      const at = (cut: Element, el: Element) => el.getBoundingClientRect().top - cut.querySelector(".front-face > div")!.getBoundingClientRect().top + cut.getBoundingClientRect().top;
      const last = first!.querySelector(".front-face > div")!.lastElementChild!, next = second!.querySelector(".front-found")!;
      return at(second!, next) + parseFloat(getComputedStyle(next).paddingTop) - at(first!, last) - last.getBoundingClientRect().height;
    });
    expect(blank).toBeGreaterThan(20);
    expect(blank).toBeLessThan(120);
  });

for (const [name, viewport] of [["a laptop", LAPTOP], ["a phone", PHONE]] as const) for (const graphs of ["on", "off"]) {
  test(`scrolling on ${name}, graphs ${graphs}, feeds both files through, and back`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(`${TOP}?graphs=${graphs}`);
    await ready(page);
    const start = await read(page);
    expect(start.names).toEqual(["Test planets.xlsx"]);
    expect(start.cuts[1]!.out).toBeLessThanOrEqual(1.5);
    const end = await page.evaluate(() => {
      const f = document.querySelector<HTMLElement>('[data-feed="scroll"]')!, p = f.querySelector<HTMLElement>("[data-pane]")!;
      return f.getBoundingClientRect().top + scrollY + f.offsetHeight - p.offsetHeight / 2 - parseFloat(getComputedStyle(p).top);
    });
    // By the scroll, then by the keys, which move the same parts with the script.
    for (const part of [0.2, 0.45, 0.6, 0.8, 1, 0.5, "a key from 0.5", "a key from there", 0.1]) {
      if (typeof part === "number") await scrollTo(page, Math.round(end * part));
      else {
        await slider(page).focus({ timeout: 5_000 });
        await page.keyboard.press("ArrowDown");
        await drawn(page);
      }
      const at = await read(page);
      right(at, `${part} of the way`);
      // The second page may come up over the first file's end: the glass is on the second file from where that begins.
      const second = at.glass > at.cuts[1]!.top + at.cuts[1]!.low + 1;
      expect(at.names, `${part} of the way`).toEqual([second ? "Sign-in counts.xlsx" : "Test planets.xlsx"]);
      // The file's own headings stay under the glass, as a frozen row does.
      const c = at.cuts[second ? 1 : 0]!, under = at.glass + at.paneTall / 2;
      if (under > c.top + c.low + 40 && under < c.top + c.tall - 90) expect(Math.abs(c.heads - under), `the headings at ${part}`).toBeLessThanOrEqual(2.5);
    }
    await scrollTo(page, Math.ceil(end) + 200);
    expect(whole(await read(page)), "both pages are out at the end").toBe(true);
    await scrollTo(page, 0);
    expect(Math.abs((await read(page)).glass - start.glass)).toBeLessThanOrEqual(1);
  });
}

test("the browser alone feeds the page: it is right with scripts off, and no part of it waits for one", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: PHONE, baseURL, isMobile: false, hasTouch: false });
  const page = await context.newPage();
  await page.goto(TOP);
  const shot = async () => ({ face: await page.locator('[data-feed="scroll"] .front-face').first().boundingBox(), pane: await page.locator('[data-feed="scroll"] [data-pane]').boundingBox(), cut: await page.locator("[data-cut]").nth(1).boundingBox(), second: await page.locator('[data-feed="scroll"] .front-face').nth(1).boundingBox() });
  const rest = await shot();
  expect(Math.abs(rest.face!.y + rest.face!.height - (rest.pane!.y + rest.pane!.height / 2))).toBeLessThanOrEqual(1.5);
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 460);
  await expect.poll(async () => (await shot()).cut!.y).toBeLessThan(rest.cut!.y - 400);
  const on = await shot(), middle = on.pane!.y + on.pane!.height / 2;
  expect(Math.abs(on.second!.y + on.second!.height - middle)).toBeLessThanOrEqual(2);
  // What only a hand moves is not offered, and the essay's page is whole, with no glass.
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(page.locator('[data-feed="hand"] [data-pane]')).toBeHidden();
  const essay = await page.locator('[data-feed="hand"] .front-face').boundingBox(), file = await page.locator('[data-feed="hand"] [data-cut]').boundingBox();
  expect(essay!.height).toBeCloseTo(file!.height, 0);
  await context.close();
});

test("a browser that can't tie a picture to the scroll gets the same picture from the script", async ({ page }) => {
  let changed = 0;
  await page.route(/\.css(\?|$)/, async (route) => {
    const res = await route.fetch(), body = await res.text();
    const old = body.replace(/animation-timeline:\s*view\(\)/g, () => (changed++, "no-such:thing"));
    await route.fulfill({ response: res, body: old });
  });
  await page.setViewportSize(LAPTOP);
  await page.goto(TOP);
  await ready(page);
  expect(changed, "the stylesheet's own question was changed").toBeGreaterThan(0);
  for (const y of [0, 250, 500, 1000, 100]) {
    await scrollTo(page, y);
    await expect.poll(async () => (await read(page)).cuts[0]!.out > 0).toBe(true);
    const at = await read(page);
    right(at, `at ${y}`);
    expect(at.names, `at ${y}`).toEqual([at.glass > at.cuts[1]!.top + 1 ? "Sign-in counts.xlsx" : "Test planets.xlsx"]);
  }
});

test("a mouse drags the glass from anywhere on it, a scroll takes it back, and a press on the file brings it there", async ({ page }) => {
  await page.setViewportSize(LAPTOP);
  await page.goto(TOP);
  await ready(page);
  await scrollTo(page, 200);
  const from = await read(page);
  await page.mouse.move(520, from.paneTop + 40);
  await page.mouse.down();
  await page.mouse.move(520, from.paneTop - 110, { steps: 6 });
  let at = await read(page);
  expect(Math.abs(at.glass - (from.glass - 150))).toBeLessThanOrEqual(1.5);
  expect(at.hand).toBe(true);
  right(at, "in the hand");
  await page.mouse.up();
  await scrollTo(page, from.y + 500);
  await expect.poll(async () => (await read(page)).hand).toBe(false);
  right(await read(page), "after the scroll");
  await scrollTo(page, 0);
  const rest = await read(page);
  await page.mouse.click(400, rest.paneFoot + 70);
  await expect.poll(async () => Math.round((await read(page)).glass - rest.glass)).toBeGreaterThan(60);
  at = await read(page);
  right(at, "after a press on the file");
  // The button on the glass is a link still.
  await expect(page.locator('[data-feed="scroll"]').getByRole("link", { name: "Build your exhbt" })).toBeVisible();
});

test("a hand can't take the glass out of the window or under the header, and the slider says where a scroll left it", async ({ page }) => {
  await page.setViewportSize(LAPTOP);
  await page.goto(TOP);
  await ready(page);
  await scrollTo(page, 300);
  const from = await read(page), slider = page.locator('[data-feed="scroll"]').getByRole("slider");
  await expect.poll(async () => Number(await slider.getAttribute("aria-valuenow"))).toBeGreaterThan(20);
  await page.mouse.move(520, from.paneTop + 40);
  await page.mouse.down();
  const pane = page.locator('[data-feed="scroll"] [data-pane]');
  await page.mouse.move(520, LAPTOP.height - 1, { steps: 6 });
  let box = (await pane.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(LAPTOP.height - 15);
  await page.mouse.move(520, 1, { steps: 6 });
  box = (await pane.boundingBox())!;
  const bar = (await page.locator(".front-bar").boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  await page.mouse.up();
});

test.describe("under a finger", () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test("the short bar drags the glass and holds the page still; the rest of the glass leaves the swipe to the page", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "a finger is sent through Chrome's own tools");
    await page.goto(TOP);
    await ready(page);
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (x: number, y: number, by: number) => {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let i = 1; i <= 12; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (by * i) / 12 }] });
    };
    const lift = () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    const rest = await read(page), hold = (await bar(page).boundingBox())!;
    expect([hold.width, hold.height]).toEqual([84, 44]);
    await swipe(hold.x + 42, hold.y + 22, -160);
    // A finger's moves reach the page once a frame, the first of them after it has gone far enough not to be a tap.
    await expect.poll(async () => Math.abs((await read(page)).glass - (rest.glass - 160))).toBeLessThanOrEqual(2);
    const at = await read(page);
    await lift();
    expect(at.y).toBe(0);
    right(at, "in the hand");
    await page.reload();
    await ready(page);
    const name = (await page.locator('[data-feed="scroll"] .front-pane-name').boundingBox())!;
    await swipe(name.x + 40, name.y + name.height / 2, -300);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(200);
    await lift();
    expect((await read(page)).hand).toBe(false);
  });

  test("the essay's glass goes with the finger from end to end", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "a finger is sent through Chrome's own tools");
    await page.goto(TOP);
    await ready(page);
    await page.locator('[data-feed="hand"]').scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelector('[data-feed="hand"]')!.scrollIntoView({ block: "center" }));
    const cdp = await page.context().newCDPSession(page);
    const hold = (await bar(page, "hand").boundingBox())!, before = await read(page, "hand");
    right(before, "at rest");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: hold.x + 42, y: hold.y + 22 }] });
    for (const by of [-60, -140, 40, 400]) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: hold.x + 42, y: hold.y + 22 + by }] });
      right(await read(page, "hand"), `${by} from rest`);
    }
    await expect.poll(async () => whole(await read(page, "hand"))).toBe(true);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    expect((await read(page)).y).toBe(before.y);
  });
});

test("the arrow keys move each glass, and say how far it has gone", async ({ page }) => {
  await page.setViewportSize(LAPTOP);
  await page.goto(TOP);
  await ready(page);
  const one = slider(page), two = slider(page, "hand");
  await expect(one).toHaveAccessibleName("Turn the spreadsheet into the page");
  await expect(two).toHaveAccessibleName("Turn the essay into the page");
  await one.focus();
  const rest = await read(page);
  await page.keyboard.press("End");
  await expect.poll(async () => whole(await read(page))).toBe(true);
  await expect(one).toHaveAttribute("aria-valuetext", "100% has become the page");
  // The glass the focus is on stays in view.
  const at = await read(page);
  expect(at.paneTop).toBeGreaterThan(60);
  expect(at.paneFoot).toBeLessThanOrEqual(LAPTOP.height);
  await page.keyboard.press("Home");
  await expect.poll(async () => Math.abs((await read(page)).glass - rest.glass)).toBeLessThanOrEqual(1);
  await two.focus();
  const essay = await read(page, "hand");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  expect(Math.round(essay.glass - (await read(page, "hand")).glass)).toBe(48);
  await page.keyboard.press("End");
  expect(whole(await read(page, "hand"))).toBe(true);
  await expect(two).toHaveAttribute("aria-valuenow", "100");
});

test("with less motion the pages are whole and the glass only carries the button, until a hand moves it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize(LAPTOP);
  await page.goto(TOP);
  await ready(page);
  for (const y of [0, 300, 700]) {
    await scrollTo(page, y);
    expect(whole(await read(page)), `at ${y}`).toBe(true);
  }
  await scrollTo(page, 100);
  const from = await read(page);
  await page.mouse.move(520, from.paneTop + 40);
  await page.mouse.down();
  await page.mouse.move(520, from.paneTop - 60, { steps: 3 });
  right(await read(page), "in the hand");
  await page.mouse.up();
  await scrollTo(page, 180);
  await expect.poll(async () => whole(await read(page))).toBe(true);
});

test("on paper both pages and the essay's are whole, whatever a hand did, and neither file nor glass is printed", async ({ page }) => {
  await page.goto(TOP);
  await ready(page);
  await slider(page, "hand").focus();
  await page.keyboard.press("Home");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".front-file, .front-feed-track").filter({ visible: true })).toHaveCount(0);
  const cut = await page.locator("[data-cut]").evaluateAll((els) => els.map((el) => [el.getBoundingClientRect(), el.querySelector(".front-face")!.getBoundingClientRect(), el.querySelector(".front-face > div")!.getBoundingClientRect()].map((b) => [Math.round(b.top), Math.round(b.height)].join())));
  for (const [box, face, inside] of cut) expect([face, inside]).toEqual([box, box]);
  const heading = await page.getByRole("heading", { level: 1 }).evaluate((h) => ({ size: parseFloat(getComputedStyle(h).fontSize), line: parseFloat(getComputedStyle(h).lineHeight) }));
  expect(heading.line, "the heading's lines are clear of each other").toBeGreaterThanOrEqual(heading.size);
});

test("Home's largest paint is there before any script, and nothing moves when the scripts arrive", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chrome says what its largest paint was");
  await page.setViewportSize(PHONE);
  let release!: () => void;
  const wait = new Promise<void>((r) => (release = r));
  await page.route(/\.js(\?|$)/, async (route) => {
    await wait;
    await route.continue();
  });
  await page.addInitScript(() => {
    const w = Object.assign(window, { paint: [] as string[], moved: [] as string[] });
    type Paint = PerformanceEntry & { element?: Element };
    type Shift = PerformanceEntry & { value: number; sources: { node?: Element }[] };
    new PerformanceObserver((l) => (l.getEntries() as Paint[]).forEach((e) => w.paint.push(e.element?.tagName ?? "?"))).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => (l.getEntries() as Shift[]).forEach((e) => w.moved.push(`${e.value.toFixed(4)} ${e.sources.map((s) => s.node?.nodeName).join()}`))).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const seen = () => page.evaluate(() => { const w = window as unknown as { paint: string[]; moved: string[] }; return { paint: w.paint, moved: w.moved }; });
  await expect.poll(async () => (await seen()).paint.length).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  await expect(page.locator('[data-feed="scroll"]')).not.toHaveAttribute("data-ready");
  right(await read(page), "before a script");
  const before = await seen();
  release();
  await expect(page.locator('[data-feed="scroll"]')).toHaveAttribute("data-ready", "", { timeout: 60_000 });
  await page.waitForTimeout(500);
  const after = await seen();
  expect(after.paint, "the largest paint was already there").toEqual(before.paint);
  const shift = after.moved.reduce((n, m) => n + parseFloat(m), 0);
  expect(shift, after.moved.join("; ")).toBeLessThan(0.01);
});

for (const [name, viewport] of [["a laptop", LAPTOP], ["a phone", PHONE]] as const) {
  for (const graphs of ["on", "off"]) {
    test(`axe finds nothing on ${name} with graphs ${graphs}, at rest or half way`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`${TOP}?graphs=${graphs}`);
      await ready(page);
      for (const y of [0, 420]) {
        await scrollTo(page, y);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).include(".front-top").analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
      }
      if (graphs === "off") return;
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).include(".front-essay").analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    });
  }
}

test("Home itself has the strip, the button on it leads to the start, and the row under it to the guide", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Turn coursework\s*into a page\s*for employers\./);
  const feed = page.locator('[data-feed="scroll"]');
  await expect(feed).toHaveCount(1);
  await expect(feed.getByRole("heading", { level: 2 })).toHaveText([/^26% more small test planets found$/, "Still in use a term later"]);
  await expect(feed.getByRole("link", { name: "Build your exhbt" })).toBeVisible();
  await expect(page.locator(".front-top").getByRole("link", { name: "Employers read it free, with no account." })).toHaveAttribute("href", /\/how-to-read-an-exhbt$/);
  right(await read(page), "Home at rest");
  // The files are pictures of files: none of their words are words of the page.
  expect(await page.locator(".front-file").evaluateAll((els) => els.map((el) => el.textContent!.trim()).join(""))).toBe("");
});
