import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { ENTITLEMENTS } from "../lib/entitlements";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import type { Chart } from "../lib/exhbt/charts";
import { opening, OPENING } from "../lib/jobs/phrase";
import { NEW_THEMES } from "../lib/every-theme";
import { JOB, jobPage, MISSING, PICKS, REASON, type JobPick } from "./fixtures/tiles/job";
import { choosePage, expect, fresh, JOB_CANVAS, seed, setKind, signIn, test, undoLabel, waitReady, waitSaved, type Seeded } from "./portfolio-editor";

/*
 * A page for a job made of tiles (decision 0049): what an employer sees and is never sent, and how the student checks the
 * matches, turns the link on and puts the advert's order back. A link's page is one of tiles because of what is stored with
 * it, whatever the switch says. The last two check what a new link is made as with tiles off, and with them on. The rules with no page in them are job-tiles-rules.spec.ts's and
 * jobs-phrase.spec.ts's, and sizing by hand is tiles-hand.spec.ts's. No real AI: the stand-in answers.
 */

test.slow(); // each opens the editor or several pages, and the first to ask for one waits while it is built

/** What the page says while a match is printed. */
const AUTO = "Matched to your advert automatically by Exhbt.";
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const TILES_ON = process.env.EXHBT_TILES === "on";
const PHONE = { width: 390, height: 844 };
const nameOf = (tag: string) => fresh({ username: "x" } as never, tag).username;
type Options = Parameters<typeof jobPage>[2];

async function store(page: Page, tag: string, opts: Options = {}, look: string | null = "exhbt2"): Promise<Seeded & { path: string }> {
  const s = await seed(page, await jobPage(nameOf(tag), look, opts));
  return { ...s, path: `/p/${s.username}/${JOB.slug}` };
}
const job = (page: Page) => page.locator("[data-job-page]");
const marks = async (page: Page, within = "[data-job-page]") => (await page.locator(`${within} .hg-ask mark, ${within} [data-mention] mark`).allInnerTexts()).map((t) => t.trim());
const sizes = (page: Page) => page.locator("[data-job-page] .hg-tile").evaluateAll((l) => l.map((t) => Number((t as HTMLElement).dataset.z)));
const status = async (page: Page, path: string) => (await page.request.get(path)).status();

/** The student's editor on this link's page. */
async function openJob(page: Page, tag: string, opts: Options = {}, look: string | null = "exhbt2") {
  const s = await store(page, tag, { status: "off", ...opts }, look);
  await setKind(page, "page");
  await signIn(page, s.username);
  await waitReady(page);
  const id = await page.evaluate(() => Object.keys(window.__portfolioEditor!.jobs())[0]!);
  await page.goto(`/portfolio?job=${id}`);
  await waitReady(page);
  await expect(page.locator(`${JOB_CANVAS} [data-job-page]`)).toBeVisible();
  return { ...s, id };
}
const list = (page: Page) => page.locator("[data-matches]");
const box = (page: Page, phrase: string) => list(page).getByRole("checkbox", { name: phrase });
const copy = (page: Page) => page.locator("[data-job-bar]").getByRole("button", { name: "Copy link" });

