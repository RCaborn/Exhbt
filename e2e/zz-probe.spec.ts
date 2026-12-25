import { test } from "@playwright/test";
test("probe", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.get("/dev/home?planets=on");
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const names = () => page.evaluate(() => performance.getEntriesByType("resource").filter((e) => /\.js/.test(e.name)).map((e) => e.name.split("/").at(-1)!));
  const a = await names();
  await page.waitForTimeout(4000);
  const b = await names();
  console.log("PROBE", info.project.name, "late", b.filter((n) => !a.includes(n)).join(","));
  console.log("PROBE", info.project.name, await page.evaluate(() => JSON.stringify([...document.querySelectorAll("body > *, .front-bar, .front-main > *, .front-first > *, .front-first *:not(svg *):not(table *)")].slice(0, 90).filter((e) => e.getBoundingClientRect().height).map((e) => { const r = e.getBoundingClientRect(); return [e.tagName + "." + (typeof e.className === "string" ? e.className.slice(0, 28) : ""), Math.round(r.top), Math.round(r.bottom), getComputedStyle(e).fontSize]; }))));
});
