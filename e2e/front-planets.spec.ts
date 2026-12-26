import { createHmac } from "node:crypto";
import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { ONLY, planetRows, spotsOf, STEPS } from "../lib/front/planets";
import { PASS_SECONDS, passFor, TRY_HOME_COOKIE, TRY_PLANETS_COOKIE } from "../lib/try-first";
import { AS_IT_WAS } from "./as-it-was";
import { expect, test, type APIRequestContext, type Locator, type Page } from "./editor-test";
import { buildAhead, uniqueEmail, warm } from "./helpers";

/* Home's first screen of 12,000 planets (decision 0060), pressed as a visitor presses it. Its rows and rules with no page open are e2e/front-planets-rules.spec.ts. */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const ON = "/dev/home?planets=on";
const REST = "12,000 made-up planets, hidden in starlight to test two filters. Press a dot.";
const RINGS = "A small planet turns into a ring when its star’s coin goes to the usual filter.";
const PLANET = /^Test planet [\d,]+\. \d\.\d Earths across, round a star with [\d,]+ parts per million of noise\. (Both filters|Only the per-star filter|Neither filter) found it\.$/;
const LUCK = "In 1,000 tries, luck never gave the per-star filter more than 70 extra planets. The real search gave it 540.";

const get = (request: APIRequestContext, path: string) => request.get(path, { maxRedirects: 0 });
const plain = (html: string) => html.replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/\?v=\d+/g, "");
const card = (page: Page) => page.locator("[data-planets]");
const line = (page: Page) => card(page).locator("[data-line]");
const dot = (page: Page) => page.getByRole("slider", { name: "Read a test planet" });
const how = (page: Page) => page.getByRole("button", { name: "How it was done", exact: true });
const stop = (page: Page) => page.getByRole("button", { name: "Stop", exact: true });
const luck = (page: Page) => page.getByRole("button", { name: "Could it be luck?", exact: true });
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const tall = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight);

async function open(page: Page, width = 1440, height = 900) {
  await page.setViewportSize({ width, height });
  await get(page.request, ON);
  await page.goto("/");
  await expect(dot(page)).toBeVisible();
}
/** Where on the page one planet is, and a planet only the per-star filter found that stands clear of the others. */
async function spot(page: Page, clear = 0) {
  const rows = planetRows(), { x, y } = spotsOf(rows);
  const box = (await page.locator("[data-plot]").boundingBox())!;
  const at = (i: number) => ({ x: box.x + (x[i]! / 1000) * box.width, y: box.y + (y[i]! / 600) * box.height });
  const near = (i: number) => {
    const a = at(i);
    let least = Infinity;
    for (let j = 0; j < rows.size.length; j++) if (j !== i) least = Math.min(least, Math.hypot(at(j).x - a.x, at(j).y - a.y));
    return least;
  };
  const alone = [...rows.found.keys()].filter((i) => rows.found[i] === ONLY && x[i]! > 100 && y[i]! > 60 && y[i]! < 540).map((i) => [i, near(i)] as const).sort((a, b) => b[1] - a[1]);
  const i = alone[clear]![0];
  return { i, ...at(i) };
}
/** Whether the dots on show are the server's own, with nothing drawn over them. */
const settled = async (page: Page) => {
  await expect(card(page)).toHaveAttribute("data-at", "found");
  await expect(card(page)).not.toHaveAttribute("data-drawn");
  await expect(card(page).locator("canvas:visible")).toHaveCount(0);
};
/** What of the window is clear between the header and, on a phone, the floating button, and where something on the card stands. */
const clear = (page: Page) =>
  page.evaluate(() => {
    const float = document.querySelector(".front-planets-float")!.getBoundingClientRect();
    return [document.querySelector(".front-bar")!.getBoundingClientRect().bottom, float.height ? Math.min(innerHeight, float.top) : innerHeight] as const;
  });
