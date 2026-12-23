import { knewOldNames, NAMES_LIVE, NOTE_ENDS } from "../lib/new-names";
import { FULL } from "./fixtures/portfolio-pages";
import { expect, fresh, HOME, openEditor, settle, test, waitReady } from "./portfolio-editor";

/*
 * The note that tells someone who knew the old names what they are now (decision 0044, lib/new-names.ts). `?names=old`
 * is a development stand-in for a project from before the new names went live: a test can only make one today.
 */

const at = (changed: number, published: number | null = null) => ({
  updatedAt: new Date(changed).toISOString(),
  publishedAt: published === null ? null : new Date(published).toISOString(),
});

test("only someone with a project from before that day knew the old names, and nobody is told once the note has ended", () => {
  expect(knewOldNames([at(NAMES_LIVE - 1)], NAMES_LIVE)).toBe(true);
  // As the database writes a time.
  expect(knewOldNames([{ updatedAt: "2026-12-10T09:30:00.123456+00:00", publishedAt: null }], NAMES_LIVE)).toBe(true);
  // Published before, changed since.
  expect(knewOldNames([at(NAMES_LIVE + 5, NAMES_LIVE - 5)], NAMES_LIVE + 6)).toBe(true);
  expect(knewOldNames([at(NAMES_LIVE), at(NAMES_LIVE + 1)], NAMES_LIVE + 2)).toBe(false);
  expect(knewOldNames([], NAMES_LIVE)).toBe(false);
  expect(knewOldNames([at(NAMES_LIVE - 1)], NOTE_ENDS)).toBe(false);
});

test("the note stays until it is closed, moves nothing, and does not come back", async ({ page, context }) => {
  const note = page.getByText("Your whole page is now called your exhbt.", { exact: false });
  const top = () => page.locator(HOME).first().evaluate((el) => el.getBoundingClientRect().y + scrollY);
  // Another account closed it in this browser: this person is still told.
  await context.addCookies([{ name: "exhbt_names_told", value: "someone-else", url: "http://localhost" }]);
  await openEditor(page, fresh(FULL, "names"));
  await settle(page);
  await expect(note).toHaveCount(0);
  const before = await top();

  await page.goto("/portfolio?names=old");
  await waitReady(page);
  await expect(note).toBeVisible();
  await settle(page);
  expect(await top()).toBe(before);
  await page.locator(".astryx-toast").filter({ has: note }).getByRole("button").click();
  await expect(note).toHaveCount(0);
  const cookie = (await context.cookies()).find((c) => c.name === "exhbt_names_told");
  expect(cookie).toMatchObject({ sameSite: "Lax", path: "/" });
  expect(cookie!.value).not.toBe("someone-else");
  expect(cookie!.expires - Date.now() / 1000).toBeGreaterThan(89 * 24 * 3600);

  await page.goto("/portfolio?names=old");
  await waitReady(page);
  await settle(page);
  await expect(note).toHaveCount(0);
});
