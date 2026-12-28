import AxeBuilder from "./axe";
import type { Locator, Page } from "@playwright/test";
import { ADVERT, JOB, jobPage, LINES, PICKS } from "./fixtures/tiles/job";
import { choosePage, expect, fresh, inWords, JOB_CANVAS, jobsNow, seed, setKind, signIn, test, undoLabel, waitReady, waitSaved } from "./portfolio-editor";

/*
 * The lines for a job, on the page of its link in the editor (decision 0067, components/portfolio-editor/jobs/JobLines.tsx): who
 * asks for them and when, typing in them, Undo, copying them, and that nobody but the student ever sees them. The rules with no
 * page are job-lines-rules.spec.ts's, the server's job-lines-request.spec.ts's and job-lines-saved.spec.ts's. The stand-in AI answers:
 * "stand-in: slow", "fail" or "unanswered" in the advert tells it to.
 */

test.slow(); // each opens the editor, some of them twice

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const PHONE = { width: 390, height: 844 };
type Options = Parameters<typeof jobPage>[2];
/** A link with its lines as an answer has them, its fourth project not on its page. */
const WRITTEN: Options = { lines: LINES, picks: PICKS.slice(0, 3) };

const panel = (page: Page) => page.locator("[data-job-lines]");
const cards = (page: Page) => panel(page).locator("[data-line-card]");
const cardOf = (page: Page, words: string) => cards(page).filter({ hasText: words });
const line = (on: Locator, n = 0) => on.locator("textarea").nth(n);
/** Every line as it stands in its field. */
const words = (page: Page) => panel(page).locator("textarea").evaluateAll((l) => (l as HTMLTextAreaElement[]).map((t) => t.value));
const button = (page: Page, name: string) => panel(page).getByRole("button", { name, exact: true });
const again = (page: Page) => panel(page).getByRole("button", { name: /^Write them again/ });
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const undo = (page: Page) => page.getByRole("button", { name: /^Undo/ }).first();

/** Counts what the page asks the route for, and what it sent. */
function asks(page: Page): string[] {
  const sent: string[] = [];
  page.on("request", (r) => r.url().endsWith("/lines") && r.method() === "POST" && sent.push(r.postData() ?? ""));
  return sent;
}

async function store(page: Page, tag: string, opts: Options = {}, set = "lines.tiles") {
  const name = fresh({ username: "x" } as never, tag).username;
  const s = await seed(page, await jobPage(name, "exhbt2", { listingText: ADVERT, ...opts }));
  await setKind(page, "page");
  expect((await page.request.get(`/dev/pages?set=${set}`, { maxRedirects: 0 })).status()).toBe(307);
  return { ...s, path: `/p/${s.username}/${JOB.slug}` };
}
/** The student's editor on this link's page. */
async function open(page: Page, tag: string, opts: Options = {}, set?: string) {
  const s = await store(page, tag, opts, set);
  await signIn(page, s.username);
  await waitReady(page);
  const id = Object.keys(await jobsNow(page))[0]!;
  await visit(page, id);
  return { ...s, id };
}
async function visit(page: Page, id: string) {
  await page.goto(`/portfolio?job=${id}`);
  await waitReady(page);
  await expect(page.locator(`${JOB_CANVAS} [data-job-page]`)).toBeVisible();
}
async function mayCopy(page: Page) {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
}