test.describe("What an employer sees", () => {
  test("the advert's own phrases, each on the project that shows it, the closest project largest, and one line that says who matched them", async ({ page }) => {
    const { path, ids } = await store(page, "see");
    await page.goto(path);
    await expect(job(page).locator("[data-advert]")).toHaveText("From your advert, next-day forecasts and machine learning.");
    expect(await marks(page)).toEqual(["next-day forecasts", "machine learning"]);
    expect(await sizes(page)).toEqual([4, 3, 1, 1]);
    await expect(job(page).getByText(AUTO)).toHaveCount(1);
    // Full marks the step among its steps; Large puts it on the line into the graph.
    await expect(job(page).locator(`[data-card="${ids.power}"] mark`).filter({ hasText: "Tested on an unseen winter" })).toHaveCount(1);
    await expect(job(page).locator(`[data-card="${ids.galaxies}"]`)).toContainText("Trained on 160,000 galaxies");
    // Not one line on the page is the AI's about why they fit.
    await expect(job(page)).not.toContainText("Why it fits");
    // The page's one h1 is whose it is, and the job is under it.
    await expect(job(page).locator("h1")).toHaveText("Alex McNeil");
    await expect(job(page)).toContainText("For Skerrow Energy, demand forecaster");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("beside today's chart, the words over the step that answers the advert keep their column", async ({ page }) => {
    const made = await jobPage(nameOf("plain"), "exhbt2", { picks: PICKS.slice(0, 2) });
    const chart: Chart = { kind: "line", title: "Error by survey", series: ["Colours alone", "Colours and shapes"], rows: ["2023", "2024", "2025", "2026"].map((label, j) => ({ label, values: [9.1 - j, 8.4 - j * 1.6] })) };
    const plain = (doc: ExhbtDoc) => ({ ...doc, sections: doc.sections.map((s) => (s.kind === "graph" ? { id: s.id, kind: s.kind, chart } : s)) });
    const exhbts = made.exhbts.map((e) => (e.key === "galaxies" ? { ...e, doc: plain(e.doc as ExhbtDoc) } : e));
    const s = await seed(page, { ...made, exhbts });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/p/${s.username}/${JOB.slug}`);
    const tile = job(page).locator(`[data-card="${s.ids.galaxies}"] .hg-tile`);
    await expect(tile.locator(".hg-fig[data-simple]")).toBeVisible();
    await expect(tile).toContainText("Trained on 160,000 galaxies");
    const [words, chartAt] = [(await tile.locator(".hg-tx").boundingBox())!, (await tile.locator(".hg-fig").boundingBox())!];
    // They stood in 38 pixels, a letter or two to a line, and ran into the chart.
    expect(words.width).toBeGreaterThan(200);
    expect(words.x + words.width <= chartAt.x + 1 || words.y + words.height <= chartAt.y + 1, "side by side, or one over the other").toBe(true);
  });

  for (const shows of ["today's chart", "a picture"] as const)
    test(`with four projects the second stands upright, and its words over ${shows} never lie on it`, async ({ page }) => {
      const made = await jobPage(nameOf(shows === "a picture" ? "uppic" : "upchart"), "exhbt2", { picks: PICKS.slice(0, 2) });
      const chart: Chart = { kind: "bar", title: "Typical error in distance", highlight: 2, rows: [{ label: "Template fitting", value: 0.038 }, { label: "Nearest neighbours", value: 0.024 }, { label: "Gradient boosting", value: 0.019 }] };
      const figure = shows === "a picture" ? { id: "image-1", kind: "image", fileId: "x", alt: "Four pictures of one galaxy", caption: [], w: 1200, h: 800 } : { id: "graph-1", kind: "graph", chart };
      const other = (doc: ExhbtDoc) => ({ ...doc, sections: [...doc.sections.filter((s) => s.kind !== "graph" && s.kind !== "image"), figure] }) as ExhbtDoc;
      const s = await seed(page, { ...made, exhbts: made.exhbts.map((e) => (e.key === "galaxies" ? { ...e, doc: other(e.doc as ExhbtDoc) } : e)) });
      for (const width of [1440, 1240, 1024]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/p/${s.username}/${JOB.slug}`);
        const tile = job(page).locator(`[data-card="${s.ids.galaxies}"] .hg-tile`);
        await expect(tile).toHaveAttribute("data-lay", "stack");
        await expect(tile).toContainText("Trained on 160,000 galaxies");
        await expect(tile.locator(".hg-fig")).toBeVisible();
        const [whole, fig, step] = [(await tile.boundingBox())!, (await tile.locator(".hg-fig").boundingBox())!, (await tile.getByText("Trained on 160,000 galaxies").last().boundingBox())!];
        // The block of words had no height, so the chart began behind the heading.
        expect(step.y + step.height, `the step ends above ${shows} at ${width}`).toBeLessThanOrEqual(fig.y + 1);
        expect(fig.y + fig.height, `${shows} ends inside its tile at ${width}`).toBeLessThanOrEqual(whole.y + whole.height + 1);
      }
    });

  test("nothing the student alone is told is in the page, its data or its link picture", async ({ page }) => {
    const secret = { missing: "KEPTMISSING", waits: "KEPTWAITING talks", no: "KEPTCLEARED", stale: "KEPTSTALE", step: "KEPTSTEP since rewritten" };
    const picks: JobPick[] = [
      { ...PICKS[0]!, yes: false, asks: secret.no },
      { ...PICKS[1]!, by: secret.step, asks: secret.stale },
      { ...PICKS[2]!, asks: secret.waits },
      { ...PICKS[3]!, yes: true },
    ];
    const { path, username, ids } = await store(page, "private", { picks, missing: secret.missing });
    const res = await page.request.get(path);
    expect(res.status()).toBe(200);
    // The whole of what is sent: the markup, and the data React sends with it, which in development holds every server part's props.
    const sent = await res.text();
    expect(sent).toContain("From your advert,");
    expect(sent).toContain("Python");
    for (const word of ["KEPT", REASON, "listingText", "listingUrl", '"matched"', '\\"matched\\"']) expect(sent, word).not.toContain(word);
    // What a browser asks for when a link to it is followed.
    const rsc = await page.request.get(path, { headers: { RSC: "1" } });
    for (const word of ["KEPT", REASON]) expect(await rsc.text(), word).not.toContain(word);
    // A page for a job names no picture of its own for a link to it, and has none at the address a project's would be.
    await page.goto(path);
    for (const p of await page.locator('meta[property^="og:"], meta[name^="twitter:"], meta[name="description"]').evaluateAll((l) => l.map((m) => m.getAttribute("content") ?? ""))) expect(p).not.toMatch(/KEPT|PRIVATE|Skerrow/);
    expect(await status(page, `${path}/preview.png`)).toBe(404);
    // Nor do the pages it leads to.
    for (const other of [`/p/${username}`, `/p/${username}/power?for=${JOB.slug}`]) expect(await (await page.request.get(other)).text(), other).not.toMatch(/KEPT|PRIVATEREASON/);
    expect(ids.power).toBeTruthy();
  });

  test("a phrase goes to its tile and lights it, by mouse and by keyboard, and still goes there with no script", async ({ page, browser, baseURL }) => {
    const { path, ids } = await store(page, "press");
    await page.goto(path);
    const phrase = job(page).locator("[data-advert]").getByRole("link", { name: "machine learning" });
    const tile = job(page).locator(`[data-card="${ids.galaxies}"]`);
    await phrase.click();
    await expect(tile).toHaveAttribute("data-lit", "");
    await expect(tile).toBeInViewport({ ratio: 0.5 });
    await expect(tile).not.toHaveAttribute("data-lit", "");
    await page.evaluate(() => scrollTo(0, 0));
    await phrase.focus();
    await page.keyboard.press("Enter");
    await expect(tile.locator("a").first()).toBeFocused();

    const plain = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL!, viewport: { width: 1280, height: 800 } });
    const quiet = await plain.newPage();
    await quiet.goto(path);
    await expect(quiet.locator(`#p-${ids.galaxies} svg:visible`).first()).toBeVisible();
    await quiet.locator("[data-advert] a").nth(1).click();
    expect(new URL(quiet.url()).hash).toBe(`#p-${ids.galaxies}`);
    await plain.close();
  });

  test("on a phone the closest project comes before the bio, with its number on the first screen, and nothing runs off the side", async ({ page }) => {
    await page.setViewportSize(PHONE);
    const { path } = await store(page, "phone");
    await page.goto(path);
    const at = async (sel: string) => (await job(page).locator(sel).first().boundingBox())!;
    const [number, first, bio, second] = [await at(".hg-n"), await at("[data-card]"), await at("[data-intro]"), await at("[data-card] + [data-card]")];
    expect(number.y + number.height).toBeLessThanOrEqual(PHONE.height);
    expect(first.y + first.height).toBeLessThanOrEqual(bio.y);
    expect(bio.y).toBeLessThan(second.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);
  });

  test("a step since rewritten takes its match with it, and with none left the page says nothing of the advert", async ({ page }) => {
    const { path } = await store(page, "stale", { picks: PICKS.map((p) => (p.by ? { ...p, by: "A step since rewritten" } : { ...p, asks: undefined })) });
    await page.goto(path);
    await expect(job(page).locator(".hg-tile")).toHaveCount(4);
    await expect(job(page).locator("[data-advert], [data-auto], mark")).toHaveCount(0);
  });

  test("a link made before tiles keeps its page, reasons and all", async ({ page }) => {
    const fixture = await jobPage(nameOf("older"), "exhbt2");
    const link = fixture.jobLinks![0] as unknown as Record<string, unknown>;
    delete link.matched;
    delete link.missing;
    link.picks = PICKS.map(({ exhbt, reason }) => ({ exhbt, reason }));
    const s = await seed(page, fixture);
    await page.goto(`/p/${s.username}/${JOB.slug}`);
    await expect(job(page)).toBeVisible();
    await expect(page.locator("[data-job-tiles], .hg-tile, [data-advert]")).toHaveCount(0);
    await expect(job(page).locator("[data-reason]")).toHaveCount(4);
    await expect(job(page).locator("[data-reason]").first()).toHaveText(`Why it fits (written automatically by Exhbt): ${REASON} one`);
  });

  test("in an earlier look, which has no wall, each card says what in the advert it shows", async ({ page }) => {
    const { path } = await store(page, "earlier", {}, "exhbt");
    await page.goto(path);
    await expect(job(page).locator("[data-advert]")).toHaveText("From your advert, next-day forecasts and machine learning.");
    expect(await marks(page)).toEqual(["next-day forecasts", "machine learning"]);
    await expect(job(page).getByText(AUTO)).toHaveCount(1);
    await expect(job(page)).not.toContainText("Why it fits");
    await expect(page.locator(".hg-tile")).toHaveCount(0);
  });

  for (const theme of NEW_THEMES) {
    test(`${theme.name}: readable, inside the window and the right way up on a phone and a laptop`, async ({ page }) => {
      const { path } = await store(page, `look${theme.id}`, {}, theme.id);
      for (const size of [PHONE, { width: 1280, height: 800 }]) {
        await page.setViewportSize(size);
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        await expect(job(page).locator("[data-advert]")).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).include("[data-job-page]").withTags(WCAG).analyze();
        expect(violations.map((v) => `${size.width} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(", ")}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${size.width} wide`).toBeLessThanOrEqual(0);
        // No phrase, name, number or heading is cut or runs out of its own tile.
        const out = await job(page).evaluate((root) =>
          [...root.querySelectorAll<HTMLElement>(".hg-tile")].flatMap((t) => {
            const b = t.getBoundingClientRect();
            return [...t.querySelectorAll<HTMLElement>("mark, .hg-n, .hg-t, .hg-l, .hg-ask")].filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 1 && (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1);
            }).map((el) => el.textContent);
          }),
        );
        expect(out).toEqual([]);
      }
    });
  }

  test("on paper it is one A4 sheet", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "only Chromium can write a PDF here");
    const { path } = await store(page, "paper");
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    // A sheet is as narrow as a phone's page is wide, and has a laptop's wall on it: the words over the tiles, and the closest project across the page.
    await page.setViewportSize({ width: 718, height: 1000 });
    await page.emulateMedia({ media: "print" });
    const at = async (sel: string) => (await job(page).locator(sel).first().boundingBox())!;
    const [bio, first] = [await at("[data-intro]"), await at("[data-card]")];
    expect(bio.width).toBeGreaterThan(250);
    expect(bio.y + bio.height).toBeLessThan(first.y);
    expect(first.width).toBeGreaterThan(600);
    await page.emulateMedia({ media: null });
    const pdf = (await page.pdf({ format: "A4", printBackground: true })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g)!.length).toBe(1);
  });
});

