import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { buildRoadmap, expectStep, uniqueEmail, unlockProjects, waitForResult, withoutFinish } from "./helpers";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/**
 * One axe scan, with the satin finish's gradients taken off first so contrast is measured, not left "incomplete". It
 * waits until no finite animation is running: a control that has just become ready fades in, and axe would measure its
 * text mid-fade (the builder's Continue fades in from half opacity as the form turns ready, and at the start of that
 * fade axe measures its label at 2.83:1). Endless ones (the bars that run while a roadmap or its ideas are written) are
 * not waited for: they carry no text to measure. Nor is one tied to the scroll inside [data-example-parts] (the example
 * exhbt on Home and on What is an exhbt, decision 0036): at the top of the page it waits for a scroll that never comes,
 * and what it holds back stays in the page for a screen reader (the same exhbt is scanned whole on /demo/gp-reminders,
 * and in e2e/example-parts.spec.ts). One tied to the scroll anywhere else is waited for, as before.
 */
async function scanPage(page: Page) {
  await withoutFinish(page);
  await page.waitForFunction(
    () =>
      document.getAnimations().every((a) => {
        const inPicture = a.timeline !== document.timeline && !!(a.effect as KeyframeEffect | null)?.target?.closest("[data-example-parts]");
        return a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity || inPicture;
      }),
    undefined,
    { timeout: 10_000 },
  );
  return new AxeBuilder({ page }).withTags(WCAG).analyze();
}

type Violation = Awaited<ReturnType<typeof scanPage>>["violations"][number];
/**
 * A violation as a failure message should give it: its rule, then each node's target and, for colour contrast, the
 * colours axe measured and the ratio against the one needed, so the element can be found from the report alone.
 */
const described = (v: Violation) =>
  `${v.id}: ${v.nodes
    .map((n) => {
      const d = [...n.any, ...n.all, ...n.none].find((c) => c.data && typeof c.data === "object" && "contrastRatio" in c.data)?.data as
        | { fgColor?: string; bgColor?: string; contrastRatio?: number; expectedContrastRatio?: string }
        | undefined;
      return `${n.target.join(" ")}${d ? ` (${d.fgColor} on ${d.bgColor}, ${d.contrastRatio}:1, needs ${d.expectedContrastRatio})` : ""}`;
    })
    .join("; ")}`;

test.describe("Accessibility (WCAG 2.1 AA, automated)", () => {
  for (const path of ["/", "/what-is-an-exhbt", "/pricing", "/universities", "/how-to-read-an-exhbt", "/legal/privacy", "/login", "/login/new", "/login/link", "/login/reset", "/login/password", "/roadmap/new", "/start", "/demo", "/demo/gp-reminders"]) {
    test(`no violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      // The builder's buttons are inert (greyed) until the page is interactive; scan the ready page,
      // not that brief pre-hydration state.
      if (path === "/roadmap/new") await expect(page.locator("form[data-ready=true]")).toBeAttached();
      const { violations } = await scanPage(page);
      expect(violations.map(described)).toEqual([]);
    });
  }

  test("no violations on each builder step and each roadmap view, before and after the gate", async ({ page }) => {
    await buildRoadmap(page);
    await waitForResult(page);
    const base = page.url().split("?")[0];
    const scan = async (label: string) => {
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const { violations } = await scanPage(page);
      expect(violations.map((v) => `${label} ${described(v)}`)).toEqual([]);
    };
    // Before the gate: the free views, and the gate itself on Projects.
    for (const view of ["overview", "gaps", "strengths", "projects", "next"]) {
      await page.goto(`${base}?view=${view}`);
      await scan(`locked ${view}`);
    }
    // After it: the plan editor, then the settled plan.
    await unlockProjects(page, { email: uniqueEmail("a11y") });
    await expect(page.getByRole("heading", { level: 1, name: "Projects that would prove them" })).toBeVisible();
    await scan("plan editor");
    await page.getByRole("button", { name: "Keep this plan" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Your plan" })).toBeVisible();
    await scan("settled plan");
    for (const step of [1, 2, 3]) {
      await page.goto(`/roadmap/new?step=${step}`);
      await expectStep(page, step as 1 | 2 | 3);
      await expect(page.locator("form[data-ready=true]")).toBeAttached();
      const { violations } = await scanPage(page);
      expect(violations.map((v) => `step ${step} ${described(v)}`)).toEqual([]);
    }
  });
});
