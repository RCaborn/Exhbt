import { FULL } from "./fixtures/portfolio-pages";
import { expect, fresh, openEditor, test, typeIn, valueAt, waitReady } from "./portfolio-editor";

// A scratch look at one fault: words typed just before leaving, then Back, on a built copy. Never committed.
for (const [i, wait] of [0, 0, 150, 1500].entries())
  for (const to of ["account", "roadmap"] as const)
    test(`back probe ${i} ${to} after ${wait}ms`, async ({ page }) => {
      test.setTimeout(60_000);
      const f = fresh(FULL, `bp${to}${i}`);
      const t0 = Date.now();
      const log: string[] = [];
      const say = (s: string) => log.push(`${String(Date.now() - t0).padStart(6)} ${s}`);
      page.on("console", (m) => say(`console.${m.type()} ${m.text().slice(0, 300)}`));
      page.on("pageerror", (e) => say(`pageerror ${e.message.slice(0, 300)}`));
      const wanted = (u: string) => /\/(portfolio|account|roadmap)(\?|$)/.test(new URL(u).pathname + (new URL(u).search ? "?" : ""));
      page.on("request", (r) => {
        if (!wanted(r.url())) return;
        const h = r.headers();
        say(`> ${r.method()} ${new URL(r.url()).pathname}${new URL(r.url()).search} ${r.isNavigationRequest() ? "NAVIGATION " : ""}${h["next-action"] ? `ACTION ${h["next-action"].slice(0, 10)} ${/Bradford/.test(r.postData() ?? "") ? "with Bradford" : "without Bradford"}` : ""}${h["next-router-prefetch"] ? "prefetch" : ""}`);
      });
      page.on("response", async (r) => {
        if (!wanted(r.url())) return;
        const h = r.headers();
        const act = r.request().headers()["next-action"];
        const body = act ? (await r.text().catch((e) => `(no body: ${e.message})`)).slice(0, 400) : "";
        say(`< ${r.status()} ${r.request().method()} ${new URL(r.url()).pathname} ${h["content-type"] ?? ""} ${act ? `ACTION location=${h["location"] ?? ""} redirect=${h["x-action-redirect"] ?? ""} body=${JSON.stringify(body)}` : ""}`);
      });
      page.on("requestfailed", (r) => wanted(r.url()) && say(`! ${r.method()} ${new URL(r.url()).pathname} ${r.failure()?.errorText}`));
      try {
      await openEditor(page, f);
      expect((await page.request.get(`/${to}`)).status()).toBe(200);
      say(`---- open; location is ${await valueAt(page, "profile.location")}`);
      await typeIn(page, "profile.location", "Bradford");
      say("---- typed");
      if (wait) await page.waitForTimeout(wait);
      await page.getByRole("link", { name: to === "account" ? "Account" : "Roadmaps", exact: true }).first().click({ timeout: 15_000 });
      say("---- pressed");
      await page.waitForURL(new RegExp(`/${to}$`), { timeout: 15_000 });
      await expect(page.locator("[data-editor]")).toHaveCount(0);
      say("---- the editor has gone");
      await page.goBack();
      say("---- back");
      for (let i = 0; i < 12; i++) {
        const now = await page.evaluate(() => ({
          at: location.pathname,
          editor: document.querySelector("[data-editor]")?.getAttribute("data-editor") ?? null,
          stale: !!document.querySelector("[data-stale-data]"),
          kept: Object.keys(localStorage).filter((k) => /exhbt|portfolio|keep|unsaved/i.test(k)).map((k) => `${k}:${(localStorage.getItem(k) ?? "").includes("Bradford")}`),
          words: [...document.querySelectorAll("[role=alert],[role=status],[data-notice]")].map((e) => (e.textContent ?? "").trim().slice(0, 160)).filter(Boolean),
        }));
        say(`   ${JSON.stringify(now)}`);
        if (now.editor === "portfolio") break;
        await page.waitForTimeout(300);
      }
      await waitReady(page);
      say(`---- ready; location is ${await valueAt(page, "profile.location")}`);
      await page.waitForTimeout(2500);
      say(`---- 2.5s later; location is ${await valueAt(page, "profile.location")}`);
      await page.reload();
      await waitReady(page);
      say(`---- after a reload; location is ${await valueAt(page, "profile.location")}`);
      } finally {
        console.log(`#### ${to} ${wait}\n${log.join("\n")}\n####`);
      }
    });
