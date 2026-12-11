import AxeBuilder from "@axe-core/playwright";
import { devices, type Browser, type Page, type Route } from "@playwright/test";
import { LOGGED_OUT_SAVE } from "../lib/auth-errors";
import { ENTITLEMENTS, EXHBTS_PER_JOB_LINK, PLAN_NAMES } from "../lib/entitlements";
import { EDITOR_NOT_SERVED, PICK_ERRORS } from "../lib/job-link-edit";
import { REASON_MAX_CHARS } from "../lib/jobs/rank";
import { PORTFOLIO_KIND_COOKIE } from "../lib/portfolio-kind";
import { fullFixture, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { closePayments, PAYMENTS_NOT_OPEN, priceLinks } from "./payments-closed";
import {
  JOB_CANVAS,
  JOB_PAGE,
  READY,
  choosePage,
  expect,
  fresh,
  jobSheet,
  jobsNow,
  openEditor,
  pickFrame,
  pickTitles,
  picker,
  rail,
  saveState,
  seed,
  setKind,
  settle,
  signIn,
  test,
  typeIn,
  undoLabel,
  valueAt,
  waitReady,
  waitSaved,
  type Seeded,
} from "./portfolio-editor";

// Job links in the one-page editor (decision 0031: "the job links are all sub portfolios of your main one"). Beside
// the page, a rail from 75rem (a picker and a sheet under it): "Your portfolio", then each link with Live or Off and
// its views, then New job link and the live links left. Choosing a link draws its page with the public job page's
// own renderer, the link across the top, where its picks are reordered, taken out and picked, and its intro typed,
// each saved as the portfolio is. The public job page itself is held unchanged by e2e/portfolio-parity.spec.ts
// (its job-link target) and e2e/phase2-joblinks.spec.ts.

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** The full fixture's exhbts, by their titles. */
const QUEUE = "Would a second till cut the lunch queue?";
const LIBRARY = "Where do students sit in the library?";
const POSTER = "Did a new poster bring more people to the food bank?";
const ROTA = "Could a shared rota stop missed cafe shifts?";
const SURVEY = "How much food does the halls kitchen throw away?";

const NORTHFIELD = "Northfield Foods · Graduate Operations Analyst";
const COUNCIL = "Sheffield City Council · Data Apprentice";
const INTRO = "I like finding the one change that makes a busy service run better, then measuring it.";

/** The full portfolio with two job links: Northfield's three picks, the council's one. */
function withLinks(tag: string, plan: PortfolioFixture["plan"] = "max"): PortfolioFixture {
  return fresh(
    {
      ...fullFixture("x", null, plan),
      jobLinks: [
        {
          slug: "northfield-analyst",
          company: "Northfield Foods",
          roleTitle: "Graduate Operations Analyst",
          intro: INTRO,
          picks: [
            { exhbt: "queue", reason: "A timed trial of a change to a busy service." },
            { exhbt: "survey", reason: "Measured a change over weeks." },
            { exhbt: "rota", reason: "" },
          ],
        },
        { slug: "council-data", company: "Sheffield City Council", roleTitle: "Data Apprentice", intro: "", picks: [{ exhbt: "library", reason: "Counts how a public space is used." }] },
      ],
    },
    tag,
  );
}

/** A row of the rail by its link's name (its button is named by the whole row). */
const row = (page: Page, name: string | RegExp) => rail(page).getByRole("button", { name });

/** The id of the job link the canvas shows. */
const shownJob = (page: Page) => page.locator(JOB_CANVAS).getAttribute("data-job");

/** Reloads the editor and shows the same job's page again. */
async function reloadOn(page: Page, name: string) {
  await page.reload();
  await waitReady(page);
  await choosePage(page, name);
}

/** Hovers a pick and presses one of its toolbar's buttons (up, down, remove). */
async function pickAct(page: Page, title: string, act: "up" | "down" | "remove") {
  const frame = pickFrame(page, title);
  await frame.hover();
  await frame.locator(`[data-pe-tools] [data-act="${act}"]`).click();
}

test.describe("The rail", () => {
  test("at 1440: Your portfolio first, then each job link with Live or Off and its views, then New job link and the live links left", async ({ page }) => {
    const f = withLinks("rail");
    await openEditor(page, f);
    await expect(rail(page)).toBeVisible();
    await expect(picker(page)).toBeHidden();
    // Your portfolio first, and it is the page shown.
    const rows = rail(page).getByRole("listitem");
    await expect(rows.first()).toContainText("Your portfolio");
    await expect(rows.first()).toHaveAttribute("aria-current", "true");
    for (const name of [NORTHFIELD, COUNCIL]) {
      await expect(row(page, new RegExp(`^${name} Live 0 views$`))).toBeVisible();
    }
    const limit = ENTITLEMENTS.max.jobLinksActive;
    await expect(rail(page).getByRole("link", { name: "New job link" })).toHaveAttribute("href", "/job-links/new");
    await expect(rail(page).locator("[data-job-left]")).toHaveText(`${limit - 2} of ${limit} live links left`);

    // An employer opens Northfield's page: the view is counted, and the rail says so once the page is loaded again.
    expect((await page.request.get(`/p/${f.username}/northfield-analyst`)).status()).toBe(200);
    // Turned off on the link's own settings page: Off in the rail, and one more live link left.
    await choosePage(page, COUNCIL);
    const settings = page.locator(`${JOB_CANVAS} [data-job-bar]`).getByRole("link", { name: /^Link settings/ });
    await expect(settings).toHaveAttribute("href", /^\/job-links\/[0-9a-f-]{36}$/);
    await settings.click();
    await page.getByRole("button", { name: "Turn off" }).click();
    await expect(page.getByText("Off", { exact: true })).toBeVisible();
    await page.goto("/portfolio");
    await waitReady(page);
    await expect(row(page, new RegExp(`^${NORTHFIELD} Live 1 view$`))).toBeVisible();
    await expect(row(page, new RegExp(`^${COUNCIL} Off 0 views$`))).toBeVisible();
    await expect(rail(page).locator("[data-job-left]")).toHaveText(`${limit - 1} of ${limit} live links left`);
  });

  test("a person with no job link has no rail: the page keeps the width a visitor gets, and the bar's Job links menu makes the first", async ({ page }) => {
    await openEditor(page, fresh(fullFixture("x", null, "max"), "norail"));
    await expect(page.locator(`${READY} [data-rail], ${READY} [data-picker]`)).toHaveCount(0);
    const home = await page.locator(`${READY} [data-portfolio-home]`).boundingBox();
    expect(home?.width).toBe(1440);
    await page.locator(`${READY} [data-bar]`).getByRole("button", { name: "Job links", exact: true }).click();
    await expect(page.locator("[data-job-links-menu]").getByRole("link", { name: "New job link" })).toHaveAttribute("href", "/job-links/new");
  });
});

test.describe("A job's page", () => {
  test("choosing a job shows its page as the employer sees it, with its link across the top; Your portfolio goes back", async ({ page, browser }) => {
    test.slow();
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    const f = withLinks("page");
    await openEditor(page, f);
    await choosePage(page, NORTHFIELD);
    await expect(row(page, new RegExp(`^${NORTHFIELD}`)).locator("xpath=..")).toHaveAttribute("aria-current", "true");
    const canvas = page.locator(JOB_CANVAS);
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveText(`For ${NORTHFIELD}`);
    expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA]);
    await expect(pickFrame(page, QUEUE).locator("[data-reason]")).toHaveText("Why it fits: A timed trial of a change to a busy service.");
    await expect(pickFrame(page, ROTA).locator("[data-reason]")).toHaveCount(0);

    // The link across the top: Live, the address, Copy link.
    const bar = canvas.locator("[data-job-bar]");
    await expect(bar.locator("[data-job-state]")).toHaveText("Live");
    await expect(bar.locator("[data-job-address]")).toHaveText(`${f.username}.exhbt.co.uk/northfield-analyst`);
    await bar.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByText("Link copied").first()).toBeVisible();
    const origin = new URL(page.url()).origin;
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}/p/${f.username}/northfield-analyst`);

    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);

    await choosePage(page, "Your portfolio");
    await expect(rail(page).getByRole("listitem").first()).toHaveAttribute("aria-current", "true");
    await expect(page.locator(JOB_CANVAS)).toHaveCount(0);

    // Box for box, the employer's page at the width the editor draws it, once what only the owner sees is taken out
    // (last: taking it out of the page leaves the editor's markup as React does not know it).
    await choosePage(page, NORTHFIELD);
    const editing = await jobBoxes(page, true);
    const width = await page.locator(`${JOB_CANVAS} ${JOB_PAGE}`).evaluate((el) => Math.round(el.getBoundingClientRect().width));
    const visiting = await publicBoxes(browser, `${origin}/p/${f.username}/northfield-analyst`, width);
    expect(visiting.length).toBeGreaterThan(8);
    expect(differences(visiting, editing)).toEqual([]);
  });

  test("See as a visitor on a job's page draws it with no editing parts", async ({ page }) => {
    await openEditor(page, withLinks("visitor"));
    await choosePage(page, NORTHFIELD);
    await page.getByTestId("see-as-visitor").click();
    await expect(page.locator(JOB_CANVAS)).not.toHaveAttribute("data-editing", "true");
    await expect(page.locator(`${JOB_CANVAS} [data-pick-frame], ${JOB_CANVAS} [data-owner], ${JOB_CANVAS} textarea`)).toHaveCount(0);
    expect(await page.locator(`${JOB_CANVAS} ${JOB_PAGE} ol > li[data-card] h3`).allTextContents()).toEqual([QUEUE, SURVEY, ROTA]);
    await page.getByTestId("see-as-visitor").click();
    await expect(page.locator(`${JOB_CANVAS} [data-pick-frame]`)).toHaveCount(3);
  });
});

test.describe("Editing a job's page", () => {
  test("Move up and Move down, a drag and the keyboard reorder the picks; each saves and survives a reload; Undo puts a move back", async ({ page }) => {
    test.slow();
    await openEditor(page, withLinks("order"));
    await choosePage(page, NORTHFIELD);

    // The buttons.
    await pickAct(page, QUEUE, "down");
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    expect(await undoLabel(page)).toBe(`moved ${QUEUE}`);
    await expect(pickFrame(page, QUEUE).locator('[data-act="down"]')).toBeFocused();
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);

    // A drag by the grip, with the mouse: the last pick to the first place.
    const grip = pickFrame(page, ROTA).locator('[data-act="grip"]');
    await pickFrame(page, ROTA).hover();
    const from = (await grip.boundingBox())!;
    const to = (await pickFrame(page, SURVEY).boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 - 10, { steps: 4 });
    await page.mouse.move(to.x + to.width / 3, to.y + to.height / 3, { steps: 12 });
    await page.mouse.up();
    await expect.poll(() => pickTitles(page)).toEqual([ROTA, SURVEY, QUEUE]);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([ROTA, SURVEY, QUEUE]);

    // The keyboard: Space on the grip picks it up, the arrows move it, Space drops it, each step read out.
    await pickFrame(page, SURVEY).hover();
    await pickFrame(page, SURVEY).locator('[data-act="grip"]').focus();
    const live = page.locator("[id^=DndLiveRegion]");
    await page.keyboard.press("Space");
    await expect.poll(() => live.allTextContents()).toContainEqual(expect.stringContaining(`Picked up ${SURVEY}. Position 2 of 3.`));
    await page.keyboard.press("ArrowLeft");
    await expect(live.filter({ hasText: `${SURVEY} is over position 1 of 3.` })).toHaveCount(1);
    await page.keyboard.press("Space");
    await expect(live.filter({ hasText: `Dropped ${SURVEY}. Position 1 of 3.` })).toHaveCount(1);
    await expect.poll(() => pickTitles(page)).toEqual([SURVEY, ROTA, QUEUE]);
    expect(await undoLabel(page)).toBe(`moved ${SURVEY}`);
    // Ctrl or Cmd and Z, outside a field, is the editor's Undo.
    await page.locator(`${READY} #pe-heading`).focus();
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => pickTitles(page)).toEqual([ROTA, SURVEY, QUEUE]);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([ROTA, SURVEY, QUEUE]);
  });

  test("taking a pick out and picking another each save and survive a reload; Undo brings one back with its reason; the public page follows", async ({ page }) => {
    test.slow();
    const f = withLinks("inout");
    await openEditor(page, f);
    await choosePage(page, NORTHFIELD);

    await pickAct(page, SURVEY, "remove");
    expect(await pickTitles(page)).toEqual([QUEUE, ROTA]);
    expect(await undoLabel(page)).toBe(`took out ${SURVEY}`);
    await expect(pickFrame(page, ROTA).locator("[data-pe-tools] button").first()).toBeFocused();
    await waitSaved(page);
    // Undo after the save: it comes back where it was, with its reason.
    await page.locator(`${READY} #pe-undo`).click();
    expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA]);
    await expect(pickFrame(page, SURVEY).locator("[data-reason]")).toHaveText("Why it fits: Measured a change over weeks.");
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA]);
    await expect(pickFrame(page, SURVEY).locator("[data-reason]")).toHaveText("Why it fits: Measured a change over weeks.");

    // Out again, for good, then two picked from the live exhbts that are not on the link.
    await pickAct(page, SURVEY, "remove");
    await waitSaved(page);
    const add = page.locator(`${JOB_CANVAS} [data-pe-add="pick"]`);
    await expect(add.locator("[data-pe-picked]")).toHaveText(`2 of ${EXHBTS_PER_JOB_LINK} picked`);
    await add.getByRole("button", { name: "Pick an exhbt" }).click();
    await expect(page.getByRole("menuitem")).toHaveText([LIBRARY, POSTER, SURVEY]);
    await page.getByRole("menuitem", { name: POSTER }).click();
    expect(await pickTitles(page)).toEqual([QUEUE, ROTA, POSTER]);
    expect(await undoLabel(page)).toBe(`picked ${POSTER}`);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([QUEUE, ROTA, POSTER]);

    // The employer's page has them, in that order.
    await page.goto(`/p/${f.username}/northfield-analyst`);
    await expect(page.locator(`${JOB_PAGE} ol > li[data-card] h3`)).toHaveText([QUEUE, ROTA, POSTER]);
    await expect(page.locator(`${JOB_PAGE} [data-pick-frame], ${JOB_PAGE} [data-owner], ${JOB_PAGE} textarea`)).toHaveCount(0);
  });

  test("an exhbt taken out and picked again has the reason it had, never one sent with it", async ({ page }) => {
    test.slow();
    const seeded = await openEditor(page, withLinks("reasons"));
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    const employer = `/p/${seeded.username}/northfield-analyst`;

    // Taken out: the link keeps its reason for its owner, and the employer's page has none of it.
    await pickAct(page, SURVEY, "remove");
    await waitSaved(page);
    expect(await (await page.request.get(employer)).text()).not.toContain("Measured a change over weeks.");

    // Picked again with a reason of its own, as a request built by hand could send it: the reason it had is stored, never that one.
    await page.evaluate(
      ([job, survey]) =>
        window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, picks: [...d.picks, { exhbtId: survey, reason: "Sent by hand, never by the editor." }] })),
      [id, seeded.ids.survey!] as const,
    );
    await waitSaved(page);
    await page.goto(employer);
    await expect(page.locator(`${JOB_PAGE} ol > li[data-card] h3`)).toHaveText([QUEUE, ROTA, SURVEY]);
    await expect(page.locator(`${JOB_PAGE} [data-reason]`)).toHaveText(["Why it fits: A timed trial of a change to a busy service.", "Why it fits: Measured a change over weeks."]);
    await expect(page.locator(JOB_PAGE)).not.toContainText("Sent by hand");

    // In the editor: taken out, then picked from "Pick an exhbt", it shows the reason it had at once, and again once saved and reloaded.
    await page.goto("/portfolio");
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    await pickAct(page, SURVEY, "remove");
    await waitSaved(page);
    const add = page.locator(`${JOB_CANVAS} [data-pe-add="pick"]`);
    await add.getByRole("button", { name: "Pick an exhbt" }).click();
    await page.getByRole("menuitem", { name: SURVEY }).click();
    expect(await pickTitles(page)).toEqual([QUEUE, ROTA, SURVEY]);
    await expect(pickFrame(page, SURVEY).locator("[data-reason]")).toHaveText("Why it fits: Measured a change over weeks.");
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    await expect(pickFrame(page, SURVEY).locator("[data-reason]")).toHaveText("Why it fits: Measured a change over weeks.");

    // An exhbt with a reason on the council's link comes with none here: a reason never crosses from one link to another.
    await add.getByRole("button", { name: "Pick an exhbt" }).click();
    await page.getByRole("menuitem", { name: LIBRARY }).click();
    expect(await pickTitles(page)).toEqual([QUEUE, ROTA, SURVEY, LIBRARY]);
    await expect(pickFrame(page, LIBRARY).locator("[data-reason]")).toHaveCount(0);
    await waitSaved(page);
  });

  test("the intro is typed where it sits, paragraphs and all, and saved; one too long is not saved and says why", async ({ page }) => {
    test.slow();
    const f = withLinks("intro");
    await openEditor(page, f);
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    const path = `job.${id}.intro`;
    await expect(page.locator(`${JOB_CANVAS} [data-intro] textarea`)).toHaveValue(INTRO);

    await typeIn(page, path, "I time a process, change one thing and time it again.\n\nHere are three pieces that show it.");
    await expect(page.locator(`${JOB_CANVAS} [data-intro] textarea`)).toHaveCount(2);
    await waitSaved(page);
    expect((await jobsNow(page))[id]!.intro).toBe("I time a process, change one thing and time it again.\n\nHere are three pieces that show it.");
    await reloadOn(page, NORTHFIELD);
    await expect
      .poll(() => page.locator(`${JOB_CANVAS} [data-intro] textarea`).evaluateAll((els) => els.map((el) => (el as HTMLTextAreaElement).value)))
      .toEqual(["I time a process, change one thing and time it again.", "Here are three pieces that show it."]);
    await page.goto(`/p/${f.username}/northfield-analyst`);
    await expect(page.locator(`${JOB_PAGE} [data-intro] p`)).toHaveText(["I time a process, change one thing and time it again.", "Here are three pieces that show it."]);

    // Too long: not sent, the status says why, and Show me goes to it.
    await page.goto("/portfolio");
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    await typeIn(page, path, "word ".repeat(120).trim());
    await expect(saveState(page)).toHaveAttribute("data-save", "invalid");
    await expect(saveState(page)).toContainText("Keep the intro to about");
    await choosePage(page, "Your portfolio");
    await saveState(page).getByRole("button", { name: "Show me" }).click();
    await expect(page.locator(JOB_CANVAS)).toBeVisible();
    await expect(page.locator(`${JOB_CANVAS} [data-intro] textarea`).first()).toBeFocused();
  });

  test("Undo of a move keeps the intro typed after it", async ({ page }) => {
    await openEditor(page, withLinks("undo-intro"));
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    await pickAct(page, QUEUE, "down");
    // Typing is never an Undo step: Undo takes back the move, and the words typed since stay.
    await typeIn(page, `job.${id}.intro`, "Typed after the move.");
    await page.locator(`${READY} #pe-undo`).click();
    expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA]);
    expect((await jobsNow(page))[id]!.intro).toBe("Typed after the move.");
    await waitSaved(page);
  });

  test("after the browser's Back a job's page has the change, saved before the link was pressed or still on its way", async ({ page }) => {
    test.slow();
    await openEditor(page, withLinks("back"));
    await choosePage(page, NORTHFIELD);
    const settings = () => page.locator(`${JOB_CANVAS} [data-job-bar]`).getByRole("link", { name: /^Link settings/ });

    // Saved, then away by a link inside the app (the link's settings) and Back: the page Next kept is older than the save.
    await pickAct(page, QUEUE, "down");
    await waitSaved(page);
    await settings().click();
    await page.waitForURL(/\/job-links\/[0-9a-f-]{36}$/);
    await page.goBack();
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);

    // Pressed before the save went: it goes as the editor goes, and Back waits for it.
    await pickAct(page, QUEUE, "down");
    await settings().click();
    await page.waitForURL(/\/job-links\/[0-9a-f-]{36}$/);
    await page.goBack();
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([SURVEY, ROTA, QUEUE]);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([SURVEY, ROTA, QUEUE]);
  });

  test(`at most ${EXHBTS_PER_JOB_LINK} picks: the tile says so, and the server refuses one more`, async ({ page }) => {
    const base = withLinks("cap");
    const f: PortfolioFixture = {
      ...base,
      jobLinks: [{ ...base.jobLinks![0]!, picks: ["queue", "survey", "rota", "poster"].map((exhbt) => ({ exhbt, reason: "" })) }],
    };
    const seeded: Seeded = await openEditor(page, f);
    await choosePage(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA, POSTER]);
    const add = page.locator(`${JOB_CANVAS} [data-pe-add="pick"]`);
    await expect(add).toHaveAttribute("data-full", "true");
    await expect(add).toContainText(`This job link shows ${EXHBTS_PER_JOB_LINK} exhbts at most. Take one out to pick another.`);
    await expect(add.getByRole("button")).toHaveCount(0);
    await expect(add.locator("[data-pe-picked]")).toHaveText(`${EXHBTS_PER_JOB_LINK} of ${EXHBTS_PER_JOB_LINK} picked`);

    // A page that sent one more (made here through the editor's own action) is refused by the server, and nothing is stored.
    const id = (await shownJob(page))!;
    await page.evaluate(
      ([job, extra]) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, picks: [...d.picks, { exhbtId: extra, reason: "" }] })),
      [id, seeded.ids.library!] as const,
    );
    await expect(saveState(page)).toHaveAttribute("data-save", "error");
    await expect(saveState(page)).toContainText(`A job link shows at most ${EXHBTS_PER_JOB_LINK} exhbts.`);
    // The employer's page still has the four (read without leaving the editor, which holds a change it could not save).
    const html = await (await page.request.get(`/p/${f.username}/northfield-analyst`)).text();
    for (const t of [QUEUE, SURVEY, ROTA, POSTER]) expect(html).toContain(t);
    expect(html).not.toContain(LIBRARY);
  });

  test("below Max the rail has the upgrade note in place of New job link, and a job's page is the employer's, not edited", async ({ page }) => {
    const f = withLinks("premium", "premium");
    await openEditor(page, f);
    const foot = rail(page).locator('[data-job-room="upgrade"]');
    await expect(foot.getByTestId("upgrade-prompt")).toContainText(`Links for each job come with ${PLAN_NAMES.max}.`);
    await expect(rail(page).getByRole("link", { name: "New job link" })).toHaveCount(0);
    await choosePage(page, NORTHFIELD);
    await expect(page.locator(JOB_CANVAS)).not.toHaveAttribute("data-editing", "true");
    await expect(page.locator(`${JOB_CANVAS} [data-pick-frame], ${JOB_CANVAS} [data-owner], ${JOB_CANVAS} textarea`)).toHaveCount(0);
    const bar = page.locator(`${JOB_CANVAS} [data-job-bar]`);
    await expect(bar.locator("[data-job-state]")).toHaveText("Off");
    await expect(bar).toContainText("Employers get “not found” on your plan.");
    await expect(bar.getByTestId("upgrade-prompt")).toContainText(`Changing job links comes with ${PLAN_NAMES.max}.`);
    expect((await page.request.get(`/p/${f.username}/northfield-analyst`)).status()).toBe(404);
  });
});

