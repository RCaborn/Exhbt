import type { APIRequestContext, Page } from "@playwright/test";
import type { BuilderState } from "../app/(app)/portfolio/steps";
import { REFRESH_COOKIE } from "../components/portfolio-editor/bar/strip-cookie";
import { TRY_OWN_COOKIE } from "../lib/try-first";
import { UPDATES } from "../lib/updates";
import { FULL } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { buildAhead } from "./helpers";
import { expect, fresh, openEditor, seed, setKind, settle, signIn, stateNow, test, waitReady } from "./portfolio-editor";

/*
 * "Refresh your page" (decision 0055) as a running server gives it out: who it is on for, what their page is sent, the
 * cookie for an answer, and that cookie's line in the policy. The rules are e2e/refresh-rules.spec.ts's, with no page open.
 * The test server has the switch off, so each browser here is told it is on.
 */
test.skip(process.env.EXHBT_REFRESH === "on", "it tries the switch both ways");
test.beforeAll(({ request }) => buildAhead(request, ["/dev/pages", "/dev/themes", "/portfolio", "/admin/try", "/api/health?only=refresh", "/legal/cookies"]));

const OFFER = UPDATES[0];
const tell = async (page: Page, ...paths: string[]) => {
  for (const path of paths) expect((await page.request.get(path, { maxRedirects: 0 })).status(), path).toBe(307);
};
const NEW_LOOKS = "/dev/themes?set=on";
const everyoneGets = async (by: APIRequestContext) => ((await (await by.get("/api/health?only=refresh")).json()) as { refresh: string }).refresh;

/** Someone with a page in an earlier look and projects on it, logged in, with the new looks out. */
async function someone(page: Page, tag: string) {
  const f = { ...fresh(FULL, tag), look: "classic" };
  const seeded = await seed(page, f);
  await setKind(page, "page");
  await tell(page, NEW_LOOKS);
  await signIn(page, f.username, "/account");
  return seeded;
}

/** Every `refresh` in what the server sends of their page: the offer, and the note the page keeps. */
async function sent(page: Page): Promise<unknown[]> {
  const html = await (await page.request.get("/portfolio")).text();
  const data = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1]!) as string).join("");
  expect(data, "the page's data was found").toContain('"themeId":"classic"');
  return [...new Set([...data.matchAll(/"refresh":(null|\{[^{}]*\})/g)].map((m) => m[1]!))].map((v) => JSON.parse(v) as unknown);
}

test("the tests' own address turns it on for one browser, and the health page says so there alone", async ({ page, request }) => {
  expect(await everyoneGets(page.request)).toBe("off");
  await tell(page, "/dev/pages?set=tiles.refresh");
  expect(await everyoneGets(page.request)).toBe("on");
  expect(await everyoneGets(request)).toBe("off");
  for (const set of ["", "Refresh", "refresh.", "refresh.nothing"]) expect((await page.request.get(`/dev/pages?set=${set}`, { maxRedirects: 0 })).status(), set).toBe(400);
  await tell(page, "/dev/pages?set=off");
  expect(await everyoneGets(page.request)).toBe("off");
});

