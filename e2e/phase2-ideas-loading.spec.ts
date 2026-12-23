import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { CONTACT_EMAIL } from "../lib/business";
import { buildRoadmap, uniqueEmail, unlockProjects, waitForResult } from "./helpers";

/**
 * The project ideas are written in the background after the roadmap (docs/decisions/0019). The
 * development stand-in is told how slow or broken to be by a marker in the skills box
 * (`[ideas-delay=ms]`, `[ideas-fail=n]`), so each test sets its own.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const NOTHING = /didn.t have enough|haven.t got anything|nothing for you|no project ideas/i;

async function roadmapWith(page: Page, marker: string) {
  await buildRoadmap(page, { skills: `Excel, SQL ${marker}` });
  await waitForResult(page);
}

const roadmapId = (page: Page) => page.url().match(/roadmap\/([0-9a-f-]{36})/)![1];
const ideaList = (page: Page) => page.getByRole("list", { name: "Project ideas" }).getByRole("listitem");
const failure = (page: Page) => page.getByRole("alert").filter({ hasText: "project ideas" });
const pendingBox = (page: Page) => page.getByRole("status").filter({ hasText: "Writing your project ideas" });
/**
 * The hidden live region in the roadmap's card, there on every view, that says the box's heading and hint as each run
 * begins: polite, with no role (RoadmapViews.tsx, IdeasPending.tsx).
 */
const spoken = (page: Page) => page.getByRole("main").locator('.sr-only[aria-live="polite"]:not([role])');
const SPOKEN = "Writing your project ideas. This usually takes under a minute. You can stay on this page; it updates by itself.";
/** What the region says as the ideas come onto the page. */
const ARRIVED = "Your project ideas are ready.";
/**
 * Everything the hidden region has said, in order, from when it was drawn: "" first when it came empty. Heard from the
 * document, so a region drawn afresh on the way Back is heard too.
 */
