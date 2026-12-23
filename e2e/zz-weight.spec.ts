import { join } from "node:path";
import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { cleanStart, newStart, startReducer, whoOf, type StartAction } from "../lib/start/state";
import { uniqueEmail } from "./helpers";
import { openOn, uniqueLink } from "./start";

type Js = { url: string; at: number; sent: number; whole: number };
async function hear(cdp: CDPSession) {
  await cdp.send("Network.enable");
  const js = new Map<string, Js>();
  const kinds: Record<string, number> = {};
  cdp.on("Network.requestWillBeSent", (e) => { if (e.type === "Script") js.set(e.requestId, { url: e.request.url.replace(/.*\/_next\//, ""), at: e.timestamp, sent: 0, whole: 0 }); });
  cdp.on("Network.dataReceived", (e) => { const j = js.get(e.requestId); if (j) j.whole += e.dataLength; });
  cdp.on("Network.loadingFinished", (e) => { const j = js.get(e.requestId); if (j) j.sent = e.encodedDataLength; else kinds.other = (kinds.other ?? 0) + e.encodedDataLength; });
  return { js, kinds };
}
const slow = async (cdp: CDPSession) => {
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6e6 / 8), uploadThroughput: (750e3 / 8) });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
};
const sum = (l: Js[]) => `${l.length} files, ${Math.round(l.reduce((n, j) => n + j.sent, 0) / 1024)} KB sent, ${Math.round(l.reduce((n, j) => n + j.whole, 0) / 1024)} KB unpacked`;
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

for (const path of ["/build", "/login", "/login/new"]) {
  test(`scripts of ${path}`, async ({ page, context }) => {
    test.setTimeout(180_000);
    await context.request.get("/dev/start?switch=on", { maxRedirects: 0 });
    await page.goto(path); await page.waitForTimeout(3000); // the server has made it once
    const p = await context.newPage();
    const cdp = await context.newCDPSession(p);
    const { js } = await hear(cdp);
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await p.goto(path);
    if (path === "/build") await expect(p.locator(".start[data-ready]")).toBeAttached();
    const at = [...js.values()].length;
    await p.waitForTimeout(6000);
    const all = [...js.values()];
    console.log(`WEIGHT ${path}: by ready ${at} files; in all ${sum(all)}`);
    for (const j of all.sort((a, b) => b.whole - a.whole).slice(0, 26)) console.log(`   ${Math.round(j.sent / 1024)}/${Math.round(j.whole / 1024)} KB ${j.url.slice(0, 120)}`);
  });
}
for (const path of ["/build", "/login/new"]) for (let go = 1; go <= 3; go++)
  test(`a slow phone opens ${path}, go ${go}`, async ({ page, context }) => {
    test.setTimeout(180_000);
    await context.request.get("/dev/start?switch=on", { maxRedirects: 0 });
    await page.goto(path); await page.waitForTimeout(1500); await page.close();
    const p = await context.newPage(); const cdp = await context.newCDPSession(p);
    await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true }); await slow(cdp);
    await p.addInitScript(() => {
      const w = window as unknown as { L: number[][]; K: number[]; R: number };
      w.L = []; w.K = []; w.R = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => w.L.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => e.name === "keydown" && w.K.push(Math.round(e.duration)))).observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
      const see = () => { if (!w.R && document.querySelector(".start[data-ready]")) w.R = Math.round(performance.now()); else requestAnimationFrame(see); };
      requestAnimationFrame(see);
    });
    void p.goto(path, { waitUntil: "commit" });
    const box = p.locator(path === "/build" ? "#start-name" : "input[name=email]");
    await box.waitFor({ state: "visible", timeout: 60_000 });
    const seen = await p.evaluate(() => Math.round(performance.now()));
    await box.focus();
    const words = "Alexandra McNeil of Leeds and then some more letters";
    for (const c of words) { await p.keyboard.type(c); await p.waitForTimeout(110); }
    await p.waitForTimeout(1500);
    const r = await p.evaluate(() => { const w = window as unknown as { L: number[][]; K: number[]; R: number }; return { L: w.L, K: w.K, R: w.R, fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0), v: document.querySelector("input")?.value }; });
    console.log(`SLOW ${path} ${go}: first paint ${r.fcp} | box there ${seen} | ready ${r.R} | worst key ${Math.max(0, ...r.K)} | keys over 100ms ${r.K.filter((k) => k > 100).join()} | long tasks ${JSON.stringify(r.L)} | typed ${r.v?.length}`);
  });