const within = async (page: Page, what: Locator) => {
  const box = (await what.boundingBox())!, [top, foot] = await clear(page);
  return box.y >= top && box.y + box.height <= foot;
};
const axe = async (page: Page, what: string) => expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`), what).toEqual([]);

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/", "/pricing", "/admin/try", "/api/admin/try", "/api/health?only=planets", "/dev/home"]);
  await get(request, ON);
  await warm(request, ["/"]);
});

test.describe("Who gets it", () => {
  test.use({ storageState: AS_IT_WAS });
  const byHand = (page: Page, baseURL: string | undefined, name: string, value: string) => page.context().addCookies([{ name, value, url: baseURL! }]);

  test("a stranger, a made-up pass, an old one and another part's all get the Home they had, tag for tag", async ({ page, baseURL }) => {
    test.setTimeout(240_000);
    for (const home of ["off", "on"]) {
      await page.context().clearCookies({ name: TRY_PLANETS_COOKIE });
      await get(page.request, `/dev/home?switch=${home}`);
      const today = plain(await (await get(page.request, "/")).text());
      expect(today).not.toMatch(/front-first|front-planets-|data-planets/);
      const [, sig] = (await passFor("planets")).split(".") as [string, string];
      const later = Buffer.from("try-planets.9999999999").toString("base64url");
      for (const [name, value] of Object.entries({
        "made up": "on",
        "a later day under our signature": `${later}.${sig}`,
        "another secret's": `${later}.${createHmac("sha256", "another secret").update("try-planets.9999999999").digest("base64url")}`,
        "a day old": await passFor("planets", Date.now() - PASS_SECONDS * 1000),
        "the new Home's": await passFor("home"),
        "the start's": await passFor("start"),
      })) {
        await byHand(page, baseURL, TRY_PLANETS_COOKIE, value);
        expect(plain(await (await get(page.request, "/")).text()) === today, `${name}, with the new Home ${home}`).toBe(true);
      }
    }
  });

  test("a link with the pass in it opens it, keeps the pass and drops it from the address, and opens nothing else", async ({ page }) => {
    const pass = await passFor("planets"), pricing = plain(await (await get(page.request, "/pricing")).text());
    // It is Home's alone: another page takes no notice of it.
    const other = await get(page.request, `/pricing?pass=${encodeURIComponent(pass)}`);
    expect([other.status(), other.headers()["set-cookie"]]).toEqual([200, undefined]);
    const res = await get(page.request, `/?utm_source=mail&pass=${encodeURIComponent(pass)}`);
    expect([res.status(), res.headers()["cache-control"]]).toEqual([303, "private, no-store"]);
    const to = new URL(res.headers()["location"]!, "http://localhost");
    expect(to.pathname + to.search).toBe("/?utm_source=mail");
    await page.goto(`/?pass=${encodeURIComponent(pass)}`);
    await expect(page).toHaveURL(/\/$/);
    await expect(card(page)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Turn coursework into a page for employers.");
    expect(new URL((await page.locator('link[rel="canonical"]').getAttribute("href"))!).pathname).toBe("/");
    expect((await page.context().cookies()).find((c) => c.name === TRY_PLANETS_COOKIE)).toMatchObject({ value: pass, httpOnly: true, sameSite: "Lax", path: "/" });
    const again = await get(page.request, "/");
    // The development server writes a page's own over it.
    expect(again.headers()["cache-control"]).toBe(process.env.E2E_BUILT ? "private, no-store" : "no-store, must-revalidate");
    // Every other page is as it was, and everyone else still has it off.
    expect(plain(await (await get(page.request, "/pricing")).text()) === pricing).toBe(true);
    expect(await (await page.request.get("/api/health?only=planets")).json()).toEqual({ planets: "off" });
  });

  test("an admin turns it on at /admin/try, opens it from there, and turns it off", async ({ page }) => {
    await get(page.request, `/auth/dev?email=${encodeURIComponent(uniqueEmail("try-planets"))}&next=/account`);
    await page.request.get("/dev/admin?role=admin");
    await page.goto("/admin/try");
    const row = page.getByRole("region", { name: "Home with 12,000 planets", exact: true });
    await row.getByRole("button", { name: "Turn on Home with 12,000 planets" }).click();
    await expect(row.getByText("On in this browser", { exact: true })).toBeVisible();
    expect((await page.context().cookies()).some((c) => c.name === TRY_HOME_COOKIE)).toBe(false);
    const link = row.getByRole("link", { name: "Open Home with the planets" });
    expect(new URL((await link.getAttribute("href"))!, "http://localhost").searchParams.get("pass")).toBe((await page.context().cookies()).find((c) => c.name === TRY_PLANETS_COOKIE)!.value);
    await link.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(card(page)).toBeVisible();
    await page.goto("/admin/try");
    await row.getByRole("button", { name: "Turn off Home with 12,000 planets" }).click();
    await expect(row.getByRole("button", { name: "Turn on Home with 12,000 planets" })).toBeVisible();
    expect((await page.context().cookies()).some((c) => c.name === TRY_PLANETS_COOKIE)).toBe(false);
    await page.goto("/");
    await expect(card(page)).toHaveCount(0);
  });
});

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`at ${width} with no script the picture is whole, its words and its table are there, and no button is offered that does nothing`, async ({ browser, baseURL }) => {
    const quiet = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width, height } });
    try {
      const page = await quiet.newPage();
      await get(page.request, ON);
      await page.goto("/");
      const paths = await page.locator("[data-plot] path").evaluateAll((all) => all.map((p) => p.getAttribute("d")!.split("h0").length - 1));
      expect(paths.reduce((a, b) => a + b, 0)).toBe(12_000);
      await expect(page.getByText("Both filters find these 2,040")).toBeVisible();
      await expect(page.getByText("Only the per-star filter finds these 540")).toBeVisible();
      await expect(page.getByRole("table", { name: "Test planets by which filter found them" })).toContainText("3,420");
      await expect(page.locator(".front-planets-do")).toBeHidden();
      await expect(page.locator("[data-grip]")).toBeHidden();
      // Nor is anybody told to press what can't answer.
      await expect(line(page)).toBeVisible();
      await expect(page.getByText("Press a dot.", { exact: true })).toBeHidden();
      await expect(page.getByRole("heading", { name: "Falls dropped when a nurse stayed in each bay" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Build your exhbt" }).filter({ visible: true }).first()).toBeInViewport();
      expect(await wide(page)).toBeLessThanOrEqual(0);
    } finally {
      await quiet.close();
    }
  });
}

test("the page arrives whole, asks for nothing more until a hand comes, and nothing on it moves by itself", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as { shifts?: number };
    w.shifts = 0;
    try {
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.shifts! += (e as unknown as { value: number }).value))).observe({ type: "layout-shift", buffered: true });
    } catch {}
  });
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    await page.mouse.move(0, 0);
    await open(page, width, height);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState("networkidle");
    const scripts = () => page.evaluate(() => performance.getEntriesByType("resource").flatMap((e) => (/\.js/.test(e.name) ? [e.name.split("/").at(-1)!] : [])));
    // Next fetches the pages the links lead to when it has a moment, on every page of the site. Those come first.
    for (let was = ""; was !== (was = (await scripts()).join()); ) await page.waitForTimeout(1_500);
    const before = [await scripts(), await card(page).innerHTML()];
    await page.waitForTimeout(3_000);
    expect([await scripts(), await card(page).innerHTML()]).toEqual(before);
    expect(await page.evaluate(() => (window as { shifts?: number }).shifts), `${width}`).toBeLessThan(0.001);
    await settled(page);
    // What answers a hand hadn't come among them: it comes now.
    const had = await scripts();
    await how(page).focus();
    await expect.poll(async () => (await scripts()).filter((f) => !had.includes(f) && !/^page[-.]/.test(f)).length).toBeGreaterThan(0);
  }
});

test("a dot is read under a mouse, and put away as the mouse leaves or Escape is pressed", async ({ page }) => {
  await open(page);
  const one = await spot(page);
  await page.mouse.move(one.x, one.y);
  // The script is asked for by that move, and answers it when it comes, with the mouse at rest.
  await expect(line(page)).toHaveText(new RegExp(`^Test planet ${(one.i + 1).toLocaleString("en-GB")}\\..* Only the per-star filter found it\\.$`));
  await expect(line(page)).toHaveText(PLANET);
  await expect(card(page).locator("[data-ring]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(line(page)).toHaveText(REST);
  await page.mouse.move(one.x + 1, one.y);
  await expect(line(page)).toHaveText(PLANET);
  await page.mouse.move(5, 5);
  await expect(line(page)).toHaveText(REST);
  await expect(card(page).locator("[data-ring]")).toBeHidden();
});

test("by the keys: the first press finds one only the per-star filter found, and each arrow goes the way it points", async ({ page }) => {
  await open(page);
  await dot(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(line(page)).toHaveText(/Only the per-star filter found it\.$/);
  const place = () => card(page).locator("[data-ring] i").evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y] as const; });
  for (const [key, axis, sign] of [["ArrowRight", 0, 1], ["ArrowUp", 1, -1], ["ArrowLeft", 0, -1], ["ArrowDown", 1, 1]] as const) {
    const was = await place();
    await page.keyboard.press(key);
    const now = await place();
    expect(Math.sign(now[axis] - was[axis]), key).toBe(sign);
    await expect(line(page)).toHaveText(PLANET);
    expect(await dot(page).getAttribute("aria-valuetext")).toBe(await line(page).innerText());
  }
  // Home and End are the quietest star and the noisiest, and Page Up and Page Down a longer way than an arrow. None of them moves the page.
  const box = (await page.locator("[data-plot]").boundingBox())!, y = await page.evaluate(() => scrollY);
  await page.keyboard.press("End");
  expect((await place())[0]).toBeGreaterThan(box.x + box.width * 0.97);
  await page.keyboard.press("Home");
  expect((await place())[0]).toBeLessThan(box.x + box.width * 0.04);
  await page.keyboard.press("ArrowRight");
  const was = (await place())[1], way = was > box.y + box.height / 2 ? "PageUp" : "PageDown";
  await page.keyboard.press(way);
  expect(((await place())[1] - was) * (way === "PageUp" ? -1 : 1)).toBeGreaterThan(30);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.keyboard.press("Escape");
  await expect(line(page)).toHaveText(REST);
  // Put away, it isn't remembered.
  await expect(dot(page)).toHaveAttribute("aria-valuetext", "None chosen. The arrow keys choose one.");
});

test("by a finger on a phone: a tap reads the dot, and what it says stands clear of the floating button", async ({ browser, baseURL }) => {
  // The window an iPhone leaves a page.
  const phone = await browser.newContext({ baseURL, viewport: { width: 390, height: 664 }, hasTouch: true });
  try {
    const page = await phone.newPage();
    await open(page, 390, 664);
    const button = page.getByRole("link", { name: "Build your exhbt" }).filter({ visible: true }).first();
    await expect(button).toBeInViewport({ ratio: 1 });
    await page.locator("[data-plot]").evaluate((e) => scrollBy(0, e.getBoundingClientRect().top - 200));
    const one = await spot(page);
    await page.touchscreen.tap(one.x, one.y);
    await expect(line(page)).toHaveText(PLANET);
    await expect.poll(async () => (await line(page).boundingBox())!.y + (await line(page).boundingBox())!.height - (await button.boundingBox())!.y).toBeLessThan(0);
    // It floats while this screen is in the window, and stops at the screen's end.
    await page.locator(".front-rota").evaluate((e) => scrollBy(0, e.getBoundingClientRect().top - 40));
    await expect(page.locator(".front-planets-float")).not.toBeInViewport();
  } finally {
    await phone.close();
  }
});

test("a finger drawn sideways reads the dots it passes, and one drawn up or down is left to scroll", async ({ page }) => {
  await open(page, 390, 844);
  await page.locator("[data-plot]").evaluate((e) => scrollBy({ top: e.getBoundingClientRect().top - 200, behavior: "instant" }));
  await dot(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(line(page)).toHaveText(PLANET);
  await page.keyboard.press("Escape");
  await expect(line(page)).toHaveText(REST);
  expect(await dot(page).evaluate((e) => getComputedStyle(e).touchAction)).toContain("pan-y");
  // The tool has no finger that moves in every engine, so these are the events a browser sends for one.
  const draw = (along: number, down: number) =>
    dot(page).evaluate(
      (grip, [dx, dy]) => {
        const box = grip.getBoundingClientRect(), x = box.left + 40, y = box.top + box.height / 2, said: string[] = [];
        const send = (type: string, k: number) => grip.dispatchEvent(new PointerEvent(type, { pointerType: "touch", pointerId: 7, isPrimary: true, bubbles: true, clientX: x + dx! * k, clientY: y + dy! * k }));
        send("pointerdown", 0);
        for (let k = 1; k <= 10; k++) {
          send("pointermove", k);
          said.push(document.querySelector("[data-line]")!.textContent!.replace(/\s+/g, " "));
        }
        send("pointerup", 10);
        send("pointermove", 11);
        return [...new Set(said)];
      },
      [along, down],
    );
  expect(await draw(2, 8)).toEqual([REST]);
  const read = await draw(20, 2);
  expect(read.length).toBeGreaterThan(5);
  expect(read.at(-1)).toMatch(PLANET);
  expect(await line(page).innerText()).toBe(read.at(-1));
});

test("a name on the graph gives way where the lines from a dot would run through it", async ({ page }) => {
  await open(page);
  const box = (await page.locator("[data-plot]").boundingBox())!, name = page.getByText("Both filters find these 2,040"), at = (await name.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, at.y + at.height / 2);
  await expect(line(page)).toHaveText(PLANET);
  await expect(name).toBeHidden();
  await page.mouse.move(5, 5);
  await expect(name).toBeVisible();
});

/** Every step the graph went through from now on. */
const steps = (page: Page) =>
  card(page).evaluate((c) => {
    const w = window as { went?: string[]; moved?: boolean };
    [w.went, w.moved] = [[], false];
    new MutationObserver(() => {
      if (w.went!.at(-1) !== c.dataset.at) w.went!.push(c.dataset.at!);
      if (c.hasAttribute("data-moving")) w.moved = true;
    }).observe(c, { attributes: true });
  });
const went = (page: Page) => page.evaluate(() => { const w = window as { went?: string[]; moved?: boolean }; return [w.went, w.moved] as const; });

for (const calm of [false, true]) {
  test(`"How it was done" goes through the project's own steps and ends on the finished picture${calm ? ", with nothing moving under reduced motion" : ""}`, async ({ page }) => {
    test.setTimeout(120_000);
    if (calm) await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await steps(page);
    const high = await tall(page);
    await how(page).click();
    for (const said of ["Downloaded survey light curves.", "Measured each star’s noise spectrum.", "Hid 12,000 test planets.", "Searched with both filters."]) {
      await expect(line(page)).toContainText(said);
      await expect(page.getByText("Both filters find these 2,040")).toBeHidden();
      expect(await tall(page)).toBe(high);
    }
    await expect(line(page)).toHaveText("26% more small test planets found. The per-star filter is set to each star’s own noise. It finds the same 2,040 and 540 more.");
    await expect(how(page)).toBeVisible();
    await settled(page);
    await expect(page.getByText("Both filters find these 2,040")).toBeVisible();
    expect(await tall(page)).toBe(high);
    expect(await went(page)).toEqual([[...STEPS], !calm]);
    // It can be read again.
    await dot(page).focus();
    await page.keyboard.press("ArrowRight");
    await expect(line(page)).toHaveText(PLANET);
  });
}

