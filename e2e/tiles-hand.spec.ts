import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { byCode, readAll, settle } from "../lib/graphs";
import { jobPage } from "./fixtures/tiles/job";
import { tileId, tilePage } from "./fixtures/tiles/pages";
import { HOME, READY, expect, fresh, inWords, openEditor, seed, setKind, signIn, stateNow, test, undoLabel, waitReady, waitSaved } from "./portfolio-editor";

// Shaping a wall of tiles by hand in the page editor (decision 0050; components/portfolio-editor/tiles/hand.ts and
// WallTile.tsx): with a mouse, a finger and the keys. The rules with no page in them are e2e/tiles-shape.spec.ts's.
// The server's own switches can be off: this browser is told they are on.

test.beforeEach(async ({ page }) => {
  for (const on of ["/dev/themes?set=on", "/dev/pages?set=tiles"]) expect((await page.request.get(on, { maxRedirects: 0 })).status()).toBe(307);
});

const LAPTOP = { viewport: { width: 1280, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const SIZES = { power: 4, galaxies: 3, rota: 1, planets: 1, signs: 2, act: 2 } as const;
const KEYS = Object.keys(SIZES);
type Key = keyof typeof SIZES;

/** A wall in the editor, by the names its projects have here. */
async function openWall(page: Page, tag: string, opts: { hung?: boolean } = {}) {
  const { username } = fresh({ username: "x" } as never, tag);
  const seeded = await openEditor(page, await tilePage(username, "exhbt2", SIZES, opts));
  expect(seeded.ids.power).toBe(tileId(username, "power"));
  return { username, ids: seeded.ids, ...on(page, seeded.ids) };
}
function on(page: Page, ids: Record<string, string>) {
  const tile = (key: Key) => page.locator(`${READY} [data-wall-tile="${ids[key]}"]`);
  const keyOf = (id: string) => Object.keys(ids).find((k) => ids[k] === id)!;
  const cover = (key: Key) => tile(key).locator("[data-wall-cover]");
  return {
    tile,
    cover,
    /** The order the wall is drawn in. */
    drawn: () => page.locator(`${READY} [data-wall-tile]`).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.wallTile!)).then((l) => l.map(keyOf)),
    /** The order that is kept, and every size. */
    kept: async () => {
      const a = (await stateNow(page)).arrangement;
      return { order: a.order.map(keyOf), size: a.hang ? Object.fromEntries(Object.entries(a.hang.size).map(([id, z]) => [keyOf(id), z])) : null };
    },
    /** Scrolls a tile's top edge to a little under the editor's bar. */
    bring: (key: Key) => tile(key).evaluate((e) => window.scrollBy({ top: e.getBoundingClientRect().top - 120, behavior: "instant" })),
    choose: async (key: Key) => {
      await cover(key).scrollIntoViewIfNeeded();
      if (await page.evaluate(() => matchMedia("(pointer: coarse)").matches)) await cover(key).tap();
      else await cover(key).click();
      await expect(cover(key)).toHaveAttribute("aria-pressed", "true");
      await still(tile(key));
    },
  };
}
const tools = (page: Page) => page.locator("[data-wall-tools]");
const bench = (page: Page) => page.locator("[data-wall-bench]");
const size = (page: Page, z: number) => tools(page).locator(`button[data-size="${z}"]`);
const undo = (page: Page) => bench(page).getByRole("button", { name: /^Undo/ });
const note = (page: Page) => page.locator("[data-wall-note]");
const ghost = (page: Page) => page.locator(".pe-ghost");
const box = async (l: Locator) => (await l.boundingBox())!;
const middle = (b: { x: number; y: number; width: number; height: number }) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** Waits until something has stopped moving: two frames in the same place, with no animation left on it. */
async function still(l: Locator) {
  await expect
    .poll(() =>
      l.evaluate(async (el) => {
        const at = () => JSON.stringify(el.getBoundingClientRect());
        const was = at();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return was === at() && el.getAnimations({ subtree: true }).length === 0;
      }),
    )
    .toBe(true);
}

