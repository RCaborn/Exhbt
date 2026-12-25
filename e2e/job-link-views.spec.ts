import { APP_HOST, MARKETING_HOST, portfolioHost } from "../lib/hosts";
import { isBot, isVisit } from "../lib/page-views";
import { NORTHFIELD, row, withLinks } from "./fixtures/job-links";
import { expect, openEditor, test, waitReady } from "./portfolio-editor";

// What a job link's "views" count: people who opened it. Until 25 Dec 2026 every request added one, so pasting the link
// into a chat did, and so did its owner looking at it from the editor, and a visitor going back from a project.

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const PREVIEWS = [
  "WhatsApp/2.23.20.0",
  "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
  "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
  "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  "Mozilla/5.0 (Windows NT 6.1; WOW64) SkypeUriPreview Preview/0.5",
  "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
];
const visit = (h: Record<string, string>) => isVisit(new Headers({ "user-agent": CHROME, ...h }));

test("a visit is a person's browser opening the page", () => {
  // From an email or a typed address, which send no referrer, and in a browser too old to say what it fetches.
  expect(visit({ "sec-fetch-dest": "document" })).toBe(true);
  expect(visit({ "user-agent": IPHONE })).toBe(true);
  // From a job board, from the front page of the site, and from the person's own page.
  for (const from of ["https://www.linkedin.com/", `https://${MARKETING_HOST}/`, `https://${portfolioHost("alex")}/`, "about:blank", "not an address"]) {
    expect(visit({ "sec-fetch-dest": "document", referer: from }), from).toBe(true);
  }
  // The browser drew the page as the address was typed, so nothing more is asked of us once it is shown.
  expect(visit({ "sec-fetch-dest": "document", "sec-purpose": "prefetch;prerender" })).toBe(true);
});

test("a robot, a preview, a page fetched ahead, a move inside the site and its owner are not", () => {
  for (const ua of PREVIEWS) {
    expect(isBot(ua), ua).toBe(true);
    expect(visit({ "user-agent": ua }), ua).toBe(false);
  }
  expect(isVisit(new Headers())).toBe(false);
  expect(visit({ "sec-fetch-dest": "empty" })).toBe(false);
  expect(visit({ "sec-fetch-dest": "document", "sec-purpose": "prefetch" })).toBe(false);
  expect(visit({ "sec-fetch-dest": "document", purpose: "prefetch" })).toBe(false);
  expect(visit({ "sec-fetch-dest": "document", referer: `https://${APP_HOST}/` })).toBe(false);
});

test("a pasted link's previews add nothing; an employer who opens it, reads a project and goes back adds one", async ({ page, browser, baseURL }) => {
  const f = withLinks("views");
  await openEditor(page, f);
  await expect(row(page, new RegExp(`^${NORTHFIELD} Live 0 views$`))).toBeVisible();
  const link = `/p/${f.username}/northfield-analyst`;
  for (const ua of PREVIEWS) expect((await page.request.get(link, { headers: { "user-agent": ua } })).status()).toBe(200);

  const employer = await browser.newContext({ baseURL });
  const visitor = await employer.newPage();
  await visitor.goto(link);
  const project = visitor.locator(`a[href^="/p/${f.username}/"]`).filter({ visible: true }).first();
  const opened = await project.getAttribute("href");
  await project.click();
  await expect(visitor).toHaveURL((url) => url.pathname === new URL(opened!, baseURL).pathname);
  await visitor.goBack();
  await expect(visitor).toHaveURL((url) => url.pathname === link);
  await employer.close();

  await page.reload();
  await waitReady(page);
  await expect(row(page, new RegExp(`^${NORTHFIELD} Live 1 view$`))).toBeVisible();
});
