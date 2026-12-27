import { expect, type Page, type Request } from "@playwright/test";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { openBankingDoc } from "../lib/exhbt/sample";
import { PAYMENTS_NOT_OPEN } from "../lib/payments";
import { ADD, startBlank } from "./add-exhbt";
import { allowEditOnly, boxes, canon, differences, docNow, freshName, openDoc, READY, readStored, seeAsVisitor, settle, typeIn, waitReady } from "./page-editor";

/*
 * The site as it is while nobody can pay (lib/stripe.ts paymentsOpen). The test server's Stripe settings are set, so
 * every other spec sees payments open; these close them for one browser with the development route /dev/payments,
 * as e2e/portfolio-switch.spec.ts sets the portfolio switch. The bodies here are shared: e2e/payments-closed.spec.ts
 * runs them at 1440 by 900, and e2e/editor-phone.spec.ts on the touch project (a Pixel 7).
 */

export { PAYMENTS_NOT_OPEN };

/**
 * Closes payments for this browser. The app's layout reads it when a page is loaded, so call this before the pages
 * the test looks at (a page.goto, or a sign-in that redirects, loads one).
 */
export async function closePayments(page: Page) {
  const res = await page.request.get("/dev/payments?state=closed", { maxRedirects: 0 });
  expect(res.status(), await res.text()).toBe(307);
  expect((await page.context().cookies()).find((c) => c.name === "exhbt-payments")?.value).toBe("closed");
}

/** Every link on the page that offers a price or a plan to buy: none may be there while payments are closed. */
export const priceLinks = (page: Page) => page.getByRole("link", { name: /^(Upgrade to|Choose (Premium|Max))/ });

const sheet = (page: Page) => page.locator('dialog[data-sheet="publish"]');

/**
 * The top bar's last button on Free while payments are closed: "Review", since nobody there can publish
 * (components/exhbt-editor/topbar/review-name.ts). Exact, or "Review and publish" would match it too.
 */
export const reviewButton = (page: Page) => page.getByRole("button", { name: "Review", exact: true });

/** Opens Free's publish step, by its name while payments are closed, and checks the old name is not drawn. */
async function openReview(page: Page) {
  await expect(page.getByRole("button", { name: "Review and publish" })).toHaveCount(0);
  await reviewButton(page).click();
}

/**
 * Free's publish step with payments closed: no price, no upgrade, no Publish; "Nothing to fix." above the heading
 * "Saved. Only you can see it.", that payments aren't open, and one button back to the list. With something to fix,
 * the paid sheet's own line and Show me, which goes to it, in the place of "Nothing to fix.". What the heading says is
 * true: the server has the exhbt as the editor has it.
 */
