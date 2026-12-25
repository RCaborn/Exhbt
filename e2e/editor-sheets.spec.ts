import AxeBuilder from "@axe-core/playwright";
import { expect, pressFocuses, test, type Page } from "./editor-test";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { openBankingDoc } from "../lib/exhbt/sample";
import { atRest, BLUR, docNow, field, freshName, glassOf, jump, openDoc, openNew, READY, readStored, typeIn, waitSaved } from "./page-editor";
import { portfolioHost } from "../lib/hosts";
import { closePayments } from "./payments-closed";
import { uniqueBytes } from "./unique-bytes";

/*
 * The edit-on-page editor's sheets (decision 0026, "What the page does not draw"): review and publish,
 * card and link details, and the work. Each is a native dialog: it traps focus, closes on Escape, gives
 * the focus back, and fills the screen on a phone.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const PDF = { name: "report.pdf", mimeType: "application/pdf", buffer: uniqueBytes(Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n")) };
const PDF2 = { name: "second.pdf", mimeType: "application/pdf", buffer: uniqueBytes(Buffer.from("%PDF-1.4\n2 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n")) };

const sheet = (page: Page, name: string) => page.locator(`dialog[data-sheet="${name}"]`);
const openUi = (page: Page, name: string) => page.evaluate((n) => window.__exhbtUi!.open(n as "publish"), name);
const openPublish = async (page: Page) => {
  await page.getByRole("button", { name: "Review and publish" }).click();
  await expect(sheet(page, "publish")).toBeVisible();
};

/** Puts a whole doc in the editor (an edit like any other) and waits for it to be saved. */
async function setDoc(page: Page, id: string, doc: ExhbtDoc) {
  await page.evaluate((d) => window.__exhbtEditor!.patchDoc(() => d), doc as never);
  await waitSaved(page, id);
}

const complete = (extra: Partial<ExhbtDoc> = {}): ExhbtDoc => ({ ...openBankingDoc, ...extra }) as ExhbtDoc;

