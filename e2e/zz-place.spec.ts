import { DRAFT_WITH_AI } from "./add-exhbt";
import { expect, test } from "./editor-test";
import { frame, freshName, waitReady } from "./page-editor";

for (let i = 0; i < 4; i++) {
  test(`probe ${i}`, async ({ page }) => {
    await page.goto(`/auth/dev?email=${freshName("zzplace")}@example.com&next=${encodeURIComponent(DRAFT_WITH_AI)}`);
    await expect(page.getByRole("heading", { level: 1, name: "Draft it from your files" })).toBeVisible();
    const res = await page.request.post("/api/exhbts/draft", { data: { text: "Final-year project on lunch queues. I timed the queue for two weeks, added a second till, and timed it again. Waits fell from 11 to 4 minutes.", notes: "stand-in: layout research" } });
    const { id } = (await res.json()) as { id: string };
    await page.goto(`/exhbts/${id}/edit`);
    await waitReady(page);
    const tools = frame(page, "flow").locator(":scope > .xe-tools"), t0 = Date.now(), seen: string[] = [];
    let last = "";
    while (Date.now() - t0 < 5000) {
      const now = await tools.evaluate((e) => {
        const f = e.parentElement!.getBoundingClientRect(), r = e.getBoundingClientRect();
        return JSON.stringify([e.getAttribute("data-place"), document.fonts.status, [...document.fonts].filter((x) => x.status === "loaded").length, Math.round(f.top), Math.round(f.height), Math.round(r.top), Math.round(r.width), (window as never as { __exhbtPlace: { placed: number } }).__exhbtPlace.placed]);
      });
      if (now !== last) seen.push(`${Date.now() - t0}ms ${now}`);
      last = now;
      await page.waitForTimeout(40);
    }
    console.log(`ZZ ${i}: ${seen.join("  ")}`);
  });
}
