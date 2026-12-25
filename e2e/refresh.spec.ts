import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page, Route } from "@playwright/test";
import { STRIP_COOKIE } from "../components/portfolio-editor/bar/strip-cookie";
import { withLinks, NORTHFIELD } from "./fixtures/job-links";
import { FULL, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { buildAhead, holdBack, withoutFinish } from "./helpers";
import { atRest } from "./page-editor";
import { call, changeWith, choosePage, countActions, expect, fresh, HOME, inWords, lowContrast, saveState, setKind, settle, signIn, stateNow, test, textbox, typeIn, uiNow, undoLabel, waitReady, waitSaved } from "./portfolio-editor";
import { bothDrawn, card, copy, drawn, line, lineAt, lineSeenAt, looksIn, LOOKS_OUT, offer, openRefresh, press, REFRESH_ON, said, sentToVisitor, showMe, tell, tryOn, view } from "./refresh-page";

/*
 * "Refresh your page" on a laptop (decision 0055): the offer under the bar, the view a new look is tried on in, what is said
 * afterwards, and the Look menu's two lines. The founders' rule is that nothing a visitor sees changes until the student
 * presses Use, and that Undo puts back exactly what was there. By touch it is e2e/refresh-phone.spec.ts, what the server sends
 * is e2e/refresh-server.spec.ts, and the rules with no page open are e2e/refresh-rules.spec.ts.
 */

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/account", "/portfolio", "/p/nobody", "/p/nobody/nothing", "/api/portfolio/put-away"]);
});