test.describe("Saving a job's page, whatever happens", () => {
  test("after the site was updated under the tab, a job link's change is kept in this browser and offered back after the reload", async ({ page }) => {
    test.slow();
    const seeded = await openEditor(page, withLinks("stale"), { query: "?save=stale" });
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    await pickAct(page, QUEUE, "down");
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await expect(saveState(page)).toHaveAttribute("data-save", "stale");
    await expect(saveState(page)).toContainText("The site was updated. Reload to carry on.");
    // Kept in this browser before the reload, as the save could not be made: this person's, kept because the site was
    // updated, and the one link that changed, with the move.
    const kept = await page.evaluate(
      () => JSON.parse(window.localStorage.getItem("exhbt-portfolio-unsaved-jobs") ?? "null") as { owner?: string; why?: string; jobs?: Record<string, { picks: { exhbtId: string }[] }> } | null,
    );
    expect(kept, "kept in this browser before the reload").not.toBeNull();
    expect(kept!.owner).toBe(seeded.userId);
    expect(kept!.why).toBe("stale");
    expect(Object.keys(kept!.jobs ?? {})).toEqual([id]);
    expect(kept!.jobs![id]!.picks.map((p) => p.exhbtId)).toEqual([seeded.ids.survey, seeded.ids.queue, seeded.ids.rota]);

    // The reload, without ?save=stale (it would stay in the address): the server never had the move.
    await page.goto("/portfolio");
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA]);
    const offer = page.locator("[data-kept-offer]");
    await expect(offer).toHaveAttribute("data-kept-why", "stale");
    await offer.getByRole("button", { name: "Put back the changes from before the reload" }).click();
    await expect(offer).toHaveCount(0);
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await waitSaved(page);
    // Put back and stored, so not offered again.
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await settle(page);
    await expect(page.locator("[data-kept-offer]")).toHaveCount(0);
  });

  test("a job link's kept change is still offered after a visit elsewhere, and Put back stores it", async ({ page }) => {
    test.slow();
    await openEditor(page, withLinks("stale-again"), { query: "?save=stale" });
    await choosePage(page, NORTHFIELD);
    await pickAct(page, QUEUE, "down");
    await expect(saveState(page)).toHaveAttribute("data-save", "stale");
    // The reload, without ?save=stale: the change is offered.
    await page.goto("/portfolio");
    await waitReady(page);
    const offer = page.locator("[data-kept-offer]");
    await expect(offer).toHaveAttribute("data-kept-why", "stale");
    // Away by a link without a choice, and back: still offered.
    await page.getByRole("link", { name: "Account", exact: true }).first().click();
    await page.waitForURL(/\/account$/);
    await page.getByRole("link", { name: "Your portfolio", exact: true }).first().click();
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    await expect(offer).toHaveAttribute("data-kept-why", "stale");
    await offer.getByRole("button", { name: "Put back the changes from before the reload" }).click();
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await settle(page);
    await expect(page.locator("[data-kept-offer]")).toHaveCount(0);
  });

  test("Undo after Put back takes back the kept intro as well as the picks", async ({ page }) => {
    test.slow();
    await openEditor(page, withLinks("putback-undo"), { query: "?save=stale" });
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    // Words in the intro (no Undo step, as typing never is) and a move, on a tab the site was updated under: both kept in this browser.
    await page.evaluate(([job, intro]) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, intro })), [id, "Kept through a deploy."] as const);
    await pickAct(page, QUEUE, "down");
    await expect(saveState(page)).toHaveAttribute("data-save", "stale");

    // The reload, without ?save=stale: Put back brings both back, as one step.
    await page.goto("/portfolio");
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    await page.locator("[data-kept-offer]").getByRole("button", { name: "Put back the changes from before the reload" }).click();
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    expect((await jobsNow(page))[id]!.intro).toBe("Kept through a deploy.");
    expect(await undoLabel(page)).toBe("put back the changes from before the reload");
    await waitSaved(page);

    // Undo takes the whole of it back: the picks, and the intro as it was before Put back.
    await page.locator(`${READY} #pe-undo`).click();
    expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA]);
    expect((await jobsNow(page))[id]!.intro).toBe(INTRO);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA]);
    expect((await jobsNow(page))[id]!.intro).toBe(INTRO);
  });

  test("a change made on the link's own settings page, then Back: the editor shows it, and a change made there after keeps it", async ({ page }) => {
    // Its action revalidates, which empties Next's own copy of pages, so the page comes afresh on Back.
    test.slow();
    await openEditor(page, withLinks("roundtrip"));
    await choosePage(page, NORTHFIELD);
    await page.locator(`${JOB_CANVAS} [data-job-bar]`).getByRole("link", { name: /^Link settings/ }).click();
    await page.waitForURL(/\/job-links\/[0-9a-f-]{36}$/);
    await page.getByRole("button", { name: `Remove ${SURVEY}` }).click();
    await expect(page.getByRole("list", { name: "Picks, in order" }).getByRole("listitem")).toHaveCount(2);

    // Back to the editor, which Next may draw from what it kept: once the page's new data has come, the link's page has the change.
    await page.goBack();
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    await expect.poll(() => pickTitles(page)).toEqual([QUEUE, ROTA]);
    // A change made here now is made to what the settings page saved, never over it.
    await pickAct(page, ROTA, "up");
    expect(await pickTitles(page)).toEqual([ROTA, QUEUE]);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([ROTA, QUEUE]);
  });

  test("Link settings pressed with a change not yet saved: the settings page waits for the save, then shows it, and Save intro there keeps the editor's intro", async ({ page }) => {
    test.slow();
    const seeded = await openEditor(page, withLinks("settings-wait"));
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    // Built by the development server first, so the settings page comes before useBuilder's 0.6s are up.
    expect((await page.request.get(`/job-links/${id}`)).status()).toBe(200);
    // This link's saves wait at the server's door.
    const held: Route[] = [];
    await page.route("**/*", (route) => {
      const r = route.request();
      if (r.method() === "POST" && r.headers()["next-action"] && (r.postData() ?? "").includes(id)) return void held.push(route);
      return route.fallback();
    });
    const typed = "Typed just before Link settings.";
    await page.evaluate(([job, text]) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, intro: text })), [id, typed] as const);
    await pickAct(page, QUEUE, "down");
    // At once, before the change is sent: it goes as the editor goes, once the settings page has come.
    await page.locator(`${JOB_CANVAS} [data-job-bar]`).getByRole("link", { name: /^Link settings/ }).click();
    await page.waitForURL(/\/job-links\/[0-9a-f-]{36}$/);
    await expect.poll(() => held.length).toBeGreaterThan(0);

    // While it is held, the page draws neither the picks nor the intro it was loaded with.
    await expect(page.locator("form[data-ready=true]")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Picks, in order" })).toHaveCount(0);
    const gate = page.locator("[data-fresh-gate]");
    await expect(gate).toHaveAttribute("data-fresh-gate", "waiting");
    await expect(gate).toContainText("Getting the newest copy of this link");
    // It started waiting because the editor was still on the page as it was first drawn, before the editor's last save went.
    await expect(gate).toHaveAttribute("data-gate-start", "editor");
    for (const r of held.splice(0)) await r.continue();
    // Every save from here goes straight through: Save intro posts the link's id too.
    await page.unroute("**/*");

    // Once the save has landed, the page shows it.
    await expect(page.getByRole("list", { name: "Picks, in order" }).getByRole("listitem").first()).toContainText(SURVEY);
    await expect(page.getByLabel(/A line or two to the employer/)).toHaveValue(typed);
    await expect(gate).toHaveAttribute("data-fresh-gate", "shown");

    // Save intro there keeps the editor's intro. The page its redirect draws shows its sections at once, with no second wait.
    await page.getByRole("button", { name: "Save intro" }).click();
    await page.waitForURL(/saved=intro/);
    await expect(gate).toHaveAttribute("data-gate-start", "fresh");
    await expect(gate).toHaveAttribute("data-fresh-gate", "shown");
    await page.goto(`/p/${seeded.username}/northfield-analyst`);
    await expect(page.locator(`${JOB_PAGE} [data-intro]`)).toContainText(typed);
    await expect(page.locator(`${JOB_PAGE} ol > li[data-card] h3`)).toHaveText([SURVEY, QUEUE, ROTA]);
  });

  test("a change made on the link's own page in another tab: once the page's data comes again, the editor takes it in, and a change made after keeps it", async ({ page, context }) => {
    test.slow();
    await openEditor(page, withLinks("othertab"));
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    const other = await context.newPage();
    await other.goto(`/job-links/${id}`);
    await other.getByRole("button", { name: `Remove ${SURVEY}` }).click();
    await expect(other.getByRole("list", { name: "Picks, in order" }).getByRole("listitem")).toHaveCount(2);
    await other.close();

    // Nothing waits here, and the page's data comes again (the header's Your portfolio, on /portfolio: Next fetches it
    // afresh and the editor stays): the link's page is the one the other tab saved.
    expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA]);
    await page.getByRole("link", { name: "Your portfolio", exact: true }).first().click();
    await expect.poll(() => pickTitles(page)).toEqual([QUEUE, ROTA]);
    // A change made here now is made to that, never over it.
    await pickAct(page, ROTA, "up");
    expect(await pickTitles(page)).toEqual([ROTA, QUEUE]);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([ROTA, QUEUE]);
  });

  test("a change made on the link's own page in another tab is taken in when the person comes back to the editor's tab; Undo never puts back what it replaced, and a change made after keeps it", async ({ page, context }) => {
    test.slow();
    const seeded = await openEditor(page, withLinks("backtotab"));
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    // A move, saved: a step Undo could take back, from before the other tab's change.
    await pickAct(page, QUEUE, "down");
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await waitSaved(page);
    expect(await undoLabel(page)).toBe(`moved ${QUEUE}`);

    // The person goes to another tab (the browser says this one is hidden), and takes SURVEY out on the link's own page there.
    const show = (v: "hidden" | "visible") =>
      page.evaluate((s) => {
        Object.defineProperty(document, "visibilityState", { value: s, configurable: true });
        Object.defineProperty(document, "hidden", { value: s === "hidden", configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      }, v);
    await show("hidden");
    const away = Date.now();
    const other = await context.newPage();
    await other.goto(`/job-links/${id}`);
    await other.getByRole("button", { name: `Remove ${SURVEY}` }).click();
    await expect(other.getByRole("list", { name: "Picks, in order" }).getByRole("listitem")).toHaveCount(2);
    await other.close();

    // Back after more than a glance away: the editor asks for the page's data again, and takes the link in as the other tab saved it.
    await page.waitForTimeout(Math.max(0, away + 2500 - Date.now()));
    await show("visible");
    await expect.poll(() => pickTitles(page), { timeout: 20_000 }).toEqual([QUEUE, ROTA]);
    // Undo has none of that link's steps from before it, so it never puts SURVEY back over the other tab's change.
    await page.locator(`${READY} #pe-heading`).focus();
    await page.keyboard.press("ControlOrMeta+z");
    expect((await jobsNow(page))[id]!.picks.map((p) => p.exhbtId)).toEqual([seeded.ids.queue, seeded.ids.rota]);
    expect(await pickTitles(page)).toEqual([QUEUE, ROTA]);
    expect(await undoLabel(page)).toBeNull();
    // A change made here now is made to that, never over it.
    await pickAct(page, ROTA, "up");
    expect(await pickTitles(page)).toEqual([ROTA, QUEUE]);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([ROTA, QUEUE]);
  });

  test("paragraphs typed in the editor's intro survive a save of the intro on the link's own settings page", async ({ page }) => {
    test.slow();
    const f = withLinks("introparas");
    await openEditor(page, f);
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    const two = ["I time a process, change one thing and time it again.", "Here are three pieces that show it."];
    await typeIn(page, `job.${id}.intro`, two.join("\n\n"));
    await waitSaved(page);
    await page.locator(`${JOB_CANVAS} [data-job-bar]`).getByRole("link", { name: /^Link settings/ }).click();
    await page.waitForURL(/\/job-links\/[0-9a-f-]{36}$/);
    await expect(page.locator("form[data-ready=true] textarea#intro")).toHaveValue(two.join("\n\n"));
    await page.getByRole("button", { name: "Save intro" }).click();
    await page.waitForURL(/saved=intro/);
    // Still two paragraphs: on the employer's page, and in the editor.
    await page.goto(`/p/${f.username}/northfield-analyst`);
    await expect(page.locator(`${JOB_PAGE} [data-intro] p`)).toHaveText(two);
    await page.goto("/portfolio");
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    expect((await jobsNow(page))[id]!.intro).toBe(two.join("\n\n"));
  });

  test("a save after the session has ended says to log in again; the change is kept and offered back once logged in, and taking it stores it", async ({ page }) => {
    test.slow();
    const f = withLinks("loggedout");
    await openEditor(page, f);
    await choosePage(page, NORTHFIELD);
    await page.context().clearCookies({ name: "exhbt_dev_user" });
    await pickAct(page, QUEUE, "down");
    await expect(saveState(page)).toHaveAttribute("data-save", "error");
    await expect(saveState(page)).toContainText(LOGGED_OUT_SAVE);
    // The portfolio's own save says the same sentence.
    await choosePage(page, "Your portfolio");
    await typeIn(page, "profile.headline", "Analyst, logged out mid-sentence");
    await expect(saveState(page)).toContainText(LOGGED_OUT_SAVE);
    await expect(saveState(page)).not.toContainText(/sign in/i);

    // Logged in again (a full page load, so what was not saved is kept in this browser as the page goes).
    await signIn(page, f.username);
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([QUEUE, SURVEY, ROTA]);
    const offer = page.locator("[data-kept-offer]");
    await expect(offer).toHaveAttribute("data-kept-why", "left");
    await offer.getByRole("button", { name: "Put back your last changes" }).click();
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    expect(await valueAt(page, "profile.headline")).toBe("Analyst, logged out mid-sentence");
  });

  test("a job link deleted in another tab: the other link's change is still saved, the status settles, and the deleted one's page says it has gone", async ({ page, context }) => {
    test.slow();
    await openEditor(page, withLinks("gone"));
    await choosePage(page, NORTHFIELD);
    const northfield = (await shownJob(page))!;
    // This tab's saves wait at the server's door (the other tab's delete goes straight through).
    let open = false;
    const held: Route[] = [];
    await page.route("**/*", (route) => {
      const r = route.request();
      if (open || r.method() !== "POST" || !r.headers()["next-action"]) return route.fallback();
      held.push(route);
    });
    await pickAct(page, QUEUE, "down");
    await choosePage(page, COUNCIL);
    const council = (await shownJob(page))!;
    await page.evaluate(([id, text]) => window.__portfolioEditor!.api.changeJob(id, (d) => ({ ...d, intro: text })), [council, "A council intro, saved though the other link went."] as const);
    await expect.poll(() => held.length).toBeGreaterThan(0);

    // Northfield is deleted on its own page in another tab.
    const other = await context.newPage();
    await other.goto(`/job-links/${northfield}`);
    await other.getByRole("button", { name: /^Delete the link for / }).click();
    await other.getByRole("button", { name: "Yes, delete" }).click();
    await other.waitForURL(/\/portfolio/);
    await other.close();

    open = true;
    for (const r of held.splice(0)) await r.continue().catch(() => {});
    await waitSaved(page);
    expect((await jobsNow(page))[council]!.intro).toBe("A council intro, saved though the other link went.");
    await choosePage(page, NORTHFIELD);
    await expect(page.locator(`${READY} [data-job-gone]`)).toContainText("This job link has gone.");
    await page.unroute("**/*");
    await reloadOn(page, COUNCIL);
    await expect(page.locator(`${JOB_CANVAS} [data-intro] textarea`).first()).toHaveValue("A council intro, saved though the other link went.");
    await expect(row(page, new RegExp(`^${NORTHFIELD}`))).toHaveCount(0);
  });
});

