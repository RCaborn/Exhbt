import AxeBuilder from "./axe";
import { expect, test, type Page } from "./editor-test";
import { validateForPublish, type ExhbtDoc } from "../lib/exhbt/blocks";
import { FORMAT_RULES, FORMATS, OFFERED_FORMATS } from "../lib/exhbt/formats";
import { openBankingDoc } from "../lib/exhbt/sample";
import { BLUR, canon, docNow, field, focusedPath, frame, freshName, glassOf, offered, openDoc, openNew, openTiming, pageOrder, pressInPlace, READY, settle, typeIn, undoLabel, waitReady, waitSaved } from "./page-editor";
import { closePayments } from "./payments-closed";

/*
 * The edit-on-page editor's top bar (decision 0026, "The chrome"): the row, the layout menu, Undo, the word
 * bar, "Things to fix", See as a visitor, the save status, the menu. The selectors the migrated tests look
 * for are exactly as the brief writes them: [data-word-bar], the radiogroup "Layout", the region "Things to
 * fix before publishing" and the status words.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const bar = (page: Page) => page.locator(`${READY} [data-topbar]`);
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

/** The phone's row keeps a short list; the rest is in the menu. */
const openMenu = (page: Page) => bar(page).getByRole("button", { name: "Menu" }).click();

/** Opens the layout menu wherever it is (in the row, or in the menu on a phone). */
async function openLayout(page: Page) {
  if ((page.viewportSize()?.width ?? 1440) < 768) await openMenu(page);
  await bar(page).getByRole("button", { name: /^Layout:/ }).click();
  const group = page.getByRole("radiogroup", { name: "Layout" });
  await expect(group).toBeVisible();
  return group;
}

/** The open-banking sample made complete: no issue stops it, one number is flagged as not found in the files. */
function flaggedDoc(): ExhbtDoc {
  const sections = openBankingDoc.sections.map((s) => (s.kind === "findings" ? { ...s, items: [[{ t: "Fees cut cooperation by 18% in the model." }], ...s.items.slice(1)] } : s));
  return { ...openBankingDoc, sections, unverified: ["18%"] } as ExhbtDoc;
}