const listen = (page: Page) =>
  page.evaluate(() => {
    const heard: string[] = ((window as unknown as { __heard: string[] }).__heard = []);
    const which = '.sr-only[aria-live="polite"]:not([role])';
    const now = () => document.querySelector(`#main ${which}`)?.textContent;
    const hear = (words: string | null | undefined) => words != null && words !== heard.at(-1) && heard.push(words);
    hear(now());
    new MutationObserver((changes) => {
      // A region that came with this change is heard as it came: whatever is in it now, it held on arrival.
      for (const c of changes) for (const n of c.addedNodes) if (n instanceof Element && (n.matches(which) || n.querySelector(which))) heard.length = 0;
      hear(now());
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
const heard = (page: Page) => page.evaluate(() => (window as unknown as { __heard: string[] }).__heard);
const statusOf = async (page: Page, id: string) => (await (await page.request.get(`/api/roadmap/${id}/ideas`)).json()).status;

test.describe("Project ideas: loading and failure", () => {
  test("slow ideas show a progress state, then the ideas, with no reload and no empty message", async ({ page }) => {
    await roadmapWith(page, "[ideas-delay=9000]");
    await unlockProjects(page, { email: uniqueEmail("slow") });

    await expect(page.getByRole("heading", { level: 1, name: "Projects to close your gaps" })).toBeVisible();
    await expect(pendingBox(page)).toBeVisible();
    await expect(pendingBox(page).getByText("Matching projects to your gaps")).toBeVisible();
    await expect(page.getByText(NOTHING)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);

    // Marks the document so a full reload would be noticed.
    await page.evaluate(() => ((window as unknown as { __kept: boolean }).__kept = true));
    await expect(spoken(page)).toHaveText(SPOKEN);
    await listen(page);
    await expect(ideaList(page)).toHaveCount(3, { timeout: 30_000 });
    await expect(ideaList(page).first()).toContainText("Placeholder project 1");
    expect(await page.evaluate(() => (window as unknown as { __kept?: boolean }).__kept)).toBe(true);
    await expect(pendingBox(page)).toHaveCount(0);
    // The hidden region outlives the box: still in the card once the ideas are listed, and empty.
    await expect(spoken(page)).toHaveCount(1);
    await expect(spoken(page)).toHaveText("");
    // A person who can't see them come is told.
    expect(await heard(page)).toEqual([SPOKEN, ARRIVED, ""]);
    await expect(page.getByText(NOTHING)).toHaveCount(0);
  });

  test("the pending state lists its steps plainly, no clock moves them on, and it passes axe", async ({ page }) => {
    // The ideas come a minute after the roadmap is saved, so the run is still pending at this test's last checks, which never
    // wait for them. A minute is under IDEAS_STALE_MS (75 seconds) and the box's own 90-second wait.
    await roadmapWith(page, "[ideas-delay=60000]");
    const ideasUrl = `/api/roadmap/${roadmapId(page)}/ideas`;
    const answered = (method: string) => page.waitForResponse((r) => r.request().method() === method && r.url().endsWith(ideasUrl));
    // Playwright's clock from the Projects page's load on, so the page's timers can be run on without waiting for them.
    await page.clock.install();
    // The box sends its start request as it mounts, when any timer of its own would start too.
    const sent = page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith(ideasUrl));
    const started = answered("POST");
    await unlockProjects(page, { email: uniqueEmail("axe") });
    const box = pendingBox(page);
    // The list's markup, read once as that request goes and again after the clock has run on, so a timer that only
    // restyled a step fails too, if it fires after this first read (about a fifth of a second after the request went, in
    // a lone run's trace). Playwright's clock also runs on by itself, so this read can't wait for the request's answer
    // or a retried check: by then a 0.6-second timer, like the old list's, could have fired unseen.
    const markup = () => box.getByRole("list").evaluate((el) => el.outerHTML);
    await sent;
    const before = await markup();
    await expect(box).toBeVisible();
    // The box arrives already filled, so its heading and hint are said again in the card's hidden region, of which main holds one.
    await expect(spoken(page)).toHaveCount(1);
    await expect(spoken(page)).toHaveText(SPOKEN);
    // Once the box's start request is answered it polls on Playwright's clock, so running the clock on sends its polls.
    await started;
    const polled = answered("GET");

    // The server reports no steps, only that the ideas are on their way, so nothing ticks the list (docs/decisions/0039).
    // The negative checks read the box once: retried, they would pass as soon as the ideas arrived and took the box away.
    const plainList = async () => {
      await expect(box).toBeVisible();
      await expect(box.getByRole("listitem")).toHaveText(["Reading your roadmap", "Matching projects to your gaps", "Writing your three ideas"]);
      const seen = await box.evaluate((el) => ({ current: el.querySelectorAll("[aria-current]").length, text: el.textContent ?? "" }));
      expect(seen.current).toBe(0);
      expect(seen.text).not.toContain("(done)");
    };
    await plainList();
    // 8.5 seconds on at once: a clock that moved the list on would have done so by now.
    await page.clock.runFor(8_500);
    await plainList();
    expect(await markup(), "the list's markup after the clock ran on").toBe(before);

    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    // The polls went on under the clock, and the server answered that the ideas are on their way.
    expect((await (await polled).json()).status).toBe("pending");
  });

  test("the hidden region is in the page and empty before the gate, and the same region says the wait", async ({ page }) => {
    // The ideas come a minute after the roadmap is saved, so the run is still pending when the words are read.
    await roadmapWith(page, "[ideas-delay=60000]");
    const region = spoken(page);
    await unlockProjects(page, {
      email: uniqueEmail("said"),
      beforeSubmit: async () => {
        // On the gate, before the wait's box exists: the region is there, and empty.
        await expect(region).toHaveCount(1);
        await expect(region).toHaveText("");
        // Marks it, so a region drawn afresh in its place after the gate would be noticed.
        await region.evaluate((el) => ((el as unknown as { __kept: boolean }).__kept = true));
      },
    });
    await expect(pendingBox(page)).toBeVisible();
    // The wait's words come into the region that was there, empty, before the gate was sent.
    await expect(region).toHaveText(SPOKEN);
    expect(await region.evaluate((el) => (el as unknown as { __kept?: boolean }).__kept), "the region from the gate page").toBe(true);
    // Away to another page and Back: the card, the region and the box are all drawn at once, and the region comes empty.
    await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
    await page.waitForURL(/\/legal\/privacy/);
    await listen(page);
    await page.goBack();
    await expect(pendingBox(page)).toBeVisible();
    await expect(region).toHaveText(SPOKEN);
    expect(await heard(page)).toEqual(["", SPOKEN]);
  });

  test("a failed run says so plainly, and Try again brings the ideas", async ({ page }) => {
    await roadmapWith(page, "[ideas-fail=1]");
    await unlockProjects(page, { email: uniqueEmail("fail") });

    const alert = failure(page).filter({ hasText: "We couldn’t write your project ideas" });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Your roadmap and answers are saved");
    await expect(page.getByText(NOTHING)).toHaveCount(0);
    await expect(ideaList(page)).toHaveCount(0);
    // The hidden region is there and empty while the failure shows, so Try again's words come as an addition.
    const region = spoken(page);
    await expect(region).toHaveCount(1);
    await expect(region).toHaveText("");
    // Marks the region, so one drawn afresh in its place would be noticed: a region that arrives filled may not be spoken.
    await region.evaluate((el) => ((el as unknown as { __kept: boolean }).__kept = true));

    await page.getByRole("button", { name: "Try again" }).click();
    // Read straight after the press: the stand-in can bring the ideas within a couple of seconds, which empty the region.
    await expect(region).toHaveText(SPOKEN);
    expect(await region.evaluate((el) => (el as unknown as { __kept?: boolean }).__kept)).toBe(true);
    // The button has gone with its box. The page's heading has the focus, and still has it once the ideas are here.
    const heading = page.getByRole("heading", { level: 1, name: "Projects to close your gaps" });
    await expect(heading).toBeFocused();
    await expect(ideaList(page)).toHaveCount(3);
    await expect(heading).toBeFocused();
    await expect(alert).toHaveCount(0);
  });

  test("Try again is limited, and the limit is explained rather than offered again", async ({ page }) => {
    await roadmapWith(page, "[ideas-fail=99]");
    await unlockProjects(page, { email: uniqueEmail("limit") });
    // One try at the start, then four more from the button.
    for (let i = 0; i < 4; i++) {
      await page.getByRole("button", { name: "Try again" }).click();
      await expect(failure(page)).toBeVisible();
      // A run has begun on this page since the first press, so it's the failure that empties the hidden region here.
      await expect(spoken(page)).toHaveText("");
    }
    await expect(failure(page)).toContainText("tried a few times");
    // Nothing starts the count again, so the way on is to write to us.
    await expect(failure(page).getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`);
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  });

  test("ideas are started when the roadmap is saved, so they're ready before the gate", async ({ page }) => {
    await buildRoadmap(page);
    await waitForResult(page);
    await expect.poll(() => statusOf(page, roadmapId(page))).toBe("ready");

    await unlockProjects(page, { email: uniqueEmail("early") });
    await expect(ideaList(page)).toHaveCount(3);
    await expect(pendingBox(page)).toHaveCount(0);
  });

  test("two starts at once make the ideas once", async ({ page }) => {
    await roadmapWith(page, "[ideas-delay=2000]");
    const id = roadmapId(page);
    const answers = await Promise.all([1, 2, 3].map(() => page.request.post(`/api/roadmap/${id}/ideas`, { data: {} })));
    for (const a of answers) expect(["pending", "ready"]).toContain((await a.json()).status);
    await expect.poll(() => statusOf(page, id)).toBe("ready");
    await unlockProjects(page, { email: uniqueEmail("once") });
    await expect(ideaList(page)).toHaveCount(3);
  });
});
