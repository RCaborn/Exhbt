import { test } from "@playwright/test";
import { buildAhead } from "./helpers";

/* A probe, never committed: where a press on a choice lands while the start's sheet is still moving. */
const PHONE = { width: 390, height: 844 };
test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await request.get("/dev/start?switch=on", { maxRedirects: 0 });
  await buildAhead(request, ["/build", "/"]);
});
for (const how of ["forced at once", "forced at rest", "the card", "a tap at once", "a tap at rest", "three taps running"] as const)
  for (let n = 0; n < 6; n++)
    test(`${how}, go ${n}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.request.get("/dev/start?switch=on", { maxRedirects: 0 });
      await page.setViewportSize(PHONE);
      await page.addInitScript(() => {
        const w = window as unknown as { log: unknown[] };
        w.log = [];
        for (const kind of ["pointerdown", "pointerup", "touchstart", "mousedown", "mouseup", "click", "change"])
          document.addEventListener(
            kind,
            (e) => {
              const t = e.target as Element, s = document.querySelector(".start-sheet"), m = e as MouseEvent;
              w.log.push([kind, Math.round(performance.now()), `${t.tagName}.${String(t.getAttribute?.("class") ?? "").slice(0, 24)}`, (t.closest?.("[data-choice]") as HTMLElement | null)?.dataset.choice ?? "-", m.clientX === undefined ? "" : `${Math.round(m.clientX)},${Math.round(m.clientY)}`, s ? getComputedStyle(s).transform : "", document.getAnimations().filter((a) => a.playState === "running").length]);
            },
            true,
          );
      });
      await page.goto("/build");
      await page.locator(".start[data-ready]").waitFor({ state: "attached", timeout: 60_000 });
      await page.locator("#start-name").fill("Alex McNeil");
      await page.locator(".start-go").click();
      await page.getByRole("heading", { level: 1, name: "Where are you heading?", exact: true }).waitFor();
      const radio = page.getByRole("radio", { name: "Data", exact: true }), card = page.locator("[data-choice=heading-data]");
      await page.evaluate(() => (window as unknown as { log: unknown[] }).log.push(["HEADING SEEN", Math.round(performance.now()), getComputedStyle(document.querySelector(".start-sheet")!).transform, JSON.stringify(document.querySelector("[data-choice=heading-data]")!.getBoundingClientRect())]));
      let said = "ok";
      const no = (e: Error) => (said = e.message.split("\n")[0]!);
      if (/rest/.test(how)) await page.waitForTimeout(1500);
      if (/forced/.test(how)) await radio.check({ force: true }).catch(no);
      if (how === "the card") await card.click().catch(no);
      if (how === "a tap at once") await card.tap({ force: true }).catch(no);
      if (how === "a tap at rest") await card.tap().catch(no);
      if (how === "three taps running") for (let k = 0; k < 3; k++) await card.tap({ force: true }).catch(no);
      await page.waitForTimeout(700);
      const checked = await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement>("input[name=heading]")].filter((i) => i.checked).map((i) => i.value).join() || "nothing");
      const log = await page.evaluate(() => (window as unknown as { log: unknown[] }).log);
      console.log(`PRESS ${how} ${n} | ${said} | chosen: ${checked} | box now ${JSON.stringify(await card.boundingBox())} | ${JSON.stringify(log)}`);
    });
