import { expect, test, type Page } from "@playwright/test";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { TRY_OWN_COOKIE } from "../lib/try-first";
import { AS_IT_WAS } from "./as-it-was";
import { buildAhead, uniqueEmail } from "./helpers";

// An admin's own trying matters only while the folder is off for everyone (decision 0054).
test.use({ storageState: AS_IT_WAS });

/*
 * Trying the folder import first (decision 0054): an admin turns it on at /admin/try, in their own browser, while it is off
 * for everyone, and nobody else gets anything from the same cookie. The rule itself is e2e/try-first-rules.spec.ts, and
 * the import is e2e/folder-*.spec.ts. /dev/admin stands in for the role. The test server has no EXHBT_FOLDER, so it is off.
 */

const TEXT =
  "I timed how long people waited at the surgery on Mill Road for four weeks. I logged 212 visits in a spreadsheet. The average wait fell from 23 minutes to 14 minutes after we moved the booking desk. I checked the times against the desk's own record.";
const admin = async (page: Page, on = true) => expect((await page.request.get(`/dev/admin?role=${on ? "admin" : "user"}`)).status()).toBe(200);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const turn = async (page: Page, part: string, on: boolean) => expect((await page.request.post("/api/admin/try", { form: { part, on: on ? "1" : "0" }, maxRedirects: 0 })).status()).toBe(303);
const cookie = async (page: Page) => (await page.context().cookies()).find((c) => c.name === TRY_OWN_COOKIE)?.value;
const healthSays = async (page: Page) => ((await (await page.request.get("/api/health?only=folder")).json()) as { folder: string }).folder;
async function logIn(page: Page) {
  await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("try-folder"))}&next=/account`, { maxRedirects: 0 });
  await page.request.get("/dev/plan?plan=premium&next=/account", { maxRedirects: 0 });
}
const stored = async (page: Page, id: string) => ((await (await page.request.post("/dev/folder", { data: { doc: id } })).json()) as { doc: ExhbtDoc }).doc;

/** What of it this person gets: its page, the way in on the chooser, and every number to check on a new draft. */
async function gets(page: Page) {
  const read = async (path: string) => (await page.request.get(path)).text();
  const res = await page.request.post("/api/exhbts/draft", { data: { text: TEXT } });
  expect(res.status()).toBe(200);
  const { id } = (await res.json()) as { id: string };
  return {
    id,
    page: /<title>Start from a folder/.test(await read("/exhbts/new?start=folder")),
    way: /data-way="folder"/.test(await read("/exhbts/new")),
    checks: "checks" in (await stored(page, id)),
  };
}
const NOTHING = { page: false, way: false, checks: false };
const ALL = { page: true, way: true, checks: true };

test.beforeAll(({ request }) => buildAhead(request, ["/admin/try", "/exhbts/new", "/api/exhbts/draft", "/api/admin/try", "/api/health?only=folder", "/dev/folder", "/dev/plan", "/legal/privacy"]));

test("an admin turns it on and gets the page, the way in and the new checks, then turns it off", async ({ page }) => {
  await logIn(page);
  await admin(page);
  expect(await gets(page)).toMatchObject(NOTHING);
  await page.goto("/admin/try");
  await expect(page.getByRole("link", { name: "Start from a folder" })).toHaveCount(0);

  await button(page, "Turn on a folder of projects").click();
  await expect(button(page, "Turn off a folder of projects")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/try#try-folder$/);
  const mine = await gets(page);
  expect(mine).toMatchObject(ALL);
  // Everyone else still has it off, and /api/health says so to the admin too.
  expect(await healthSays(page)).toBe("off");
  await page.getByRole("link", { name: "Start from a folder" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Start from a folder" })).toBeVisible();

  await page.goto("/admin/try");
  await button(page, "Turn off a folder of projects").click();
  await expect(button(page, "Turn on a folder of projects")).toBeVisible();
  expect(await cookie(page)).toBeUndefined();
  expect(await gets(page)).toMatchObject(NOTHING);
  // What was made while it was on keeps what it has to check.
  expect(await stored(page, mine.id)).toHaveProperty("checks");
});

test("the same cookie in anyone else's browser gives nothing, and the parts are turned on and off apart", async ({ page, baseURL }) => {
  await logIn(page);
  await page.context().addCookies([{ name: TRY_OWN_COOKIE, value: "folder", url: baseURL! }]);
  expect(await gets(page)).toMatchObject(NOTHING);
  await admin(page);
  expect(await gets(page)).toMatchObject(ALL);
  await turn(page, "themes", true);
  expect(await cookie(page)).toBe("themes.folder");
  await turn(page, "folder", false);
  expect(await cookie(page)).toBe("themes");
  expect(await gets(page)).toMatchObject(NOTHING);
  await turn(page, "folder", true);
  await admin(page, false);
  expect(await gets(page)).toMatchObject(NOTHING);
});

test("the privacy page says what everyone gets, whoever reads it", async ({ page }) => {
  await logIn(page);
  await admin(page);
  const sent = async () => (await (await page.request.get("/legal/privacy")).text()).replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/\?v=\d+/g, "");
  const before = await sent();
  await turn(page, "folder", true);
  expect((await sent()) === before).toBe(true);
  expect(before).not.toContain("start from a folder");
});