export async function freeEndingWhileClosed(page: Page) {
  await closePayments(page);
  const { id } = await openDoc(page, freshName("freeend"), openBankingDoc as ExhbtDoc, { plan: "free" });
  await openReview(page);
  const s = sheet(page);
  await expect(s).toBeVisible();

  const nothing = s.getByText("Nothing to fix.", { exact: true });
  await expect(nothing).toBeVisible();
  await expect(s.getByRole("heading", { level: 3, name: "Saved. Only you can see it." })).toBeVisible();
  const [nothingBox, savedBox] = await Promise.all([nothing.boundingBox(), s.getByRole("heading", { level: 3 }).boundingBox()]);
  expect(nothingBox!.y + nothingBox!.height).toBeLessThanOrEqual(savedBox!.y);
  await expect(s.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
  const back = s.getByRole("link", { name: "Back to your projects" });
  await expect(back).toHaveAttribute("href", "/exhbts");
  await expect(s.getByRole("link")).toHaveCount(1);
  await expect(priceLinks(page)).toHaveCount(0);
  await expect(s.getByTestId("upgrade-prompt")).toHaveCount(0);
  await expect(s.getByRole("button", { name: /^Publish/ })).toHaveCount(0);
  await expect(s.getByText("This project is a preview only: nobody else can see it.")).toHaveCount(0);
  await expect(s.getByText(/to fix before this can go live/)).toHaveCount(0);
  await expect.poll(async () => canon((await readStored(page, id)).working) === canon(await docNow(page))).toBe(true);

  // Something to fix: the sheet says how many above the ending, as the bar does, and Show me goes there. Nothing can go
  // live on Free while payments are closed, so the line says nothing about going live.
  await page.evaluate(() => window.__exhbtEditor!.patchDoc((d) => ({ ...d, title: "" })));
  const fix = s.getByText(/^\d+ things? to fix\.$/);
  await expect(fix).toBeVisible();
  await expect(s.getByText(/go live|publish/i)).toHaveCount(0);
  await expect(nothing).toHaveCount(0);
  const [fixBox, headingBox] = await Promise.all([fix.boundingBox(), s.getByRole("heading", { level: 3 }).boundingBox()]);
  expect(fixBox!.y).toBeLessThan(headingBox!.y);
  await s.getByRole("button", { name: "Show me" }).click();
  await expect(s).toBeHidden();
}

/** The top bar's "N things to fix" button (topbar/ThingsToFix.tsx). */
const fixButton = (page: Page) => page.getByRole("button", { name: /^\d+ things? to fix$/ });

/**
 * Pressing Review on Free with payments closed counts as trying, as Publish does in the paid sheet. Before it, the bar
 * lists what is worth showing now (a skill too long) and says the rest is listed once Review is pressed; an empty title
 * waits, since empty parts are not nagged about. After it, the bar lists every one, and its count is the sheet's. Neither
 * the bar's panel nor the sheet says anything about publishing or going live.
 */
export async function reviewCountsAsTrying(page: Page) {
  await closePayments(page);
  const doc: ExhbtDoc = { ...(openBankingDoc as ExhbtDoc), title: "", skills: ["Evolutionary game theory and replicator dynamics"] };
  await openDoc(page, freshName("freecount"), doc, { plan: "free" });
  const region = page.getByRole("region", { name: "Things to fix", exact: true });

  await expect(fixButton(page)).toHaveAccessibleName("1 thing to fix");
  await fixButton(page).click();
  await expect(region).toBeVisible();
  await expect(page.getByRole("region", { name: "Things to fix before publishing" })).toHaveCount(0);
  await expect(region.getByRole("list", { name: "To fix" }).getByRole("listitem")).toHaveCount(1);
  await expect(region.getByText("1 more thing to fix is listed here once you press Review.", { exact: true })).toBeVisible();
  await expect(region.getByText(/publish|go live/i)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(region).toBeHidden();

  await openReview(page);
  const s = sheet(page);
  await expect(s).toBeVisible();
  await expect(s.getByText(/^\d+ things? to fix\.$/)).toHaveText("2 things to fix.");
  await expect(s.getByText(/publish|go live/i)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(s).toBeHidden();

  // The bar's count is now the sheet's, and its panel lists every one, with nothing left for later.
  await expect(fixButton(page)).toHaveAccessibleName("2 things to fix");
  await fixButton(page).click();
  await expect(region).toBeVisible();
  await expect(region.getByRole("list", { name: "To fix" }).getByRole("listitem")).toHaveCount(2);
  await expect(region.getByText(/more things? to fix/)).toHaveCount(0);
  await expect(region.getByText(/publish|go live/i)).toHaveCount(0);
}

/** Only the editor's saves: its server action, a POST to the edit page itself. */
const isSave = (req: Request) => req.method() === "POST" && Boolean(req.headers()["next-action"]);

/**
 * Free's publish step with payments closed says "Saved." only once the server has the last change. Here the change is
 * typed just before Review, and its save is held: the sheet says "Saving…", as the top bar does, and
 * nothing says Saved until the save lands; then the stored copy, read once as the heading shows, has the change.
 */
export async function freeEndingWaitsForTheSave(page: Page) {
  await closePayments(page);
  const { id } = await openDoc(page, freshName("freesave"), openBankingDoc as ExhbtDoc, { plan: "free" });
  const edit = `**/exhbts/${id}/edit`;
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  let saves = 0;
  await page.route(edit, async (route) => {
    if (!isSave(route.request())) return route.continue();
    saves += 1;
    await held;
    return route.continue();
  });
  const title = "Shorter lunch queues, typed last";
  await typeIn(page, "title", title);
  await openReview(page);
  const s = sheet(page);
  await expect(s).toBeVisible();
  await expect(s.getByRole("heading", { level: 3, name: "Saving…" })).toBeVisible();
  await expect.poll(() => saves).toBeGreaterThan(0);
  await expect(s.getByText(/Saved\./)).toHaveCount(0);
  await expect(s.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
  release();
  await expect(s.getByRole("heading", { level: 3, name: "Saved. Only you can see it." })).toBeVisible();
  expect((await readStored(page, id)).working.title).toBe(title);
  await page.unroute(edit);
}

/**
 * A save that fails (the connection drops for every try) never ends on "Saved.": the sheet says what the top bar says,
 * "Not saved. Kept in this browser." and why, with Retry; the stored copy does not have the change. Once the connection
 * is back, Retry saves it, and only then does the sheet say "Saved. Only you can see it.".
 */
export async function freeEndingAfterAFailedSave(page: Page) {
  await closePayments(page);
  const { id } = await openDoc(page, freshName("freefail"), openBankingDoc as ExhbtDoc, { plan: "free" });
  const edit = `**/exhbts/${id}/edit`;
  await page.route(edit, (route) => (isSave(route.request()) ? route.abort() : route.continue()));
  const title = "A change the server never had";
  await typeIn(page, "title", title);
  await openReview(page);
  const s = sheet(page);
  await expect(s).toBeVisible();
  // The editor tries three times, a little apart, before it says the save failed.
  await expect(s.getByRole("heading", { level: 3, name: "Not saved. Kept in this browser. Couldn't reach the server." })).toBeVisible({ timeout: 20_000 });
  await expect(s.getByText(/Saved\./)).toHaveCount(0);
  await expect(s.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
  expect((await readStored(page, id)).working.title).not.toBe(title);

  await page.unroute(edit);
  // By keyboard: Retry goes as it is pressed, and the focus stays in the sheet.
  await s.getByRole("button", { name: "Retry", exact: true }).press("Enter");
  await expect(s.locator("[data-review]")).toBeFocused();
  await expect(s.getByRole("heading", { level: 3, name: "Saved. Only you can see it." })).toBeVisible();
  expect((await readStored(page, id)).working.title).toBe(title);
}

/**
 * A new account with no name and no address yet: the editor's card shows "Your name" in the hint's colour where the
 * name goes and never the front of the email; nothing reads "'s" or "by" with a gap. "See as a visitor" leaves the
 * name line out, and is the editing page box for box once the edit-only parts are taken out, "Your name" among them
 * (EDIT_ONLY_IN_FLOW). `start` opens the editor on a new exhbt for the signed-in account (a blank one if not given).
 */
export async function nameCardWithNoName(page: Page, email: string, start?: () => Promise<void>) {
  const local = email.split("@")[0]!;
  await closePayments(page);
  await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=/exhbts`);
  if (start) await start();
  else await startBlank(page);
  await page.waitForURL(ADD.editUrl);
  await waitReady(page);

  const article = page.locator(`${READY} article[data-exhbt-page]`).first();
  const hint = article.locator(".xp-card [data-name-hint]");
  await expect(hint).toHaveText("Your name");
  await expect(article.locator(".xp-name")).toHaveCount(1);
  // The hint's colour: the card's muted colour, as the card's other quiet words have, not its ink.
  const colours = await hint.evaluate((el) => {
    const card = el.closest(".xp-card")!;
    const probe = document.createElement("span");
    probe.style.color = "var(--xp-card-muted)";
    card.appendChild(probe);
    const muted = getComputedStyle(probe).color;
    probe.remove();
    return { hint: getComputedStyle(el).color, muted, ink: getComputedStyle(card).color };
  });
  expect(colours.hint).toBe(colours.muted);
  expect(colours.hint).not.toBe(colours.ink);
  // Where the initials would be, an empty circle in the same hint colour, or in the ink a new look draws its ring with: no "?" (Avatar's own fallback with no name).
  const avatar = article.locator(".xp-card .xp-avatar > *");
  await expect(avatar).toHaveAttribute("data-avatar", "empty");
  await expect(avatar).toHaveText("");
  expect([colours.muted, colours.ink]).toContain(await avatar.evaluate((el) => getComputedStyle(el).borderTopColor));
  await expect(article.locator(".xp-card")).not.toContainText("?");
  await expect(article).not.toContainText(local);
  await expect(article).not.toContainText("'s work");
  await expect(article.getByText("All the work").first()).toBeAttached();
  await expect(page.locator(`${READY} aside[aria-label="About this work"]`)).toHaveCount(1);

  await seeAsVisitor(page, true);
  const visitor = page.locator(`${READY} section[aria-label="Preview"] article`);
  await expect(visitor.locator(".xp-name")).toHaveCount(0);
  await expect(visitor.locator(".xp-card .xp-avatar > *")).toHaveAttribute("data-avatar", "empty");
  await expect(visitor.locator(".xp-card")).not.toContainText("?");
  await expect(visitor).not.toContainText("Your name");
  await expect(visitor).not.toContainText(local);
  await expect(visitor).not.toContainText("'s work");
  await expect(visitor.getByRole("link", { name: "All the work" }).filter({ visible: true })).toHaveCount(1);
  await seeAsVisitor(page, false);

  // Box for box: the name's placeholder is the one part of the card a visitor's view does not draw, and everything under
  // it moves up by its height and no more. Last, because it takes the edit-only parts out of the editing page.
  const taken = await allowEditOnly(page, "all");
  expect(taken).toContain("the name's placeholder (no name yet) (1)");
  await settle(page);
  const editing = await boxes(page);
  await seeAsVisitor(page, true);
  await settle(page);
  expect(differences(await boxes(page), editing), `with these taken out: ${taken.join("; ")}`).toEqual([]);
}

/** A fresh address for a person who has never given a name or chosen an address, with a "+" in it as many have. */
export const freshEmail = (tag: string) => `${freshName(tag)}+${Date.now().toString(36)}@example.com`;

/* ---------------- At the portfolio switch: the finish's Free version (components/finish/FinishPanel.tsx) ---------------- */

/** The publish sheet's Free version at the portfolio switch: the finish's own panel, which keeps the step's name, "Review and publish". */
const freeFinish = (page: Page) => page.locator('dialog[data-sheet="publish"] [data-finish="free"]');

/** Opens a Free person's exhbt in the editor at the portfolio switch, with payments closed. */
async function openAtThePortfolioSwitch(page: Page, tag: string) {
  expect((await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 })).status()).toBe(307);
  await closePayments(page);
  return openDoc(page, freshName(tag), openBankingDoc as ExhbtDoc, { plan: "free" });
}

/**
 * At the portfolio switch, Free's finish says "Saved to your portfolio" only once the server has the last change, as
 * FreeEnding does at steps: a change typed just before "Review and publish", whose save is held, gives "Saving…" in
 * the heading and nothing saying Saved, with that payments aren't open; once the save lands, "Saved to your portfolio",
 * and the stored copy has the change.
 */
export async function freeFinishWaitsForTheSave(page: Page) {
  const { id } = await openAtThePortfolioSwitch(page, "pffreesave");
  const edit = `**/exhbts/${id}/edit`;
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  let saves = 0;
  await page.route(edit, async (route) => {
    if (!isSave(route.request())) return route.continue();
    saves += 1;
    await held;
    return route.continue();
  });
  const title = "Shorter lunch queues, typed last at the switch";
  await typeIn(page, "title", title);
  await page.getByRole("button", { name: "Review and publish" }).click();
  const f = freeFinish(page);
  await expect(f.getByRole("heading", { level: 2, name: "Saving…" })).toBeVisible();
  await expect.poll(() => saves).toBeGreaterThan(0);
  await expect(f.getByText(/Saved/)).toHaveCount(0);
  await expect(f.locator("[data-finish-said]")).not.toContainText("Saved");
  await expect(f.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
  release();
  await expect(f.getByRole("heading", { level: 2, name: "Saved to your exhbt" })).toBeVisible();
  await expect(f.locator("[data-finish-said]")).toHaveText("Saved to your exhbt as a draft. Only you can see it.");
  expect((await readStored(page, id)).working.title).toBe(title);
  await page.unroute(edit);
}

/**
 * At the portfolio switch, a save that fails (the connection drops for every try) never ends on "Saved": the finish
 * says what the top bar says, "Not saved. Kept in this browser." and why, with Retry, and the stored copy does not have
 * the change. Once the connection is back, Retry saves it, and only then does it say "Saved to your portfolio".
 */
export async function freeFinishAfterAFailedSave(page: Page) {
  const { id } = await openAtThePortfolioSwitch(page, "pffreefail");
  const edit = `**/exhbts/${id}/edit`;
  await page.route(edit, (route) => (isSave(route.request()) ? route.abort() : route.continue()));
  const title = "A change the server never had, at the switch";
  await typeIn(page, "title", title);
  await page.getByRole("button", { name: "Review and publish" }).click();
  const f = freeFinish(page);
  // The editor tries three times, a little apart, before it says the save failed.
  await expect(f.getByRole("heading", { level: 2, name: "Not saved. Kept in this browser. Couldn't reach the server." })).toBeVisible({ timeout: 20_000 });
  await expect(f.getByText(/Saved/)).toHaveCount(0);
  await expect(f.getByText(PAYMENTS_NOT_OPEN, { exact: true })).toBeVisible();
  expect((await readStored(page, id)).working.title).not.toBe(title);

  await page.unroute(edit);
  await f.getByRole("button", { name: "Retry", exact: true }).press("Enter");
  // Retry goes as it is pressed, and the focus stays in the finish.
  await expect(f.getByRole("heading", { level: 2 }).first()).toBeFocused();
  await expect(f.getByRole("heading", { level: 2, name: "Saved to your exhbt" })).toBeVisible();
  expect((await readStored(page, id)).working.title).toBe(title);
}
