import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext } from "@playwright/test";
import { ringOf } from "../lib/photo-ring";
import { NEW_THEMES, themeById } from "../lib/every-theme";
import { tabIcon } from "../lib/tab-icon";
import { PORTFOLIO_PAGES, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { expect, fresh, seed, test } from "./portfolio-editor";

/*
 * The small things that wear a person's theme (decision 0047): the page a job link opens, the tab icon and the picture a
 * link shows when it is shared. An earlier look's are the ones it had: the job page is held by the parity gate, and the
 * icon and the picture here.
 */

const JOB = PORTFOLIO_PAGES.find((p) => p.name === "job-link")!.fixture;
const wearing = (look: string, tag: string): PortfolioFixture => ({ ...fresh(JOB, tag), look });
const picture = async (request: APIRequestContext, url: string) => {
  const res = await request.get(url);
  expect(res.status(), url).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");
  return res.body();
};

test("a ring reads the same from the theme as CSS reads it", () => {
  const rings = Object.fromEntries(NEW_THEMES.map((t) => [t.id, ringOf(t).map((r) => [r.inset ? "in" : "out", r.reach, r.blur])]));
  expect(rings).toEqual({
    exhbt2: [["out", 1.5, 0]],
    plate: [["out", 5, 0], ["out", 4, 0], ["out", 1, 0]],
    field: [["out", 5.5, 0], ["out", 4, 0]],
    drawing: [["in", 1.5, 0]],
    night2: [["out", 2, 26], ["out", 1.5, 0]],
    ledger2: [],
    logbook: [["in", 1.6, 0]],
    gallery: [["out", 2, 0]],
  });
  for (const t of NEW_THEMES) for (const r of ringOf(t)) expect(r.colour, t.id).toMatch(/^(#[0-9a-f]{6}|rgb\([\d ./]+\))$/);
  expect(ringOf(themeById("night")!)).toEqual([]);
});

test("the tab icon is the round picture, in the theme's ring", () => {
  for (const t of NEW_THEMES) {
    const svg = tabIcon(t, "AM");
    expect(svg).not.toContain("<rect");
    expect(svg).toContain(`fill="${t.palette.avatar}"`);
    expect(svg.match(/<circle/g)!.length).toBe(1 + ringOf(t).filter((r) => !r.blur).length);
  }
});

test.describe("In the app", () => {
  test.slow();

  test("a job link's page is in each new theme: the round picture, the job, the picks in order with their reasons, and no wider than the screen", async ({ page }) => {
    for (const t of NEW_THEMES) {
      const person = wearing(t.id, "th-job");
      await seed(page, person);
      for (const width of [1280, 1024, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(`/p/${person.username}/northfield-analyst`);
        const job = page.locator("[data-job-page]");
        await expect(job).toHaveAttribute("data-theme", t.id);
        await expect(job.getByRole("heading", { level: 1 })).toHaveText(/^For Northfield Foods\s·\sGraduate Operations Analyst$/);
        const face = job.locator("[data-avatar]").first();
        const box = (await face.boundingBox())!;
        expect(Math.abs(box.width - box.height), t.id).toBeLessThan(1);
        expect(await face.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("50%");
        await expect(job.locator("ol > li[data-card]")).toHaveCount(3);
        // The third pick has no reason, so none is written.
        await expect(job.locator("[data-reason]")).toHaveCount(2);
        const over = await job.evaluate((el) => {
          const cards = [...el.querySelectorAll("ol > li[data-card]")].map((li) => li.getBoundingClientRect());
          return { wide: document.documentElement.scrollWidth - innerWidth, thin: Math.min(...cards.map((c) => c.width)) };
        });
        expect(over.wide, `${t.id} at ${width}`).toBeLessThanOrEqual(0);
        expect(over.thin, `${t.id} at ${width}`).toBeGreaterThan(280);
        // A tile's words never lie over its picture.
        const clash = await job.locator(".nh-tile").evaluateAll((tiles) =>
          tiles.filter((tile) => {
            const [a, b] = [".nh-title", ".nh-fig"].map((s) => tile.querySelector(s)?.getBoundingClientRect());
            return a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          }).length,
        );
        expect(clash, `${t.id} at ${width}`).toBe(0);
        // The third pick has no graph: its steps stand one straight under the other, each as wide as their list.
        const steps = await job.locator(".nh-steps").evaluate((list) =>
          [...list.children].map((li, i, all) => {
            const box = li.getBoundingClientRect();
            return box.width > list.getBoundingClientRect().width - 1 && (!i || Math.abs(box.top - all[i - 1]!.getBoundingClientRect().bottom) < 1);
          }),
        );
        expect(steps, `${t.id} at ${width}`).toEqual([true, true, true, true]);
        // Night draws a line at the foot of each pick: one with no reason keeps its words clear of it.
        if (t.id === "night2") {
          const room = await job.locator("ol > li[data-card]").nth(2).evaluate((li) => li.getBoundingClientRect().bottom - li.querySelector(".nh-words")!.getBoundingClientRect().bottom);
          expect(room, `at ${width}`).toBeGreaterThan(12);
        }
      }
      const axe = await new AxeBuilder({ page }).include("[data-job-page]").analyze();
      expect(axe.violations.map((v) => `${t.id} ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    }
  });

  test("the icon and the pictures of a link are in the theme, and an earlier look's are the ones it had", async ({ page }) => {
    const person = wearing("plate", "th-card");
    await seed(page, person);
    const at = `/p/${person.username}`;
    expect(await (await page.request.get(`${at}/initials.svg`)).text()).toContain(`r="23" fill="${themeById("plate")!.palette.avatar}"`);
    const plate = await picture(page.request, `${at}/preview.png`);
    // 1200 by 630: a PNG's size is in its first bytes.
    expect([plate.readUInt32BE(16), plate.readUInt32BE(20)]).toEqual([1200, 630]);

    const cards = new Set([plate.toString("base64")]);
    for (const id of ["gallery", "night2", "mono", "night"]) {
      // The same person in another theme: only the look differs.
      await seed(page, { ...person, look: id });
      cards.add((await picture(page.request, `${at}/preview.png`)).toString("base64"));
    }
    // Two new themes more, and one card for both earlier looks: they share the brand's.
    expect(cards.size).toBe(4);
    expect(await (await page.request.get(`${at}/initials.svg`)).text()).toContain("<rect");
    const old = await picture(page.request, `${at}/preview.png`);
    await page.request.get("/dev/themes?set=on", { maxRedirects: 0 });
    expect((await picture(page.request, `${at}/preview.png`)).equals(old)).toBe(true);
  });
});
