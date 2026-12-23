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
test("where the address goes", async ({ page }, info) => {
  test.setTimeout(200_000);
  await page.setExtraHTTPHeaders(connection(info));
  await switchOn(page.context());
  await page.addInitScript(() => {
    const o = history.replaceState;
    History.prototype.replaceState = function (...a) { console.log("REPLACE", String(a[2]), JSON.stringify(Object.keys(a[0] ?? {}))); return o.apply(this, a as never); };
  });
  page.on("console", (m) => console.log("SAID", m.text().slice(0, 200)));
  await openOn(page, answersWith("alexmcneil"));
  await page.evaluate(() => { const f = document.createElement("form"); f.method = "post"; f.action = "/auth/google"; f.innerHTML = '<input name="next" value="/build?step=make">'; document.body.append(f); f.submit(); });
  await expect(page.locator("#start-problem")).toBeVisible({ timeout: 60_000 });
  for (let i = 0; i < 5; i++) { console.log("AT", await page.evaluate(() => location.href)); await page.waitForTimeout(500); }
  page.on("request", (r) => r.isNavigationRequest() && console.log("NAV", r.method(), r.url()));
  await page.reload();
  await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
  console.log("AFTER", page.url(), await page.locator("#start-problem").allInnerTexts());
  await page.setViewportSize({ width: 390, height: 844 });
  await openOn(page, answers());
  await open(page, "/build?step=studying");
  await page.locator("#start-subject").fill("Civil and Environmental Engineering");
  await page.locator("[data-choice=year-finished]").click();
  await page.waitForTimeout(600);
  console.log("YEARS", await page.locator(".start-years .start-chip").evaluateAll((all) => JSON.stringify(all.map((e) => [e.getBoundingClientRect().width, e.getBoundingClientRect().height, getComputedStyle(e).minHeight, getComputedStyle(e).scale]))), await page.locator(".start").evaluate((e) => [...e.attributes].map((a) => `${a.name}=${a.value}`).join(" ")));
  await page.waitForTimeout(1500);
  console.log("YEARS", await page.locator(".start-years .start-chip").evaluateAll((all) => JSON.stringify(all.map((e) => [e.getBoundingClientRect().width, e.getBoundingClientRect().height]))));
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
