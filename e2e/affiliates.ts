import AxeBuilder from "@axe-core/playwright";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { withoutFinish } from "./helpers";

/* What the affiliate specs share (decision 0062). Each spec says for itself what it is about. */

export const unique = (tag: string) => `${tag}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`.slice(0, 20);
/** The pages an affiliate or a founder has, and the one a visitor has. */
export const THEIR_PAGES = ["/affiliates", "/affiliates/terms", "/affiliates/kit", "/affiliates/join", "/affiliates/dashboard"] as const;
/** A page the development server hasn't made yet takes it a while. */
export const FIRST = { timeout: 60_000 };

/** A browser that has never been here, with affiliates on for it, or off. */
export async function fresh(page: Page, on: "affiliates" | "off" = "affiliates") {
  await page.context().clearCookies();
  await page.request.get(`/dev/pages?set=${on}`, { maxRedirects: 0 });
}
/** Signs in (the stand-in for the emailed link). */
export const signIn = (page: Page, email: string, next = "/account") => page.request.get(`/auth/dev?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`, { maxRedirects: 0 });
/** Asks /dev/affiliates, which can also give the person logged in a link, sales and visits. */
export async function dev<T = { said: { ok: boolean } | null }>(by: { request: APIRequestContext }, query = ""): Promise<T> {
  const res = await by.request.get(`/dev/affiliates${query}`);
  expect(res.ok(), query).toBe(true);
  return (await res.json()) as T;
}
/** Somebody with a link of their own, still signed in. `more` is for /dev/affiliates: sales, opened, started. */
export async function affiliate(page: Page, more = "", tag = "maya") {
  const name = unique(tag), email = `${name}@example.com`;
  await fresh(page);
  await signIn(page, email);
  expect((await dev(page, `?join=${name}${more}`)).said).toEqual({ ok: true });
  return { name, email };
}

/** Nothing axe can find, and nothing wider than the screen, at a phone's two widths and a laptop's. */
export async function goodAtEveryWidth(page: Page, what: string) {
  const was = page.viewportSize()!;
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), { message: `${what} is wider than a screen of ${width}` }).toBeLessThanOrEqual(0);
    // The title of a page made for one person comes a moment after its words.
    await expect(page, `${what} has a title`).toHaveTitle(/\S/);
    await withoutFinish(page);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join("; ")}`), `${what} at ${width}`).toEqual([]);
  }
  await page.setViewportSize(was);
}