test.describe("Having them written", () => {
  test("a new link's are written by themselves, once: neither another page of the editor nor a reload asks again", async ({ page }) => {
    const sent = asks(page);
    const { id } = await open(page, "new", { status: "off", listingText: `${ADVERT}\nstand-in: slow` });
    await expect(panel(page)).toHaveAttribute("data-job-lines", "writing");
    await expect(panel(page).locator("[data-lines-said]")).toHaveText("Writing your lines…");
    // The page under it is there to be worked on all the while.
    await page.locator(`${JOB_CANVAS} [data-path="job.${id}.intro"]`).first().scrollIntoViewIfNeeded();
    await choosePage(page, /Your exhbt/);
    await expect(panel(page)).toHaveCount(0);
    await choosePage(page, /Skerrow Energy/);
    await expect(panel(page)).toHaveAttribute("data-job-lines", "here");
    await expect(cards(page).first()).toBeVisible();
    // A screen reader hears that they have come.
    await expect(page.locator("[data-said]").last()).toHaveText("Your lines are here.");
    // A gap and lines, in the advert's own words, with a capital.
    await expect(panel(page)).toContainText("They ask for");
    await expect(cards(page).filter({ has: page.getByText("No project shows this yet.") }).first()).toHaveAttribute("data-line-card", "gap");
    const had = await words(page);
    expect(had.length).toBeGreaterThan(2);
    expect(await undoLabel(page)).toBe("wrote your lines");
    await waitSaved(page);
    await visit(page, id);
    expect(await words(page)).toEqual(had);
    expect(sent).toEqual(['{"first":true}']);
  });

  test("a link that is on and never had any waits for a press", async ({ page }) => {
    const sent = asks(page);
    await open(page, "live");
    await expect(button(page, "Write my lines")).toBeVisible();
    await page.waitForTimeout(500);
    expect(sent).toEqual([]);
    await button(page, "Write my lines").click();
    await expect(cards(page).first()).toBeVisible();
    await expect(button(page, "Write my lines")).toHaveCount(0);
    expect(sent).toHaveLength(1);
  });

  test("left while they are being written, they are there when the student comes back in the same tab, and were asked for once", async ({ page }) => {
    const sent = asks(page);
    await open(page, "leave", { status: "off", listingText: `${ADVERT}\nstand-in: slow` });
    await expect(panel(page)).toHaveAttribute("data-job-lines", "writing");
    const came = page.waitForResponse((r) => r.url().endsWith("/lines"));
    await page.getByRole("link", { name: "Roadmaps" }).first().click();
    await expect(page.locator('[data-editor="portfolio"]')).toHaveCount(0);
    await came;
    await page.getByRole("link", { name: "Your exhbt" }).first().click();
    await waitReady(page);
    await choosePage(page, /Skerrow Energy/);
    await expect(cards(page).first()).toBeVisible();
    expect(sent).toHaveLength(1);
  });

  test("an answer that never comes says so, and the second try brings them", async ({ page }) => {
    let fail = true;
    await page.route("**/api/job-links/*/lines", (r) => (fail ? r.fulfill({ status: 502, json: { ok: false, reason: "ai" } }) : r.continue()));
    await open(page, "fail", { status: "off" });
    await expect(panel(page)).toContainText("Your lines didn’t come through.");
    fail = false;
    await button(page, "Try again").click();
    await expect(cards(page).first()).toBeVisible();
    await expect(panel(page)).not.toContainText("didn’t come through");
  });

  test("the server's own failure, the day's last go and an answer with nothing in it are each said in a sentence", async ({ page }) => {
    const { id } = await open(page, "said", { listingText: `${ADVERT}\nstand-in: fail` });
    await button(page, "Write my lines").click();
    await expect(panel(page)).toContainText("Your lines didn’t come through.");
    await expect(button(page, "Try again")).toBeVisible();
    let answer: object = { ok: false, reason: "goes" };
    await page.route("**/api/job-links/*/lines", (r) => r.fulfill({ json: answer }));
    await button(page, "Try again").click();
    await expect(panel(page)).toContainText("That’s ten goes in 24 hours. Try again later.");
    await expect(panel(page).getByRole("button")).toHaveCount(0);
    await visit(page, id);
    answer = { ok: true, cards: [] };
    await button(page, "Write my lines").click();
    await expect(panel(page)).toContainText("Your projects gave no lines for this advert.");
    await expect(button(page, "Try again")).toBeVisible();
    // Another tab has deleted the link or turned the lines off: asking again could never help.
    await page.unroute("**/api/job-links/*/lines");
    await page.route("**/api/job-links/*/lines", (r) => r.fulfill({ status: 404, json: { error: "Not found" } }));
    await button(page, "Try again").click();
    await expect(panel(page)).toContainText("This link or its lines have changed since you opened the page. Reload it.");
    await expect(panel(page).getByRole("button")).toHaveCount(0);
  });

  test("with no connection it says so and the page can still be worked on; back online, the second try brings them", async ({ page, context }) => {
    await open(page, "offline");
    await context.setOffline(true);
    await button(page, "Write my lines").click();
    await expect(panel(page)).toContainText("Your lines didn’t come through.");
    await context.setOffline(false);
    await button(page, "Try again").click();
    await expect(cards(page).first()).toBeVisible();
  });

  test("lines an earlier visit left unsaved are offered back before any are asked for, and stay once they are put back", async ({ page }) => {
    const sent = asks(page);
    const s = await store(page, "kept", { status: "off" });
    await signIn(page, s.username);
    await waitReady(page);
    const [[id, draft]] = Object.entries(await jobsNow(page)) as [string, object][] as [[string, object]];
    const keep = () =>
      page.evaluate(([owner, job, d]) => localStorage.setItem("exhbt-portfolio-unsaved-jobs", JSON.stringify({ owner, at: Date.now(), why: "left", jobs: { [job]: { ...d, lines: [{ ask: "a driving licence", lines: [{ text: "Written before the tab was closed." }] }] } } })), [`dev-${s.username}@example.com`, id, draft] as const);
    await keep();
    await visit(page, id);
    const offer = page.locator("[data-kept-offer]");
    await expect(offer).toBeVisible();
    await expect(panel(page)).toBeVisible();
    await page.waitForTimeout(500);
    expect(sent).toEqual([]);
    await offer.getByRole("button", { name: "Put back" }).click();
    await expect.poll(() => words(page)).toEqual(["Written before the tab was closed."]);
    await waitSaved(page);
    await visit(page, id);
    expect(await words(page)).toEqual(["Written before the tab was closed."]);
    expect(sent).toEqual([]);
  });

  test("lines left out of the offer are asked for as a new link's are", async ({ page }) => {
    const sent = asks(page);
    const s = await store(page, "leftout", { status: "off" });
    await signIn(page, s.username);
    await waitReady(page);
    const [[id, draft]] = Object.entries(await jobsNow(page)) as [string, object][] as [[string, object]];
    await page.evaluate(([owner, job, d]) => localStorage.setItem("exhbt-portfolio-unsaved-jobs", JSON.stringify({ owner, at: Date.now(), why: "left", jobs: { [job]: { ...d, intro: "Another." } } })), [`dev-${s.username}@example.com`, id, draft] as const);
    await visit(page, id);
    await page.locator("[data-kept-offer]").getByRole("button", { name: "Leave them out" }).click();
    await expect(cards(page).first()).toBeVisible();
    expect(sent).toHaveLength(1);
  });

  test("an answer that comes while a line is being typed waits until the cursor has left, and leaves that line alone", async ({ page }) => {
    await open(page, "still", { ...WRITTEN, listingText: `${ADVERT}\nstand-in: slow` });
    const before = await words(page);
    const came = page.waitForResponse((r) => r.url().endsWith("/lines"));
    await again(page).click();
    const first = line(cards(page).first());
    await first.click();
    await page.keyboard.press("End");
    await came;
    await page.waitForTimeout(700);
    await page.keyboard.type(" Mine.");
    await expect(first).toBeFocused();
    expect(await words(page)).toEqual([`${before[0]} Mine.`, ...before.slice(1)]);
    await panel(page).getByRole("heading", { name: "Lines for this job" }).evaluate(() => (document.activeElement as HTMLElement).blur());
    await expect(panel(page)).toHaveAttribute("data-job-lines", "here");
    const after = await words(page);
    expect(after[0]).toBe(`${before[0]} Mine.`);
    expect(after).not.toEqual([after[0], ...before.slice(1)]);
  });

  test("a link deleted while its lines are being written: the page says it has gone, and nothing breaks", async ({ page, context }) => {
    const broke: string[] = [];
    page.on("pageerror", (e) => broke.push(e.message));
    // The server has written them, and the answer is on its way until the link has gone.
    let gone = () => {};
    const deleted = new Promise<void>((done) => (gone = done));
    await page.route("**/lines", async (route) => {
      const response = await route.fetch();
      await deleted;
      await route.fulfill({ response });
    });
    const { id } = await open(page, "deleted", { status: "off" });
    await expect(panel(page)).toHaveAttribute("data-job-lines", "writing");
    const other = await context.newPage();
    await other.goto(`/job-links/${id}`);
    await other.getByRole("button", { name: /^Delete/ }).click();
    await other.getByRole("button", { name: "Yes, delete" }).click();
    await expect(other).toHaveURL(/\/portfolio/);
    gone();
    await expect(page.locator("[data-job-gone]")).toBeVisible();
    expect(broke).toEqual([]);
  });

  test("written again, the student's own cards stay and Undo brings the others back", async ({ page }) => {
    const { id } = await open(page, "again", WRITTEN);
    const mine = "Cut the error in power forecasts by a third, checked on a new winter.";
    await line(cards(page).first()).fill(mine);
    await line(cards(page).nth(1)).click();
    const before = await words(page);
    await again(page).click();
    await expect.poll(() => undoLabel(page)).toBe("wrote your lines again");
    const after = await words(page);
    expect(after[0]).toBe(mine);
    expect(after).not.toEqual(before);
    expect(after).not.toContain("Trained a model on 160,000 galaxies and halved the error in their distances.");
    await undo(page).click();
    await expect.poll(() => words(page)).toEqual(before);
    await waitSaved(page);
    await visit(page, id);
    expect(await words(page)).toEqual(before);
  });

  test("with every card their own there is nothing left to write again", async ({ page }) => {
    const { id } = await open(page, "allmine", { ...WRITTEN, lines: [LINES[0]!, LINES[1]!] });
    await expect(again(page)).toBeVisible();
    await page.evaluate((job) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, lines: d.lines!.map((c) => ({ ...c, mine: true as const })) })), id);
    await expect(again(page)).toHaveCount(0);
  });
});

