import { expect, test, type Page } from "@playwright/test";
import { buildRoadmap, expectStep, SAMPLE_CV, uniqueEmail, waitForBuilder, waitForResult } from "./helpers";
import { scriptsLate } from "./slow-line";

/**
 * Two generations of one roadmap at once (a reload or a second tab while "Building your roadmap"
 * runs): the first result saved wins, and the later one is discarded rather than overwriting it.
 * The stand-in is told by "[roadmap-delay=ms]" in the skills box to make the first generation slow
 * and the next one quick, and each run's summary names its run.
 */
test("a second generation started by a reload doesn't overwrite the roadmap already saved", async ({ page, context }) => {
  await buildRoadmap(page, { skills: "Excel, SQL [roadmap-delay=8000]" });
  await page.waitForURL(/\/roadmap\/[0-9a-f-]{36}/);
  const id = page.url().match(/roadmap\/([0-9a-f-]{36})/)![1]!;

  // The page's own generation is slow; this second one (a reload, in effect) finishes first and is saved.
  const second = await page.request.post(`/api/roadmap/${id}/generate`);
  expect(second.ok()).toBe(true);
  const other = await context.newPage();
  await other.goto(`/roadmap/${id}`);
  const runOf = async (p: typeof page) => (await p.getByText(/Stand-in run \d+\./).innerText()).match(/Stand-in run (\d+)/)![1];
  const saved = await runOf(other);

  // The first generation then finishes: it is discarded, and its page shows the saved roadmap.
  await waitForResult(page);
  expect(await runOf(page)).toBe(saved);
  await other.reload();
  expect(await runOf(other)).toBe(saved);
});

/*
 * The answers are kept in the tab until the roadmap is made (lib/roadmap/keep.ts), so the page loaded again has them.
 */
const job = (page: Page) => page.getByRole("textbox", { name: /^The job you want/ });
const advert = (page: Page) => page.getByRole("textbox", { name: "Its advert, if you have one" });
const reload = async (page: Page) => {
  await page.reload();
  await waitForBuilder(page);
};
const kept = (page: Page) => page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("exhbt-roadmap")));
/** The job, its advert, a CV from a file, and everything on the last step. */
async function fillIn(page: Page) {
  await page.goto("/roadmap/new");
  await waitForBuilder(page);
  await job(page).fill("Museum assistant");
  await advert(page).fill("Museum assistant\nLeeds\nYou like people.");
  await page.getByRole("button", { name: "Continue" }).click();
  await expectStep(page, 2);
  await page.locator("#cvFile").setInputFiles({ name: "cv.txt", mimeType: "text/plain", buffer: Buffer.from(SAMPLE_CV) });
  await expect(page.locator("#cv-status")).toContainText("from cv.txt");
  await page.getByRole("button", { name: "Continue" }).click();
  await expectStep(page, 3);
  await page.getByLabel("Recently graduated").check();
  await page.locator("#situationDetail").fill("History at Leeds");
  await page.locator("#education").fill("BA History, University of Example, 2026.");
  await page.locator("#skills").fill("Two summers at a gallery's front desk");
}
/** The boxes of the steps that aren't up are there all the same, and `getByRole` would leave them out. */
const box = (page: Page, id: string) => page.locator(`#${id}`);
async function hasItAll(page: Page) {
  await expect(page.getByLabel("Recently graduated")).toBeChecked();
  for (const [id, words] of [["situationDetail", "History at Leeds"], ["education", "BA History, University of Example, 2026."], ["skills", "Two summers at a gallery's front desk"], ["cvPaste", SAMPLE_CV], ["role", "Museum assistant"], ["advert", "Museum assistant\nLeeds\nYou like people."]] as const) await expect(box(page, id), id).toHaveValue(words);
  await expect(page.locator("#cv-status")).toContainText("from cv.txt");
}

