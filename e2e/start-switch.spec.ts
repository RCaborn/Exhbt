import { expect, test, type Page } from "@playwright/test";
import { APP_HOST, toolRedirectUrl } from "../lib/hosts";
import { legalUpdatedLabel } from "../lib/legal";
import { startSwitchFor, type StartFacts, type StartSwitch } from "../lib/start-switch";
import { backToBuild } from "../lib/start-types";
import { asItWas } from "./as-it-was";
import { buildAhead, buildRoadmap, NO_ONES_ID, uniqueEmail, unlockProjects, waitForResult } from "./helpers";

/**
 * The switch for the start at /build (decision 0045): the rule as production runs it, then what each of its three
 * places changes, through /dev/start, a development-only cookie that stands in for EXHBT_START for one browser. The
 * tests' server has it on, as the live site has, so a test of the switch off says so (as-it-was.ts).
 */

/** Everything a page's answer says. Next sends a piece of its data in base64 when the piece ends inside a letter such as a curly quote. */
const told = (html: string) => html + [...html.matchAll(/\[3,\\?"([A-Za-z0-9+/=]+)\\?"\]/g)].map((m) => Buffer.from(m[1]!, "base64").toString("utf8")).join("\n");

test.describe("the rule, run directly", () => {
  const live: StartFacts = { variable: undefined, production: true, phase2: true };
  test("off unless the variable says quiet or on, and off without Phase 2", () => {
    for (const variable of [undefined, "", "off", "ON", "true", "1", " on"]) expect(startSwitchFor({ ...live, variable }), String(variable)).toBe("off");
    expect(startSwitchFor({ ...live, variable: "quiet" })).toBe("quiet");
    expect(startSwitchFor({ ...live, variable: "on" })).toBe("on");
    expect(startSwitchFor({ ...live, variable: "on", phase2: false })).toBe("off");
  });

  test("the development cookie is never read in production", () => {
    expect(startSwitchFor({ ...live, devCookie: "on" })).toBe("off");
    expect(startSwitchFor({ ...live, variable: "on", devCookie: "off" })).toBe("on");
    expect(startSwitchFor({ ...live, production: false, devCookie: "on" })).toBe("on");
    expect(startSwitchFor({ ...live, production: false, variable: "on", devCookie: "junk" })).toBe("on");
  });

  test("an admin's pass opens it where it is off, and never moves it further than quiet", () => {
    expect(startSwitchFor({ ...live, pass: true })).toBe("quiet");
    expect(startSwitchFor({ ...live, variable: "quiet", pass: true })).toBe("quiet");
    expect(startSwitchFor({ ...live, variable: "on", pass: true })).toBe("on");
    expect(startSwitchFor({ ...live, phase2: false, pass: true })).toBe("off");
  });

  test("www sends /build to the app host with its query, and leaves it alone while the switch is off", () => {
    const go = (path: string, open: boolean, search = "") => toolRedirectUrl("www.exhbt.co.uk", path, search, true, open);
    expect(go("/build", true, "?from=roadmap&roadmap=abc")).toBe(`https://${APP_HOST}/build?from=roadmap&roadmap=abc`);
    expect(go("/build", false)).toBeNull();
    expect(go("/buildings", true)).toBeNull();
    expect(go("/login", false)).toBe(`https://${APP_HOST}/login`);
    expect(toolRedirectUrl("priya.exhbt.co.uk", "/build", "", true, true)).toBeNull();
  });
});

const say = async (page: Page, to: StartSwitch, kind: "page" | "steps" = "page") => {
  await page.request.get(`/dev/portfolio-kind?kind=${kind}`, { maxRedirects: 0 });
  await page.request.get(`/dev/start?switch=${to}`, { maxRedirects: 0 });
};
/** A page's words as the server sends them: no scripts, which differ on every request, and no tags. */
const words = async (page: Page, path: string) =>
  (await (await page.request.get(path)).text())
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