test.describe("Typing in them", () => {
  test("a line is typed where it stands and kept; Enter makes no second line; Undo brings the old words back", async ({ page }) => {
    const { id } = await open(page, "type", WRITTEN);
    const first = line(cards(page).first());
    const was = await first.inputValue();
    await first.click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type(" Twice.");
    await expect(first).toHaveValue(`${was} Twice.`);
    await waitSaved(page);
    await visit(page, id);
    await expect(line(cards(page).first())).toHaveValue(`${was} Twice.`);
    await expect(cards(page).first()).toHaveAttribute("data-mine", "");
    await line(cards(page).first()).fill("Other words.");
    await line(cards(page).nth(1)).click();
    expect(await undoLabel(page)).toBe("changed a line");
    await undo(page).click();
    await expect(line(cards(page).first())).toHaveValue(`${was} Twice.`);
  });

  test("a key typed in a line draws nothing of the page again", async ({ page }) => {
    const { id } = await open(page, "renders", WRITTEN);
    await line(cards(page).first()).click();
    const mark = await page.locator(`${JOB_CANVAS} [data-job-page]`).evaluateHandle((el) => {
      const seen = { changes: 0 };
      new MutationObserver((m) => (seen.changes += m.length)).observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
      return seen;
    });
    // React leaves what it last drew an element with on the element itself: the same thing for as long as it isn't drawn again.
    const drawn = await page.locator(`${JOB_CANVAS} [data-job-page]`).evaluateHandle((el) => {
      const key = Object.keys(el).find((k) => k.startsWith("__reactProps$"))!;
      const at = () => (el as unknown as Record<string, unknown>)[key];
      const first = at();
      return { read: Boolean(first), same: () => at() === first };
    });
    expect(await drawn.evaluate((d) => d.read)).toBe(true);
    await page.keyboard.type("Checked twice.");
    await page.waitForTimeout(300);
    expect(await drawn.evaluate((d) => d.same())).toBe(true);
    expect(await mark.evaluate((s) => s.changes)).toBe(0);
    // And the page is drawn again for what is on it.
    await page.evaluate((job) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, intro: "Another intro." })), id);
    await expect.poll(() => drawn.evaluate((d) => d.same())).toBe(false);
  });

  test("a line left empty goes and Undo brings it back; a card's last one leaves what they ask for, or takes the card with it", async ({ page }) => {
    await open(page, "empty", WRITTEN);
    const start = await words(page);
    const second = line(cards(page).first(), 1);
    await second.fill("");
    // Still there while the cursor is.
    await expect(cards(page).first().locator("textarea")).toHaveCount(2);
    await page.keyboard.press("Tab");
    await expect(cards(page).first().locator("textarea")).toHaveCount(1);
    expect(await undoLabel(page)).toBe("took out a line");
    await undo(page).click();
    await expect.poll(() => words(page)).toEqual(start);
    await expect(line(cards(page).first(), 1)).toBeFocused();
    // The first of two goes, and the keyboard is in the one it was on its way to, which has moved up.
    await line(cards(page).first()).fill("");
    await page.keyboard.press("Tab");
    await expect(line(cards(page).first())).toHaveValue(start[1]!);
    await expect(line(cards(page).first())).toBeFocused();
    await undo(page).click();
    await expect.poll(() => words(page)).toEqual(start);

    const galaxies = cardOf(page, "Machine learning in Python");
    await line(galaxies).fill("");
    await page.keyboard.press("Tab");
    await expect(galaxies).toHaveAttribute("data-line-card", "gap");
    await expect(galaxies).toContainText("No line for this yet.");
    // The keyboard has gone on to the next line.
    await expect(line(cardOf(page, "Present to site teams"))).toBeFocused();

    const more = panel(page).getByRole("heading", { name: "More for your CV" });
    await expect(more).toBeVisible();
    await line(cards(page).last()).fill("");
    await page.keyboard.press("Tab");
    await expect(more).toHaveCount(0);
    await undo(page).click();
    await undo(page).click();
    await expect.poll(() => words(page)).toEqual(start);
  });

  test("a line of their own goes under what no project shows, and nothing is added when nothing was typed", async ({ page }) => {
    const { id } = await open(page, "gap", WRITTEN);
    const sql = cardOf(page, "SQL and working with large databases");
    const add = sql.getByRole("button", { name: /^Add your own line/ });
    await add.click();
    await expect(line(sql)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(add).toBeVisible();
    expect(await undoLabel(page)).toBeNull();
    await add.click();
    await page.keyboard.type("Wrote SQL for a shop's stock list.");
    await page.keyboard.press("Tab");
    await expect(sql).toHaveAttribute("data-line-card", "lines");
    await expect(sql).toHaveAttribute("data-mine", "");
    expect(await undoLabel(page)).toBe("added a line");
    await waitSaved(page);
    await visit(page, id);
    await expect(line(sql)).toHaveValue("Wrote SQL for a shop's stock list.");
  });

  test("a line stops at three hundred characters, and says so", async ({ page }) => {
    await open(page, "long", WRITTEN);
    const first = line(cards(page).first());
    await first.fill("a".repeat(299));
    await expect(panel(page)).not.toContainText("A line stops");
    await first.press("End");
    await page.keyboard.type("bcd");
    await expect(first).toHaveValue(`${"a".repeat(299)}b`);
    await expect(cards(page).first()).toContainText("A line stops at 300 characters, so this one is full.");
  });

  test("two windows: words typed in one stay when the other, opened before, saves its intro", async ({ page, context }) => {
    const { id } = await open(page, "two", WRITTEN);
    const other = await context.newPage();
    await visit(other, id);
    const mine = "Typed in the other window.";
    await line(cards(other).first()).fill(mine);
    await waitSaved(other);
    await page.evaluate((job) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, intro: "A new intro." })), id);
    await waitSaved(page);
    await visit(other, id);
    await expect(line(cards(other).first())).toHaveValue(mine);
    expect((await jobsNow(other))[id]!.intro).toBe("A new intro.");
  });
});