/** One hand, as the browser sees it: a mouse, or a finger. Safari's engine is sent the finger's pointer events themselves, as Playwright can't draw a finger across it. */
async function hand(page: Page, kind: "mouse" | "finger") {
  if (kind === "mouse") return { down: async (x: number, y: number) => (await page.mouse.move(x, y), await page.mouse.down()), move: (x: number, y: number) => page.mouse.move(x, y), up: () => page.mouse.up() };
  if (page.context().browser()?.browserType().name() === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ ...at, id: 1 }] : [] });
    return { down: (x: number, y: number) => send("touchStart", { x, y }), move: (x: number, y: number) => send("touchMove", { x, y }), up: () => send("touchEnd") };
  }
  let last = { x: 0, y: 0 };
  const send = (type: string, x: number, y: number) => {
    last = { x, y };
    return page.evaluate(
      ([type, x, y]) => {
        const to = type === "pointerdown" ? document.elementFromPoint(x, y)! : document.documentElement;
        to.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: "touch", isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1, clientX: x, clientY: y }));
      },
      [type, x, y] as [string, number, number],
    );
  };
  return { down: (x: number, y: number) => send("pointerdown", x, y), move: (x: number, y: number) => send("pointermove", x, y), up: () => send("pointerup", last.x, last.y) };
}
type Hand = Awaited<ReturnType<typeof hand>>;
async function slide(page: Page, h: Hand, from: { x: number; y: number }, to: { x: number; y: number }, steps = 16) {
  for (let i = 1; i <= steps; i++) {
    await h.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
    await page.waitForTimeout(16);
  }
}

