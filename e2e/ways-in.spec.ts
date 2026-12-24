import { expect, test, type Locator, type Page } from "@playwright/test";
import { checkEmailHref, emailLinkHref, signUpHref } from "../lib/auth-links";
import { CONFIRM_SUBJECT } from "../lib/email/templates/account";
import { roadmapReadyEmail } from "../lib/email/templates/roadmap-ready";
import { LIMITS } from "../lib/exhbt/blocks";
import { landingAfterSignIn } from "../lib/landing";
import { EMAILS_TO_ADDRESS, LIMITS as LOG_IN_LIMITS } from "../lib/login-limits";
import { DEFAULT_PORTFOLIO } from "../lib/portfolio-kind";
import { chosenNext, chosenParam, ideaAnchor, isChosen } from "../lib/roadmap/chosen";
import { asItWas } from "./as-it-was";
import { waitEditor } from "./editor";
import { buildRoadmap, NO_ONES_ID, uniqueEmail, waitForResult, waitForStepBuilder, warm } from "./helpers";
import { READY } from "./page-editor";

/*
 * The ways into an account a new person meets (the review of 30 Nov: REVIEW.md findings 5, 7 and 22, plans b3 and b5;
 * REVIEW-challenge.md amendments 7 and 11.2; the check of the first patch, CHECK.md sections 4 and 5). Each ends on a
 * page that has the person's address filled in where it was given, and comes back to where they started:
 *  - "Build your exhbt", signed out, opens Create an account (app/(app)/exhbts/new/page.tsx);
 *  - after the roadmap's gate, one press on an idea's button emails a link to the gate's address and lands on "Check
 *    your email" (BuildThis, EmailLinkButton); the link logs in to the account with the name given at the gate, whose
 *    one way past is "Show my ideas" (ProjectsGate), and comes back to that idea, in view and marked as the one
 *    chosen (lib/roadmap/chosen.ts), where the next press is its "Add as an exhbt". What next's "Add an exhbt" does the
 *    same, back to Add an exhbt; and the roadmap email's goes through the email's own sign-in link;
 *  - "Check your email" offers a new link with the address and the way back kept;
 *  - Create an account's "already exists" offers "Email me a link" for the address, with the way back kept.
 * On the development server a new account is signed in at once. On the live site, an address given at the gate already
 * has an account with only the roadmap email's sign-in link, which Create an account refuses (ProjectsGate says why):
 * so an idea's button sends a link, not a password, and the last case is the way on for anyone who types one anyway.
 * It runs on the desktop project and, by touch, on the touch project (playwright.config.ts), where every press is a tap.
 */

const PASSWORD = "ways-in-password-1";

/** Check your email's line after Email me a link, about which email to open (app/(app)/check-email/page.tsx). */
const NEWEST = "Each new link stops the ones before it, so use the newest email from us.";
/** The same after a log-in link, which an unopened confirming email outlives, and which would clear a password. */
const NEWEST_LINK = `${NEWEST} To keep a password you’ve just chosen, open “${CONFIRM_SUBJECT}” instead.`;

/** A tap on a touch screen, a click with a mouse. */
const press = (l: Locator, touch: boolean) => (touch ? l.tap() : l.click());

/** The page has hydrated: the gate has no marker of its own, so this waits for the header's (one React root holds both). */
const hydrated = (page: Page) => expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();

/** An address's path and the `next` and `email` it carries, read back, so the test does not depend on how they were encoded. */
function parts(href: string | null) {
  const url = new URL(href ?? "", "http://localhost");
  return { path: url.pathname, next: url.searchParams.get("next"), email: url.searchParams.get("email") };
}

/**
 * Whether a button's words are cut off. An Astryx button keeps to one line, and its label, which clips, ends what does
 * not fit with "…". Only the parts that clip are measured (`measured` says there was one): under a finger Astryx also
 * draws an invisible touch band past the button's edges, which overflows without hiding any words.
 */
const wordsOf = (l: Locator) =>
  l.evaluate((el) => {
    const clipping = [el, ...Array.from(el.querySelectorAll("*"))].filter(
      (n): n is HTMLElement => n instanceof HTMLElement && n.getClientRects().length > 0 && getComputedStyle(n).overflowX !== "visible",
    );
    return { measured: clipping.length > 0, cutOff: clipping.some((n) => n.scrollWidth > n.clientWidth + 1) };
  });

/** On Create an account: the address and the way back it was opened with, and Log in a press away with the same way back. */
async function atSignUp(page: Page, next: string, email: string | null) {
  await page.waitForURL(/\/login\/new\?/);
  expect(parts(page.url())).toEqual({ path: "/login/new", next, email });
  await expect(page.getByRole("heading", { level: 1, name: "Create an account" })).toBeVisible();
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  await expect(page.getByLabel("Email address")).toHaveValue(email ?? "");
  // The header has a Log in too, to a bare /login; the page's own keeps the way back.
  expect(parts(await page.locator("#main").getByRole("link", { name: "Log in", exact: true }).getAttribute("href"))).toEqual({ path: "/login", next, email: null });
}

/** On "Email me a link": the address and the way back it was opened with, and Log in a press away with the same way back. */
async function atEmailLink(page: Page, next: string, email: string | null) {
  await page.waitForURL(/\/login\/link\?/);
  expect(parts(page.url())).toEqual({ path: "/login/link", next, email });
  await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveValue(email ?? "");
  expect(parts(await page.locator("#main").getByRole("link", { name: "Back to log in" }).getAttribute("href"))).toEqual({ path: "/login", next, email: null });
}

