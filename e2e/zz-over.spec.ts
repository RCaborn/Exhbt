import { test } from "@playwright/test";
import { stories } from "./fixtures/story";

test("what sticks out on paper", async ({ browser, request, baseURL }) => {
  const docs = await stories();
  for (const look of ["logbook", "mono", "plate"]) {
    const res = await request.post("/dev/portfolio-parity", { data: { username: `over-${look}`, plan: "max", look, person: { name: "Alex McNeil", headline: "Physics graduate" }, exhbts: Object.entries(docs).map(([key, doc]) => ({ key, slug: key, doc })) } });
    if (res.status() !== 200) throw new Error(await res.text());
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false, reducedMotion: "reduce", viewport: { width: 703, height: 1039 } });
    const page = await context.newPage();
    for (const slug of ["power", "card", "bare"]) {
      await page.goto(`/p/over-${look}/${slug}`);
      await page.evaluate(() => document.fonts.ready);
      await page.emulateMedia({ media: "print" });
      const out = await page.evaluate(() => {
        const over = document.documentElement.scrollWidth - innerWidth;
        const all = [...document.body.querySelectorAll("*")].map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ r }) => r.width > 0 && r.right > innerWidth + 0.2);
        return { over, wide: all.slice(-14).map(({ e, r }) => `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").slice(0, 40)} left ${r.left.toFixed(1)} right ${r.right.toFixed(1)} of ${innerWidth} "${(e.textContent ?? "").trim().slice(0, 40)}"`) };
      });
      console.log(`OVER ${look} ${slug}: ${JSON.stringify(out)}`);
    }
    await context.close();
  }
});
