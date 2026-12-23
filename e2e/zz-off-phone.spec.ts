import { devices, type Page } from "@playwright/test";
import { FULL } from "./fixtures/portfolio-pages";
import { fresh, openEditor, READY, settle, test, waitReady } from "./portfolio-editor";

// Throwaway (break-off): the note about the new names on a phone, with everything the bar opens. Prints, with pictures as text; asserts nothing.
const say = (s: string) => console.log(s.split("\n").map((l) => `ZZ| ${l}`).join("\n"));
const note = (page: Page) => page.locator(".astryx-toast").filter({ hasText: "Your whole page is now called your exhbt." });
const shot = async (page: Page, name: string) => { const b = (await page.screenshot({ type: "jpeg", quality: 38, scale: "css" })).toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`ZZP|${name}|${i / 6000}|${b.slice(i, i + 6000)}`); };
/** Controls whose middle is under the note, and whether they can be scrolled clear of it. */
const covered = (page: Page) => page.evaluate(() => {
  const t = [...document.querySelectorAll<HTMLElement>(".astryx-toast")].filter((e) => e.getClientRects().length); if (!t.length) return "no note";
  const out: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>("a[href],button,input,select,textarea,[role=button],[role=menuitem],[role=radio],[role=switch],[role=tab]")) {
    if (t.some((x) => x.contains(el)) || el.closest("[inert]")) continue; const r = el.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (!hit || !t.some((x) => x.contains(hit))) continue;
    let held = false; for (let p: HTMLElement | null = el; p; p = p.parentElement) if (getComputedStyle(p).position === "fixed" || p.matches("dialog[open],[popover]:popover-open")) held = true;
    let box: HTMLElement | null = el.parentElement; while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight + 1)) box = box.parentElement;
    const inBox = box && box !== document.scrollingElement && box !== document.body ? box.scrollHeight - box.clientHeight - box.scrollTop : 0;
    const pageLeft = document.scrollingElement!.scrollHeight - innerHeight - scrollY;
    out.push(`"${(el.getAttribute("aria-label") ?? el.textContent ?? el.id).trim().slice(0, 40)}" ${Math.round(r.top)}-${Math.round(r.bottom)}${held ? ` IN A SHEET, ${Math.round(inBox)}px of it left to scroll` : `, page has ${Math.round(pageLeft)}px left`}`);
  }
  const b = t.map((x) => { const r = x.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; }).join(" + ");
  return `note at ${b} in ${innerWidth}x${innerHeight}; under it ${out.length}: ${out.join(" ;; ")}`;
});