test.describe("what each place changes", () => {
  test.beforeAll(async ({ request }) => {
    test.setTimeout(300_000);
    await buildAhead(request, ["/build", "/", "/legal/privacy", "/legal/cookies", "/legal/terms", "/login/new", "/login", "/roadmap/new", `/roadmap/${NO_ONES_ID}`, "/api/build/state", "/api/build/link", "/api/build/event", "/auth/callback"]);
  });

  test("off: /build and its routes aren't there, and no page says a word about it", async ({ page }) => {
    await asItWas(page);
    const missing = async () => {
      expect((await page.request.get("/build")).status()).toBe(404);
      expect((await page.request.get("/api/build/state")).status()).toBe(404);
      expect((await page.request.post("/api/build/link", { data: { names: ["priya"] } })).status()).toBe(404);
      expect((await page.request.post("/api/build/event", { data: { name: "build_started", files: 1 } })).status()).toBe(404);
    };
    await missing();
    // Not to somebody signed in either.
    await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("off"))}&next=/account`);
    await missing();
    await page.context().clearCookies();
    await asItWas(page);

    await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 });
    for (const path of ["/", "/legal/privacy", "/legal/cookies", "/legal/terms", "/login/new"]) {
      const html = await (await page.request.get(path)).text();
      expect(html, path).not.toMatch(/["'=]\/build\b/);
      expect(html, path).not.toMatch(/start by building your exhbt|page where you start your exhbt/);
    }
    // The three legal dates stay where they were.
    expect(await words(page, "/legal/privacy")).toContain(`Last updated ${legalUpdatedLabel("privacy")}.`);
    expect(await words(page, "/legal/cookies")).toContain(`Last updated ${legalUpdatedLabel("cookies")}.`);
    expect(await words(page, "/legal/terms")).toContain(`Last updated ${legalUpdatedLabel("terms")}.`);
    const answer = await page.request.post("/dev/start", { data: { save: { name: "Priya" } } });
    expect(await answer.json()).toMatchObject({ ok: false });
  });

  test("quiet: /build answers, out of search, nothing leads to it, and the legal pages say what it keeps", async ({ page }) => {
    await say(page, "off");
    const before = { home: await words(page, "/"), terms: await words(page, "/legal/terms"), join: await words(page, "/login/new") };
    await say(page, "quiet");
    const res = await page.goto("/build");
    expect(res?.status()).toBe(200);
    expect(await page.locator("meta[name=robots]").getAttribute("content")).toBe("noindex, nofollow");
    await expect(page.locator("main[data-start=signed-out]")).toHaveCount(1);
    // Its own bare frame: no header and no footer of the site's.
    await expect(page.getByRole("banner")).toHaveCount(0);
    await expect(page.getByRole("contentinfo")).toHaveCount(0);

    expect({ home: await words(page, "/"), terms: await words(page, "/legal/terms"), join: await words(page, "/login/new") }).toEqual(before);
    expect(await (await page.request.get("/")).text()).not.toMatch(/["'=]\/build\b/);
    const privacy = await words(page, "/legal/privacy");
    expect(privacy).toContain("If you start by building your exhbt: your name, the job or industry you want");
    expect(privacy).toContain("check or claim a link, draft a project");
    const cookies = await words(page, "/legal/cookies");
    expect(cookies).toContain("keeps your answers and the files you chose in this browser for up to 7 days");
    expect(cookies).toContain(`Last updated ${legalUpdatedLabel("cookies", true)}.`);
  });

  test("a person signed in is sent nowhere by the server", async ({ page }) => {
    await say(page, "quiet");
    await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("stay"))}&next=/account`);
    const res = await page.request.get("/build?step=make", { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain('data-start="signed-in"');
  });

  test("on: Home's button and a new account go to /build, and a log-in stays as it was", async ({ page }) => {
    await say(page, "on");
    await page.goto("/");
    // Each is a form or a link: both of Home's go to the start and say so.
    await expect(page.locator('main, #main').first().getByRole("button", { name: "Build your exhbt" }).or(page.getByRole("link", { name: "Build your exhbt" })).first()).toBeVisible();
    expect(await (await page.request.get("/")).text()).toContain('action="/build"');
    await page.goto("/login/new");
    await expect(page.locator("form input[name=next]").first()).toHaveValue("/build");
    await page.goto("/login");
    for (const next of await page.locator("form input[name=next]").all()) await expect(next).toHaveValue("/portfolio");
    // Somewhere to go already: it wins.
    await page.goto("/login/new?next=%2Froadmap");
    await expect(page.locator("form input[name=next]").first()).toHaveValue("/roadmap");
  });

  test("on, but with the step builder for everyone: no way in leads there", async ({ page }) => {
    await say(page, "on", "steps");
    expect(await (await page.request.get("/")).text()).not.toMatch(/["'=]\/build\b/);
    await page.goto("/login/new");
    await expect(page.locator("form input[name=next]").first()).toHaveValue("/account");
    expect((await page.request.get("/build")).status()).toBe(200);
  });

  test("a Google log-in that fails goes back to the start for someone who left from it, and only while it is open", async ({ page }) => {
    const from = backToBuild("9b2f6c1e-4d1a-4c1b-8a51-0d2c6f0e7a11");
    const back = async (next: string) => new URL((await page.request.get(`/auth/callback?${new URLSearchParams({ next })}`, { maxRedirects: 0 })).headers().location!, "http://localhost");
    await say(page, "quiet");
    const failed = await back(from);
    // Nobody has signed in, so whose the answers are doesn't come into it.
    expect(failed.pathname + failed.search).toBe("/build?step=make&error=google");
    expect((await back("/portfolio")).pathname).toBe("/login");
    expect((await back("/buildings")).pathname).toBe("/login");
    await say(page, "off");
    const off = await back(from);
    expect(off.pathname).toBe("/login");
    expect(off.searchParams.get("next")).toBe(from);
  });

  test("a roadmap's What next leads to the start until there is a project, and hands it the job", async ({ page, browser }) => {
    await say(page, "on");
    await buildRoadmap(page, { role: "Museum archivist" });
    await waitForResult(page);
    const roadmap = page.url().split("?")[0]!;
    const id = roadmap.split("/").pop()!;
    const add = page.locator("#main").getByRole("link", { name: "Add a project", exact: true });
    await page.goto(`${roadmap}?view=next`);
    await expect(add).toHaveAttribute("href", `/build?from=roadmap&roadmap=${id}`);

    // The page it leads to is told the job, for the browser that made the roadmap and nobody else.
    const from = `/build?from=roadmap&roadmap=${id}`;
    expect(told(await (await page.request.get(from)).text())).toContain("Museum archivist");
    const stranger = await browser.newContext();
    await stranger.request.get("/dev/start?switch=on", { maxRedirects: 0 });
    expect(told(await (await stranger.request.get(from)).text())).not.toContain("Museum archivist");
    for (const junk of ["not-an-id", NO_ONES_ID, "' or 1=1"]) expect((await stranger.request.get(`/build?from=roadmap&roadmap=${encodeURIComponent(junk)}`)).status()).toBe(200);
    await stranger.close();

    // Someone with a project keeps Add a project.
    const name = `next${Date.now().toString(36)}`;
    await page.request.get(`/dev/portfolio?username=${name}&plan=premium&count=1`, { maxRedirects: 0 });
    await page.request.get(`/auth/dev?email=${name}@example.com&next=/account`);
    await page.goto(`${roadmap}?view=next`);
    await expect(add).toHaveAttribute("href", "/exhbts/new");

    // Off, it is as it was for everyone.
    await say(page, "off");
    await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("none"))}&next=/account`);
    await page.goto(`${roadmap}?view=next`);
    await expect(add).toHaveAttribute("href", "/exhbts/new");
  });

  test("logged out after the gate, the roadmap's one press emails a link that opens the start with the job in it", async ({ page }) => {
    test.setTimeout(150_000);
    await say(page, "on");
    await buildRoadmap(page, { role: "Museum archivist" });
    await waitForResult(page);
    const roadmap = page.url().split("?")[0]!;
    await unlockProjects(page, { email: uniqueEmail("start-roadmap") });
    await expect(page.getByRole("button", { name: "Show my projects" })).toHaveCount(0, { timeout: 60_000 });
    await page.goto(`${roadmap}?view=next`);
    await page.locator("#main").getByRole("button", { name: "Email me a link to add a project", exact: true }).click();
    await page.getByRole("link", { name: "Open the sign-in link" }).click();
    await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
    await expect(page).toHaveURL(/\/build\?/);
    await expect(page.locator("main[data-start=signed-in]")).toHaveCount(1);
    for (let i = 0; i < 2 && !(await page.locator("#start-job").count()); i++) {
      if (await page.locator("#start-name").count()) await page.locator("#start-name").fill("Alex McNeil");
      await page.locator(".start-go").click();
      await page.waitForTimeout(500);
    }
    await expect(page.locator("#start-job")).toHaveValue("Museum archivist");
  });

  test("/api/health says which place it is in", async ({ page }) => {
    for (const to of ["off", "quiet", "on"] as const) {
      await say(page, to);
      expect(await (await page.request.get("/api/health?only=start")).json()).toEqual({ start: to });
    }
  });
});