test.describe("review and publish", () => {
  test("a complete exhbt: the sheet says where it goes; tick, Publish, live on the portfolio, the address and the portfolio open; then a change and Publish changes", async ({ page }) => {
    const user = freshName("pub");
    const id = await openNew(page, user);
    await setDoc(page, id, complete());
    await openPublish(page);
    const s = sheet(page, "publish");
    await expect(s.getByRole("button", { name: "Publish", exact: true })).toBeVisible();
    // Before publishing it says where the exhbt goes: on the portfolio, with a link of its own (development serves a portfolio at /p/<username>).
    await expect(s.getByTestId("where-it-goes")).toHaveText(`Publishing puts this project on your exhbt at /p/${user}, with its own link to send with applications. Anyone can read it there, and search engines can list it unless you hide your exhbt from them.`);
    await expect(s.getByTestId("where-it-goes").getByRole("link")).toHaveAttribute("href", `/p/${user}`);
    await s.getByLabel("This is my work, and the numbers are true").check();
    await s.getByRole("button", { name: "Publish", exact: true }).click();
    // A first publish ends on the finish (components/finish): its first line, the address, View it, Copy link and the one next step.
    const done = s.locator('[data-finish="live"]');
    await expect(done.getByRole("heading", { level: 2, name: "It's live on your exhbt." })).toBeFocused();
    await expect(s.getByText("It's live on your exhbt.")).toBeVisible();
    await expect(done.locator("[data-finish-address]")).toContainText(portfolioHost(user));
    await expect(s.getByTestId("where-it-goes")).toHaveCount(0);
    expect((await page.request.get(`/p/${user}`)).status()).toBe(200);
    const view = s.getByRole("link", { name: "View it" });
    const href = (await view.getAttribute("href"))!;
    expect(href).toMatch(new RegExp(`^/p/${user}/[a-z0-9-]+$`));
    await expect(done.locator("[data-finish-address]")).toContainText(`/${href.split("/").pop()!}`);
    await expect(s.getByRole("button", { name: /Copy link/ })).toBeVisible();
    await expect(done.getByRole("heading", { level: 3, name: "How it looks when you paste it" })).toBeVisible();
    await expect(done.locator("[data-finish-preview]").getByRole("img")).toHaveAttribute("src", new RegExp(`^${href}/preview\\.png\\?v=\\d{13}$`));
    await expect(done.locator("[data-finish-preview]")).toContainText(`${openBankingDoc.title} · `);
    await expect(done.locator("[data-finish-preview]")).toContainText(portfolioHost(user));
    await expect(s.getByRole("link", { name: "Add your next project" })).toHaveAttribute("href", "/exhbts/new");
    const live = await page.request.get(href);
    expect(live.status()).toBe(200);

    // Escape closes the finish and the sheet with it, and the focus is back on "Review and publish".
    // The status changed with no reload: the button now says so, and a change goes live with it.
    await page.keyboard.press("Escape");
    await expect(s).toBeHidden();
    await expect(done).toHaveCount(0);
    // (In Safari a pressed button never has the focus to be given back: the publish sheet names the button itself.)
    await expect(page.getByRole("button", { name: "Review and publish" })).toBeFocused();
    const title = field(page, "title");
    await title.click();
    await page.keyboard.press("End");
    await page.keyboard.type(" Updated.");
    await waitSaved(page, id);
    await openPublish(page);
    await expect(s.getByText(/^Live at /)).toBeVisible();
    await s.getByRole("button", { name: "Publish changes" }).click();
    // Publishing changes to a live exhbt stays in the sheet: no finish.
    await expect(s.getByText("Your changes are live on your exhbt.")).toBeVisible();
    await expect(done).toHaveCount(0);
    const stored = await readStored(page, id);
    expect(stored.published?.title).toContain("Updated.");
  });

  test("an incomplete exhbt: the reasons show, Show me lands in the first field to fix, and Confirmed by is hollow until the tick", async ({ page }) => {
    await openNew(page, freshName("inc"));
    await expect(page.getByText("Not confirmed yet")).toBeVisible();
    await openPublish(page);
    const s = sheet(page, "publish");
    await expect(s.getByText(/things? to fix before this can go live\./)).toBeVisible();
    await s.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(s.locator("[role=status] li").first()).toBeVisible();
    await s.getByRole("button", { name: "Show me" }).first().click();
    await expect(s).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-path") ?? document.activeElement?.closest("[data-path]")?.getAttribute("data-path"))).toBe("title");

    await openPublish(page);
    await s.getByLabel("This is my work, and the numbers are true").check();
    await page.keyboard.press("Escape");
    // A page that holds no number yet is confirmed as the work it is, and never as "every number".
    await expect(page.getByText(/^Confirmed by \S+$/)).toBeVisible();
    await expect(page.getByText(/confirmed every number/)).toHaveCount(0);
    // The first number typed changes what the tick says there and then, wherever on the page it is, and so does taking the last one out.
    await typeIn(page, "sections.0.items.0", "Waits fell to 4 minutes");
    await expect(page.getByText(/^\S+ confirmed every number$/)).toBeVisible();
    await typeIn(page, "sections.0.items.0", "Waits fell");
    await expect(page.getByText(/^Confirmed by \S+$/)).toBeVisible();
    await expect(page.getByText(/confirmed every number/)).toHaveCount(0);
  });

  test("one flagged number: it is listed, That's right, the tick, Publish gives It's live on your portfolio.", async ({ page }) => {
    const id = await openNew(page, freshName("flag"));
    await setDoc(page, id, complete({ unverified: ["18%"] }));
    await openPublish(page);
    const s = sheet(page, "publish");
    const list = s.getByRole("list", { name: "Numbers to check" });
    await expect(list).toContainText("Check this number: 18%");
    await list.getByRole("button", { name: "That's right: 18%" }).click();
    await expect(list).toBeHidden();
    await s.getByLabel("This is my work, and the numbers are true").check();
    await s.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(s.getByText("It's live on your exhbt.")).toBeVisible();
  });

  test("a Free plan sees the preview-only words and no Publish button", async ({ page }) => {
    await openDoc(page, freshName("free"), complete(), { plan: "free" });
    await openPublish(page);
    const s = sheet(page, "publish");
    await expect(s.getByText("This project is a preview only: nobody else can see it.")).toBeVisible();
    await expect(s.getByRole("button", { name: /^Publish/ })).toHaveCount(0);
  });

  test("Free while nobody can pay: Review says Nothing to fix. above Saved, lists a flagged number in its place, and gives the focus back", async ({ page }) => {
    await closePayments(page);
    const { id } = await openDoc(page, freshName("freereview"), complete(), { plan: "free" });
    const review = page.getByRole("button", { name: "Review", exact: true });
    await review.click();
    const s = sheet(page, "publish");
    await expect(s).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Review", exact: true })).toBeVisible();
    const nothing = s.getByText("Nothing to fix.", { exact: true });
    const saved = s.getByRole("heading", { level: 3, name: "Saved. Only you can see it." });
    await expect(nothing).toBeVisible();
    await expect(saved).toBeVisible();
    const [a, b] = await Promise.all([nothing.boundingBox(), saved.boundingBox()]);
    expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y);
    await expect(s.getByRole("list", { name: "Numbers to check" })).toHaveCount(0);
    await expect(s.getByRole("button", { name: /^Publish/ })).toHaveCount(0);

    // A number the files don't show is something to check, as the bar says: the paid sheet's own list, and no "Nothing to fix.".
    await page.evaluate(() => window.__exhbtEditor!.patchDoc((d) => ({ ...d, unverified: ["18%"] })));
    const list = s.getByRole("list", { name: "Numbers to check" });
    await expect(list).toContainText("Check this number: 18%");
    await expect(nothing).toHaveCount(0);
    await list.getByRole("button", { name: "That's right: 18%" }).click();
    await expect(list).toBeHidden();
    await expect(nothing).toBeVisible();
    // The pressed button went with the list, and the focus stays in the sheet, which is modal: never on the page behind it.
    await expect.poll(() => s.evaluate((d) => d !== document.activeElement && d.contains(document.activeElement))).toBe(true);
    // It is on what took the list's place, which is read out as it takes the focus.
    const reviewed = s.locator("[data-review]");
    await expect(reviewed).toBeFocused();
    await expect(reviewed).toHaveText("Nothing to fix.");
    // The confirmation is a change like any other: Saved once the server has it.
    await expect(saved).toBeVisible();
    await waitSaved(page, id);
    expect((await readStored(page, id)).working.unverified ?? []).toEqual([]);

    // Escape closes it, and the focus is back on Review.
    await page.keyboard.press("Escape");
    await expect(s).toBeHidden();
    await expect(review).toBeFocused();
  });

  test("Unpublish asks once, then the exhbt goes back to a draft", async ({ page }) => {
    const { url } = await openDoc(page, freshName("unpub"), complete());
    expect((await page.request.get(url)).status()).toBe(200);
    await openPublish(page);
    const s = sheet(page, "publish");
    await s.getByRole("button", { name: "Unpublish" }).click();
    await s.getByRole("button", { name: "Yes, unpublish" }).click();
    await expect.poll(async () => (await page.request.get(url)).status()).toBe(404);
    await expect(s.getByRole("button", { name: "Publish", exact: true })).toBeVisible();
  });
});

