import type { APIRequestContext, Page } from "@playwright/test";
import { PLAN_NAMES } from "../lib/entitlements";
import { portfolioHost } from "../lib/hosts";
import { reservedFor } from "../lib/link-rules";
import { NORTHFIELD, POSTER, withLinks } from "./fixtures/job-links";
import type { PortfolioFixture } from "./fixtures/portfolio-pages";
import { waitForStepBuilder } from "./helpers";
import { JOB_CANVAS, READY, choosePage, expect, jobsNow, openEditor, rail, seed, setKind, signIn, test } from "./portfolio-editor";

/*
 * On Free an address is reserved, never live (decision 0045; Rory, 24 Dec 2026: "free has link reservation... not live
 * link!"). Nobody else can take it, and nothing opens at it until its owner is on a paid plan with a project published.
 * The person here is the hardest case: they paid once, so they have an address, published projects, one hidden and two job
 * links that were on. No screen of theirs may offer the address to send, and no visitor may get anything at it.
 */

/** Somebody back on Free, with everything a paid plan let them make. */
function lapsed(tag: string): PortfolioFixture {
  const f = withLinks(tag, "free");
  return { ...f, exhbts: f.exhbts.map((e) => ((e.doc as { title: string }).title === POSTER ? { ...e, hidden: true } : e)) };
}

const toolbar = (page: Page) => page.getByRole("toolbar", { name: "Your exhbt" });
const NOT_FOUND = "Employers get “not found” on your plan.";

/** Nothing on this screen offers the address as something to open or to send. */
async function offersNothing(page: Page, username: string) {
  for (const name of ["Share", "Copy link"]) await expect(page.getByRole("button", { name, exact: true }), name).toHaveCount(0);
  for (const name of ["View my exhbt", portfolioHost(username)]) await expect(page.getByRole("link", { name }), name).toHaveCount(0);
  await expect(page.getByText("Live", { exact: true })).toHaveCount(0);
}