test.describe("What the server refuses", () => {
  test("a change to a job link that is not the signed-in person's is refused, and that person's page is unchanged", async ({ page }) => {
    test.slow();
    // Someone else's portfolio with its job links, and the id of their Northfield link.
    const theirs = withLinks("theirs");
    await openEditor(page, theirs);
    await choosePage(page, NORTHFIELD);
    const theirLink = (await shownJob(page))!;

    // Signed in as another person on Max, whose editor is made to send a change to that link (as a forged request would).
    await page.context().clearCookies();
    await openEditor(page, fresh(fullFixture("x", null, "max"), "forger"));
    await page.evaluate(
      ([id, intro]) => {
        const ed = window.__portfolioEditor!;
        ed.adoptJobs({ [id]: { picks: [], intro: "" } });
        ed.api.changeJob(id, (d) => ({ ...d, intro }));
      },
      [theirLink, "Written by someone else"] as const,
    );
    await expect.poll(() => page.evaluate((id) => window.__portfolioEditor!.ui().gone.includes(id), theirLink)).toBe(true);
    await waitSaved(page);

    // Their page has its own intro and picks still.
    await page.goto(`/p/${theirs.username}/northfield-analyst`);
    await expect(page.locator(`${JOB_PAGE} [data-intro] p`)).toHaveText([INTRO]);
    await expect(page.locator(`${JOB_PAGE} ol > li[data-card] h3`)).toHaveText([QUEUE, SURVEY, ROTA]);
  });

  test("on a plan without job links a change is refused with the reason, and nothing is stored", async ({ page }) => {
    const f = withLinks("noplan", "premium");
    await openEditor(page, f);
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    // The page is not edited on this plan; a change sent all the same (as a forged request would) is refused.
    await page.evaluate(([job, intro]) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, intro })), [id, "Changed without the plan"] as const);
    await expect(saveState(page)).toHaveAttribute("data-save", "error");
    await expect(saveState(page)).toContainText(`Changing job links comes with ${PLAN_NAMES.max}.`);
    await page.goto("/portfolio");
    await waitReady(page);
    expect((await jobsNow(page))[id]!.intro).toBe(INTRO);
  });

  test("on a plan without job links a kept job-link change is not offered back, and is taken out", async ({ page }) => {
    await openEditor(page, withLinks("noplan-kept", "premium"), { query: "?save=stale" });
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    // A change sent all the same (as a forged request would) on a tab the site was updated under: kept in this browser.
    await page.evaluate(([job, intro]) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, intro })), [id, "Kept on Premium."] as const);
    await expect(saveState(page)).toHaveAttribute("data-save", "stale");
    const keptJobs = () => page.evaluate(() => window.localStorage.getItem("exhbt-portfolio-unsaved-jobs"));
    expect(await keptJobs(), "kept as the save failed").not.toBeNull();
    // The reload, without ?save=stale: on this plan the server would refuse it, so it is not offered, and it is taken out.
    await page.goto("/portfolio");
    await waitReady(page);
    await settle(page);
    await expect(page.locator("[data-kept-offer]")).toHaveCount(0);
    expect(await keptJobs(), "taken out of the browser").toBeNull();
    expect((await jobsNow(page))[id]!.intro).toBe(INTRO);
  });

  test("a reason sent with a pick is never stored, and one far longer than any page sends is not read", async ({ page }) => {
    const f = withLinks("reason");
    const seeded = await openEditor(page, f);
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;
    const send = (reason: string) =>
      page.evaluate(([job, extra, why]) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, picks: [...d.picks, { exhbtId: extra, reason: why }] })), [id, seeded.ids.library!, reason] as const);
    await send("x".repeat(REASON_MAX_CHARS * 10));
    await expect(saveState(page)).toHaveAttribute("data-save", "error");
    await expect(saveState(page)).toContainText("That change could not be read.");
    // Twenty long words, within what a page may send: the pick is stored with no reason, since this link has none for
    // it, and none of the words reaches the employer's page.
    await page.goto("/portfolio");
    await waitReady(page);
    await choosePage(page, NORTHFIELD);
    await send(Array.from({ length: 20 }, () => "y".repeat(40)).join(" "));
    await waitSaved(page);
    await page.goto("/portfolio");
    await waitReady(page);
    const stored = (await jobsNow(page))[id]!.picks.find((p) => p.exhbtId === seeded.ids.library)!;
    expect(stored.reason).toBe("");
    expect(await (await page.request.get(`/p/${seeded.username}/northfield-analyst`)).text()).not.toContain("yyyy");
  });

  test("the editor's own job-link save, sent again by hand once the editor is not served to its owner, is refused, and the link is as it was", async ({ page }) => {
    test.slow();
    const f = withLinks("replay");
    const seeded = await openEditor(page, f);
    await choosePage(page, NORTHFIELD);
    const id = (await shownJob(page))!;

    // The editor's own save of a move on this link: the action's id is its POST's next-action header.
    const saving = page.waitForRequest((r) => r.method() === "POST" && Boolean(r.headers()["next-action"]) && (r.postData() ?? "").includes(id));
    await pickAct(page, QUEUE, "down");
    const save = await saving;
    await waitSaved(page);
    expect(save.headers()["next-action"]).toBeTruthy();
    const body = save.postData()!;
    const [sentId, sent] = JSON.parse(body) as [string, { picks: { exhbtId: string; reason: string }[]; intro: string }];
    expect(sentId).toBe(id);
    expect(sent.picks.map((p) => p.exhbtId)).toEqual([seeded.ids.survey, seeded.ids.queue, seeded.ids.rota]);
    // That POST sent again by hand: its address and headers, with this browser's cookies as they are when it goes (page.request
    // shares them), none copied from the editor's.
    const headers = Object.fromEntries(Object.entries(save.headers()).filter(([k]) => !["cookie", "content-length", "host", "connection", "accept-encoding"].includes(k)));
    const replay = (data: string) => page.request.post(save.url(), { headers, data });

    // While the editor is served, the same body sent by hand is taken: the replay reaches the action.
    const control = await replay(body);
    expect(control.status()).toBe(200);
    expect(await control.text()).toContain('"ok":true');

    // The development kind cookie removed, the server answers steps for this person, as the live site does while
    // EXHBT_PORTFOLIO is unset: /portfolio is the step builder.
    await page.context().clearCookies({ name: PORTFOLIO_KIND_COOKIE });
    await page.goto("/portfolio");
    await expect(page.getByRole("heading", { level: 1, name: "Build your portfolio" })).toBeVisible();
    await expect(page.locator('[data-editor="portfolio"]')).toHaveCount(0);

    // The same POST with a changed intro and a new pick that brings a reason of its own: refused.
    const forged = { picks: [...sent.picks, { exhbtId: seeded.ids.library!, reason: "Sent by hand, never by the editor." }], intro: "An intro the editor never sent." };
    const refused = await replay(JSON.stringify([id, forged]));
    expect(refused.status()).toBe(200);
    const said = await refused.text();
    expect(said).toContain(EDITOR_NOT_SERVED);
    expect(said).not.toContain('"ok":true');

    // The link is as the editor's own save left it: its intro, its picks in that order with their reasons, nothing new.
    await page.goto(`/p/${f.username}/northfield-analyst`);
    await expect(page.locator(`${JOB_PAGE} [data-intro] p`)).toHaveText([INTRO]);
    await expect(page.locator(`${JOB_PAGE} ol > li[data-card] h3`)).toHaveText([SURVEY, QUEUE, ROTA]);
    await expect(page.locator(`${JOB_PAGE} [data-reason]`)).toHaveText(["Why it fits: Measured a change over weeks.", "Why it fits: A timed trial of a change to a busy service."]);
    await expect(page.locator(JOB_PAGE)).not.toContainText("Sent by hand");
    await expect(page.locator(JOB_PAGE)).not.toContainText(LIBRARY);
  });

  test("an editor left open once it is no longer served to its owner says to reload the page, with no Retry, and the link is as it was", async ({ page }) => {
    const f = withLinks("notserved");
    await openEditor(page, f);
    await choosePage(page, NORTHFIELD);
    // The development kind cookie removed under the open editor, as the switch going back to "steps" does on the live site.
    await page.context().clearCookies({ name: PORTFOLIO_KIND_COOKIE });
    await pickAct(page, QUEUE, "down");
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await expect(saveState(page)).toHaveAttribute("data-save", "error");
    await expect(saveState(page)).toContainText(EDITOR_NOT_SERVED);
    // Retry would send the same save to the same refusal: the status has none, and its words say what to do instead.
    await expect(saveState(page).getByRole("button", { name: "Retry" })).toHaveCount(0);
    await expect(saveState(page)).toContainText("Reload the page.");
    // Nothing was stored: the employer's page has the picks in their old order (a second tab, so the editor is not left).
    const visitor = await page.context().newPage();
    await visitor.goto(`/p/${f.username}/northfield-analyst`);
    await expect(visitor.locator(`${JOB_PAGE} ol > li[data-card] h3`)).toHaveText([QUEUE, SURVEY, ROTA]);
    await visitor.close();
  });

  test("a job link the server refuses does not stop another link's change being saved", async ({ page }) => {
    test.slow();
    const seeded = await openEditor(page, withLinks("refused-other"));
    await choosePage(page, NORTHFIELD);
    const north = (await shownJob(page))!;
    // The links in the order the editor sends them (its drafts' own).
    const order = Object.keys(await jobsNow(page));
    expect(order).toHaveLength(2);
    const slugOf = (id: string) => (id === north ? "northfield-analyst" : "council-data");
    // For the first, one pick more than a link shows, every one live (as a forged request would send them); for the second, an intro.
    const live = Object.values(seeded.ids);
    expect(live.length, `the fixture has ${EXHBTS_PER_JOB_LINK + 1} live exhbts`).toBeGreaterThanOrEqual(EXHBTS_PER_JOB_LINK + 1);
    const tooMany = live.slice(0, EXHBTS_PER_JOB_LINK + 1);
    await page.evaluate(
      ([first, second, ids, intro]) => {
        const api = window.__portfolioEditor!.api;
        api.changeJob(first, (d) => ({ ...d, picks: ids.map((exhbtId) => ({ exhbtId, reason: "" })) }));
        api.changeJob(second, (d) => ({ ...d, intro }));
      },
      [order[0]!, order[1]!, tooMany, "Saved past a refusal."] as const,
    );
    await expect(saveState(page)).toHaveAttribute("data-save", "error");
    await expect(saveState(page)).toContainText(PICK_ERRORS.tooMany);
    // The second link's change went after the first was refused, and the server has it.
    await expect.poll(async () => (await page.request.get(`/p/${seeded.username}/${slugOf(order[1]!)}`)).text()).toContain("Saved past a refusal.");
    // The refused link's page is as it was: none of the picks it was sent.
    expect(await (await page.request.get(`/p/${seeded.username}/${slugOf(order[0]!)}`)).text()).not.toContain(POSTER);
  });
});