test.describe("card and link details", () => {
  test("the summary shows on the tile beside it and is saved; a long one has no limit of its own", async ({ page }) => {
    const id = await openNew(page, freshName("card"));
    await openUi(page, "card");
    const s = sheet(page, "card");
    const summary = s.getByLabel("One-sentence summary");
    await expect(s.getByText("What you found, in one sentence. Shown on this project's card on your exhbt.")).toBeVisible();
    await summary.fill("Waits fell by two thirds.");
    await expect(s.getByTestId("tile-summary")).toHaveText("Waits fell by two thirds.");
    await s.getByLabel("Headline number", { exact: true }).fill("-18%");
    await s.getByLabel("What the number measures").fill("missed appointments");
    await expect(s.locator("[data-headline]")).toContainText("-18%");
    await waitSaved(page, id);
    const stored = (await readStored(page, id)).working;
    expect(stored.summary).toBe("Waits fell by two thirds.");
    expect(stored.headline).toEqual({ value: "-18%", label: "missed appointments" });

    // No word limit of its own (decision 0030): 30 words, past the 25 it was held to, show no issue and no count against a
    // limit. Its words count towards the page's 200.
    await summary.fill(Array.from({ length: 30 }, (_, i) => `word${i}`).join(" "));
    await expect(s.getByTestId("tile-summary")).toContainText("word29");
    await expect(summary).not.toHaveAttribute("aria-invalid");
    await expect(s.getByText(/Keep the summary/)).toHaveCount(0);
    await expect(s.getByText(/\d+ \/ \d+ words/)).toHaveCount(0);
  });

  test("a long summary leaves nothing to fix: the publish sheet lists no issue for it, and it goes live", async ({ page }) => {
    const id = await openNew(page, freshName("cardlong"));
    await setDoc(page, id, complete({ summary: Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ") }));
    await openPublish(page);
    const s = sheet(page, "publish");
    await expect(s.getByRole("button", { name: "Show me" })).toHaveCount(0);
    await s.getByLabel("This is my work, and the numbers are true").check();
    await s.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(s.getByText("It's live on your exhbt.")).toBeVisible();
  });
});

test.describe("the work", () => {
  test("a link and its name appear on the sidebar button", async ({ page }) => {
    const id = await openNew(page, freshName("work"));
    const button = page.getByRole("button", { name: "Add the work" });
    await button.click();
    const s = sheet(page, "work");
    await s.getByLabel("Link to the work").fill("https://example.com/report");
    await s.getByLabel("Name on the button").fill("Final report");
    await expect(s.getByLabel("Link to the work")).toHaveAttribute("data-path", "evidence");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "See the work: Final report" })).toBeVisible();
    await waitSaved(page, id);
    expect((await readStored(page, id)).working.evidence).toEqual({ kind: "link", href: "https://example.com/report", label: "Final report" });
  });

  test("a file can be attached, replaced and removed; Undo brings it back", async ({ page }) => {
    const id = await openNew(page, freshName("workfile"));
    await page.getByRole("button", { name: "Add the work" }).click();
    const s = sheet(page, "work");
    await s.getByLabel("Choose a file").setInputFiles(PDF);
    await expect(s.getByText("File attached:")).toContainText("report.pdf");
    const first = (await docNow(page)).evidence;
    expect(first).toMatchObject({ kind: "file", label: "report.pdf" });

    await s.getByLabel("Choose a file").setInputFiles(PDF2);
    await expect(s.getByText("File attached:")).toContainText("second.pdf");
    const second = (await docNow(page)).evidence as { fileId: string };
    expect(second.fileId).not.toBe((first as { fileId: string }).fileId);

    await s.getByRole("button", { name: "Remove the file" }).click();
    await expect(s.getByLabel("Link to the work")).toBeVisible();
    expect((await docNow(page)).evidence).toBeUndefined();
    await page.evaluate(() => window.__exhbtEditor!.undo());
    await expect(s.getByText("File attached:")).toContainText("second.pdf");
    expect(((await docNow(page)).evidence as { fileId: string }).fileId).toBe(second.fileId);
    await waitSaved(page, id);
    expect(((await readStored(page, id)).working.evidence as { fileId: string }).fileId).toBe(second.fileId);
  });
});

