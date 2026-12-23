import { FULL } from "./fixtures/portfolio-pages";
import { expect, fresh, openEditor, test, typeIn, valueAt, waitReady } from "./portfolio-editor";

// A scratch look: what someone whose last change never landed is shown when they come back. Never committed.
test("kept probe", async ({ page }) => {
  const f = fresh(FULL, "keptprobe");
  await openEditor(page, f);
  expect((await page.request.get("/account")).status()).toBe(200);
  const tell = async (when: string) => {
    await page.waitForTimeout(1500);
    console.log(`KEPT ${when}: ${JSON.stringify({ location: await valueAt(page, "profile.location"), offer: await page.locator("[data-kept-offer]").allInnerTexts() })}`);
  };
  const leave = async () => {
    await page.getByRole("link", { name: "Account", exact: true }).first().click();
    await page.waitForURL(/\/account$/);
    await expect(page.locator("[data-editor]")).toHaveCount(0);
  };
  await typeIn(page, "profile.location", "Bradford");
  await leave();
  await page.goBack();
  await waitReady(page);
  await tell("after Back");
  await page.reload();
  await waitReady(page);
  await tell("after a reload");
  await leave();
  await page.getByRole("link", { name: "Your portfolio", exact: true }).first().click();
  await waitReady(page);
  await tell("after the header's link");
  await page.getByRole("button", { name: "Put back your last changes" }).click({ timeout: 10_000 });
  await tell("put back");
  await page.waitForTimeout(2500);
  await page.reload();
  await waitReady(page);
  await tell("put back, then a reload");
});