for (const [name, w, h] of [["phone", 390, 664], ["small", 360, 640]] as const)
  test(`a ${name}`, async ({ browser, baseURL, browserName }) => {
    test.setTimeout(500_000);
    const ctx = await browser.newContext({ ...devices[browserName === "webkit" ? "iPhone 14" : "Pixel 7"], defaultBrowserType: undefined, deviceScaleFactor: 1, viewport: { width: w, height: h }, screen: { width: w, height: h }, baseURL } as Parameters<typeof browser.newContext>[0]);
    const page = await ctx.newPage(); const at = `${browserName} ${name}`; const id = `${browserName}-${name}`;
    const go = async () => { await page.goto("/portfolio?names=old"); await waitReady(page); await settle(page); await note(page).waitFor(); };
    await openEditor(page, fresh(FULL, `zz${name}`)); await go();
    say(`${at} top: ${await covered(page)}`); await shot(page, `${id}-top`);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(700);
    say(`${at} end of the page: ${await covered(page)}`); await shot(page, `${id}-end`);
    const bar = () => page.locator(`${READY} [data-bar] button`).locator("visible=true");
    const n = await bar().count();
    for (let i = 0; i < n; i++) {
      await go(); const b = bar().nth(i); const what = (await b.getAttribute("aria-label")) ?? (await b.innerText()); if (await b.isDisabled()) continue;
      const pages = new Set(await page.locator("button").locator("visible=true").evaluateAll((bs) => bs.map((x) => x.getAttribute("aria-label") ?? x.textContent ?? "")));
      await b.tap({ timeout: 5000 }).catch((e) => say(`${at} bar "${what}" COULD NOT PRESS ${String(e).slice(0, 200)}`)); await page.waitForTimeout(1200);
      say(`${at} bar "${what}": ${await covered(page)}`); await shot(page, `${id}-bar${i}`);
      // What the sheet it opened holds, pressed one by one with the note still up.
      const inSheet = page.locator("dialog[open] button, dialog[open] a[href], [role=dialog] button, [role=menu] [role=menuitem], [popover]:popover-open button").locator("visible=true");
      const names = [...new Set((await inSheet.evaluateAll((bs) => bs.filter((x) => !x.closest(".astryx-toast")).map((x) => (x.getAttribute("aria-label") ?? x.textContent ?? "").trim()))).filter((s) => s && !pages.has(s) || /look|reorder|guide|visitor|link|address|team|aim|photo/i.test(s)))].slice(0, 14);
      say(`${at} "${what}" holds: ${names.join(" | ")}`);
      for (const [k, label] of names.entries()) {
        if (/close|done|log out|delete|dismiss/i.test(label)) continue;
        await go(); await bar().nth(i).tap(); await page.waitForTimeout(900);
        const item = inSheet.filter({ hasNot: page.locator(".astryx-toast") }).and(page.locator(`button, a, [role=menuitem]`)).filter({ hasText: label.slice(0, 40) }).first();
        if (!(await item.count())) { say(`${at} "${what}" > "${label}": not found by its words`); continue; }
        const said = await item.tap({ timeout: 3500 }).then(() => "", (e) => ` CAN'T BE PRESSED: ${String(e).match(/<[^>]*>[^\n]*intercepts pointer events|Timeout[^\n]*/)?.[0]?.slice(0, 160)}`);
        await page.waitForTimeout(1300);
        const where = new URL(page.url()).pathname; say(`${at} "${what}" > "${label}"${said}${where === "/portfolio" ? "" : ` went to ${where}`}: ${where === "/portfolio" ? await covered(page) : ""}`); await shot(page, `${id}-bar${i}-${k}`);
      }
    }
    // One of a section's own actions, with the Undo that follows it.
    await go(); const more = page.locator(`${READY} [data-section-frame]`).locator(":scope > [data-pe-tools] button").first();
    await more.scrollIntoViewIfNeeded(); await more.tap({ timeout: 5000 }).catch((e) => say(`${at} section's button COULD NOT PRESS ${String(e).slice(0, 160)}`)); await page.waitForTimeout(1200);
    say(`${at} section's sheet: ${await covered(page)}`); await shot(page, `${id}-section`);
    const act = page.locator("dialog[open] button, [role=dialog] button").locator("visible=true").filter({ hasText: /hide|take .* off|move down/i }).first();
    if (await act.count()) { const words = await act.innerText(); const said = await act.tap({ timeout: 3500 }).then(() => "", () => " CAN'T BE PRESSED"); await page.waitForTimeout(1200); say(`${at} section's "${words}"${said}: ${await covered(page)}`); await shot(page, `${id}-undo`); }
    // Swiped away, as a phone does it, and whether that is kept.
    await go(); const box = (await note(page).boundingBox())!;
    if (browserName === "chromium") { const c = await ctx.newCDPSession(page); const y = box.y + box.height / 2; await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + 60, y }] }); for (let d = 0; d <= 260; d += 20) { await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: box.x + 60 + d, y }] }); await page.waitForTimeout(16); } await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(900); say(`${at} swiped: ${(await note(page).count()) ? "still there" : "gone"}; kept: ${(await ctx.cookies()).some((x) => x.name === "exhbt_names_told")}`); }
    await ctx.close();
  });
