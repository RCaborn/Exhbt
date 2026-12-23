import { expect, test, type Page } from "@playwright/test";
import { answersWith, openOn, ready, switchOn, uniqueLink } from "./start";
test.beforeAll(async ({ request }) => { test.setTimeout(180_000); await ready(request); });
async function watch(page: Page, tag: string) {
  page.on("framenavigated", (f) => console.log("GG", tag, "nav", f.url()));
  page.on("response", (r) => /auth\/google|\/build(\?|$)|\/login/.test(r.url()) && console.log("GG", tag, "res", r.status(), r.request().method(), r.url(), r.headers()["location"] ?? ""));
  page.on("console", (m) => m.text().startsWith("GG") && console.log(tag, m.text()));
  await page.addInitScript(() => {
    console.log("GG start", location.href, performance.navigation?.type);
    addEventListener("pagehide", () => console.log("GG pagehide", Math.round(performance.now()))); const sub = HTMLFormElement.prototype.submit; HTMLFormElement.prototype.submit = function () { console.log("GG submit", Math.round(performance.now())); sub.call(this); }; const rs = history.replaceState.bind(history); history.replaceState = (...a) => { console.log("GG replace", String(a[2]), Math.round(performance.now())); return rs(...(a as [unknown, string, string])); };
    let was = "";
    const see = () => { const t = document.querySelector("#start-problem")?.textContent ?? "none"; if (t !== was) { was = t; console.log("GG problem", JSON.stringify(t), Math.round(performance.now()), location.href); } };
    setInterval(see, 5);
  });
}

for (const how of ["at once", "at once again", "a replaceState just after", "settled"] as const) test(how, async ({ page }) => {
  test.setTimeout(120_000);
  await switchOn(page.context());
  await page.route(/\/build(\?|$)/, async (route) => { if (route.request().method() !== "GET") return route.fallback(); const res = await route.fetch(); await route.fulfill({ response: res, body: (await res.text()).replaceAll('\\"google\\":false', '\\"google\\":true') }); });
  await page.route("**/auth/google", (r) => r.continue());
  await watch(page, how);
  await openOn(page, answersWith(uniqueLink("gg")));
  if (!how.startsWith("at once")) await page.waitForTimeout(2500);
  if (how.startsWith("a replace")) await page.evaluate(() => { const sub = HTMLFormElement.prototype.submit; HTMLFormElement.prototype.submit = function () { sub.call(this); setTimeout(() => history.replaceState(history.state, "", location.href), 0); }; });
  await page.getByRole("button", { name: "Continue with Google" }).click(); await page.waitForTimeout(8000);
  console.log(how, "GG ends", page.url(), JSON.stringify(await page.locator("#start-problem").textContent()), await page.locator(".start-google").count(), await page.evaluate(() => document.querySelector(".start-google")?.outerHTML.slice(0, 200)));
});
