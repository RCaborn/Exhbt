import { test } from "@playwright/test";
for (const first of [true, false]) test(`probe ${first}`, async ({ page }) => {
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  if (first) await page.emulateMedia({ media: "print" });
  await page.goto("/pricing");
  if (!first) { await page.waitForTimeout(1500); await page.emulateMedia({ media: "print" }); }
  await page.waitForTimeout(1500);
  const say = (w: string) => page.evaluate((w) => w + JSON.stringify([...document.querySelectorAll(".front-qs details")].map((d) => { const p = d.querySelector("summary")!.nextElementSibling as HTMLElement; const c = getComputedStyle(d, "::details-content"); return { h: p.getBoundingClientRect().height, dh: d.getBoundingClientRect().height, see: p.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }), plain: p.checkVisibility(), cv: c.contentVisibility, disp: c.display, height: c.height }; })), w);
  const out = [await say("now ")];
  await page.addStyleTag({ content: "@media print{details::details-content{content-visibility:visible}}" }); out.push(await say("unlayered "));
  await page.addStyleTag({ content: "@media print{.front-qs details::details-content{content-visibility:visible!important;display:block!important}}" }); out.push(await say("important "));
  console.log(`PROBE4 first=${first}\n` + out.join("\n"));
});
