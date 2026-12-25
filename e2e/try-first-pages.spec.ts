import { expect, test, type Page } from "@playwright/test";
import { KNOWN_FILE } from "../lib/ai/story-stand-in";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { TRY_OWN_COOKIE } from "../lib/try-first";
import { AS_IT_WAS } from "./as-it-was";
import { publish } from "./editor";
import { buildAhead } from "./helpers";
import { freshName, waitReady } from "./page-editor";

/*
 * Trying the stories and the tiles first (decision 0054): an admin turns each on at /admin/try, in their own browser, while
 * it is off for everyone, and nobody else gets anything from the same cookie. The rule itself is
 * e2e/try-first-rules.spec.ts. /dev/admin stands in for the role. Both are off here (as-it-was.ts).
 */

// An admin's own trying matters only while the two are off for everyone.
test.use({ storageState: AS_IT_WAS });

const admin = async (page: Page, on = true) => expect((await page.request.get(`/dev/admin?role=${on ? "admin" : "user"}`)).status()).toBe(200);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const turn = async (page: Page, part: string, on: boolean) => expect((await page.request.post("/api/admin/try", { form: { part, on: on ? "1" : "0" }, maxRedirects: 0 })).status()).toBe(303);
const cookie = async (page: Page) => (await page.context().cookies()).find((c) => c.name === TRY_OWN_COOKIE)?.value;
const stored = async (page: Page, id: string) => ((await (await page.request.post("/dev/folder", { data: { doc: id } })).json()) as { doc: ExhbtDoc }).doc;

/** Someone with a page in one of the new themes and no project on it yet, logged in. */
async function start(page: Page, tag: string): Promise<string> {
  const username = freshName(tag);
  const seeded = await page.request.post("/dev/portfolio-parity", { data: { username, look: "exhbt2", person: { name: "Alex McNeil" }, layout: { v: 1, slots: [], tiles: {}, header: { skills: true, linkedin: true } }, exhbts: [], featured: null } });
  expect(seeded.status(), await seeded.text()).toBe(200);
  await page.request.get(`/auth/dev?email=${username}@example.com&next=/account`, { maxRedirects: 0 });
  return username;
}
/** Drafts a project from the file the stand-in knows, and says whether it is told as a story. A tile needs no words of its own: it takes the project's (decision 0050). */
async function draft(page: Page) {
  const res = await page.request.post("/api/exhbts/draft", { data: { text: KNOWN_FILE } });
  expect(res.status(), await res.text()).toBe(200);
  const { id } = (await res.json()) as { id: string };
  const doc = await stored(page, id);
  return { id, story: doc.story === true };
}
const wall = (page: Page) => page.locator("[data-wall-tile]");

test.beforeAll(async ({ request }) => {
  test.setTimeout(240_000);
  await buildAhead(request, ["/admin/try", "/portfolio", "/api/exhbts/draft", "/dev/folder"]);
});

test("an admin turns on stories, and a draft is told as one; turned off, that one stays a story and the next is not", async ({ page }) => {
  await start(page, "trystory");
  await admin(page);
  expect(await draft(page)).toMatchObject({ story: false });
  await page.goto("/admin/try");
  await button(page, "Turn on projects that tell a story").click();
  await expect(page).toHaveURL(/\/admin\/try#try-story$/);
  await expect(page.getByRole("link", { name: "Open your projects" })).toBeVisible();
  expect(await cookie(page)).toBe("story");
  expect(await (await page.request.get("/api/health?only=story")).json(), "what everyone gets").toEqual({ story: "off" });
  const mine = await draft(page);
  expect(mine).toMatchObject({ story: true });
  await page.goto("/admin/try");
  await button(page, "Turn off projects that tell a story").click();
  await expect(button(page, "Turn on projects that tell a story")).toBeVisible();
  expect(await cookie(page)).toBeUndefined();
  expect((await stored(page, mine.id)).story).toBe(true);
  expect(await draft(page)).toMatchObject({ story: false });
});

test("an admin turns on tiles, and their first project is hung as one; turned off, it stays hung", async ({ page }) => {
  await start(page, "trytiles");
  await admin(page);
  await page.goto("/admin/try");
  await button(page, "Turn on tiles you shape, and a page for each job").click();
  await expect(page).toHaveURL(/\/admin\/try#try-tiles$/);
  expect(await cookie(page)).toBe("tiles");
  const mine = await draft(page);
  expect(mine).toMatchObject({ story: false });
  // A draft waits under the wall, as every draft does. Published, it is on it.
  await page.goto(`/exhbts/${mine.id}/edit`);
  await waitReady(page);
  await publish(page);
  await page.goto("/admin/try");
  await page.getByRole("link", { name: "Shape your exhbt" }).click();
  // The live site opens the page itself here. The test server opens the step builder until an admin asks for the page.
  await button(page, "Try the new editor").click();
  await expect(wall(page)).toHaveCount(1);
  await expect(wall(page)).toHaveAttribute("data-wall-tile", mine.id);
  await expect(wall(page).locator(".hg-tile")).toHaveAttribute("data-z", "4");
  await turn(page, "tiles", false);
  await page.goto("/portfolio");
  await expect(wall(page)).toHaveCount(1);
});

test("the same cookie in anyone else's browser gives neither", async ({ page, baseURL }) => {
  await start(page, "trynobody");
  await page.context().addCookies([{ name: TRY_OWN_COOKIE, value: "story.tiles", url: baseURL! }]);
  expect(await draft(page)).toMatchObject({ story: false });
  await page.goto("/portfolio");
  await expect(page.locator("[data-portfolio-home]").first()).toBeVisible();
  await expect(wall(page)).toHaveCount(0);
});