test("an admin turns it on for themselves: their page is sent the offer while everyone else's is as it was", async ({ page, baseURL }) => {
  await someone(page, "refreshtry");
  expect((await page.request.get("/dev/admin?role=admin")).status()).toBe(200);
  expect(await sent(page)).toEqual([]);
  await page.goto("/admin/try");
  const row = page.getByRole("region", { name: "A refresh for your page", exact: true });
  await row.getByRole("button", { name: "Turn on a refresh for your page", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/try#try-refresh$/);
  await expect(row.getByRole("link", { name: "Try a new look", exact: true })).toHaveAttribute("href", "/portfolio?open=look");
  expect((await page.context().cookies()).find((c) => c.name === TRY_OWN_COOKIE)?.value).toBe("refresh");
  expect(await everyoneGets(page.request)).toBe("off");
  expect(await sent(page)).toContainEqual(OFFER);
  await row.getByRole("button", { name: "Turn off a refresh for your page", exact: true }).click();
  await expect(row.getByRole("button", { name: "Turn on a refresh for your page", exact: true })).toBeVisible();
  expect(await sent(page)).toEqual([]);
  // The same cookie in the browser of someone who isn't one.
  expect((await page.request.get("/dev/admin?role=user")).status()).toBe(200);
  await page.context().addCookies([{ name: TRY_OWN_COOKIE, value: "refresh", url: baseURL! }]);
  expect(await sent(page)).toEqual([]);
});

test("an answer is kept in a cookie the server sends, and the page is sent no offer while that person's is there", async ({ page, request }) => {
  const answer = (by: APIRequestContext, update: string = OFFER.id) => by.post("/api/portfolio/put-away", { form: { name: REFRESH_COOKIE, update } });
  const { userId } = await someone(page, "refreshtold");
  const none = async (by: APIRequestContext, status: number, update?: string) => {
    const res = await answer(by, update);
    expect([res.status(), res.headers()["set-cookie"]]).toEqual([status, undefined]);
  };
  await none(request, 401);
  // Off, there is nothing to answer.
  await none(page.request, 400);
  await tell(page, "/dev/pages?set=refresh");
  await none(page.request, 400, "nothing");
  expect(await sent(page)).toContainEqual(OFFER);
  const kept = await answer(page.request);
  expect(kept.status()).toBe(204);
  expect(kept.headers()["set-cookie"]).toMatch(/^exhbt_refresh_told=looks\.[^;]+; Path=\/; .*Max-Age=31536000.*SameSite=lax/i);
  expect(decodeURIComponent((await page.context().cookies()).find((c) => c.name === REFRESH_COOKIE)!.value)).toBe(`${OFFER.id}.${userId}`);
  expect(await sent(page)).toEqual([null]);
  // Somebody else in the same browser hasn't answered.
  await someone(page, "refreshother");
  expect(await sent(page)).toContainEqual(OFFER);
});

const LINE = "New looks (exhbt_refresh_told). Set only if you answer when the exhbt editor offers you a new look, so we don’t offer it again. Using one is an answer. So is Not now, and so is closing the new looks with Keep mine, the cross, Escape or your browser’s Back. It holds which offer it was and your account’s id, and lasts a year.";
test("the cookie policy names the cookie while it is on for everyone, and no legal page changes in any other way", async ({ page }) => {
  const lines = async (doc: string) => {
    await page.goto(`/legal/${doc}`);
    return page.locator("h1, .hint, .prose-read :is(h2, h3, p, li)").evaluateAll((els) => els.map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim()));
  };
  for (const doc of ["cookies", "privacy", "terms"]) {
    await tell(page, "/dev/pages?set=off");
    const off = await lines(doc);
    expect(off.length, doc).toBeGreaterThan(10);
    await tell(page, "/dev/pages?set=refresh");
    const on = await lines(doc);
    expect(on.filter((l) => l !== LINE), doc).toEqual(off);
    // After the note about the new names, whose cookie is kept the same way.
    if (doc === "cookies") expect(on[on.indexOf(LINE) - 1]).toMatch(/^New names \(exhbt_names_told\)\./);
    else expect(on, doc).not.toContain(LINE);
  }
});

test("a visitor's page is sent nothing of the note", async ({ page, request }) => {
  const f = { ...fresh(FULL, "refreshseen"), look: "classic" };
  await seed(page, { ...f, layout: { ...(f.layout as object), refresh: { on: OFFER.from, said: "used", from: "a-look-from-before", to: "classic" } } });
  const res = await request.get(`/p/${f.username}`);
  expect(res.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain(f.person.name);
  expect(html).not.toMatch(/a-look-from-before|\\"refresh\\":/);
});

test("changes that were saved aren't offered back because the tiles' sizes came home in another order, or for an answer to a refresh", async ({ page }) => {
  await tell(page, NEW_LOOKS, "/dev/pages?set=tiles.refresh");
  const { username } = fresh({ username: "x" } as never, "refreshkept");
  const { userId, ids } = await openEditor(page, await tilePage(username, "exhbt2", { power: 4, galaxies: 3, rota: 1 }));
  const state = await stateNow(page);
  const hang = state.arrangement.hang!;
  const KEY = "exhbt-portfolio-unsaved";
  const offer = page.locator("[data-kept-offer]");
  /** The page opened again, with this kept in the browser as it is when a save had not answered. */
  const openedWith = async (arrangement: Partial<BuilderState["arrangement"]>) => {
    const kept = { owner: userId, at: Date.now(), state: { ...state, arrangement: { ...state.arrangement, ...arrangement } }, why: "left" };
    await page.evaluate(([key, value]) => localStorage.setItem(key!, value!), [KEY, JSON.stringify(kept)]);
    await page.reload();
    await waitReady(page);
  };
  for (const same of [{ hang: { ...hang, size: Object.fromEntries(Object.entries(hang.size).reverse()) } }, { refresh: { on: OFFER.from, said: "later" as const } }]) {
    await openedWith(same);
    // The server has it, so the copy goes at once.
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();
    await settle(page);
    await expect(offer).toHaveCount(0);
  }
  await openedWith({ hang: { ...hang, size: { ...hang.size, [ids.rota!]: 2 } } });
  await expect(offer).toHaveAttribute("data-kept-why", "left");
});