test.describe("every sheet", () => {
  const OPEN: Record<string, (page: Page) => Promise<void>> = {
    publish: async (page) => void (await page.getByRole("button", { name: "Review and publish" }).click()),
    work: async (page) => void (await page.getByRole("button", { name: "Add the work" }).click()),
    card: async (page) => {
      const opener = page.getByRole("button", { name: "Review and publish" });
      await opener.focus();
      await openUi(page, "card");
    },
  };

  for (const name of ["publish", "card", "work"]) {
    test(`${name}: traps focus, closes on Escape, gives the focus back, fills a phone, and has no axe violations`, async ({ page }) => {
      await openNew(page, freshName(`sh${name}`));
      await OPEN[name]!(page);
      const s = sheet(page, name);
      await expect(s).toBeVisible();
      await expect(s).toHaveAttribute("aria-labelledby", /.+/);

      // The sheet slides in from its edge; axe reads it once it has arrived.
      await atRest(page);
      const { violations } = await new AxeBuilder({ page }).include(`dialog[data-sheet="${name}"]`).withTags(WCAG).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);

      for (let i = 0; i < 14; i++) {
        await page.keyboard.press("Tab");
        // A modal dialog makes the page behind it inert: the focus is in the sheet, or has left the page for the browser's own controls (body).
        expect(
          await page.evaluate((n) => {
            const a = document.activeElement;
            return !a || a === document.body || Boolean(a.closest(`dialog[data-sheet="${n}"]`));
          }, name),
        ).toBe(true);
      }

      await page.setViewportSize({ width: 390, height: 800 });
      const box = (await s.boundingBox())!;
      expect(Math.round(box.width)).toBe(390);
      expect(Math.round(box.height)).toBe(800);
      await page.setViewportSize({ width: 1280, height: 800 });

      const opener = await page.evaluate(() => (document.activeElement ? 1 : 0));
      expect(opener).toBe(1);
      await page.keyboard.press("Escape");
      await expect(s).toBeHidden();
      const back = name === "publish" ? "Review and publish" : name === "work" ? "Add the work" : "Review and publish";
      // The card sheet's opener was given the focus and the publish sheet names its own; the work sheet's was pressed, and in Safari a pressed button never has the focus to be given back.
      if (pressFocuses || name !== "work") await expect(page.getByRole("button", { name: back })).toBeFocused();
    });
  }
});