/*
 * A link's preview (/job-links/<id>/preview, "Preview the page" on the link's settings page), which the live site has
 * today. It is the same at both settings, so these run at "steps", as the live site is: no development kind cookie.
 */
test.describe("A job link's preview", () => {
  /** A link's id, by its name in the step builder's Job links (the live site's /portfolio). */
  const idAtSteps = async (page: Page, name: string) => {
    const href = await page.locator("#job-links").getByRole("link", { name, exact: true }).getAttribute("href");
    expect(href).toMatch(/^\/job-links\/[0-9a-f-]{36}$/);
    return href!.slice("/job-links/".length);
  };

  /** What a preview address answers when it is not one of the signed-in person's links: not found, and nothing of the link. */
  const notFoundAt = async (page: Page, path: string) => {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await expect(page.getByText("Nothing to show yet")).toHaveCount(0);
    await expect(page.getByText("Northfield Foods")).toHaveCount(0);
  };

  test("is its owner's alone: a mistyped address, one that cannot be a link's and another person's link are not found", async ({ page }) => {
    const theirs = withLinks("prev-theirs");
    await seed(page, theirs);
    await signIn(page, theirs.username);
    const theirLink = await idAtSteps(page, NORTHFIELD);
    // Its owner sees the employer's page.
    const own = await page.goto(`/job-links/${theirLink}/preview`);
    expect(own?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: `For ${NORTHFIELD}` })).toBeVisible();
    // Mistyped: shaped like a link's id but no link has it (its last digit changed), and an address that cannot be an id.
    await notFoundAt(page, `/job-links/${theirLink.slice(0, -1)}${theirLink.endsWith("0") ? "1" : "0"}/preview`);
    await notFoundAt(page, "/job-links/northfield-analyst/preview");

    // Another person, signed in on Max.
    await page.context().clearCookies();
    const other = fresh(fullFixture("x", null, "max"), "prev-other");
    await seed(page, other);
    await signIn(page, other.username);
    await notFoundAt(page, `/job-links/${theirLink}/preview`);
  });

  test("of their own link with none of its exhbts live says there is nothing to show yet", async ({ page }) => {
    // Every exhbt a draft, the link's picks among them: the link is theirs, and nothing on it is live.
    const f = withLinks("prev-none");
    f.exhbts = f.exhbts.map((e) => ({ ...e, draft: true }));
    await seed(page, f);
    await signIn(page, f.username);
    const id = await idAtSteps(page, NORTHFIELD);
    const res = await page.goto(`/job-links/${id}/preview`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("status").filter({ hasText: "Nothing to show yet: none of this link's exhbts is live." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to editing" })).toHaveAttribute("href", `/job-links/${id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toHaveCount(0);
  });
});

test.describe("While payments aren't open", () => {
  test("Job links on Free and a Premium person's held links say what is true, with no price and nothing sent to Billing", async ({ page }) => {
    // Free, with no link: the bar's Job links menu says which plan has them and that payments aren't open.
    await setKind(page, "page");
    await closePayments(page);
    await openEditor(page, fresh(fullFixture("x", null, "free"), "closedfree"));
    await page.locator(`${READY} [data-bar]`).getByRole("button", { name: "Job links", exact: true }).click();
    const menu = page.locator("[data-job-links-menu]");
    await expect(menu.getByTestId("upgrade-prompt")).toContainText(PLAN_NAMES.max);
    await expect(menu.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Compare plans" })).toHaveAttribute("href", "/pricing");
    await expect(page.locator('a[href^="/account/billing"]')).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);

    // Premium, still holding links made on Max: the rail and a link's page say the same, and nothing more.
    await page.context().clearCookies();
    await closePayments(page);
    await openEditor(page, withLinks("closedpremium", "premium"));
    await expect(rail(page).getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
    await choosePage(page, NORTHFIELD);
    const bar = page.locator(`${JOB_CANVAS} [data-job-bar]`);
    await expect(bar.getByTestId("upgrade-prompt")).toContainText(`Changing job links comes with ${PLAN_NAMES.max}.`);
    await expect(bar.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
    await expect(page.locator('a[href^="/account/billing"]')).toHaveCount(0);
    await expect(priceLinks(page)).toHaveCount(0);
  });
});

// On a phone: Playwright's Pixel 7 (a touch screen, 412 wide, a coarse pointer), as the editor's own phone cases use.
const { defaultBrowserType: _browser, ...PHONE } = devices["Pixel 7"];
void _browser;

test.describe("On a phone", () => {
  test.use(PHONE);

  test("the picker at the top opens the pages in a sheet; a pick's More moves it or takes it out, with the one-tap Undo", async ({ page }) => {
    test.slow();
    await openEditor(page, withLinks("phone"));
    await expect(rail(page)).toBeHidden();
    await expect(picker(page)).toHaveAccessibleName("Choose a page: Your portfolio");
    await picker(page).click();
    await expect(jobSheet(page).getByRole("listitem").first()).toHaveAttribute("aria-current", "true");
    await jobSheet(page).getByRole("button", { name: new RegExp(`^${NORTHFIELD}`) }).click();
    await expect(jobSheet(page)).toBeHidden();
    await expect(page.locator(JOB_CANVAS)).toBeVisible();
    await expect(picker(page)).toHaveAccessibleName(`Choose a page: ${NORTHFIELD}`);

    // A pick's More, at 44px, opens its actions in a sheet: Move up is off on the first, with why.
    const more = pickFrame(page, QUEUE).getByRole("button", { name: `More for ${QUEUE}` });
    expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await more.click();
    const actions = page.locator("[data-item-actions]");
    await expect(actions.locator('[data-action="up"]')).toHaveAttribute("data-off", "true");
    await actions.getByRole("button", { name: `Move ${QUEUE} down` }).click();
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await pickFrame(page, QUEUE).getByRole("button", { name: `More for ${QUEUE}` }).click();
    await page.locator("[data-item-actions]").getByRole("button", { name: `Take out ${QUEUE}` }).click();
    expect(await pickTitles(page)).toEqual([SURVEY, ROTA]);
    // The one-tap Undo, named for what it undoes.
    await page.getByRole("button", { name: `Undo: took out ${QUEUE}` }).click();
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    await waitSaved(page);
    await reloadOn(page, NORTHFIELD);
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);

    await choosePage(page, "Your portfolio");
    await expect(picker(page)).toHaveAccessibleName("Choose a page: Your portfolio");
  });
});

/** The name of what has the focus. */
const focusedName = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim() ?? null);

test.describe("By keyboard", () => {
  test("a row of the rail takes Enter; a pick's toolbar is one stop whose arrow keys walk it, and Enter moves the pick or takes it out", async ({ page }) => {
    await openEditor(page, withLinks("keys"));
    await row(page, new RegExp(`^${NORTHFIELD}`)).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(JOB_CANVAS)).toBeVisible();
    await expect(row(page, new RegExp(`^${NORTHFIELD}`)).locator("xpath=..")).toHaveAttribute("aria-current", "true");

    await pickFrame(page, SURVEY).locator('[data-act="grip"]').focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => focusedName(page)).toBe(`Move ${SURVEY} up`);
    await page.keyboard.press("Enter");
    expect(await pickTitles(page)).toEqual([SURVEY, QUEUE, ROTA]);
    // The focus stays on the button pressed, on the pick that moved, which is first now: Move up says so and does nothing.
    await expect.poll(() => focusedName(page)).toBe(`Move ${SURVEY} up`);
    await expect(pickFrame(page, SURVEY).locator('[data-act="up"]')).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("End");
    await expect.poll(() => focusedName(page)).toBe(`Take out ${SURVEY}`);
    await page.keyboard.press("Enter");
    expect(await pickTitles(page)).toEqual([QUEUE, ROTA]);
    // The focus goes to the pick that took its place.
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[data-pick-frame]")?.querySelector("h3")?.textContent ?? null)).toBe(QUEUE);
    await waitSaved(page);
  });
});

