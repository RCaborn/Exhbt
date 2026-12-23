import { expect, test } from "@playwright/test";
import { FULL } from "./fixtures/portfolio-pages";
import { fresh, seed, setKind, signIn } from "./portfolio-editor";

// Scratch: how far the page jumps while it loads, and what moved. Never committed.
type Shift = { v: number; at: number; what: string[] };
const WATCH = () => {
  const w = window as unknown as { __shifts: Shift[]; __fonts: string[] };
  w.__shifts = [];
  w.__fonts = [];
  const say = (n: Node | null) => {
    const e = n?.nodeType === 1 ? (n as Element) : n?.parentElement;
    return e ? `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""} "${(e.textContent ?? "").trim().slice(0, 28)}"` : "?";
  };
  new PerformanceObserver((l) => {
    for (const e of l.getEntries() as unknown as { value: number; startTime: number; hadRecentInput: boolean; sources: { node: Node | null; previousRect: DOMRect; currentRect: DOMRect }[] }[])
      if (!e.hadRecentInput)
        w.__shifts.push({ v: e.value, at: Math.round(e.startTime), what: e.sources.slice(0, 4).map((s) => `${say(s.node)} y ${Math.round(s.previousRect.y)}>${Math.round(s.currentRect.y)} h ${Math.round(s.previousRect.height)}>${Math.round(s.currentRect.height)}`) });
  }).observe({ type: "layout-shift", buffered: true });
  document.addEventListener("DOMContentLoaded", () => document.fonts.addEventListener("loadingdone", (e) => w.__fonts.push(`${Math.round(performance.now())} ${(e as FontFaceSetLoadEvent).fontfaces.map((f) => `${f.family} ${f.weight}`).join(", ")}`)));
};

for (const [size, vw, vh, ratio] of [["laptop", 1440, 900, 1], ["phone", 390, 844, 3]] as const)
  for (const [net, kbps, rtt] of [["slow4g", 1600, 150], ["wifi", 20000, 40]] as const)
    test(`jump ${size} ${net}`, async ({ browser }) => {
      test.setTimeout(600_000);
      const make = async () => {
        const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: ratio });
        const page = await ctx.newPage();
        return { ctx, page };
      };
      const first = await make();
      const f = fresh(FULL, "cls");
      await seed(first.page, f);
      await setKind(first.page, "page");
      await signIn(first.page, f.username);
      const name = f.username;
      const state = await first.ctx.storageState();
      await first.ctx.close();
      for (const go of [1, 2, 3]) for (const path of ["/", "/pricing", "/demo", "/demo/power-demand", "/what-is-an-exhbt", "/login", "/roadmap/new", `/p/${name}`, "/portfolio"]) {
        const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: ratio, storageState: state });
        const page = await ctx.newPage();
        const cdp = await ctx.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
        await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: rtt, downloadThroughput: (kbps * 1000) / 8, uploadThroughput: (kbps * 1000) / 8 });
        await page.addInitScript(WATCH);
        await page.goto(path, { waitUntil: "load", timeout: 90_000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1500);
        const got = await page.evaluate(() => {
          const w = window as unknown as { __shifts: Shift[]; __fonts: string[] };
          const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
          return { shifts: w.__shifts, fonts: w.__fonts, fcp: Math.round(fcp) };
        });
        const total = got.shifts.reduce((a, s) => a + s.v, 0);
        console.log(`CLS ${size} ${net} ${path.replace(name, "x")} go ${go} total ${total.toFixed(4)} fcp ${got.fcp} fonts ${JSON.stringify(got.fonts)}`);
        for (const s of got.shifts.filter((x) => x.v > 0.0005).slice(0, 6)) console.log(`    ${s.v.toFixed(4)} at ${s.at}: ${s.what.join(" | ")}`);
        await ctx.close();
      }
      expect(true).toBe(true);
    });
