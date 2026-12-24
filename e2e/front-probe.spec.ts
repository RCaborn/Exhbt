import { test } from "@playwright/test";
test("probe", async ({ page }) => {
  const of = async (path: string) => {
    const html = await (await page.request.get(path)).text();
    return new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]!));
  };
  await page.request.get("/dev/home?switch=off", { maxRedirects: 0 });
  const today = await of("/start");
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  const now = await of("/start"), what = await of("/what-is-an-exhbt");
  for (const [n, l] of [["today", today], ["now", now], ["what", what]] as const)
    for (const src of l) {
      const js = await (await page.request.get(src)).text();
      console.log("PROBE", n, js.length, src, js.length < 9000 ? js : "");
    }
});
