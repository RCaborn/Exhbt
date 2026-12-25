import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";
import { ROADMAP_INPUT_MAX } from "../lib/ai/schemas";
import { ENTITLEMENTS, PLAN_NAMES } from "../lib/entitlements";
import { portfolioHost } from "../lib/hosts";
import { chosenNext } from "../lib/roadmap/chosen";
import { asItWas } from "./as-it-was";
import { buildRoadmap, CV_WITH_CONTACT, expectStep, SAMPLE_CV, uniqueEmail, unlockProjects, waitForBuilder, waitForResult, withoutFinish } from "./helpers";

test.describe("Phase 1: from the home page to a roadmap", () => {
  test("the home hero goes to building an exhbt, by way of Create an account", async ({ page }) => {
    await asItWas(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Build your exhbt" }).click();
    await page.waitForURL(/\/login\/new\?next=/);
    await expect(page.getByRole("heading", { level: 1, name: "Create an account" })).toBeVisible();
  });

  test("/start is just the search bar, and carries ad tracking into the builder", async ({ page }) => {
    await page.goto("/start?utm_source=test", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1, name: "What job do you want?" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    await page.locator("#start-direct").fill("Junior data analyst");
    await page.locator("form:has(#start-direct) button[type=submit]").click();
    await expect(page).toHaveURL(/\/roadmap\/new\?.*utm_source=test/);
    await expectStep(page, 2);
  });

  test("home: search-first hero, one real exhbt further down, no tiles", async ({ page }) => {
    await asItWas(page);
    await page.goto("/");
    await expect(page.getByText("No card")).toHaveCount(0);
    await expect(page.getByText(/A CV says .analytical.\. An exhbt/)).toHaveCount(0);
    await expect(page.getByText("The same layout, every time")).toHaveCount(0);
    // That section, on /what-is-an-exhbt, is now headed "The same parts, every time" (audit H2): still not here.
    await expect(page.getByText("The same parts, every time")).toHaveCount(0);
    // One example exhbt below the hero, drawn by the real exhbt page in a frame at its address; the
    // old tile grid, its catalogue numbers and the editor excerpt are gone (Rory, 16 Nov 2026).
    const example = page.locator("section[aria-labelledby=one-exhbt]");
    await expect(example.getByRole("heading", { level: 2, name: "One project, one page" })).toBeVisible();
    const heroBottom = (await page.getByRole("button", { name: "Build your exhbt" }).boundingBox())!;
    expect((await example.boundingBox())!.y).toBeGreaterThan(heroBottom.y + heroBottom.height);
    await expect(example.locator("[data-exhbt-page]")).toHaveCount(1);
    await expect(example.getByText(`${portfolioHost("alex-mcneil")}/small-planets`)).toBeVisible();
    await expect(page.locator("#example-portfolio, [data-catalogue]")).toHaveCount(0);
    await expect(page.getByText(/EX·\d/)).toHaveCount(0);
    await expect(example.getByRole("link", { name: "Open this project" })).toHaveAttribute("href", "/demo/small-planets");
    await expect(example.getByRole("link", { name: "How a project is put together" })).toHaveAttribute("href", "/what-is-an-exhbt#layout");
  });

  test("home: an example skills chart, labelled as an example, with its data in a table", async ({ page }) => {
    await asItWas(page);
    await page.goto("/");
    const section = page.locator("section[aria-labelledby=gaps-example]");
    await expect(section.getByRole("heading", { level: 2 })).toBeVisible();
    await expect(section.getByText("Example: Alex is real, but the target job and these levels are made up.")).toBeVisible();
    // One radar, not two. Its table holds Now, After the projects and what the job asks for.
    await expect(section.getByRole("table")).toHaveCount(1);
    const table = section.getByRole("table", { name: /Alex/ });
    await expect(table.getByRole("row", { name: "Skill Now After the projects What the job asks for" })).toBeAttached();
    await expect(table.getByRole("row", { name: "SQL 0 of 4 2 of 4 2 of 4" })).toBeAttached();
    // A/B testing isn't covered by a project, so it stays where it is.
    await expect(table.getByRole("row", { name: "A/B testing 0 of 4 0 of 4 2 of 4" })).toBeAttached();

    // Now: everything short of the job is listed, biggest shortfall first, then what already meets it.
    expect(await listItems(section.getByRole("list", { name: "Level up next" }))).toEqual(["SQL", "A/B testing", "Cloud tools"]);
    expect(await listItems(section.getByRole("list", { name: "In the bag" }))).toEqual(["Statistics", "Machine learning", "Python"]);
    // After the projects, only A/B testing is still short.
    await section.getByRole("button", { name: "After the projects" }).click();
    expect(await listItems(section.getByRole("list", { name: "Level up next" }))).toEqual(["A/B testing"]);
    expect(await listItems(section.getByRole("list", { name: "In the bag" }))).toEqual(["Statistics", "Machine learning", "Python", "SQL", "Cloud tools"]);
    // No numbers on the chart.
    await expect(section.getByText(/\b(now|job|you) \d\b|\d → \d/)).toHaveCount(0);
  });

  test("demo portfolio: the real portfolio home, and a card opens the full exhbt with its flowchart", async ({ page }) => {
    await asItWas(page);
    await page.goto("/demo");
    await expect(page.getByText("Example exhbt.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Alex McNeil" })).toBeVisible();
    await expect(page.locator("[data-portfolio-home]")).toHaveCount(1);
    await expect(page.getByText(portfolioHost("alex-mcneil"), { exact: true })).toBeVisible();
    await page.getByRole("link", { name: /Can a heat-loss model sharpen next-day forecasts/ }).click();
    await expect(page).toHaveURL(/\/demo\/power-demand$/);
    await expect(page.getByText("Example project.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: /Can a heat-loss model sharpen next-day forecasts/ })).toBeVisible();
    await expect(page.getByRole("list", { name: "Methodology" }).getByRole("listitem")).toHaveCount(5);
  });

  test("brand: logo in the header, no catalogue numbers on the new pages, checks link to the guide", async ({ page }) => {
    await page.goto("/demo");
    await expect(page.getByRole("banner").getByRole("link", { name: "Exhbt home" })).toBeVisible();
    // The portfolio home and the exhbt page carry no catalogue numbers (decisions 0016 and 0022).
    await expect(page.locator("[data-catalogue]")).toHaveCount(0);
    // The demo sits inside the marketing layout, so it has the site footer and no second sign-off.
    await expect(page.getByRole("complementary", { name: "Made with exhbt" })).toHaveCount(0);

    // The full exhbt leads back to the portfolio, and its check explains itself on the employer guide.
    await page.goto("/demo/power-demand");
    await expect(page.locator("article [data-catalogue]")).toHaveCount(0);
    // In the plain words: the example names Alex only in the words Alex approved (decision 0038).
    await expect(page.getByRole("link", { name: "All the work" }).first()).toHaveAttribute("href", "/demo");
    await page.getByRole("link", { name: "What Exhbt checks", exact: true }).click();
    await expect(page).toHaveURL(/\/how-to-read-an-exhbt#checks$/);
    await expect(page.locator("#checks")).toBeInViewport();
  });

  test("builder validates each step and keeps answers on Back", async ({ page }) => {
    await page.goto("/roadmap/new");
    await waitForBuilder(page);
    // The job is the one answer the builder can't go on without, and its field says so: a mark by the label, and to a screen reader.
    await expect(page.locator("#role")).toHaveAttribute("aria-required", "true");
    await expect(page.getByRole("textbox", { name: /^The job you want/ })).toHaveAccessibleName(/Required/);
    await page.getByRole("button", { name: /Continue/ }).click();
    await expect(page.locator("#main").getByText("Describe the job you want.")).toBeVisible();

    await page.locator("#role").fill("UX researcher in a health tech company");
    await page.getByRole("button", { name: /Continue/ }).click();
    await expectStep(page, 2);
    await expect(page.getByRole("heading", { name: "Add your CV" })).toBeVisible();

    // The CV step can be skipped; then step 3 needs a situation and some education or skills.
    await page.getByRole("button", { name: "Skip for now" }).click();
    await expectStep(page, 3);
    await page.getByRole("button", { name: /See my roadmap/ }).click();
    await expect(page.locator("#main").getByText("Choose the option closest to where you are now.")).toBeVisible();
    await expect(page.locator("#main").getByText("Add your education or skills, or go back and add your CV.")).toBeVisible();
    // No email in the builder: it's asked for at the project ideas.
    await expect(page.locator("input[type=email]")).toHaveCount(0);

    // Go back and add the CV instead: pasted text counts, and step 3 then only needs the situation.
    await page.getByRole("button", { name: /Back/ }).click();
    await expectStep(page, 2);
    await page.getByText("Paste", { exact: true }).click();
    await page.locator("#cvPaste").fill(SAMPLE_CV);
    await expect(page.getByRole("button", { name: "Skip for now" })).toHaveCount(0);
    await page.getByRole("button", { name: /Continue/ }).click();
    await expectStep(page, 3);
    await expect(page.getByText("Got your CV. Add anything it misses.")).toBeVisible();
    await page.getByLabel("At university").check();

    await page.getByRole("button", { name: /Back/ }).click();
    await expectStep(page, 2);
    await expect(page.locator("#cvPaste")).toHaveValue(SAMPLE_CV);
    await page.getByRole("button", { name: /Back/ }).click();
    await expectStep(page, 1);
    await expect(page.locator("#role")).toHaveValue("UX researcher in a health tech company");

    // Forward again: answers are still there.
    for (const n of [2, 3]) {
      await page.getByRole("button", { name: /Continue/ }).click();
      await expectStep(page, n as 2 | 3);
    }
    await expect(page.getByLabel("At university")).toBeChecked();
  });

  test("each answer stops at the server's limit: a pasted 400-character job keeps its first 300", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/roadmap/new");
    await waitForBuilder(page);
    const role = page.locator("#role");
    await expect(role).toHaveAttribute("maxlength", String(ROADMAP_INPUT_MAX.targetRole));
    // A job advert pasted in, as a person pastes it.
    const advert = "Graduate data analyst in a public health team, working with NHS appointment data. ".repeat(6).slice(0, 400);
    expect(advert).toHaveLength(400);
    await page.evaluate((text) => navigator.clipboard.writeText(text), advert);
    await role.focus();
    await page.keyboard.press("ControlOrMeta+V");
    await expect(role).toHaveValue(advert.slice(0, ROADMAP_INPUT_MAX.targetRole));

    // The other answers have theirs too, from the same place (lib/ai/schemas.ts).
    await page.getByRole("button", { name: /Continue/ }).click();
    await expectStep(page, 2);
    await page.getByRole("button", { name: "Skip for now" }).click();
    await expectStep(page, 3);
    await expect(page.locator("#situationDetail")).toHaveAttribute("maxlength", String(ROADMAP_INPUT_MAX.situationDetail));
    await expect(page.locator("#education")).toHaveAttribute("maxlength", String(ROADMAP_INPUT_MAX.education));
    await expect(page.locator("#skills")).toHaveAttribute("maxlength", String(ROADMAP_INPUT_MAX.skills));
  });

  test("an answer over its limit is stopped on its own step, under its own field, in plain words", async ({ page }) => {
    await page.goto("/roadmap/new?role=Junior%20data%20analyst");
    await waitForBuilder(page);
    await expectStep(page, 2);
    await page.getByRole("button", { name: "Skip for now" }).click();
    await expectStep(page, 3);
    await page.getByLabel("Recently graduated").check();
    await page.locator("#education").fill("BSc Data Science, University of Example, 2026. Expected 2:1.");
    // An answer that got past the field's own stop (a browser that ignores it): the step still catches it.
    const skills = page.locator("#skills");
    await skills.evaluate((el) => el.removeAttribute("maxlength"));
    await skills.fill("Python, SQL, Tableau and Excel, from a placement and two modules. ".repeat(20));
    await page.getByRole("button", { name: /See my roadmap/ }).click();

    const plain = `Keep this to ${ROADMAP_INPUT_MAX.skills.toLocaleString("en-GB")} characters or fewer.`;
    await expect(skills).toHaveAccessibleDescription(new RegExp(plain.replace(/[.,]/g, "\\$&")));
    await expect(skills).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#education")).not.toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(/too big|expected string/i)).toHaveCount(0);
    await expectStep(page, 3);
    await expect(page).toHaveURL(/\/roadmap\/new/);

    // Shortened, it goes through.
    await skills.fill("Python, SQL and Tableau.");
    await page.getByRole("button", { name: /See my roadmap/ }).click();
    await waitForResult(page);
  });

  test("the gate's name and LinkedIn stop at the server's limits", async ({ page }) => {
    await buildRoadmap(page);
    await waitForResult(page);
    await page.goto(`${page.url().split("?")[0]}?view=projects`);
    await expect(page.getByLabel("Name")).toHaveAttribute("maxlength", "100");
    await expect(page.getByLabel(/LinkedIn/)).toHaveAttribute("maxlength", "200");
  });

  test("the jobs dataset shapes the gaps (seed data in development)", async ({ page }) => {
    await buildRoadmap(page, { role: "Junior data analyst in the NHS" });
    await waitForResult(page);
    await page.goto(`${page.url().split("?")[0]}?view=gaps`);
    await expect(page.getByRole("list", { name: "Gaps to close" }).getByText("SQL", { exact: true })).toBeVisible();
  });

  test("the skills radar is one chart: now against the job, with a switch to after the projects once they're shown", async ({ page }) => {
    await buildRoadmap(page, { role: "Junior data analyst", withCv: true });
    await waitForResult(page);
    const base = page.url().split("?")[0];
    const radar = () => page.locator("figure");
    // A box from the top of the page, once the faces are in: [left, top, width, height].
    const box = (l: Locator) =>
      l.evaluate(async (el) => {
        await document.fonts.ready;
        const r = el.getBoundingClientRect();
        return [r.x, r.y + scrollY, r.width, r.height];
      });
    // On a laptop the roadmap puts both lists in a column beside the chart (SkillRadar's layout "beside").
    const listsBeside = async () => {
      const [x, , width] = await box(radar());
      for (const name of ["Level up next", "In the bag"]) expect((await box(page.getByRole("list", { name })))[0], name).toBeGreaterThanOrEqual(x + width);
    };
    // The plot box's width, the plot's share of it across, and any axis label whose box runs out of it.
    const plot = () =>
      radar()
        .locator(":scope > div[aria-hidden]")
        .evaluate(async (el) => {
          await document.fonts.ready;
          const b = el.getBoundingClientRect();
          const out = (r: DOMRect) => r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5;
          const outside = [...el.querySelectorAll<HTMLElement>("[data-axis]")].filter((l) => out(l.getBoundingClientRect())).map((l) => l.dataset.axis);
          return { width: b.width, share: el.querySelector("svg")!.getBoundingClientRect().width / b.width, outside };
        });

    // Before the details gate there is no plan to look at, so no switch: Now only.
    // Development placeholder roadmap: the job asks 4, 3, 3, 2, 2, 1. SQL shows some evidence (1), Excel and Data visualisation none.
    await page.goto(`${base}?view=gaps`);
    await expect(radar().getByRole("table")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "After the projects" })).toHaveCount(0);
    const table = page.getByRole("table", { name: "You, against what the job asks for" });
    await expect(table.getByRole("row", { name: "Skill Now What the job asks for" })).toBeAttached();
    await expect(table.getByRole("row", { name: "SQL 1 of 4 4 of 4" })).toBeAttached();
    await expect(table.getByRole("row", { name: "Excel 0 of 4 3 of 4" })).toBeAttached();
    await expect(page.getByText(/Skills picked by AI/).first()).toBeVisible();
    // The job's levels vary: it is not a regular shape.
    expect(await radar().getByRole("row").count()).toBeGreaterThan(3);
    // Every skill below the job is listed, biggest shortfall first, then every skill that meets it.
    expect(await listItems(page.getByRole("list", { name: "Level up next" }))).toEqual(["SQL", "Excel", "Data visualisation"]);
    expect(await listItems(page.getByRole("list", { name: "In the bag" }))).toEqual([
      "Python or R",
      "Statistics",
      "Dashboards (Power BI or Tableau)",
    ]);
    await listsBeside();
    // No numbers on the chart: the levels live in the hidden table only.
    await expect(page.locator("figure").getByText(/\b(now|job|you) \d\b|\d → \d/)).toHaveCount(0);

    // The placeholder projects close SQL and Excel, so each rises to what the job asks (4 and 3); Data visualisation stays at 0.
    await unlockProjects(page, { email: uniqueEmail("radar") });
    await expect(page.getByRole("button", { name: /^Swap/ }).first()).toBeVisible();
    await page.goto(`${base}?view=gaps`);
    await expect(page.getByRole("button", { name: "Now" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "After the projects" })).toHaveAttribute("aria-pressed", "false");
    const both = page.getByRole("table", { name: "You, against what the job asks for" });
    await expect(both.getByRole("row", { name: "Skill Now After the projects What the job asks for" })).toBeAttached();
    await expect(both.getByRole("row", { name: "SQL 1 of 4 4 of 4 4 of 4" })).toBeAttached();
    await expect(both.getByRole("row", { name: "Excel 0 of 4 3 of 4 3 of 4" })).toBeAttached();
    await expect(both.getByRole("row", { name: "Data visualisation 0 of 4 0 of 4 3 of 4" })).toBeAttached();
    // Beside its lists the chart's box is no longer held to 30rem (480px) but fills its column, and the ring and the labels'
    // room grow with it by the shares Home uses: the plot is 0.47 of the box across, and every label stays inside the box.
    const wide = await plot();
    expect(wide.width).toBeGreaterThan(480);
    expect(Math.abs(wide.share - 0.47), `plot share ${wide.share}`).toBeLessThanOrEqual(0.01);
    expect(wide.outside).toEqual([]);
    await listsBeside();
    // Pressing After, then Now, changes what the card shows and never its box, nor where the gaps list under the chart sits.
    const gapsList = page.getByRole("list", { name: "Gaps to close" });
    const still = async () => [await box(gapsList.locator("xpath=..")), await box(gapsList)];
    const rest = await still();
    await page.getByRole("button", { name: "After the projects" }).click();
    await expect(page.getByText("If you do the suggested projects.")).toBeVisible();
    expect(await listItems(page.getByRole("list", { name: "Level up next" }))).toEqual(["Data visualisation"]);
    expect(await listItems(page.getByRole("list", { name: "In the bag" }))).toEqual(["Python or R", "SQL", "Excel", "Statistics", "Dashboards (Power BI or Tableau)"]);
    expect(await still()).toEqual(rest);
    // Gaps with After pressed passes the same scan as the rest of the site (e2e/a11y.spec.ts scans Gaps before the gate,
    // where there is no switch): the satin finish off so contrast is measured, once the switch's fades have ended.
    await withoutFinish(page);
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity), undefined, { timeout: 10_000 });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join("; ")}`)).toEqual([]);
    await page.getByRole("button", { name: "Now" }).click();
    await expect(page.getByRole("button", { name: "Now" })).toHaveAttribute("aria-pressed", "true");
    expect(await still()).toEqual(rest);

    // The Projects page has no second radar, just a way back to this one.
    await page.goto(`${base}?view=projects`);
    await expect(page.locator("figure")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "See what these projects do for your skills" })).toBeVisible();

    // The chart doesn't widen the page on a small phone, its lists go back under it, and it keeps the same shares.
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${base}?view=gaps`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    const [, chartTop, , chartHeight] = await box(radar());
    expect((await box(page.getByRole("list", { name: "Level up next" })))[1]).toBeGreaterThanOrEqual(chartTop + chartHeight);
    const narrow = await plot();
    expect(Math.abs(narrow.share - 0.47), `plot share ${narrow.share}`).toBeLessThanOrEqual(0.01);
  });

  test("pricing shows Free, Plus and Pro, each paid tier with its own waitlist", async ({ page }) => {
    await asItWas(page);
    // The live site's waitlist version (Phase 2 off); in development ?preview=waitlist shows it.
    await page.goto("/pricing?preview=waitlist", { waitUntil: "networkidle" });
    for (const tier of [PLAN_NAMES.free, PLAN_NAMES.premium, PLAN_NAMES.max]) {
      await expect(page.getByRole("heading", { level: 2, name: tier, exact: true })).toBeVisible();
    }
    await page.locator("#waitlist-pricing-premium").fill(`wait+${Date.now()}@example.com`);
    await page.locator("section#premium").getByRole("button", { name: "Join the waitlist" }).click();
    await expect(page.locator("section#premium").getByText("You’re on the list.")).toBeVisible();
  });

  test("a waitlist email with a mistake is marked as one, with the reason tied to the field", async ({ page }) => {
    await asItWas(page);
    await page.goto("/pricing?preview=waitlist", { waitUntil: "networkidle" });
    const field = page.locator("#waitlist-pricing-premium");
    await expect(field).not.toHaveAttribute("aria-invalid", "true");
    await field.fill("wait-at-example");
    await page.locator("section#premium").getByRole("button", { name: "Join the waitlist" }).click();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toHaveAccessibleDescription("Enter a valid email address.");
  });

  test("roadmap appears straight away, clicks through to the gate, and a copy is emailed", async ({ page, browser }) => {
    const email = uniqueEmail("flow");
    await buildRoadmap(page);

    // The building screen shows first, then the result, with no email asked for yet.
    await waitForResult(page);
    const resultUrl = page.url().split("?")[0];

    // Click through the free views with the Next button, up to the project-ideas gate.
    for (const heading of ["Gaps to close", "Already in your CV", "Your project ideas"]) {
      await page.locator("a.next-view").click();
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeInViewport();
    }
    // The gate is the way on: no Next button past it.
    await expect(page.locator("a.next-view")).toHaveCount(0);

    await unlockProjects(page, { email, name: "Amara Okafor", optIn: true });
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    await page.locator("a.next-view").click();
    await expect(page.getByRole("heading", { level: 1, name: "What next" })).toBeVisible();
    await expect(page.getByText(`We’ve emailed a copy to ${email}`)).toBeVisible();
    // The last view says what to do with a project already finished, and links to Add an exhbt.
    await expect(page.getByRole("heading", { level: 2, name: "Already finished a project?" })).toBeVisible();
    await expect(page.getByText("A dissertation, a module project or placement work counts.")).toBeVisible();
    // Free holds one exhbt, so the ideas are not promised as a second and a third (REVIEW.md finding 6).
    await expect(page.getByText(/second and third/)).toHaveCount(0);
    // Logged out after the gate, that address is an account on the live site already (the roadmap email's link made it
    // one), so Add an exhbt emails that address a link to log in with, in one press, and the link comes back to Add an
    // exhbt. Its words say so.
    await expect(page.locator("#main").getByRole("link", { name: "Add a project", exact: true })).toHaveCount(0);
    const add = page.locator("#main").getByRole("button", { name: "Email me a link to add a project", exact: true });
    const sends = await add.evaluate((b) => {
      const button = b as HTMLButtonElement;
      return [(button.form?.elements.namedItem("email") as HTMLInputElement | null)?.value ?? null, button.value];
    });
    expect(sends).toEqual([email, "/exhbts/new"]);

    // The email is in the dev outbox, with a sign-in link back to this roadmap.
    await page.goto("/dev/emails");
    const entry = page.getByRole("link", { name: new RegExp(`to ${email.replace("+", "\\+")}`) });
    await expect(entry).toBeVisible();
    await entry.click();
    const frame = page.frameLocator("iframe");
    // Titled with the matched job from the jobs data (seed in development).
    await expect(frame.getByText(/^Your roadmap to /).first()).toBeVisible();
    await expect(frame.getByText("Already finished a project?")).toBeVisible();
    await expect(frame.getByText(/A dissertation, a module project or placement work counts\./)).toBeVisible();
    await expect(frame.getByText(/second and third/)).toHaveCount(0);
    // The email's own button logs the reader in: Add an exhbt is that same sign-in link, for this
    // address, with only its way on changed to Add an exhbt (e2e/ways-in.spec.ts reads the live site's token).
    const mailed = new URL((await frame.getByRole("link", { name: "Add a project" }).getAttribute("href"))!);
    const signIn = await frame.getByRole("link", { name: "See your full roadmap" }).getAttribute("href");
    expect(signIn).toContain("/auth/dev?email=");
    expect([mailed.pathname, mailed.searchParams.get("next"), mailed.searchParams.get("email")]).toEqual(["/auth/dev", "/exhbts/new", email]);
    expect(mailed.origin).toBe(new URL(signIn!).origin);

    // A different browser can't see it; it is sent to log in instead.
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(resultUrl);
    await expect(otherPage).toHaveURL(/\/login\?next=/);

    // Following the email link in that browser signs in and opens the roadmap, ideas included.
    await otherPage.goto(signIn!);
    await expect(otherPage.getByRole("heading", { level: 1, name: /Your roadmap to/ })).toBeVisible();
    await otherPage.goto(`${resultUrl}?view=projects`);
    await expect(otherPage.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    await other.close();
  });

  test("the roadmap email is sent once, however many times the page loads", async ({ page }) => {
    const email = uniqueEmail("once");
    await buildRoadmap(page);
    await waitForResult(page);
    await unlockProjects(page, { email });
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    await page.reload();
    await page.reload();
    await page.goto("/dev/emails");
    await expect(page.getByRole("link", { name: new RegExp(`to ${email.replace("+", "\\+")}`) })).toHaveCount(1);
  });

  test("free plan: past the monthly limit, the gate refuses the ideas", async ({ page }) => {
    const email = uniqueEmail("limit");
    const limit = ENTITLEMENTS.free.roadmapsPer30Days;
    for (let i = 0; i < limit; i++) {
      await buildRoadmap(page, { role: `Role ${i}` });
      await waitForResult(page);
      await unlockProjects(page, { email });
      await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    }
    await buildRoadmap(page, { role: "One more" });
    await waitForResult(page);
    await unlockProjects(page, { email });
    const noun = limit === 1 ? "roadmap" : "roadmaps";
    await expect(page.getByText(`You've used this month's ${limit} free ${noun}.`)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Your project ideas" })).toBeVisible();
  });

  test("the gate prefills name, email and LinkedIn from the CV, and keeps what's typed on an error", async ({ page }) => {
    await buildRoadmap(page, { cv: CV_WITH_CONTACT });
    await waitForResult(page);
    await page.goto(`${page.url().split("?")[0]}?view=projects`);
    await expect(page.getByText("From your CV. Change anything that’s wrong.")).toBeVisible();
    await expect(page.getByLabel("Name")).toHaveValue("Amara Okafor");
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue("amara.okafor@example.com");
    await expect(page.getByLabel(/LinkedIn/)).toHaveValue("https://www.linkedin.com/in/amara-okafor");

    await page.getByLabel("Name").fill("");
    await page.getByLabel(/LinkedIn/).fill("not a profile");
    await page.getByRole("button", { name: "Show my ideas" }).click();
    await expect(page.locator("#main").getByText("Enter your name.")).toBeVisible();
    await expect(page.locator("#main").getByText(/Use your LinkedIn profile address/)).toBeVisible();
    await expect(page.getByLabel(/LinkedIn/)).toHaveValue("not a profile");

    await page.getByLabel("Name").fill("Amara Okafor");
    await page.getByLabel("Email", { exact: true }).fill(uniqueEmail("gate"));
    await page.getByLabel(/LinkedIn/).fill("linkedin.com/in/amara-okafor");
    await page.getByRole("button", { name: "Show my ideas" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
  });

  test("the gate's one way past is Show my ideas, and the address it was given is the one an idea's Email me a link sends to", async ({ page }) => {
    // The gate sent uses up its address's roadmap for the month, so the CV carries this test's own address rather than
    // the shared one: a second run against the same server would otherwise be refused.
    const fromCv = uniqueEmail("cvgate");
    const cv = CV_WITH_CONTACT.replace("amara.okafor@example.com", fromCv);
    const hydrated = () => expect(page.getByRole("banner").locator("[data-menu][data-menu-ready=true]")).toBeAttached();
    /**
     * The first idea's "Email me a link to add it as an exhbt", which sends the link in one press: the address its form
     * sends it to, where the link comes back to, and the idea itself as the page shows it (its anchor's id and its
     * title), from which that way back is built (e2e/ways-in.spec.ts follows it through).
     */
    const ideaLink = async () => {
      const button = page.getByRole("button", { name: /^Email me a link to add it as a project: / });
      const item = page.getByRole("listitem").filter({ has: button }).first();
      const [email, next] = await item.getByRole("button", { name: /^Email me a link to add it as a project: / }).evaluate((b) => {
        const el = b as HTMLButtonElement;
        return [(el.form?.elements.namedItem("email") as HTMLInputElement | null)?.value ?? null, el.value];
      });
      const id = (await item.locator('[id^="idea-"]').getAttribute("id"))!.replace(/^idea-/, "");
      const title = (await item.getByRole("heading", { level: 2 }).innerText()).trim();
      return { email, next, idea: { id, title } };
    };

    await buildRoadmap(page, { cv });
    await waitForResult(page);
    const roadmapUrl = page.url().split("?")[0];
    const roadmapPath = new URL(roadmapUrl).pathname;
    await page.goto(`${roadmapUrl}?view=projects`);
    await hydrated();
    // Nothing on the gate skips it: its small "Create an account" link lost the name and the roadmap email (30 Nov).
    await expect(page.locator("#main").getByRole("link", { name: "Create an account" })).toHaveCount(0);
    await expect(page.locator("#main").getByRole("button", { name: "Create an account" })).toHaveCount(0);
    await expect(page.getByText("Want to keep this roadmap on any device?")).toHaveCount(0);

    // The email read from the CV goes across, and the way back is the ideas.
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue(fromCv);
    await page.getByRole("button", { name: "Show my ideas" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    const first = await ideaLink();
    expect(first).toEqual({ email: fromCv, next: chosenNext(first.idea, { roadmapId: roadmapPath.split("/").pop()! }), idea: first.idea });

    // An address typed over the CV's is the one that goes across (a second roadmap: the first one's gate has gone).
    await buildRoadmap(page, { cv });
    await waitForResult(page);
    const secondPath = new URL(page.url()).pathname;
    await page.goto(`${secondPath}?view=projects`);
    await expect(page.getByRole("heading", { level: 1, name: "Your project ideas" })).toBeVisible();
    await hydrated();
    const typed = uniqueEmail("signup");
    await page.getByLabel("Email", { exact: true }).fill(typed);
    await page.getByRole("button", { name: "Show my ideas" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ideas to close your gaps" })).toBeVisible();
    const second = await ideaLink();
    expect(second).toEqual({ email: typed, next: chosenNext(second.idea, { roadmapId: secondPath.split("/").pop()! }), idea: second.idea });
  });

  test("the plan: swap ideas one at a time, steered by a note, until it's your plan", async ({ page }) => {
    await buildRoadmap(page, { withCv: true });
    await waitForResult(page);
    await unlockProjects(page, { email: uniqueEmail("plan") });
    const ideas = page.getByRole("list", { name: "Project ideas" });
    await expect(ideas.getByRole("listitem")).toHaveCount(3);
    const status = page.locator("#swap-status");
    const limit = ENTITLEMENTS.free.projectSwapsPerRoadmap;
    await expect(status).toHaveText(`${limit} swaps left`);

    // Swap the second idea with a note: only that one changes, and the note clears.
    await page.getByLabel(/Make some tweaks/).fill("use more real data");
    await page.getByRole("button", { name: "Swap: Placeholder project 2" }).click();
    await expect(ideas.getByRole("listitem").nth(1)).toContainText("Swapped idea 1: use more real data");
    await expect(ideas.getByRole("listitem").nth(0)).toContainText("Placeholder project 1");
    await expect(ideas.getByRole("listitem").nth(2)).toContainText("Placeholder project 3");
    await expect(status).toHaveText(`${limit - 1} swaps left`);
    await expect(page.getByLabel(/Make some tweaks/)).toHaveValue("");

    // Swaps without a note; the last one settles the plan.
    const order = ["Placeholder project 1", "Placeholder project 3"];
    for (let round = 2; round <= limit; round++) {
      await page.getByRole("button", { name: `Swap: ${order[round - 2]}` }).click();
      if (round < limit) await expect(ideas.getByText(`Swapped idea ${round}`, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole("heading", { level: 1, name: "Your plan" })).toBeVisible();
    const plan = page.getByRole("list", { name: "Your plan" });
    await expect(plan.getByRole("listitem")).toHaveCount(3);
    await expect(plan.getByText(`Swapped idea ${limit}`, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Swap/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "See what these projects do for your skills" })).toBeVisible();
  });

  test("the plan: keeping it early ends the swaps", async ({ page }) => {
    await buildRoadmap(page);
    await waitForResult(page);
    await unlockProjects(page, { email: uniqueEmail("keep") });
    await page.getByRole("button", { name: "Keep this plan" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Your plan" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Your plan" }).getByRole("listitem")).toHaveCount(3);
    await expect(page.getByRole("button", { name: /^Swap/ })).toHaveCount(0);
  });

  test("unsubscribe rejects a tampered token", async ({ page }) => {
    await page.goto("/api/email/unsubscribe?token=abc.def");
    await expect(page.getByRole("heading", { name: "That link didn't work" })).toBeVisible();
  });
});

/** The text of each item in a list, in order, once the list is on screen. */
async function listItems(list: Locator): Promise<string[]> {
  await expect(list).toBeVisible();
  return (await list.getByRole("listitem").allTextContents()).map((t) => t.trim());
}
