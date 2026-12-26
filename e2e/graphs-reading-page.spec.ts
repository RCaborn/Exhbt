import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { project, sectionOf } from "./graphs-reading";

/*
 * A graph made from a person's own rows, as an employer meets it (decision 0046): on the project's page in place of the
 * plain chart, on the person's page and a job link's page as its small drawing, on paper and with scripts off.
 */

const NEW = ["exhbt2", "plate", "field", "drawing", "night2", "ledger2", "logbook", "gallery"], EARLIER = ["exhbt", "mono"];

async function put(request: APIRequestContext, look: string, docs: Record<string, ExhbtDoc>) {
  const username = `read-${look}`;
  const r = await request.post("/dev/portfolio-parity", {
    data: {
      username, look, plan: "max", person: { name: "Alex McNeil", headline: "Marketing student" }, featured: null,
      exhbts: Object.entries(docs).map(([key, doc]) => ({ key, slug: key, doc })),
      jobLinks: [{ slug: "job", company: "Acme", roleTitle: "Analyst", picks: Object.keys(docs).map((exhbt) => ({ exhbt, reason: "It fits." })) }],
    },
  });
  expect(r.ok(), await r.text()).toBe(true);
  return { home: `/p/${username}`, page: (key: string) => `/p/${username}/${key}` };
}
const plainOf = (id: string) => ({ ...sectionOf(id), recipe: undefined });
const main = (page: Page) => page.locator(".graph .gx-plot[data-main]");
/** All a reader has of the graph without a press, in one line: the words and numbers written on the drawing, and the line under it. Where the drawing says it all, as on a wide page, that line is empty. */
const inView = (page: Page) =>
  page.locator(".graph").evaluate((g) =>
    [...g.querySelectorAll(".gx-plot[data-main] text, .gx-foot [data-said]")]
      .filter((t) => { const b = t.getBoundingClientRect(); return b.width > 0 && b.height > 0; })
      .map((t) => (t as HTMLElement).innerText ?? t.textContent)
      .join(" ").replace(/\s+/g, " "),
  );