test("a sheet's head is glass and stays while its form goes under it, and a control with the focus is never behind it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 420 });
  await openDoc(page, freshName("shglass"), complete());
  await page.locator(".xe-fig-chip", { hasText: "Edit figures" }).first().click();
  const s = page.locator(`${READY} dialog[open], dialog[open]`).first();
  await expect(s).toBeVisible();
  await atRest(page);
  const head = s.locator(".xe-sheet-head");
  expect(await glassOf(head, "::before")).toMatchObject({ blur: BLUR, ground: "rgba(255, 255, 255, 0.74)" });
  expect(await glassOf(s)).toMatchObject({ blur: "none", ground: "rgb(255, 255, 255)" });
  const at = (await head.boundingBox())!;
  await s.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  expect(await s.evaluate((el) => el.scrollTop)).toBeGreaterThan(at.height);
  expect(await head.boundingBox()).toEqual(at);
  // Back up the form, as Shift and Tab goes: each control stops clear of the head.
  const hidden = await s.locator(".xe-sheet-body").evaluate(async (form, foot) => {
    const out: string[] = [];
    for (const el of [...form.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea")].reverse()) {
      el.focus();
      // Safari scrolls to what has the focus a moment after it moves.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      if (document.activeElement === el && el.getClientRects().length > 0 && el.getBoundingClientRect().top < foot) out.push(el.getAttribute("aria-label") ?? el.textContent ?? el.tagName);
    }
    return out;
  }, at.y + at.height);
  expect(hidden).toEqual([]);
  await page.keyboard.press("Escape");
});

