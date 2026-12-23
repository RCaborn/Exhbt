import { expect, test, type Page } from "@playwright/test";
import { uniqueEmail } from "./helpers";
import { answers, answersWith, connection, field, go, heading, openOn, open, ready, said, switchOn } from "./start";

/* Pictures for the one who builds these screens. Taken out again before anything is kept. */
test.beforeAll(async ({ request }) => { test.setTimeout(300_000); await ready(request); });
const pic = async (page: Page, name: string, wait = 700) => {
  await page.waitForTimeout(wait);
  const b = (await page.screenshot({ type: "jpeg", quality: 62 })).toString("base64");
  const parts = b.match(/.{1,3000}/g)!;
  parts.forEach((c, i) => console.log(`PIC ${name} ${i} ${parts.length} ${c}`));
  console.log(`WORDS ${name}: ${(await page.locator(".start-sheet").innerText()).replace(/\s+/g, " ")}`);
};
for (const [k, w, h] of [["p", 390, 844], ["l", 1280, 800], ["s", 360, 640], ["r", 844, 390], ["t", 820, 1180]] as const)
  test(`pictures ${k}`, async ({ page, context, browser, baseURL }, info) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: w, height: h });
    await page.setExtraHTTPHeaders(connection(info));
    await switchOn(context);
    page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log("CONSOLE", k, m.text().slice(0, 300)));
    page.on("pageerror", (e) => console.log("PAGEERROR", k, e.message.slice(0, 300)));
    let hold = true;
    let off = () => {};
    await page.route("**/api/build/link", async (r) => { if (hold) await new Promise<void>((x) => (off = x)); const { names } = r.request().postDataJSON() as { names: string[] }; await r.fulfill({ json: { names: names.map((name) => ({ name, answer: name === "sam" ? "not-free" : "free" })) } }); });
    await page.route(/\/build(\?|$)/, async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const res = await route.fetch();
      await route.fulfill({ response: res, body: (await res.text()).replaceAll('\\"google\\":false', '\\"google\\":true') });
    });
    await openOn(page, answers());
    await pic(page, `${k}-1-asking`);
    hold = false; off();
    await expect(said(page)).toContainText("Nobody");
    await pic(page, `${k}-2-free`);
    await field(page).fill("maximiliana-featherstonehaugh"); await pic(page, `${k}-3-long`, 1500);
    await field(page).fill("sam"); await pic(page, `${k}-4-taken`, 1500);
    if (k === "p" || k === "s") { await field(page).focus(); await page.setViewportSize({ width: w, height: k === "s" ? 340 : 460 }); await pic(page, `${k}-5-keys-taken`); await field(page).fill("alexmcneil"); await pic(page, `${k}-6-keys-free`, 1500); await page.setViewportSize({ width: w, height: h }); }
    await field(page).fill("alexmcneil"); await expect(said(page)).toContainText("Nobody");
    await page.waitForTimeout(400);
    await go(page).click(); await pic(page, `${k}-7-flying`, 60);
    await pic(page, `${k}-8-account`, 900);
    // Frames while it flies, with the processor slowed four times.
    await page.locator("#start-email").fill("alex"); await go(page).click(); await pic(page, `${k}-9-bad`);
    if (k === "p" || k === "s") { await page.locator("#start-email").focus(); await page.setViewportSize({ width: w, height: k === "s" ? 340 : 460 }); await pic(page, `${k}-10-keys-email`); await page.setViewportSize({ width: w, height: h }); }
    await page.locator("#start-email").fill(uniqueEmail("pics")); await go(page).click(); await expect(heading(page, "Open the link we emailed you")).toBeVisible(); await pic(page, `${k}-11-sent`);
    const href = (await page.getByRole("link", { name: "open the link" }).getAttribute("href"))!;
    const c = await browser.newContext({ baseURL, viewport: { width: w, height: h } }); await switchOn(c);
    const q = await c.newPage(); await q.goto(href); await expect(q.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 }); await pic(q, `${k}-12-elsewhere`); await c.close();
  });
test("what the script weighs and how the frames run", async ({ page }, info) => {
  test.setTimeout(200_000);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.setExtraHTTPHeaders(connection(info));
  await switchOn(page.context());
  await openOn(page, answers());
  await expect(said(page)).toContainText("Nobody");
  await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const frames = () => page.evaluate(() => { const w = window as unknown as { f: number[] }; w.f = []; let last = performance.now(); const go = (t: number) => { w.f.push(Math.round(t - last)); last = t; if (w.f.length < 60) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  await frames(); await go(page).click(); await page.waitForTimeout(1500);
  console.log("FRAMES flight", await page.evaluate(() => JSON.stringify((window as unknown as { f: number[] }).f)));
});

test("weight", async ({ page }) => {
  test.setTimeout(200_000);
  await page.setViewportSize({ width: 360, height: 640 });
  await switchOn(page.context());
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  const js = new Map<string, string>(); let n = 0, raw = 0, files = 0;
  cdp.on("Network.responseReceived", (e) => { if (/\.js(\?|$)/.test(e.response.url)) js.set(e.requestId, e.response.url); });
  cdp.on("Network.dataReceived", (e) => { if (js.has(e.requestId)) raw += e.dataLength; });
  cdp.on("Network.loadingFinished", (e) => { if (js.has(e.requestId)) { n += e.encodedDataLength; files++; } });
  for (const path of ["/build", "/login/new", "/build?step=name"]) {
    n = raw = files = 0;
    await page.goto(path); await page.waitForTimeout(4000);
    console.log("WEIGHT", path, `${files} files`, `${n} sent`, `${raw} whole`);
  }
  await openOn(page, answers()); await page.waitForTimeout(3000);
  const cdp2 = await page.context().newCDPSession(page);
  await cdp2.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.evaluate(() => { const w = window as unknown as { k: number[] }; w.k = []; addEventListener("keydown", () => { const t = performance.now(); requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => w.k.push(Math.round(performance.now() - t)); c.port2.postMessage(0); }); }, true); });
  await field(page).click(); await page.keyboard.type("-of-leeds", { delay: 130 }); await page.waitForTimeout(900);
  console.log("KEYS link", await page.evaluate(() => JSON.stringify((window as unknown as { k: number[] }).k.splice(0))));
  await go(page).click(); await expect(page.locator("#start-email")).toBeVisible(); await page.waitForTimeout(900);
  await page.locator("#start-email").click(); await page.keyboard.type("alex@example.com", { delay: 130 }); await page.waitForTimeout(600);
  console.log("KEYS email", await page.evaluate(() => JSON.stringify((window as unknown as { k: number[] }).k)));
});
