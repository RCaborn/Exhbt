import { BASE_LOOKS, fullFixture } from "./fixtures/portfolio-pages";
import { call, expect, fresh, lowContrast, openEditor, test } from "./portfolio-editor";
for (const look of BASE_LOOKS.filter((l) => l === "night" || l === "studio"))
  test(`${look}: what lies behind the words of Your links`, async ({ page }) => {
    test.slow();
    await openEditor(page, fresh(fullFixture("x", look, "max"), `ngt${look}`));
    await call(page, "open", "links");
    await expect(page.locator("[data-links-panel]")).toBeVisible();
    for (const ms of [0, 400, 1200]) {
      await page.waitForTimeout(ms);
      const chain = await page.locator("[data-links-panel] p, [data-links-panel] label, [data-links-panel] span").first().evaluate((el) => {
        const out: string[] = [];
        for (let at: Element | null = el; at; at = at.parentElement) {
          const s = getComputedStyle(at);
          if (at === el || s.backgroundColor !== "rgba(0, 0, 0, 0)" || at.matches("dialog, [popover]")) out.push(`${at.tagName}.${String(at.className).slice(0, 60)} ${s.backgroundColor} ${at.matches(":popover-open, :modal") ? "TOP" : ""}`);
        }
        return out.join(" <- ");
      });
      console.log(`[probe] ${look} +${ms} low ${JSON.stringify(await lowContrast(page, "[data-links-panel]"))}\n[probe]    ${chain}`);
    }
  });