test("until the last step no dot is larger than another, so nothing gives away what the per-star filter will find", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as { round?: Set<number> }, arc = CanvasRenderingContext2D.prototype.arc;
    w.round = new Set();
    CanvasRenderingContext2D.prototype.arc = function (...a) {
      w.round!.add(Math.round(a[2] * 100));
      return arc.apply(this, a);
    };
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await card(page).evaluate((c) => {
    const w = window as { round?: Set<number>; rounds?: Record<string, number> };
    w.rounds = {};
    // The step is named just before it is drawn, and every step is over a second long.
    let last = "";
    new MutationObserver(() => {
      if (c.dataset.at === last) return;
      last = c.dataset.at!;
      w.rounds![last] = -1;
      setTimeout(() => {
        w.rounds![c.dataset.at!] = w.round!.size;
        w.round!.clear();
      }, 300);
    }).observe(c, { attributes: true });
  });
  await how(page).click();
  await expect(line(page)).toContainText("26% more small test planets found.");
  const rounds = await page.evaluate(() => (window as { rounds?: Record<string, number> }).rounds!);
  expect(STEPS.slice(0, 4).map((s) => rounds[s])).toEqual([1, 1, 1, 1]);
});

test("a double-click starts it once, and doesn't stop what it started", async ({ page }) => {
  await open(page);
  await how(page).dblclick();
  await expect(card(page)).toHaveAttribute("data-at", "stars");
  await page.waitForTimeout(600);
  await expect(stop(page)).toBeVisible();
  await expect(card(page)).toHaveAttribute("data-at", /stars|noise/);
});