test.describe("the top bar", () => {
  test("has the way back, the heading, the chip and Review and publish", async ({ page }) => {
    await openNew(page, freshName("tbrow"));
    await expect(bar(page).getByRole("link", { name: "Your projects" })).toHaveAttribute("href", "/exhbts");
    await expect(page.getByRole("heading", { level: 1, name: "Edit project" })).toHaveCount(1);
    await expect(bar(page).locator(".chip")).toHaveText("Draft");
    await expect(bar(page).getByRole("button", { name: "Review and publish" })).toBeVisible();
    // It is exactly the height the loading view leaves room for.
    const h = await bar(page).evaluate((el) => ({ box: el.getBoundingClientRect().height, token: parseFloat(getComputedStyle(el.closest("[data-editor]")!).getPropertyValue("--xe-topbar-h")) * 16 }));
    expect(h.box).toBe(h.token);
    await bar(page).getByRole("button", { name: "Review and publish" }).click();
    await expect(page.locator('dialog[data-sheet="publish"]')).toBeVisible();
  });

  test("the layout menu lists the offered layouts, each on one line at 390px; Gallery changes the page and Undo gives it back", async ({ page }) => {
    const user = freshName("tblayout");
    await openDoc(page, user, openBankingDoc);
    await page.setViewportSize({ width: 390, height: 844 });
    const before = await docNow(page);
    const orderBefore = await pageOrder(page);
    // One undo entry first, so Undo can still be pressed after the layout is given back.
    await page.evaluate(() => window.__exhbtEditor!.remove("graph-1"));
    const afterRemove = await docNow(page);
    const orderAfterRemove = await pageOrder(page);

    const group = await openLayout(page);
    const radios = group.getByRole("radio");
    await expect(radios).toHaveCount(offered().length);
    for (const [i, f] of offered().entries()) {
      await expect(radios.nth(i)).toHaveAccessibleName(new RegExp(`^${FORMAT_RULES[f].name}`));
      // The name and the line each sit on one line: no wrapping, and no sideways scroll in the panel.
      const lines = await group.locator("label").nth(i).locator(".xe-layout-name, .xe-layout-line").evaluateAll((els) => els.map((e) => ({ h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight) || 20 })));
      for (const l of lines) expect(l.h).toBeLessThanOrEqual(l.lh * 1.4);
    }
    const panel = page.locator(".xe-layout-panel");
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    // The longer line is under the list for the radio that has the focus.
    await group.getByRole("radio", { name: /^Gallery/ }).focus();
    await expect(page.locator(".xe-layout-best")).toHaveText(FORMAT_RULES.gallery.bestFor);

    await group.getByRole("radio", { name: /^Gallery/ }).check();
    await expect(page.locator("article[data-format]")).toHaveAttribute("data-format", "gallery");
    await expect(page.locator("[data-layout-status]")).toContainText("Laid out as a gallery. Undo restores your order.");
    expect((await docNow(page)).format).toBe("gallery");
    expect(await undoLabel(page)).toMatch(/gallery/i);

    await page.keyboard.press("Escape");
    await expect(group).toHaveCount(0);
    await openMenu(page);
    const undo = page.getByRole("button", { name: /^Undo: .*gallery/i });
    await undo.click();
    await expect(page.locator("article[data-format]")).toHaveAttribute("data-format", before.format ?? "case-study");
    expect(canon(await docNow(page))).toBe(canon(afterRemove));
    expect(await pageOrder(page)).toEqual(orderAfterRemove);
    expect(orderAfterRemove).not.toEqual(orderBefore);
  });

  test("right after an AI draft the layout line is said once and kept out of the address", async ({ page }) => {
    await openDoc(page, freshName("tbdrafted"), openBankingDoc, { query: "?drafted=case-study" });
    await expect.poll(() => new URL(page.url()).search).toBe("");
    await expect(page.locator("[data-said]")).toContainText("Laid out as Case study.");
    const group = await openLayout(page);
    await expect(page.locator("[data-drafted]")).toContainText("Laid out as Case study.");
    await group.getByRole("radio", { name: /^Research/ }).check();
    await expect(page.locator("[data-drafted]")).toHaveCount(0);
  });

  test("right after an AI draft one notice says what to do next; closing it puts the focus back on the bar; a reload does not bring it back", async ({ page }) => {
    await openDoc(page, freshName("tbnotice"), openBankingDoc, { query: "?drafted=case-study" });
    const notice = page.locator("[data-first-draft]");
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("Here's your first draft.");
    await expect(notice).toContainText("We wrote it from your files. Press any part to change it, check each number, then press Review and publish.");
    // Chrome: under the bar and outside the page.
    expect(await notice.evaluate((el) => !!el.closest("article"))).toBe(false);
    // Its words are not in a live region of their own (they are said once, with the layout line).
    expect(await notice.evaluate((el) => !!el.closest("[aria-live], [role=status], [role=alert]"))).toBe(false);
    expect(await notice.evaluate((el) => [...el.querySelectorAll("[aria-live], [role=status], [role=alert]")].map((n) => n.textContent?.trim()).filter(Boolean))).toEqual([]);
    // The layout line is not drawn on the page: it stays in the Layout menu and is read out.
    await expect(page.locator("[data-said]")).toContainText("Laid out as Case study.");
    await expect(page.locator(`${READY} article`).getByText("Laid out as Case study.")).toHaveCount(0);
    await notice.getByRole("button", { name: /dismiss|close/i }).click();
    await expect(notice).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest("[data-topbar]"))).toBe(true);
    await page.reload();
    await waitReady(page);
    await expect(page.locator("[data-first-draft]")).toHaveCount(0);
  });

  test("an exhbt opened from the list, or started with Write it myself, shows no notice", async ({ page }) => {
    await openDoc(page, freshName("tbnonotice"), openBankingDoc);
    await expect(page.locator("[data-first-draft]")).toHaveCount(0);
    await openNew(page, freshName("tbnonotice2"));
    await expect(page.locator("[data-first-draft]")).toHaveCount(0);
  });

  test("on Free while nobody can pay the last button reads Review, as do its sheet and the first-draft notice; open, or on a paid plan, Review and publish", async ({ page }) => {
    await closePayments(page);
    await openDoc(page, freshName("tbreview"), openBankingDoc, { plan: "free", query: "?drafted=case-study" });
    // Exact: "Review and publish" would match a plain "Review" too.
    const review = bar(page).getByRole("button", { name: "Review", exact: true });
    await expect(review).toBeVisible();
    await expect(bar(page).getByRole("button", { name: "Review and publish" })).toHaveCount(0);
    // The notice names the button by the name it has, on the page and as it is read out.
    const then = "We wrote it from your files. Press any part to change it, check each number, then press Review.";
    await expect(page.locator("[data-first-draft]")).toContainText(then);
    await expect(page.locator("[data-said]")).toContainText(then);
    await expect(page.getByText(/then press Review and publish/)).toHaveCount(0);
    await review.click();
    await expect(page.getByRole("dialog", { name: "Review", exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator('dialog[data-sheet="publish"]')).toBeHidden();

    // Payments open: Free can upgrade, and the button is Review and publish, as before.
    expect((await page.request.get("/dev/payments?state=open", { maxRedirects: 0 })).status()).toBe(307);
    await page.reload();
    await waitReady(page);
    await expect(bar(page).getByRole("button", { name: "Review and publish" })).toBeVisible();
    await expect(bar(page).getByRole("button", { name: "Review", exact: true })).toHaveCount(0);

    // A paid plan can publish whether or not anyone can pay: Review and publish.
    await closePayments(page);
    await openDoc(page, freshName("tbreviewpaid"), openBankingDoc, { plan: "premium" });
    await expect(bar(page).getByRole("button", { name: "Review and publish" })).toBeVisible();
    await expect(bar(page).getByRole("button", { name: "Review", exact: true })).toHaveCount(0);
    await bar(page).getByRole("button", { name: "Review and publish" }).click();
    await expect(page.getByRole("dialog", { name: "Review and publish" })).toBeVisible();
  });

  test("Add teammates is in the menu, and there is no strip above a plain exhbt", async ({ page }) => {
    const { id } = await openDoc(page, freshName("tbteam"), openBankingDoc);
    await expect(page.locator("[data-team-strip]")).toHaveCount(0);
    await expect(page.getByText("If you worked on this with other people")).toHaveCount(0);
    await openMenu(page);
    const add = bar(page).getByRole("button", { name: "Add teammates" }).or(bar(page).getByRole("link", { name: "Add teammates" }));
    await expect(add).toHaveAttribute("href", `/exhbts/${id}/team`);
    await add.click();
    await page.waitForURL(new RegExp(`/exhbts/${id}/team`));
  });

  test("Undo is named for what it undoes, aria-disabled with nothing to undo, and gives the focus a place to go", async ({ page }) => {
    await openDoc(page, freshName("tbundo"), openBankingDoc);
    const undo = bar(page).getByRole("button", { name: /^Undo/ });
    await expect(undo).toHaveAttribute("aria-disabled", "true");
    await expect(undo).toHaveAccessibleName("Undo");

    await page.evaluate(() => window.__exhbtEditor!.remove("graph-1"));
    await expect(undo).not.toHaveAttribute("aria-disabled", "true");
    await expect(undo).toHaveAccessibleName("Undo: remove graph 1");
    await undo.click();
    // The graph is back and the focus is in it (its first field, or the frame when it has none).
    await expect(page.locator(`${READY} [data-section-id="graph-1"]`)).toBeVisible();
    await expect(undo).toHaveAttribute("aria-disabled", "true");
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[data-section-id]")?.getAttribute("data-section-id"))).toBe("graph-1");
    expect(await undoLabel(page)).toBeNull();

    // An entry about no one section (a layout switch) leaves the focus on Undo while it can still be pressed ...
    await page.evaluate(() => {
      window.__exhbtEditor!.setLayout("gallery");
      window.__exhbtEditor!.setLayout("research");
    });
    await undo.click();
    await expect(undo).not.toHaveAttribute("aria-disabled", "true");
    await expect(undo).toBeFocused();
    // ... and sends it to the heading when there is nothing left to undo.
    await undo.click();
    await expect(undo).toHaveAttribute("aria-disabled", "true");
    await expect(page.getByRole("heading", { level: 1, name: "Edit project" })).toBeFocused();
  });

  test("the word bar counts as you type and turns over past the cap", async ({ page }) => {
    await openNew(page, freshName("tbwords"));
    const wordBar = page.locator("[data-word-bar]");
    await expect(wordBar).toContainText(/^0 words/);
    await expect(wordBar).not.toHaveAttribute("data-over");
    await typeIn(page, "sections.0.items.0", "one two three");
    await expect(wordBar).toContainText(/^3 words/);
    await typeIn(page, "sections.0.items.0", words(205));
    await expect(wordBar).toHaveAttribute("data-over", "true");
    await expect(wordBar.locator(".text-error")).toHaveText("205");
    await expect(wordBar).toContainText("aim for 150, at most 200");
  });

  test("Things to fix lists an empty title and a box with too many words; each entry puts the cursor in its field; the word total jumps to the word bar", async ({ page }) => {
    await openNew(page, freshName("tbfix"));
    const fixes = page.getByRole("region", { name: "Things to fix before publishing" });
    // A box with too many words shows at once; an empty field only once publishing has been tried.
    await typeIn(page, "flow.0.step", words(12));
    const button = bar(page).getByRole("button", { name: /things? to fix$/ });
    await expect(button).toBeVisible();
    await button.click();
    await expect(fixes).toBeVisible();
    await expect(fixes).toBeFocused();
    await fixes.locator('[data-issue-path="flow.0.step"]').click();
    await expect(fixes).toHaveCount(0);
    await expect(field(page, "flow.0.step")).toBeFocused();

    await page.evaluate(() => window.__exhbtUi!.setTried(true));
    await button.click();
    await expect(fixes.locator('[data-issue-path="title"]')).toBeVisible();
    await fixes.locator('[data-issue-path="title"]').click();
    await expect(field(page, "title")).toBeFocused();

    // Escape closes the panel and the focus goes back to the button.
    await button.click();
    await page.keyboard.press("Escape");
    await expect(fixes).toHaveCount(0);
    await expect(button).toBeFocused();

    // The word total over the cap jumps to the word bar.
    await typeIn(page, "sections.0.items.0", words(205));
    await button.click();
    await fixes.locator('[data-issue-path=""]').click();
    await expect(page.locator("[data-word-bar]")).toBeFocused();
  });

  test("a blank exhbt shows no Things to fix button; one appears after a failed publish", async ({ page }) => {
    await openNew(page, freshName("tbnonag"));
    await expect(bar(page).getByRole("button", { name: /to (fix|check)$/ })).toHaveCount(0);
    await bar(page).getByRole("button", { name: "Review and publish" }).click();
    await page.locator('dialog[data-sheet="publish"]').getByRole("button", { name: /^Publish/ }).click();
    await page.keyboard.press("Escape");
    await expect(bar(page).getByRole("button", { name: /things? to fix$/ })).toBeVisible();
  });

  test("a complete doc with one flagged number: the button, the list, Show me, That's right", async ({ page }) => {
    const doc = flaggedDoc();
    expect(validateForPublish(doc)).toEqual([]);
    await openDoc(page, freshName("tbnum"), doc);
    const button = bar(page).getByRole("button", { name: "1 number to check" });
    await expect(button).toBeVisible();
    await button.click();
    const fixes = page.getByRole("region", { name: "Things to fix before publishing" });
    const list = fixes.getByRole("list", { name: "Numbers to check" });
    await expect(list.getByRole("listitem")).toHaveCount(1);
    await expect(list).toContainText("Check this number: 18%");

    await list.getByRole("button", { name: "Show me" }).click();
    await expect(fixes).toHaveCount(0);
    await expect.poll(() => focusedPath(page)).toMatch(/^sections\.0\.items\.0/);

    await button.click();
    await page.getByRole("button", { name: "That's right: 18%" }).click();
    await expect(bar(page).getByRole("button", { name: /to check|to fix/ })).toHaveCount(0);
    expect((await docNow(page)).unverified ?? []).toEqual([]);
    expect(await undoLabel(page)).toBe("confirm 18%");
  });

  test("a save that fails as a stale editor shows the reload words and a Reload button", async ({ page }) => {
    const id = await openNew(page, freshName("tbstale"));
    await page.goto(`/exhbts/${id}/edit?save=stale`);
    await waitReady(page);
    await typeIn(page, "title", "Would a second till help?");
    await expect(bar(page).locator(".xe-save-words")).toHaveText("The editor was updated. Reload to carry on; your changes are kept in this browser.");
    // The same words are said once in the live region that was there from the start.
    await expect(bar(page).locator("div[role=status].sr-only")).toHaveText("The editor was updated. Reload to carry on; your changes are kept in this browser.");
    await expect(bar(page).getByRole("button", { name: "Reload" })).toBeVisible();
    await expect(bar(page).getByRole("button", { name: /Not saved/ })).toHaveCount(0);
  });

  // Why a save failed was cut at 22rem with an ellipsis ("Kept in this browser. That layout isn't available..."), and under
  // 64rem not drawn at all. It is drawn whole now: on two lines beside its button where the row has room, and on a line of
  // its own under the bar where it has not. The one announcement in the live region is as it was.
  test("why a save failed can be read whole, at 1440 and at 390, and is said once", async ({ page }) => {
    // A layout nothing offers (the server refuses it with its reason); once every layout is offered, a doc the server can't read.
    const bad = FORMATS.find((f) => !OFFERED_FORMATS.includes(f));
    const reason = bad ? "That layout isn't available yet. Choose another layout and try again." : "This couldn't be saved. Reload the page and try again.";
    const id = await openNew(page, freshName("tbwhy"));
    await page.route(`**/exhbts/${id}/edit`, async (route) => {
      const req = route.request();
      const body = req.postData();
      if (req.method() !== "POST" || !body || !req.headers()["next-action"]) return route.continue();
      const args = JSON.parse(body) as unknown[];
      const doc = args.find((a) => typeof a === "object" && a !== null && "schemaVersion" in a) as Record<string, unknown> | undefined;
      if (!doc) return route.continue();
      if (bad) doc.format = bad;
      else doc.title = 42;
      return route.continue({ postData: JSON.stringify(args) });
    });
    // Everything the page's live regions say from now on.
    await page.evaluate(() => {
      const said: string[] = [];
      const last = new WeakMap<Element, string>();
      const LIVE = '[role="status"], [role="alert"], [aria-live="polite"], [aria-live="assertive"]';
      const wordsOf = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();
      for (const region of document.querySelectorAll(LIVE)) last.set(region, wordsOf(region));
      new MutationObserver(() => {
        for (const region of document.querySelectorAll(LIVE)) {
          const w = wordsOf(region);
          if (w === (last.get(region) ?? "")) continue;
          last.set(region, w);
          if (w) said.push(w);
        }
      }).observe(document.body, { childList: true, characterData: true, subtree: true });
      (window as unknown as { __said: string[] }).__said = said;
    });
    await typeIn(page, "title", "Would a second till help?");
    const why = bar(page).locator(".xe-save-words");
    await expect(why).toHaveText(`Kept in this browser. ${reason}`, { timeout: 15_000 });
    await expect(bar(page).getByRole("button", { name: "Not saved. Retry" })).toBeVisible();

    /** What keeps the reason from being read whole: hidden, cut, off the screen, clipped, or under something else. */
    const unread = () =>
      why.evaluate((el) => {
        const problems: string[] = [];
        const r = el.getBoundingClientRect();
        if (getComputedStyle(el).clipPath !== "none" || r.width < 8 || r.height < 8) problems.push(`hidden (${Math.round(r.width)} by ${Math.round(r.height)})`);
        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) problems.push(`cut (${el.scrollWidth} by ${el.scrollHeight} in ${el.clientWidth} by ${el.clientHeight})`);
        if (r.left < 0 || r.right > window.innerWidth || r.top < 0 || r.bottom > window.innerHeight) problems.push("off the screen");
        for (let a = el.parentElement; a; a = a.parentElement) {
          if (getComputedStyle(a).overflow === "visible") continue;
          const o = a.getBoundingClientRect();
          if (r.left < o.left - 1 || r.right > o.right + 1 || r.top < o.top - 1 || r.bottom > o.bottom + 1) problems.push(`clipped by ${a.tagName.toLowerCase()}.${a.className}`);
        }
        for (let y = r.top + 2; y < r.bottom - 1; y += 4) {
          for (let x = r.left + 2; x < r.right - 1; x += 8) {
            const at = document.elementFromPoint(x, y);
            if (at && !el.contains(at)) return [...problems, `${at.tagName.toLowerCase()}.${String(at.className).slice(0, 40)} lies over it`];
          }
        }
        return problems;
      });
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width > 400 ? 900 : 844 });
      await expect.poll(unread, { message: `at ${width}px` }).toEqual([]);
      // The bar is still one row of its own height, and nothing scrolls sideways.
      expect(await bar(page).evaluate((b) => Math.round(b.getBoundingClientRect().height)), `at ${width}px`).toBe(56);
      expect(await bar(page).locator(".xe-topbar-row").evaluate((el) => el.scrollWidth <= el.clientWidth), `at ${width}px`).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `at ${width}px`).toBe(true);
    }
    // Said once, whole, in the live region that was there from the start.
    expect(await page.evaluate(() => (window as unknown as { __said: string[] }).__said.filter((s) => s.includes("Kept in this browser")))).toEqual([`Not saved. Kept in this browser. ${reason}`]);
    // Retry goes as it is pressed. The focus stays with the words, not at the top of the page, and on a narrow phone too, where the words of a save that goes well aren't seen.
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const kept = page.evaluate(() => new Promise<boolean>((done) => {
        const box = document.querySelector(".xe-topbar .xe-save")!;
        const watch = new MutationObserver(() => {
          if (!box.matches(".xe-save-bad")) { watch.disconnect(); requestAnimationFrame(() => requestAnimationFrame(() => done(document.activeElement === box))); }
        });
        watch.observe(box, { attributes: true });
      }));
      await bar(page).getByRole("button", { name: "Not saved. Retry" }).press("Enter");
      expect(await kept, `at ${width}px, while it saves again`).toBe(true);
      await expect(bar(page).locator(".xe-save")).toBeFocused();
      await expect(bar(page).getByRole("button", { name: "Not saved. Retry" })).toBeVisible();
    }
  });

  test("See as a visitor shows a region named Preview with no fields, and pressing again brings them back", async ({ page }) => {
    await openDoc(page, freshName("tbvisitor"), openBankingDoc);
    const visitor = bar(page).getByRole("button", { name: "See as a visitor" });
    await expect(visitor).toHaveAttribute("aria-pressed", "false");
    await visitor.click();
    await expect(visitor).toHaveAttribute("aria-pressed", "true");
    const preview = page.getByRole("region", { name: "Preview" });
    await expect(preview).toBeVisible();
    await expect(preview.locator("textarea, input, [contenteditable]")).toHaveCount(0);
    await visitor.click();
    await expect(page.getByRole("region", { name: "Preview" })).toHaveCount(0);
    await expect(field(page, "title")).toBeVisible();
  });

  test("the status says Saving… and then Saved after a change", async ({ page }) => {
    const id = await openNew(page, freshName("tbsave"));
    const status = page.locator(`${READY} [data-topbar] .xe-save`);
    await expect(status).toHaveText("Saved");
    await typeIn(page, "title", "A question to save");
    await expect(status).toHaveText("Saving…");
    await waitSaved(page, id);
    await expect(status).toHaveText("Saved");
  });

  test("Use the classic editor opens it with the change made just before", async ({ page }) => {
    const id = await openNew(page, freshName("tbclassic"));
    await typeIn(page, "title", "Typed just before the switch");
    await openMenu(page);
    await page.getByRole("button", { name: "Use the classic editor" }).click();
    await expect(page.locator('[data-editor="classic"]')).toBeVisible();
    expect(page.url()).toContain("editor=classic");
    await expect(page.getByRole("textbox", { name: /Your question/ }).first()).toHaveValue("Typed just before the switch");
    expect(id).toBeTruthy();
  });

  test("the menu has Delete, no Unpublish on a draft and, with a mouse, no Reorder sections", async ({ page }) => {
    await openNew(page, freshName("tbmenu"));
    await openMenu(page);
    await expect(page.getByRole("button", { name: "Delete this project" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Use the classic editor" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Unpublish" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reorder sections" })).toHaveCount(0);
  });

  test("the row fits without scrolling sideways from a phone to a wide desktop", async ({ page }) => {
    await openDoc(page, freshName("tbwidths"), flaggedDoc());
    await page.evaluate(() => window.__exhbtEditor!.remove("graph-1"));
    for (const width of [390, 600, 768, 820, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const row = bar(page).locator(".xe-topbar-row");
      await expect(row).toBeVisible();
      if (process.env.TOPBAR_SHOTS) await bar(page).screenshot({ path: `${process.env.TOPBAR_SHOTS}/bar-${width}.png` });
      // Asked for up to two seconds: React folds the row's buttons a moment after the window changes.
      const inTime = { message: `at ${width}px`, timeout: 2_000 };
      await expect.poll(() => row.evaluate((el) => [...el.children].filter((c) => c.getBoundingClientRect().right > el.getBoundingClientRect().right + 0.5 || c.getBoundingClientRect().left < -0.5).map((c) => c.className)), inTime).toEqual([]);
      await expect.poll(() => row.evaluate((el) => el.scrollWidth <= el.clientWidth), inTime).toBe(true);
    }
  });

  test("on a phone the row keeps its short list, does not scroll sideways and every control is 44px", async ({ page }) => {
    await openDoc(page, freshName("tbphone"), flaggedDoc());
    await page.setViewportSize({ width: 390, height: 844 });
    const row = bar(page).locator(".xe-topbar-row");
    await expect(row).toBeVisible();
    // Asked for up to two seconds, as above: React folds the row's buttons a moment after the window changes.
    const inTime = { timeout: 2_000 };
    await expect.poll(() => row.evaluate((el) => el.scrollWidth <= el.clientWidth), inTime).toBe(true);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), inTime).toBe(true);
    // What stays: back, the word count, the things to fix, the save status, the menu and Review and publish.
    for (const name of ["Your projects", "1 number to check", "Menu", "Review and publish"]) await expect(bar(page).getByRole("button", { name }).or(bar(page).getByRole("link", { name })).first()).toBeVisible();
    await expect(bar(page).locator("[data-word-bar]")).toBeVisible();
    await expect(bar(page).locator(".xe-save")).toBeVisible();
    // What moves into the menu.
    await expect(bar(page).getByRole("button", { name: /^Layout:/ })).toHaveCount(0);
    await expect(bar(page).getByRole("button", { name: "See as a visitor" })).toHaveCount(0);
    const small = await bar(page).locator("a, button").evaluateAll((els) =>
      els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => ({ name: e.getAttribute("aria-label") ?? e.textContent?.trim(), w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })).filter((e) => e.w < 43.5 || e.h < 43.5),
    );
    expect(small).toEqual([]);
    // The busiest row (a number to check, so the Things to fix button shows), narrower still: Review and publish stays one line, nothing overflows.
    await page.setViewportSize({ width: 360, height: 800 });
    const publish = bar(page).getByRole("button", { name: "Review and publish" });
    expect(
      await publish.evaluate((b) => {
        const range = document.createRange();
        const tops = new Set<number>();
        for (const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); w.nextNode(); ) {
          if (!w.currentNode.textContent?.trim()) continue;
          range.selectNodeContents(w.currentNode);
          for (const q of range.getClientRects()) if (q.width > 0) tops.add(Math.round(q.top));
        }
        return tops.size;
      }),
    ).toBe(1);
    expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    // (The page itself at 360 is e2e/editor-phone.spec.ts: this mouse project draws the "+" and tables for a wider page.)
    expect(await bar(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(bar(page).getByRole("button", { name: "1 number to check" })).toBeVisible();
    await openMenu(page);
    for (const name of [/^Layout:/, /^Undo/, "See as a visitor", "Card and link details"]) await expect(bar(page).getByRole("button", { name })).toBeVisible();
  });
});