test.describe("What the student checks before it goes out", () => {
  test("the link is off until Copy link is pressed, with their answers as they stand", async ({ page, context, browserName }) => {
    if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const { path, username } = await openJob(page, "copy");
    expect(await status(page, path)).toBe(404);
    await expect(list(page)).toContainText(`Check 4 matches. No project shows ${MISSING}. Only you see this.`);
    // The list stands over the link, open while it hasn't gone out.
    const order = await page.evaluate(() => document.querySelector("[data-matches]")!.compareDocumentPosition(document.querySelector("[data-job-bar]")!) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(order).toBeTruthy();
    await expect(page.locator("[data-job-bar]")).toContainText("Copy link turns it on.");
    // The step that answers the advert is marked in the look's own way, with no outline of the editor's round it.
    await expect(page.locator(`${JOB_CANVAS} .hg-tile [data-answers]`).first()).toHaveCSS("outline-style", "none");
    for (const [phrase, on] of [["next-day forecasts", true], ["machine learning", true], ["present to site teams", false], ["Python", false]] as const) await expect(box(page, phrase)).toBeChecked({ checked: on });

    await box(page, "present to site teams").check();
    await box(page, "next-day forecasts").uncheck();
    await expect(page.locator(`${JOB_CANVAS} [data-advert]`)).toHaveText("From your advert, machine learning and present to site teams.");
    await copy(page).click();
    await expect(page.getByText("Link on and copied").first()).toBeVisible();
    await expect(page.locator("[data-job-bar]")).toHaveAttribute("data-live", "true");
    if (browserName === "chromium") expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`/${username}/${JOB.slug}`);
    const sent = await page.request.get(path);
    expect(sent.status()).toBe(200);
    const html = await sent.text();
    expect(html).toContain("present to site teams");
    expect(html).not.toContain("next-day forecasts and");
    // Turning it on leaves the list open under the student's hand; the answers are still there after a reload.
    await expect(box(page, "Python")).toBeVisible();
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    expect((await page.request.get(path)).status()).toBe(200);
  });

  test("Undo takes back an answer, and one is saved without the link going out", async ({ page }) => {
    const { path, id } = await openJob(page, "undo");
    await box(page, "Python").check();
    expect(await undoLabel(page)).toBe("ticked Python");
    await box(page, "Python").blur();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(box(page, "Python")).not.toBeChecked();
    await box(page, "machine learning").uncheck();
    await waitSaved(page);
    expect(await status(page, path)).toBe(404);
    await page.goto(`/portfolio?job=${id}`);
    await waitReady(page);
    await expect(box(page, "machine learning")).not.toBeChecked();
    await expect(box(page, "next-day forecasts")).toBeChecked();
  });

  test("as many live links as the plan has: Copy link says so, copies nothing and leaves the link off", async ({ page }) => {
    const f = await jobPage(nameOf("full"), "exhbt2", { status: "off" });
    const [link] = f.jobLinks!;
    f.jobLinks = [link!, ...Array.from({ length: ENTITLEMENTS.max.jobLinksActive }, (_, i) => ({ slug: `other-${i}`, company: `Other ${i}`, roleTitle: "Analyst", picks: [{ exhbt: "power", reason: "" }] }))];
    const s = await seed(page, f);
    await setKind(page, "page");
    await signIn(page, s.username);
    await waitReady(page);
    await choosePage(page, /Skerrow Energy/);
    await expect(list(page)).toBeVisible();
    await copy(page).click();
    await expect(page.locator("[data-job-refused]")).toContainText(/live links/i);
    await expect(page.locator("[data-job-bar]")).toHaveAttribute("data-live", "false");
    expect(await status(page, `/p/${s.username}/${JOB.slug}`)).toBe(404);
  });

  test("Advert's order puts the order and sizes back and leaves the ticks alone", async ({ page }) => {
    const { ids } = await openJob(page, "order");
    const order = () => page.locator(`${JOB_CANVAS} [data-wall-tile]`).evaluateAll((l) => l.map((t) => (t as HTMLElement).dataset.wallTile));
    const start = [ids.power, ids.galaxies, ids.rota, ids.planets];
    await box(page, "Python").check();
    const cover = page.locator(`${JOB_CANVAS} [data-wall-tile="${ids.galaxies}"] [data-wall-cover]`);
    await cover.click();
    const back = page.getByRole("button", { name: "Advert’s order", exact: true });
    await expect(page.locator("[data-wall-tools]")).toBeVisible();
    await expect(back).toHaveCount(0);
    await page.locator('[data-wall-tools] [data-act="up"]').click();
    await page.locator('[data-wall-tools] [data-size="2"]').click();
    await expect.poll(order).toEqual([ids.galaxies, ids.power, ids.rota, ids.planets]);
    // Their size stays with the project, and the others take the size of the place they are in now.
    await expect.poll(() => sizes(page)).toEqual([2, 3, 1, 1]);
    await back.click();
    await expect.poll(order).toEqual(start);
    await expect.poll(() => sizes(page)).toEqual([4, 3, 1, 1]);
    await expect(back).toHaveCount(0);
    await expect(box(page, "Python")).toBeChecked();
  });

  test("the link's own page has the list over the address, and a tick there is the page's", async ({ page }) => {
    const s = await store(page, "settings", { status: "off" });
    await signIn(page, s.username);
    await page.waitForLoadState();
    const id = /\/job-links\/([0-9a-f-]{36})/.exec(await page.content())![1]!;
    await page.goto(`/job-links/${id}`);
    await expect(list(page)).toContainText(`No project shows ${MISSING}.`);
    const [matches, address] = [(await list(page).boundingBox())!, (await page.getByTestId("job-link-address").boundingBox())!];
    expect(matches.y + matches.height).toBeLessThan(address.y);
    // The reasons aren't on the employer's page, so the student isn't told of them.
    await expect(page.locator("[data-pick-reason]")).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    await box(page, "present to site teams").check();
    await expect(box(page, "present to site teams")).toBeChecked();
    await box(page, "machine learning").uncheck();
    await expect(box(page, "machine learning")).not.toBeChecked();
    await expect.poll(async () => (await page.request.get(`/job-links/${id}/preview`)).text()).toContain("present to site teams");
    await page.getByRole("button", { name: "Turn on", exact: true }).click();
    await expect(page.getByRole("button", { name: "Turn off", exact: true })).toBeVisible();
    await page.goto(s.path);
    await expect(job(page).locator("[data-advert]")).toHaveText("From your advert, next-day forecasts and present to site teams.");
  });
});