test.describe("how a sheet arrives", () => {
  /**
   * Opens a sheet as its button does and reads it as it opens, before its first frame is drawn: what is moving on it,
   * where its right side is against the edge of the window, and whether the focus is in it. Read in the page the moment
   * the sheet's `open` is set (a MutationObserver), so a slide can't end before the test looks: in CI's WebKit the
   * first frame can come after the slide is over (decision 0039). Measuring the sheet first brings its styles up to
   * date, so its slide has begun when it is listed.
   */
  const asItOpens = (page: Page, name: string) =>
    page.evaluate(
      (n) =>
        new Promise<{ moving: string[]; right: number; edge: number; focusIn: boolean }>((done) => {
          new MutationObserver((changes, watch) => {
            const d = changes.map((c) => c.target as HTMLDialogElement).find((t) => t.matches(`dialog[data-sheet="${n}"]`) && t.open);
            if (!d) return;
            watch.disconnect();
            const right = d.getBoundingClientRect().right;
            const moving = d.getAnimations().map((a) => (a as CSSTransition).transitionProperty);
            done({ moving, right, edge: document.documentElement.clientWidth, focusIn: d.contains(document.activeElement) });
          }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["open"] });
          window.__exhbtUi!.open(n as "card");
        }),
      name,
    );

  type Held = Window & { __landed: { id: string; out: boolean }[]; __letGo?: () => void };
  /**
   * Holds a sheet's slide where it starts, the moment the sheet's `open` is set and before its first frame is drawn (as
   * `asItOpens` reads it), so whatever goes into it goes in while it is on its way; and notes, each time something in it
   * takes the focus, whether the sheet was still out past the edge. Set before the sheet is opened.
   */
  const holdSlide = (page: Page, name: string) =>
    page.evaluate((n) => {
      const w = window as unknown as Held;
      w.__landed = [];
      const open = () => document.querySelector<HTMLDialogElement>(`dialog[data-sheet="${n}"][open]`);
      document.addEventListener("focusin", (e) => {
        const d = open();
        if (d?.contains(e.target as Node)) w.__landed.push({ id: (e.target as HTMLElement).id, out: d.getBoundingClientRect().right > document.documentElement.clientWidth + 1 });
      });
      new MutationObserver((changes, watch) => {
        const d = changes.map((c) => c.target as HTMLDialogElement).find((t) => t.matches(`dialog[data-sheet="${n}"]`) && t.open);
        if (!d) return;
        watch.disconnect();
        d.getBoundingClientRect();
        const slide = d.getAnimations();
        slide.forEach((a) => a.pause());
        w.__letGo = () => slide.forEach((a) => a.play());
      }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["open"] });
    }, name);
  /** The held sheet, read while it is held: its slide's state, whether it is still out past the edge, what has scrolled sideways, and what took the focus in it. */
  const whileHeld = (page: Page, name: string) =>
    page.evaluate((n) => {
      const d = document.querySelector<HTMLDialogElement>(`dialog[data-sheet="${n}"][open]`)!;
      return {
        slide: d.getAnimations().map((a) => a.playState),
        out: d.getBoundingClientRect().right > document.documentElement.clientWidth + 1,
        sideways: [window.scrollX, d.scrollLeft],
        landed: (window as unknown as Held).__landed,
      };
    }, name);
  const letGo = (page: Page) => page.evaluate(() => (window as unknown as Held).__letGo!());
  /** A sheet at rest with a field in it: its right side against the window's edge, the field inside it and focused, and nothing scrolled sideways. */
  const atRestWith = (page: Page, name: string, fieldId: string) =>
    sheet(page, name).evaluate((d, f) => {
      const box = d.getBoundingClientRect();
      const el = document.getElementById(f)!;
      const field = el.getBoundingClientRect();
      return {
        right: Math.round(box.right) - document.documentElement.clientWidth,
        inside: field.left >= box.left && field.right <= box.right,
        focused: document.activeElement === el,
        sideways: [window.scrollX, d.scrollLeft],
      };
    }, fieldId);

  test("a sheet slides in from the edge it stands on and comes to rest there, with the focus in it from its first frame and nothing scrolled sideways; it closes at once", async ({ page }) => {
    await openNew(page, freshName("shslide"));
    const first = await asItOpens(page, "card");
    // As it opens it is on its way in: its one movement is a slide, it is still out past the edge, and the focus is already in it.
    expect(first.moving).toEqual(["transform"]);
    expect(first.right).toBeGreaterThan(first.edge + 1);
    expect(first.focusIn).toBe(true);
    await atRest(page);
    const rest = await sheet(page, "card").evaluate((d) => ({
      transform: getComputedStyle(d).transform,
      right: Math.round(d.getBoundingClientRect().right),
      focusIn: d.contains(document.activeElement),
      sideways: [window.scrollX, d.scrollLeft],
    }));
    expect(rest).toEqual({ transform: "none", right: first.edge, focusIn: true, sideways: [0, 0] });
    // Shut as its Close button shuts it: at that same moment it is no longer drawn, and nothing moves.
    const shut = await sheet(page, "card").evaluate((d) => {
      (d as HTMLDialogElement).close();
      return { display: getComputedStyle(d).display, moving: d.getAnimations().length };
    });
    expect(shut).toEqual({ display: "none", moving: 0 });
  });

  test("under reduced motion a sheet opens at rest: nothing moves on its first frame, and it is in its place", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openNew(page, freshName("shstill"));
    const first = await asItOpens(page, "card");
    expect(first.moving).toEqual([]);
    expect(Math.round(first.right)).toBe(first.edge);
  });

  test("Show me into a sheet: the cursor goes into its field while the sheet slides in, nothing scrolls sideways, and at rest the field is inside it", async ({ page }) => {
    const id = await openNew(page, freshName("shshow"));
    // A link to the work without https:// is the one thing to fix, and it is fixed in the work sheet.
    await setDoc(page, id, complete({ evidence: { kind: "link", href: "example.com/report.pdf", label: "Report" } }));
    await openPublish(page);
    const s = sheet(page, "publish");
    await s.getByRole("button", { name: "Publish", exact: true }).click();
    await holdSlide(page, "work");
    await s.getByRole("button", { name: "Show me" }).first().click();
    await expect(page.locator("#evidence-href")).toBeFocused();
    // Held where its slide starts: the cursor went in while the sheet was out past the edge, and nothing scrolled sideways.
    expect(await whileHeld(page, "work")).toEqual({ slide: ["paused"], out: true, sideways: [0, 0], landed: expect.arrayContaining([{ id: "evidence-href", out: true }]) });
    await letGo(page);
    await atRest(page);
    expect(await atRestWith(page, "work", "evidence-href")).toEqual({ right: 0, inside: true, focused: true, sideways: [0, 0] });
  });

  test("a jump to a field in a sheet, as Things to fix makes: the cursor goes into it while the sheet slides in, nothing scrolls sideways, and at rest the field is inside it", async ({ page }) => {
    const id = await openNew(page, freshName("shjump"));
    await setDoc(page, id, complete());
    await holdSlide(page, "card");
    await jump(page, "summary");
    await expect(page.locator("#summary")).toBeFocused();
    // The jump scrolls the field into view and then focuses it (jump.ts), all while the sheet is held out past the edge.
    expect(await whileHeld(page, "card")).toEqual({ slide: ["paused"], out: true, sideways: [0, 0], landed: expect.arrayContaining([{ id: "summary", out: true }]) });
    await letGo(page);
    await atRest(page);
    expect(await atRestWith(page, "card", "summary")).toEqual({ right: 0, inside: true, focused: true, sideways: [0, 0] });
  });
});