/**
 * On "Check your email" after one press on a roadmap: the gate's address, the way back the press sent, and "Use a
 * different address", empty, with the same way back. Gives back the development server's stand-in for the email's link.
 */
async function atCheckEmail(page: Page, next: string, email: string) {
  await page.waitForURL(/\/check-email\?/);
  expect(new URL(page.url()).searchParams.get("next")).toBe(next);
  await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
  await expect(page.getByText(new RegExp(`^We sent a link to ${escape(email)}\\. Open it to log in\\. It works once, on any device, for an hour\\.$`))).toBeVisible();
  // This press's link stopped the roadmap email's (one working link per account), so the page says which to open.
  await expect(page.getByText(NEWEST_LINK, { exact: true })).toBeVisible();
  expect(parts(await page.getByRole("link", { name: "Use a different address" }).getAttribute("href"))).toEqual({ path: "/login/link", next, email: null });
  expect(parts(await page.getByRole("link", { name: "we can send a new link", exact: true }).getAttribute("href"))).toEqual({ path: "/login/link", next, email });
  return page.getByRole("link", { name: "Open the sign-in link" });
}

/** Builds a roadmap logged out and passes its gate with this name and address. Gives back the roadmap's path. */
async function pastTheGate(page: Page, touch: boolean, email: string, name = "Priya Shah") {
  await buildRoadmap(page);
  await waitForResult(page);
  const path = new URL(page.url()).pathname;
  await page.goto(`${path}?view=projects`);
  await expect(page.getByRole("heading", { level: 1, name: "Your project ideas" })).toBeVisible();
  await hydrated(page);
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await press(page.getByRole("button", { name: "Show my ideas" }), touch);
  await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
  return path;
}

/** The ideas' one-press buttons, logged out after the gate, in the order shown. */
const ideaButtons = (page: Page) => page.getByRole("button", { name: /^Email me a link to add it as a project: / });

/**
 * The ideas that have one, in the order shown. Pick one with first(), nth() or last() on this, not inside `has`: there
 * each item would look for its own first or last button, and every item would match.
 */
const ideaItems = (page: Page) => page.getByRole("listitem").filter({ has: ideaButtons(page) });

/** Closes or opens payments for this browser (app/dev/payments/route.ts); the next page load reads it. */
async function payments(page: Page, state: "closed" | "open") {
  const res = await page.request.get(`/dev/payments?state=${state}`, { maxRedirects: 0 });
  expect(res.status(), await res.text()).toBe(307);
}