for (const [width, height] of [[390, 844], [390, 664]] as const) {
  test(`on a phone ${height} tall the graph is in the window whenever it moves: the replay's, after the coins too, and the first tries'`, async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, width, height);
    const plot = page.locator("[data-plot]"), said = page.locator("[data-tries]"), panel = page.locator("#front-luck");
    await luck(page).click();
    await expect(said).toHaveText(height > 700 ? /^Try 1/ : /^(1,000 tries\.|In 1,000)/);
    if (height > 700) {
      // Both at once, and with the first tries still on: the graph alone was there before the page had come to rest.
      await expect.poll(async () => [await within(page, plot), await within(page, said), /^(Try|And)/.test((await said.textContent())!)]).toEqual([true, true, true]);
      await expect(line(page)).toHaveText(RINGS);
    } else await expect(line(page)).toHaveText(REST);
    await expect(said).toHaveText(LUCK);
    await expect(line(page)).toHaveText(REST);
    await expect.poll(() => within(page, said)).toBe(true);
    await expect.poll(async () => (await panel.boundingBox())!.y + (await panel.boundingBox())!.height <= (await clear(page))[1]).toBe(true);
    await how(page).click();
    await expect.poll(() => within(page, plot)).toBe(true);
    await expect(card(page)).toHaveAttribute("data-at", "noise");
    for (const what of [plot, line(page), stop(page)]) expect(await within(page, what)).toBe(true);
    await stop(page).click();
    await settled(page);
    // Put away again, the graph is where it can be seen.
    await luck(page).click();
    await expect(said).toHaveText(/^(Try 1|1,000)/);
    await luck(page).click();
    await expect(panel).toBeHidden();
    await expect.poll(() => within(page, plot)).toBe(true);
  });
}