test.afterEach(async ({ page }) => {
  await expect(page.locator(READY)).toBeAttached();
});

test("over the page, with no sheet open, the same question is a panel of glass that takes no focus", async ({ page }) => {
  await openNew(page, freshName("matchglass"));
  await field(page, "title").click();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("exhbt:file-match", { detail: { matchId: "m", fileName: "poster.pdf", name: "" } })));
  const prompt = page.getByTestId("match-prompt");
  await expect(prompt.getByRole("heading", { name: "This file is already on someone else's project" })).toBeVisible();
  expect(await glassOf(prompt)).toMatchObject({ blur: BLUR, ground: "rgba(255, 255, 255, 0.92)" });
  expect(await prompt.evaluate((el) => el.contains(document.activeElement))).toBe(false);
  await prompt.getByRole("button", { name: "Decide later" }).click();
  await expect(prompt).toHaveCount(0);
});

test.describe("a file already on someone else's exhbt, attached in the work sheet", () => {
  test("the question appears above the sheet and can be answered without closing it; the focus goes in and comes back", async ({ page }) => {
    const notes = Buffer.from(`Survey of 412 patients about reminders, cleaned in Python. Ref ${freshName("n")}.`);
    // The owner uploads it to their exhbt.
    const ownerId = await openNew(page, freshName("orig"));
    const ticket = await page.request.post("/api/files/upload-url", { data: { name: "report.txt", mime: "text/plain", bytes: notes.length, kind: "evidence", exhbtId: ownerId } });
    expect(ticket.ok()).toBe(true);
    const { fileId, uploadUrl } = (await ticket.json()) as { fileId: string; uploadUrl: string };
    expect((await page.request.put(uploadUrl, { data: notes, headers: { "content-type": "text/plain" } })).status()).toBe(200);
    expect((await page.request.post(`/api/files/${fileId}/complete`)).ok()).toBe(true);

    // Someone else attaches the same file as their work.
    await openNew(page, freshName("str"));
    await page.getByRole("button", { name: "Add the work" }).click();
    const s = sheet(page, "work");
    await expect(s).toBeVisible();
    await s.locator("input[aria-label='Choose a file']").setInputFiles({ name: "my-report.txt", mimeType: "text/plain", buffer: notes });
    const prompt = page.getByTestId("match-prompt");
    await expect(prompt.getByRole("heading", { name: "This file is already on someone else's project" })).toBeVisible();
    // Above the sheet, with the focus in it, and a real press reaches it (no `intercepts pointer events`).
    await expect(prompt.getByRole("button", { name: "Ask to join" })).toBeFocused();
    expect(await prompt.evaluate((el) => el.matches(":modal"))).toBe(true);
    // Over a sheet it is a dialog, so solid (decision 0043).
    expect(await glassOf(prompt)).toMatchObject({ blur: "none", ground: "rgb(255, 255, 255)" });
    await prompt.getByRole("button", { name: "Ask to join" }).click();
    await expect(prompt.getByLabel(/Your part in it/)).toBeVisible();
    await expect(s).toBeAttached();
    await prompt.getByRole("button", { name: "Back" }).click();
    await prompt.getByRole("button", { name: "Decide later" }).click();
    await expect(prompt).toHaveCount(0);
    // Back in the sheet, which stayed open with the file attached, the focus inside it.
    await expect(s).toBeVisible();
    await expect(s.getByText("File attached:")).toBeVisible();
    expect(await s.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(s).toBeHidden();
  });
});