test.describe("Copying them", () => {
  test("one card's lines, one a row, and all of them with what each answers and the link last", async ({ page }) => {
    await mayCopy(page);
    const { username, id } = await open(page, "copy", WRITTEN);
    await cards(page).first().getByRole("button", { name: /^Copy/ }).click();
    await expect(page.getByText("Lines copied").first()).toBeVisible();
    await expect(page.locator("[data-said]").last()).toHaveText("Lines copied.");
    expect(await clipboard(page)).toBe("Built next-day forecasts of power demand and cut the typical error from 4.1% to 2.6%.\nTested the model on a winter it had never seen before trusting it.");
    await button(page, "Copy all, with your link").click();
    await expect(page.getByText("Lines and link copied").first()).toBeVisible();
    const all = (await clipboard(page)).split("\n\n");
    expect(all).toHaveLength(5);
    expect(all[1]).toBe("Machine learning in Python\nTrained a model on 160,000 galaxies and halved the error in their distances.");
    expect(all[3]).toBe("Sorted planet candidates from false alarms in Python.");
    expect(all[4]).toMatch(new RegExp(`^https?://\\S*${username}\\S*/${JOB.slug}$`));
    expect(all.join()).not.toContain("driving licence");
    expect(id).toBeTruthy();
  });

  test("a link that is off isn't copied with them, until Copy link turns it on", async ({ page }) => {
    await mayCopy(page);
    await open(page, "off", { ...WRITTEN, status: "off" });
    await button(page, "Copy all").click();
    await expect(page.getByText("Lines copied").first()).toBeVisible();
    expect(await clipboard(page)).not.toContain("http");
    await page.locator("[data-job-bar]").getByRole("button", { name: "Copy link" }).click();
    await expect(button(page, "Copy all, with your link")).toBeVisible();
    // Turning it on stored the lines with the page and folds nothing under the hand.
    await expect(panel(page).locator("details")).toHaveAttribute("open", "");
  });

  test("copying all with the link is a day the link was copied", async ({ page }) => {
    await mayCopy(page);
    const { id } = await open(page, "days", WRITTEN, "lines.tiles.opened");
    const noted = page.waitForResponse((r) => r.request().method() === "POST" && (r.request().postData() ?? "").includes(id));
    await button(page, "Copy all, with your link").click();
    await expect(page.getByText("Lines and link copied").first()).toBeVisible();
    await noted;
    await page.goto("/job-links/opened");
    await expect(page.locator("body")).toContainText("You copied it today");
  });

  test("where the browser won't copy, the same rows are there to copy by hand", async ({ page }) => {
    await open(page, "byhand", WRITTEN);
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("no")) } }));
    await cards(page).first().getByRole("button", { name: /^Copy/ }).click();
    const box = page.getByRole("dialog").getByRole("textbox", { name: "Copy your lines" });
    await expect(box).toBeFocused();
    await expect(box).toHaveValue(/2\.6%\.\nTested/);
    await expect.poll(() => box.evaluate((t: HTMLTextAreaElement) => t.selectionEnd - t.selectionStart)).toBe((await box.inputValue()).length);
    await page.keyboard.press("Escape");
    await expect(box).toBeHidden();
    await expect(cards(page).first().getByRole("button", { name: /^Copy/ })).toBeFocused();
  });
});

