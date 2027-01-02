import AxeBuilder from "./axe";
import { expect, test, type Browser, type Page } from "@playwright/test";
import Stripe from "stripe";
import { uniqueEmail, warm } from "./helpers";
import { connection, go, ready, switchOn } from "./start";

/**
 * The admin board (decision 0061) in a browser: what somebody does on the site is what it then says, and nobody but an admin
 * gets it. The store is shared by the whole run, so numbers are read before and after and compared. The sums and the
 * sentences themselves are in e2e/board-rules.spec.ts.
 */
const enc = encodeURIComponent;
async function admin(page: Page, next = "/admin?range=all") {
  const email = uniqueEmail("board");
  await page.goto(`/auth/dev?email=${enc(email)}&next=${enc(`/dev/admin?role=admin&next=${enc(next)}`)}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  return email;
}
const num = (s: string | null | undefined) => Number((s ?? "").replace(/,/g, "") || 0);
const WAY = "How many got to each step, and how many stopped there";

/** What the board's own tables say now. */
async function board(page: Page) {
  await page.goto("/admin?range=all");
  const rows = await page.getByRole("table", { name: WAY }).getByRole("row").evaluateAll((rs) => rs.slice(1).map((r) => [...(r as HTMLTableRowElement).cells].map((c) => c.textContent ?? "")));
  const more = page.getByRole("button", { name: /^Show all \d+$/ });
  if (await more.count()) await more.click();
  const pages = await page.locator(".board-page").evaluateAll((bs) => bs.map((b) => [b.querySelector("span")!.textContent!, b.querySelector("b")!.firstChild!.textContent!]));
  return {
    step: (name: string) => {
      const row = rows.find(([n]) => n === name);
      return { got: num(row?.[1]), stopped: num(row?.[2]) };
    },
    views: (name: string) => num(pages.find(([n]) => n === name)?.[1]),
  };
}
/** Where a page's views came from and went, as its picture's own table says it. */
async function around(page: Page, name: string) {
  await page.locator(".board-page").filter({ has: page.locator("span", { hasText: new RegExp(`^${name.replace(/[?]/g, "\\?")}$`) }) }).first().click();
  const cells = await page.locator(".board-flow table tbody tr").evaluateAll((rs) => rs.map((r) => [...(r as HTMLTableRowElement).cells].map((c) => c.textContent ?? "")));
  const side = (from: 0 | 2) => (who: string) => num(cells.find((c) => c[from] === who)?.[from + 1]);
  return { from: side(0), to: side(2) };
}

async function visitor(browser: Browser, info: Parameters<typeof connection>[0]) {
  const context = await browser.newContext({ extraHTTPHeaders: connection(info) });
  await switchOn(context);
  // The one-page editor, as the live site has it: with it the buttons on the public pages lead to the start.
  await context.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 });
  const page = await context.newPage();
  let sent = 0;
  page.on("requestfinished", (r) => void (new URL(r.url()).pathname === "/api/pv" && (sent += 1)));
  return { page, context, sent: (n: number) => expect.poll(() => sent, { timeout: 60_000 }).toBe(n) };
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await ready(request);
  await warm(request, ["/", "/pricing", "/demo", "/admin", "/admin/numbers", "/admin/accounts", "/dev/admin", "/api/pv", "/dev/events?pages=2999"]);
});

test("nobody but an admin gets the board or the numbers", async ({ page }) => {
  const shut = async () => {
    for (const path of ["/admin", "/admin?range=today", "/admin/numbers", "/admin/accounts?show=waiting"]) {
      expect((await page.goto(path))?.status(), path).toBe(404);
      await expect(page.locator(".board, [data-stat]")).toHaveCount(0);
      await expect(page.getByText("Needs a look")).toHaveCount(0);
    }
  };
  await shut();
  await page.goto(`/auth/dev?email=${enc(uniqueEmail("board-user"))}&next=${enc("/account")}`);
  await shut();
});

test("Home, Pricing, the start and away: the board says exactly that", async ({ page, browser }, info) => {
  test.setTimeout(240_000);
  await admin(page);
  const before = await board(page);
  const pricingBefore = before.views("Pricing") ? await around(page, "Pricing") : null;
  const exampleBefore = before.views("The example") ? await around(page, "The example") : null;

  // One goes from Home to Pricing and starts, answers the first question and leaves at the second.
  const one = await visitor(browser, info);
  await one.page.goto("/");
  await one.sent(1);
  await one.page.getByRole("navigation").getByRole("link", { name: "Pricing", exact: true }).first().click();
  await expect(one.page).toHaveURL(/\/pricing$/);
  await one.sent(2);
  await one.page.locator("main").getByRole("link", { name: "Build your exhbt", exact: true }).first().click();
  await expect(one.page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
  await one.sent(4);
  await one.page.locator("#start-name").fill("Zebedee Quillfeather");
  await go(one.page).click();
  await expect(one.page).toHaveURL(/step=heading$/);
  await one.sent(5);
  await one.context.close();
  // Another opens the example and closes it.
  const two = await visitor(browser, info);
  await two.page.goto("/demo");
  await two.sent(1);
  await two.context.close();

  const after = await board(page);
  const more = (f: (b: typeof before) => number) => f(after) - f(before);
  expect(more((b) => b.step("Came to Exhbt").got)).toBe(2);
  expect(more((b) => b.step("Came to Exhbt").stopped)).toBe(1);
  expect(more((b) => b.step("Started an exhbt").got)).toBe(1);
  expect(more((b) => b.step("Started an exhbt").stopped)).toBe(0);
  expect(more((b) => b.step("Got to “Where you’re heading”").stopped)).toBe(1);
  for (const [name, n] of [["Home", 1], ["Pricing", 1], ["The start", 1], ["Start: where you’re heading", 1], ["The example", 1]] as const) expect(more((b) => b.views(name)), name).toBe(n);
  const pricing = await around(page, "Pricing");
  expect(pricing.from("Home") - (pricingBefore?.from("Home") ?? 0)).toBe(1);
  expect(pricing.to("The start") - (pricingBefore?.to("The start") ?? 0)).toBe(1);
  expect(pricing.to("Left Exhbt") - (pricingBefore?.to("Left Exhbt") ?? 0)).toBe(0);
  const example = await around(page, "The example");
  expect(example.from("From outside") - (exampleBefore?.from("From outside") ?? 0)).toBe(1);
  expect(example.to("Left Exhbt") - (exampleBefore?.to("Left Exhbt") ?? 0)).toBe(1);
  // Nothing typed at the start is anywhere on it.
  await expect(page.locator("body")).not.toContainText(/zebedee|quillfeather/i);
});

test("ranges, a page pressed by keyboard, the slider, and a link that opens on one page", async ({ page }) => {
  await admin(page, "/admin");
  const ranges = page.getByRole("navigation", { name: "Date range" });
  await expect(ranges.getByRole("link", { name: "7 days" })).toHaveAttribute("aria-current", "page");
  await ranges.getByRole("link", { name: "Today" }).click();
  await expect(page).toHaveURL(/range=today$/);
  await expect(ranges.getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");
  await page.goto("/admin?range=all");
  await expect(page.locator(".board-page").first()).toHaveAttribute("aria-pressed", "true");
  const second = page.locator(".board-page").nth(1);
  await second.focus();
  await page.keyboard.press("Enter");
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.board-page[aria-pressed="true"]')).toHaveCount(1);
  const name = (await second.locator("span").first().textContent())!;
  await expect(page.locator(".board-flow figcaption")).toContainText(name);
  // The choice stays through a page loaded again and another period.
  await expect(page).toHaveURL(/[?&]page=/);
  const chosen = page.locator('.board-page[aria-pressed="true"] > span').first();
  await page.reload();
  await expect(chosen).toHaveText(name);
  await ranges.getByRole("link", { name: "7 days" }).click();
  await expect(page).toHaveURL(/\/admin\?page=[^&]+$/);
  await expect(chosen).toHaveText(name);
  await page.goto(`/admin?range=all&page=${enc("/demo")}#picture`);
  await expect(page.locator('.board-page[aria-pressed="true"]')).toContainText("The example");
  // Somebody started from Pricing in the test above, so there is a rate to work from.
  const slider = page.getByRole("slider", { name: /^Visits a week/ });
  await slider.focus();
  await page.keyboard.press("End");
  const many = await slider.getAttribute("aria-valuetext");
  await page.keyboard.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", /^1 visits? a week\. More than two years until/);
  expect(many).not.toContain("More than two years");
});

