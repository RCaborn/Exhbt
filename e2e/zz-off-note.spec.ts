import { devices, type Page } from "@playwright/test";
import { FULL } from "./fixtures/portfolio-pages";
import { fresh, openEditor, settle, test, waitReady, READY } from "./portfolio-editor";

// Throwaway (break-off): the note about the new names, on a phone and a computer. Prints; asserts nothing.
const say = (s: string) => console.log(s.split("\n").map((l) => `ZZ| ${l}`).join("\n"));
const OUT = process.env.ZZ_SHOTS;
const shot = async (page: Page, name: string) => { if (OUT) await page.screenshot({ path: `${OUT}/${name}.png` }).catch(() => undefined); };
const note = (page: Page) => page.locator(".astryx-toast").filter({ hasText: "Your whole page is now called your exhbt." });

/** Every control in view whose middle a press would not reach because a toast is over it. */
const covered = (page: Page) =>
  page.evaluate(() => {
    const t = [...document.querySelectorAll(".astryx-toast")].map((el) => { const r = el.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; });
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("button, a[href], input, textarea, select, [role=button], [role=menuitem], [role=option], [role=radio], [role=switch], [contenteditable=true]")) {
      if (el.closest(".astryx-toast")) continue;
      const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2]; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      const top = document.elementFromPoint(x, y); if (!top?.closest(".astryx-toast")) continue;
      let fixed = false; for (let p: HTMLElement | null = el; p; p = p.parentElement) if (["fixed", "sticky"].includes(getComputedStyle(p).position) || p.tagName === "DIALOG") { fixed = true; break; }
      out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 50)}" at ${Math.round(x)},${Math.round(y)}${fixed ? " FIXED" : ""}`);
    }
    return `toasts ${t.join(" & ") || "none"} in ${innerWidth}x${innerHeight}; covered ${out.length}: ${out.join(" ;; ")}`;
  });

test("a computer: what it covers, and Back", async ({ page, context }) => {
  test.setTimeout(400_000);
  await openEditor(page, fresh(FULL, "zznote"));
  await page.goto("/portfolio?names=old"); await waitReady(page); await settle(page);
  await note(page).waitFor();
  say(`computer top: ${await covered(page)}`); await shot(page, "computer-top");
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(500);
  say(`computer foot: ${await covered(page)}`); await shot(page, "computer-foot");
  await page.evaluate(() => scrollTo(0, 0));
  // Keyboard and the screen reader's words.
  say(`live regions: ${await page.evaluate(() => [...document.querySelectorAll("[aria-live],[role=status],[role=alert]")].map((e) => `${e.getAttribute("role") ?? ""}/${e.getAttribute("aria-live") ?? ""}:${(e.textContent ?? "").trim().slice(0, 130)}`).filter((s) => !s.endsWith(":")).join(" || "))}`);
  await page.keyboard.press("F6");
  say(`F6 goes to: ${await page.evaluate(() => `${document.activeElement?.tagName} "${document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent}"`)}`);
  await page.keyboard.press("Escape"); say(`after Escape the note is ${(await note(page).count()) ? "still there" : "gone"}`);
  // Left open: leave by a link, and Back.
  const link = page.locator('header a[href="/exhbts"], nav a[href="/exhbts"], a[href="/exhbts"]').first();
  say(`a link to the projects: ${await link.count()}`);
  // Closed, then leave by the site's own link and press Back.
  await note(page).getByRole("button").click(); await note(page).waitFor({ state: "detached" });
  say(`cookie kept: ${(await context.cookies()).some((c) => c.name === "exhbt_names_told")}`);
  const links = await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>("a[href^='/']")].filter((a) => a.getClientRects().length && !a.closest("[inert]") && !a.target).map((a) => a.getAttribute("href")!));
  say(`links on the page: ${[...new Set(links)].slice(0, 25).join(" ")}`);
  for (const href of ["/account", "/exhbts", "/exhbts/new", "/roadmap", "/roadmap/new"].filter((h) => links.includes(h)).slice(0, 2)) {
    await page.evaluate(() => ((window as unknown as { __same: number }).__same = 1));
    await page.locator(`a[href="${href}"]`).locator("visible=true").first().click();
    await page.waitForURL(`**${href}`); await page.waitForTimeout(1500);
    const same = await page.evaluate(() => (window as unknown as { __same?: number }).__same === 1);
    await page.goBack(); await waitReady(page); await settle(page); await page.waitForTimeout(1200);
    say(`closed, then ${href} (${same ? "no reload" : "a full load"}) and Back: the note is ${(await note(page).count()) ? "BACK" : "not there"}`); await shot(page, `back${href.replaceAll("/", "-")}`);
    if (await note(page).count()) { await note(page).getByRole("button").click(); await note(page).waitFor({ state: "detached" }); }
  }
});