/* ---------------- Measuring a job's page ---------------- */

type Box = { key: string; x: number; y: number; w: number; h: number };

/** What is compared, name to selector, inside the job page's root. */
const JOB_BOXES: Record<string, string> = {
  "the header": "header",
  "the face": "[data-avatar]",
  "the heading": "h1",
  "the intro": "[data-intro]",
  "an intro paragraph": "[data-intro] p",
  "a pick": "ol > li[data-card]",
  "a card": "ol > li[data-card] > a",
  "a reason": "[data-reason]",
  "the way to the portfolio": "section + p",
  "the footer": "footer",
};

/** Every box JOB_BOXES names, relative to the job page's root; in the editor, once what only the owner sees is taken out. */
async function jobBoxes(page: Page, editor: boolean): Promise<Box[]> {
  await settle(page);
  return page.evaluate(
    ([sel, root, owner]) => {
      const page = document.querySelector<HTMLElement>(root as string)!;
      if (owner) page.querySelectorAll("[data-owner]").forEach((el) => el.remove());
      const r0 = page.getBoundingClientRect();
      const out: Box[] = [];
      for (const [name, s] of Object.entries(sel as Record<string, string>))
        page.querySelectorAll(s).forEach((el, i) => {
          const r = el.getBoundingClientRect();
          out.push({ key: `${name}#${i + 1}`, x: r.x - r0.x, y: r.y - r0.y, w: r.width, h: r.height });
        });
      return out;
    },
    [JOB_BOXES, editor ? `${JOB_CANVAS} ${JOB_PAGE}` : JOB_PAGE, editor] as const,
  );
}

/** The public job page's boxes in a window as wide as the editor draws the page. */
async function publicBoxes(browser: Browser, url: string, width: number): Promise<Box[]> {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  await page.goto(url);
  await expect(page.locator(JOB_PAGE)).toBeVisible();
  const out = await jobBoxes(page, false);
  await context.close();
  return out;
}

/** Each box that differs by more than half a pixel, in words. */
function differences(want: Box[], got: Box[]): string[] {
  const at = new Map(got.map((b) => [b.key, b]));
  const off: string[] = [];
  for (const b of want) {
    const g = at.get(b.key);
    if (!g) off.push(`${b.key} is missing`);
    else if ([b.x - g.x, b.y - g.y, b.w - g.w, b.h - g.h].some((d) => Math.abs(d) > 0.5)) off.push(`${b.key} ${[b.x, b.y, b.w, b.h].map((v) => v.toFixed(1))} is ${[g.x, g.y, g.w, g.h].map((v) => v.toFixed(1))}`);
  }
  for (const g of got) if (!want.some((b) => b.key === g.key)) off.push(`${g.key} is extra`);
  return off;
}
