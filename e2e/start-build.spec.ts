import { join } from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { cleanStart, newStart, startReducer, whoOf, type KeptStart, type StartAction } from "../lib/start/state";
import type { StartState } from "../lib/start-types";
import { ENTITLEMENTS, PLAN_NAMES, priceEach, TRIAL_DAYS } from "../lib/entitlements";
import { TRIAL_OF_IT } from "../lib/trial-words";
import { makePdf } from "./doc-fixtures";
import { hadTheirTrial, uniqueEmail } from "./helpers";
import { axe, connection, fits, go, heading, kept, open, openOn, PHONE, problem, ready, SIZES, switchOn, uniqueLink, wall } from "./start";

/**
 * The build and the finished page (decision 0045), with the stand-in for the AI. Each test is somebody new who is signed
 * in already, so the build begins as they choose a link. The rules it goes by are e2e/start-state.spec.ts and its words
 * e2e/start-numbers.spec.ts.
 */

const now = () => new Date();
const REPORT = join(__dirname, "fixtures", "report-with-chart.pdf");
const WORDS = ["We timed how long people waited at the surgery for four weeks, 212 visits in all.", "The average wait fell from 23 minutes to 14 minutes after we moved the desk.", "Calls answered in time rose from 61% to 78%."];

/** Somebody who has answered three questions, or four with the work left for later. */
function said(name: string, later = false): KeptStart {
  const did: StartAction[] = [{ do: "name", name }, { do: "next", now: now() }, { do: "heading", heading: "data" }, { do: "next", now: now() }, { do: "not-studying" }];
  if (later) did.push({ do: "work-later" });
  return cleanStart(did.reduce(startReducer, newStart(whoOf(null), crypto.randomUUID())))!;
}
const signIn = (context: BrowserContext) => context.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("build"))}&next=/account`, { maxRedirects: 0 });
/** The start has no box for notes, and the stand-in is told what to do in them, so they are put in on the way. */
async function standIn(page: Page, notes: () => string) {
  const asked: string[] = [];
  await page.route("**/api/exhbts/draft", async (route) => {
    const body = route.request().postDataJSON() as { text?: string; notes?: string; buildId: string };
    if (body.text === undefined) return route.continue();
    asked.push(body.buildId);
    await route.continue({ postData: JSON.stringify({ ...body, notes: notes() }) });
  });
  return asked;
}
const main = (page: Page) => wall(page).locator("[data-frame=main]");
const log = (page: Page) => page.getByRole("list", { name: "What’s done" }).getByRole("listitem");
const done = (page: Page) => page.getByRole("heading", { name: /^Here’s your exhbt/ });
const state = async (page: Page) => (await (await page.request.get("/api/build/state")).json()) as StartState;
const events = async (page: Page, name: string) => (await (await page.request.post("/dev/start", { data: { events: name } })).json()) as { props: Record<string, unknown> }[];

async function chooseLink(page: Page, link: string) {
  await expect(heading(page, /link/i)).toBeVisible();
  await page.locator("#start-link").fill(link);
  await expect(page.locator("#start-link-said")).toContainText(/Nobody has it|Carry on/);
  await go(page).click();
}
/** Adds the file and a link, and the build begins. */
async function begin(page: Page, opts: { name?: string; link?: string; file?: Parameters<ReturnType<Page["locator"]>["setInputFiles"]>[0] } = {}) {
  await openOn(page, said(opts.name ?? "Alex McNeil"));
  await page.locator("input[data-pick=file]").setInputFiles(opts.file ?? REPORT);
  await expect(page.locator(".start-file").first()).toHaveAttribute("data-status", "ready");
  await go(page).click();
  await chooseLink(page, opts.link ?? uniqueLink("build"));
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(420_000);
  await ready(request, ["/api/exhbts/draft", "/api/files/upload-url", "/auth/dev"]);
});
test.beforeEach(async ({ context }, info) => {
  test.setTimeout(180_000);
  await context.setExtraHTTPHeaders(connection(info));
  await switchOn(context);
  await signIn(context);
});

for (const [on, viewport] of SIZES) {
  test.describe(`on ${on}`, () => {
    test.use({ viewport, hasTouch: viewport === PHONE });

    test("from a file to a finished page, saying only what happened", async ({ page }) => {
      const asked = await standIn(page, () => "stand-in: slow");
      const link = uniqueLink("whole");
      // Payments are open on one and closed, as on the site today, on the other.
      const closed = viewport !== PHONE;
      if (closed) await page.request.get("/dev/payments?state=closed", { maxRedirects: 0 });
      // With a free trial still to have, the end says that instead (below).
      await hadTheirTrial(page);
      await begin(page, { link });
      const building = page.getByRole("heading", { name: "Building your exhbt" });
      await expect(building).toBeVisible();
      expect(await page.evaluate(() => [...document.querySelectorAll("h1")].filter((h) => h.checkVisibility()).length), "one main heading").toBe(1);
      await expect(log(page).first()).toHaveText(/^Read \d+ pages?, [\d,]+ words$/);
      // Their link is said whole, however long it is.
      const reserved = page.locator('.start-log li[data-line="link"] > span:last-child');
      await expect(reserved).toHaveText(`${link}.exhbt.co.uk is reserved for you`);
      expect(await reserved.evaluate((el) => el.scrollWidth - el.clientWidth), "the link's line isn't cut off").toBeLessThanOrEqual(0);
      await expect(page.getByText("Writing up your project")).toBeVisible();
      // The numbers in their file are marked on its own page while they wait.
      await expect(main(page).locator("[data-piece] > p").last()).toHaveText(/^Found /, { timeout: 15_000 });
      await axe(page, "the build");
      await fits(page, "the build");
      await expect(done(page)).toBeVisible({ timeout: 60_000 });
      await expect(done(page)).toHaveText("Here’s your exhbt, Alex");
      expect(asked, "one draft asked for").toHaveLength(1);

      // The project hangs in place of the file.
      await expect(main(page).locator("[data-lead]")).toBeVisible();
      await expect(main(page).locator("[data-lead]")).not.toHaveAttribute("data-move", /./);
      await expect(main(page).locator(".start-filed")).toHaveCount(0);
      await expect(wall(page).getByRole("heading", { name: "What I found" })).toBeAttached();
      await expect(wall(page)).toContainText(`${link}.exhbt.co.uk`);
      await axe(page, "the finished page");
      expect(await page.evaluate(() => [...document.querySelectorAll("h1")].filter((h) => h.checkVisibility()).length), "one main heading").toBe(1);

      await go(page).click();
      await expect(page.getByText("Only you can see it for now.")).toBeVisible();
      await expect(page.getByRole("button", { name: /Read it through|Check \d+ numbers?/ })).toBeVisible();
      await expect(page.getByRole("button", { name: /Add a photo/ })).toContainText("Your initials show until you do.");
      await fits(page, "what's next");
      await axe(page, "what's next");
      await page.getByRole("button", { name: /Put it online/ }).click();
      await expect(page.getByRole("heading", { name: "Your exhbt is private on Free" })).toBeVisible();
      await expect(page.locator(".start-sheet")).toContainText(closed ? `${link}.exhbt.co.uk is reserved for you, and Premium will put your exhbt online there once payments open.` : `${link}.exhbt.co.uk is reserved for you, and Premium puts your exhbt online there for ${priceEach("premium")}.`);
      await axe(page, "put it online");
      if (closed) await go(page).click();
      else await page.getByRole("button", { name: "Not now" }).click();
      await expect(page.getByText("Only you can see it for now.")).toBeVisible();
      // Escape folds it away, and the page can be used again.
      await page.keyboard.press("Escape");
      await expect(page.locator(".start-page")).not.toHaveAttribute("inert", /.*/);

      const s = await state(page);
      expect([s.projects, s.username]).toEqual([1, link]);
      expect((await events(page, "build_done")).at(-1)?.props).toMatchObject({ project: true });
      const title = await wall(page).locator(".start-below h2").first().textContent();
      await go(page).click();
      await go(page).click();
      if (closed) {
        await expect.poll(() => kept(page).catch(() => "going"), { timeout: 60_000 }).toBeNull();
        return;
      }
      await expect(page).toHaveURL(/\/portfolio/, { timeout: 60_000 });
      await expect(page.getByText(title!).first()).toBeAttached({ timeout: 60_000 });
      expect(await kept(page), "the answers are cleared once they are on their page").toBeNull();
    });

    test("with nothing to add there is no build to watch, and the page asks for the first project", async ({ page }) => {
      const seen: string[] = [];
      await openOn(page, said("Alex McNeil", true));
      page.on("framenavigated", (f) => seen.push(f.url()));
      await chooseLink(page, uniqueLink("later"));
      await expect(page.getByRole("heading", { name: "Your exhbt has a start, Alex" })).toBeVisible({ timeout: 60_000 });
      expect(seen.some((u) => u.includes("step=build")), "the build is never a screen of its own").toBe(false);
      await expect(wall(page).locator(".start-frame").filter({ visible: true })).toHaveCount(1);
      await expect(wall(page).getByText("Your first project goes here")).toBeVisible();
      await expect(page.getByRole("button", { name: /Get project ideas/ })).toContainText("For the job you want.");
      await fits(page, "nothing added");
      await axe(page, "nothing added");
      expect((await state(page)).projects).toBe(0);
      await page.getByRole("button", { name: "Add your first project" }).click();
      await expect(page.getByRole("heading", { name: "Add one piece of work" })).toBeVisible();
    });

    test("with nothing to add, their exhbt is still one press away, and the answers are finished with", async ({ page }) => {
      await openOn(page, said("Alex McNeil", true));
      await chooseLink(page, uniqueLink("seen"));
      await expect(page.getByRole("heading", { name: "Your exhbt has a start, Alex" })).toBeVisible({ timeout: 60_000 });
      await page.getByRole("button", { name: "See my exhbt" }).click();
      await expect(page).toHaveURL(/\/portfolio$/, { timeout: 60_000 });
      expect(await kept(page)).toBeNull();
    });
  });
}

test("the project's own steps, findings and next step come back with the draft", async ({ page }) => {
  const buildId = crypto.randomUUID();
  const res = await page.request.post("/api/exhbts/draft", { data: { text: WORDS.join(" "), buildId } });
  expect(res.status(), await res.text()).toBe(200);
  const { work } = (await res.json()) as { work: { steps: string[]; findings: string[]; next: string } };
  expect(work.steps.length).toBeGreaterThan(1);
  expect(work.findings.length).toBeGreaterThan(0);
  expect(typeof work.next).toBe("string");
  // Asked for again with the id alone, it is the same project and the same words.
  expect(((await (await page.request.post("/api/exhbts/draft", { data: { buildId } })).json()) as { work: unknown }).work).toEqual(work);
});

test("with the free trial still to have, the end offers it and leads to Billing", async ({ page }) => {
  await standIn(page, () => "");
  await begin(page);
  await expect(done(page)).toBeVisible({ timeout: 60_000 });
  await go(page).click();
  const online = page.getByRole("button", { name: /Put it online/ });
  await expect(online).toContainText(`Free for ${TRIAL_DAYS} days.`);
  await online.click();
  await expect(page.locator(".start-sheet")).toContainText(TRIAL_OF_IT);
  await axe(page, "the trial's offer");
  await go(page).click();
  await expect(page).toHaveURL(/\/account\/billing$/, { timeout: 60_000 });
  await expect(page.locator("[data-trial-card]")).toBeVisible();
});

test("a write-up that fails says so, takes no draft, and a second try works", async ({ page }) => {
  let notes = "stand-in: fail";
  await standIn(page, () => notes);
  await begin(page);
  await expect(problem(page)).toHaveText("We couldn’t write up your project just now. Your file is stored, and this hasn’t used your draft.", { timeout: 60_000 });
  await axe(page, "a failed write-up");
  await fits(page, "a failed write-up");
  const s = await state(page);
  expect([s.draft.ok, s.projects]).toEqual([true, 0]);
  notes = "";
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(done(page)).toBeVisible({ timeout: 60_000 });
  expect((await state(page)).projects).toBe(1);
  expect((await events(page, "build_failed")).some((e) => e.props.step === "draft")).toBe(true);
});

test("after a second failure it owns up, keeps the file in this browser and offers their page", async ({ page }) => {
  await standIn(page, () => "stand-in: fail");
  await begin(page);
  await page.getByRole("button", { name: "Try again" }).click({ timeout: 60_000 });
  await expect(problem(page)).toHaveText("It still isn’t working. The fault is ours and your file is fine. Try again later from this browser.", { timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect.poll(async () => (await kept(page))?.state.files.map((f) => f.fileId)).toEqual([null]);
  // Their page has its own tests. Here it only has to be where they are sent.
  await page.route("**/portfolio*", (route) => route.fulfill({ contentType: "text/html", body: "<title>Their page</title>" }));
  await go(page).click();
  await expect(page).toHaveURL(/\/portfolio/, { timeout: 60_000 });
  expect((await kept(page))?.state.files).toHaveLength(1);
});

test("a refresh half way, and a second page, still make one project from one draft", async ({ page, context }) => {
  // The first page's answer is kept back until the second is up, however long that takes, so the write-up is always half way.
  const asked: string[] = [];
  let up = () => {};
  const isUp = new Promise<void>((r) => (up = r));
  await page.route("**/api/exhbts/draft", async (route) => {
    const body = route.request().postDataJSON() as { text?: string; buildId: string };
    if (body.text !== undefined) asked.push(body.buildId);
    const response = await route.fetch({ timeout: 90_000 });
    await isUp;
    await route.fulfill({ response }).catch(() => undefined);
  });
  await begin(page);
  await expect(page.getByText("Writing up your project")).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => asked.length).toBe(1);
  const second = await context.newPage();
  const more = await standIn(second, () => "");
  await second.goto("/build");
  await expect(second.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
  up();
  // The second says where the build is, and opening it hasn't stopped the first.
  await expect(second.getByRole("heading", { name: /another tab/ })).toBeVisible({ timeout: 60_000 });
  await second.waitForTimeout(1_000);
  await expect(page.getByRole("heading", { name: /another tab/ })).toHaveCount(0);
  await second.close();
  await page.bringToFront();
  await page.reload();
  // What had happened is still there, and nothing is asked for twice.
  await expect(done(page)).toBeVisible({ timeout: 90_000 });
  expect([...asked, ...more], "one draft").toHaveLength(1);
  expect((await state(page)).projects).toBe(1);
  await expect(main(page).locator("[data-lead=chart], [data-lead=image]")).toBeVisible();
});

test("each step of How I did it is read whole, on a phone and beside a graph", async ({ page }) => {
  await standIn(page, () => "");
  await begin(page);
  await expect(done(page)).toBeVisible({ timeout: 90_000 });
  const steps = wall(page).locator(".start-steps");
  await expect(steps).toBeVisible();
  // As long as a step can be, and one word wider than the frame.
  const long = "Timed 212 visits across four weeks and removed the mis-scanned repeats";
  for (const words of [null, long]) {
    for (const [width, height] of [[320, 640], [360, 640], [390, 844], [412, 915], [820, 1180], [1024, 768], [1440, 900]] as const) {
      await page.setViewportSize({ width, height });
      const cut = await steps.evaluate((list, words) => {
        if (words) for (const li of list.children) li.textContent = words;
        const piece = list.closest("[data-piece]")!, frame = list.closest("[data-frame]")!;
        const [p, f, under] = [piece.getBoundingClientRect(), frame.getBoundingClientRect(), piece.querySelector("h3")!.getBoundingClientRect()];
        return [...list.children]
          .filter((li) => li.scrollWidth > li.clientWidth || li.scrollHeight > li.clientHeight + 1 || li.getBoundingClientRect().bottom > under.top + 0.5)
          .map((li) => li.textContent)
          .concat(p.bottom > f.bottom + 0.5 || under.bottom > p.bottom ? ["the piece runs out of its frame"] : []);
      }, words);
      expect(cut, `${words ? "long steps" : "the steps"} at ${width}`).toEqual([]);
    }
  }
});

test("refreshed once it is finished, the page still has a graph: by now the picture picked from their file", async ({ page }) => {
  const asked = await standIn(page, () => "");
  await begin(page);
  await expect(done(page)).toBeVisible({ timeout: 90_000 });
  await expect(main(page).locator("[data-lead=chart]")).toBeVisible();
  // The pick is given 20 seconds. On a machine slower than that the project keeps its chart, and so must the page.
  const placed = (await kept(page))?.state.build.figure === "placed";
  await page.reload();
  await expect(done(page)).toBeVisible({ timeout: 60_000 });
  await expect(main(page).locator(placed ? "[data-lead=image] img" : "[data-lead=chart]").first()).toBeVisible({ timeout: 30_000 });
  expect(asked, "one draft").toHaveLength(1);
});

test("offline it waits, and carries on by itself", async ({ page, context }) => {
  await standIn(page, () => "");
  await openOn(page, said("Alex McNeil"));
  await page.locator("input[data-pick=file]").setInputFiles(REPORT);
  await expect(page.locator(".start-file").first()).toHaveAttribute("data-status", "ready");
  await go(page).click();
  await expect(heading(page, /link/i)).toBeVisible();
  await page.locator("#start-link").fill(uniqueLink("offline"));
  await expect(page.locator("#start-link-said")).toContainText(/Nobody has it|Carry on/);
  // The first thing the build asks is lost on the way.
  await context.setOffline(true);
  await go(page).click();
  await expect(problem(page)).toHaveText("You’re offline. We’ll carry on when you’re back.", { timeout: 30_000 });
  await context.setOffline(false);
  await expect(done(page)).toBeVisible({ timeout: 90_000 });
});

test("a number that isn't in their file is counted, and the finished page sends them to it", async ({ page }) => {
  await standIn(page, () => "stand-in: add a figure to check");
  await begin(page, { file: { name: "Waits.pdf", mimeType: "application/pdf", buffer: makePdf(WORDS) } });
  await expect(done(page)).toBeVisible({ timeout: 60_000 });
  const p = (await kept(page))!.state.build.project!;
  expect(p.flagged).toBeGreaterThan(0);
  await go(page).click();
  // The editor has its own tests. Here it only has to be the place they are sent.
  await page.route(/\/exhbts\/[^/]+\/edit/, (route) => route.fulfill({ contentType: "text/html", body: "<title>The editor</title>" }));
  const read = page.getByRole("button", { name: new RegExp(`Check ${p.flagged} number`) });
  await expect(read).toContainText("in your file.");
  await read.click();
  await expect(page).toHaveURL(new RegExp(`/exhbts/${p.id}/edit`), { timeout: 60_000 });
});

test("somebody whose free draft is used is told before anything is sent", async ({ page }) => {
  // The draft goes, and then the project it made.
  const res = await page.request.post("/api/exhbts/draft", { data: { text: WORDS.join(" "), buildId: crypto.randomUUID() } });
  expect(res.ok()).toBe(true);
  // The plan is full as well, so a file couldn't be kept for later: that is what they are told, not when a draft frees up.
  expect((await state(page)).draft).toMatchObject({ ok: false, why: "room" });
  await openOn(page, said("Alex McNeil"));
  await expect(page.locator(".start-go")).toBeVisible();
  await expect(page.locator("#start-q")).toHaveText(`You already have a project on ${PLAN_NAMES.free}`);
  await axe(page, "no draft left");
});

test("somebody whose plan is full is told how many projects it holds", async ({ page }) => {
  const [name, n] = [uniqueLink("full"), ENTITLEMENTS.premium.exhbts];
  await page.request.get(`/dev/portfolio?username=${name}&plan=premium&count=${n}`, { maxRedirects: 0 });
  await page.request.get(`/auth/dev?email=${name}@example.com&next=/account`, { maxRedirects: 0 });
  expect(await state(page)).toMatchObject({ projects: n, draft: { ok: false, why: "room" } });
  await openOn(page, said("Alex McNeil"));
  await expect(page.locator("#start-q")).toHaveText(`You already have ${n} projects on ${PLAN_NAMES.premium}`);
  await expect(page.locator(".start-go")).toHaveText("Open my exhbt");
});

test("with the free draft used and room left, the file they had added is saved as a project to write up", async ({ page }) => {
  await openOn(page, said("Alex McNeil"));
  await page.locator("input[data-pick=file]").setInputFiles(REPORT);
  await expect(page.locator(".start-file").first()).toHaveAttribute("data-status", "ready");
  // The account's own answer about drafts, as it is once the draft is used and its project has been deleted.
  let told = 0;
  await page.route(/\/build(\?|$)/, async (route) => {
    if (route.request().resourceType() !== "document") return route.continue();
    const res = await route.fetch();
    const html = (await res.text()).replace(/\\"draft\\":\{\\"ok\\":true\}/g, () => (told++, String.raw`\"draft\":{\"ok\":false,\"why\":\"used\",\"reason\":\"Used.\",\"freeAt\":\"2027-01-20T09:00:00.000Z\"}`));
    await route.fulfill({ response: res, body: html });
  });
  await open(page);
  expect(told, "the page was told").toBeGreaterThan(0);
  await expect(page.locator("#start-q")).toHaveText("Save it for later");
  await expect(page.getByText("Your free draft is used until 20 January. We can save your file as a project for you to write up.")).toBeVisible();
  await axe(page, "save it for later");
  await page.route(/\/exhbts\/[^/]+\/edit/, (route) => route.fulfill({ contentType: "text/html", body: "<title>The editor</title>" }));
  await page.getByRole("button", { name: "Save it", exact: true }).click();
  await expect(page).toHaveURL(/\/exhbts\/[^/]+\/edit/, { timeout: 60_000 });
  const s = await state(page);
  expect([s.projects, s.newest?.title, s.draft.ok]).toEqual([1, "report with chart", false]);
});