test.describe("Whose they are", () => {
  test("nothing of them is on the page an employer gets, nor on the student's own look at it", async ({ page, browser }) => {
    const kept = LINES.map((c) => ({ ...c, ...(c.ask ? { ask: `KEPT ${c.ask}` } : {}), lines: c.lines.map((l) => ({ text: `KEPT ${l.text}`, ask: `KEPT ${l.ask}` })) }));
    const { path } = await open(page, "secret", { ...WRITTEN, lines: kept });
    await expect(line(cards(page).first())).toHaveValue(/^KEPT/);
    await page.getByRole("button", { name: "See as a visitor" }).click();
    await expect(panel(page)).toHaveCount(0);
    const other = await browser.newPage();
    for (const headers of [{}, { RSC: "1" }] as Record<string, string>[]) {
      const res = await other.request.get(new URL(path, page.url()).href, { headers });
      expect(res.status()).toBe(200);
      const sent = await res.text();
      expect(sent).toContain("Skerrow Energy");
      for (const no of ["KEPT", "forLines", "driving licence"]) expect(sent).not.toContain(no);
    }
    await other.close();
  });

  test("with the switch off there is no panel, and what was stored is there when it is on again", async ({ page }) => {
    const { id } = await open(page, "switch", WRITTEN, "tiles");
    await expect(panel(page)).toHaveCount(0);
    expect((await jobsNow(page))[id]!.lines).toBeUndefined();
    await page.evaluate((job) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, intro: "Off." })), id);
    await waitSaved(page);
    await page.request.get("/dev/pages?set=lines.tiles", { maxRedirects: 0 });
    await visit(page, id);
    expect(await words(page)).toHaveLength(5);
  });

  test("a link with no advert has no panel until it has lines, and then nothing offers to write them again", async ({ page }) => {
    const { id } = await open(page, "noadvert", { listingText: undefined });
    await expect(panel(page)).toHaveCount(0);
    await page.evaluate(([job, lines]) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, lines })), [id, LINES] as const);
    await waitSaved(page);
    await visit(page, id);
    await expect(cards(page).first()).toBeVisible();
    await expect(again(page)).toHaveCount(0);
  });

  test("a project taken down since keeps its lines, and its card says it isn't live", async ({ page }) => {
    await open(page, "down", { lines: [{ from: "a-project-taken-down", lines: [{ text: "Ran a survey nobody can open now.", ask: "machine learning in Python" }] }, LINES[0]!] });
    await expect(line(cards(page).first())).toHaveValue("Ran a survey nobody can open now.");
    await expect(cards(page).first().locator(".pe-cv-foot > p")).toHaveText("From a project that isn’t live now.");
    await expect(cards(page).first().getByRole("button", { name: "Copy the line for machine learning in Python" })).toBeVisible();
  });

  test("somebody whose plan has ended sees none of it, asks for none, and has it all again when they come back", async ({ page }) => {
    const sent = asks(page);
    const { id } = await open(page, "ended", { ...WRITTEN, status: "off" });
    await page.request.get("/dev/plan?plan=premium", { maxRedirects: 0 });
    await visit(page, id);
    await expect(panel(page)).toHaveCount(0);
    const never = await page.request.post(`/api/job-links/${id}/lines`, { data: {} });
    expect([never.status(), await never.json()]).toEqual([403, { ok: false, reason: "plan" }]);
    await page.request.get("/dev/plan?plan=max", { maxRedirects: 0 });
    await visit(page, id);
    expect(await words(page)).toHaveLength(5);
    expect(sent).toEqual([]);
  });
});

