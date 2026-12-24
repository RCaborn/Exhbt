import { READY, expect, field, saveState, signUpToEditor, test, textbox, waitReady } from "./portfolio-editor";

// A probe, never committed: what happens to the location in Safari's engine on a new account.
for (const path of ["profile.location", "profile.lookingFor", "profile.headline"]) {
  test(`typing in ${path}`, async ({ page }) => {
    await signUpToEditor(page, "loc");
    const f = field(page, path);
    const say = async (when: string) => {
      const s = await page.evaluate(({ path, ready }) => {
        const all = [...document.querySelectorAll<HTMLElement>(`${ready} [data-path="${path}"]`)];
        const a = document.activeElement as HTMLElement | null;
        return {
          fields: all.map((el) => { const b = el.getBoundingClientRect(), c = getComputedStyle(el); return `${el.tagName} role=${el.getAttribute("role")} edit=${el.getAttribute("contenteditable")} ${Math.round(b.x)},${Math.round(b.y)} ${b.width.toFixed(1)}x${b.height.toFixed(1)} ${c.display} "${(el as HTMLTextAreaElement).value ?? el.textContent}" class=${el.className}`; }),
          focus: a ? `${a.tagName} ${a.getAttribute("data-path")} ${a.getAttribute("role")}` : "none",
          sel: getSelection()?.anchorNode?.parentElement?.getAttribute("data-path") ?? null,
          look: document.querySelector("[data-portfolio-home]")?.getAttribute("data-look"),
        };
      }, { path, ready: READY });
      console.log(`PROBE ${path} | ${when} | ${JSON.stringify(s)} | save=${await saveState(page).getAttribute("data-save")}`);
    };
    await say("opened");
    await f.scrollIntoViewIfNeeded();
    await f.click();
    await say("clicked");
    await page.waitForTimeout(400);
    await say("0.4 s later");
    await page.keyboard.type("Leeds");
    await say("typed");
    await page.waitForTimeout(2500);
    await say("2.5 s later");
    await page.reload();
    await waitReady(page);
    await say("reloaded");
    console.log(`PROBE ${path} | kept | ${await textbox(page, path).evaluate((el) => (el as HTMLTextAreaElement).value ?? el.textContent)}`);
    expect(true).toBe(true);
  });
}
