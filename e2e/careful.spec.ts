import { PASS_SECONDS, passFor, TRY_PLANETS_COOKIE } from "../lib/try-first";
import { AS_IT_WAS } from "./as-it-was";
import { expect, test, type Page } from "./editor-test";
import { buildAhead } from "./helpers";
/* A reviewer's own look at the planets on a finished build. Never merged. */
const say = (what: string, v: unknown) => console.log(`CAREFUL ${test.info().project.name} ${what} ${JSON.stringify(v)}`);
const open = async (page: Page, w: number, h: number) => {
  await page.setViewportSize({ width: w, height: h });
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await page.request.get("/dev/home?planets=on", { maxRedirects: 0 });
  await page.goto("/");
  await expect(page.locator("[data-grip]")).toBeVisible();
  await page.locator("#front-how").focus();
  await page.waitForTimeout(2500);
};
const ink = (page: Page) => page.evaluate(() => { const v = document.querySelector<HTMLCanvasElement>(".front-sky canvas"); if (!v) return null; const d = v.getContext("2d")!.getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return { shown: !v.hidden, inked: n, server: getComputedStyle(document.querySelector("[data-plot] > svg")!).visibility, said: document.querySelector("[data-tries]")!.textContent }; });
test.beforeAll(async ({ request }) => { test.setTimeout(400_000); await buildAhead(request, ["/", "/pricing", "/dev/home"]); });
test("frames", async ({ page }) => {
  test.setTimeout(200_000);
  await open(page, 390, 844);
  const cdp = test.info().project.name === "desktop" ? await page.context().newCDPSession(page) : undefined;
  for (const rate of cdp ? [1, 6] : [1]) {
    await cdp?.send("Emulation.setCPUThrottlingRate", { rate });
    await page.evaluate(() => { const c = document.querySelector("[data-planets]")!, w = window as any; w.G = []; w.on = true; let last = 0; const f = (t: number) => { if (last && c.hasAttribute("data-moving")) w.G.push(t - last); last = t; if (w.on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await page.locator("#front-how").click();
    await expect(page.locator("[data-planets]")).toHaveAttribute("data-playing", "");
    await expect(page.locator("[data-planets]")).not.toHaveAttribute("data-playing", "", { timeout: 90_000 });
    say(`moving frames at ${rate}`, await page.evaluate(() => { const w = window as any; w.on = false; const g = w.G.sort((a: number, b: number) => a - b); return { n: g.length, median: Math.round(g[g.length >> 1]), worst: Math.round(g.at(-1)) }; }));
  }
});
test("turned in the middle of the coins", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 390, 844);
  await page.locator("#front-luck-ask").click();
  await expect(page.locator("[data-tries]")).toHaveText(/^Try 1/);
  say("before", await ink(page));
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(200);
  say("after", await ink(page));
});
test("coins in the middle of the replay", async ({ page }) => {
  test.setTimeout(200_000);
  await open(page, 1440, 900);
  const out: unknown[] = [];
  for (const ms of [900, 2600, 3800, 4300, 5600, 6800]) {
    await page.locator("#front-how").click();
    await page.waitForTimeout(ms);
    await page.locator("#front-luck-ask").click();
    await expect(page.locator("[data-tries]")).toHaveText(/^Try 1/);
    await page.waitForTimeout(500);
    out.push([ms, await page.locator("[data-planets]").evaluate((c) => c.hasAttribute("data-drawn"))]);
    await page.locator("#front-luck-ask").click();
    await page.waitForTimeout(300);
  }
  say("rings on show at try 1", out);
});
test("what is sent", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  const css = async () => { const html = await (await page.request.get("/")).text(); const out: Record<string, unknown> = {}; for (const m of new Set([...html.matchAll(/href="([^"]+\.css[^"]*)"/g)].map((x) => x[1]!))) { const t = await (await page.request.get(m.replace(/&amp;/g, "&"))).text(); out[m.split("/").pop()!.slice(0, 24)] = [t.length, /front-planets|front-sky|front-luck/.test(t)]; } return out; };
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 }); await page.request.get("/dev/home?planets=off", { maxRedirects: 0 });
  say("css today", await css());
  await page.request.get("/dev/home?planets=on", { maxRedirects: 0 });
  say("css planets", await css());
});
test.describe("the pass", () => {
  test.use({ storageState: AS_IT_WAS });
  test("headers", async ({ page, baseURL }) => {
    const with_ = async (v: string, h = {}, u = "/") => { await page.context().clearCookies(); await page.context().addCookies([{ name: TRY_PLANETS_COOKIE, value: v, url: baseURL! }]); const r = await page.request.get(u, { maxRedirects: 0, headers: h }); return [r.status(), r.headers()["cache-control"], r.headers()["x-nextjs-cache"], /front-planets/.test(await r.text())]; };
    const good = await passFor("planets");
    say("good", await with_(good)); say("rsc", await with_(good, { RSC: "1" }, "/?_rsc=abc")); say("prefetch", await with_(good, { RSC: "1", "Next-Router-Prefetch": "1" }, "/?_rsc=abd"));
    say("head turned", await with_(good.slice(0, -1) + (good.endsWith("A") ? "B" : "A")));
    say("one second left", await with_(await passFor("planets", Date.now() - PASS_SECONDS * 1000 + 3000))); say("just over", await with_(await passFor("planets", Date.now() - PASS_SECONDS * 1000 - 1000)));
    for (const u of ["/pricing", "/demo", "/start", "/admin/try", "/what-is-an-exhbt"]) say(u, (await with_(good, {}, u)).slice(0, 4));
    await page.context().clearCookies(); const r = await page.request.get("/"); say("stranger", [r.headers()["cache-control"], /front-planets/.test(await r.text())]);
  });
});
test("today's Home: does anything lie over what can be pressed", async ({ page }) => {
  test.setTimeout(120_000);
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 }); await page.request.get("/dev/home?planets=off", { maxRedirects: 0 });
  const bad: unknown[] = [];
  for (const [w, h] of [[1440, 900], [1440, 760], [1280, 720], [1024, 768], [820, 1180], [390, 664]] as const) { await page.setViewportSize({ width: w, height: h }); await page.goto("/"); await page.waitForTimeout(500);
    for (let y = 0; y < 2400; y += 150) { await page.evaluate((t) => scrollTo({ top: t, behavior: "instant" }), y); await page.waitForTimeout(40);
      bad.push(...(await page.evaluate(([w, y]) => [...document.querySelectorAll("main a, main button")].flatMap((e) => { const b = e.getBoundingClientRect(), x = b.left + b.width / 2, v = b.top + b.height / 2, bar = document.querySelector(".front-bar")!.getBoundingClientRect().bottom; if (!b.width || v < bar || v > innerHeight) return []; const t = document.elementFromPoint(x, v); return !t || e.contains(t) || t.contains(e) ? [] : [`${w} at ${y}: ${(e.getAttribute("aria-label") || e.textContent)!.slice(0, 24)} under ${String(t.className).slice(0, 40)}`]; }), [w, y] as const))); } }
  say("covered today", [bad.length, bad.slice(0, 12)]);
});
test("contrast theme", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "Chrome alone can pretend.");
  for (const colorScheme of ["light", "dark"] as const) { await page.emulateMedia({ forcedColors: "active", colorScheme }); await open(page, 1440, 900); say(`forced ${colorScheme}`, await page.evaluate(() => Object.fromEntries(["both", "only", "neither"].map((k) => [k, getComputedStyle(document.querySelector(`[data-kind=${k}]`)!).stroke]).concat([["ground", getComputedStyle(document.body).backgroundColor]])))); }
});