/** The password twice, then Create account. */
async function createAccount(page: Page, touch: boolean, email?: string) {
  if (email) await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await press(page.getByRole("button", { name: "Create account" }), touch);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test.describe("the addresses, built directly", () => {
  test("next and the email travel encoded, and only where asked for", () => {
    const next = "/roadmap/00000000-0000-4000-8000-000000000000?view=projects";
    const email = "sam.okoro+1@example.com";
    expect(signUpHref(next, email)).toBe("/login/new?next=%2Froadmap%2F00000000-0000-4000-8000-000000000000%3Fview%3Dprojects&email=sam.okoro%2B1%40example.com");
    expect(parts(signUpHref(next))).toEqual({ path: "/login/new", next, email: null });
    expect(parts(emailLinkHref(next, email))).toEqual({ path: "/login/link", next, email });
    expect(parts(emailLinkHref(next, null))).toEqual({ path: "/login/link", next, email: null });
    // Marked only when a new account is waiting to be confirmed, whose link keeps its password.
    expect(emailLinkHref(next, email)).not.toContain("confirm");
    expect(emailLinkHref(next, email, true)).toBe(`${emailLinkHref(next, email)}&confirm=1`);
    // "Check your email" carries the way back for its own links, after Create account as after "Email me a link".
    const check = new URL(checkEmailHref(email, "confirm", next), "http://localhost");
    expect([check.pathname, check.searchParams.get("email"), check.searchParams.get("kind"), check.searchParams.get("next"), check.searchParams.get("dev")]).toEqual(["/check-email", email, "confirm", next, null]);
    expect(new URL(checkEmailHref(email, "link", "/account", "/auth/dev?x=1"), "http://localhost").searchParams.get("dev")).toBe("/auth/dev?x=1");
  });

  test("the way back to a chosen idea names it twice: in the query with a check of its title, and in the fragment", () => {
    const idea = { id: "11111111-1111-4111-8111-111111111111", title: "Customer churn dashboard" };
    const roadmap = "00000000-0000-4000-8000-000000000000";
    const next = new URL(chosenNext(idea, { roadmapId: roadmap }), "http://localhost");
    expect([next.pathname, next.searchParams.get("view"), next.searchParams.get("idea"), next.hash]).toEqual([
      `/roadmap/${roadmap}`,
      "projects",
      chosenParam(idea),
      `#${ideaAnchor(idea.id)}`,
    ]);
    expect(isChosen(chosenParam(idea), idea)).toBe(true);
    // A swap keeps the slot's id and changes the idea: the slot is not the one chosen any more.
    expect(isChosen(chosenParam(idea), { ...idea, title: "Something else" })).toBe(false);
    expect(isChosen(idea.id, idea)).toBe(false);
    expect(isChosen([chosenParam(idea)], idea)).toBe(false);
    expect(isChosen(undefined, idea)).toBe(false);
    // A saved idea comes back to the saved list.
    const saved = new URL(chosenNext(idea, { saved: true }), "http://localhost");
    expect([saved.pathname, saved.searchParams.get("view"), saved.searchParams.get("idea"), saved.hash]).toEqual(["/roadmap/saved", null, chosenParam(idea), `#${ideaAnchor(idea.id)}`]);
  });

  test("the roadmap email: for an address from the gate, Add an exhbt is its own sign-in link with only next changed; made logged in, Add an exhbt itself", () => {
    const roadmap = { targetRole: "Data analyst", summary: "", strengths: [], gaps: [], projects: [] };
    const viewUrl = "https://app.exhbt.co.uk/roadmap/00000000-0000-4000-8000-000000000000";
    // As signInLinkFor makes it on the live site: a hashed token for /auth/confirm, coming back to the roadmap.
    const signInUrl = `https://app.exhbt.co.uk/auth/confirm?token_hash=abc123&type=magiclink&next=${encodeURIComponent("/roadmap/00000000-0000-4000-8000-000000000000")}&via=roadmap_email`;
    const to = "priya.shah+1@example.com";
    const common = { roadmap, viewUrl, signInUrl, to, unsubscribeUrl: "https://app.exhbt.co.uk/u", privacyUrl: "https://www.exhbt.co.uk/legal/privacy" };
    const addOf = (html: string) => {
      const m = html.match(/<a href="([^"]+)"[^>]*>Add a project<\/a>/);
      return new URL(m![1]!.replace(/&amp;/g, "&"));
    };

    const gate = roadmapReadyEmail({ ...common, fromGate: true });
    const add = addOf(gate.html);
    const button = new URL(signInUrl);
    expect(add.origin + add.pathname).toBe(button.origin + button.pathname);
    expect(add.searchParams.get("next")).toBe("/exhbts/new");
    // The same token, type and via: the one link the account has, not a second.
    for (const key of ["token_hash", "type", "via"]) expect(add.searchParams.get(key), key).toBe(button.searchParams.get(key));
    expect([...add.searchParams.keys()].sort()).toEqual([...button.searchParams.keys()].sort());
    expect(gate.text).toContain(`Add a project: ${add.href}`);

    const own = roadmapReadyEmail({ ...common, fromGate: false });
    expect(addOf(own.html).href).toBe("https://app.exhbt.co.uk/exhbts/new");

    // Words true for any reader, with or without a password: the button logs you in, and a dead link gets a new one, by
    // the words Check your email uses for the same page (one name for one action).
    for (const mail of [gate, own]) {
      expect(mail.html).toContain("The button at the top logs you in and keeps this roadmap, so you can open it on any device.");
      expect(mail.text).toContain(`See your full roadmap (this link logs you in): ${signInUrl}`);
      const ask = mail.html.match(/If the link no longer works, <a href="([^"]+)"[^>]*>we can send a new link<\/a>\./);
      expect(parts(ask![1]!.replace(/&amp;/g, "&"))).toEqual({ path: "/login/link", next: "/roadmap/00000000-0000-4000-8000-000000000000", email: to });
      expect(mail.text).toContain("If that link no longer works, we can send a new link: https://app.exhbt.co.uk/login/link?");
      expect(`${mail.html} ${mail.text}`).not.toContain("ask for a new one");
      for (const words of [mail.html, mail.text]) {
        expect(words).not.toMatch(/\bsigns?(\s+you)?[\s-]?in\b/i);
        expect(words).not.toMatch(/password/i);
      }
    }
  });
});

test.describe("Build your exhbt", () => {
  test("signed out it opens Create an account, Log in is a press away, and the new account lands on Add an exhbt", async ({ page, hasTouch }) => {
    await asItWas(page);
    await page.goto("/");
    await press(page.getByRole("button", { name: "Build your exhbt" }), hasTouch);
    await atSignUp(page, "/exhbts/new", null);
    await createAccount(page, hasTouch, uniqueEmail("hero"));
    await expect(page).toHaveURL(/\/exhbts\/new$/);
    await expect(page.getByRole("heading", { level: 1, name: "Add a project to your exhbt" })).toBeVisible();
  });
});

