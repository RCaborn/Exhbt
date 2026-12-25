import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { STRIP_COOKIE } from "../components/portfolio-editor/bar/strip-cookie";
import type { PortfolioFixture } from "./fixtures/portfolio-pages";
import { atRest } from "./page-editor";
import { seed, setKind, settle, signIn, waitReady, type Seeded } from "./portfolio-editor";

/*
 * What the two specs of "Refresh your page" share (decision 0055): e2e/refresh.spec.ts, and e2e/refresh-phone.spec.ts, which
 * runs on the phones' own devices. How to get to a page that is offered one, the view a look is tried on in, and how to read
 * a page as a visitor gets it.
 */

/** Tells this browser what the site has on for everyone. The test server's own settings are as they were for every other test. */
export async function tell(page: Page, ...paths: string[]) {
  for (const path of paths) expect((await page.request.get(path, { maxRedirects: 0 })).status(), path).toBe(307);
}
/** The new looks are out, and every account is from before them. */
export const LOOKS_OUT = "/dev/themes?set=on";
export const REFRESH_ON = "/dev/pages?set=story.tiles.refresh";

type Opts = {
  query?: string;
  /** False: don't wait for the editor. */
  wait?: boolean;
  /** The first steps are still showing, so the offer waits behind them. */
  steps?: boolean;
  /** Something else for the browser to be told. */
  told?: string[];
};

/** Opens the editor for a page from before the new looks, its first steps put away: what the refresh is offered to. */
export async function openRefresh(page: Page, fixture: PortfolioFixture, { query = "", wait = true, steps = false, told = [LOOKS_OUT, REFRESH_ON] }: Opts = {}): Promise<Seeded> {
  const seeded = await seed(page, fixture);
  await setKind(page, "page");
  await tell(page, ...told);
  // Before the page is asked for, as in every later visit: the server reads it.
  if (!steps) await page.context().addCookies([{ name: STRIP_COOKIE, value: encodeURIComponent(seeded.userId), url: test.info().project.use.baseURL! }]);
  await signIn(page, fixture.username, `/portfolio${query}`);
  if (wait) await waitReady(page);
  return seeded;
}

/* ---------- The offer ---------- */

/** The offer, once it can be pressed. While the editor is on its way there is a picture of it, which assistive technology doesn't have. */
export const offer = (page: Page): Locator => page.getByRole("region", { name: "Something new", exact: true });
/** The offer as it is drawn, by the server, the loading view or the editor. */
export const card = (page: Page): Locator => page.locator(".pe-offer");
/** Where something is, once it is drawn: one picture of the offer takes another's place as the page wakes. */
export async function placeOf(at: Locator) {
  let box: Awaited<ReturnType<Locator["boundingBox"]>> = null;
  await expect.poll(async () => (box = await at.boundingBox())).not.toBeNull();
  return box!;
}
/** Presses a button of the offer while it is still a picture, as a hand would: assistive technology has no button there yet. */
export async function pressPicture(page: Page, does: "show" | "later", how: "mouse" | "tap" = "mouse") {
  const button = card(page).locator(`[data-does="${does}"]`).filter({ visible: true });
  const { x, y, width, height } = await placeOf(button);
  if (how === "tap") await page.touchscreen.tap(x + width / 2, y + height / 2);
  else await page.mouse.click(x + width / 2, y + height / 2);
}
/** What the picture's two buttons show: the same words, or that one is waiting. */
export const waitingOn = (page: Page): Promise<string[]> =>
  page.locator(".pe-offer [data-does]").evaluateAll((all) => all.filter((e) => [...e.querySelectorAll("button")].some((b) => b.getClientRects().length > 0 && b.getAttribute("aria-busy") === "true")).map((e) => (e as HTMLElement).dataset.does!));
export const press = (within: Locator, name: string) => within.getByRole("button", { name, exact: true }).click();

/** What the editor is saying, on the screen. The same words are in a line for screen readers. */
export const said = (page: Page, words: string): Locator => page.getByRole("region", { name: "Notifications" }).getByText(words, { exact: true }).filter({ visible: true });

/* ---------- The view a look is tried on in ---------- */

export const view = (page: Page): Locator => page.locator("[data-refresh-view]");
export const copy = (page: Page, which: "now" | "new"): Locator => view(page).locator(`[data-copy="${which}"]`);
export const line = (page: Page): Locator => view(page).getByRole("slider");
/** Where the line stands: how much of the window shows their page as it is, 0 to 100. */
export const lineAt = async (page: Page): Promise<number> => Number(await line(page).inputValue());
/** Where the line is drawn, as a share of the window: the same number, read off the screen. */
export const lineSeenAt = (page: Page): Promise<number> =>
  view(page)
    .locator(".pe-try-line")
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      return Math.round(((r.x + r.width / 2) / document.documentElement.clientWidth) * 1000) / 10;
    });
/** The looks the view offers, by name, in order. */
export const looksIn = (page: Page): Promise<string[]> => view(page).getByRole("radio").evaluateAll((els) => els.map((e) => e.closest("label")!.innerText.trim()));

/** Both pages are drawn, with this look the one being tried, and nothing is still coming. */
export async function bothDrawn(page: Page, look = "plate") {
  await expect(copy(page, "now")).toBeVisible();
  await expect(copy(page, "new")).toHaveAttribute("data-theme", look);
  await settle(page);
}
/** Opens the view from the offer. */
export async function showMe(page: Page) {
  await press(offer(page), "Show me");
  await bothDrawn(page);
}
/** Tries another of the looks on. */
export async function tryOn(page: Page, id: string) {
  await view(page).locator(`[data-try="${id}"]`).click();
  await bothDrawn(page, id);
}

/* ---------- A page as a visitor gets it ---------- */

/**
 * What a visitor's browser is sent, whole. `host`: the page is asked for on that person's own address, as a job's is.
 * The development server stamps its files with the time and its data with where each part was made, so there only what is
 * drawn is compared. The tests' build and the live site have neither, and there it is every byte.
 */
export async function sentToVisitor(request: APIRequestContext, path: string, host?: string): Promise<string> {
  const port = new URL(test.info().project.use.baseURL!).port;
  const res = await request.get(path, { headers: host ? { host: `${host}.localhost:${port}` } : {}, maxRedirects: 0 });
  expect(res.status(), path).toBe(200);
  const html = await res.text();
  return process.env.E2E_BUILT === "1" ? html : html.replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/\?v=\d+/g, "");
}

/** Everything drawn in `root`, an element to a line: its place and size on the page, its colours, its type and its own words. */
export async function drawn(page: Page, root: string): Promise<string[]> {
  await settle(page);
  // A button on the page fades to its colour in another look.
  await atRest(page);
  return page.locator(root).evaluate((home) => {
    const at = home.getBoundingClientRect();
    const half = (n: number) => Math.round(n * 2) / 2;
    return [...home.querySelectorAll("*")]
      .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden")
      .map((e) => {
        const r = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        const words = [...e.childNodes].map((n) => (n.nodeType === Node.TEXT_NODE ? n.textContent : "")).join("").trim();
        return [e.tagName.toLowerCase(), ...[r.x - at.x, r.y - at.y, r.width, r.height].map(half), s.color, s.backgroundColor, s.fontFamily.split(",")[0], s.fontSize, s.fontWeight, words].join(" ");
      });
  });
}