/** A page in an earlier look, with a photo and four projects, some with a graph the engine drew. */
async function earlierPage(tag: string, look = "classic", more: Partial<PortfolioFixture> = {}): Promise<PortfolioFixture> {
  const f = await tilePage(fresh(FULL, tag).username, look, { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
  return { ...f, ...more, person: { ...f.person, photo: true } };
}

const bar = (page: Page) => page.getByRole("toolbar", { name: "Your exhbt" });
const lines = (page: Page) => page.locator(".pe-refresh-lines");
/** Opens the view from the Look menu. */
async function fromTheMenu(page: Page, look = "plate") {
  await bar(page).getByRole("button", { name: "Look", exact: true }).click();
  await lines(page).getByRole("button", { name: /^(New looks|A new look)/ }).click();
  await bothDrawn(page, look);
}
/** Puts the look that is being tried on their page. */
async function use(page: Page, name = "Plate") {
  await press(view(page), `Use ${name}`);
  await expect(view(page)).toHaveCount(0);
}
const undoOnTheMessage = (page: Page) => page.getByRole("region", { name: "Notifications" }).getByRole("button", { name: "Undo", exact: true });
/** The ring round the pill, which shows a keyboard's user where the focus is: "solid", or "none". */
const ring = (page: Page) => view(page).locator(".pe-try-pill").evaluate((el) => getComputedStyle(el).outlineStyle);
/** Tooltips on the screen. One that nobody asked for would also take the first press of Escape. */
const tooltips = (page: Page) => page.locator('[role="tooltip"]:popover-open');
/** How many messages can be seen. */
const toastsSeen = (page: Page) => page.locator(".astryx-toast").evaluateAll((all) => all.filter((e) => getComputedStyle(e).visibility !== "hidden").length);
/** Holds every save from now on, as a slow connection would, until `release`. */
async function holdSaves(page: Page) {
  const held: Route[] = [];
  let open = false;
  await page.route(/\/portfolio(\?|$)/, (route) => {
    if (open || !route.request().headers()["next-action"]) return route.fallback();
    held.push(route);
  });
  return {
    held,
    release: async () => {
      open = true;
      for (const r of held.splice(0)) await r.continue();
    },
  };
}
const NOT_NOW = "It\u2019s under Look when you want it.";
const BACK = "Your page is back as it was.";

test.describe("The offer", () => {
  test("it is for a page from before the new looks, while a refresh is on for its owner, and for no other page", async ({ page, request }) => {
    const f = await earlierPage("whofor");
    await openRefresh(page, f);
    await expect(offer(page)).toHaveAccessibleName("Something new");
    await expect(offer(page).locator("p")).toHaveText("New looks are in. Try one on your page.");
    await expect(offer(page).getByRole("button")).toHaveText(["Show me", "Not now"]);
    expect(await (await request.get(`/p/${f.username}`)).text()).not.toContain("New looks are in");

    const none = async (why: string, ...told: string[]) => {
      await tell(page, ...told);
      await page.goto("/portfolio");
      await waitReady(page);
      await settle(page);
      await expect(card(page), why).toHaveCount(0);
    };
    await none("an account made since", "/dev/themes?set=on&from=2020-01-01");
    await none("the new looks off", "/dev/themes?set=off");
    if (process.env.EXHBT_REFRESH !== "on") await none("a refresh off", LOOKS_OUT, "/dev/pages?set=story.tiles");
    // Each of those was the reason: as it was at first, it is there again.
    await tell(page, LOOKS_OUT, REFRESH_ON);
    await page.goto("/portfolio");
    await expect(offer(page)).toBeVisible();
    // The step builder has no place for it.
    await setKind(page, "steps");
    await page.goto("/portfolio");
    await expect(page.getByRole("heading", { level: 1, name: "Build your exhbt" })).toBeVisible();
    await expect(page.getByText("New looks are in.")).toHaveCount(0);
  });

  test("a page that is in a new look already is offered nothing", async ({ page }) => {
    await openRefresh(page, await earlierPage("already", "night2"));
    await settle(page);
    await expect(card(page)).toHaveCount(0);
  });

  test("one thing at a time: it waits for the first steps, a look being tried, a visitor's view, a job's page and changes that weren't saved", async ({ page }) => {
    const f = withLinks("oneatatime");
    const { userId } = await openRefresh(page, { ...f, look: "classic", person: { ...f.person, headline: "" } }, { steps: true });
    const steps = page.locator("[data-first-run]");
    await expect(steps).toBeVisible();
    await expect(card(page)).toHaveCount(0);
    await press(steps, "Hide this");
    await expect(offer(page)).toBeVisible();
    await expect(steps).toHaveCount(0);

    await call(page, "previewLook", "plate");
    await expect(card(page), "a look being tried").toHaveCount(0);
    await call(page, "previewLook", null);
    await expect(offer(page)).toBeVisible();

    await call(page, "seeAsVisitor", true);
    await expect(card(page), "a visitor's view").toHaveCount(0);
    await call(page, "seeAsVisitor", false);
    await expect(offer(page)).toBeVisible();

    await choosePage(page, NORTHFIELD);
    await expect(card(page), "a job's page").toHaveCount(0);
    await choosePage(page, "Your exhbt");
    await expect(offer(page)).toBeVisible();

    // A change the browser kept because no save of it landed, as it is when a tab is closed at the wrong moment.
    const state = await stateNow(page);
    const kept = { owner: userId, at: Date.now(), state: { ...state, profile: { ...state.profile, headline: "Kept in this browser" } }, why: "left" };
    await page.evaluate((v) => localStorage.setItem("exhbt-portfolio-unsaved", v), JSON.stringify(kept));
    await page.reload();
    await waitReady(page);
    await expect(page.locator("[data-kept-offer]")).toBeVisible();
    await expect(card(page), "changes that weren't saved").toHaveCount(0);
    await press(page.locator("[data-kept-offer]"), "Leave them out");
    await expect(offer(page)).toBeVisible();
  });

  test("the card the server sent stays where it is as the editor arrives, and the editor doesn't wait for what the card does", async ({ page }) => {
    const editor = await holdBack(page, /PortfolioEditor/);
    // The script alone: the development server also gives it a stylesheet, which every other build takes from the Look menu's (e2e/refresh-rules.spec.ts).
    const parts = await holdBack(page, /portfolio-editor_refresh_parts[^?]*\.js/);
    await openRefresh(page, await earlierPage("arrives"), { wait: false });
    await expect(page.locator('[data-editor="portfolio"][data-loading]').locator(HOME)).toBeVisible();
    await settle(page);
    const places = () =>
      page.evaluate(() => {
        const shown = (sel: string) => [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length > 0);
        const at = (sel: string) => {
          const r = shown(sel)!.getBoundingClientRect();
          return [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 2) / 2);
        };
        return { card: at(".pe-offer"), pictures: at(".pe-offer-fan"), words: at(".pe-offer-words"), buttons: at(".pe-offer-does"), page: at("[data-portfolio-home]").slice(0, 3), says: shown(".pe-offer")!.textContent };
      });
    const was = await places();
    expect(was.card[3], "the card has its styles").toBeLessThan(120);
    expect(await (await page.request.get("/portfolio")).text(), "it is in what the server sends, before any script").toContain("New looks are in.");
    await editor();
    await waitReady(page);
    // The editor is here. The card is still a picture, because the code behind its buttons is on its way.
    await expect(offer(page)).toHaveCount(0);
    expect(await places()).toEqual(was);
    await parts();
    await expect(offer(page)).toBeVisible();
    expect(await places()).toEqual(was);
  });

  test("Not now puts it away for good, here and in their other browser, and changes nothing else", async ({ page, browser, request }) => {
    const f = await earlierPage("notnow");
    const { userId } = await openRefresh(page, f);
    const before = await sentToVisitor(request, `/p/${f.username}`);
    const elsewhere = await (await browser.newContext()).newPage();
    await setKind(elsewhere, "page");
    await tell(elsewhere, LOOKS_OUT, REFRESH_ON);
    await elsewhere.context().addCookies([{ name: STRIP_COOKIE, value: encodeURIComponent(userId), url: test.info().project.use.baseURL! }]);
    await signIn(elsewhere, f.username);
    await expect(offer(elsewhere)).toBeVisible();

    const was = await stateNow(page);
    await press(offer(page), "Not now");
    await expect(card(page)).toHaveCount(0);
    await expect(said(page, NOT_NOW)).toBeVisible();
    // The button had the focus and has gone, so the focus is on the bar and not lost.
    await expect(page.locator("#pe-heading")).toBeFocused();
    expect(await undoLabel(page)).toBeNull();
    await waitSaved(page);
    expect(await stateNow(page)).toEqual({ ...was, arrangement: { ...was.arrangement, refresh: { on: expect.any(String), said: "later" } } });

    // To another page of the app and back, which can hand the editor the page it had before.
    await page.getByRole("link", { name: "Account", exact: true }).first().click();
    await page.waitForURL(/\/account$/);
    await page.goBack();
    await waitReady(page);
    await settle(page);
    await expect(card(page)).toHaveCount(0);
    for (const p of [page, elsewhere]) {
      await p.reload();
      await waitReady(p);
      await settle(p);
      await expect(card(p)).toHaveCount(0);
    }
    expect(await sentToVisitor(request, `/p/${f.username}`)).toBe(before);
    await elsewhere.context().close();
  });
});

test.describe("Trying a new look on", () => {
  test("nobody else gets a different page until they press Use, and Undo gives everybody back the one they had", async ({ page, request }) => {
    const f = { ...withLinks("sameforall"), look: "classic" };
    await openRefresh(page, f);
    const sent = async () => ({ page: await sentToVisitor(request, `/p/${f.username}`), job: await sentToVisitor(request, "/northfield-analyst", f.username) });
    const before = await sent();
    expect(before.job).toContain("Northfield Foods");
    expect(await sent(), "asked for twice, it is the same").toEqual(before);

    const saves = countActions(page);
    await showMe(page);
    for (const id of ["night2", "gallery"]) await tryOn(page, id);
    await line(page).press("End");
    await line(page).press("Home");
    expect(await sent()).toEqual(before);
    expect(saves(), "nothing is saved while they look").toBe(0);

    await use(page, "Gallery");
    await waitSaved(page);
    const after = await sent();
    expect(after.page).toContain('data-theme="gallery"');
    expect(after.job).toContain('data-theme="gallery"');
    await bar(page).getByRole("button", { name: /^Undo/ }).click();
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    expect(await sent()).toEqual(before);
  });

  // Each earlier look as the one they have, and each new one as the one they try.
  for (const [has, tries, name] of [
    [null, "exhbt2", "Exhbt"],
    ["classic", "plate", "Plate"],
    ["notebook", "field", "Field"],
    ["mono", "drawing", "Drawing"],
    ["night", "night2", "Night"],
    ["studio", "ledger2", "Ledger"],
    ["ledger", "logbook", "Logbook"],
    ["bloom", "gallery", "Gallery"],
  ] as const)
    test(`both copies are what a visitor gets, before and after: from ${has ?? "exhbt"} to ${tries}`, async ({ page, browser }) => {
      const f = { ...(await earlierPage(`both${tries}`)), look: has };
      await openRefresh(page, f);
      const visitor = await (await browser.newContext()).newPage();
      await visitor.goto(`/p/${f.username}`);
      const before = await drawn(visitor, HOME);
      expect(before.length).toBeGreaterThan(60);

      await press(offer(page), "Show me");
      await bothDrawn(page);
      if (tries !== "plate") await tryOn(page, tries);
      expect(await drawn(page, `[data-copy="now"] ${HOME}`)).toEqual(before);
      const tried = await drawn(page, `[data-copy="new"] ${HOME}`);
      await use(page, name);
      await waitSaved(page);
      await visitor.reload();
      await expect(visitor.locator(`[data-theme="${tries}"]`).first()).toBeVisible();
      expect(await drawn(visitor, HOME)).toEqual(tried);
      await visitor.context().close();
    });

  test("Undo on the message and Undo in the bar do the same, tiles and star and all, and what is stored is what was", async ({ page }) => {
    await openRefresh(page, await earlierPage("bothundos", "bloom", { featured: "rota" }));
    const was = await stateNow(page);
    expect(was.arrangement).toMatchObject({ themeId: "bloom", featured: expect.any(String), refresh: null });
    expect(was.arrangement.hang ?? null).toBeNull();
    for (const [i, way] of [undoOnTheMessage(page), bar(page).getByRole("button", { name: /^Undo/ })].entries()) {
      if (i === 0) await showMe(page);
      else await fromTheMenu(page);
      await use(page);
      await expect(said(page, "Your new look is live.")).toBeVisible();
      await expect(saveState(page), "the server has it by then").toHaveAttribute("data-save", "saved", { timeout: 100 });
      const worn = await stateNow(page);
      expect(worn.arrangement).toMatchObject({ themeId: "plate", featured: null, refresh: { said: "used", from: "bloom", to: "plate" } });
      expect(Object.keys(worn.arrangement.hang!.size)).toHaveLength(4);
      await waitSaved(page);
      await way.click();
      await expect(said(page, BACK)).toBeVisible();
      await expect(undoOnTheMessage(page)).toHaveCount(0);
      expect(await stateNow(page)).toEqual(was);
      expect(await undoLabel(page)).toBeNull();
      await waitSaved(page);
      await expect(card(page), "they have answered it").toHaveCount(0);
    }
    await page.reload();
    await waitReady(page);
    expect(await stateNow(page)).toEqual(was);
    await settle(page);
    await expect(card(page), "it isn't offered again in this browser").toHaveCount(0);
  });

  test("while the save is slow, nothing says the look is live, and no message comes over the view if they open it again", async ({ page }) => {
    await openRefresh(page, await earlierPage("slowsave"));
    await showMe(page);
    const saves = await holdSaves(page);
    await use(page);
    const inPlate = await stateNow(page);
    await fromTheMenu(page, "exhbt2");
    await page.waitForTimeout(1600);
    expect(await toastsSeen(page)).toBe(0);
    await tryOn(page, "field");
    await use(page, "Field");
    await expect(said(page, "Your page has its new look.")).toBeVisible();
    await expect(page.getByText("Your new look is live.")).toHaveCount(0);
    // Once the server has it, the same message says so, and nobody who had got to its Undo loses their place.
    await undoOnTheMessage(page).focus();
    await saves.release();
    await expect(said(page, "Your new look is live.")).toBeVisible();
    expect(await toastsSeen(page)).toBe(1);
    await expect(undoOnTheMessage(page)).toBeFocused();
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    expect(await stateNow(page)).toEqual(inPlate);
  });

  test("words typed after Use, and a project hidden since, stay as they are after Undo", async ({ page, request }) => {
    const f = await earlierPage("typedsince");
    const { ids } = await openRefresh(page, f);
    const was = await stateNow(page);
    await showMe(page);
    await use(page);
    // The message stays while it is pointed at.
    await said(page, "Your new look is live.").hover();
    await textbox(page, "profile.headline").focus();
    await page.keyboard.press("End");
    await page.keyboard.type(", and tidy graphs");
    await changeWith(page, { hide: [ids.rota!] }, "hid the rota");
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    const headline = `${was.profile.headline}, and tidy graphs`;
    expect(await stateNow(page)).toEqual({ ...was, profile: { ...was.profile, headline }, arrangement: { ...was.arrangement, hidden: [ids.rota] } });
    // It isn't the last thing they did, so it is a step of its own, on top of the one it leaves alone.
    expect(await undoLabel(page)).toBe("went back to Classic professional, Deep green");
    await waitSaved(page);
    const sent = await sentToVisitor(request, `/p/${f.username}`);
    expect(sent).toContain('data-theme="classic"');
    expect(sent).toContain(headline);
  });

  test("on Free it is one look, and nothing says the page is live or that anybody will see it", async ({ page }) => {
    await openRefresh(page, await earlierPage("freelook", "exhbt", { plan: "free", look: null }));
    const heard: string[] = [];
    const hear = async (l: Locator) => void heard.push(await l.innerText());
    await expect(offer(page).locator("p")).toHaveText("A new look is in. See it on your page.");
    await hear(offer(page));
    await press(offer(page), "Show me");
    await bothDrawn(page, "exhbt2");
    await expect(view(page).getByRole("radio")).toHaveCount(0);
    // The two pages are the student's own words.
    for (const part of [".pe-try-bar", ".pe-try-pill", ".pe-try-dock"]) await hear(view(page).locator(part));
    await use(page, "Exhbt");
    await expect(said(page, "Your page has its new look.")).toBeVisible();
    await hear(page.getByRole("region", { name: "Notifications" }));
    await bar(page).getByRole("button", { name: "Look", exact: true }).click();
    await expect(lines(page)).toContainText("Go back to it");
    await hear(lines(page));
    await page.keyboard.press("Escape");
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    await hear(page.getByRole("region", { name: "Notifications" }));
    expect(heard).toHaveLength(7);
    expect(heard.join("\n")).not.toMatch(/\blive\b|visitor|anyone|link|job/i);
  });

  test("it says who will see it before they press: anybody with the link, their job pages, or nobody", async ({ page }) => {
    const seeded = await openRefresh(page, { ...withLinks("whosees"), look: "studio" });
    await showMe(page);
    const before = view(page).locator(".pe-try-does > p");
    await expect(before).toHaveText("Anyone with your link will see it. Your job pages change too.");
    await press(view(page), "Keep mine");
    await expect(view(page)).toHaveCount(0);
    // With every project hidden there is no page for a visitor to open.
    await changeWith(page, { hide: Object.values(seeded.ids) }, "hid every project");
    await fromTheMenu(page);
    await expect(before).toHaveText("Your job pages change too.");
    await use(page);
    await expect(said(page, "Your page has its new look.")).toBeVisible();
  });

  test("the line goes where the keys, the mouse and the two names send it, and says where it is", async ({ page }) => {
    await openRefresh(page, await earlierPage("theline"));
    await showMe(page);
    await expect(line(page)).toBeFocused();
    expect(await ring(page), "a mouse opened it").toBe("none");
    await expect(tooltips(page)).toHaveCount(0);
    await expect(line(page)).toHaveAccessibleName("Compare your page now with Plate");
    /** It says so, it stands there, and the new look begins there, with neither page moved. */
    const stands = async (at: number, says: string) => {
      expect(await lineAt(page)).toBeCloseTo(at, 0);
      await expect(line(page)).toHaveAttribute("aria-valuetext", says);
      if (at > 0 && at < 100) expect(Math.abs((await lineSeenAt(page)) - at), `the line is drawn at ${at}`).toBeLessThan(0.6);
      const [edge, ...pages] = await page.evaluate(() => [".pe-try-cut", '[data-copy="now"]', '[data-copy="new"]'].map((s) => document.querySelector(s)!.getBoundingClientRect().x));
      expect(Math.abs((edge! / 1440) * 100 - at), `the new look begins at ${at}`).toBeLessThan(0.6);
      for (const x of pages) expect(Math.abs(x!), "a page stays put").toBeLessThan(0.6);
    };
    await stands(50, "50% now, 50% Plate");
    for (const [key, at, says] of [
      ["ArrowLeft", 45, "45% now, 55% Plate"],
      ["ArrowRight", 50, "50% now, 50% Plate"],
      ["ArrowUp", 55, "55% now, 45% Plate"],
      ["Home", 0, "All Plate"],
      ["End", 100, "All now"],
    ] as const) {
      await page.keyboard.press(key);
      await stands(at, says);
      expect(await ring(page), "a key moves it").toBe("solid");
    }
    const pill = view(page).locator(".pe-try-pill");
    await press(pill, "All Plate");
    await expect.poll(() => lineAt(page)).toBe(0);
    await press(pill, "All now");
    await expect.poll(() => lineAt(page)).toBe(100);
    await line(page).press("Home");
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
    await stands(50, "50% now, 50% Plate");

    // By its pill, starting on a name: the drop is no press on that name.
    const box = (await pill.getByRole("button", { name: "All now" }).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 288, y, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(450);
    await stands(70, "70% now, 30% Plate");
    // And by the line itself, clear of the pill.
    await page.mouse.move(1008, 200);
    await page.mouse.down();
    await page.mouse.move(432, 210, { steps: 8 });
    await page.mouse.up();
    await stands(30, "30% now, 70% Plate");
    // A quick mouse is far off the line before the line has heard of it, over words that could be picked up.
    await page.mouse.move(432, 700);
    await page.mouse.down();
    await page.mouse.move(864, 860);
    await page.mouse.up();
    await stands(60, "60% now, 40% Plate");
    expect(await page.evaluate(() => String(getSelection()))).toBe("");
    // The name follows the look that is tried.
    await tryOn(page, "night2");
    await expect(line(page)).toHaveAttribute("aria-valuetext", "60% now, 40% Night");

    // Opened with the mouse again. A name is pressed, and Tab back to the line shows where the focus is. It goes on first,
    // because Safari's engine answers no Shift+Tab straight after a press inside a scroller that is a stop itself.
    await press(view(page), "Keep mine");
    await fromTheMenu(page);
    expect(await ring(page)).toBe("none");
    await press(pill, "All now");
    for (const key of ["Tab", "Shift+Tab", "Shift+Tab"]) await page.keyboard.press(key);
    await expect(line(page)).toBeFocused();
    expect(await ring(page), "Tab came back to it").toBe("solid");
  });

  test("with the keyboard alone somebody can open it, move the line, try another look, use it and undo it", async ({ page }) => {
    await openRefresh(page, await earlierPage("keysalone"));
    const was = await stateNow(page);
    /** Presses Tab until this, or one of these, has the focus. */
    const tabTo = async (to: Locator) => {
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        if (await to.evaluateAll((all) => all.some((el) => el === document.activeElement))) return;
      }
      throw new Error(`Tab never comes to ${to}`);
    };
    await tabTo(offer(page).getByRole("button", { name: "Show me", exact: true }));
    await page.keyboard.press("Enter");
    await bothDrawn(page);
    await expect(line(page)).toBeFocused();
    expect(await ring(page)).toBe("solid");
    await expect(tooltips(page)).toHaveCount(0);
    await page.keyboard.press("ArrowLeft");
    expect(await lineAt(page)).toBe(45);
    await tabTo(view(page).getByRole("radio", { name: "Plate", exact: true }));
    await page.keyboard.press("ArrowRight");
    await bothDrawn(page, "field");
    await tabTo(view(page).getByRole("button", { name: "Use Field", exact: true }));
    await page.keyboard.press("Enter");
    await expect(view(page)).toHaveCount(0);
    await expect(said(page, "Your new look is live.")).toBeVisible();
    // The bar is one stop of Tab, with the arrow keys inside it.
    const undo = bar(page).getByRole("button", { name: /^Undo/ });
    await tabTo(bar(page).getByRole("button"));
    for (let i = 0; i < 12 && !(await undo.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("ArrowRight");
    await expect(undo).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(said(page, BACK)).toBeVisible();
    expect(await stateNow(page)).toEqual(was);
  });

  test("with less motion asked for, the line is there at once", async ({ page }) => {
    await openRefresh(page, await earlierPage("calm"));
    await showMe(page);
    /** Where it stands in the same breath as the press. */
    const straightAfter = (name: string) =>
      view(page)
        .getByRole("button", { name, exact: true })
        .evaluate((b: HTMLElement) => {
          b.click();
          return Number(b.closest(".pe-try-pill")!.querySelector("input")!.value);
        });
    expect(await straightAfter("All now")).toBe(50);
    await expect.poll(() => lineAt(page)).toBe(100);
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await straightAfter("All Plate")).toBe(0);
  });

  test("nothing in the two pages can be pressed or reached with Tab, and one of them is read out", async ({ page }) => {
    const f = await earlierPage("pictures");
    await openRefresh(page, f);
    await showMe(page);
    const address = page.url();
    for (const [which, key] of [["now", "End"], ["new", "Home"]] as const) {
      // All of the window shows this one. Its links and buttons that are in sight:
      await line(page).press(key);
      const spots = await copy(page, which).evaluate((el) => {
        const over = [".pe-try-bar", ".pe-try-pill", ".pe-try-dock"].map((s) => document.querySelector(s)!.getBoundingClientRect());
        return [...el.querySelectorAll("a, button")]
          .map((a) => a.getBoundingClientRect())
          .map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))
          .filter(({ x, y }) => x > 0 && x < innerWidth && y > 0 && y < innerHeight && !over.some((o) => x > o.left && x < o.right && y > o.top && y < o.bottom));
      });
      expect(spots.length, `something in the ${which} copy looks as if it can be pressed`).toBeGreaterThan(1);
      for (const { x, y } of spots) {
        await page.mouse.click(x, y);
        expect(page.url()).toBe(address);
        expect(await uiNow(page)).toMatchObject({ sheet: "refresh" });
      }
    }
    expect(page.context().pages()).toHaveLength(1);

    await line(page).focus();
    const stops = new Set<string>();
    for (let i = 0; i < 24; i++) {
      await page.keyboard.press("Tab");
      stops.add(
        await page.evaluate(() => {
          const a = document.activeElement!;
          if (a.closest("[data-copy]")) return `in a page: ${a.outerHTML.slice(0, 80)}`;
          return a.closest("[data-refresh-view]") ? "in the view" : a === document.body ? "the browser's own" : `outside: ${a.outerHTML.slice(0, 80)}`;
        }),
      );
    }
    expect([...stops].filter((s) => s !== "in the view" && s !== "the browser's own")).toEqual([]);

    // Their page as it is, read as one page. The other isn't there for assistive technology.
    await expect(view(page).getByRole("heading", { level: 1, name: f.person.name })).toHaveCount(1);
    await expect(view(page).getByRole("link")).toHaveCount(0);
    await expect(copy(page, "new")).toHaveAttribute("aria-hidden", "true");
    await expect(copy(page, "new")).toHaveAttribute("inert", "");
    const twice = await page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
      return ids.filter((id, i) => ids.indexOf(id) !== i);
    });
    expect(twice, "no id is there twice").toEqual([]);
  });

  test("Escape, the cross, Keep mine and the browser's Back each close it and leave the page and the browser's history as they were", async ({ page }) => {
    const f = await earlierPage("waysout");
    await openRefresh(page, f, { wait: false, query: "" });
    await page.goto("/account");
    await page.goto("/portfolio");
    await waitReady(page);
    const was = await stateNow(page);
    const ways: Record<string, () => Promise<unknown>> = {
      Escape: () => page.keyboard.press("Escape"),
      "the cross": () => press(view(page), "Close and keep mine"),
      "Keep mine": () => press(view(page), "Keep mine"),
      "the browser's Back": () => page.goBack(),
    };
    for (const [i, [name, close]] of Object.entries(ways).entries()) {
      if (i === 0) await showMe(page);
      else await fromTheMenu(page);
      await tryOn(page, "night2");
      await close();
      await expect(view(page), name).toHaveCount(0);
      // Their answer, the first time. After that nothing was offered, so there is nothing to say.
      if (i === 0) await expect(said(page, NOT_NOW)).toBeVisible();
      await expect(card(page), name).toHaveCount(0);
      expect(await stateNow(page), name).toEqual({ ...was, arrangement: { ...was.arrangement, refresh: { on: expect.any(String), said: "later" } } });
      expect(await undoLabel(page), name).toBeNull();
      expect(new URL(page.url()).pathname, name).toBe("/portfolio");
      await expect.poll(() => page.evaluate(() => document.activeElement !== document.body), { message: `${name}: the focus is somewhere` }).toBe(true);
    }
    // One press of Back goes to the page before this one, however often the view was opened.
    await page.goBack();
    await expect(page).toHaveURL(/\/account$/);
  });

  test("loaded afresh while it is open, it is closed, and the next press of Back leaves the page", async ({ page }) => {
    await openRefresh(page, await earlierPage("afresh"), { wait: false });
    await page.goto("/account");
    await page.goto("/portfolio");
    await waitReady(page);
    await showMe(page);
    await page.reload();
    await waitReady(page);
    await expect(view(page)).toHaveCount(0);
    await expect(offer(page), "they haven't answered").toBeVisible();
    await expect.poll(() => page.evaluate(() => Boolean((history.state as { exhbtTrying?: boolean } | null)?.exhbtTrying))).toBe(false);
    await page.goBack();
    await expect(page).toHaveURL(/\/account$/);
  });

  test("words typed just before Show me are saved, and a message still showing makes way for the view", async ({ page }) => {
    await openRefresh(page, await earlierPage("justtyped"));
    await typeIn(page, "profile.headline", "Typed a moment ago");
    await showMe(page);
    await press(view(page), "Keep mine");
    await expect(said(page, NOT_NOW)).toBeVisible();
    await fromTheMenu(page);
    // It would lie over Use and Keep mine.
    expect(await toastsSeen(page)).toBe(0);
    await press(view(page), "Keep mine");
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    expect((await stateNow(page)).profile.headline).toBe("Typed a moment ago");
  });

  test("a save on its way as the view closes still lands, and so does the next one", async ({ page }) => {
    await openRefresh(page, await earlierPage("onitsway"));
    const saves = await holdSaves(page);
    await typeIn(page, "profile.headline", "Sent before");
    await expect.poll(() => saves.held.length).toBe(1);
    await showMe(page);
    await page.keyboard.press("Escape");
    await expect(view(page)).toHaveCount(0);
    await expect(said(page, NOT_NOW)).toBeVisible();
    await saves.release();
    await waitSaved(page);
    await typeIn(page, "profile.headline", "Sent after");
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    expect(await stateNow(page)).toMatchObject({ profile: { headline: "Sent after" }, arrangement: { refresh: { said: "later" } } });
  });

  test("if the view can't be fetched it says so, and the editor and the offer are as they were", async ({ page }) => {
    await openRefresh(page, await earlierPage("nofetch"));
    let asked = 0;
    await page.route(/portfolio-editor_refresh_Compare/, (route) => {
      if (route.request().resourceType() === "script") asked++;
      return route.abort();
    });
    await press(offer(page), "Show me");
    await expect(said(page, "The new looks didn\u2019t load. Check your connection and try again.")).toBeVisible();
    expect(asked, "it was asked for again before saying so").toBeGreaterThan(1);
    await expect(offer(page)).toBeVisible();
    expect(await uiNow(page)).toMatchObject({ sheet: null });
    await page.unroute(/portfolio-editor_refresh_Compare/);
    await showMe(page);
    // It would lie over Use and Keep mine.
    expect(await toastsSeen(page)).toBe(0);
  });
});