test("the coins stay on the graph when a replay is cut short for them, and when the window changes under them", async ({ page }) => {
  test.setTimeout(120_000);
  const painted = () => card(page).locator("canvas").evaluate((c: HTMLCanvasElement) => (c.hidden ? 0 : c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v > 0).length));
  await open(page, 390, 844);
  const said = page.locator("[data-tries]");
  for (const wait of [300, 2_600, 5_600]) {
    await how(page).click();
    await page.waitForTimeout(wait);
    await luck(page).click();
    await expect(said).toHaveText(/^Try 1/);
    // Its rings were there for a moment and then the replay's own end took them away.
    for (let look = 0; look < 3; look++) {
      expect(await card(page).getAttribute("data-drawn"), `pressed ${wait} ms in`).toBe("");
      expect(await painted()).toBeGreaterThan(5_000);
      await page.waitForTimeout(300);
    }
    await luck(page).click();
    await settled(page);
  }
  await luck(page).click();
  await expect(said).toHaveText(/^Try 1/);
  await page.setViewportSize({ width: 700, height: 844 });
  await expect.poll(() => card(page).locator("canvas").evaluate((c: HTMLCanvasElement) => Math.abs(c.getBoundingClientRect().width - c.width / Math.min(3, devicePixelRatio)) < 2)).toBe(true);
  expect(await painted()).toBeGreaterThan(5_000);
  await expect(card(page)).toHaveAttribute("data-drawn", "");
});

test("on a phone the two buttons stand clear of the floating one, and a phone on its side has the one button in view", async ({ page }) => {
  await open(page, 390, 844);
  // The preview's own bar stands over the page until the site is public.
  const bar = await page.locator(".front-bar").evaluate((e) => e.getBoundingClientRect().top);
  for (const b of [how(page), luck(page)]) {
    const box = (await b.boundingBox())!;
    expect(box.y - bar + box.height).toBeLessThanOrEqual((await clear(page))[1]);
  }
  await expect(page.getByText("From Alex’s page", { exact: true })).toBeVisible();
  // Beside each other on the narrow phones too, or the second takes a row more.
  for (const width of [390, 375, 360]) {
    await page.setViewportSize({ width, height: 844 });
    expect((await luck(page).boundingBox())!.y, `${width}`).toBe((await how(page).boundingBox())!.y);
  }
  await open(page, 844, 390);
  await expect(page.getByRole("link", { name: "Build your exhbt" }).filter({ visible: true }).first()).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".front-planets-float")).toBeHidden();
});

test("under it come three other subjects, then the strip with rows and page both showing, which a hand moves and the scroll doesn't", async ({ page }) => {
  await open(page);
  const heads = await page.locator("main h2:visible").allInnerTexts();
  expect(heads.slice(1, 3)).toEqual(["Three more, from other subjects.", "It starts with a spreadsheet."]);
  const row = page.getByRole("region", { name: "Three more, from other subjects." });
  await expect(row.getByRole("listitem")).toHaveCount(3);
  await expect(row.getByRole("img")).toHaveCount(3);
  await expect(row).toContainText("These three projects are made up.");
  const strip = page.getByRole("region", { name: "It starts with a spreadsheet." }), glass = strip.getByRole("slider");
  await strip.scrollIntoViewIfNeeded();
  await expect(strip.locator("[data-feed]")).toHaveAttribute("data-ready", "");
  const edge = () => strip.locator("[data-pane]").evaluate((e) => [e.getBoundingClientRect().top - e.closest("[data-feed]")!.getBoundingClientRect().top, e.closest("[data-feed]")!.getBoundingClientRect().height] as const);
  const [top, high] = await edge();
  expect(high - top).toBeGreaterThan(150);
  await page.evaluate(() => scrollBy({ top: 200, behavior: "instant" }));
  await page.waitForTimeout(400);
  expect((await edge())[0]).toBe(top);
  await glass.focus();
  await page.keyboard.press("ArrowUp");
  await expect.poll(async () => (await edge())[0]).toBeLessThan(top);
});

