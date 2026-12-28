import AxeBuilder from "./axe";
import type { Locator, Page, Route } from "@playwright/test";
import { STRIP_COOKIE } from "../components/portfolio-editor/bar/strip-cookie";
import { themeById } from "../lib/every-theme";
import { LOOK_NOT_SAVED } from "../lib/plan-rules";
import { withLinks, NORTHFIELD } from "./fixtures/job-links";
import { FULL, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { buildAhead, holdBack, withoutFinish } from "./helpers";
import { pressFocuses } from "./editor-test";
import { atRest } from "./page-editor";
import { call, changeWith, choosePage, countActions, expect, fresh, HOME, inWords, lowContrast, saveState, setKind, settle, signIn, stateNow, test, textbox, typeIn, uiNow, undoLabel, waitReady, waitSaved } from "./portfolio-editor";
import { bothDrawn, card, copy, drawn, line, lineAt, lineSeenAt, looksIn, LOOKS_OUT, offer, openRefresh, placeOf, press, pressPicture, REFRESH_ON, said, sentToVisitor, showMe, tell, tryOn, view, waitingOn } from "./refresh-page";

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
/** Presses Tab until this, or one of these, has the focus. */
async function tabTo(page: Page, to: Locator) {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    if (await to.evaluateAll((all) => all.some((el) => el === document.activeElement))) return;
  }
  throw new Error(`Tab never comes to ${to}`);
}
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
/** Every save from now on fails, as it does with no connection, until `back`. */
async function cutOff(page: Page) {
  const refuse = (route: Route) => (route.request().headers()["next-action"] ? route.abort("internetdisconnected") : route.fallback());
  await page.route(/\/portfolio(\?|$)/, refuse);
  return { back: () => page.unroute(/\/portfolio(\?|$)/, refuse) };
}
/** Their answer is on the page the server has, and in the editor. */
const answered = (page: Page) => expect.poll(async () => (await stateNow(page)).arrangement.refresh).toEqual({ on: expect.any(String), said: "later" });
const NOT_NOW = "The new looks are under Look when you want them.";
const LIVE = "Your new look is live.";
const BACK = "Your old look is back.";
const NOT_CHANGED = "Your page hasn\u2019t changed.";
const NOT_KNOWN = "We couldn\u2019t check that your page was saved. Press Retry.";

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

    // The note about the new names comes before it too.
    await page.goto("/portfolio?names=1");
    await waitReady(page);
    const names = page.locator("[data-names-note]");
    await expect(names).toBeVisible();
    await expect(card(page), "the note about the new names").toHaveCount(0);
    await press(names, "Close this note");
    await expect(offer(page)).toBeVisible();
  });

  test("changes that weren't saved are told of alone from the start, and the page stays where it is as the rest arrives", async ({ page }) => {
    const { userId } = await openRefresh(page, await earlierPage("unsaved"));
    const state = await stateNow(page);
    const kept = { owner: userId, at: Date.now(), state: { ...state, profile: { ...state.profile, headline: "Kept in this browser" } }, why: "left" };
    await page.evaluate((v) => localStorage.setItem("exhbt-portfolio-unsaved", v), JSON.stringify(kept));
    const parts = await holdBack(page, /portfolio-editor_refresh_parts[^?]*\.js/);
    await page.reload();
    await waitReady(page);
    await expect(page.locator("[data-kept-offer]")).toBeVisible();
    await settle(page);
    const seen = () => page.evaluate(() => ({ cards: [...document.querySelectorAll(".pe-offer")].filter((e) => e.getClientRects().length > 0).length, pageAt: Math.round([...document.querySelectorAll("[data-portfolio-home]")].find((e) => e.getClientRects().length > 0)!.getBoundingClientRect().top) }));
    const was = await seen();
    expect(was.cards).toBe(0);
    await parts();
    await settle(page);
    await page.waitForTimeout(400);
    expect(await seen()).toEqual(was);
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
        return { card: at(".pe-offer"), pictures: at(".pe-offer-fan"), words: at(".pe-offer-words"), buttons: at(".pe-offer-does"), page: at("[data-portfolio-home]").slice(0, 3), says: (shown(".pe-offer") as HTMLElement).innerText };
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

  // On a slow connection the card is there for many seconds before the code behind it.
  for (const [what, held] of [
    ["any of our code", /\/_next\/static\/.*\.js/],
    ["the editor", /PortfolioEditor/],
  ] as const)
    test(`a press on it before ${what} is here is heard, and done once it can be`, async ({ page }) => {
      const f = await earlierPage("early");
      await openRefresh(page, f, { wait: false });
      await waitReady(page);
      const comes = async () => {
        const come = await holdBack(page, held);
        await page.goto("/portfolio", { waitUntil: "commit" });
        await expect(card(page).filter({ visible: true })).toHaveCount(1);
        await expect(page.locator("[data-first-run-stand-in] .pe-offer")).toBeVisible();
        return come;
      };
      let come = await comes();
      expect(await waitingOn(page)).toEqual([]);
      const size = await placeOf(card(page).filter({ visible: true }));
      await pressPicture(page, "show");
      expect(await waitingOn(page), "the button shows that it was heard").toEqual(["show"]);
      expect(await placeOf(card(page).filter({ visible: true })), "and nothing moves").toEqual(size);
      await come();
      await bothDrawn(page);
      await press(view(page), "Close and keep mine");
      await expect(view(page)).toHaveCount(0);
      await answered(page);

      // The last press is the one that counts. For somebody else, as these have answered.
      await openRefresh(page, await earlierPage("early2"), { wait: false });
      await waitReady(page);
      await page.unrouteAll();
      come = await comes();
      await pressPicture(page, "show");
      await pressPicture(page, "later");
      expect(await waitingOn(page)).toEqual(["later"]);
      await come();
      await expect(said(page, NOT_NOW)).toBeVisible();
      await expect(card(page)).toHaveCount(0);
      await expect(view(page)).toHaveCount(0);
      await answered(page);
    });

  test("a press on the picture is forgotten once they have gone to another page, and a press beside a button is none", async ({ page }) => {
    await openRefresh(page, await earlierPage("earlygone"), { wait: false });
    await waitReady(page);
    const editor = await holdBack(page, /PortfolioEditor/);
    await page.goto("/portfolio", { waitUntil: "commit" });
    await expect(page.locator("[data-first-run-stand-in] .pe-offer")).toBeVisible();
    const words = await placeOf(page.locator("[data-first-run-stand-in] .pe-offer-words"));
    await page.mouse.click(words.x + 20, words.y + 8);
    expect(await waitingOn(page)).toEqual([]);
    // Down on one and up on the other.
    const [show, later] = await Promise.all(["show", "later"].map((d) => placeOf(page.locator(`[data-first-run-stand-in] [data-does="${d}"]`))));
    await page.mouse.move(show!.x + 20, show!.y + 10);
    await page.mouse.down();
    await page.mouse.move(later!.x + 20, later!.y + 10);
    await page.mouse.up();
    expect(await waitingOn(page)).toEqual([]);
    await pressPicture(page, "show");
    expect(await waitingOn(page)).toEqual(["show"]);
    await page.getByRole("link", { name: "Account", exact: true }).first().click();
    await page.waitForURL(/\/account$/);
    await editor();
    await page.getByRole("link", { name: "Your exhbt", exact: true }).first().click();
    await waitReady(page);
    await expect(offer(page)).toBeVisible();
    await settle(page);
    await expect(view(page)).toHaveCount(0);
    await expect(offer(page).getByRole("button", { name: "Show me" })).not.toHaveAttribute("aria-busy", "true");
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
    // The button had the focus and has gone, so the focus is on the bar and not lost. In Safari a pressed button never has it:
    // what stands round the offer does, and is still there.
    if (pressFocuses) await expect(page.locator("#pe-heading")).toBeFocused();
    else expect(await page.evaluate(() => [document.activeElement !== document.body, document.activeElement?.isConnected])).toEqual([true, true]);
    expect(await undoLabel(page)).toBeNull();
    await answered(page);
    expect(await stateNow(page)).toEqual({ ...was, arrangement: { ...was.arrangement, refresh: { on: expect.any(String), said: "later" } } });
    await expect(saveState(page)).toHaveAttribute("data-save", "saved");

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

/** Every way there is of saying no. */
const NO: Record<string, (page: Page) => Promise<unknown>> = {
  "Not now": (page) => press(offer(page), "Not now"),
  Escape: (page) => page.keyboard.press("Escape"),
  "the cross": (page) => press(view(page), "Close and keep mine"),
  "Keep mine": (page) => press(view(page), "Keep mine"),
  "the browser's Back": (page) => page.goBack(),
};
test.describe("From a window left open", () => {
  for (const [way, answer] of Object.entries(NO))
    test(`${way} keeps what another window has saved since, for everybody`, async ({ page, request }) => {
      const f = await earlierPage(`left${Object.keys(NO).indexOf(way)}`, "bloom", { featured: "rota" });
      const { ids } = await openRefresh(page, f);
      const other = await page.context().newPage();
      await other.goto("/portfolio");
      await waitReady(other);
      await typeIn(other, "profile.headline", "Written in the other window");
      await changeWith(other, { hide: [ids.galaxies!] }, "hid a project");
      await waitSaved(other);
      const theirs = await stateNow(other);
      const sent = () => sentToVisitor(request, `/p/${f.username}`);
      const before = await sent();
      expect(before).toContain("Written in the other window");

      if (way !== "Not now") await showMe(page);
      const told = page.waitForResponse("**/api/portfolio/put-away");
      await answer(page);
      await expect(said(page, NOT_NOW)).toBeVisible();
      expect(await (await told).json()).toEqual({ refresh: { on: expect.any(String), said: "later" } });
      expect(await sent()).toBe(before);
      await other.reload();
      await waitReady(other);
      await settle(other);
      expect(await stateNow(other)).toEqual({ ...theirs, arrangement: { ...theirs.arrangement, refresh: { on: expect.any(String), said: "later" } } });
      await expect(card(other)).toHaveCount(0);
      await other.close();
    });

  test("an answer given in another window stays when this one saves, and a look used there can still be gone back from", async ({ page }) => {
    await openRefresh(page, await earlierPage("otheranswers", "mono"));
    const other = await page.context().newPage();
    await other.goto("/portfolio");
    await waitReady(other);
    await press(offer(other), "Not now");
    await answered(other);
    // This window has the offer still. What it saves is its own words, and the answer isn't among them.
    await typeIn(page, "profile.headline", "Written here");
    await waitSaved(page);
    const now = async () => {
      await other.reload();
      await waitReady(other);
      await settle(other);
      return stateNow(other);
    };
    expect(await now()).toMatchObject({ profile: { headline: "Written here" }, arrangement: { themeId: "mono", refresh: { said: "later" } } });
    await expect(card(other)).toHaveCount(0);
    // A look used there, and Not now pressed here, in a window that has never seen it.
    await fromTheMenu(other);
    await use(other);
    await expect(said(other, LIVE)).toBeVisible();
    await press(offer(page), "Not now");
    await expect(said(page, NOT_NOW)).toBeVisible();
    await expect.poll(async () => (await now()).arrangement).toMatchObject({ themeId: "plate", refresh: { said: "used", from: "mono" } });
    await other.close();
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
      await expect(said(page, LIVE)).toBeVisible();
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

  test("while the save is slow, nothing says how it went, and no message comes over the view if they open it again", async ({ page }) => {
    await openRefresh(page, await earlierPage("slowsave"));
    await showMe(page);
    const saves = await holdSaves(page);
    await use(page);
    const inPlate = await stateNow(page);
    await fromTheMenu(page, "night2");
    await tryOn(page, "field");
    await use(page, "Field");
    await page.waitForTimeout(1600);
    expect(await toastsSeen(page)).toBe(0);
    await saves.release();
    await expect(said(page, LIVE)).toBeVisible();
    expect(await toastsSeen(page)).toBe(1);
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    await waitSaved(page);
    expect(await stateNow(page)).toEqual(inPlate);
  });

  test("with no connection each message says that nobody knows, and says how it went where it is once somebody does", async ({ page, request }) => {
    const f = await earlierPage("offline");
    await openRefresh(page, f);
    const before = await sentToVisitor(request, `/p/${f.username}`);
    await showMe(page);
    let cut = await cutOff(page);
    await use(page);
    await expect(said(page, NOT_KNOWN)).toBeVisible();
    await expect(saveState(page)).toHaveAttribute("data-save", "error");
    expect(await toastsSeen(page)).toBe(1);
    expect(await sentToVisitor(request, `/p/${f.username}`)).toBe(before);
    // Whoever had got to its Undo keeps their place as the words change.
    await undoOnTheMessage(page).focus();
    await cut.back();
    await saveState(page).getByRole("button", { name: "Retry" }).evaluate((b: HTMLElement) => b.click());
    await expect(said(page, LIVE)).toBeVisible();
    expect(await toastsSeen(page)).toBe(1);
    await expect(undoOnTheMessage(page)).toBeFocused();
    const after = await sentToVisitor(request, `/p/${f.username}`);
    expect(after).toContain('data-theme="plate"');

    cut = await cutOff(page);
    await undoOnTheMessage(page).click();
    await expect(said(page, NOT_KNOWN)).toBeVisible();
    await expect(page.getByText(BACK)).toHaveCount(0);
    expect(await sentToVisitor(request, `/p/${f.username}`)).toBe(after);
    await cut.back();
    await press(saveState(page), "Retry");
    await expect(said(page, BACK)).toBeVisible();
    expect(await sentToVisitor(request, `/p/${f.username}`)).toBe(before);
  });

  test("where the new looks are switched off before they press Use, the message says the page hasn't changed, and it hasn't", async ({ page, request }) => {
    const f = await earlierPage("nottaken");
    await openRefresh(page, f);
    const was = await stateNow(page);
    const before = await sentToVisitor(request, `/p/${f.username}`);
    await showMe(page);
    await tell(page, "/dev/themes?set=off");
    await use(page);
    await expect(said(page, NOT_CHANGED)).toBeVisible();
    await expect(saveState(page)).toContainText(LOOK_NOT_SAVED);
    expect(await sentToVisitor(request, `/p/${f.username}`)).toBe(before);
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    expect(await stateNow(page)).toEqual(was);
    expect(await sentToVisitor(request, `/p/${f.username}`)).toBe(before);
  });

  test("Use that never reached the server is no answer: left out after a reload, the offer is there again", async ({ page }) => {
    await openRefresh(page, await earlierPage("leftout"));
    const was = await stateNow(page);
    await showMe(page);
    const cut = await cutOff(page);
    await use(page);
    await expect(said(page, NOT_KNOWN)).toBeVisible();
    await cut.back();
    await page.reload();
    await waitReady(page);
    await press(page.locator("[data-kept-offer]"), "Leave them out");
    await expect(offer(page)).toBeVisible();
    expect(await stateNow(page)).toEqual(was);
    // Used again and stored, it is.
    await showMe(page);
    await use(page);
    await expect(said(page, LIVE)).toBeVisible();
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    await page.reload();
    await waitReady(page);
    await settle(page);
    await expect(card(page)).toHaveCount(0);
  });

  test("Undo pressed twice in a row takes the look back and opens nothing, and is heard once", async ({ page }) => {
    await openRefresh(page, await earlierPage("twice", "bloom", { featured: "rota" }));
    const was = await stateNow(page);
    await showMe(page);
    await use(page);
    await expect(said(page, LIVE)).toBeVisible();
    await atRest(page);
    const undo = undoOnTheMessage(page);
    const { x, y, width, height } = (await undo.boundingBox())!;
    await page.evaluate(() => {
      const w = window as unknown as { heard: string[] };
      w.heard = [];
      const line = document.querySelector('[data-editor="portfolio"] [data-said]')!.parentElement!;
      new MutationObserver(() => {
        const says = [...line.querySelectorAll("[data-said]")].map((e) => e.textContent!.trim()).join(" ").trim();
        if (says) w.heard.push(says);
      }).observe(line, { subtree: true, childList: true, characterData: true });
    });
    // What a second press would land on, at every frame for as long as a double press takes.
    const landsOn = page.evaluate(
      ([x, y]) =>
        new Promise<string[]>((done) => {
          const links = new Set<string>();
          addEventListener(
            "click",
            () => {
              const from = performance.now();
              const look = () => {
                const link = document.elementFromPoint(x!, y!)?.closest("a[href]")?.getAttribute("href");
                if (link) links.add(link);
                if (performance.now() - from < 300) requestAnimationFrame(look);
                else done([...links]);
              };
              requestAnimationFrame(look);
            },
            { once: true },
          );
        }),
      [x + width / 2, y + height / 2],
    );
    await undo.dblclick();
    expect(await landsOn, "a second press would open").toEqual([]);
    await expect(said(page, BACK)).toBeVisible();
    await page.waitForTimeout(700);
    expect(new URL(page.url()).pathname).toBe("/portfolio");
    expect(await uiNow(page)).toMatchObject({ sheet: null });
    const under = await page.evaluate(
      ([x, y]) => document.elementsFromPoint(x!, y!).filter((e) => !e.closest(".astryx-toast")).map((e) => e.closest("a[href]")?.getAttribute("href")).find(Boolean) ?? null,
      [x + width / 2, y + height / 2],
    );
    expect(under, "with the old look back, a project's link is where the Undo was").toMatch(/^\/exhbts\//);
    expect(await stateNow(page)).toEqual(was);
    expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard), "the message alone says it").toEqual([]);
    // The bar's own Undo, with no message of the refresh's in sight, says itself as it always has.
    await changeWith(page, { moveSection: { from: 0, to: 1 } }, "moved a section");
    await bar(page).getByRole("button", { name: /^Undo/ }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { heard: string[] }).heard.join(" "))).toContain("Undone");
  });

  test("on a slow machine, where the message has only just left as the server answers, the next one is seen", async ({ page }) => {
    await openRefresh(page, await earlierPage("slowmachine", "bloom"));
    await showMe(page);
    await use(page);
    await expect(said(page, LIVE)).toBeVisible();
    await atRest(page);
    await waitSaved(page);
    // The answer waits until the message has gone up to its last frame, and React draws nothing for a while after that. The
    // next message is then given the card of the last one, which was put out of sight as it left.
    const saves = await holdSaves(page);
    await page.evaluate(() => {
      const post = MessagePort.prototype.postMessage;
      addEventListener(
        "transitionend",
        (e) => {
          if (!(e.target as Element).matches("[data-toast-id]") || document.body.dataset.left) return;
          document.body.dataset.left = "yes";
          MessagePort.prototype.postMessage = function (this: MessagePort, ...a: unknown[]) {
            setTimeout(() => (post as (...a: unknown[]) => void).apply(this, a), 900);
          } as typeof post;
          setTimeout(() => (MessagePort.prototype.postMessage = post), 900);
        },
        true,
      );
    });
    await undoOnTheMessage(page).click();
    await page.waitForFunction(() => document.body.dataset.left);
    await saves.release();
    await expect(said(page, BACK)).toBeVisible();
    expect(await toastsSeen(page)).toBe(1);
  });

  test("words typed after Use, and a project hidden since, stay as they are after Undo", async ({ page, request }) => {
    const f = await earlierPage("typedsince");
    const { ids } = await openRefresh(page, f);
    const was = await stateNow(page);
    await showMe(page);
    await use(page);
    // The message stays while it is pointed at.
    await said(page, LIVE).hover();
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
    await expect(view(page).locator(".pe-try-bar p")).toHaveText("Only you see it until you go online.");
    for (const part of [".pe-try-bar", ".pe-try-pill", ".pe-try-dock"]) await hear(view(page).locator(part));
    await expect(view(page).getByRole("button", { name: "Use Exhbt" })).toHaveAccessibleDescription("Only you see it until you go online.");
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
    expect(heard.join("\n")).not.toMatch(/\blive\b|visitor|anyone|link|job|\byet\b/i);
  });

  test("it says who will see it before they press: anybody with the link, their job pages, or nobody", async ({ page }) => {
    const seeded = await openRefresh(page, { ...withLinks("whosees"), look: "studio" });
    await showMe(page);
    const before = view(page).locator(".pe-try-does > p");
    await expect(before).toHaveText("Anyone with your link will see it. Your job pages change too.");
    await expect(view(page).locator(".pe-try-bar p")).toHaveText("Only you can see this yet");
    // Somebody listening can come to the button before any of that, so the button says it.
    await expect(view(page).getByRole("button", { name: "Use Plate" })).toHaveAccessibleDescription("Visitors see it straight away. Your job pages change too.");
    await expect(page.getByRole("dialog", { name: "Try a new look on your page" })).toHaveAccessibleDescription("Your page stays as it is until you press Use.");
    await expect(view(page).getByRole("radio", { name: "Plate", exact: true })).toHaveAccessibleDescription(themeById("plate")!.blurb);
    await press(view(page), "Keep mine");
    await expect(view(page)).toHaveCount(0);
    // With every project hidden there is no page for a visitor to open.
    await changeWith(page, { hide: Object.values(seeded.ids) }, "hid every project");
    await fromTheMenu(page);
    await expect(before).toHaveText("Your page isn\u2019t online, but your job pages will change.");
    await use(page);
    await expect(said(page, "Your page has its new look.")).toBeVisible();
  });

  test("the line goes where the keys, the mouse and the two names send it, and says where it is", async ({ page }) => {
    await openRefresh(page, await earlierPage("theline"));
    await showMe(page);
    await expect(line(page)).toBeFocused();
    // Under Safari's rule the rule's own stand-in moves the focus by script, which looks like the keyboard's (editor-test.ts).
    if (pressFocuses) expect(await ring(page), "a mouse opened it").toBe("none");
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

    // Opened with the mouse again. A name is pressed, and Tab back to the line shows where the focus is.
    await press(view(page), "Keep mine");
    await fromTheMenu(page);
    expect(await ring(page)).toBe("none");
    await press(pill, "All now");
    await tabTo(page, line(page));
    expect(await ring(page), "Tab came back to it").toBe("solid");

    // At an end the pill stands clear of the window's edge. Taken hold of there, it stays under the pointer, and the line comes to it.
    await expect.poll(() => lineAt(page)).toBe(100);
    const middle = () => pill.evaluate((el) => (({ x, width }) => x + width / 2)(el.getBoundingClientRect()));
    const end = await middle();
    expect(end).toBeLessThan(1440 - 80);
    await page.mouse.move(end, y);
    await page.mouse.down();
    await page.mouse.move(end - 288, y, { steps: 8 });
    await page.mouse.up();
    expect(Math.abs((await middle()) - (end - 288)), "the pill is where the pointer let it go").toBeLessThan(1);
    expect(Math.abs((await lineSeenAt(page)) - ((end - 288) / 1440) * 100), "and the line is under it").toBeLessThan(0.6);
  });

  test("with the keyboard alone somebody can open it, move the line, try another look, use it and undo it", async ({ page }) => {
    await openRefresh(page, await earlierPage("keysalone"));
    const was = await stateNow(page);
    await tabTo(page, offer(page).getByRole("button", { name: "Show me", exact: true }));
    await page.keyboard.press("Enter");
    await bothDrawn(page);
    await expect(line(page)).toBeFocused();
    expect(await ring(page)).toBe("solid");
    await expect(tooltips(page)).toHaveCount(0);
    await page.keyboard.press("ArrowLeft");
    expect(await lineAt(page)).toBe(45);
    await tabTo(page, view(page).getByRole("radio", { name: "Plate", exact: true }));
    await page.keyboard.press("ArrowRight");
    await bothDrawn(page, "field");
    await tabTo(page, view(page).getByRole("button", { name: "Use Field", exact: true }));
    await page.keyboard.press("Enter");
    await expect(view(page)).toHaveCount(0);
    await expect(said(page, LIVE)).toBeVisible();
    // The bar is one stop of Tab, with the arrow keys inside it.
    const undo = bar(page).getByRole("button", { name: /^Undo/ });
    await tabTo(page, bar(page).getByRole("button"));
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
    const ways = Object.entries(NO).filter(([name]) => name !== "Not now");
    for (const [i, [name, close]] of ways.entries()) {
      if (i === 0) await showMe(page);
      else await fromTheMenu(page);
      await tryOn(page, "night2");
      await close(page);
      await expect(view(page), name).toHaveCount(0);
      // Their answer, the first time. After that nothing was offered, so there is nothing to say.
      if (i === 0) await expect(said(page, NOT_NOW)).toBeVisible();
      await answered(page);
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

  test("a link pressed the moment it closes goes where it says, whichever way it closed", async ({ page }) => {
    await openRefresh(page, await earlierPage("linkafter"));
    for (const [i, close] of ["Escape", "Use"].entries()) {
      if (i === 0) await showMe(page);
      else await fromTheMenu(page);
      // In the same breath as the view goes, which no hand is quick enough for.
      await page.evaluate(() => {
        const link = [...document.querySelectorAll<HTMLAnchorElement>("a")].find((a) => a.textContent!.trim() === "Account")!;
        const gone = new MutationObserver(() => {
          if (document.querySelector("[data-refresh-view]")) return;
          gone.disconnect();
          link.click();
        });
        gone.observe(document.body, { subtree: true, childList: true });
      });
      if (close === "Escape") await page.keyboard.press("Escape");
      else await press(view(page), "Use Plate");
      await page.waitForURL(/\/account$/);
      await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
      await page.goto("/portfolio");
      await waitReady(page);
    }
    expect((await stateNow(page)).arrangement.themeId, "what they had put on went with them").toBe("plate");
  });

  test("both ways in pressed while it is on its way open it once, and one press of Back leaves the editor afterwards", async ({ page }) => {
    await openRefresh(page, await earlierPage("bothways"), { wait: false });
    await page.goto("/account");
    await page.goto("/portfolio");
    await waitReady(page);
    await expect(offer(page)).toBeVisible();
    const compare = await holdBack(page, /portfolio-editor_refresh_Compare[^?]*\.js/);
    const long = await page.evaluate(() => history.length);
    await press(offer(page), "Show me");
    await bar(page).getByRole("button", { name: "Look", exact: true }).click();
    await lines(page).getByRole("button", { name: /^New looks/ }).click();
    await compare();
    await bothDrawn(page);
    expect((await page.evaluate(() => history.length)) - long).toBe(1);
    await page.keyboard.press("Escape");
    await expect(view(page)).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/account$/);
  });

  test("the keyboard's Undo does nothing to the page behind it", async ({ page }) => {
    await openRefresh(page, await earlierPage("keysundo"));
    await changeWith(page, { moveSection: { from: 0, to: 1 } }, "moved a section");
    await showMe(page);
    const was = await stateNow(page);
    const label = await undoLabel(page);
    expect(label).toBe("moved a section");
    for (const at of [line(page), view(page).getByRole("radio", { name: "Plate", exact: true }), view(page).getByRole("button", { name: "Keep mine", exact: true })]) {
      await at.focus();
      await page.keyboard.press("ControlOrMeta+z");
    }
    expect(await stateNow(page)).toEqual(was);
    expect(await undoLabel(page)).toBe(label);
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

  test("the browser's Forward opens it again after any way of closing it, and one press of Back still leaves the page", async ({ page }) => {
    await openRefresh(page, await earlierPage("forward"), { wait: false });
    await page.goto("/account");
    await page.goto("/portfolio");
    await waitReady(page);
    // Next writes its own state over the browser's entry when a save is answered, so one lands while the view is open.
    await typeIn(page, "profile.headline", "Typed a moment ago");
    await showMe(page);
    await waitSaved(page);
    await settle(page);
    await page.goBack();
    await expect(view(page)).toHaveCount(0);
    for (const close of [() => page.goBack(), () => page.keyboard.press("Escape"), () => press(view(page), "Use Plate")]) {
      await page.goForward();
      await bothDrawn(page);
      await close();
      await expect(view(page)).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe("/portfolio");
    }
    await waitSaved(page);
    // With their page in the look they used, it offers the others.
    await page.goForward();
    await bothDrawn(page, "night2");
    // Loaded afresh there it closes, and Forward still opens it.
    await page.reload();
    await waitReady(page);
    await expect(view(page)).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => Boolean((history.state as { exhbtTrying?: boolean } | null)?.exhbtTrying))).toBe(false);
    await page.goForward();
    await bothDrawn(page, "night2");
    await page.goBack();
    await expect(view(page)).toHaveCount(0);
    expect(await stateNow(page)).toMatchObject({ profile: { headline: "Typed a moment ago" }, arrangement: { themeId: "plate" } });
    await page.goBack();
    await expect(page).toHaveURL(/\/account$/);
  });

  test("where there is nothing left to try, Forward steps back by itself, and one press of Back leaves the page", async ({ page }) => {
    await openRefresh(page, await earlierPage("nothingleft", "exhbt", { plan: "free", look: null }), { wait: false });
    await page.goto("/account");
    await page.goto("/portfolio");
    await waitReady(page);
    await press(offer(page), "Show me");
    await bothDrawn(page, "exhbt2");
    await use(page, "Exhbt");
    await waitSaved(page);
    await page.goForward();
    await expect.poll(() => page.evaluate(() => Boolean((history.state as { exhbtTrying?: boolean } | null)?.exhbtTrying))).toBe(false);
    await expect(view(page)).toHaveCount(0);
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
    await answered(page);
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

  test("only the looks their plan has are tried on, and the menu lists the others alone", async ({ page }) => {
    await openRefresh(page, await earlierPage("byplan", "studio", { plan: "premium" }));
    await showMe(page);
    expect(await looksIn(page)).toEqual(["Exhbt", "Plate", "Field", "Drawing"]);
    await press(view(page), "Keep mine");
    await expect(view(page)).toHaveCount(0);
    await bar(page).getByRole("button", { name: "Look", exact: true }).click();
    const menu = page.locator("[data-themes-menu]");
    const themes = menu.getByRole("group", { name: "Themes" });
    await expect(themes).toBeVisible();
    expect(await themes.getByRole("radio").evaluateAll((all) => all.map((e) => e.closest("label")!.querySelector(".pe-theme-name")!.textContent))).toEqual(["Night", "Ledger", "Logbook", "Gallery"]);
    await expect(menu.locator("[data-theme-chosen]"), "it opens on the look they have").toBeFocused();
  });

  test("on Free, in the one look their plan has, the menu lists all eight with theirs ticked", async ({ page }) => {
    const menu = page.locator("[data-themes-menu]");
    const themes = menu.getByRole("group", { name: "Themes" });
    const eight = ["Exhbt", "Plate", "Field", "Drawing", "Night", "Ledger", "Logbook", "Gallery"];
    const listed = () => themes.locator(".pe-theme-name").allTextContents();
    const ticked = () => themes.getByRole("radio", { checked: true }).evaluateAll((all) => all.map((e) => e.closest("label")!.querySelector(".pe-theme-name")!.textContent));
    const look = () => bar(page).getByRole("button", { name: "Look", exact: true }).click();

    // A page that started on it, as every new account's does: there is no other look to show them, so no line.
    await openRefresh(page, await earlierPage("freshfree", "exhbt2", { plan: "free" }));
    await look();
    await expect(themes).toBeVisible();
    await expect(lines(page)).toHaveCount(0);
    expect(await listed()).toEqual(eight);
    expect(await ticked()).toEqual(["Exhbt"]);
    // They try one that comes with another plan, and their own is there to go back to.
    await menu.locator('.pe-theme[data-look-option="plate"]').click();
    expect(await ticked()).toEqual(["Plate"]);
    await menu.locator('.pe-theme[data-look-option="exhbt2"]').click();
    expect(await ticked()).toEqual(["Exhbt"]);
    await expect(menu.locator("[data-theme-chosen]")).toContainText("On your page");

    // A page from before that has taken it: the way back is over the same list.
    await openRefresh(page, await earlierPage("usedfree", "studio", { plan: "free" }));
    await look();
    await expect(themes).toBeVisible();
    expect(await listed(), "while the line shows it, it isn't in the list too").toEqual(eight.slice(1));
    await page.keyboard.press("Escape");
    await press(offer(page), "Show me");
    await bothDrawn(page, "exhbt2");
    await use(page, "Exhbt");
    await expect(said(page, "Your page has its new look.")).toBeVisible();
    await look();
    await expect(lines(page).getByRole("listitem")).toHaveCount(1);
    await expect(lines(page)).toContainText("Go back to it");
    expect(await listed()).toEqual(eight);
    expect(await ticked()).toEqual(["Exhbt"]);
  });

  test("a new look is in the menu once: with every one of them theirs, the line has them and there is no list", async ({ page }) => {
    await openRefresh(page, await earlierPage("menuonce", "bloom"));
    await bar(page).getByRole("button", { name: "Look", exact: true }).click();
    await expect(lines(page).getByRole("listitem")).toHaveCount(1);
    const menu = page.locator("[data-themes-menu]");
    await expect(menu.locator(".pe-theme-name"), "none of the new looks").toHaveCount(0);
    await expect(menu.locator(".pe-earlier").getByRole("radio").first(), "and the earlier ones where they were").toBeVisible();
    await expect(menu.locator("[data-theme-chosen]")).toBeFocused();
    await expect(menu.locator("[data-theme-chosen]")).toContainText("Bloom");
  });

  test("Try one on your page is said over what there is to try, and one line at a time divides the menu", async ({ page }) => {
    const menu = page.locator("[data-themes-menu]");
    const lead = menu.getByText("Try one on your page. Only you see it until you use it.");
    const look = () => bar(page).getByRole("button", { name: "Look", exact: true }).click();
    /** How far apart the lines across the menu are, in pixels. */
    const between = () =>
      menu.evaluate((el) => {
        const at: number[] = [];
        for (const part of el.children) {
          const [r, s] = [part.getBoundingClientRect(), getComputedStyle(part)];
          if (parseFloat(s.borderTopWidth)) at.push(r.top);
          if (parseFloat(s.borderBottomWidth)) at.push(r.bottom);
        }
        return at.slice(1).map((y, i) => Math.round(y - at[i]!));
      });
    const divided = async (why: string) => expect(Math.min(...(await between())), why).toBeGreaterThan(40);

    // Every new look is theirs, so the grid is empty: the earlier looks are what there is to try, and they are folded away.
    const f = await earlierPage("menulead", "night2");
    await openRefresh(page, f);
    await look();
    await expect(lines(page)).toBeVisible();
    await expect(lead).toBeHidden();
    await divided("a page in a new look");
    await menu.getByText("Earlier looks", { exact: true }).click();
    await expect(lead).toBeVisible();
    expect((await lead.boundingBox())!.y, "over the first of them").toBeLessThan((await menu.locator(".pe-earlier").locator("[data-look-option]").first().boundingBox())!.y);

    // An account from after the new looks has no earlier ones.
    await tell(page, "/dev/themes?set=on&from=2020-01-01");
    await page.goto("/portfolio");
    await waitReady(page);
    await look();
    await expect(lines(page)).toBeVisible();
    await expect(lead).toHaveCount(0);
    await divided("an account made since");

    // On a smaller plan there is a grid, and it is over that.
    await openRefresh(page, await earlierPage("menulead2", "studio", { plan: "premium" }));
    await look();
    await expect(lead).toHaveCount(1);
    expect((await lead.boundingBox())!.y).toBeLessThan((await menu.getByRole("group", { name: "Themes" }).boundingBox())!.y);
    await divided("a smaller plan");
  });

  test("a saved look their plan doesn't have is said to come back, and not once they have used another in its place", async ({ page }) => {
    await openRefresh(page, await earlierPage("heldlook", "night", { plan: "free" }));
    const held = page.locator("[data-themes-menu]").getByTestId("look-held");
    const told = async (times: number) => {
      await bar(page).getByRole("button", { name: "Look", exact: true }).click();
      await expect(lines(page)).toBeVisible();
      await expect(held).toHaveCount(times);
      await page.keyboard.press("Escape");
      await expect(lines(page)).toBeHidden();
    };
    await told(1);
    await press(offer(page), "Show me");
    await bothDrawn(page, "exhbt2");
    await use(page, "Exhbt");
    await expect(said(page, "Your page has its new look.")).toBeVisible();
    await told(0);
    await undoOnTheMessage(page).click();
    await expect(said(page, BACK)).toBeVisible();
    await told(1);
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
    await expect(page.locator("[data-themes-menu] [data-theme-chosen]")).toBeVisible();
    await settle(page);
  };
  await openRefresh(page, f, { told: [LOOKS_OUT, "/dev/pages?set=story.tiles"] });
  await walk();
  await expect(page.locator("[data-themes-menu]").getByRole("group", { name: "Themes" }).getByRole("radio"), "every new look, in the menu's own list").toHaveCount(8);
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

test.describe("At other sizes", () => {
  test("on an upright tablet, where Look is a palette with no name, Not now says so", async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await openRefresh(page, await earlierPage("palette"));
    await expect(bar(page).getByRole("button", { name: "Look", exact: true })).toHaveText("");
    await press(offer(page), "Not now");
    await expect(said(page, "The new looks are behind the palette button when you want them.")).toBeVisible();
  });

  test("in a short window the Look menu opens at its top, with the refresh's lines in sight", async ({ page }) => {
    await openRefresh(page, await earlierPage("short", "night"));
    for (const [width, height] of [
      [750, 342],
      [640, 360],
      [683, 328],
      [320, 454],
      [720, 450],
    ] as const) {
      await page.setViewportSize({ width, height });
      await settle(page);
      await bar(page).getByRole("button", { name: "More", exact: true }).click();
      await page
        .getByRole("menuitem", { name: "Look", exact: true })
        .or(page.getByRole("dialog", { name: "More" }).getByRole("button", { name: "Look", exact: true }))
        .click();
      await expect(lines(page)).toBeVisible();
      await atRest(page);
      await expect(lines(page).getByRole("listitem").first(), `${width} by ${height}`).toBeInViewport({ ratio: 0.99 });
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-look-menu]")).toHaveCount(0);
    }
  });

  test("where the looks don't all fit, the row's edge falls across one at every width, so it is plain there are more", async ({ page }) => {
    await openRefresh(page, await earlierPage("widths"));
    await showMe(page);
    const row = view(page).locator(".pe-try-looks");
    for (const width of [320, 340, 360, 375, 390, 400, 402, 407, 412, 414, 430, 460, 480, 520, 560, 600, 616, 640]) {
      await page.setViewportSize({ width, height: 760 });
      await settle(page);
      const { more, cut, least } = await row.evaluate((el) => {
        el.scrollTo({ left: 0, behavior: "instant" });
        const { left, right } = el.getBoundingClientRect();
        const all = [...el.querySelectorAll("[data-try]")].map((l) => l.getBoundingClientRect());
        const shows = all.filter((r) => r.left < right - 0.5 && r.right > left).at(-1)!;
        return { more: el.scrollWidth - el.clientWidth > 1, cut: (right - shows.left) / shows.width, least: Math.min(...all.map((r) => r.width)) };
      });
      if (!more) continue;
      expect(cut, `how much of the last look shows at ${width}`).toBeGreaterThan(0.18);
      expect(cut, `how much of the last look shows at ${width}`).toBeLessThan(0.82);
      expect(least, `a thumb's width at ${width}`).toBeGreaterThanOrEqual(43.5);
    }
    expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth), "at 640 they are all in sight").toBeLessThanOrEqual(1);
    for (const width of [900, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await settle(page);
      expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth), `at ${width} too, where the dock is one row`).toBeLessThanOrEqual(1);
    }
  });

  // One test for each size: all four in one took 84 of a test's 90 seconds in Safari's jobs.
  for (const [width, height] of [
    [820, 1180],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    test(`the looks stay where they are whichever is picked, and every name fits its button, at ${width} by ${height}`, async ({ page }) => {
      await openRefresh(page, await earlierPage(`staysput${width}`));
      await showMe(page);
      const all = await view(page).locator("[data-try]").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.try!));
      await page.setViewportSize({ width, height });
      const seen = new Set<string>();
      for (const id of all) {
        await tryOn(page, id);
        const { at, room } = await view(page)
          .locator("[data-refresh-dock]")
          .evaluate((dock) => {
            const buttons = [...dock.querySelectorAll<HTMLElement>(".pe-try-does button")];
            const box = (e: Element) => [e.getBoundingClientRect().x, e.getBoundingClientRect().width].map((n) => Math.round(n * 2) / 2);
            // The row goes along where they don't all fit, so there each look's place is its place in the row.
            const row = dock.querySelector(".pe-try-looks")!;
            const looks = [...dock.querySelectorAll<HTMLElement>("[data-try]")].map((l) => (row.scrollWidth > row.clientWidth + 1 ? [l.offsetLeft, l.offsetWidth] : box(l)));
            const words = document.createRange();
            words.selectNodeContents(buttons[1]!.querySelector(".inline-flex")!);
            const [t, b] = [words.getBoundingClientRect(), buttons[1]!.getBoundingClientRect()];
            return { at: JSON.stringify([...[dock, row, ...buttons].map(box), ...looks]), room: Math.min(t.left - b.left, b.right - t.right) };
          });
        seen.add(at);
        expect(room, `the room beside the words with ${id} at ${width}`).toBeGreaterThanOrEqual(8);
      }
      expect(seen.size, `the places of all of it at ${width}`).toBe(1);
    });
  }

  test("where the looks don't all fit, the row stays put for one with its neighbours in sight, and goes along for one at its edge", async ({ page }) => {
    await openRefresh(page, await earlierPage("rowgoes"));
    await showMe(page);
    // It stays put for a look with both its neighbours and more in sight.
    await page.setViewportSize({ width: 820, height: 1180 });
    const row = view(page).locator(".pe-try-looks");
    const stands = async (id: string, end: "start" | "end") => {
      await tryOn(page, id);
      await page.waitForTimeout(600);
      const [along, all] = await row.evaluate((el) => [el.scrollLeft, el.scrollWidth - el.clientWidth]);
      expect(all!, "they don't all fit").toBeGreaterThan(20);
      expect(Math.abs(along! - (end === "start" ? 0 : all!)), `${id}: at the row's ${end}`).toBeLessThanOrEqual(1);
    };
    await stands("exhbt2", "start");
    for (const id of ["plate", "field", "drawing", "night2"]) await stands(id, "start");
    await stands("gallery", "end");
    for (const id of ["ledger2", "night2", "drawing"]) await stands(id, "end");
    await stands("exhbt2", "start");
  });

  test("the keyboard's ring round a look is whole, in each of them and at both ends of the row", async ({ page }) => {
    await openRefresh(page, await earlierPage("wholering"));
    await showMe(page);
    const many = await view(page).locator("[data-try]").count();
    for (const [width, height] of [
      [1440, 900],
      [820, 1180],
      [390, 844],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height });
      await settle(page);
      // By the keyboard, as whoever sees the ring comes: from "Keep mine", which is after the row.
      await view(page).getByRole("button", { name: "Keep mine", exact: true }).focus();
      await page.keyboard.press("Shift+Tab");
      await expect(view(page).getByRole("radio", { checked: true })).toBeFocused();
      for (let i = 0; i < many; i++) {
        await page.keyboard.press("ArrowRight");
        await expect(view(page).getByRole("radio", { checked: true })).toBeFocused();
        const id = await view(page).getByRole("radio", { checked: true }).inputValue();
        await bothDrawn(page, id);
        // How far the ring is inside what the row cuts off, on each side. The row glides to it.
        const inside = () =>
          view(page)
            .getByRole("radio", { checked: true })
            .evaluate((el) => {
              const swatch = el.nextElementSibling!;
              const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(swatch);
              if (outlineStyle !== "solid") return -99;
              const by = parseFloat(outlineWidth) + parseFloat(outlineOffset);
              const [s, r] = [swatch.getBoundingClientRect(), el.closest("fieldset")!.getBoundingClientRect()];
              return Math.min(s.left - by - r.left, r.right - s.right - by, s.top - by - r.top, r.bottom - s.bottom - by);
            });
        await expect.poll(inside, { message: `${id} at ${width}` }).toBeGreaterThanOrEqual(0);
      }
    }
    // A press by hand on another has none. (On the one that has the focus, Chrome keeps the ring it had.)
    expect(await view(page).getByRole("radio", { checked: true }).inputValue()).not.toBe("field");
    await tryOn(page, "field");
    await expect(view(page).getByRole("radio", { name: "Field", exact: true })).toBeChecked();
    expect(await view(page).getByRole("radio", { checked: true }).evaluate((el) => getComputedStyle(el.nextElementSibling!).outlineStyle)).toBe("none");
  });

  test("the dock is as wide as what is in it", async ({ page }) => {
    await openRefresh(page, await earlierPage("onedock", "exhbt", { plan: "free", look: null }));
    await press(offer(page), "Show me");
    await bothDrawn(page, "exhbt2");
    const dock = (await view(page).locator("[data-refresh-dock]").boundingBox())!;
    expect(dock.width, "two buttons").toBeLessThan(420);
    expect(Math.abs(dock.x + dock.width / 2 - 720), "in the middle").toBeLessThan(1);
  });
});

test("the cross's tooltip can be read, and the pages show a ring when the keyboard is on them", async ({ page }) => {
  await openRefresh(page, await earlierPage("tooltip"));
  await showMe(page);
  await tryOn(page, "gallery");
  await view(page).getByRole("button", { name: "Close and keep mine" }).hover();
  await expect(tooltips(page)).toHaveText("Close and keep mine");
  expect(await lowContrast(page, '[role="tooltip"]:popover-open')).toEqual([]);
  const [ink, ground] = await tooltips(page).evaluate((el) => {
    const over = (from: Element | null) => {
      for (let e = from; e; e = e.parentElement) if (!/rgba\(.*, 0\)|transparent/.test(getComputedStyle(e).backgroundColor)) return getComputedStyle(e).backgroundColor;
      return "";
    };
    return [getComputedStyle(el).color, over(el)];
  });
  expect(ink, "never the one on itself").not.toBe(ground);

  // The new look is drawn over the pages' own ring, so the ring is drawn over both.
  await line(page).focus();
  const pages = view(page).getByRole("region", { name: "Your page, both ways" });
  const ringed = () => pages.evaluate((el) => ({ focus: el === document.activeElement, ...(({ outlineStyle, outlineWidth, height }) => ({ outlineStyle, outlineWidth, height: Math.round(parseFloat(height)) }))(getComputedStyle(el.querySelector(".pe-try-over")!, "::after")), window: el.clientHeight }));
  expect((await ringed()).outlineStyle).toBe("none");
  for (let i = 0; i < 12 && !(await ringed()).focus; i++) await page.keyboard.press("Shift+Tab");
  const now = await ringed();
  expect(now).toMatchObject({ focus: true, outlineStyle: "solid", outlineWidth: "3px", height: now.window });
});