test.describe("The Look menu's lines", () => {
  test("New looks opens the same view for anybody it is on for, and their own look is never among them", async ({ page }) => {
    await openRefresh(page, await earlierPage("anybody", "night2"));
    await bar(page).getByRole("button", { name: "Look", exact: true }).click();
    await expect(lines(page).getByRole("listitem")).toHaveCount(1);
    await expect(lines(page)).toContainText("New looks");
    await expect(lines(page)).toContainText("See them on your page");
    await page.keyboard.press("Escape");
    await fromTheMenu(page);
    expect(await looksIn(page)).toEqual(["Exhbt", "Plate", "Field", "Drawing", "Ledger", "Logbook", "Gallery"]);
    await press(view(page), "Keep mine");
    await expect(view(page)).toHaveCount(0);
    // They were offered nothing, so there is no answer to keep and nothing to say.
    await expect(page.getByText(NOT_NOW)).toHaveCount(0);
    expect((await stateNow(page)).arrangement.refresh ?? null).toBeNull();
  });

  test("only the looks their plan has are tried on", async ({ page }) => {
    await openRefresh(page, await earlierPage("byplan", "studio", { plan: "premium" }));
    await showMe(page);
    expect(await looksIn(page)).toEqual(["Exhbt", "Plate", "Field", "Drawing"]);
  });

  test("on a later day they can go back to the page from before, and keep what they have written since", async ({ page }) => {
    const f = await earlierPage("goback", "mono", { featured: "signs" });
    // The day by their own clock, which is all the note keeps.
    await page.clock.setFixedTime(new Date("2026-12-24T12:00:00"));
    await openRefresh(page, f);
    const was = await stateNow(page);
    await showMe(page);
    await tryOn(page, "logbook");
    await use(page, "Logbook");
    await waitSaved(page);
    const open = () => bar(page).getByRole("button", { name: "Look", exact: true }).click();
    for (const [day, says] of [
      ["2026-12-30", "Your page before 24 December"],
      ["2027-01-05", "Your page before 24 December 2026"],
    ] as const) {
      await page.clock.setFixedTime(new Date(`${day}T09:00:00`));
      await page.reload();
      await waitReady(page);
      await open();
      await expect(lines(page).getByRole("listitem").first().locator("b")).toHaveText(says);
      await page.keyboard.press("Escape");
    }
    await typeIn(page, "profile.headline", "Written in January");
    await open();
    await lines(page).getByRole("button", { name: /Go back to it/ }).click();
    await expect(said(page, BACK)).toBeVisible();
    const back = { ...was, profile: { ...was.profile, headline: "Written in January" }, arrangement: { ...was.arrangement, refresh: { on: "2026-12-24", said: "later" } } };
    expect(await stateNow(page)).toEqual(back);
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    await settle(page);
    expect(await stateNow(page)).toEqual(back);
    await expect(card(page), "that was their answer").toHaveCount(0);
    // There is nothing to go back to now.
    await open();
    await expect(lines(page).getByRole("listitem")).toHaveCount(1);
  });
});

