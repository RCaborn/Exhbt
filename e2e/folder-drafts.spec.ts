import { appendFileSync, mkdirSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test, type Locator, type Page, type Route, type TestInfo } from "@playwright/test";
import { ADD_EXHBT, DRAFT_WITH_AI, START_FROM_FOLDER } from "../lib/add-exhbt";
import { ENTITLEMENTS } from "../lib/entitlements";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import type { FolderSwitch } from "../lib/folder/switch";
import { datedFolder } from "./fixtures/folder/load";
import { buildAhead, uniqueEmail } from "./helpers";

/**
 * A folder in, drafts out (decision 0048), in the browser: the person's folder is sorted on their device, and the
 * projects they tick are drafted one after another. The stand-in writes every draft. A draft that fails, waits or is lost
 * is made here with page.route, because the page sends no notes for the stand-in to take its cue from.
 */

test.describe.configure({ timeout: 240_000 });
const API = "**/api/exhbts/draft";
const PICTURE = ["Galaxy distances", "Small planets", "Power demand", "Volunteer rota"];

test.beforeAll(async ({ browser, request }, info) => {
  info.setTimeout(480_000);
  await buildAhead(request, ["/dev/folder?set=on&next=/account", "/dev/plan?plan=free&next=/account", "/dev/events", "/dev/measure", "/dev/portfolio-kind?kind=page", "/api/exhbts/draft", "/api/files/upload-url", "/api/account/export", ADD_EXHBT, START_FROM_FOLDER, DRAFT_WITH_AI, "/portfolio"]);
  // The first folder on a cold dev server waits for the worker and each file reader to be built, so that is done here too.
  const page = await browser.newPage();
  await someone(page);
  await page.goto(START_FROM_FOLDER, { waitUntil: "networkidle" });
  await page.locator("#folder-files").setInputFiles(picture(info));
  await expect(page.locator('[data-screen="projects"]')).toBeVisible({ timeout: 150_000 });
  await page.close();
});

/** Someone new, on a plan, with the switch set for their browser alone. */
async function someone(page: Page, { plan = "premium", set = "on" }: { plan?: string; set?: FolderSwitch } = {}) {
  await page.request.get(`/dev/folder?set=${set}&next=/account`);
  await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("folder"))}&next=/account`);
  await page.request.get(`/dev/plan?plan=${plan}&next=/account`);
}
const h1 = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const pile = (page: Page, name: string) => page.locator(`[data-pile="${name}"]`);
const row = (page: Page, name: string) => page.locator(`[data-draft="${name}"]`);
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();

/**
 * The approved picture's folder, with its files' own dates. Two of its write-ups get a few bytes of their own, so that
 * one account's file is never taken for another's and asked about.
 */
function picture(info: TestInfo): string {
  const dir = datedFolder("tidy", info.outputPath("in"));
  for (const f of ["Small planets/small-planets-final.pdf", "Volunteer rota/Handover notes.docx"]) {
    const { mtime } = statSync(path.join(dir, f));
    appendFileSync(path.join(dir, f), randomBytes(8));
    utimesSync(path.join(dir, f), mtime, mtime);
  }
  return dir;
}
/** A folder made here, from what is in each file. Each has a place of its own, so a second one never holds the first one's files. */
let made = 0;
function folder(info: TestInfo, files: Record<string, string | Buffer>): string {
  const dir = info.outputPath(`made-${(made += 1)}`, "Work");
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), body);
  }
  return dir;
}
const SUBJECTS = ["Bees", "Tides", "Buses", "Bread", "Rivers", "Clocks", "Bridges", "Maps", "Kites", "Lamps", "Gears", "Seeds", "Bells", "Boats"];
/** One notebook in a folder of its own is one project. */
const notebooks = (n: number, from = 0) =>
  Object.fromEntries(
    SUBJECTS.slice(from, from + n).map((s, i) => [
      `${s}/${s.toLowerCase()}.ipynb`,
      JSON.stringify({ cells: [{ cell_type: "markdown", source: [`# Counting ${s.toLowerCase()}\n`, `I counted ${s.toLowerCase()} every morning for ${i + 20} days and wrote each count down. The average rose from 12 to 31 after I moved the sensor, and I checked it against the old log.`] }], metadata: {}, nbformat: 4, nbformat_minor: 5 }),
    ]),
  );

/** Opens the page and gives it a folder, as pressing the box does. */
async function sorted(page: Page, dir: string) {
  await page.goto(START_FROM_FOLDER);
  await expect(h1(page, "Start from a folder")).toBeVisible();
  await page.locator("#folder-files[webkitdirectory]").setInputFiles(dir);
  await expect(page.locator('[data-screen="projects"]')).toBeVisible();
}