test.describe("glass on what floats (decision 0043)", () => {
  test("the bar is glass with the page under it, its panels are glass of their own over the page, and the red count lies on white", async ({ page }) => {
    await openTiming(page, "case-study", { full: true });
    expect(await glassOf(bar(page), "::before")).toMatchObject({ blur: BLUR, ground: "rgba(255, 255, 255, 0.74)" });
    // The glass is behind the bar, not round its panels: inside it, they could not see the page.
    expect(await glassOf(bar(page))).toMatchObject({ blur: "none", share: 0 });
    // Its main button is a tint in the glass, never glass on glass.
    expect(await glassOf(bar(page).locator(".xe-publish"))).toMatchObject({ blur: "none", ground: "rgba(79, 233, 180, 0.55)" });
    for (const name of [/^Layout:/, /^Menu$/]) {
      await bar(page).getByRole("button", { name }).click();
      const panel = bar(page).locator(".xe-pop-panel").filter({ visible: true });
      await expect(panel).toHaveCount(1);
      expect(await glassOf(panel), String(name)).toMatchObject({ blur: BLUR, ground: "rgba(255, 255, 255, 0.92)" });
      // Clear of the bar, so none of it lies on the bar's glass.
      expect((await panel.boundingBox())!.y).toBeGreaterThanOrEqual((await bar(page).boundingBox())!.y + (await bar(page).boundingBox())!.height);
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
    }
    await typeIn(page, "gap", words(220));
    const count = bar(page).locator("[data-word-bar][data-over] .text-error");
    await expect(count).toBeVisible();
    expect((await glassOf(count)).ground).toBe("rgb(255, 255, 255)");
  });

  for (const look of ["exhbt", "night"])
    test(`in the ${look} look a section's tools, a graph's button and the + menu are glass in the look's card colour; a tool's name shows on ink`, async ({ page }) => {
      await openTiming(page, "gallery", { full: true, look });
      await settle(page);
      const night = look === "night";
      const words = night ? "rgb(255, 255, 255)" : "rgb(14, 15, 18)";
      // The look's card as the computed colour's three parts, 0 to 1.
      const card = (night ? [23, 25, 29] : [255, 255, 255]).map((v) => v / 255);
      const inTheCard = (ground: string, what: string) => (ground.match(/[\d.]+/g) ?? []).slice(0, 3).forEach((v, i) => expect(Number(v), `${what}: ${ground}`).toBeCloseTo(card[i]!, 1));
      const id = (await docNow(page)).sections.find((s) => s.kind === "image")!.id;
      const grip = frame(page, id).locator("[data-grip]");
      await frame(page, id).evaluate((el) => window.scrollBy({ top: el.getBoundingClientRect().top - 200, behavior: "instant" }));
      await frame(page, id).hover();
      // One pill holds them all, and each tool is bare in it.
      const tool = await glassOf(frame(page, id).locator("> .xe-tools"), "::before");
      expect(tool).toMatchObject({ blur: BLUR, share: 0.68, words });
      inTheCard(tool.ground, "the tools");
      expect(await frame(page, id).locator("> .xe-tools > button").evaluateAll((els) => els.filter((e) => !e.matches(":hover")).map((e) => getComputedStyle(e).backgroundColor).filter((c) => c !== "rgba(0, 0, 0, 0)"))).toEqual([]);
      // The app's white bar and its menu are nearly solid over a dark look, or they would come out grey.
      expect((await glassOf(bar(page), "::before")).ground).toBe(night ? "rgba(255, 255, 255, 0.96)" : "rgba(255, 255, 255, 0.74)");
      await grip.hover();
      const tip = await grip.evaluate((el) => {
        const s = getComputedStyle(el, "::after");
        return [s.content, s.backgroundColor, s.color];
      });
      expect(tip).toEqual([JSON.stringify(await grip.getAttribute("data-tip")), "rgb(14, 15, 18)", "rgb(255, 255, 255)"]);

      await page.locator(`${READY} #add-section`).click();
      const menu = page.locator(`${READY} [data-xe-menu]`);
      await expect(menu).toBeVisible();
      const drawn = await glassOf(menu);
      expect(drawn).toMatchObject({ blur: BLUR, share: 0.92 });
      inTheCard(drawn.ground, "the + menu");
    });

  test("a keyboard going back up the page never lands behind the bar", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await openTiming(page, "gallery", { full: true });
    await settle(page);
    await page.locator(`${READY} #add-section`).focus();
    let reached = 0;
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Shift+Tab");
      // Safari scrolls to what has the focus a moment after it moves.
      await settle(page);
      const at = await page.evaluate(() => {
        const el = document.activeElement!;
        const top = document.querySelector("[data-topbar]")!;
        if (el === document.body || top.contains(el) || el.closest(".site-nav")) return null;
        const r = el.getBoundingClientRect();
        return { what: el.getAttribute("aria-label") ?? el.textContent, under: r.width > 1 && r.bottom > 0 && r.top < top.getBoundingClientRect().bottom };
      });
      if (at) reached++;
      expect(at?.under ?? false, `Shift+Tab ${i + 1}: ${at?.what}`).toBe(false);
    }
    expect(reached).toBeGreaterThan(20);
    // The bar's own controls are always in view, so a press on one leaves the page where it is, there and back.
    await page.evaluate(() => window.scrollTo({ top: 700, behavior: "instant" }));
    await pressInPlace(page, bar(page).getByRole("button", { name: "Menu" }));
    await expect(bar(page).locator(".xe-pop-panel").filter({ visible: true })).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(bar(page).locator(".xe-pop-panel").filter({ visible: true })).toHaveCount(0);
    await settle(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(700);
  });

  test("a graph's button is glass on the page and solid once it has gone under the bar; a wrong Web address is solid in either place", async ({ page }) => {
    await openTiming(page, "case-study", { full: true });
    await settle(page);
    const doc = await docNow(page);
    const chip = frame(page, doc.sections.find((s) => s.kind === "graph")!.id).locator(".xe-fig-chip");
    // The graph is low on this page, which ends before its button can reach the bar on a machine whose lines sit a little closer.
    await page.evaluate(() => void (document.body.style.paddingBottom = "100vh"));
    const topAt = async (top: number) => {
      const at = await chip.evaluate((el, top) => {
        window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: "instant" });
        return el.getBoundingClientRect().top;
      }, top);
      expect(Math.abs(at - top), `the button is at ${at}px, asked for ${top}px`).toBeLessThan(1);
    };
    await topAt(300);
    await expect.poll(async () => (await glassOf(chip)).blur).toBe(BLUR);
    for (const top of [40, 4]) {
      await topAt(top);
      await expect.poll(async () => (await glassOf(chip)).blur, `at ${top}px`).toBe("none");
      expect((await glassOf(chip)).share, `at ${top}px`).toBe(1);
      await topAt(300);
      await expect.poll(async () => (await glassOf(chip)).blur, "back on the page").toBe(BLUR);
    }
    const n = doc.sections.findIndex((s) => s.kind === "link");
    await page.evaluate((i) => window.__exhbtEditor!.setAt(`sections.${i}.href`, "http://example.com"), n);
    const wrong = frame(page, doc.sections[n]!.id).locator(".xe-fig-chip");
    await expect(wrong).toHaveAttribute("data-missing", "");
    expect(await glassOf(wrong)).toMatchObject({ blur: "none", share: 1 });
  });
});

test.describe("the top bar, axe", () => {
  const scan = async (page: Page, label: string) => {
    const { violations } = await new AxeBuilder({ page }).include("[data-topbar]").withTags(WCAG).analyze();
    expect(violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  };

  test("no violations with each panel open, on a desktop and on a phone", async ({ page }) => {
    await openDoc(page, freshName("tbaxe"), flaggedDoc());
    await scan(page, "at rest");
    await bar(page).getByRole("button", { name: /^Layout:/ }).click();
    await scan(page, "layout menu");
    await page.keyboard.press("Escape");
    await bar(page).getByRole("button", { name: "1 number to check" }).click();
    await scan(page, "things to fix");
    await page.keyboard.press("Escape");
    await openMenu(page);
    await scan(page, "menu");
    await page.keyboard.press("Escape");

    await page.setViewportSize({ width: 390, height: 844 });
    await scan(page, "phone at rest");
    await openMenu(page);
    await scan(page, "phone menu");
    await bar(page).getByRole("button", { name: /^Layout:/ }).click();
    await scan(page, "phone layout menu");
    await page.keyboard.press("Escape");
    await bar(page).getByRole("button", { name: "1 number to check" }).click();
    await scan(page, "phone things to fix");
  });
});
