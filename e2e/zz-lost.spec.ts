import { expect, test, type Page } from "@playwright/test";
import { go, heading, kept, open, PHONE, ready, switchOn } from "./start";

/* A probe, never to be committed: whether the answers are ever lost when the page is loaded again on a step that can't be stood on. */
test.beforeAll(({ request }) => ready(request));
test.use({ viewport: PHONE });
test.beforeEach(async ({ page }) => { test.setTimeout(120_000); await switchOn(page.context()); });

const seen = (page: Page) =>
  page.evaluate(() => ({ url: location.search, state: JSON.stringify(history.state)?.slice(0, 90), length: history.length, h1: document.querySelector("h1")?.textContent, name: document.querySelector<HTMLInputElement>("#start-name")?.value, kept: localStorage.getItem("exhbt-build-v1")?.slice(0, 260), here: sessionStorage.getItem("exhbt-build-here"), log: (window as unknown as { __log?: unknown[] }).__log }));

for (let i = 0; i < 40; i++)
  test(`lost ${i}`, async ({ page }) => {
    await page.addInitScript(() => {
      const log: unknown[] = ((window as unknown as { __log: unknown[] }).__log = []);
      const at = () => Math.round(performance.now());
      log.push(["begins", at(), location.search, localStorage.getItem("exhbt-build-v1")?.slice(0, 150) ?? null]);
      const put = Storage.prototype.setItem, out = Storage.prototype.removeItem;
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k === "exhbt-build-v1") log.push(["writes", at(), /"step":"[a-z]+"/.exec(v)?.[0]]);
        return put.call(this, k, v);
      };
      Storage.prototype.removeItem = function (k: string) {
        if (k === "exhbt-build-v1") log.push(["removes", at()]);
        return out.call(this, k);
      };
      addEventListener("popstate", () => log.push(["popstate", at(), location.search]));
      addEventListener("pagehide", () => log.push(["pagehide", at()]));
    });
    await open(page);
    await page.locator("#start-name").fill("Alex McNeil");
    await go(page).click();
    await expect(heading(page, "Where are you heading?")).toBeVisible();
    await page.locator("[data-choice=heading-data]").click();
    await expect(page.getByRole("radio", { name: "Data", exact: true })).toBeChecked();
    await go(page).click();
    await expect(heading(page, "What are you studying?")).toBeVisible();
    await page.locator("#start-subject").fill("Physics");
    await page.getByRole("button", { name: "Back" }).click();
    await expect(heading(page, "Where are you heading?")).toBeVisible();
    await page.goBack();
    await expect(page.locator("#start-name")).toHaveValue("Alex McNeil");
    await page.goForward();
    await page.goForward();
    await expect(page.locator("#start-subject")).toHaveValue("Physics");
    await expect.poll(async () => (await kept(page))?.state.step).toBe("studying");
    await page.reload();
    await expect(heading(page, "What are you studying?")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(heading(page, "Where are you heading?")).toBeVisible();
    const before = await seen(page);
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => location.assign("/build?step=link"))]);
    const ok = await expect(page).toHaveURL(/step=heading$/, { timeout: 6_000 }).then(() => true, () => false);
    const after = await seen(page);
    console.log(`LOST ${i} | ${ok ? "ok" : "WRONG"} | ${ok ? after.h1 : `before ${JSON.stringify(before)} | after ${JSON.stringify(after)}`}`);
    expect(ok).toBe(true);
  });