test.describe("from a roadmap", () => {
  // Each builds a roadmap and opens four or five pages, which the development server compiles the first time.
  test.describe.configure({ timeout: 180_000 });

  test("after the gate, one press on an idea's button emails a link to the gate's address and lands on Check your email; the link logs in to the account with the gate's name, back on that idea, in view and marked, and it opens in the editor", async ({ page, hasTouch }) => {
    const email = uniqueEmail("idea");
    await buildRoadmap(page);
    await waitForResult(page);
    const path = new URL(page.url()).pathname;
    await page.goto(`${path}?view=projects`);
    await expect(page.getByRole("heading", { level: 1, name: "Your project ideas" })).toBeVisible();
    await hydrated(page);
    // "Show my ideas" is the gate's one way past: nothing on it skips the form.
    await expect(page.locator("#main").getByRole("button", { name: "Create an account" })).toHaveCount(0);
    await expect(page.locator("#main").getByRole("link", { name: "Create an account" })).toHaveCount(0);
    await page.getByLabel("Name").fill("Priya Shah");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await press(page.getByRole("button", { name: "Show my ideas" }), hasTouch);
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();

    // Its name is the whole sentence and the idea. A phone shows the sentence's start, and no words are cut off, here or
    // on a phone 360px wide, the narrowest in common use. (innerText, not normalised: one space between the words.)
    // The last idea is pressed: on a laptop and a phone alike it starts below the first screen, so the way back has to
    // bring it into view.
    await expect(ideaButtons(page)).toHaveCount(3);
    const idea = ideaButtons(page).last();
    await expect(idea).toBeVisible();
    const shown = () => idea.evaluate((el) => (el as HTMLElement).innerText.trim());
    const size = page.viewportSize()!;
    expect(await shown()).toBe(size.width < 640 ? "Email me a link to add it" : "Email me a link to add it as a project");
    expect(await wordsOf(idea)).toEqual({ measured: true, cutOff: false });
    await page.setViewportSize({ width: 360, height: 780 });
    await expect.poll(shown).toBe("Email me a link to add it");
    expect(await wordsOf(idea)).toEqual({ measured: true, cutOff: false });
    await page.setViewportSize(size);
    await expect(page.getByText(/Sign in to add/)).toHaveCount(0);
    await expect(page.getByText(/Create an account to add/)).toHaveCount(0);
    // No form in between: the button sends the email itself, so nothing links to "Email me a link".
    await expect(page.getByRole("link", { name: /^Email me a link to add it as a project: / })).toHaveCount(0);

    // The way back is this idea: the Projects view, the idea named with a check of its title, and its card's anchor.
    const card = ideaItems(page).last();
    const title = (await card.getByRole("heading", { level: 2 }).innerText()).trim();
    const back = (await idea.getAttribute("value"))!;
    const to = new URL(back, "http://localhost");
    expect([to.pathname, to.searchParams.get("view")]).toEqual([path, "projects"]);
    const ideaId = to.searchParams.get("idea")!.split(".")[0]!;
    expect(to.searchParams.get("idea")).toBe(chosenParam({ id: ideaId, title }));
    expect(to.hash).toBe(`#${ideaAnchor(ideaId)}`);
    // The anchor is the card's line and buttons, which the link brings into view.
    await expect(card.locator(`#${ideaAnchor(ideaId)}`)).toHaveCount(1);
    await expect(page.getByText("You chose this idea.")).toHaveCount(0);

    // One press: "Check your email", with the gate's address; nothing in between.
    await press(idea, hasTouch);
    const devLink = await atCheckEmail(page, back, email);
    // The development server's stand-in for the email's link.
    await press(devLink, hasTouch);

    // Back on the ideas, logged in, at the idea chosen: the page has moved to it, its card is marked in words and by its
    // edge, and its "Add as an exhbt" is on the screen, the next press.
    await page.waitForURL((url) => url.pathname === path && url.searchParams.get("view") === "projects" && url.hash === `#${ideaAnchor(ideaId)}`);
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toHaveCount(0);
    const chosen = page.getByRole("listitem").filter({ has: page.locator(`#${ideaAnchor(ideaId)}`) });
    await expect(chosen.getByRole("heading", { level: 2 })).toHaveText(title);
    await expect(chosen.getByText("You chose this idea.", { exact: true })).toBeVisible();
    await expect(page.getByText("You chose this idea.")).toHaveCount(1);
    const add = chosen.getByRole("button", { name: /^Add as a project/ });
    await expect(add).toBeInViewport();
    await expect(chosen.getByText("You chose this idea.", { exact: true })).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    // The mark is the card's ink edge too, not the words alone; the other ideas keep the hairline.
    const edge = (l: Locator) => l.locator(":scope > div").evaluate((el) => getComputedStyle(el).borderTopColor);
    expect(await edge(chosen)).toBe("rgb(14, 15, 18)");
    expect(await edge(page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Add as a project/ }) }).first())).not.toBe("rgb(14, 15, 18)");

    // A short phone (360 by 520) and an idea much taller than the screen, as a real one can be: opened afresh, as the
    // email's link is, the line and the button are still on the screen, parked near its foot.
    const landed = page.url();
    const short = await page.context().newPage();
    await short.setViewportSize({ width: 360, height: 520 });
    await short.addInitScript(() => {
      // Each brief made 40rem tall, from the first layout on, before the browser scrolls to the fragment.
      new MutationObserver((_, watch) => {
        if (!document.head) return;
        const tall = document.createElement("style");
        tall.textContent = "#main li p.text-graphite { min-height: 40rem; }";
        document.head.appendChild(tall);
        watch.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    await short.goto(landed);
    const shortChosen = short.getByRole("listitem").filter({ has: short.locator(`#${ideaAnchor(ideaId)}`) });
    expect(await shortChosen.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThan(520);
    await expect(shortChosen.getByText("You chose this idea.", { exact: true })).toBeInViewport();
    await expect(shortChosen.getByRole("button", { name: /^Add as a project/ })).toBeInViewport();
    await short.close();

    // The editor is built before the press. A server still building it can reload the page that was pressed, and the way
    // there goes with it. Opened afresh after that, the page has nothing left to reload for.
    await warm(page, [`/exhbts/${NO_ONES_ID}/edit`]);
    await page.reload();

    // "Add as an exhbt" opens the editor on the idea, under the name typed at the gate.
    await press(add, hasTouch);
    await page.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit$/);
    await waitEditor(page);
    await expect(page.locator("#title")).toHaveValue(title.slice(0, LIMITS.titleChars));
    await expect(page.locator(`${READY} article .xp-card .xp-name`).first()).toHaveText("Priya Shah");

    // Logged in, What next's "Add an exhbt" opens Add an exhbt itself: there is no link to ask for.
    await page.goto(`${path}?view=next`);
    await expect(page.locator("#main").getByRole("link", { name: "Add a project", exact: true })).toHaveAttribute("href", "/exhbts/new");
    await expect(page.locator("#main").getByRole("button", { name: /^Email me a link/ })).toHaveCount(0);

    // The account took the name typed at the gate (decision 0004), so nothing falls back to the email's first half.
    await page.goto("/portfolio?step=you");
    await waitForStepBuilder(page);
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Priya Shah");

    // And the gate's "we'll email you a copy" happened: the roadmap email is in the development outbox.
    await page.goto("/dev/emails");
    await expect(page.getByRole("link", { name: new RegExp(`^Your roadmap to .*to ${escape(email)}`) })).toBeVisible();
  });

  test("when the action refuses, an idea's button says so beside it, and the page stays where it is", async ({ page, hasTouch }) => {
    const path = await pastTheGate(page, hasTouch, uniqueEmail("refuse"));
    // Stand in for a refusal, here and in the kept plan's own forms: the address the plan's form carries, made one the
    // action turns down. The email limit's own refusal, on the plan's form, is the next test.
    const form = page.locator("form").filter({ has: ideaButtons(page) });
    await expect(form).toHaveCount(1);
    await expect(form.locator('input[type=hidden][name="email"]')).toHaveCount(1);
    await form.locator('input[type=hidden][name="email"]').evaluate((el) => ((el as HTMLInputElement).value = "not-an-email"));
    const refused = (item: Locator) => item.getByRole("alert").filter({ hasText: "Enter a valid email address." });
    await expect(ideaItems(page)).toHaveCount(3);
    await press(ideaButtons(page).nth(1), hasTouch);
    await expect(refused(ideaItems(page).nth(1))).toBeVisible();
    // Beside the button pressed, and nowhere else.
    await expect(refused(ideaItems(page).first())).toHaveCount(0);
    await expect(refused(ideaItems(page).last())).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();

    // The plan kept, each idea's button has its own form, which carries the address: the same refusal, beside it.
    await press(page.getByRole("button", { name: "Keep this plan" }), hasTouch);
    await expect(page.getByRole("heading", { level: 1, name: "Your plan" })).toBeVisible();
    await hydrated(page);
    // Its own form now: one per idea, each with the address.
    await expect(page.locator("form").filter({ has: ideaButtons(page) })).toHaveCount(3);
    const own = ideaItems(page).last().locator("form");
    await expect(own.locator('input[type=hidden][name="email"]')).toHaveCount(1);
    await own.locator('input[type=hidden][name="email"]').evaluate((el) => ((el as HTMLInputElement).value = "not-an-email"));
    await press(ideaButtons(page).last(), hasTouch);
    await expect(refused(ideaItems(page).last())).toBeVisible();
    await expect(refused(ideaItems(page).first())).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe(path);
  });

  test("the email limit's own refusal: after three presses have emailed the gate's address in the hour, a fourth is refused in its words beside the idea pressed, and nothing is sent", async ({ page, hasTouch }) => {
    // A fresh inbox, unique to this test. The roadmap email the gate sends is not counted (only the log-in pages' actions
    // count, app/(app)/login/actions.ts), so three presses go, each to Check your email, and the fourth is refused.
    const email = uniqueEmail("fourthidea");
    const path = await pastTheGate(page, hasTouch, email);
    const ideas = `${path}?view=projects`;
    await expect(ideaButtons(page)).toHaveCount(3);
    expect(LOG_IN_LIMITS.emailsPerAddress).toBe(3);
    for (let i = 0; i < LOG_IN_LIMITS.emailsPerAddress; i++) {
      if (i > 0) {
        await page.goto(ideas);
        await hydrated(page);
      }
      await press(ideaButtons(page).nth(i), hasTouch);
      await page.waitForURL(/\/check-email\?/);
      await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Open the sign-in link" })).toBeVisible();
    }

    // The outbox's emails to this address. On this server a link's email is Check your email's "Open the sign-in link"
    // (lib/auth.ts, sendMagicLink), not a row here, so "Open the sign-in link" is what shows one was sent; the outbox
    // holds the roadmap email, and must hold nothing more after the fourth press.
    const outbox = async () => {
      await page.goto("/dev/emails");
      await expect(page.getByRole("link", { name: new RegExp(`^Your roadmap to .*to ${escape(email)}`) })).toBeVisible();
      return page.getByRole("list", { name: "Sent emails" }).getByRole("link").filter({ hasText: `to ${email}` }).count();
    };
    const before = await outbox();

    await page.goto(ideas);
    await hydrated(page);
    await expect(ideaItems(page)).toHaveCount(3);
    await press(ideaButtons(page).nth(1), hasTouch);
    const refused = (item: Locator) => item.getByRole("alert").filter({ hasText: EMAILS_TO_ADDRESS });
    await expect(refused(ideaItems(page).nth(1))).toHaveText(EMAILS_TO_ADDRESS);
    // Beside the button pressed, and nowhere else.
    await expect(refused(ideaItems(page).first())).toHaveCount(0);
    await expect(refused(ideaItems(page).last())).toHaveCount(0);
    // Not sent: the page stays on the ideas, with no Check your email and nothing to open.
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open the sign-in link" })).toHaveCount(0);
    expect(await outbox()).toBe(before);
  });

  test("without a known address, an idea's button opens Email me a link, which comes back to that idea", async ({ page, hasTouch }) => {
    // The roadmap's ideas opened by an "Email me a link" asked for from Log in (lib/roadmap-keep.ts), whose link has not
    // been opened yet: the ideas show, logged out, and no email has gone to an address the page can name.
    await buildRoadmap(page);
    await waitForResult(page);
    const path = new URL(page.url()).pathname;
    await page.goto(emailLinkHref(`${path}?view=projects`));
    await page.getByLabel("Email address").fill(uniqueEmail("unknown"));
    await press(page.getByRole("button", { name: "Email me a link" }), hasTouch);
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    await page.goto(`${path}?view=projects`);
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    await expect(ideaButtons(page)).toHaveCount(0);
    const links = page.getByRole("link", { name: /^Email me a link to add it as a project: / });
    const link = links.first();
    const title = (await page.getByRole("listitem").filter({ has: links }).first().getByRole("heading", { level: 2 }).innerText()).trim();
    const next = parts(await link.getAttribute("href")).next!;
    const to = new URL(next, "http://localhost");
    expect([to.pathname, to.searchParams.get("view"), to.searchParams.get("idea")]).toEqual([path, "projects", chosenParam({ id: to.searchParams.get("idea")!.split(".")[0]!, title })]);
    await press(link, hasTouch);
    await atEmailLink(page, next, null);
    // What next has no address to send to either: its Add an exhbt is the plain one.
    await page.goto(`${path}?view=next`);
    await expect(page.locator("#main").getByRole("link", { name: "Add a project", exact: true })).toHaveAttribute("href", "/exhbts/new");
  });

  test("What next, logged out after the gate: one press emails a link that comes back to Add an exhbt; the plans and Max only while payments are open", async ({ page, hasTouch }) => {
    const email = uniqueEmail("next");
    const path = await pastTheGate(page, hasTouch, email);
    const box = page.locator("#main").locator("div.bg-ink");
    const button = page.locator("#main").getByRole("button", { name: "Email me a link to add a project", exact: true });
    const max = /adds a custom link for each job you apply to/;

    // While nobody can pay: no paid plan named, nothing to see the plans with.
    await payments(page, "closed");
    await page.goto(`${path}?view=next`);
    await expect(page.getByText(`We’ve emailed a copy to ${email}. The link in it logs you in and keeps this roadmap, so you can open it on any device.`)).toBeVisible();
    await expect(page.getByText(/saves this roadmap to your account/)).toHaveCount(0);
    await expect(box.getByText("A dissertation, a module project or placement work counts.", { exact: true })).toBeVisible();
    await expect(box.getByText(max)).toHaveCount(0);
    await expect(page.locator("#main").getByRole("link", { name: "See the plans" })).toHaveCount(0);
    await expect(button).toBeVisible();

    // Payments open: Max is named, and See the plans is the pricing page, which a logged-out person can read.
    await payments(page, "open");
    await page.goto(`${path}?view=next`);
    await expect(box.getByText(max)).toBeVisible();
    await expect(page.locator("#main").getByRole("link", { name: "See the plans" })).toHaveAttribute("href", "/pricing");
    // Logged out, Add an exhbt says what it does; there is no plain link to it, and its words fit the ink box.
    await expect(page.locator("#main").getByRole("link", { name: "Add a project", exact: true })).toHaveCount(0);
    const size = page.viewportSize()!;
    const shown = () => button.evaluate((el) => (el as HTMLElement).innerText.trim());
    expect(await shown()).toBe(size.width < 640 ? "Email me a link" : "Email me a link to add a project");
    expect(await wordsOf(button)).toEqual({ measured: true, cutOff: false });
    await page.setViewportSize({ width: 360, height: 780 });
    await expect.poll(shown).toBe("Email me a link");
    expect(await wordsOf(button)).toEqual({ measured: true, cutOff: false });
    await page.setViewportSize(size);

    // A refusal says so beside the button, in the box, and the page stays.
    await hydrated(page);
    await box.locator('input[type=hidden][name="email"]').evaluate((el) => ((el as HTMLInputElement).value = "not-an-email"));
    await press(button, hasTouch);
    await expect(box.getByRole("alert").filter({ hasText: "Enter a valid email address." })).toBeVisible();
    expect(new URL(page.url()).searchParams.get("view")).toBe("next");

    // One press: Check your email with the gate's address, and the link opens Add an exhbt, logged in.
    await page.goto(`${path}?view=next`);
    await hydrated(page);
    await press(button, hasTouch);
    const devLink = await atCheckEmail(page, "/exhbts/new", email);
    await press(devLink, hasTouch);
    await page.waitForURL((url) => url.pathname === "/exhbts/new");
    await expect(page.getByRole("heading", { level: 1, name: "Add a project to your exhbt" })).toBeVisible();

    // Logged in now, with payments open: Add an exhbt is the plain link, and See the plans is Billing, where a logged-in
    // person chooses a plan, as it was before this round.
    await page.goto(`${path}?view=next`);
    await expect(page.locator("#main").getByRole("link", { name: "Add a project", exact: true })).toHaveAttribute("href", "/exhbts/new");
    await expect(button).toHaveCount(0);
    await expect(page.locator("#main").getByRole("link", { name: "See the plans" })).toHaveAttribute("href", "/account/billing");
  });

  test("a link back to a saved idea lands on it in the saved list, in view and marked; one that no longer names it marks nothing", async ({ page, hasTouch }) => {
    // The saved list sends anyone logged out to Log in first, so no logged-out press on it asks for a link; a link that
    // names a saved idea (lib/roadmap/chosen.ts) lands as an idea's does on its roadmap.
    await page.goto(`/auth/dev?email=${encodeURIComponent(uniqueEmail("savedmark"))}&next=/account`);
    await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
    await page.goto("/dev/plan?plan=premium&next=/roadmap/new");
    await buildRoadmap(page);
    await waitForResult(page);
    await page.goto(`${new URL(page.url()).pathname}?view=projects`);
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    await hydrated(page);
    for (let i = 1; i <= 3; i++) {
      await press(page.getByRole("button", { name: /^Save idea:/ }).first(), hasTouch);
      await expect(page.getByRole("button", { name: /^Saved:/ })).toHaveCount(i);
    }
    await page.goto("/roadmap/saved");
    const saved = page.getByRole("list", { name: "Saved ideas" }).getByRole("listitem");
    await expect(saved).toHaveCount(3);
    // The last one: below the first screen on a laptop and a phone alike.
    const anchor = (await saved.last().locator('[id^="idea-"]').getAttribute("id"))!;
    const id = anchor.replace(/^idea-/, "");
    expect(anchor).toBe(ideaAnchor(id));
    const title = (await saved.last().getByRole("heading", { level: 2 }).innerText()).trim();

    await page.goto(chosenNext({ id, title }, { saved: true }));
    const chosen = saved.filter({ has: page.locator(`#${anchor}`) });
    await expect(chosen.getByText("You chose this idea.", { exact: true })).toBeVisible();
    await expect(page.getByText("You chose this idea.")).toHaveCount(1);
    await expect(chosen.getByRole("button", { name: /^Add as a project/ })).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    // A check that doesn't match the idea as it is: nothing is marked, and the list is as it was.
    await page.goto(`/roadmap/saved?${new URLSearchParams({ idea: `${id}.0` })}#${anchor}`);
    await expect(saved).toHaveCount(3);
    await expect(page.getByText("You chose this idea.")).toHaveCount(0);
  });

  test("a roadmap made logged in: its email's Add an exhbt opens Add an exhbt itself, with no link to ask for", async ({ page, hasTouch }) => {
    // Only a roadmap with no account yet (its address given at the gate, logged out) sends "Add an exhbt" through the
    // email's own sign-in link.
    const email = uniqueEmail("ownmail");
    await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=/roadmap`);
    await buildRoadmap(page);
    await waitForResult(page);
    await page.goto("/dev/emails");
    await press(page.getByRole("link", { name: new RegExp(`^Your roadmap to .*to ${escape(email)}`) }), hasTouch);
    const href = new URL((await page.frameLocator("iframe").getByRole("link", { name: "Add a project" }).getAttribute("href"))!);
    expect(href.pathname + href.search).toBe("/exhbts/new");
  });

  test("a roadmap made logged out: its email's Add an exhbt is the email's own sign-in link with only next changed, and it logs in to Add an exhbt", async ({ page, browser, hasTouch }) => {
    const email = uniqueEmail("gatemail");
    await pastTheGate(page, hasTouch, email);
    await page.goto("/dev/emails");
    await press(page.getByRole("link", { name: new RegExp(`^Your roadmap to .*to ${escape(email)}`) }), hasTouch);
    const frame = page.frameLocator("iframe");
    const add = new URL((await frame.getByRole("link", { name: "Add a project" }).getAttribute("href"))!);
    const see = new URL((await frame.getByRole("link", { name: "See your full roadmap" }).getAttribute("href"))!);
    // On this server the sign-in link is /auth/dev's stand-in; on the live site, /auth/confirm's token (the direct case above).
    expect(add.origin + add.pathname).toBe(see.origin + see.pathname);
    expect(add.searchParams.get("next")).toBe("/exhbts/new");
    for (const [key, value] of see.searchParams) if (key !== "next") expect(add.searchParams.get(key), key).toBe(value);
    expect([...add.searchParams.keys()].sort()).toEqual([...see.searchParams.keys()].sort());

    // Opened somewhere with no session, as from an inbox: logged in, on Add an exhbt.
    const other = await browser.newContext();
    const elsewhere = await other.newPage();
    await elsewhere.goto(add.href);
    await elsewhere.waitForURL((url) => url.pathname === "/exhbts/new");
    await expect(elsewhere.getByRole("heading", { level: 1, name: "Add a project to your exhbt" })).toBeVisible();
    await other.close();
  });
});

test.describe("Check your email", () => {
  const next = "/roadmap/00000000-0000-4000-8000-000000000000?view=projects";

  test("after Create account: a new link that confirms the address, with it filled in, or a different address; next is kept both ways", async ({ page, hasTouch }) => {
    const email = uniqueEmail("check");
    // The live site's page (on a development server a new account is signed in at once), at the address the sign-up
    // action sends it to.
    await page.goto(checkEmailHref(email, "confirm", next));
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    // One line true of the link, whether or not the account has a password: nothing about logging in with one after.
    await expect(page.getByText(new RegExp(`^We sent a link to ${escape(email)}\\. Open it to confirm your address\\. It works once, on any device, for an hour\\.$`))).toBeVisible();
    await expect(page.getByText(/password/)).toHaveCount(0);
    // A new account has no older link to stop, so nothing says to look for the newest email.
    await expect(page.getByText(NEWEST)).toHaveCount(0);
    // A new link comes from Email me a link's form, marked, so that it is the confirming one again: on the live site an
    // ordinary log-in link would clear the password they chose. Nobody types it again either way.
    await expect(page.getByText(/^If it hasn.t arrived, check spam, or we can send a new link\.$/)).toBeVisible();
    await expect(page.getByText(/create your account again/)).toHaveCount(0);
    const again = page.getByRole("link", { name: "we can send a new link", exact: true });
    expect(await again.getAttribute("href")).toBe(emailLinkHref(next, email, true));
    expect(parts(await page.getByRole("link", { name: "Use a different address" }).getAttribute("href"))).toEqual({ path: "/login/new", next, email: null });

    await press(again, hasTouch);
    await atEmailLink(page, next, email);
    await press(page.getByRole("button", { name: "Email me a link" }), hasTouch);
    // The same page, which now has an older link to speak of, and asks for the same kind of link again.
    await page.waitForURL(/\/check-email\?/);
    expect(new URL(page.url()).searchParams.get("kind")).toBe("again");
    // Either link logs them in: the confirming one, or a log-in link for an address with nothing left to confirm.
    await expect(page.getByText(new RegExp(`^We sent a link to ${escape(email)}\\. Open it to log in\\. It works once, on any device, for an hour\\.$`))).toBeVisible();
    await expect(page.getByText(NEWEST, { exact: true })).toBeVisible();
    expect(await again.getAttribute("href")).toBe(emailLinkHref(next, email, true));
    expect(parts(await page.getByRole("link", { name: "Use a different address" }).getAttribute("href"))).toEqual({ path: "/login/new", next, email: null });
  });

  test("a way back that leaves the site is not kept: the links fall back to where a new account lands", async ({ page }) => {
    await page.goto(`/check-email?${new URLSearchParams({ email: "x@example.com", kind: "confirm", next: "//evil.example/x" })}`);
    const landing = landingAfterSignIn("sign-up", DEFAULT_PORTFOLIO, true);
    expect(parts(await page.getByRole("link", { name: "Use a different address" }).getAttribute("href"))).toEqual({ path: "/login/new", next: landing, email: null });
    expect(parts(await page.getByRole("link", { name: "we can send a new link", exact: true }).getAttribute("href"))).toEqual({ path: "/login/link", next: landing, email: "x@example.com" });
  });

  test("after Email me a link: a new link with the address filled in, or a different address; next is kept both ways", async ({ page, hasTouch }) => {
    const email = uniqueEmail("checklink");
    await page.goto("/login/link?next=/account");
    await page.getByLabel("Email address").fill(email);
    await press(page.getByRole("button", { name: "Email me a link" }), hasTouch);
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    await expect(page.getByText(new RegExp(`^We sent a link to ${escape(email)}\\. Open it to log in\\. It works once, on any device, for an hour\\.$`))).toBeVisible();
    // This link stopped any log-in link sent before it: the page says to open the newest email, and which one to open
    // for somebody who has just made an account with a password.
    await expect(page.getByText(NEWEST_LINK, { exact: true })).toBeVisible();
    expect(new URL(page.url()).searchParams.get("next")).toBe("/account");
    // The same words for the same action after either form.
    await expect(page.getByText(/^If it hasn.t arrived, check spam, or we can send a new link\.$/)).toBeVisible();
    const again = page.getByRole("link", { name: "we can send a new link", exact: true });
    expect(parts(await again.getAttribute("href"))).toEqual({ path: "/login/link", next: "/account", email });
    expect(parts(await page.getByRole("link", { name: "Use a different address" }).getAttribute("href"))).toEqual({ path: "/login/link", next: "/account", email: null });

    await press(again, hasTouch);
    await page.waitForURL(/\/login\/link\?/);
    await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toHaveValue(email);
  });
});

test.describe("Create an account, for an address that is already an account", () => {
  test("the answer offers Email me a link, with the address and the way back kept", async ({ page, hasTouch }) => {
    await asItWas(page);
    // On the live site this is also an address given at a roadmap's gate: the roadmap email's link made it an account.
    const email = uniqueEmail("exists");
    await page.goto(signUpHref("/account"));
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await createAccount(page, hasTouch, email);
    // On the account page itself before signing out: until it is there, the sign-up's own redirect is still to come
    // and aborts the next page.goto. Matched exactly: the sign-up page's address carries "/account" in its next, and
    // its heading, "Create an account", holds "Account".
    await page.waitForURL((url) => url.pathname === "/account");
    await expect(page.getByRole("heading", { level: 1, name: "Account", exact: true })).toBeVisible();
    await page.waitForLoadState("load");
    await page.context().clearCookies();
    await asItWas(page);

    await page.goto(signUpHref("/exhbts/new", email));
    await atSignUp(page, "/exhbts/new", email);
    await createAccount(page, hasTouch);
    // An address from a roadmap's gate has no password, so the answer names none.
    await expect(page.getByText("An account with that email already exists. Log in, or we can email you a link.", { exact: true })).toBeVisible();
    await expect(page.getByText(/with its password/)).toHaveCount(0);
    const link = page.locator("#main").getByRole("link", { name: "Email me a link", exact: true });
    expect(parts(await link.getAttribute("href"))).toEqual({ path: "/login/link", next: "/exhbts/new", email });
    await press(link, hasTouch);
    await page.waitForURL(/\/login\/link\?/);
    await expect(page.getByRole("heading", { level: 1, name: "Email me a link" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toHaveValue(email);
  });
});

test.describe("The terms and the privacy policy at the form", () => {
  // Each page that can make an account (app/(app)/login/AgreeLine.tsx): Create an account, Log in (a first Google log-in
  // makes one) and Email me a link (a link to a new address makes one). Not only the footer's links.
  for (const [path, button] of [
    ["/login/new", "Create account"],
    ["/login", "Log in"],
    ["/login/link", "Email me a link"],
  ] as const) {
    test(`${path} says what continuing agrees to, under the form's button, with both links`, async ({ page }) => {
      await page.goto(path);
      const line = page.locator("#main").locator("[data-agree-line]");
      await expect(line).toHaveCount(1);
      await expect(line).toHaveText("By continuing you agree to the terms. The privacy policy says how we use your data.");
      await expect(line.getByRole("link", { name: "terms", exact: true })).toHaveAttribute("href", "/legal/terms");
      await expect(line.getByRole("link", { name: "privacy policy", exact: true })).toHaveAttribute("href", "/legal/privacy");
      // Right under the form's button, where the eye is as it is pressed.
      const submit = (await page.locator("#main").getByRole("button", { name: button, exact: true }).boundingBox())!;
      const box = (await line.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(submit.y + submit.height);
      // On a phone too (the touch project): the whole line within the window's width.
      expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    });
  }
});