test("Home and What is an exhbt? don't lay each other out when one is reached from the other", async ({ page }) => {
  // The browser keeps the first page's stylesheet, and both once had a part of the same name: Home came out 200px tall and cut off.
  await get(page.request, "/dev/home?switch=on");
  await open(page, 1440, 900);
  const first = () => page.locator(".front-first").evaluate((e) => [e.getBoundingClientRect().height, getComputedStyle(e).display, getComputedStyle(e).overflow]);
  const alone = await first();
  await page.goto("/what-is-an-exhbt");
  const cloud = () => page.locator(".front-planets").first().evaluate((e) => [e.getBoundingClientRect().height, getComputedStyle(e).display]);
  const there = (await page.locator(".front-planets").count()) ? await cloud() : undefined;
  await page.locator(".front-bar").getByRole("link", { name: "exhbt home" }).click();
  await expect(dot(page)).toBeVisible();
  expect(await first()).toEqual(alone);
  await page.locator(".front-bar").getByRole("link", { name: "What is an exhbt?" }).click();
  await expect(page).toHaveURL(/what-is-an-exhbt/);
  if (there) await expect.poll(cloud).toEqual(there);
});

test("a second press stops it, wherever it has got to, and the picture is whole again", async ({ page }) => {
  await open(page);
  for (const at of ["stars", "noise"]) {
    await how(page).click();
    await expect(card(page)).toHaveAttribute("data-at", at);
    await stop(page).click();
    await expect(line(page)).toHaveText(REST);
    await settled(page);
    await expect(how(page)).toBeVisible();
    // Nothing of it goes on afterwards.
    await page.waitForTimeout(2_500);
    await settled(page);
    await expect(line(page)).toHaveText(REST);
  }
});

test("\"Could it be luck?\" tosses the coins, lays a thousand tries and says what they came to", async ({ page }) => {
  await open(page);
  await expect(luck(page)).toHaveAttribute("aria-expanded", "false");
  await luck(page).click();
  await expect(luck(page)).toHaveAttribute("aria-expanded", "true");
  const panel = page.locator("#front-luck"), said = panel.locator("[data-tries]");
  await expect(said).toHaveText("Try 1: 32 more for the per-star filter.");
  await expect(panel.locator("[data-last]")).toBeVisible();
  const high = await tall(page);
  await expect(said).toHaveText("Try 2: 8 more for the per-star filter.");
  await expect(said).toHaveText("And 997 more.");
  await expect(said).toHaveText(LUCK);
  expect(await tall(page)).toBe(high);
  await expect(panel.getByText("70, luck’s best")).toBeVisible();
  expect((await panel.locator("[data-pile]").getAttribute("d"))!.split("M").length - 1).toBe(1000);
  await settled(page);
  await luck(page).click();
  await expect(panel).toBeHidden();
  // Closed while the coins are in the air, it leaves nothing behind.
  await luck(page).click();
  await expect(said).toHaveText(/^Try 1/);
  await luck(page).click();
  await expect(panel).toBeHidden();
  await settled(page);
  // And one button's press ends what the other's began.
  await how(page).click();
  await expect(card(page)).toHaveAttribute("data-at", "noise");
  await luck(page).click();
  await expect(how(page)).toBeVisible();
  await expect(said).toHaveText(/^Try 1/);
  await how(page).click();
  await expect(panel).toBeHidden();
  await expect(card(page)).toHaveAttribute("data-at", "stars");
  await stop(page).click();
  await settled(page);
});

test("a press before the script has come is answered when it does, and one that failed is asked for again", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await get(page.request, ON);
  let late: Promise<void> | undefined, done = () => {};
  await page.route(/\.js(\?|$)/, async (route) => {
    await late;
    await route.continue().catch(() => {});
  });
  // Pressed on the page as it was sent, with no script of ours run yet.
  late = new Promise((go) => (done = go));
  await page.goto("/", { waitUntil: "commit" });
  await expect(how(page)).toBeVisible();
  await how(page).click();
  await expect(card(page)).toHaveAttribute("data-at", "found");
  done();
  await expect(stop(page)).toBeVisible();
  await expect(line(page)).toContainText("Downloaded survey light curves.");
  await stop(page).click();

  // The page is alive, and what answers is still on its way.
  late = undefined;
  await page.mouse.move(0, 0);
  await page.goto("/");
  await expect(dot(page)).toBeVisible();
  await page.waitForLoadState("networkidle");
  late = new Promise((go) => (done = go));
  await luck(page).click();
  await expect(page.locator("#front-luck")).toBeHidden();
  done();
  await expect(page.locator("#front-luck [data-tries]")).toHaveText(LUCK);

  // The line drops the first time.
  late = undefined;
  await page.mouse.move(0, 0);
  await page.goto("/");
  await expect(dot(page)).toBeVisible();
  await page.waitForLoadState("networkidle");
  let dropped = 0;
  await page.route(/\.js(\?|$)/, async (route) => (dropped++ ? route.continue() : route.abort()));
  await how(page).focus();
  await expect.poll(() => dropped).toBeGreaterThan(0);
  await expect(async () => {
    await how(page).click();
    await expect(stop(page)).toBeVisible({ timeout: 3_000 });
  }).toPass();
});