test.describe("How it looks", () => {
  test("open on a new link and folded on an old one, and it stays as the student leaves it", async ({ page }) => {
    await open(page, "old", { ...WRITTEN, daysOld: 20 });
    const head = panel(page).locator("summary");
    await expect(head).toBeVisible();
    await expect(cards(page).first()).toBeHidden();
    await head.click();
    await expect(cards(page).first()).toBeVisible();
    await choosePage(page, /Your exhbt/);
    await choosePage(page, /Skerrow Energy/);
    await expect(cards(page).first()).toBeVisible();
  });

  test("each card says whose lines they are when there is more than one, and when a project isn't on the page", async ({ page }) => {
    await open(page, "whose", WRITTEN);
    await expect(cards(page).first()).toContainText("Does heat loss make a better power forecast?");
    await expect(cards(page).last()).toContainText("It isn’t on this page.");
    await expect(cards(page)).toHaveCount(6);
    // The asks have a capital, and the lines that answer none come last.
    await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(["Next-day forecasts of power demand", "Machine learning in Python", "Present to site teams", "SQL and working with large databases", "A driving licence", "More for your CV"]);
  });

  test("with one project its title isn't said on its card", async ({ page }) => {
    await open(page, "one", { lines: [LINES[0]!, LINES[3]!] });
    await expect(cards(page).first()).not.toContainText("Does heat loss");
  });

  for (const width of [320, 390, 1440])
    test(`nothing runs off the side at ${width} wide, with the letters at twice their size too, and a phone has one column`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await open(page, `w${width}`, WRITTEN);
      const fits = () => panel(page).evaluate((el) => [...el.querySelectorAll<HTMLElement>("*")].filter((c) => c.getClientRects().length && c.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).map((c) => c.className));
      expect(await fits()).toEqual([]);
      const lefts = await cards(page).evaluateAll((l) => new Set(l.map((c) => Math.round(c.getBoundingClientRect().left))).size);
      expect(lefts).toBe(width < 768 ? 1 : 2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.addStyleTag({ content: "html { font-size: 200% !important }" });
      expect(await fits()).toEqual([]);
      // Every word of a project's title is whole: with no room beside Copy it takes the row above it.
      const broken = await panel(page).locator(".pe-cv-foot > p").evaluateAll((all) =>
        all.flatMap((p) => {
          const text = p.firstChild as Text, r = document.createRange();
          return [...text.data.matchAll(/\S+/g)].filter((m) => (r.setStart(text, m.index), r.setEnd(text, m.index + m[0].length), new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size > 1)).map((m) => m[0]);
        }),
      );
      expect(broken).toEqual([]);
    });

  for (const size of [PHONE, { width: 1440, height: 900 }])
    test(`axe finds nothing at ${size.width} wide, with a line being typed or a gap being filled`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page, `axe${size.width}`, WRITTEN);
      const look = async () => inWords((await new AxeBuilder({ page }).include("[data-job-lines]").withTags(WCAG).analyze()).violations as never);
      expect(await look()).toEqual([]);
      await cards(page).filter({ hasText: "driving licence" }).getByRole("button").click();
      expect(await look()).toEqual([]);
    });

  test("by keyboard alone: fold, open, type, add and copy, with the focus always somewhere", async ({ page }) => {
    await mayCopy(page);
    await open(page, "keys", WRITTEN);
    const head = panel(page).locator("summary");
    await head.focus();
    await page.keyboard.press("Enter");
    await expect(cards(page).first()).toBeHidden();
    await page.keyboard.press("Enter");
    await expect(cards(page).first()).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(again(page)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(line(cards(page).first())).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(line(cards(page).first(), 1)).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    expect(await clipboard(page)).toContain("Built next-day forecasts");
    await cardOf(page, "driving licence").getByRole("button").focus();
    await page.keyboard.press("Enter");
    await expect(line(cardOf(page, "driving licence"))).toBeFocused();
    await again(page).focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => undoLabel(page)).toBe("wrote your lines again");
    expect(await page.evaluate(() => document.activeElement?.closest("[data-job-lines]") !== null)).toBe(true);
  });
});