for (const [name, w, h] of [["phone", 390, 664], ["small", 360, 640]] as const)
  test(`a ${name}: what it covers`, async ({ browser, baseURL }) => {
    test.setTimeout(400_000);
    const ctx = await browser.newContext({ ...devices["Pixel 7"], viewport: { width: w, height: h }, screen: { width: w, height: h }, baseURL });
    const page = await ctx.newPage();
    await openEditor(page, fresh(FULL, `zz${name}`));
    await page.goto("/portfolio?names=old"); await waitReady(page); await settle(page); await note(page).waitFor();
    say(`${name} top: ${await covered(page)}`); await shot(page, `${name}-top`);
    await page.evaluate(() => scrollTo(0, 500)); await page.waitForTimeout(400);
    say(`${name} mid: ${await covered(page)}`); await shot(page, `${name}-mid`);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(500);
    say(`${name} foot: ${await covered(page)}`); await shot(page, `${name}-foot`);
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
    // Every button of the bar, with the note still there.
    const labels = await page.locator(`${READY} [data-bar] button`).locator("visible=true").evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label") ?? b.textContent ?? ""));
    say(`${name} bar: ${labels.join(" | ")}`);
    for (let i = 0; i < labels.length; i++) {
      await page.goto("/portfolio?names=old"); await waitReady(page); await settle(page); await note(page).waitFor();
      const b = page.locator(`${READY} [data-bar] button`).locator("visible=true").nth(i);
      if (await b.isDisabled()) continue;
      const ok = await b.tap({ timeout: 5000 }).then(() => true, (e) => String(e).slice(0, 300));
      await page.waitForTimeout(1200);
      say(`${name} bar "${labels[i]}" ${ok === true ? "" : `COULD NOT PRESS ${ok}`}: ${await covered(page)}`); await shot(page, `${name}-bar${i}`);
      // What opens from a menu.
      const items = page.locator("[role=menuitem]").locator("visible=true"); const n = await items.count();
      if (n) {
        const names = await items.evaluateAll((els) => els.map((e) => e.textContent ?? "")); say(`${name} menu "${labels[i]}": ${names.join(" | ")}`);
        for (let k = 0; k < n; k++) {
          if (!/look|reorder|link|address|team|aim|job|photo|visitor/i.test(names[k]!)) continue;
          await page.goto("/portfolio?names=old"); await waitReady(page); await settle(page); await note(page).waitFor();
          await page.locator(`${READY} [data-bar] button`).locator("visible=true").nth(i).tap(); await page.waitForTimeout(700);
          const hit = await page.locator("[role=menuitem]").locator("visible=true").nth(k).tap({ timeout: 4000 }).then(() => "", (e) => ` COULD NOT PRESS ${String(e).slice(0, 200)}`);
          await page.waitForTimeout(1500);
          say(`${name} menu "${names[k]}"${hit}: ${await covered(page)}`); await shot(page, `${name}-menu${i}-${k}`);
        }
      }
    }
    // A section's More sheet, and the one-tap Undo beside the note.
    await page.goto("/portfolio?names=old"); await waitReady(page); await settle(page); await note(page).waitFor();
    const more = page.locator(`${READY} [data-section-frame]`).locator(":scope > [data-pe-tools] button").first();
    await more.scrollIntoViewIfNeeded(); await more.tap(); await page.waitForTimeout(1200);
    say(`${name} section's sheet: ${await covered(page)}`); await shot(page, `${name}-sheet`);
    const acts = page.locator("[data-item-actions] button").locator("visible=true"); say(`${name} actions: ${(await acts.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))).join(" | ")}`);
    const hide = page.locator("[data-item-actions] button").filter({ hasText: /down|hide/i }).first();
    if (await hide.count()) { const hit = await hide.tap({ timeout: 4000 }).then(() => "", (e) => ` COULD NOT PRESS ${String(e).slice(0, 200)}`); await page.waitForTimeout(1200); say(`${name} after an action${hit}: ${await covered(page)}`); await shot(page, `${name}-undo`); }
    await ctx.close();
  });
