import { test } from "@playwright/test";
for (const clock of [false, true]) test(`what a moved mouse says, clock ${clock}`, async ({ page }) => {
  if (clock) await page.clock.install();
  await page.goto("/legal/cookies");
  await page.evaluate(() => {
    const w = window as unknown as { zz: string[] }; w.zz = [];
    for (const t of ["pointermove", "mousemove"]) addEventListener(t, (e) => { const m = e as PointerEvent; w.zz.push(`${t} trusted ${m.isTrusted} client ${m.clientX},${m.clientY} screen ${m.screenX},${m.screenY} moved ${m.movementX},${m.movementY} win ${window.screenX},${window.screenY}`); }, true);
  });
  const read = async (n: string) => { await page.waitForTimeout(clock ? 0 : 300); await new Promise((r) => setTimeout(r, 300)); console.log("ZZ", clock, n, JSON.stringify(await page.evaluate(() => { const w = window as unknown as { zz: string[] }; const o = w.zz; w.zz = []; return o; }))); };
  await page.mouse.move(200, 200); await page.mouse.move(260, 240); await read("two at once");
  await page.mouse.move(300, 300); await new Promise((r) => setTimeout(r, 200)); await page.mouse.move(360, 340); await read("two with a wait");
  await page.mouse.move(500, 400, { steps: 6 }); await read("six steps");
});
