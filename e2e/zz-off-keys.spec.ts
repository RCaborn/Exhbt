import type { Page } from "@playwright/test";
import { FULL } from "./fixtures/portfolio-pages";
import { fresh, openEditor, READY, settle, test, waitReady } from "./portfolio-editor";

// Throwaway (break-off): the note about the new names on a computer: what it covers of what the bar opens, where the focus goes, and which ways back bring it back. Prints; asserts nothing.
const say = (s: string) => console.log(s.split("\n").map((l) => `ZZ| ${l}`).join("\n"));
const note = (page: Page) => page.locator(".astryx-toast").filter({ hasText: "Your whole page is now called your exhbt." });
const shot = async (page: Page, name: string) => { const b = (await page.screenshot({ type: "jpeg", quality: 30, scale: "css" })).toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`ZZP|${name}|${i / 6000}|${b.slice(i, i + 6000)}`); };
const covered = (page: Page) => page.evaluate(() => {
  const t = [...document.querySelectorAll<HTMLElement>(".astryx-toast")].filter((e) => e.getClientRects().length); if (!t.length) return "no note";
  const out: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>("a[href],button,input,select,textarea,[role=button],[role=menuitem],[role=radio],[role=switch],[role=tab]")) {
    if (t.some((x) => x.contains(el)) || el.closest("[inert]")) continue; const r = el.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (!hit || !t.some((x) => x.contains(hit))) continue;
    let held = false; for (let p: HTMLElement | null = el; p; p = p.parentElement) if (getComputedStyle(p).position === "fixed" || p.matches("dialog[open],[popover]:popover-open")) held = true;
    let box: HTMLElement | null = el.parentElement; while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight + 1)) box = box.parentElement;
    out.push(`"${(el.getAttribute("aria-label") ?? el.textContent ?? el.id).trim().slice(0, 40)}" ${Math.round(r.top)}-${Math.round(r.bottom)}${held ? ` HELD, ${Math.round(box ? box.scrollHeight - box.clientHeight - box.scrollTop : 0)}px of its box left to scroll` : ""}`);
  }
  return `${t.map((x) => { const r = x.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; }).join(" + ")}; under it ${out.length}: ${out.join(" ;; ")}`;
});
const focus = (page: Page) => page.evaluate(() => `${document.activeElement?.tagName} "${(document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? "").slice(0, 40)}"`);
const go = async (page: Page) => { await page.goto("/portfolio?names=old"); await waitReady(page); await settle(page); await note(page).waitFor(); };

test("the focus, and the ways back", async ({ page, context, browserName }) => {
  test.setTimeout(400_000);
  await openEditor(page, fresh(FULL, "zzkeys")); await go(page);
  const share = page.locator(`${READY} [data-bar] button`).locator("visible=true").last(); await share.focus(); const was = await focus(page);
  await page.keyboard.press("F6"); const on = await focus(page); await page.keyboard.press("Enter"); await note(page).waitFor({ state: "detached", timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(600);
  say(`${browserName} keys: focus was ${was}, F6 ${on}, Enter: note ${await note(page).count()}, focus now ${await focus(page)}`);
  // A project opened from the page, then the browser's Back.
  const href = await page.locator('a[href^="/exhbts/"][href*="/edit"]').locator("visible=true").first().getAttribute("href");
  for (const [name, away] of [["a project's Edit link", `a[href="${href}"]`], ["Roadmaps in the header", 'a[href="/roadmap"]']] as const) {
    await context.clearCookies({ name: "exhbt_names_told" }); await go(page); await note(page).getByRole("button").click(); await note(page).waitFor({ state: "detached" });
    await page.evaluate(() => ((window as unknown as { __same: number }).__same = 1));
    await page.locator(away).locator("visible=true").first().click(); await page.waitForURL((u) => u.pathname !== "/portfolio"); await page.waitForTimeout(2500);
    const at = new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/, "<id>"); const same = await page.evaluate(() => (window as unknown as { __same?: number }).__same === 1);
    await page.goBack(); await waitReady(page); await settle(page); await page.waitForTimeout(1500);
    say(`${browserName} closed, ${name} (${at}, ${same ? "no reload" : "a full load"}), Back: the note is ${(await note(page).count()) ? "BACK" : "not there"}; the cookie is ${(await context.cookies()).some((c) => c.name === "exhbt_names_told") ? "kept" : "not kept"}`);
    const home = page.locator('header a[href="/portfolio"], nav a[href="/portfolio"]').locator("visible=true").first();
    if (name.startsWith("Roadmaps") && (await home.count())) { await page.locator(away).locator("visible=true").first().click(); await page.waitForURL((u) => u.pathname !== "/portfolio"); await page.waitForTimeout(1500); await home.click(); await page.waitForURL("**/portfolio"); await waitReady(page); await settle(page); await page.waitForTimeout(1200); say(`${browserName} then away and back by the header's own link: the note is ${(await note(page).count()) ? "BACK" : "not there"}`); }
  }
  // One word changed in a project that isn't live, before the note is closed.
});

for (const [name, w, h] of [["computer", 1440, 900], ["laptop", 1280, 720]] as const)
  test(`a ${name}`, async ({ page, browserName }) => {
    test.setTimeout(500_000); await page.setViewportSize({ width: w, height: h }); const at = `${browserName} ${name}`, id = `${browserName}-${name}`;
    await openEditor(page, fresh(FULL, `zz${name}`)); await go(page);
    const bar = () => page.locator(`${READY} [data-bar] button`).locator("visible=true"); const n = await bar().count();
    for (let i = 0; i < n; i++) {
      await go(page); const b = bar().nth(i); const what = (await b.getAttribute("aria-label")) ?? (await b.innerText()); if (await b.isDisabled()) continue;
      await b.click({ timeout: 5000 }).catch((e) => say(`${at} bar "${what}" COULD NOT PRESS ${String(e).slice(0, 200)}`)); await page.waitForTimeout(1300);
      const under = await covered(page); say(`${at} bar "${what}": ${under}`); if (!/under it 0/.test(under)) await shot(page, `${id}-bar${i}`);
    }
    await go(page); await page.evaluate(() => scrollTo(0, 420)); await page.waitForTimeout(400); say(`${at} a little down: ${await covered(page)}`);
  });