test("on a phone a press brings the picture up, on the page already chosen too, and a link to one page lands on its picture", async ({ page, request }) => {
  await admin(page);
  // Enough pages for a list that is longer than it first shows.
  const paths = ["/pricing", "/demo", "/universities", "/what-is-an-exhbt", "/how-to-read-an-exhbt", "/legal/terms", "/legal/privacy", "/legal/cookies", "/login", "/start", "/demo/galaxy-distances"];
  const events = paths.map((path) => ({ name: "page_view", props: { path, referrer: "", is_portfolio: false, from: "" } }));
  expect((await request.post("/dev/events", { data: { tag: `board${Date.now()}`, events } })).ok()).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  const picture = page.locator("#picture figcaption");
  const first = page.locator(".board-page").first();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  for (let i = 0; i < 2; i++) {
    await first.scrollIntoViewIfNeeded();
    await first.evaluate((e) => e.scrollIntoView({ block: "start" }));
    await first.click();
    await expect(picture).toBeInViewport();
    await page.evaluate(() => scrollTo(0, 0));
    await expect(picture).not.toBeInViewport();
  }
  await page.goto(`/admin?page=${enc("/legal/cookies")}#picture`);
  await expect(picture).toBeInViewport();
  await expect(picture).toContainText("Cookies");

  // By keyboard, "Show all" goes on to the first line it brought.
  await page.goto("/admin");
  const shown = await page.locator(".board-page").count();
  const all = page.getByRole("button", { name: /^Show all \d+$/ });
  await all.focus();
  await page.keyboard.press("Enter");
  await expect(all).toHaveCount(0);
  expect(await page.locator(".board-page").evaluateAll((bs) => bs.indexOf(document.activeElement as HTMLElement))).toBe(shown);
});