test("the privacy page says what is sent and kept only while everyone has them", async ({ page }) => {
  const said = async (set: string) => {
    await page.request.get(`/dev/pages?set=${set}`, { maxRedirects: 0 });
    await page.goto("/legal/privacy");
    return (await page.locator(".prose-read").innerText()).replace(/\s+/g, " ");
  };
  // Written out here on purpose, so a change to them is made twice.
  const NEW = [
    "writing short lines to paste into your CV or an employer’s form (see “Job links”): the company, the role, the job description, and every project you have published, with the words of the files and notes each was drafted from, are sent;",
    "When you open a job link that isn’t live and has no lines yet, and again when you ask, we send Anthropic the company, the role, the description, the words of every project you have published, and the words of the files and notes each was drafted from. It writes short lines from them that answer the description. If a graph in a project protects its real numbers, we send only the words on that project’s page. We first take email addresses, UK phone numbers, student numbers that are labelled as one, and lines that look like passwords or keys out of your files and notes. We can miss some, and people’s names stay in. Only you see the lines. We keep them, with your changes, until you delete the link or your account, and we keep a record of each time some were written. A visit to the link adds one",
    "We also keep the days you press “Copy link” or copy your lines with the link. We keep the times",
  ];
  const on = await said("lines.tiles");
  for (const words of NEW) expect(on).toContain(words);
  const off = await said("tiles");
  expect(off).not.toMatch(/short lines|your lines|lines with the link/);
  expect(off).toContain("We also keep the days you press “Copy link”. We keep the times");
  // The terms say when what somebody wrote goes to the AI.
  const terms = async (set: string) => {
    await page.request.get(`/dev/pages?set=${set}`, { maxRedirects: 0 });
    await page.goto("/legal/terms");
    return (await page.locator(".prose-read").innerText()).replace(/\s+/g, " ");
  };
  expect(await terms("lines.tiles")).toContain("when you ask for a draft or a job match, ask for lines for a job, or open a job link that isn’t live and has no lines yet), and");
  expect(await terms("tiles")).toContain("when you ask for a draft or a job match), and");
});