test.describe("with a mouse", () => {
  test.use(LAPTOP);

  test("a press chooses a tile, each size is a press, and no other tile's size changes", async ({ page }) => {
    const w = await openWall(page, "press");
    await expect(tools(page)).toHaveCount(0);
    await w.choose("galaxies");
    await expect(tools(page)).toBeVisible();
    await expect(size(page, 3)).toHaveAttribute("aria-checked", "true");
    // Nothing to undo yet, and it says so.
    await expect(undo(page)).toHaveAttribute("aria-disabled", "true");

    let was = 3;
    for (const z of [1, 4, 2] as const) {
      const before = await box(w.tile("galaxies"));
      await size(page, z).click();
      await expect(size(page, z)).toHaveAttribute("aria-checked", "true");
      expect((await w.kept()).size).toEqual({ ...SIZES, galaxies: z });
      expect((await w.kept()).order).toEqual(KEYS);
      await still(w.tile("galaxies"));
      const now = await box(w.tile("galaxies"));
      expect(Math.sign(now.width * now.height - before.width * before.height)).toBe(Math.sign(z - was));
      was = z;
    }
    await expect(note(page)).toContainText("Medium");

    // Undo takes them back one at a time, and a reload has what was kept.
    await undo(page).click();
    expect((await w.kept()).size).toEqual({ ...SIZES, galaxies: 4 });
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    expect((await w.kept()).size).toEqual({ ...SIZES, galaxies: 4 });
  });

  test("a tile is carried under the pointer, the others make room, and letting go is one change", async ({ page }) => {
    const w = await openWall(page, "carry");
    await w.bring("galaxies");
    const li = await box(w.tile("galaxies"));
    const h = await hand(page, "mouse");
    const from = { x: li.x + 60, y: li.y + 40 };
    await h.down(from.x, from.y);
    await h.move(from.x + 8, from.y + 6);
    await expect(ghost(page)).toBeVisible();
    // The copy goes with the pointer at once: read in the same frame as the move, to the pixel.
    const off = await ghost(page).evaluate((g) => {
      const at = () => g.getBoundingClientRect();
      const a = at();
      window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, pointerType: "mouse", isPrimary: true, buttons: 1, clientX: 400, clientY: 400 }));
      const b = at();
      window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, pointerType: "mouse", isPrimary: true, buttons: 1, clientX: 437, clientY: 371 }));
      const c = at();
      return { moved: Math.abs(b.x - a.x) + Math.abs(b.y - a.y) > 1, x: c.x - b.x, y: c.y - b.y };
    });
    expect(off.moved).toBe(true);
    expect(off.x).toBeCloseTo(37, 0);
    expect(off.y).toBeCloseTo(-29, 0);

    // Over another tile the wall makes room, and nothing is kept until the hand lets go.
    const to = middle(await box(w.tile("planets")));
    await slide(page, h, { x: 437, y: 371 }, to);
    await expect.poll(w.drawn).not.toEqual(KEYS);
    expect((await w.kept()).order).toEqual(KEYS);
    expect(await undoLabel(page)).toBeNull();
    // A hand that is still changes nothing more.
    await still(w.tile("rota"));
    const settled = await w.drawn();
    await page.waitForTimeout(700);
    expect(await w.drawn()).toEqual(settled);
    await h.up();
    await expect(ghost(page)).toHaveCount(0);
    expect((await w.kept()).order).toEqual(settled);
    expect((await w.kept()).size).toEqual(SIZES);
    expect(await undoLabel(page)).toMatch(/^moved /);
    await expect(w.cover("galaxies")).toHaveAttribute("aria-pressed", "true");

    await undo(page).click();
    expect((await w.kept()).order).toEqual(KEYS);
    expect(await undoLabel(page)).toBeNull();
  });

  test("Escape, or letting go off the wall, puts a carried tile back", async ({ page }) => {
    const w = await openWall(page, "back");
    await w.bring("galaxies");
    const h = await hand(page, "mouse");
    for (const end of ["escape", "off"] as const) {
      const li = await box(w.tile("galaxies"));
      const from = { x: li.x + 60, y: li.y + 40 };
      await h.down(from.x, from.y);
      await slide(page, h, from, middle(await box(w.tile("rota"))));
      await expect.poll(w.drawn).not.toEqual(KEYS);
      if (end === "escape") await page.keyboard.press("Escape");
      else await slide(page, h, { x: 900, y: 300 }, { x: 3, y: 300 });
      await h.up();
      await expect(ghost(page)).toHaveCount(0);
      expect(await w.drawn()).toEqual(KEYS);
      expect((await w.kept()).order).toEqual(KEYS);
      expect(await undoLabel(page)).toBeNull();
      await still(w.tile("galaxies"));
    }
  });

  test("the corner is pulled: an outline names the size, and the tile takes it on letting go", async ({ page }) => {
    const w = await openWall(page, "pull");
    await w.choose("galaxies");
    const c = middle(await box(w.tile("galaxies").locator("[data-wall-corner]")));
    const h = await hand(page, "mouse");
    await h.down(c.x, c.y);
    await expect(page.locator(".pe-outline")).toContainText("Large");
    await slide(page, h, c, { x: c.x - 420, y: c.y - 230 });
    await expect(page.locator(".pe-outline")).toContainText("Small");
    expect((await w.kept()).size).toEqual(SIZES);
    await h.up();
    await expect(page.locator(".pe-outline")).toHaveCount(0);
    expect((await w.kept()).size).toEqual({ ...SIZES, galaxies: 1 });
    await undo(page).click();
    expect((await w.kept()).size).toEqual(SIZES);
  });

  test("everything a drag does, the keys do", async ({ page }) => {
    const w = await openWall(page, "keys");
    await w.cover("galaxies").focus();
    await page.keyboard.press("Enter");
    await expect(tools(page)).toBeVisible();
    const grip = tools(page).locator('[data-act="grip"]');
    await grip.focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(w.drawn).toEqual(["power", "rota", "planets", "galaxies", "signs", "act"]);
    expect((await w.kept()).order).toEqual(KEYS);
    await expect(grip).toBeFocused();
    await page.keyboard.press("Escape");
    expect(await w.drawn()).toEqual(KEYS);
    await expect(grip).toBeFocused();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Space");
    await expect.poll(async () => (await w.kept()).order).toEqual(["galaxies", "power", "rota", "planets", "signs", "act"]);
    await expect(grip).toBeFocused();
    await page.keyboard.press("-");
    expect((await w.kept()).size).toEqual({ ...SIZES, galaxies: 2 });
    await page.keyboard.press("+");
    expect((await w.kept()).size).toEqual(SIZES);
    // Escape puts the tools away and goes back to the tile.
    await page.keyboard.press("Escape");
    await expect(tools(page)).toHaveCount(0);
    await expect(w.cover("galaxies")).toBeFocused();
  });

  test("what a tile shows, its place and Rehang each have a button and a step of Undo", async ({ page }) => {
    const w = await openWall(page, "buttons");
    await w.choose("galaxies");
    const see = tools(page).locator('[data-act="see"]');
    await expect(see).toHaveText(/Graph/);
    await see.click();
    await expect(see).toHaveText(/Number/);
    await tools(page).getByRole("button", { name: "Move later" }).click();
    expect((await w.kept()).order).toEqual(["power", "rota", "galaxies", "planets", "signs", "act"]);
    await expect(tools(page).getByRole("button", { name: "Move later" })).toBeFocused();
    await bench(page).getByRole("button", { name: "Rehang" }).click();
    const dealt = await w.kept();
    expect(dealt.size).not.toEqual(SIZES);
    expect(dealt.order).toEqual(["power", "rota", "galaxies", "planets", "signs", "act"]);
    for (let i = 0; i < 3; i++) await undo(page).click();
    expect(await w.kept()).toEqual({ order: KEYS, size: SIZES });
    await expect(see).toHaveText(/Graph/);
    await expect(undo(page)).toHaveAttribute("aria-disabled", "true");
    await bench(page).getByRole("button", { name: "Done" }).click();
    await expect(tools(page)).toHaveCount(0);
  });

  test("the first arrangement is dealt once and kept, and is the visitor's too", async ({ page }) => {
    const w = await openWall(page, "first", { hung: false });
    expect((await w.kept()).size).toBeNull();
    await expect(page.locator("[data-wall-tile]")).toHaveCount(0);
    // The best piece fills its own area, whose tools are its tools.
    const first = page.locator(`${READY} [data-section-frame="featured"]`);
    await first.scrollIntoViewIfNeeded();
    await first.hover();
    await first.getByRole("button", { name: "Change size" }).click();
    await expect(tools(page)).toBeVisible();
    const dealt = await w.kept();
    // Every size is written down, so nothing deals them again.
    expect(Object.keys(dealt.size!).sort()).toEqual([...KEYS].sort());
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    expect(await w.kept()).toEqual(dealt);
    // One size of the student's own leaves the rest as they were.
    await w.choose("signs");
    const to = dealt.size!.signs === 1 ? 2 : 1;
    await size(page, to).click();
    expect((await w.kept()).size).toEqual({ ...dealt.size, signs: to });
    await waitSaved(page);
    await page.goto(`/p/${w.username}`);
    const cards = page.locator(`${HOME} .hg > [data-card]`);
    await expect(cards).toHaveCount(KEYS.length);
    expect(await cards.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.card))).toEqual(dealt.order.map((k) => w.ids[k]));
  });

  test("a page for a job: a tile moves, and the advert's order puts it all back", async ({ page }) => {
    const { username } = fresh({ username: "x" } as never, "job");
    const seeded = await seed(page, await jobPage(username, "exhbt2"));
    await setKind(page, "page");
    await signIn(page, username);
    await waitReady(page);
    const link = await page.evaluate(() => document.querySelector<HTMLElement>("[data-job-link]")?.dataset.jobLink);
    if (link) await page.goto(`/portfolio?job=${link}`);
    else await page.getByRole("button", { name: /Skerrow/ }).first().click();
    const w = on(page, seeded.ids);
    await expect(page.locator("[data-wall-tile]").first()).toBeVisible();
    const order = await w.drawn();
    const [, second, third] = order as [Key, Key, Key];
    await w.choose(second);
    await w.bring(second);
    const li = await box(w.tile(second));
    const from = { x: li.x + 60, y: li.y + 40 };
    const h = await hand(page, "mouse");
    await h.down(from.x, from.y);
    await slide(page, h, from, middle(await box(w.tile(third))));
    await expect.poll(w.drawn).not.toEqual(order);
    await h.up();
    await expect(ghost(page)).toHaveCount(0);
    expect(await w.drawn()).not.toEqual(order);
    await bench(page).getByRole("button", { name: /advert/i }).click();
    expect(await w.drawn()).toEqual(order);
    await undo(page).click();
    expect(await w.drawn()).not.toEqual(order);
  });

  test("a graph with more rows than a project holds is drawn from its own file, once the editor is up", async ({ page }) => {
    const { username } = fresh({ username: "x" } as never, "rows");
    // A copy, as this test puts another graph in one of its projects and the next tests are given the same projects.
    const fixture = structuredClone(await tilePage(username, "exhbt2", SIZES));
    const { ids } = await openEditor(page, fixture);
    // 900 made-up readings: over the 400 that are kept inside a project.
    const csv = ["Real redshift,Guessed redshift", ...Array.from({ length: 900 }, (_, i) => `${(0.05 + i / 2000).toFixed(4)},${(0.05 + i / 2000 + Math.sin(i * 2.21) * 0.02).toFixed(4)}`)].join("\n");
    const made = byCode(settle(await readAll([{ name: "many.csv", bytes: new TextEncoder().encode(csv) }])));
    const g = made.graph ?? made.options![0]!;
    const res = await page.request.post(`/api/exhbts/${ids.galaxies}/graph`, { data: { sectionId: "graph-1", recipe: g.recipe, rows: g.data } });
    expect(res.status(), await res.text()).toBe(200);
    const { section } = (await res.json()) as { section: { kind: string; recipe: { data: { file?: string } } } };
    const file = section.recipe.data.file!;
    expect(file).toBeTruthy();
    for (const e of fixture.exhbts) if (e.key === "galaxies") (e.doc as { sections: { kind: string }[] }).sections = (e.doc as { sections: { kind: string }[] }).sections.map((s) => (s.kind === "graph" ? section : s));
    await seed(page, fixture);

    const asked = page.waitForResponse((r) => r.url().includes(file));
    await page.reload();
    await waitReady(page);
    expect((await asked).status()).toBe(200);
    // Drawn by the engine, as the visitor's page draws it: marks for hundreds of readings, not the plain chart.
    const marks = () => on(page, ids).tile("galaxies").evaluate((li) => li.querySelector("svg.hg-view, .hg-view svg")?.innerHTML.length ?? 0);
    await expect.poll(marks).toBeGreaterThan(5000);
  });

  test("with less motion asked for, nothing slides", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const w = await openWall(page, "calm");
    await w.choose("galaxies");
    await size(page, 1).click();
    const moving = await page.evaluate(() => [...document.querySelectorAll("[data-wall-tile]")].flatMap((e) => e.getAnimations({ subtree: true })).filter((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().duration) > 20).length);
    expect(moving).toBe(0);
  });

  test("a chosen tile's tools read right to a screen reader", async ({ page }) => {
    const w = await openWall(page, "axe");
    await w.choose("galaxies");
    await expect(note(page)).not.toHaveAttribute("data-on", "", { timeout: 8000 });
    const found = await new AxeBuilder({ page }).include("[data-wall-tools]").include("[data-wall-bench]").include(`[data-wall-tile="${w.ids.galaxies}"]`).disableRules(["color-contrast"]).analyze();
    expect(inWords(found.violations)).toEqual([]);
  });
});

