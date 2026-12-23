import { FULL } from "./fixtures/portfolio-pages";
import { READY, expect, fresh, openEditor, setKind, test, uiNow, waitReady } from "./portfolio-editor";
import { buildAhead, buildRoadmap, NO_ONES_ID, waitForResult } from "./helpers";

// Portfolio first's structure, end to end (decision 0031, "The structure"; brief J of docs/briefs/portfolio-first).
// What e2e/portfolio-routes.spec.ts (H's) already proves is not repeated: the list's redirect with its query, the
// exhbt editor's way back, a publish landing at its tile, team invites, roadmap ideas, and ?joined=1 with
// #team-projects all the way into the editor. Sign-in landings and the nav are portfolio-landing's. Here: each
// other address the list is sent to (by the team actions, by emails) followed to what the editor does with it,
// and the same addresses at "steps", where the list draws them as it always has.
//
// Waiting for F's and G's work (the first-run strip, the vision band's button, the draft tile, the publish sheet):
// a new person's first journey, the publish sheet on Free and Premium.

/** Follows `/exhbts<rest>` (a redirect at "page") from another page, so even a hash alone loads it. */
async function arrive(page: import("@playwright/test").Page, rest: string) {
  await page.goto("/account");
  await page.goto(`/exhbts${rest}`);
}

test.describe("Where the exhbts list's addresses arrive, at page", () => {
  test("?full=1 arrives at the editor with the plan's reason ready for the Add tile, and nothing opens", async ({ page }) => {
    await openEditor(page, fresh(FULL, "stfull"));
    await arrive(page, "?full=1");
    await waitReady(page);
    await expect.poll(async () => (await uiNow(page)).full).toBe(true);
    expect((await uiNow(page)).sheet).toBeNull();
    await expect.poll(() => page.evaluate(() => location.pathname + location.search)).toBe("/portfolio");
  });

  test("?left=1 opens Team with the note about leaving, and the note's words stay until Team closes", async ({ page }) => {
    await openEditor(page, fresh(FULL, "stleft"));
    await arrive(page, "?left=1#team-projects");
    await waitReady(page);
    await expect.poll(async () => (await uiNow(page)).sheet).toBe("team");
    expect((await uiNow(page)).team).toBe("left");
    await expect.poll(() => page.evaluate(() => location.pathname + location.search + location.hash)).toBe("/portfolio?left=1");
  });

  test("#team-projects alone, as sent emails carry it, opens Team with no note", async ({ page }) => {
    await openEditor(page, fresh(FULL, "sthash"));
    await arrive(page, "#team-projects");
    await waitReady(page);
    await expect.poll(async () => (await uiNow(page)).sheet).toBe("team");
    expect((await uiNow(page)).team).toBeNull();
    await expect.poll(() => page.evaluate(() => location.pathname + location.search + location.hash)).toBe("/portfolio");
  });
});

test.describe("The same addresses at steps", () => {
  test("the list draws them as it always has: the notes after joining and leaving, and no editor", async ({ page }) => {
    await openEditor(page, fresh(FULL, "ststeps"));
    await setKind(page, "steps");
    for (const [rest, note] of [
      // TEAM_SAID in components/team/TeamPanel.tsx (a server-only module, so its opening words are matched here).
      ["?joined=1#team-projects", /^You're on the team\./],
      ["?left=1#team-projects", /^You've left the project\./],
    ] as const) {
      await arrive(page, rest);
      await expect(page).toHaveURL(new RegExp(`/exhbts\\${rest.split("#")[0]}`));
      await expect(page.getByRole("heading", { level: 1, name: "Your projects" })).toBeVisible();
      await expect(page.locator("[data-said]")).toHaveText(note);
      await expect(page.locator(READY)).toHaveCount(0);
    }
  });
});

test.describe("A roadmap idea, signed out, at page: the one-press way in (lib/roadmap/chosen.ts)", () => {
  // In the order the test goes to them. The roadmap's page gives its answer 20 seconds, and a server still building the
  // route that writes it can take longer.
  test.beforeAll(async ({ request }) => {
    test.setTimeout(600_000);
    await buildAhead(request, [
      "/dev/portfolio-kind?kind=page",
      "/roadmap/new",
      `/roadmap/${NO_ONES_ID}`,
      `/api/roadmap/${NO_ONES_ID}/generate`,
      `/api/roadmap/${NO_ONES_ID}/ideas`,
      "/check-email",
      "/exhbts/new",
      "/portfolio",
      "/api/pv",
    ]);
  });

  test("after the gate, one press emails a link; the link logs in back on that idea, marked; Add as an exhbt lands on the portfolio with the draft in the band", async ({ page }) => {
    test.slow();
    await setKind(page, "page");
    // The unique part before any "+": the email limit reads sam+1@ and sam+2@ as one inbox (lib/login-limits.ts).
    const email = `pe-oneidea${Date.now()}${Math.floor(Math.random() * 1e4)}@example.com`;
    await buildRoadmap(page);
    await waitForResult(page);
    const roadmap = new URL(page.url()).pathname;
    await page.goto(`${roadmap}?view=projects`);
    await expect(page.getByRole("heading", { level: 1, name: "Your project ideas" })).toBeVisible();
    await expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();
    await page.getByLabel("Name").fill("Priya Shah");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Show my projects" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Projects to close your gaps" })).toBeVisible();

    // One press on an idea: Check your email, and the email's link (the development server's stand-in for it).
    const pressable = page.getByRole("button", { name: /^Email me a link to add it as a project: / });
    const card = page.getByRole("listitem").filter({ has: pressable }).first();
    const title = (await card.getByRole("heading", { level: 2 }).innerText()).trim();
    await card.getByRole("button", { name: /^Email me a link to add it as a project: / }).click();
    await page.waitForURL(/\/check-email\?/);
    await page.getByRole("link", { name: "Open the sign-in link" }).click();

    // Logged in, back on the ideas at the one chosen, marked; at page its button names the portfolio.
    await page.waitForURL((url) => url.pathname === roadmap && url.searchParams.get("view") === "projects");
    const chosen = page.getByRole("listitem").filter({ hasText: "You chose this idea." });
    await expect(chosen.getByRole("heading", { level: 2 })).toHaveText(title);
    await chosen.getByRole("button", { name: /^Add as a project to your exhbt/ }).click();

    // A first exhbt lands on the portfolio, where it lives: the editor, with the draft in the band and the address's
    // ?at= taken out once acted on.
    await page.waitForURL(/\/portfolio\?at=[0-9a-f-]{36}$/, { waitUntil: "commit" });
    await waitReady(page);
    await expect(page.locator(`${READY} [data-section="featured"]`)).toContainText(title.slice(0, 40));
    await expect.poll(() => new URL(page.url()).search).toBe("");
  });
});