type Sent = { text: string; buildId: string; from: string; signals: object } & Record<string, unknown>;
const sentBy = (route: Route) => route.request().postDataJSON() as Sent;
const refuse = (route: Route, status: number, why: string, error = "") => route.fulfill({ status, json: { error, why } });
/** Watches what is asked of the draft route, and lets it through unless `answer` takes it. */
async function drafting(page: Page, answer: (route: Route, sent: Sent, nth: number) => Promise<unknown> | undefined = () => undefined): Promise<Sent[]> {
  const sent: Sent[] = [];
  await page.route(API, async (route) => {
    const body = sentBy(route);
    sent.push(body);
    await (answer(route, body, sent.length) ?? route.continue());
  });
  return sent;
}
const projects = async (page: Page) => ((await (await page.request.get("/api/account/export")).json()) as { exhbts: { id: string; status: string; doc: ExhbtDoc }[] }).exhbts;
const events = async (page: Page, name: string) => ((await (await page.request.get(`/dev/measure?events=${name}`)).json()) as { events: { props: Record<string, unknown> }[] }).events;
/** Whether the browser would ask before leaving. */
const asksToLeave = (page: Page) => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));

async function axe(page: Page) {
  // A page pressed through to is on screen a moment before its title is.
  await expect(page).toHaveTitle(/Exhbt/i);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("the whole road", () => {
  test("choose, untick one, draft three, one at a time, and only what the page said", async ({ page }, info) => {
    await page.request.get("/dev/portfolio-kind?kind=page");
    await someone(page);
    const asked: { url: string; said: string }[] = [];
    const uploads: { name: string; exhbtId?: string }[] = [];
    page.on("request", (r) => {
      asked.push({ url: r.url(), said: `${r.url()} ${JSON.stringify(r.headers())} ${r.postData() ?? ""}` });
      if (r.url().endsWith("/api/files/upload-url")) uploads.push(r.postDataJSON() as { name: string; exhbtId?: string });
    });
    let release = () => {};
    const sent = await drafting(page, (route, _, nth) => (nth === 1 ? new Promise<void>((go) => (release = go)).then(() => route.continue()) : undefined));
    const dir = picture(info);
    await page.goto(START_FROM_FOLDER);
    await expect(page.getByText("nothing leaves this device until you press Draft.")).toBeVisible();
    await page.waitForLoadState("networkidle");
    asked.length = 0;

    await page.locator("#folder-files").setInputFiles(dir);
    await expect(h1(page, "4 projects in 24 files")).toBeFocused();
    expect((await page.locator("[data-pile]").evaluateAll((all) => all.map((p) => p.getAttribute("data-pile")))).sort()).toEqual([...PICTURE].sort());
    await expect(pile(page, "Small planets").getByRole("button", { name: "5 versions, newest on top, Small planets" })).toBeVisible();
    await expect(pile(page, "Power demand").getByRole("checkbox")).toHaveAccessibleDescription("Sends demand-forecast.ipynb and the headings of hourly_demand.csv");
    await expect(page.getByText("Left out: 13 files, mostly lecture slides and published papers.")).toBeVisible();
    for (const name of PICTURE) await expect(pile(page, name).getByRole("checkbox")).toBeChecked();
    await pile(page, "Galaxy distances").getByRole("checkbox").click();
    await expect(page.getByText("Then we send these 3 projects to our AI and keep them with your drafts.")).toBeVisible();
    // Not ticked, so what it would send isn't said.
    await expect(pile(page, "Galaxy distances").locator(".pile-sends")).toBeHidden();
    await expect(pile(page, "Galaxy distances").getByRole("checkbox")).toHaveAccessibleDescription("");

    // Nothing has left the device: no request but the page's own code, and none that names a file or says how many.
    // (A blob: address is the browser's own copy of something on the page. Safari's engine lists those too.)
    const ours = asked.filter((r) => !r.url.startsWith("blob:") && !/\/_next\/|\/__nextjs|\/api\/pv$/.test(new URL(r.url).pathname));
    expect(ours.map((r) => r.url)).toEqual([]);
    for (const { said } of asked) expect(said).not.toMatch(/small-planets|demand-forecast|hourly_demand|Handover|PHYS3071|redshift|Lecture|\b24\b files/i);
    expect(await asksToLeave(page)).toBe(false);

    const order = (await page.locator("[data-pile]").evaluateAll((all) => all.map((p) => p.getAttribute("data-pile")!))).filter((n) => n !== "Galaxy distances");
    await press(page, "Draft 3 projects");
    await expect(h1(page, "Drafting 3 projects")).toBeFocused();
    // The first is held back: the others are neither read nor sent, and nothing is stored.
    await expect.poll(() => sent.length).toBe(1);
    await expect(row(page, order[0]!)).toContainText("Writing");
    await expect(row(page, order[1]!)).toContainText("Waiting");
    await page.waitForTimeout(500);
    expect([sent.length, uploads.length]).toEqual([1, 0]);
    expect(await asksToLeave(page)).toBe(true);
    release();

    await expect(h1(page, "3 drafts are on your exhbt")).toBeVisible({ timeout: 90_000 });
    expect(await asksToLeave(page)).toBe(false);
    expect(sent).toHaveLength(3);
    // What each "Sends" line named is what went: never an older version, a row of data, a path, or anything unticked.
    const about = (name: string) => sent[order.indexOf(name)]!;
    const filesIn = (s: Sent) => [...s.text.matchAll(/^File: (.+)$/gm)].map((m) => m[1]);
    expect(filesIn(about("Small planets"))).toEqual(["small-planets-final.pdf"]);
    expect(filesIn(about("Power demand"))).toEqual(["demand-forecast.ipynb", "hourly_demand.csv"]);
    expect(filesIn(about("Volunteer rota"))[0]).toBe("Handover notes.docx");
    expect(filesIn(about("Volunteer rota")).slice(1).sort()).toEqual(["rota-feedback.csv", "rota.xlsx"]);
    expect(about("Power demand").text).toMatch(/\d+ rows, 3 columns: time, demand_mw, temperature_c/);
    const aRow = readFileSync(path.join(dir, "Power demand/hourly_demand.csv"), "utf8").split("\n")[1]!.trim();
    for (const s of sent) {
      expect(s.from).toBe("folder");
      expect(Object.keys(s).sort()).toEqual(["buildId", "from", "signals", "text"]);
      expect(JSON.stringify(s)).not.toMatch(/tidy|Small planets\/|draft1|draft2|v3|redshift|PHYS3071/);
      expect(s.text).not.toContain(aRow);
    }

    // Each write-up was stored with its own project, and is on it.
    const made = await projects(page);
    expect(made).toHaveLength(3);
    expect(made.map((m) => m.status)).toEqual(["draft", "draft", "draft"]);
    const kept = uploads.filter((u) => !/^figure/i.test(u.name));
    expect(kept.map((u) => u.name).sort()).toEqual(["Handover notes.docx", "small-planets-final.pdf"].sort());
    for (const u of uploads) expect(made.map((m) => m.id)).toContain(u.exhbtId);
    expect((await events(page, "exhbt_drafted")).map((e) => e.props.from)).toEqual(["folder", "folder", "folder"]);

    // The steps a person taps are theirs, on the project as it is stored.
    const cards = row(page, order[0]!).getByRole("group", { name: `Your steps in ${order[0]}` }).getByRole("button");
    await cards.nth(1).click();
    await expect(cards.nth(1)).toHaveAttribute("aria-pressed", "true");
    const first = page.getByRole("link", { name: "See your drafts" });
    const id = new URL((await first.getAttribute("href"))!, "http://x").searchParams.get("at")!;
    await expect
      .poll(async () => JSON.stringify(((await (await page.request.post("/dev/folder", { data: { doc: id } })).json()) as { doc: ExhbtDoc }).doc))
      .toContain('"mine":true');

    await first.click();
    await expect(page).toHaveURL(/\/portfolio/);
    await expect(page.locator(`[data-card="${id}"], [data-tile="${id}"]`).first()).toBeVisible({ timeout: 60_000 });

    // The same folder again: what is on their exhbt already starts unticked and says so. There is one place left for two.
    await sorted(page, dir);
    for (const name of ["Small planets", "Volunteer rota"]) await expect(pile(page, name).getByRole("checkbox")).toHaveAccessibleDescription(/Already on your exhbt\.$/);
    await expect(page.getByText("Pick 1 to draft.", { exact: true })).toBeVisible();
    for (const box of await page.locator("[data-pile]").getByRole("checkbox").all()) await expect(box).not.toBeChecked();
  });
});

test.describe("when a draft doesn't come", () => {
  /** Four projects with nothing to look for a figure in, on their way. */
  async function four(page: Page, info: TestInfo, n = 4) {
    await sorted(page, folder(info, notebooks(n)));
    const order = await page.locator("[data-pile]").evaluateAll((all) => all.map((p) => p.getAttribute("data-pile")!));
    await press(page, `Draft ${n} projects`);
    return order;
  }

  test("one fails: its row says so, the rest go on, and trying again sends that one alone", async ({ page }, info) => {
    await someone(page);
    let picks = 0;
    await page.route("**/api/exhbts/figure-pick", (route) => ((picks += 1), route.continue()));
    let failing = true;
    // The one with a figure to look for, so that a second look would show.
    const sent = await drafting(page, (route, s) => (failing && s.text.includes("small-planets-final.pdf") ? new Promise((r) => setTimeout(r, 1500)).then(() => refuse(route, 503, "ai", "no")) : undefined));
    await sorted(page, picture(info));
    await press(page, "Draft 4 projects");
    await expect(h1(page, "3 drafts are on your exhbt")).toBeVisible({ timeout: 90_000 });
    await expect(row(page, "Small planets")).toContainText("Couldn’t draft");
    await expect(row(page, "Small planets")).toContainText("We couldn’t write this one up. It hasn’t used a draft.");
    expect(sent).toHaveLength(4);
    const [first, before] = [sent.find((s) => s.text.includes("small-planets-final.pdf"))!, picks];
    // Nothing of a draft that failed was stored.
    expect((await projects(page)).length).toBe(3);
    failing = false;
    await press(page, "Try again");
    await expect(h1(page, "4 drafts are on your exhbt")).toBeVisible({ timeout: 60_000 });
    expect(sent).toHaveLength(5);
    expect([sent[4]!.buildId, sent[4]!.text]).toEqual([first.buildId, first.text]);
    expect(picks).toBe(before);
    await expect(page.getByRole("button", { name: /Try again|Draft the rest/ })).toHaveCount(0);
  });

  test("two fail in a row: it stops, and offers the rest", async ({ page }, info) => {
    await someone(page);
    const sent = await drafting(page, (route) => refuse(route, 503, "ai"));
    const order = await four(page, info);
    await expect(h1(page, "We couldn’t draft these")).toBeVisible();
    expect(sent).toHaveLength(2);
    await expect(row(page, order[1]!)).toContainText("Couldn’t draft");
    for (const name of order.slice(2)) await expect(row(page, name)).toContainText("Not drafted");
    await expect(page.getByRole("button", { name: "Draft the rest" })).toBeVisible();
    await expect(page.getByRole("link", { name: /See your draft/ })).toHaveCount(0);
  });

  test("a plan limit stops it with the offer to upgrade, and the day's limit on failures without one", async ({ page }, info) => {
    await someone(page);
    let answer = (route: Route) => route.fulfill({ status: 403, json: { error: "That's every draft on your plan.", why: "used", upgradeTo: "max" } });
    const sent = await drafting(page, (route, _, nth) => (nth === 1 ? undefined : answer(route)));
    const order = await four(page, info);
    await expect(h1(page, "1 draft is on your exhbt")).toBeVisible();
    await expect(page.getByTestId("upgrade-prompt")).toContainText("That's every draft on your plan.");
    expect(sent).toHaveLength(2);
    for (const name of order.slice(1)) await expect(row(page, name)).toContainText("Not drafted");
    await expect(page.getByRole("button", { name: /Try again|Draft the rest/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "See your draft" })).toBeVisible();

    answer = (route) => refuse(route, 429, "failures", "Drafting has failed a few times today. Try again tomorrow.");
    await sorted(page, folder(info, notebooks(3, 4)));
    await press(page, "Draft 3 projects");
    await expect(page.getByRole("alert").filter({ hasText: "Drafting has failed a few times today. Try again tomorrow." })).toBeVisible();
    await expect(page.getByTestId("upgrade-prompt")).toHaveCount(0);

    // Signed out half-way: the way back in, and what to do then.
    answer = (route) => refuse(route, 401, "session");
    await sorted(page, folder(info, notebooks(2, 8)));
    await press(page, "Draft 2 projects");
    await expect(page.getByRole("alert").filter({ hasText: "You’ve been signed out. Sign in, then choose the folder again." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", `/login?next=${encodeURIComponent(START_FROM_FOLDER)}`);
  });

  test("an answer that was lost is asked for again, and finds the same project", async ({ page }, info) => {
    await page.clock.install();
    await someone(page);
    const sent = await drafting(page, (route, _, nth) => (nth === 1 ? route.fetch().then(() => route.abort()) : undefined));
    const [name] = await four(page, info, 2);
    await expect(row(page, name!)).toContainText("Reconnecting");
    expect(await projects(page)).toHaveLength(1);
    await page.clock.fastForward(18_500);
    await expect(h1(page, "2 drafts are on your exhbt")).toBeVisible({ timeout: 60_000 });
    expect(sent.map((s) => s.buildId === sent[0]!.buildId)).toEqual([true, true, false]);
    expect(await projects(page)).toHaveLength(2);
    expect(await events(page, "exhbt_drafted")).toHaveLength(2);
  });

  test("another draft of theirs is waited out, and then said", async ({ page }, info) => {
    await page.clock.install();
    await someone(page);
    let busy = true;
    const sent = await drafting(page, (route) => (busy ? refuse(route, 409, "running") : undefined));
    const [name] = await four(page, info, 2);
    await expect.poll(() => sent.length).toBe(1);
    await expect(row(page, name!)).toContainText("Waiting");
    for (let n = 2; n < 30 && !(await page.getByRole("alert").filter({ hasText: "You started another draft" }).count()); n++) {
      await page.clock.fastForward(18_500);
      await page.waitForTimeout(150);
    }
    await expect(page.getByRole("alert").filter({ hasText: "You started another draft in the last few minutes. Let it finish, then try again." })).toBeVisible();
    // Three minutes of asking: the place a cut-off request holds has been let go by then.
    expect(sent.length).toBeGreaterThanOrEqual(10);
    expect(new Set(sent.map((s) => s.buildId)).size).toBe(1);
    busy = false;
    await press(page, "Draft the rest");
    await expect(h1(page, "2 drafts are on your exhbt")).toBeVisible({ timeout: 60_000 });
  });

  test("offline, it waits and goes on by itself", async ({ page, context }, info) => {
    await someone(page);
    await sorted(page, folder(info, notebooks(2)));
    await context.setOffline(true);
    // The test's Safari engine cuts the connection and never tells the page, which a real browser does. So it is told here.
    await page.evaluate(() => {
      if (!navigator.onLine) return;
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
      window.dispatchEvent(new Event("offline"));
    });
    await press(page, "Draft 2 projects");
    await expect(page.getByRole("alert").filter({ hasText: "You’re offline. We’ll carry on when you’re back." })).toBeVisible();
    await context.setOffline(false);
    await page.evaluate(() => {
      if (navigator.onLine) return;
      delete (navigator as { onLine?: boolean }).onLine;
      window.dispatchEvent(new Event("online"));
    });
    await expect(h1(page, "2 drafts are on your exhbt")).toBeVisible({ timeout: 60_000 });
  });

  test("a link pressed while a draft is being written asks first, and a stay keeps the draft", async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await someone(page);
    let release = () => {};
    await drafting(page, (route, _, nth) => (nth === 2 ? new Promise<void>((go) => (release = go)).then(() => route.continue()) : undefined));
    const order = await four(page, info, 3);
    const top = (name: string) => row(page, name).evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
    const before = await top(order[2]!);
    // The first draft is in, and the rows under it are where they were.
    await expect(page.getByRole("button", { name: `Your steps in ${order[0]}` })).toBeVisible({ timeout: 60_000 });
    expect(Math.abs((await top(order[2]!)) - before)).toBeLessThanOrEqual(40);
    await expect(row(page, order[1]!)).toContainText("Writing");
    const asked: string[] = [];
    page.on("dialog", (d) => {
      asked.push(d.type());
      void d.dismiss();
    });
    // The browser only asks somebody who has pressed something on the page.
    await page.getByRole("button", { name: `Your steps in ${order[0]}` }).click();
    const home = page.getByRole("banner").getByRole("link", { name: "Exhbt home" });
    await home.click();
    await expect.poll(() => asked).toEqual(["beforeunload"]);
    await expect(h1(page, "Drafting 3 projects")).toBeVisible();
    release();
    await expect(h1(page, "3 drafts are on your exhbt")).toBeVisible({ timeout: 60_000 });
    // Done, so the link just goes.
    await home.click();
    await expect(h1(page, "3 drafts are on your exhbt")).toHaveCount(0);
    expect(asked).toHaveLength(1);
  });

  test("Stop after this one finishes that one and starts no other", async ({ page }, info) => {
    await someone(page);
    let release = () => {};
    const sent = await drafting(page, (route) => new Promise<void>((go) => (release = go)).then(() => route.continue()));
    const order = await four(page, info, 3);
    await expect.poll(() => sent.length).toBe(1);
    await page.getByRole("button", { name: "Stop after this one" }).focus();
    await page.keyboard.press("Enter");
    for (const name of order.slice(1)) await expect(row(page, name)).toContainText("Not drafted");
    await expect(h1(page, "Drafting 3 projects")).toBeFocused();
    release();
    await expect(h1(page, "1 draft is on your exhbt")).toBeVisible({ timeout: 60_000 });
    expect(sent).toHaveLength(1);
    await expect(page.getByRole("button", { name: "Draft the rest" })).toBeVisible();
  });
});

test.describe("choosing", () => {
  test("which start ticked, and what pressing Draft says when that isn't right", async ({ page }, info) => {
    await someone(page);
    const room = ENTITLEMENTS.premium.exhbts;
    // More than there is room for: none is ticked for them.
    await sorted(page, folder(info, notebooks(room + 1)));
    await expect(page.getByText(`Pick up to ${room} to draft.`, { exact: true })).toBeVisible();
    await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
    await press(page, "Draft");
    await expect(page.getByRole("alert").filter({ hasText: "Pick at least one project." })).toBeVisible();
    for (const box of await page.locator("[data-pile]").getByRole("checkbox").all()) await box.click();
    await expect(page.getByText("Pick at least one project.")).toHaveCount(0);
    await press(page, `Draft ${room + 1} projects`);
    await expect(page.getByRole("alert").filter({ hasText: `Your plan has room for ${room} more. Untick 1 first.` })).toBeVisible();

    // Over twelve: the likeliest first, and the rest behind a button.
    await page.request.get("/dev/plan?plan=max&next=/account");
    await sorted(page, folder(info, notebooks(14)));
    await expect(h1(page, "14 projects in 14 files")).toBeVisible();
    await expect(page.getByText("Most likely first")).toBeVisible();
    await expect(page.locator("[data-pile]")).toHaveCount(12);
    await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
    await press(page, "Show all 14");
    await expect(page.locator("[data-pile]")).toHaveCount(14);
  });

  test("on Free: one at a time, said before a folder is chosen, and nothing to choose once the plan is full", async ({ page }, info) => {
    await someone(page, { plan: "free" });
    await page.goto(ADD_EXHBT);
    await expect(page.locator('[data-way="folder"]')).toContainText("You can draft 1 now.");
    await sorted(page, folder(info, notebooks(2)));
    await expect(page.getByText("Pick 1 to draft.", { exact: true })).toBeVisible();
    await pile(page, "Bees").getByRole("checkbox").click();
    await expect(page.getByText("Then we send Bees to our AI and keep it with your draft.")).toBeVisible();
    await press(page, "Draft 1 project");
    await expect(h1(page, "1 draft is on your exhbt")).toBeVisible({ timeout: 60_000 });
    await page.goto(START_FROM_FOLDER);
    await expect(page.getByTestId("upgrade-prompt")).toBeVisible();
    await expect(page.locator("#folder-files")).toHaveCount(0);
  });

  test("no AI draft left: the server's reason and no box. Drafts from the last hour are said", async ({ page }) => {
    await someone(page);
    const tag = uniqueEmail("seed");
    const drafted = (n: number, hoursAgo: number) => page.request.post("/dev/events", { data: { tag, events: Array.from({ length: n }, () => ({ name: "exhbt_drafted", mine: true, hoursAgo })) } });
    await drafted(2, 0);
    await page.goto(START_FROM_FOLDER);
    await expect(page.getByText("You made 2 drafts in the last hour.")).toBeVisible();
    await expect(page.getByRole("link", { name: "See your drafts" })).toBeVisible();
    await drafted(ENTITLEMENTS.premium.draftsPer30Days, 30);
    await page.goto(START_FROM_FOLDER);
    await expect(h1(page, "Start from a folder")).toBeVisible();
    await expect(page.getByTestId("upgrade-prompt")).toBeVisible();
    await expect(page.locator("#folder-files")).toHaveCount(0);
    await page.goto(ADD_EXHBT);
    await expect(page.locator('[data-way="draft"]')).toBeVisible();
    await expect(page.locator('[data-way="folder"]')).toHaveCount(0);
  });

  test("files are moved, left out, joined and put on top, and the focus stays with them", async ({ page }, info) => {
    await someone(page);
    await sorted(page, picture(info));
    const menu = async (of: string, item: string) => {
      await page.getByRole("button", { name: `More for ${of}`, exact: true }).click();
      await page.getByRole("menuitem", { name: item, exact: true }).click();
    };
    const said = page.locator(".folder > [role=status]");
    await page.getByRole("button", { name: "2 files, Power demand" }).click();
    await expect(pile(page, "Power demand")).toContainText("Headings only");
    await menu("hourly_demand.csv", "Move to Galaxy distances");
    await expect(said).toHaveText("hourly_demand.csv moved to Galaxy distances.");
    await expect(page.getByRole("button", { name: "More for demand-forecast.ipynb" })).toBeFocused();
    await expect(pile(page, "Galaxy distances")).toContainText("Sends redshift-notebook.ipynb and the headings of hourly_demand.csv");
    // The last file goes, and the project with it: the focus goes to what was left out.
    await menu("demand-forecast.ipynb", "Leave it out");
    await expect(pile(page, "Power demand")).toHaveCount(0);
    await expect(page.locator("[data-left-out]")).toBeFocused();
    await expect(page.locator("[data-left-out]")).toContainText("Left out: 14 files");

    await page.getByRole("button", { name: "5 versions, newest on top, Small planets" }).click();
    await expect(pile(page, "Small planets").getByText("Not sent")).toHaveCount(4);
    await menu("small-planets-v3.docx", "Put on top");
    await expect(pile(page, "Small planets")).toContainText("Sends small-planets-v3.docx");
    await expect(page.getByRole("button", { name: "5 versions, Small planets" })).toBeVisible();
    await menu("Volunteer rota", "Join with Small planets");
    await expect(page.getByRole("button", { name: "8 files, Small planets" })).toBeFocused();
    await expect(h1(page, "2 projects in 24 files")).toBeVisible();

    // What was left out can be put back.
    await page.locator("[data-left-out]").click();
    await menu("PHYS3071 Lecture 1.pdf", "Make it a project");
    await expect(h1(page, "3 projects in 24 files")).toBeVisible();
  });

  test("files that can't be read each say why, and with no project found they go to the one-file form", async ({ page }, info) => {
    await someone(page);
    const pdf = (more = "") => `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 99 99]/Contents 4 0 R>>endobj\n4 0 obj<</Length 12>>stream\n0 0 9 9 re f\nendstream endobj\ntrailer<</Root 1 0 R${more}>>\n%%EOF`;
    const lock = `/Encrypt<</Filter/Standard/V 1/R 2/P -44/O<${"ab".repeat(32)}>/U<${"cd".repeat(32)}>>>/ID[<00><00>]`;
    await sorted(page, folder(info, { "scanned.pdf": pdf(), "locked.pdf": pdf(lock), "empty.docx": "", "Plan.pages": "x", "Notes.gdoc": "{}", "room.blend": "x", "old.zip": "x" }));
    await expect(h1(page, "No projects found in 7 files")).toBeVisible();
    const why = (name: string) => page.locator(".file-row").filter({ hasText: name });
    for (const [name, said] of [
      ["scanned.pdf", "A scan, so there are no words to read. Add it on its own."],
      ["locked.pdf", "Locked with a password."],
      ["empty.docx", "This file is empty."],
      ["Plan.pages", "We can’t read .pages files yet. Export it as Word or PDF."],
      ["Notes.gdoc", "A Google Doc. Download it as Word first."],
      ["room.blend", "We can’t read .blend files."],
      ["old.zip", "A zip file. Unzip it, then choose the folder again."],
    ] as const) await expect(why(name)).toContainText(said);
    await axe(page);
    await expect(page.getByText("This sends it to us now. We’ll ask before our AI reads a photo or scan.")).toBeVisible();
    await press(page, "Add 1 file as a project");
    await expect(h1(page, "Draft it from your files")).toBeVisible();
    await expect(page.locator("#file-list")).toContainText("scanned.pdf");
    await expect(page.getByRole("button", { name: "Read it for me" })).toBeVisible();
  });

  test("a folder that can't be sorted says so in the same place, and a drop works as the button does", async ({ page }, info) => {
    await someone(page);
    await page.goto(START_FROM_FOLDER);
    const box = page.locator("#folder-files[webkitdirectory]");
    await box.setInputFiles(folder(info, { "Projects.zip": "x" }));
    await expect(page.getByRole("alert").filter({ hasText: "Unzip Projects.zip, then choose the folder." })).toBeVisible();
    await axe(page);
    // Files dropped on the box: read once, whatever the box itself makes of them.
    const drop = await page.evaluateHandle((list) => {
      const d = new DataTransfer();
      for (const [name, body] of list) d.items.add(new File([body], name));
      return d;
    }, Object.entries(notebooks(2)).map(([name, body]) => [name.split("/")[1]!, body] as const));
    await page.locator(".folder-box .astryx-file-input").dispatchEvent("drop", { dataTransfer: drop });
    await expect(h1(page, /project.* in 2 files$/)).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Unzip" })).toHaveCount(0);
    // A press on "Choose files instead" opens the browser's window for files.
    await press(page, "Choose another folder");
    await expect(h1(page, "Start from a folder")).toBeFocused();
    const opened = page.waitForEvent("filechooser");
    await press(page, "Choose files instead");
    await opened;
    await expect(page.getByRole("button", { name: "Choose files", exact: true })).toBeAttached();
    await expect(page.locator("#folder-files[webkitdirectory]")).toHaveCount(0);
  });

  test("a folder chosen before the page's scripts have come isn't lost", async ({ page }, info) => {
    await someone(page);
    let release = () => {};
    const held = new Promise<void>((go) => (release = go));
    await page.route(/\/_next\/static\/.*\.js/, (route) => held.then(() => route.continue()).catch(() => undefined));
    await page.goto(START_FROM_FOLDER, { waitUntil: "commit" });
    await page.locator("#folder-files[webkitdirectory]").setInputFiles(picture(info));
    release();
    await expect(h1(page, "4 projects in 24 files")).toBeVisible();
  });

  test("with no worker, the same piles", async ({ page }, info) => {
    await page.addInitScript(() => delete (window as { Worker?: unknown }).Worker);
    await someone(page);
    await sorted(page, picture(info));
    await expect(h1(page, "4 projects in 24 files")).toBeVisible();
    await expect(page.getByRole("button", { name: "5 versions, newest on top, Small planets" })).toBeVisible();
  });

  test("a slow sort shows how far it has got, and can be left", async ({ page }, info) => {
    await someone(page);
    await page.goto(START_FROM_FOLDER);
    await expect(page.locator("#folder-files[webkitdirectory]")).toBeAttached();
    // The sort's own code is held back, so the screen stays.
    let release = () => {};
    const held = new Promise<void>((go) => (release = go));
    await page.route(/\/_next\/static\/.*(folder|worker|engine)/i, (route) => held.then(() => route.continue()).catch(() => undefined));
    await page.locator("#folder-files").setInputFiles(picture(info));
    await expect(h1(page, "Reading 24 files")).toBeFocused();
    await expect(page.getByText("0 of 24")).toBeVisible();
    await axe(page);
    await press(page, "Choose another folder");
    await expect(h1(page, "Start from a folder")).toBeFocused();
    release();
    await page.waitForTimeout(1000);
    await expect(h1(page, "Start from a folder")).toBeVisible();
  });
});

test.describe("the switch", () => {
  test("off: the chooser, with no row. Quiet: the page, and nothing links to it. Signed out: back here after signing in", async ({ page }) => {
    await someone(page, { set: "off" });
    await page.goto(START_FROM_FOLDER);
    await expect(h1(page, "Add a project to your exhbt")).toBeVisible();
    await expect(page.locator('[data-way="folder"]')).toHaveCount(0);
    await page.request.get("/dev/folder?set=quiet&next=/account");
    expect(await (await page.request.get("/api/health?only=folder")).json()).toEqual({ folder: "quiet" });
    await page.goto(ADD_EXHBT);
    await expect(page.locator('[data-way="draft"]')).toBeVisible();
    await expect(page.locator('[data-way="folder"]')).toHaveCount(0);
    await page.goto(START_FROM_FOLDER);
    await expect(h1(page, "Start from a folder")).toBeVisible();
    await expect(page).toHaveTitle(/^Start from a folder/);
    await page.context().clearCookies();
    await page.request.get("/dev/folder?set=quiet&next=/account");
    // Safari's engine calls a page that sends you on to another an interrupted one.
    await page.goto(START_FROM_FOLDER).catch((e) => expect(String(e)).toContain("interrupted by another navigation"));
    await expect(page).toHaveURL(new RegExp(`/login/new\\?next=${encodeURIComponent(START_FROM_FOLDER)}$`));
  });
});

test.describe("each screen", () => {
  /** Tab until the focus is on it. */
  async function tabTo(page: Page, to: Locator) {
    for (let i = 0; i < 60; i++) {
      if (await to.evaluate((el) => el === document.activeElement)) return;
      await page.keyboard.press("Tab");
    }
    throw new Error(`The keyboard never got to ${to}`);
  }

  test("on a laptop, by keyboard alone, with nothing for axe to find", async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await someone(page);
    let release = () => {};
    await drafting(page, (route, _, nth) => (nth === 2 ? new Promise<void>((go) => (release = go)).then(() => route.continue()) : undefined));
    await page.goto(ADD_EXHBT);
    await axe(page);
    const into = page.locator('[data-way="folder"]').getByRole("link", { name: "Choose a folder" });
    await tabTo(page, into);
    await page.keyboard.press("Enter");
    const box = page.getByRole("button", { name: "Choose a folder", exact: true });
    await expect(box).toBeAttached();
    await axe(page);
    await tabTo(page, box);
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("Enter");
    await (await chooser).setFiles(picture(info));
    await expect(h1(page, "4 projects in 24 files")).toBeFocused();
    await expect(page.locator(".folder > [role=status]")).toHaveText("4 projects in 24 files. 13 files left out.");
    await axe(page);

    await tabTo(page, pile(page, "Galaxy distances").getByRole("checkbox"));
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Draft 3 projects" })).toBeVisible();
    const files = page.getByRole("button", { name: "2 files, Power demand" });
    await tabTo(page, files);
    await page.keyboard.press("Enter");
    await expect(files).toHaveAttribute("aria-expanded", "true");
    await tabTo(page, page.getByRole("button", { name: "More for hourly_demand.csv" }));
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem").first()).toBeFocused();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "More for demand-forecast.ipynb" })).toBeFocused();
    await tabTo(page, page.locator("[data-left-out]"));
    await page.keyboard.press("Enter");
    await axe(page);
    await tabTo(page, page.getByRole("button", { name: "Draft 3 projects" }));
    await page.keyboard.press("Enter");
    const steps = page.getByRole("button", { name: /^Your steps in/ }).first();
    const cards = page.getByRole("group", { name: /^Your steps in/ }).first().getByRole("button");
    await expect(steps).toBeVisible({ timeout: 60_000 });
    await tabTo(page, steps);
    await page.keyboard.press("Enter");
    await expect(steps).toHaveAttribute("aria-expanded", "true");
    await axe(page);
    await tabTo(page, cards.first());
    await page.keyboard.press("Space");
    await expect(cards.first()).toHaveAttribute("aria-pressed", "true");
    release();
    await expect(h1(page, "3 drafts are on your exhbt")).toBeVisible({ timeout: 60_000 });
    // Someone tapping their steps is left where they are when the last draft comes in.
    await expect(cards.first()).toBeFocused();
    await expect(page.getByRole("group", { name: /^Your steps in/ })).toHaveCount(1);
    await axe(page);
    expect(await sideways(page)).toBe(0);
  });

  test("on a phone: files to begin with, one column, and every control a finger can hit", async ({ browser, page }, info) => {
    await someone(page);
    const phone = { ...devices["Pixel 7"], defaultBrowserType: undefined };
    const context = await browser.newContext({ ...phone, viewport: { width: 390, height: 844 }, storageState: await page.context().storageState(), reducedMotion: "reduce" });
    const p = await context.newPage();
    const small = () =>
      p.locator(".folder").evaluate((el) =>
        [...el.querySelectorAll<HTMLElement>("button, a[data-astryx-button]")]
          .filter((b) => b.offsetWidth > 1 && b.getBoundingClientRect().height < 43.5)
          .map((b) => `${b.tagName} ${b.getAttribute("aria-label") ?? b.textContent} ${b.getBoundingClientRect().height}`),
      );
    await p.goto(ADD_EXHBT);
    await expect(p.locator('[data-way="folder"]').getByRole("heading", { name: "Start from your files" })).toBeVisible();
    await p.locator('[data-way="folder"]').getByRole("link", { name: "Choose files" }).click();
    await expect(h1(p, "Start from your files")).toBeVisible();
    await expect(p.getByText("Nothing leaves this device until you press Draft.")).toBeVisible();
    await expect(p.locator("#folder-files[webkitdirectory]")).toHaveCount(0);
    await axe(p);
    expect([await sideways(p), await small()]).toEqual([0, []]);
    const dir = picture(info);
    const all = (readdirSync(dir, { recursive: true }) as string[]).map((f) => path.join(dir, f)).filter((f) => statSync(f).isFile());
    await p.locator("#folder-files").setInputFiles(all);
    await expect(h1(p, /\d projects? in 24 files/)).toBeVisible();
    await expect(p.getByRole("button", { name: "Choose other files" })).toBeVisible();
    await axe(p);
    await p.locator("[data-count]").first().click();
    expect([await sideways(p), await small()]).toEqual([0, []]);
    // A project's tick takes a finger a little above its words too.
    const [tick, words] = [p.getByRole("checkbox").first(), (await p.locator("[data-pile] label").first().boundingBox())!];
    const was = await tick.isChecked();
    await p.touchscreen.tap(words.x + 20, words.y + words.height / 2 - 20);
    await expect(tick).toBeChecked({ checked: !was });
    await tick.tap();
    await expect(tick).toBeChecked({ checked: was });
    // With less motion asked for, a pile is the same pile, still.
    expect(await p.locator(".pile-sheet").evaluateAll((s) => s.map((x) => [getComputedStyle(x).animationName, getComputedStyle(x).transitionDuration]).filter(([a, t]) => a !== "none" || !/^0(\.0+1)?s|^1e-0?\d+s/.test(t!)))).toEqual([]);
    for (const box of (await p.getByRole("checkbox", { checked: true }).all()).slice(1).reverse()) await box.click();
    if (!(await p.getByRole("checkbox", { checked: true }).count())) await p.getByRole("checkbox").first().click();
    await p.getByRole("button", { name: "Draft 1 project" }).click();
    await expect(h1(p, "1 draft is on your exhbt")).toBeVisible({ timeout: 90_000 });
    await axe(p);
    expect([await sideways(p), await small()]).toEqual([0, []]);
    await context.close();
  });
});