test.describe("with a finger", () => {
  test.use(PHONE);

  test("the tools stand at the foot, a thumb's size, and a finger anywhere else scrolls the page", async ({ page }) => {
    const w = await openWall(page, "foot");
    await w.choose("galaxies");
    await expect(note(page)).toContainText("handle");
    const b = await box(bench(page));
    expect(b.y + b.height).toBeGreaterThan(844 - 24);
    expect(b.y + b.height).toBeLessThanOrEqual(844);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(390);
    for (const it of [...(await tools(page).getByRole("button").all()), ...(await tools(page).getByRole("radio").all()), ...(await bench(page).getByRole("button").all())]) {
      const r = await box(it);
      const name = await it.getAttribute("aria-label");
      expect(r.height, `${name} is 44px high`).toBeGreaterThanOrEqual(43.5);
      expect(r.width, `${name} is wide enough`).toBeGreaterThanOrEqual(40);
      // Nothing lies over it.
      expect(await it.evaluate((e) => { const q = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)); }), `${name} can be pressed`).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    test.skip(page.context().browser()?.browserType().name() !== "chromium", "only Chromium can be scrolled by a drawn finger");
    const at = await page.evaluate(() => scrollY);
    const h = await hand(page, "finger");
    const li = await box(w.tile("galaxies"));
    const from = { x: li.x + li.width / 2, y: 420 };
    await h.down(from.x, from.y);
    await page.waitForTimeout(250);
    await slide(page, h, from, { x: from.x, y: 180 });
    await expect(ghost(page)).toHaveCount(0);
    await h.up();
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(at + 100);
    expect(await w.kept()).toEqual({ order: KEYS, size: SIZES });
    await expect(tools(page)).toBeVisible();
  });

  for (const [width, height, least] of [[320, 640, 36], [360, 640, 41], [667, 375, 43.5], [844, 390, 43.5], [820, 1180, 43.5]] as const)
    test(`every tool is on the tray and none is cut at ${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const w = await openWall(page, `tray${width}`);
      await w.choose("galaxies");
      const tray = await box(bench(page));
      const all = [...(await tools(page).getByRole("button").all()), ...(await tools(page).getByRole("radio").all()), ...(await bench(page).getByRole("button").all())];
      expect(all).toHaveLength(11);
      const boxes = [];
      for (const it of all) {
        const r = await box(it), name = await it.getAttribute("aria-label");
        expect(r.x, `${name} is on the tray`).toBeGreaterThanOrEqual(tray.x - 0.5);
        expect(r.x + r.width, `${name} is on the tray`).toBeLessThanOrEqual(tray.x + tray.width + 0.5);
        expect(Math.min(r.width, r.height), `${name} is wide enough`).toBeGreaterThanOrEqual(least);
        expect(await it.evaluate((e) => [e, ...e.querySelectorAll<HTMLElement>("*")].every((x) => x.clientWidth === 0 || getComputedStyle(x).overflowX === "visible" || x.scrollWidth <= x.clientWidth + 1)), `${name} is whole`).toBe(true);
        boxes.push({ ...r, name });
      }
      for (const a of boxes) for (const b of boxes) if (a !== b) expect(a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1, `${a.name} and ${b.name} stand apart`).toBe(true);
    });

  test("the handle carries the tile, and the corner sizes it", async ({ page }) => {
    const w = await openWall(page, "thumb");
    await w.choose("rota");
    const h = await hand(page, "finger");
    const from = middle(await box(w.tile("rota").locator("[data-wall-handle]")));
    const scroll = await page.evaluate(() => scrollY);
    await h.down(from.x, from.y);
    await slide(page, h, from, middle(await box(w.tile("planets"))));
    await expect(ghost(page)).toBeVisible();
    await expect.poll(w.drawn).toEqual(["power", "galaxies", "planets", "rota", "signs", "act"]);
    expect((await w.kept()).order).toEqual(KEYS);
    await h.up();
    await expect(ghost(page)).toHaveCount(0);
    expect((await w.kept()).order).toEqual(["power", "galaxies", "planets", "rota", "signs", "act"]);
    expect(Math.abs((await page.evaluate(() => scrollY)) - scroll)).toBeLessThan(200);
    // The tools are still up, over everything, though the tile was put in another place on the page.
    await expect(tools(page)).toBeVisible();
    await expect(bench(page)).toBeVisible();

    await still(w.tile("rota"));
    const c = middle(await box(w.tile("rota").locator("[data-wall-corner]")));
    await h.down(c.x, c.y);
    await slide(page, h, c, { x: 380, y: c.y + 110 });
    await expect(page.locator(".pe-outline")).toContainText("Medium");
    await h.up();
    expect((await w.kept()).size).toEqual({ ...SIZES, rota: 2 });
    await undo(page).click();
    await undo(page).click();
    expect(await w.kept()).toEqual({ order: KEYS, size: SIZES });
  });

  // A cheap phone: the processor slowed four times. What is read is the time between one drawn frame and the next.
  test("on a phone slowed four times, the tile keeps up with the finger", async ({ page }) => {
    test.skip(page.context().browser()?.browserType().name() !== "chromium", "only Chromium's processor can be slowed");
    const w = await openWall(page, "frames");
    await w.choose("galaxies");
    const cdp = await page.context().newCDPSession(page);
    const h = await hand(page, "finger");
    const frames = async (name: string, act: () => Promise<unknown>) => {
      await page.evaluate(() => {
        const f = ((window as unknown as { frames: number[] }).frames = []) as number[];
        let last = 0;
        const go = (t: number) => {
          if ((window as unknown as { frames: number[] }).frames !== f) return;
          if (last) f.push(t - last);
          last = t;
          requestAnimationFrame(go);
        };
        requestAnimationFrame(go);
      });
      await act();
      const all = await page.evaluate(() => {
        const f = (window as unknown as { frames: number[] }).frames;
        (window as unknown as { frames: number[] }).frames = [];
        return f;
      });
      all.sort((a, b) => a - b);
      const at = (share: number) => Math.round(all[Math.min(all.length - 1, Math.floor(all.length * share))]!);
      const read = { median: at(0.5), p95: at(0.95), worst: at(1) };
      console.log(`frames, ${name}: ${all.length}, median ${read.median} ms, 19 in 20 under ${read.p95} ms, worst ${read.worst} ms`);
      return read;
    };
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.waitForTimeout(600);
    const from = middle(await box(w.tile("galaxies").locator("[data-wall-handle]")));
    await frames("still", () => page.waitForTimeout(700));
    await frames("lifting", async () => {
      await h.down(from.x, from.y);
      await slide(page, h, from, { x: from.x - 24, y: from.y + 24 }, 6);
      await page.waitForTimeout(200);
    });
console.log("DIAG", "lifted", JSON.stringify(from), await page.evaluate(() => ({ hand: document.documentElement.dataset.peHand, y: scrollY, ghost: !!document.querySelector(".pe-ghost"), g: JSON.stringify(document.querySelector(".pe-ghost")?.getBoundingClientRect()), tiles: [...document.querySelectorAll("[data-wall-tile]")].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round).join(); }).join(" | ") })));
    const before = await w.drawn();
    const over = middle(await box(w.tile("rota")));
console.log("DIAG", "over", JSON.stringify(over), await page.evaluate(() => ({ hand: document.documentElement.dataset.peHand, y: scrollY, ghost: !!document.querySelector(".pe-ghost"), g: JSON.stringify(document.querySelector(".pe-ghost")?.getBoundingClientRect()), tiles: [...document.querySelectorAll("[data-wall-tile]")].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round).join(); }).join(" | ") })));
    over.y = Math.min(over.y, 690);
    const carried = await frames("carrying", async () => {
      await slide(page, h, { x: from.x - 24, y: from.y + 24 }, { x: 110, y: 330 }, 40);
      await slide(page, h, { x: 110, y: 330 }, over, 40);
      await page.waitForTimeout(400);
      await slide(page, h, over, { x: over.x + 90, y: over.y - 60 }, 40);
    });
console.log("DIAG", "carried", await page.evaluate(() => ({ hand: document.documentElement.dataset.peHand, y: scrollY, ghost: !!document.querySelector(".pe-ghost"), g: JSON.stringify(document.querySelector(".pe-ghost")?.getBoundingClientRect()), tiles: [...document.querySelectorAll("[data-wall-tile]")].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round).join(); }).join(" | ") })));
    // The others made room on the way.
    expect(await w.drawn()).not.toEqual(before);
    await frames("letting go", async () => {
      await h.up();
      await page.waitForTimeout(700);
    });
    await still(w.tile("galaxies"));
    const c = middle(await box(w.tile("galaxies").locator("[data-wall-corner]")));
    const pulled = await frames("pulling", async () => {
      await h.down(c.x, c.y);
      await slide(page, h, c, { x: 300, y: Math.max(160, c.y - 120) }, 30);
      await expect(page.locator(".pe-outline")).toBeVisible();
      await slide(page, h, { x: 300, y: Math.max(160, c.y - 120) }, { x: 120, y: Math.max(120, c.y - 330) }, 40);
    });
    await frames("a new size", async () => {
      await h.up();
      await page.waitForTimeout(700);
    });
    // It really took another one.
    expect((await w.kept()).size!.galaxies).toBeLessThan(SIZES.galaxies);
    await frames("rehanging", async () => {
      await bench(page).getByRole("button", { name: "Rehang" }).click();
      await page.waitForTimeout(800);
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    expect(carried.median).toBeLessThanOrEqual(34);
    expect(pulled.median).toBeLessThanOrEqual(34);
  });
});