for (const on of TILES_ON ? [true] : [false, true]) {
  test(on ? "a new link with tiles on is off, matched, and opens where it is checked" : "a new link with tiles off is what it always was", async ({ page }) => {
    if (!TILES_ON && on) await page.request.get("/dev/pages?set=tiles", { maxRedirects: 0 });
    const f = await jobPage(nameOf(on ? "make" : "madeoff"), "exhbt2");
    f.jobLinks = [];
    const s = await seed(page, f);
    await setKind(page, "page");
    await signIn(page, s.username);
    await waitReady(page);
    await page.goto("/job-links/new");
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel("Company", { exact: true }).fill("Skerrow Energy");
    await page.getByLabel("Role title", { exact: true }).fill("Demand forecaster");
    const advert =
      "Skerrow Energy is hiring a demand forecaster to join a team of six. You will use forecasting to plan how much power the network needs on each day of the winter. " +
      "Machine learning helps where a simpler model falls short, and you will explain which one you chose. The team writes SQL every day. " +
      "You will visit sites, listen to the engineers who run them, and turn what they say into a plan that the whole company can follow.";
    await page.getByLabel("Job description", { exact: true }).fill(advert);
    await page.getByRole("radio", { name: /^Clean/ }).check();
    await page.getByRole("button", { name: "Pick my projects" }).click();
    const path = `/p/${s.username}/skerrow-energy`;
    if (!on) {
      await page.waitForURL(/\/job-links\/[0-9a-f-]{36}$/);
      await expect(page.locator("[data-pick-reason]").first()).toBeVisible();
      await expect(list(page)).toHaveCount(0);
      expect(await status(page, path)).toBe(200);
      return;
    }
    await expect(page.locator(`${JOB_CANVAS} [data-job-page]`)).toBeVisible();
    await expect(list(page)).toContainText(`No project shows ${MISSING}. Only you see this.`);
    expect(await status(page, path)).toBe(404);
    // Every phrase it offers is the advert's own.
    const phrases = await list(page).locator("[data-match]").evaluateAll((l) => l.map((b) => (b.closest("label") ?? b.parentElement!.closest("div"))?.textContent ?? ""));
    expect(phrases.length).toBeGreaterThan(0);
    const said = await marks(page);
    for (const phrase of said) expect(advert).toContain(phrase);
    const { start, list: first } = opening(said.map((asks) => ({ asks })));
    expect(start).toBe(OPENING);
    await expect(page.locator(`${JOB_CANVAS} [data-advert]`)).toHaveText(`${OPENING} ${first.map((p) => p.asks).join(" and ")}.`);
  });
}