test("the top says how many things need a look, and the menu says which page is open", async ({ page }) => {
  await admin(page);
  expect((await page.request.post("/dev/board?waiting=1")).ok()).toBe(true);
  await page.goto("/admin");
  const items = await page.locator("[data-look]").count();
  const line = page.locator("header a[href='#look']");
  await expect(line).toHaveText(items === 1 ? /^(1 thing needs a look|Nobody can pay|Paying may not work|Stripe’s price .*|Anybody can open .*)$/ : new RegExp(`^(${items} things need|(Nobody can pay|Paying may not work|Stripe’s price .*|Anybody can open .*), and ${items - 1} more things? needs?) a look$`));
  await line.click();
  await expect(page.getByRole("heading", { name: "Needs a look" })).toBeInViewport();
  const menu = page.getByRole("navigation", { name: "Admin" });
  for (const [path, name] of [["/admin", "Board"], ["/admin/numbers", "All numbers"], ["/admin/accounts", "Accounts"], ["/admin/try", "Try what’s next"]] as const) {
    await page.goto(path);
    await expect(menu.locator("[aria-current]")).toHaveText([name]);
    await expect(menu.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
  }
});

test("somebody who left their work for later got their exhbt, and an admin trying the start is nobody", async ({ page, browser }) => {
  await admin(page);
  const before = (await board(page)).step("Gave an email, got their exhbt").got;
  const finish = async (p: Page) => expect((await p.request.post("/dev/events", { data: { tag: `board${Date.now()}`, events: [{ name: "build_done", props: { project: false }, mine: true }] } })).ok()).toBe(true);
  await finish(page);
  expect((await board(page)).step("Gave an email, got their exhbt").got).toBe(before);
  const context = await browser.newContext();
  const student = await context.newPage();
  const email = uniqueEmail("board-later");
  await student.goto(`/auth/dev?email=${enc(email)}&next=${enc("/account")}`);
  await finish(student);
  await context.close();
  expect((await board(page)).step("Gave an email, got their exhbt").got).toBe(before + 1);
  await page.goto(`/admin/accounts?q=${enc(email)}`);
  await expect(page.getByRole("row", { name: new RegExp(email.replace(/[+.]/g, "\\$&")) })).toContainText("Built their exhbt, no project in it");
});

test("who is waiting, on the board, in their own list and in words", async ({ page }) => {
  await admin(page);
  // Somebody whose project was drafted three days ago stands in for a wait: the store keeps a project's last save.
  const seeded = await page.request.post("/dev/board?waiting=1");
  expect(seeded.ok()).toBe(true);
  const { email } = (await seeded.json()) as { email: string };
  await page.goto("/admin");
  const item = page.locator('[data-look="waiting"]');
  await expect(item).toContainText(/waited over two days with a project drafted and nothing published/);
  await item.getByRole("link").click();
  await expect(page).toHaveURL(/\/admin\/accounts\?show=waiting$/);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("A project drafted over two days ago, and nothing published");
  await expect(page.getByRole("row", { name: new RegExp(email.replace(/[+.]/g, "\\$&")) })).toContainText("Drafted a project, not published");
  await page.getByRole("link", { name: "Show everyone" }).click();
  await expect(page).toHaveURL(/\/admin\/accounts$/);
});

test("somebody who pays for two plans, and a plan paid for after its account had gone, are there by Stripe's numbers alone", async ({ page, request }) => {
  const email = uniqueEmail("board-twice"), now = Math.floor(Date.now() / 1000);
  // As long as Stripe's own numbers are, for the widths below.
  const long = (kind: string) => `${kind}_1${crypto.randomUUID().replaceAll("-", "").slice(0, 23)}`;
  const [first, second, ended] = [long("cus"), long("cus"), long("sub")];
  const pays = async (customer: string) => {
    const sub = { id: long("sub"), object: "subscription", customer, status: "active", metadata: { user_id: `dev-${email}`, plan: "premium" }, items: { data: [{ price: { id: "price_test_premium" }, current_period_end: now + 300 * 86_400 }] } };
    const payload = JSON.stringify({ id: long("evt"), object: "event", type: "customer.subscription.updated", created: now, data: { object: sub } });
    const res = await request.post("/api/stripe/webhook", { data: payload, headers: { "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_test" }), "content-type": "application/json" } });
    expect(res.status()).toBe(200);
  };
  await admin(page, "/admin");
  const twice = page.locator('[data-look="two-plans"]');
  await pays(first);
  await page.goto("/admin");
  await expect(page.locator(".board")).not.toContainText(first);
  await pays(second);
  expect((await request.post("/dev/events", { data: { tag: `board${Date.now()}`, events: [{ name: "paid_without_account", props: { plan: "premium", subscription: ended } }] } })).ok()).toBe(true);
  await page.goto("/admin");
  await expect(twice).toContainText(/(1 person pays|\d+ people pay) for more than one plan/);
  await expect(twice).toContainText(`${first} and ${second}`);
  await expect(page.locator('[data-look="without-account"]')).toContainText(ended);
  await expect(page.locator("#look")).not.toContainText(email);
});

