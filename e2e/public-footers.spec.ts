import { expect, test, type Locator } from "@playwright/test";
import { CONTACT_EMAIL } from "../lib/business";
import { MARKETING_HOST, portfolioHost } from "../lib/hosts";
import { asItWas } from "./as-it-was";
import { fullFixture } from "./fixtures/portfolio-pages";
import { freshName } from "./page-editor";

/*
 * The foot of every public portfolio, exhbt and job-link page (audit P8, X3, H11, L9). After the sign-off come two
 * links: our privacy policy, always on our own site, and "Report this page", an email to the address the site
 * publishes (lib/business.ts) with the subject "Report a page" and the page's public address in the body. The
 * person's pages are opened on their own host (<name>.localhost), where a relative link would stay on their site;
 * the address in the email is the page's public one, whichever host it was opened on. The parity gate
 * (e2e/portfolio-parity.spec.ts) holds how the foot looks; this holds where its links go.
 */

const PRIVACY = `https://${MARKETING_HOST}/legal/privacy`;
const report = (address: string) => `mailto:${CONTACT_EMAIL}?subject=Report%20a%20page&body=${encodeURIComponent(address)}`;
/** The test server's address on a name.localhost host (Chromium resolves *.localhost to loopback). */
const on = (baseURL: string, name: string) => baseURL.replace("//localhost", `//${name}.localhost`);

/** The two links in a foot: their names in order, then each one's address. */
async function expectLinks(foot: Locator, address: string) {
  await expect(foot.getByRole("link")).toHaveText(["Build your own roadmap", "Privacy", "Report this page"]);
  await expect(foot.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", PRIVACY);
  await expect(foot.getByRole("link", { name: "Report this page" })).toHaveAttribute("href", report(address));
}

test.describe("Public pages end with Privacy and Report this page", () => {
  test("a portfolio home, an exhbt and a job link each send a report with their own address", async ({ page, request, baseURL }) => {
    const username = freshName("foot");
    const seeded = await request.post("/dev/portfolio-parity", {
      data: {
        ...fullFixture(username, null),
        jobLinks: [{ slug: "northfield-analyst", company: "Northfield Foods", roleTitle: "Graduate Operations Analyst", picks: [{ exhbt: "queue", reason: "A timed trial of a change." }] }],
      },
    });
    expect(seeded.status(), await seeded.text()).toBe(200);
    const site = `https://${portfolioHost(username)}`;

    await page.goto(on(baseURL!, username));
    await expectLinks(page.locator("[data-portfolio-home] footer"), site);

    await page.goto(`${on(baseURL!, username)}/library-seats`);
    await expectLinks(page.getByRole("complementary", { name: "Made with exhbt" }), `${site}/library-seats`);

    await page.goto(`${on(baseURL!, username)}/northfield-analyst`);
    await expectLinks(page.locator("[data-job-page] footer"), `${site}/northfield-analyst`);
  });

  test("the demo portfolio's report names the demo page on our site", async ({ page }) => {
    await asItWas(page);
    await page.goto("/demo");
    await expectLinks(page.locator("[data-portfolio-home] footer"), `https://${MARKETING_HOST}/demo`);
  });
});