test("the builder loaded again has every answer, on the step it was on, and forgets them once the roadmap is made", async ({ page }) => {
  test.setTimeout(180_000);
  await fillIn(page);
  await reload(page);
  await expectStep(page, 3);
  await hasItAll(page);
  // And they are what is sent.
  await page.getByRole("button", { name: /See my roadmap/ }).click();
  await waitForResult(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Museum assistant");
  expect(await kept(page)).toEqual([]);
  await page.goto("/roadmap/new");
  await waitForBuilder(page);
  await expect(job(page)).toHaveValue("");
  await expect(box(page, "education")).toHaveValue("");
  // Nothing is kept of a builder nobody has typed in.
  expect(await kept(page)).toEqual([]);
});

test("a job in the address comes before the one kept, and what is about them stays", async ({ page }) => {
  await fillIn(page);
  await page.goto("/roadmap/new?role=Nurse");
  await waitForBuilder(page);
  await expect(box(page, "role")).toHaveValue("Nurse");
  // The advert was the other job's.
  await expect(box(page, "advert")).toHaveValue("");
  await expect(box(page, "education")).toHaveValue("BA History, University of Example, 2026.");
  // The same address loaded again has what was typed there since.
  await page.goto("/roadmap/new?role=Nurse&step=1");
  await waitForBuilder(page);
  await job(page).fill("Nurse in Leeds");
  await reload(page);
  await expect(job(page)).toHaveValue("Nurse in Leeds");
});

/** A roadmap made with a CV by somebody signed in, and its number: "Start again with the same details" is /roadmap/new?from=<it>. */
async function earlier(page: Page) {
  await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("earlier"))}&next=/account`);
  await buildRoadmap(page, { withCv: true });
  await waitForResult(page);
  return page.url().match(/roadmap\/([0-9a-f-]{36})/)![1]!;
}

test("an earlier roadmap's details come before what was typed in this tab for another", async ({ page }) => {
  test.setTimeout(180_000);
  const id = await earlier(page);
  await fillIn(page);
  await page.goto(`/roadmap/new?from=${id}`);
  await waitForBuilder(page);
  await expect(box(page, "education")).toHaveValue(/BSc Data Science/);
  await expect(box(page, "skills")).not.toHaveValue(/gallery/);
});

test("a CV taken out of an earlier roadmap's details stays out when the page is loaded again", async ({ page }) => {
  test.setTimeout(180_000);
  const id = await earlier(page);
  await page.goto(`/roadmap/new?from=${id}&step=2`);
  await waitForBuilder(page);
  await expect(box(page, "cvPaste")).toHaveValue(SAMPLE_CV);
  await box(page, "cvPaste").fill("");
  await expect.poll(() => kept(page)).toHaveLength(1);
  await reload(page);
  await expect(box(page, "cvPaste")).toHaveValue("");
  // And the rest of them is still there.
  await expect(box(page, "education")).toHaveValue(/BSc Data Science/);
});

test("on a slow line, what is typed before the script has come stands, and the old answer doesn't take its place", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/roadmap/new");
  await waitForBuilder(page);
  await job(page).fill("Museum assistant");
  await advert(page).fill("The museum's advert, in one line");
  const late = await scriptsLate(page);
  await page.reload({ waitUntil: "domcontentloaded" });
  await job(page).fill("Baker");
  await late();
  await waitForBuilder(page);
  await expect(job(page)).toHaveValue("Baker");
  // The kept advert is another job's by now.
  await expect(advert(page)).toHaveValue("");
});

test("Log out takes the answers out of the browser", async ({ page }) => {
  await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("keeps"))}&next=/roadmap/new`);
  await waitForBuilder(page);
  await job(page).fill("Museum assistant");
  await expect.poll(() => kept(page)).toHaveLength(1);
  await page.goto("/account");
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await kept(page)).toEqual([]);
});

test("a browser that keeps nothing, or has no room, still builds a roadmap", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    const no = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    Storage.prototype.setItem = no;
    Storage.prototype.getItem = no;
  });
  const wrong: string[] = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  await fillIn(page);
  await hasItAll(page);
  await page.getByRole("button", { name: /See my roadmap/ }).click();
  await waitForResult(page);
  expect(wrong).toEqual([]);
});

test("New roadmap for a different job: the job typed is kept too, before the script and after", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("another"))}&next=/account`);
  await page.request.get("/dev/plan?plan=premium", { maxRedirects: 0 });
  await buildRoadmap(page);
  await waitForResult(page);
  const other = page.getByLabel("The new job you want");
  const late = await scriptsLate(page);
  await page.goto("/roadmap", { waitUntil: "domcontentloaded" });
  await other.fill("Archivist");
  await late();
  await waitForBuilder(page);
  await expect.poll(() => kept(page)).toHaveLength(1);
  await expect(other).toHaveValue("Archivist");
  await reload(page);
  await expect(other).toHaveValue("Archivist");
  await page.getByRole("button", { name: "Build this roadmap" }).click();
  await waitForResult(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Archivist");
  expect(await kept(page)).toEqual([]);
});

test("when a roadmap can't be written, Try again by keyboard keeps the focus with the words that take its place", async ({ page }) => {
  let refused = false;
  await page.route("**/api/roadmap/*/generate", (route) => {
    if (refused) return route.continue();
    refused = true;
    return route.fulfill({ status: 500 });
  });
  await buildRoadmap(page, { skills: "Excel, SQL [roadmap-delay=2000]" });
  await page.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(page.getByRole("heading", { name: /^Building your roadmap to/ })).toBeVisible();
  expect(await page.evaluate(() => document.activeElement?.textContent)).toMatch(/^Building your roadmap to/);
  await waitForResult(page);
});
