import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { FULL, fullFixture } from "./fixtures/portfolio-pages";
import { atRest } from "./page-editor";
import { READY, call, changeWith, expect, focusedPath, fresh, openEditor, stateNow, test, textbox, typeIn, waitSaved } from "./portfolio-editor";

/*
 * A probe for GitHub's WebKit, never to be merged. It prints what axe says of the address sheet as it opens, once it has
 * come to rest, and later, with where the sheet is and what is behind each word; and what has the focus round an Undo.
 */
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function look(page: Page, label: string) {
  const at = await page.evaluate(() => {
    const d = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].pop();
    const r = d?.getBoundingClientRect();
    const s = d?.querySelector(".pe-sheet-scroll");
    return {
      left: r && Math.round(r.left), right: r && Math.round(r.right), window: innerWidth, transform: d && getComputedStyle(d).transform,
      moving: document.getAnimations().map((a) => `${(a as CSSTransition).transitionProperty ?? (a as CSSAnimation).animationName}:${a.playState}:${Math.round(Number(a.currentTime))}/${a.effect?.getComputedTiming().endTime}`),
      scroll: s && [s.scrollHeight, s.clientHeight, s.scrollWidth, s.clientWidth],
    };
  });
  const t = Date.now();
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  console.log("[probe]", label, JSON.stringify(at), `axe took ${Date.now() - t}ms`);
  console.log("[probe]  ", label, JSON.stringify(violations.map((v) => [v.id, v.nodes.map((n) => [String(n.target), n.any[0]?.message, n.any[0]?.relatedNodes?.map((x) => String(x.target))])])));
}

for (const look_ of ["exhbt", "night"] as const)
  test(`the address sheet in ${look_}`, async ({ page }) => {
    test.setTimeout(240_000);
    await openEditor(page, fresh(fullFixture("x", look_ === "exhbt" ? null : look_, "premium"), `pr${look_}`));
    for (const round of [1, 2]) {
      await call(page, "open", "address");
      await expect(page.locator('[data-sheet="address"] [data-address]')).toBeVisible();
      await look(page, `${look_} ${round} at once`);
      await atRest(page);
      await look(page, `${look_} ${round} at rest`);
      await page.waitForTimeout(1500);
      await look(page, `${look_} ${round} later`);
      await call(page, "close");
      await expect(page.locator('[data-sheet="address"] [data-address]')).toBeHidden();
    }
    // Without the glass, to see whether it is the glass or its slower frames.
    await page.addStyleTag({ content: ".pe-sheet-head::before,.pe-sheet-foot::before{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}" });
    await call(page, "open", "address");
    await expect(page.locator('[data-sheet="address"] [data-address]')).toBeVisible();
    await look(page, `${look_} with no blur, at once`);
    await atRest(page);
    await look(page, `${look_} with no blur, at rest`);
    // How often this machine draws a frame, with the sheet open.
    console.log("[probe] frames in a second:", await page.evaluate(() => new Promise((done) => { let n = 0; const t = performance.now(); const f = () => (performance.now() - t > 1000 ? done(n) : (n++, requestAnimationFrame(f))); requestAnimationFrame(f); })));
  });

test("the focus round an Undo", async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    const log: string[] = [];
    (window as unknown as { __log: string[] }).__log = log;
    const name = (n: unknown) => (n instanceof Element ? `${n.tagName}#${n.id}[${n.closest("[data-path]")?.getAttribute("data-path") ?? ""}]` : String(n));
    for (const t of ["keydown", "focusin", "focusout", "mousedown", "click"])
      window.addEventListener(t, (e) => log.push(`${Math.round(performance.now())} ${e.type} ${name(e.target)} ${(e as KeyboardEvent).key ?? ""} active=${name(document.activeElement)}`), true);
  });
  for (let i = 0; i < 4; i++) {
    await openEditor(page, fresh(FULL, `prundo${i}`));
    const undo = page.locator("#pe-undo");
    await changeWith(page, { removeSection: "experience" }, "removed Experience");
    await changeWith(page, { moveSection: { from: 2, to: 0 } }, "moved About me");
    await typeIn(page, "profile.headline", "Analyst, queues and rotas");
    await page.evaluate(() => void ((window as unknown as { __log: string[] }).__log.length = 0));
    await undo.click();
    await expect(page.locator("[data-said]").last()).toContainText("Undone: moved About me.");
    await undo.focus();
    await page.keyboard.press("ControlOrMeta+z");
    await page.waitForTimeout(1500);
    const s = await stateNow(page);
    console.log(`[probe] undo ${i}: ${s.arrangement.sections.includes("experience") ? "brought back" : "NOT brought back"}; the focus is in ${await focusedPath(page)}`);
    console.log("[probe]  ", (await page.evaluate(() => (window as unknown as { __log: string[] }).__log)).join(" | "));
    await waitSaved(page);
  }
  void textbox; void READY;
});