test("nothing runs off the side from 320 to 1440 or with the text at twice its size, and nothing fails axe", async ({ page }) => {
  test.setTimeout(120_000);
  await admin(page);
  for (const [width, size] of [[320, "100%"], [390, "100%"], [820, "100%"], [1440, "100%"], [320, "200%"], [1440, "200%"]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin?range=all");
    await page.addStyleTag({ content: `html{font-size:${size}!important}` });
    const out = await page.locator(".board").evaluate((b) => [...b.querySelectorAll("*")].filter((e) => !e.closest(".sr-only, svg") && e.getBoundingClientRect().width > 0 && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map((e) => `${e.className} ${e.textContent!.slice(0, 30)}`));
    expect(out, `${width} at ${size}`).toEqual([]);
    // Nor do the numbers under the starts chart run into each other.
    const scale = await page.locator(".board-axis .board-track > span").evaluateAll((ss) => ss.map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left, r.right]));
    expect(scale.length, `${width} at ${size}`).not.toBe(1);
    for (const [i, [left]] of scale.entries()) if (i) expect(left, `${width} at ${size}`).toBeGreaterThan(scale[i - 1]![1]!);
  }
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin?range=all");
    await expect(page).toHaveTitle(/./);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  }
});

test("views from before the counting began: it says since when, and leaves them out", async ({ page }) => {
  await admin(page);
  const old = { name: "page_view", hoursAgo: 24 * 400, props: { path: "/pricing", referrer: "", is_portfolio: false } };
  const { step } = await board(page);
  const came = step("Came to Exhbt").got;
  expect((await page.request.post("/dev/events", { data: { tag: `board${Date.now()}`, events: [old, old] } })).ok()).toBe(true);
  const after = await board(page);
  expect(after.step("Came to Exhbt").got).toBe(came);
  await expect(page.getByText(/^Counted since \d{1,2} [A-Z][a-z]+\. Views from before then don’t say where people went\.$/)).toBeVisible();
  // The week holds none of them, so it says nothing of the kind.
  await page.goto("/admin");
  await expect(page.getByText(/^Counted since/)).toHaveCount(0);
});