test("axe finds nothing, in any of its states", async ({ page }) => {
  await openRefresh(page, await earlierPage("axe", "bloom"));
  await withoutFinish(page);
  const check = async (where: string, topLayer?: string) => {
    await atRest(page);
    const axe = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]);
    const { violations } = await (topLayer ? axe.disableRules(["color-contrast"]) : axe).analyze();
    expect(inWords(violations), where).toEqual([]);
    // axe can't see the top layer (e2e/portfolio-bar.spec.ts), so there the contrast is measured on its own surface.
    if (topLayer) expect(await lowContrast(page, topLayer), `${where}: contrast`).toEqual([]);
  };
  await check("the offer");
  await showMe(page);
  await check("the view");
  for (const id of ["night2", "gallery"]) {
    await tryOn(page, id);
    await check(`the view, trying ${id}`);
  }
  await line(page).press("Home");
  await check("all of the new look");
  await line(page).press("End");
  await check("all of theirs");
  await use(page, "Gallery");
  await expect(undoOnTheMessage(page)).toBeVisible();
  await check("the message with Undo");
  await bar(page).getByRole("button", { name: "Look", exact: true }).click();
  await expect(lines(page).getByRole("listitem")).toHaveCount(2);
  await check("the Look menu's two lines", ".pe-refresh-lines");
});

