import { expect, test, type Page } from "@playwright/test";
import { answersWith, openOn, ready, switchOn, uniqueLink } from "./start";
test.beforeAll(async ({ request }) => { test.setTimeout(180_000); await ready(request); });
async function watch(page: Page, tag: string) {
  page.on("framenavigated", (f) => console.log("GG", tag, "nav", f.url()));
  page.on("response", (r) => /auth\/google|\/build(\?|$)|\/login/.test(r.url()) && console.log("GG", tag, "res", r.status(), r.request().method(), r.url(), r.headers()["location"] ?? ""));
  page.on("console", (m) => m.text().startsWith("GG") && console.log(tag, m.text()));
  await page.addInitScript(() => {
    console.log("GG start", location.href, performance.navigation?.type);
    const rs = history.replaceState.bind(history); history.replaceState = (...a) => { console.log("GG replace", String(a[2]), Math.round(performance.now())); return rs(...(a as [unknown, string, string])); };
    let was = "";
    const see = () => { const t = document.querySelector("#start-problem")?.textContent ?? "none"; if (t !== was) { was = t; console.log("GG problem", JSON.stringify(t), Math.round(performance.now()), location.href); } };
    setInterval(see, 5);
  });
}
test("google", async ({ page }) => {
  test.setTimeout(120_000);
  await switchOn(page.context());
  await openOn(page, answersWith(uniqueLink("gg")));
  await watch(page, "goto");
  await page.goto("/build?step=make&error=google"); await page.waitForTimeout(5000);
  console.log("GG ---- posted, no routes");
  await page.evaluate(() => { const f = Object.assign(document.createElement("form"), { method: "post", action: "/auth/google" }); f.append(Object.assign(document.createElement("input"), { name: "next", value: "/build?step=make" })); document.body.append(f); f.submit(); });
  await page.waitForTimeout(6000);
  console.log("GG ---- with the routes");
  await page.route(/\/build(\?|$)/, async (route) => { console.log("GG routed", route.request().method(), route.request().url()); if (route.request().method() !== "GET") return route.fallback(); const res = await route.fetch(); await route.fulfill({ response: res, body: (await res.text()).replaceAll('\\"google\\":false', '\\"google\\":true') }); });
  await page.route("**/auth/google", (r) => r.continue());
  await page.goto("/build"); await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Continue with Google" }).click(); await page.waitForTimeout(8000);
  expect(1).toBe(1);
});
