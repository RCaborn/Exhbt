import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";

/*
 * A project's own page in each new theme (decision 0047): the round picture and its ring, the graphs in the theme's own
 * marks, room on the narrowest phone, a full project on one sheet of A4, and an earlier look that is given none of it.
 */

const stamp = () => Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 100);
async function seed(page: Page, look: string, extra = "&photo=1") {
  const username = `tp${look.replace(/[^a-z]/g, "").slice(0, 8)}${stamp()}`;
  const res = await page.request.get(`/dev/portfolio?username=${username}&plan=max&look=${look}&rich=1&with=open-banking,full,gallery,research,build${extra}`, { maxRedirects: 0 });
  expect(res.status(), await res.text()).toBe(307);
  return username;
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** How many sheets of A4 it prints on. */
async function sheets(page: Page) {
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: "screen" });
  return pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g)?.length;
}

for (const t of NEW_THEMES) {
  test(`${t.id}: a project is dressed in the theme, fits a phone and prints on one page`, async ({ page }) => {
    test.slow();
    const username = await seed(page, t.id);
    await page.goto(`/p/${username}/open-banking-full`);
    const photo = page.locator('.xp-avatar [data-avatar="photo"]');
    const ring = await photo.evaluate((el) => {
      const probe = document.createElement("i");
      probe.style.boxShadow = "var(--pf-photo-ring)";
      el.parentElement!.append(probe);
      const want = getComputedStyle(probe).boxShadow;
      probe.remove();
      const s = getComputedStyle(el);
      return { has: s.boxShadow === want, round: parseFloat(s.borderTopLeftRadius) >= el.getBoundingClientRect().width / 2 };
    });
    expect(ring).toEqual({ has: true, round: true });
    // Both graphs are the theme's own, and still say everything a screen reader needs.
    await expect(page.locator("[data-part=graph] .tc[data-chart]")).toHaveCount(2);
    await expect(page.locator("[data-part=graph] .tc [role=img][aria-label]")).toHaveCount(2);
    await expect(page.locator("[data-part=graph] .tc table")).toHaveCount(2);
    await expect(page.locator("[data-part=graph] .tc").first()).toHaveAttribute("data-axis", t.parts!.vars["--pf-axis-style"]);
    // An axis is exactly as long as its plot. A longer one sets every tick beside the wrong value.
    const off = await page.locator("[data-part=graph] .tc-plot").evaluateAll((plots) =>
      plots.flatMap((plot) => {
        const p = plot.getBoundingClientRect();
        return [...plot.querySelectorAll(".tc-axis")].map((axis) => {
          const a = axis.getBoundingClientRect();
          return axis.matches(".tc-side") ? Math.abs(a.top - p.top) + Math.abs(a.bottom - p.bottom) : Math.abs(a.left - p.left) + Math.abs(a.right - p.right);
        });
      }),
    );
    expect(off).toHaveLength(3);
    expect(Math.max(...off)).toBeLessThan(0.5);
    // The result leads: its number under the title, then the graph across the whole column, and on a phone the person after the work.
    const order = () =>
      page.evaluate(() => {
        const top = (s: string) => document.querySelector(s)!.getBoundingClientRect().top;
        return [".xp-title", "[data-result]", "[data-part=graph]", ".xp-aside"].map(top);
      });
    await expect(page.locator("[data-result] .xp-result-number")).toHaveText(/\d/);
    // The summary doesn't say this number, so the page says what it counts, in the graph's words.
    await expect(page.locator("[data-result] .xp-result-counts")).toHaveText("Simulated markets ending in cooperation: No access fee");
    const [graph, column] = await page.evaluate(() => ["[data-found] [data-part=graph]", ".xp-aside + div"].map((s) => document.querySelector(s)!.getBoundingClientRect().width));
    expect(graph).toBeCloseTo(column!, 0);
    await page.setViewportSize({ width: 390, height: 844 });
    const tops = await order();
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    await page.setViewportSize({ width: 1280, height: 900 });
    const { violations } = await new AxeBuilder({ page }).include("article[data-exhbt-page]").analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);

    for (const slug of ["open-banking-full", "freshers-campaign", "walk-and-recall", "shift-swap"]) {
      await page.goto(`/p/${username}/${slug}`);
      await expect(page.locator("article[data-exhbt-page]")).toBeVisible();
      expect(await sheets(page), `${slug} on paper`).toBe(1);
      await page.setViewportSize({ width: 320, height: 720 });
      expect(await sideways(page), `${slug} at 320`).toBeLessThanOrEqual(0);
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  });
}

test("with no photo, each theme shows initials in its ring", async ({ page }) => {
  test.slow();
  for (const t of NEW_THEMES) {
    await page.goto(`/p/${await seed(page, t.id, "&photo=0&name=Priya+Sharma")}/open-banking`);
    const initials = page.locator('.xp-avatar [data-avatar="initials"]');
    await expect(initials).toHaveText("PS");
    if (t.parts!.vars["--pf-photo-ring"] !== "none") expect(await initials.evaluate((el) => getComputedStyle(el).boxShadow), t.id).not.toBe("none");
  }
});

test("an earlier look's project has none of the new stylesheets, marks or graphs", async ({ page }) => {
  await page.goto(`/p/${await seed(page, "studio")}/open-banking-full`);
  await expect(page.locator("[data-part=graph] [data-chart]")).toHaveCount(2);
  await expect(page.locator(".tc")).toHaveCount(0);
  expect(await page.content()).not.toMatch(/exhbt-project-|exhbt-themed-chart|\.tc-/);
});