test("a photo goes on their page from the finished screen", async ({ page }) => {
  await standIn(page, () => "");
  await openOn(page, said("Alex McNeil", true));
  await chooseLink(page, uniqueLink("photo"));
  await expect(page.getByRole("button", { name: "Add a photo" })).toBeVisible({ timeout: 30_000 });
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 80, height: 80 } });
  await page.locator("input[data-pick=photo]").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: png });
  await expect(page.getByRole("button", { name: "Change your photo" })).toBeVisible({ timeout: 30_000 });
  await expect(wall(page).locator("[data-avatar] img, img[data-avatar]").first()).toBeVisible();
  await page.locator("input[data-pick=photo]").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: Buffer.from("no") });
  await expect(problem(page)).toHaveText("We couldn’t open that picture. Try a JPG or a PNG.");
});

test("an address in a sentence is never broken at its hyphen, on any phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const link = uniqueLink("priya-shah-");
  await standIn(page, () => "");
  await begin(page, { name: "Priya Shah", link });
  await expect(done(page)).toBeVisible({ timeout: 90_000 });
  await go(page).click();
  await page.getByRole("button", { name: /Put it online/ }).click();
  await expect(page.getByRole("heading", { name: "Your exhbt is private on Free" })).toBeVisible();
  const address = page.locator(".start-sheet .start-whole", { hasText: link }).last();
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 640 });
    const lines = await address.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines, `at ${width}`).toBe(1);
  }
});

test("with less motion asked for, everything is simply there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await standIn(page, () => "stand-in: slow");
  await begin(page);
  await expect(main(page).locator("[data-piece] > p").last()).toHaveText(/^Found /, { timeout: 30_000 });
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length), "nothing runs").toBe(0);
  await expect(done(page)).toBeVisible({ timeout: 60_000 });
  await expect(main(page).locator("[data-lead]")).toBeVisible();
});

test("the whole of it with the keyboard alone", async ({ page }) => {
  await standIn(page, () => "");
  await openOn(page, said("Alex McNeil"));
  await page.locator("input[data-pick=file]").setInputFiles(REPORT);
  await expect(page.locator(".start-file").first()).toHaveAttribute("data-status", "ready");
  await go(page).focus();
  await page.keyboard.press("Enter");
  await expect(heading(page, /link/i)).toBeVisible();
  await page.locator("#start-link").fill(uniqueLink("keys"));
  await expect(page.locator("#start-link-said")).toContainText(/Nobody has it|Carry on/);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Building your exhbt" })).toBeFocused();
  await expect(done(page)).toBeFocused({ timeout: 60_000 });
  await page.keyboard.press("Tab");
  await expect(go(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#start-q")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /Read it through|Check/ })).toBeFocused();
});