test.describe("on Free, with an address and published projects", () => {
  test("the editor's bar, its menu and the address sheet say the address is reserved, and offer nothing to send", async ({ page }) => {
    const f = lapsed("resbar");
    await openEditor(page, f);
    await expect(toolbar(page).getByRole("button", { name: "Your address", exact: true })).toBeVisible();
    await offersNothing(page, f.username);
    await toolbar(page).getByRole("button", { name: "More", exact: true }).click();
    await expect(page.getByRole("menuitem", { name: "Team projects" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Share", exact: true })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await toolbar(page).getByRole("button", { name: "Your address", exact: true }).click();
    const sheet = page.locator('[data-sheet="address"]');
    await expect(sheet).toContainText(reservedFor(f.username));
    await expect(sheet.getByText("Hide from search")).toHaveCount(0);
    await offersNothing(page, f.username);
  });

  test("the page itself: hidden projects, the visitor's view and the steps promise no link", async ({ page }) => {
    await openEditor(page, lapsed("respage"));
    const hidden = page.locator(`${READY} [data-hidden-row]`);
    await expect(hidden).toContainText("Only you can see these. Show puts one back on your exhbt.");
    await expect(hidden).not.toContainText("link");
    await expect(page.locator(`${READY} [data-first-run]`)).not.toContainText(/employers will see|link to send/);
    const tile = page.locator(`${READY} [data-section-frame="work"] [data-tile-frame]`).first();
    await tile.hover();
    await tile.getByRole("button", { name: /^Hide / }).hover();
    const tip = page.getByRole("tooltip").filter({ hasText: "Take it off your exhbt." });
    await expect(tip).toBeVisible();
    await expect(tip).not.toContainText("link");
    await toolbar(page).getByRole("button", { name: "See as a visitor", exact: true }).click();
    await expect(page.locator(`${READY} > [aria-live="polite"][data-said]`)).toHaveText("This is your exhbt as an employer would see it.");
    await expect(page.locator("[data-canvas=visitor] [data-not-online]")).toContainText(`Visitors get “not found” until you’re on ${PLAN_NAMES.premium} with a project published.`);
  });

  test("the note about the new names doesn't say their links work", async ({ page }) => {
    await openEditor(page, lapsed("resnames"), { query: "?names=1" });
    const note = page.locator("[data-names-note]");
    await expect(note).toContainText("What we called an exhbt is now a project.");
    await expect(note).not.toContainText("link");
  });

  test("a job link in the editor is off, with nothing to copy, and its own page says it isn't open", async ({ page }) => {
    const f = lapsed("resjob");
    await openEditor(page, f);
    await expect(rail(page)).toContainText("Only you can see it");
    await expect(rail(page)).not.toContainText("What every visitor sees");
    await choosePage(page, NORTHFIELD);
    await expect(page.locator(`${JOB_CANVAS} [data-job-bar]`)).toContainText(NOT_FOUND);
    await expect(page.locator(`${JOB_CANVAS} [data-job-bar]`).getByRole("button", { name: "Claim your address" })).toHaveCount(0);
    await offersNothing(page, f.username);
    const [id] = Object.keys(await jobsNow(page));
    await page.goto(`/job-links/${id}`);
    await expect(page.getByText("Not open", { exact: true })).toBeVisible();
    await expect(page.getByText(NOT_FOUND)).toBeVisible();
    await expect(page.getByText("In the order the employer would see them. Employers would see each reason under its project")).toBeVisible();
    await expect(page.getByText("Your projects stay as they are.")).toBeVisible();
    await expect(page.getByText("The address stops working.")).toHaveCount(0);
    await offersNothing(page, f.username);
    await page.goto(`/job-links/${id}/preview`);
    await expect(page.getByText("Preview: this is what the employer would see.")).toBeVisible();
  });

  test("Account and Billing say the address is reserved", async ({ page }) => {
    const f = lapsed("resacct");
    await seed(page, f);
    await signIn(page, f.username, "/account");
    await expect(page.locator("[data-kept-address]")).toHaveText(`It’s reserved for you. Visitors see “not found” there until you’re on ${PLAN_NAMES.premium} with a project published.`);
    await expect(page.getByText(portfolioHost(f.username), { exact: true })).toBeVisible();
    await offersNothing(page, f.username);
    await page.goto("/account/billing");
    await expect(page.getByText("Your address is reserved for you. Choose a plan below to publish your page there.")).toBeVisible();
    await expect(page.getByText("Your address reserved for you", { exact: true })).toBeVisible();
    await offersNothing(page, f.username);
  });

  test("the step builder says it too, on the projects and at the end", async ({ page }) => {
    const f = lapsed("ressteps");
    await seed(page, f);
    await setKind(page, "steps");
    await signIn(page, f.username, "/portfolio?step=publish");
    await waitForStepBuilder(page);
    await expect(page.getByText(reservedFor(f.username))).toBeVisible();
    await expect(page.getByRole("heading", { name: "Share it" })).toHaveCount(0);
    await expect(page.getByText("People with the link can still open it.")).toHaveCount(0);
    // What they published still counts as done, though Free opens none of it.
    const shown = f.exhbts.filter((e) => !e.hidden && !e.draft).length;
    expect(shown).toBeGreaterThan(1);
    await expect(page.getByTestId("publish-checklist").locator("[data-done]").filter({ hasText: `${shown} projects are on your exhbt` })).toHaveCount(1);
    await expect(page.getByTestId("publish-checklist")).not.toContainText("Add a project and publish it");
    const links = page.getByRole("list", { name: /Your job links/ });
    await expect(links.getByText("Not open", { exact: true })).toHaveCount(2);
    await expect(links.getByText(NOT_FOUND)).toHaveCount(2);
    await offersNothing(page, f.username);
    await page.goto("/portfolio?step=projects");
    await waitForStepBuilder(page);
    await expect(page.getByTestId("hidden-tray")).toContainText("Only you can see these. Show puts one back on your exhbt.");
    await offersNothing(page, f.username);
  });
});

/** What a stranger is sent at a path of a person's own address: the middleware goes by the Host header, as on the live site. */
const at = async (request: APIRequestContext, baseURL: string, username: string, path: string) => {
  const res = await request.get(path, { headers: { host: `${username}.localhost:${new URL(baseURL).port}` }, maxRedirects: 0 });
  return res.status();
};

test("a stranger gets nothing at a reserved address, as at a name nobody has; on a paid plan the same address opens and can be shared", async ({ page, request, browser, baseURL }) => {
  test.slow();
  const f = lapsed("resopen");
  await openEditor(page, f);
  const slug = f.exhbts[0]!.slug;
  const [open, job] = [["/", `/${slug}`, "/preview.png", `/${slug}/preview.png`, "/sitemap.xml"], "/northfield-analyst"];
  const nobody = `${f.username}-x`;
  for (const path of [...open, job]) {
    expect(await at(request, baseURL!, f.username, path), `reserved: ${path}`).toBe(404);
    expect(await at(request, baseURL!, nobody, path), `nobody's: ${path}`).toBe(404);
  }
  // In the same words, so the page doesn't say whose the name is.
  const stranger = await browser.newContext();
  const theirs = await stranger.newPage();
  const words = async (username: string) => {
    await theirs.goto(baseURL!.replace("//localhost", `//${username}.localhost`));
    // Its script draws the page, which can be a moment after it has loaded.
    await expect(theirs.locator("body")).toContainText("not found");
    return theirs.locator("body").innerText();
  };
  const said = await words(f.username);
  expect(said).toContain("not found");
  expect(said).toBe(await words(nobody));
  await stranger.close();

  // On Premium what they published opens again. Job links come with Max.
  await page.goto("/dev/plan?plan=premium&next=/portfolio");
  await expect(toolbar(page).getByRole("button", { name: "Share", exact: true })).toBeVisible();
  for (const path of open) expect(await at(request, baseURL!, f.username, path), `on Premium: ${path}`).toBe(200);
  expect(await at(request, baseURL!, f.username, job)).toBe(404);
  await toolbar(page).getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.locator('[data-sheet="address"]').getByRole("button", { name: "Copy link" })).toBeVisible();
  await page.goto("/dev/plan?plan=max&next=/portfolio");
  expect(await at(request, baseURL!, f.username, job)).toBe(200);
});
