import type { Page } from "@playwright/test";
import { STRIP_COOKIE } from "../components/portfolio-editor/bar/strip-cookie";
import { FULL, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { buildAhead, holdBack } from "./helpers";
import { expect, fresh, saveState, setKind, settle, signIn, stateNow, test, typeIn, waitReady, waitSaved } from "./portfolio-editor";
import { bothDrawn, card, LOOKS_OUT, offer, openRefresh, press, REFRESH_ON, sentToVisitor, showMe, tell, tryOn, view } from "./refresh-page";

/* A reviewer's own, thrown away after the run. */

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/dev/plan?plan=max", "/account", "/portfolio", "/p/nobody", "/p/nobody/nothing", "/api/portfolio/put-away"]);
});

const problems: string[] = [];
const watch = (page: Page, who: string) => {
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && problems.push(`${who} ${m.type()}: ${m.text().slice(0, 300)}`));
  page.on("pageerror", (e) => problems.push(`${who} threw: ${String(e).slice(0, 300)}`));
};
test.beforeEach(({ page }) => {
  problems.length = 0;
  watch(page, "page");
});
test.afterEach(() => console.log("SAID BY THE BROWSER:", problems.length ? problems.join("\n   ") : "nothing"));

async function earlierPage(tag: string, look = "classic", more: Partial<PortfolioFixture> = {}): Promise<PortfolioFixture> {
  const f = await tilePage(fresh(FULL, tag).username, look, { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
  return { ...f, ...more, person: { ...f.person, photo: true } };
}
const bar = (page: Page) => page.getByRole("toolbar", { name: "Your exhbt" });
const lines = (page: Page) => page.locator(".pe-refresh-lines");
const toasts = (page: Page) => page.locator(".astryx-toast").evaluateAll((all) => all.filter((e) => getComputedStyle(e).visibility !== "hidden").map((e) => e.textContent));
const status = (page: Page) => saveState(page).evaluate((e) => `${e.getAttribute("data-save")}: ${e.textContent}`);
const lookSent = (html: string) => html.match(/data-theme="([a-z0-9-]+)"/)?.[1];

/** The same person on another device. */
async function elsewhere(page: Page, username: string, userId: string) {
  const other = await (await page.context().browser()!.newContext()).newPage();
  watch(other, "phone");
  await setKind(other, "page");
  await tell(other, LOOKS_OUT, REFRESH_ON);
  await other.context().addCookies([{ name: STRIP_COOKIE, value: encodeURIComponent(userId), url: test.info().project.use.baseURL! }]);
  await signIn(other, username);
  await waitReady(other);
  return other;
}

for (const [how, act] of [
  ["Not now", async (page: Page) => press(offer(page), "Not now")],
  ["Show me, then Escape", async (page: Page) => {
    await showMe(page);
    await page.keyboard.press("Escape");
    await expect(view(page)).toHaveCount(0);
  }],
  ["Show me, then the browser's Back", async (page: Page) => {
    await showMe(page);
    await page.goBack();
    await expect(view(page)).toHaveCount(0);
  }],
] as const)
  test(`left open: ${how} on the laptop, after new words and Plate on the phone`, async ({ page, request }) => {
    const f = await earlierPage("leftopen");
    const { userId } = await openRefresh(page, f);
    await expect(offer(page)).toBeVisible();
    const phone = await elsewhere(page, f.username, userId);
    await typeIn(phone, "profile.headline", "Written on the phone since");
    await waitSaved(phone);
    await showMe(phone);
    await press(view(phone), "Use Plate");
    await expect(view(phone)).toHaveCount(0);
    await waitSaved(phone);
    const before = await sentToVisitor(request, `/p/${f.username}`);
    console.log(how, "| a visitor before:", lookSent(before), before.includes("Written on the phone since"));
    expect(before).toContain("Written on the phone since");
    expect(before).toContain('data-theme="plate"');

    await act(page);
    await page.waitForTimeout(1200);
    await waitSaved(page);
    console.log(how, "| the laptop says:", JSON.stringify(await toasts(page)), await status(page));
    const after = await sentToVisitor(request, `/p/${f.username}`);
    console.log(how, "| a visitor after:", lookSent(after), after.includes("Written on the phone since"));
    // Nothing a visitor sees changes until the student presses the button that says so.
    expect.soft(after, "the new words are still there").toContain("Written on the phone since");
    expect.soft(after, "the look they used is still there").toContain('data-theme="plate"');
    // The phone, as its owner next opens it: is there a way back to what was there?
    await phone.goto("/portfolio");
    await waitReady(phone);
    const s = await stateNow(phone);
    console.log(how, "| the phone, opened again:", s.arrangement.themeId, JSON.stringify(s.profile.headline), JSON.stringify(s.arrangement.refresh));
    await phone.context().close();
  });

test("left open: 'Hide this' on the first steps saves nothing", async ({ page, request }) => {
  // The control: the buttons that were under the bar before this one leave the page alone.
  const f = await earlierPage("control");
  const { userId } = await openRefresh(page, { ...f, person: { ...f.person, headline: "" } }, { steps: true });
  const steps = page.locator("[data-first-run]");
  await expect(steps).toBeVisible();
  const phone = await elsewhere(page, f.username, userId);
  await typeIn(phone, "profile.headline", "Written on the phone since");
  await waitSaved(phone);
  const before = await sentToVisitor(request, `/p/${f.username}`);
  await press(steps, "Hide this");
  await page.waitForTimeout(1500);
  expect(await sentToVisitor(request, `/p/${f.username}`)).toBe(before);
  await phone.context().close();
});

test("the new looks are switched off while the view is open, and they press Use", async ({ page, request }) => {
  const f = await earlierPage("switchedoff");
  await openRefresh(page, f);
  await showMe(page);
  await tell(page, "/dev/themes?set=off");
  await press(view(page), "Use Plate");
  await expect(view(page)).toHaveCount(0);
  for (const at of [400, 1500, 2500]) {
    await page.waitForTimeout(at);
    console.log("switched off | says:", JSON.stringify(await toasts(page)), "| status:", await status(page));
  }
  const sent = await sentToVisitor(request, `/p/${f.username}`);
  console.log("switched off | a visitor gets:", lookSent(sent));
  expect(sent).toContain('data-theme="classic"');
  expect.soft(await toasts(page), "nothing says a look is live that isn't").not.toContainEqual(expect.stringContaining("Your new look is live."));
});

test("their plan ends while the view is open, and they press Use", async ({ page, request }) => {
  const f = await earlierPage("planends");
  await openRefresh(page, f);
  await showMe(page);
  await tryOn(page, "gallery");
  expect((await page.request.get("/dev/plan?plan=premium&next=/portfolio", { maxRedirects: 0 })).status()).toBe(307);
  await press(view(page), "Use Gallery");
  await expect(view(page)).toHaveCount(0);
  for (const at of [400, 1500, 2500]) {
    await page.waitForTimeout(at);
    console.log("plan ended | says:", JSON.stringify(await toasts(page)), "| status:", await status(page));
  }
  console.log("plan ended | a visitor gets:", lookSent(await sentToVisitor(request, `/p/${f.username}`)));
});

test("which presses write the cookie", async ({ page }) => {
  await openRefresh(page, await earlierPage("cookie"));
  const kept = async () => (await page.context().cookies()).filter((c) => c.name === "exhbt_refresh_told").length;
  expect(await kept()).toBe(0);
  await showMe(page);
  console.log("cookie | after Show me:", await kept());
  await page.keyboard.press("Escape");
  await expect(view(page)).toHaveCount(0);
  console.log("cookie | after Escape:", await kept());
});

test("both ways in pressed while the view's code is on its way", async ({ page }) => {
  await openRefresh(page, await earlierPage("bothways"), { wait: false });
  await page.goto("/account");
  await page.goto("/portfolio");
  await waitReady(page);
  await expect(offer(page)).toBeVisible();
  const compare = await holdBack(page, /portfolio-editor_refresh_Compare[^?]*\.js/);
  const long = await page.evaluate(() => history.length);
  await press(offer(page), "Show me");
  await bar(page).getByRole("button", { name: "Look", exact: true }).click();
  await lines(page).getByRole("button", { name: /^(New looks|A new look)/ }).click();
  await compare();
  await bothDrawn(page);
  console.log("both ways | entries added:", (await page.evaluate(() => history.length)) - long);
  await page.keyboard.press("Escape");
  await expect(view(page)).toHaveCount(0);
  await page.waitForTimeout(800);
  await page.goBack({ waitUntil: "commit" }).catch(() => {});
  await page.waitForTimeout(1500);
  console.log("both ways | after one press of Back:", new URL(page.url()).pathname);
  expect.soft(new URL(page.url()).pathname, "one press of Back leaves the editor").toBe("/account");
});

test("the picture of the offer while its code is coming, with changes that weren't saved", async ({ page }) => {
  const { userId } = await openRefresh(page, await earlierPage("unsaved"));
  const state = await stateNow(page);
  const kept = { owner: userId, at: Date.now(), state: { ...state, profile: { ...state.profile, headline: "Kept in this browser" } }, why: "left" };
  await page.evaluate((v) => localStorage.setItem("exhbt-portfolio-unsaved", v), JSON.stringify(kept));
  const parts = await holdBack(page, /portfolio-editor_refresh_parts[^?]*\.js/);
  await page.reload();
  await waitReady(page);
  await expect(page.locator("[data-kept-offer]")).toBeVisible();
  await settle(page);
  const seen = () => page.evaluate(() => ({ cards: [...document.querySelectorAll(".pe-offer")].filter((e) => e.getClientRects().length > 0).length, pageAt: Math.round([...document.querySelectorAll("[data-portfolio-home]")].find((e) => e.getClientRects().length > 0)!.getBoundingClientRect().y) }));
  await page.waitForTimeout(700);
  const waiting = await seen();
  await parts();
  await page.waitForTimeout(1500);
  const here = await seen();
  console.log("unsaved | while it is coming:", JSON.stringify(waiting), "| once it is here:", JSON.stringify(here));
  expect.soft(waiting.pageAt, "nothing moves").toBe(here.pageAt);
});

test("the note about the new names and the offer: one at a time", async ({ page }) => {
  await openRefresh(page, await earlierPage("names"), { query: "?names=1" });
  const note = page.locator("[data-names-note]");
  await expect(note).toBeVisible();
  await settle(page);
  await expect(card(page)).toHaveCount(0);
  await note.getByRole("button", { name: "Close this note" }).click();
  await expect(offer(page)).toBeVisible();
  await expect(note).toHaveCount(0);
});

test("the message with Undo, after they go to another page of the app and come back", async ({ page }) => {
  await openRefresh(page, await earlierPage("away"));
  await showMe(page);
  await press(view(page), "Use Plate");
  await expect(page.getByText("Your new look is live.").first()).toBeVisible();
  console.log("away | on the editor:", JSON.stringify(await toasts(page)));
  await page.getByRole("link", { name: "Account", exact: true }).first().click();
  await page.waitForURL(/\/account$/);
  console.log("away | on the account page:", JSON.stringify(await toasts(page)));
  await page.goBack();
  await waitReady(page);
  await settle(page);
  console.log("away | back on the editor:", JSON.stringify(await toasts(page)), (await stateNow(page)).arrangement.themeId);
  await waitSaved(page);
  expect((await stateNow(page)).arrangement.themeId).toBe("plate");
});