for (const [width, height] of [[1440, 900], [820, 1180], [390, 844], [320, 640]] as const) {
  test(`at ${width}: nothing runs off the side and axe finds nothing, at rest, reading, at a step and with the coins`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, width, height);
    const inside = async (what: string) => {
      expect(await wide(page), what).toBeLessThanOrEqual(0);
      // No word on the card is cut off by its edge.
      const over = await card(page).evaluate((c) => {
        const edge = c.getBoundingClientRect();
        return [...c.querySelectorAll<HTMLElement>("p, b, span, h2, button, i")].filter((e) => e.offsetParent && !e.closest("[data-longest]")).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.right > edge.right + 1 || r.left < edge.left - 1); }).map((e) => e.className || e.textContent);
      });
      expect(over, what).toEqual([]);
      await axe(page, what);
    };
    await inside("at rest");
    await dot(page).focus();
    await page.keyboard.press("ArrowRight");
    await expect(line(page)).toHaveText(PLANET);
    await inside("reading");
    await how(page).click();
    await expect(card(page)).toHaveAttribute("data-at", "noise");
    await axe(page, "at a step");
    await luck(page).click();
    await expect(page.locator("#front-luck [data-tries]")).toHaveText(LUCK);
    await inside("with the coins");
  });
}

test("letters twice the size, a contrast theme and paper each keep the picture and its words", async ({ page, browserName }) => {
  await open(page, 390, 844);
  await page.addStyleTag({ content: "html{font-size:200%}" });
  expect(await wide(page)).toBeLessThanOrEqual(0);
  const over = (what: Locator) => what.evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.textContent));
  expect(await over(card(page).locator("button, h2, .front-sky-note, [data-line], .front-address"))).toEqual([]);
  // The coins' words change, and the room for the longest of them is there from the start.
  await luck(page).click();
  await expect(page.locator("[data-tries]")).toHaveText(/^(1,000 tries\.|And 997)/);
  const high = await tall(page);
  await expect(page.locator("[data-tries]")).toHaveText(LUCK);
  expect(await tall(page)).toBe(high);

  await open(page);
  const shown = (kind: string) => page.locator(`[data-kind=${kind}]`).first().evaluate((e) => getComputedStyle(e).stroke);
  if (browserName === "chromium") {
    await page.emulateMedia({ forcedColors: "active" });
    expect(await shown("only")).not.toBe(await shown("both"));
    // The finding has the reader's own text colour. The site's jade is dim on a black ground.
    expect(await shown("only")).toBe(await line(page).evaluate((e) => getComputedStyle(e).color));
    // The canvas has the theme's colours too: a step is drawn, and isn't the ground's.
    await how(page).click();
    await expect(card(page)).toHaveAttribute("data-at", "noise");
    await stop(page).click();
    await settled(page);
    await page.emulateMedia({ forcedColors: "none" });
  }
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".front-planets-do")).toBeHidden();
  await expect(page.locator("[data-plot] > svg")).toBeVisible();
  await expect(page.getByText("Both filters find these 2,040")).toBeVisible();
  await expect(page.getByText("Press a dot.", { exact: true })).toBeHidden();
});

test("the server's dots and the script's are the same picture", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "The two are compared a point at a time, which needs one way of smoothing an edge.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // Tall enough that the coins open with no scrolling.
  await open(page, 1440, 1700);
  await page.addStyleTag({ content: ".front-sky-note, .front-sky-half, .front-sky-ring { visibility: hidden !important }" });
  const clip = await page.locator("[data-plot]").evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, width: r.width, height: r.height }; });
  const before = await page.screenshot({ clip });
  await luck(page).click();
  // While the coins are out the canvas has the finished picture, with the lost planets as rings.
  await expect(card(page)).toHaveAttribute("data-drawn", "");
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const during = await page.screenshot({ clip });
  const far = await page.evaluate(async ([a, b]) => {
    const read = async (s: string) => {
      const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()), c = new OffscreenCanvas(i.width, i.height).getContext("2d")!;
      c.drawImage(i, 0, 0);
      return c.getImageData(0, 0, i.width, i.height).data;
    };
    const [p, q] = [await read(a!), await read(b!)];
    let off = 0;
    for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i]! - q[i]!) + Math.abs(p[i + 1]! - q[i + 1]!) + Math.abs(p[i + 2]! - q[i + 2]!) > 120) off++;
    return off / (p.length / 4);
  }, [before.toString("base64"), during.toString("base64")]);
  // Only the rings differ: about half of 540 dots, a few points each.
  expect(far).toBeLessThan(0.02);
  expect(far).toBeGreaterThan(0);
});