for (const [cpu, w, h] of [[4, 390, 844], [1, 1280, 800]] as const)
  test(`the build's frames, processor slowed ${cpu} times`, async ({ page, context }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: w, height: h });
    await context.request.get("/dev/start?switch=on", { maxRedirects: 0 });
    await context.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("weight"))}&next=/account`, { maxRedirects: 0 });
    const did: StartAction[] = [{ do: "name", name: "Alex McNeil" }, { do: "next", now: new Date() }, { do: "heading", heading: "data" }, { do: "next", now: new Date() }, { do: "not-studying" }];
    await page.route("**/api/exhbts/draft", async (route) => { const b = route.request().postDataJSON() as { text?: string }; if (b.text === undefined) return route.continue(); await route.continue({ postData: JSON.stringify({ ...b, notes: "stand-in: slow" }) }); });
    await openOn(page, cleanStart(did.reduce(startReducer, newStart(whoOf(null), crypto.randomUUID())))!);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
    await page.locator("input[data-pick=file]").setInputFiles(join(__dirname, "fixtures", "report-with-chart.pdf"));
    await expect(page.locator(".start-file").first()).toHaveAttribute("data-status", "ready", { timeout: 60_000 });
    await page.locator(".start-go").click();
    await page.locator("#start-link").fill(uniqueLink("w"));
    await expect(page.locator("#start-link-said")).toContainText(/Nobody has it|Carry on/, { timeout: 30_000 });
    await page.evaluate(() => {
      const w = window as unknown as { F: number[][]; S: string[]; t0: number };
      w.F = []; w.S = []; w.t0 = performance.now(); let was = w.t0;
      const f = (t: number) => { if (t - was > 34) w.F.push([Math.round(was - w.t0), Math.round(t - was)]); was = t; requestAnimationFrame(f); };
      requestAnimationFrame(f);
      type Loaf = PerformanceEntry & { blockingDuration: number; styleAndLayoutStart: number; renderStart: number; scripts: { duration: number; invoker: string; sourceURL: string; sourceFunctionName: string; forcedStyleAndLayoutDuration: number }[] };
      new PerformanceObserver((l) => (l.getEntries() as Loaf[]).forEach((e) => w.S.push(`${Math.round(e.startTime - w.t0)}+${Math.round(e.duration)} (style ${Math.round(e.startTime + e.duration - e.styleAndLayoutStart)}) ${e.scripts.map((s) => `${Math.round(s.duration)}ms ${s.invoker.slice(-50)} ${s.sourceURL.split("/").pop()?.slice(0, 40)}:${s.sourceFunctionName} layout ${Math.round(s.forcedStyleAndLayoutDuration)}`).join(" & ")}`))).observe({ type: "long-animation-frame", buffered: false } as PerformanceObserverInit);
      const lines = new Set<string>();
      setInterval(() => { const n = document.querySelector(".start-now")?.textContent ?? document.querySelector("#start-q")?.textContent ?? ""; if (!lines.has(n)) { lines.add(n); w.S.push(`--- ${Math.round(performance.now() - w.t0)} ${n}`); } }, 30);
    });
    await page.locator(".start-go").click();
    await expect(page.getByRole("heading", { name: /^Here/ })).toBeVisible({ timeout: 120_000 });
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => { const w = window as unknown as { F: number[][]; S: string[]; t0: number }; return { F: w.F, S: w.S, all: Math.round(performance.now() - w.t0) }; });
    console.log(`BUILD x${cpu}: ${r.all}ms | late frames ${r.F.length}, over 100ms ${r.F.filter((f) => f[1]! > 100).length}, worst ${Math.max(0, ...r.F.map((f) => f[1]!))} | ${JSON.stringify(r.F)}`);
    for (const l of r.S) console.log("   " + l.slice(0, 420));
  });
