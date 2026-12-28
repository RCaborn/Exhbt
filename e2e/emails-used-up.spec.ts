import { expect, test, type Page } from "@playwright/test";
import { buildRoadmap, uniqueEmail, unlockProjects, waitForResult } from "./helpers";
import { answersWith, go, openOn, problem, ready, switchOn, uniqueLink } from "./start";

/*
 * The day's emails are used up (Resend sends so many a day and then refuses each one until the limit lifts). Whoever waits for an
 * email is told so, and what still works, and never to try again in a minute; and the founders see it on the board. An address
 * with "+used-up" in it stands in for the refusal (lib/email/refused.ts). Which refusals count, and the words with Google on, are
 * in e2e/email-refused.spec.ts.
 */
const usedUp = (tag: string) => uniqueEmail(tag).replace("+e2e@", "+used-up@");
const enc = encodeURIComponent;
const LINK = "We can’t send any more emails today. Nothing you made is lost, and you can still log in with a password if you have one.";

test("Email me a link says there are none left today, and that a password still works", async ({ page }) => {
  await page.goto("/login/link");
  await page.getByLabel("Email address").fill(usedUp("link"));
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.locator("#main").getByRole("alert").filter({ hasText: /\S/ }).first()).toContainText(LINK);
  await expect(page.locator("#main")).not.toContainText("minute");
});

test("a roadmap made before logging in is there when they come back another day, as the sentence says", async ({ page, browser, baseURL }) => {
  test.setTimeout(180_000);
  await buildRoadmap(page, { role: "Archivist" });
  await waitForResult(page);
  const path = new URL(page.url()).pathname, to = usedUp("another-day");
  await page.goto(`/login/link?next=${path}`);
  await page.getByLabel("Email address").fill(to);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.locator("#main")).toContainText(LINK);
  // Another day, on another device, with nothing in the address that says which roadmap it was.
  const later = await (await browser.newContext({ baseURL })).newPage();
  await later.goto(`/auth/dev?email=${enc(to)}&next=/roadmap`);
  await expect(later.locator(`a[href^="${path}"]`).first()).toBeVisible();
  await later.context().close();
});

test("at the end of the start the answers are kept, and the sentence says for how long", async ({ page, request, context }) => {
  test.setTimeout(120_000);
  await ready(request);
  await switchOn(context);
  await openOn(page, answersWith(uniqueLink("used")));
  const to = usedUp("start");
  await page.locator("#start-email").fill(to);
  await go(page).click();
  await expect(problem(page)).toHaveText("We can’t send any more emails today. Your answers stay in this browser for 7 days, so you can come back and finish.");
  await expect(page.locator("#start-email")).toHaveValue(to);
});

test("a teammate's invite is saved, and no minute is promised", async ({ page }) => {
  const username = `used${Date.now().toString(36)}`;
  await page.request.get(`/dev/portfolio?username=${username}&plan=premium&count=1`, { maxRedirects: 0 });
  await page.goto(`/auth/dev?email=${enc(`${username}@example.com`)}&next=/exhbts`);
  const href = await page.locator('a[href*="/exhbts/"][href*="/edit"]').first().getAttribute("href");
  await page.goto(`/exhbts/${href!.match(/[0-9a-f-]{36}/)![0]}/team`);
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  const to = usedUp("mate");
  await page.getByLabel("Their email address").fill(to);
  await page.getByLabel(/What they did/).fill("Coding");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.locator("#main")).toContainText("The invite is saved, but we can’t send any more emails today. Press Resend another day.");
  await page.reload();
  await expect(page.locator("#main")).toContainText(to);
  // And the same for the Resend it tells of.
  await page.getByRole("button", { name: /^Resend/ }).click();
  await expect(page.locator("[data-said]")).toHaveText("The invite is saved, but we can’t send any more emails today. Press Resend another day.");
});

test("a roadmap whose email was refused never says it was sent", async ({ page }) => {
  test.setTimeout(180_000);
  await buildRoadmap(page);
  await waitForResult(page);
  const path = new URL(page.url()).pathname;
  await unlockProjects(page, { email: usedUp("map") });
  await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
  await page.goto(`${path}?view=next`);
  await expect(page.getByText("This roadmap is saved in this browser")).toBeVisible();
  await expect(page.getByText("We’ve emailed a copy")).toHaveCount(0);
});

test("the board says that the day's emails are used up, and when, with nobody's address", async ({ page }) => {
  const to = usedUp("board");
  const ask = async (p: Page) => {
    await p.goto("/login/link");
    await p.getByLabel("Email address").fill(to);
    await p.getByRole("button", { name: "Email me a link" }).click();
    await expect(p.locator("#main")).toContainText(LINK);
  };
  await ask(page);
  await page.goto(`/auth/dev?email=${enc(uniqueEmail("board-used"))}&next=${enc(`/dev/admin?role=admin&next=${enc("/admin?range=all")}`)}`);
  await expect(page.getByText(/(1 email wasn’t sent,|\d+ emails weren’t sent, the last) at \d\d:\d\d on \d+ \w+/)).toBeVisible();
  await expect(page.getByText("We had used up the day’s emails at Resend. Until we can send again, nobody gets a log-in link or an invite.")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(to);
});