/** What each graph can't do without: the names of what is compared and the numbers the title is about, at any width. */
const SAYS = { "08": ["Before the card", "\u00a3447.83", "With the card", "\u00a3468.64"], "03": ["28 day", "7 day", "Design strength", "40 N/mm\u00b2", "Lowest mean", "34.3 N/mm\u00b2"] };
const nothingPastTheEdge = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test.describe("a graph from a person's own rows", () => {
  test.slow();

  for (const look of [...NEW, ...EARLIER])
    test(`${look}: it takes the plain chart's place on the project's page, and the small drawing the card's`, async ({ page, request }) => {
      const at = await put(request, look, { card: project(sectionOf("08")), plain: project(plainOf("08")) });
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(at.page("card"));
        const part = page.locator('[data-part="graph"]');
        await expect(part).toHaveCount(1);
        await expect(part.locator(".graph")).toHaveCount(1);
        await expect(part.locator("figure")).toHaveCount(1);
        await expect(main(page)).toBeVisible();
        expect(await nothingPastTheEdge(page), `${width}`).toBe(true);
        // Never the narrow column beside "What I found", and its number is said once, by the graph.
        if (width === 1280) expect((await part.locator(".graph").boundingBox())!.width).toBeGreaterThan(600);
        await expect(page.locator("[data-result]")).toHaveCount(0);

        await page.goto(at.page("plain"));
        await expect(page.locator('[data-part="graph"] figure')).toHaveCount(1);
        await expect(page.locator(".graph")).toHaveCount(0);

        await page.goto(at.home);
        await expect(page.locator(".gs")).toHaveCount(1);
        await expect(page.locator(".gs svg")).toHaveAttribute("aria-label", /£447\.83/);
        // Mono lists every project but the featured one as a line of text.
        await expect(page.locator("[data-key-figure=chart]")).toHaveCount(look === "mono" ? 1 : 2);
        expect(await nothingPastTheEdge(page), `home ${width}`).toBe(true);
      }
      await page.goto(at.page("job"));
      await expect(page.getByText("Acme").first()).toBeVisible();
      await expect(page.locator(".gs")).toHaveCount(1);
    });

  test("the script's drawing takes the server's place and nothing on the page moves", async ({ page, request }) => {
    const at = await put(request, "exhbt2", { card: project(sectionOf("08")), cloud: project(sectionOf("03")) });
    for (const width of [1280, 768, 390])
      for (const key of ["card", "cloud"]) {
        await page.setViewportSize({ width, height: 844 });
        // The feel script is held until the page has been measured as it arrived.
        await page.goto(at.page(key), { waitUntil: "commit" });
        await main(page).waitFor();
        await page.evaluate(() => document.fonts.ready);
        const foot = () => page.evaluate(() => document.documentElement.scrollHeight);
        const before = await foot();
        await main(page).scrollIntoViewIfNeeded();
        await expect(page.locator(".graph .gx-tip")).toBeAttached();
        expect(Math.abs((await foot()) - before), `${key} at ${width}`).toBeLessThanOrEqual(1);
        const says = await inView(page);
        for (const t of SAYS[key === "card" ? "08" : "03"]) expect(says, `${key} at ${width}`).toContain(t);
        if (width === 390) await expect(page.locator(".graph [data-said]")).toBeVisible();
      }
  });

  test("the readout never covers the numbers the title is about", async ({ page, request }) => {
    const at = await put(request, "exhbt2", { card: project(sectionOf("93")) });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(at.page("card"));
    await main(page).scrollIntoViewIfNeeded();
    const tip = page.locator(".graph .gx-tip");
    await expect(tip).toBeAttached();
    const box = (await main(page).boundingBox())!;
    for (const x of [0.4, 0.5, 0.6, 0.7]) {
      await page.mouse.move(box.x + box.width * x, box.y + box.height * 0.35);
      await expect(tip).toHaveAttribute("data-on", "");
      const over = await tip.evaluate((t) => {
        const a = t.getBoundingClientRect();
        return [...t.closest(".gx-plot")!.querySelectorAll("text")].filter((e) => /64%|before midnight/.test(e.textContent!)).filter((e) => { const b = e.getBoundingClientRect(); return b.width && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2; }).map((e) => e.textContent);
      });
      expect(over, `${x}`).toEqual([]);
    }
  });

  test("See the numbers opens the table, which says where they were read from", async ({ page, request }) => {
    const at = await put(request, "exhbt2", { card: project(sectionOf("08")) });
    await page.goto(at.page("card"));
    const see = page.getByRole("button", { name: "See the numbers" }), from = page.getByText("Date and daily takings come from cafe_takings_90days.csv.");
    await expect(see).toBeVisible();
    const box = () => from.evaluate((e) => e.getBoundingClientRect().width);
    expect(await box()).toBeLessThanOrEqual(1);
    await see.click();
    expect(await box()).toBeGreaterThan(100);
    const { violations } = await new AxeBuilder({ page }).include(".graph").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target)}`)).toEqual([]);
    await page.getByRole("button", { name: "Hide the numbers" }).click();
    expect(await box()).toBeLessThanOrEqual(1);
  });

  test("with no script the drawing, its words and its small print are all there", async ({ browser, request, baseURL }) => {
    const at = await put(request, "exhbt2", { card: project(sectionOf("08")) });
    for (const width of [1280, 390]) {
      const page = await (await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width, height: 844 } })).newPage();
      await page.goto(at.page("card"));
      await expect(main(page).locator("svg:visible")).toHaveCount(1);
      await expect(page.getByText("Before the card").locator("visible=true").first()).toBeVisible();
      const says = await inView(page);
      for (const t of SAYS["08"]) expect(says, `${width}`).toContain(t);
      if (width === 390) await expect(page.locator(".graph [data-said]").locator("visible=true").first()).toBeVisible();
      await expect(page.getByRole("button", { name: "See the numbers" })).toHaveCount(0);
      await page.context().close();
    }
  });

  test("on paper it is one drawing in the darker pair, with no buttons", async ({ page, request }) => {
    const at = await put(request, "night2", { card: project(sectionOf("08")) });
    await page.goto(at.page("card"));
    await main(page).waitFor();
    await page.emulateMedia({ media: "print" });
    await expect(main(page).locator("svg:visible")).toHaveCount(1);
    await expect(page.locator(".graph-see")).toBeHidden();
    const ink = await page.locator(".graph").evaluate((e) => getComputedStyle(e).getPropertyValue("--g-ground").trim());
    expect(ink.toLowerCase()).toBe("#ffffff");
  });

  test("a graph with too many rows for the page fetches them the first time it is touched", async ({ page, request }) => {
    const r = await request.post("/dev/parity", { data: { username: "read-rows", slug: "cache", plan: "max", rowFiles: true, doc: project(sectionOf("06")) } });
    expect(r.ok(), await r.text()).toBe(true);
    const { id, url } = (await r.json()) as { id: string; url: string };
    const kept = (await (await request.get(`/dev/parity?id=${id}`)).json()) as { published: ExhbtDoc };
    expect(JSON.stringify(kept.published)).toContain('"file":"');

    const files: string[] = [];
    page.on("request", (q) => /\/api\/files\/|\/dev\/files\//.test(q.url()) && files.push(q.url()));
    const html = await (await request.get(url)).text();
    await page.goto(url);
    await expect(main(page)).toBeVisible();
    await main(page).scrollIntoViewIfNeeded();
    await expect(page.locator(".graph [data-ready]")).toBeAttached();
    expect(files).toEqual([]);
    // None of the 4,986 readings is in what the page's scripts are sent. The development server also writes down what each part
    // was made from ({"name":"Graph",…,"props":…}), which the finished site doesn't, so those lines are left out here.
    const sent = html.replace(/"\]\)<\/script><script[^>]*>self\.__next_f\.push\(\[1,"/g, "").split("\\n").filter((l) => !/^\w*:?D?\{\\"name\\":/.test(l)).join("\n");
    expect(sent).toContain("rowsUrl");
    expect(sent.match(/.{0,200}\\"v\\":\[/)?.[0] ?? "").toBe("");

    const box = (await main(page).boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.6);
    await expect(page.locator(".graph .gx-tip[data-on]")).toBeVisible();
    expect(files).toHaveLength(1);
  });
});