test("its page sends no more script than Home and the few lines that listen for a hand, and less than 60 KB more of page", async ({ page }) => {
  test.skip(!process.env.E2E_BUILT, "The development server sends every page the same tools of its own. A finished build tells.");
  const weigh = async () => {
    const html = await (await get(page.request, "/")).text();
    let all = 0, zipped = 0;
    const files: Record<string, number> = {};
    for (const src of new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]!.replace(/&amp;/g, "&")))) {
      const body = await (await page.request.get(src)).body();
      all += body.length;
      zipped += gzipSync(body).length;
      files[src.replace(/^.*\/chunks\/|\?.*$/g, "")] = body.length;
    }
    return { page: gzipSync(html).length, script: all, scriptZipped: zipped, files };
  };
  await get(page.request, "/dev/home?switch=on");
  await get(page.request, "/dev/home?planets=off");
  const today = await weigh();
  await get(page.request, ON);
  const now = await weigh();
  // What a hand brings: the script that answers, and the rows.
  const came: number[] = [];
  await open(page);
  await page.waitForLoadState("networkidle");
  page.on("response", async (r) => /\.js/.test(r.url()) && came.push(gzipSync(await r.body()).length));
  await how(page).focus();
  await expect.poll(() => came.length).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  const own = (a: Record<string, number>, b: Record<string, number>) => Object.fromEntries(Object.entries(a).filter(([f]) => !(f in b)));
  console.log("Home, and Home with the planets, in bytes", JSON.stringify({ today: { ...today, files: own(today.files, now.files) }, now: { ...now, files: own(now.files, today.files) }, hand: came }));
  // The one thing Home doesn't have: what listens for a hand (PlanetsHand.tsx), about 1.4 KB, 0.3 KB zipped (decision 0060).
  expect(now.script).toBeLessThanOrEqual(today.script + 1500);
  expect(now.page).toBeLessThanOrEqual(today.page + 60_000);
  expect(came.reduce((a, b) => a + b, 0)).toBeLessThan(40_000);
});

test("the picture is painted with every script held back, and as soon as Home's was", async ({ page, browserName }) => {
  test.skip(!process.env.E2E_BUILT || browserName !== "chromium", "Timed on a finished build, on a slow line that only Chrome's own tools can make.");
  const line = await page.context().newCDPSession(page);
  const times: Record<string, unknown> = {};
  for (const [width, height, slow] of [[1440, 900, 1], [390, 844, 4]] as const) {
    await page.setViewportSize({ width, height });
    for (const planets of ["off", "on"]) {
      await get(page.request, "/dev/home?switch=on");
      await get(page.request, `/dev/home?planets=${planets}`);
      await line.send("Network.enable");
      await line.send("Network.setCacheDisabled", { cacheDisabled: true });
      await line.send("Network.emulateNetworkConditions", { offline: false, latency: slow === 1 ? 40 : 150, downloadThroughput: ((slow === 1 ? 10 : 1.6) * 1024 * 1024) / 8, uploadThroughput: (1024 * 1024) / 8 });
      await line.send("Emulation.setCPUThrottlingRate", { rate: slow });
      await page.goto("/");
      const largest = await page.evaluate(() => new Promise<[number, string]>((done) => new PerformanceObserver((l) => { const e = l.getEntries().at(-1) as unknown as { startTime: number; element?: Element }; done([Math.round(e.startTime), e.element?.tagName ?? ""]); }).observe({ type: "largest-contentful-paint", buffered: true })));
      times[`${width}, planets ${planets}`] = [await page.evaluate(() => Math.round(performance.getEntriesByName("first-contentful-paint")[0]!.startTime)), ...largest];
    }
  }
  await line.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await line.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  console.log("first and largest paint, in milliseconds", JSON.stringify(times));
  await page.route(/\.js(\?|$)/, () => {});
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.getByText("Only the per-star filter finds these 540")).toBeVisible();
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName("first-contentful-paint").length)).toBe(1);
  await expect(page.locator("[data-kind=only]").first()).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// The test tool's own click() scrolls the page until its press lands, so it can't see that something lies over a button. These press where a hand would.
test("nothing lies over the first screen: a mouse gets each button and the graph where they stand", async ({ page }) => {
  test.setTimeout(240_000);
  for (const [width, height] of [[1440, 900], [1440, 760], [1280, 720], [1024, 768], [820, 1180], [390, 844]] as const) {
    await open(page, width, height);
    for (const y of [0, 150, 300]) {
      await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
      const under = await page.evaluate(() => {
        const float = document.querySelector(".front-planets-float")!.getBoundingClientRect();
        const bar = document.querySelector(".front-bar")!.getBoundingClientRect().bottom;
        const seen: string[] = [], lost: string[] = [];
        for (const what of ["#front-how", "#front-luck-ask", ".front-planets-go .astryx-button", ".front-planets-float .astryx-button", ".front-sky"])
          for (const el of document.querySelectorAll(what)) {
            const r = el.getBoundingClientRect();
            for (const part of [0.1, 0.5, 0.9]) {
              const at = [r.left + r.width / 2, r.top + r.height * part] as const;
              // Out of the window, under the header, or under the phone's own floating button: not there to be pressed.
              if (!r.width || at[1] <= bar || at[1] >= innerHeight || (!what.includes("float") && float.height && at[1] > float.top - 20)) continue;
              const top = document.elementFromPoint(...at);
              (top && (el.contains(top) || top.closest(".front-sky") === el) ? seen : lost).push(`${what} under ${top?.className}`);
            }
          }
        return { seen: seen.length, lost };
      });
      expect(under.lost, `${width} by ${height}, ${y} down`).toEqual([]);
      expect(under.seen).toBeGreaterThan(0);
    }
  }
  await open(page);
  const at = (await how(page).boundingBox())!;
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await expect(stop(page)).toBeVisible();
  await expect(line(page)).toContainText("Downloaded survey light curves.");
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