test("with it off, none of it is drawn and none of its code is fetched", async ({ page }) => {
  test.skip(process.env.EXHBT_REFRESH === "on", "it is on for everyone here");
  const asked: string[] = [];
  page.on("request", (r) => {
    if (/portfolio-editor_refresh_/.test(r.url())) asked.push(new URL(r.url()).pathname);
  });
  const f = await earlierPage("switchedoff");
  const walk = async () => {
    await waitReady(page);
    await settle(page);
    await bar(page).getByRole("button", { name: "Look", exact: true }).click();
    await expect(page.locator("[data-themes-menu]").getByRole("radio", { name: "Plate" })).toBeVisible();
    await settle(page);
  };
  await openRefresh(page, f, { told: [LOOKS_OUT, "/dev/pages?set=story.tiles"] });
  await walk();
  await expect(card(page)).toHaveCount(0);
  await expect(lines(page)).toHaveCount(0);
  await expect(view(page)).toHaveCount(0);
  expect(asked).toEqual([]);
  // The same walk with it on asks for the offer and for what it does, and not for the view.
  await tell(page, REFRESH_ON);
  await page.goto("/portfolio");
  await walk();
  await expect(lines(page)).toHaveCount(1);
  expect(asked.length).toBeGreaterThan(0);
  expect(asked.filter((a) => /Compare/.test(a))).toEqual([]);
});
