import type { Page } from "@playwright/test";
import { GO_PAGES } from "../lib/landings";
import AxeBuilder from "./axe";
import { expect, test } from "./editor-test";
import { buildAhead, uniqueEmail, waitForBuilder, warm } from "./helpers";
import { switchOn } from "./start";

/*
 * The landing pages in a browser (decision 0070): what each asks first and where that leads, with the page's own name in the
 * address all the way to the account, which is counted once. The rules with no page open are e2e/landings-rules.spec.ts.
 */
const PAGES = GO_PAGES.map((l) => l.path);
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const enc = encodeURIComponent;
const no = { maxRedirects: 0 };
const signups = async (page: Page, of: string) => (await (await page.request.get(`/dev/events?signups=${of}`)).json()) as { userId: string | null; props: object; at: string }[];
const logIn = (page: Page, email: string, next: string, headers?: Record<string, string>) => page.request.get(`/auth/dev?email=${enc(email)}&next=${enc(next)}`, { ...no, headers });
const withIn = (page: Page) => new URL(page.url()).searchParams.get("with");

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, [...PAGES, "/start", "/go", "/build", "/roadmap/new", "/auth/dev", "/dev/home", "/dev/events?signups=cv", "/dev/start", "/dev/portfolio-kind", "/dev/payments"]);
  await warm(request, [...PAGES, "/start"]);
});
test.beforeEach(async ({ page }) => {
  await switchOn(page.context());
  await page.request.get("/dev/portfolio-kind?kind=page", no);
  await page.request.get("/dev/home?switch=on", no);
});

test("they follow the new pages' switch, stay out of search, and have no address of their own", async ({ page }) => {
  for (const path of PAGES) {
    const res = await page.goto(path);
    expect(res!.status(), path).toBe(200);
    await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]'), path).toHaveAttribute("content", /noindex/);
    await expect(page.locator('link[rel="canonical"]'), path).toHaveAttribute("href", `https://www.exhbt.co.uk${path}`);
    expect((await page.request.get(`/new${path}`, no)).status(), path).toBe(404);
  }
  await page.request.get("/dev/home?switch=off", no);
  for (const path of [...PAGES, "/go"]) expect((await page.request.get(path, no)).status(), path).toBe(404);
});

test("/go sends somebody to one of the four, keeps the words of the address, and is never kept", async ({ page }) => {
  const seen = new Set<string>();
  for (let i = 0; i < 80 && seen.size < 4; i++) {
    const res = await page.request.get("/go?utm_source=x", no);
    expect([res.status(), res.headers()["cache-control"], res.headers()["set-cookie"]]).toEqual([307, "private, no-store", undefined]);
    const to = new URL(res.headers().location!, "http://localhost");
    expect(to.searchParams.get("utm_source")).toBe("x");
    expect(to.searchParams.get("with")).toBe(to.pathname === "/start" ? "go-start" : null);
    seen.add(to.pathname);
  }
  expect([...seen].sort()).toEqual(["/go/final", "/go/roadmap", "/go/video", "/start"]);
  // A chat that draws a preview of the link gets a page too.
  const robot = await page.request.get("/go", { headers: { "user-agent": "WhatsApp/2.24" } });
  expect([robot.status(), (await robot.text()).includes('property="og:title"') || robot.url().includes("/start")]).toEqual([200, true]);
});

test("the first thing on each leads where it should, with the page's name in the address", async ({ page }) => {
  test.setTimeout(240_000);
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    for (const path of PAGES) {
      await page.goto(path);
      const act = path === "/go/roadmap" ? page.getByRole("button", { name: "Build your roadmap" }).first() : page.getByRole(path === "/go/gallery" ? "button" : "link", { name: "Build your exhbt" }).first();
      const box = (await act.boundingBox())!;
      expect(box.y + box.height, `${path} at ${size.width}: in the first screen`).toBeLessThanOrEqual(size.height);
      if (path === "/go/roadmap") await page.locator("#go-job").fill("Data analyst");
      await act.click();
      await expect(page, path).toHaveURL(path === "/go/roadmap" ? /\/roadmap\/new\?/ : /\/build\?/);
      expect(withIn(page), path).toBe(`go-${path.slice(4)}`);
    }
  }
});

test("a name typed at the foot of one goes to the start with the page's name", async ({ page }) => {
  await page.goto("/go/cv");
  await page.locator("#your-name").fill("Maya Clarke");
  await expect(page.locator(".front-url")).toContainText("maya-clarke");
  await page.locator(".front-name button").click();
  await expect(page).toHaveURL(/\/build/);
  await expect(page.locator(".start[data-ready]")).toBeAttached();
  expect(withIn(page)).toBe("go-cv");
});

test("a whole advert pasted on the roadmap's page goes to the builder's own box, line for line", async ({ page }) => {
  const advert = `Graduate data analyst\n\nWhat you’ll do\n${"- Write SQL for the operations team and explain what it shows.\n".repeat(8)}`.trim();
  await page.goto("/go/roadmap");
  await page.locator("#go-job").evaluate((field: HTMLInputElement, words) => {
    const clip = new DataTransfer();
    clip.setData("text/plain", words);
    field.focus();
    field.dispatchEvent(new ClipboardEvent("paste", { clipboardData: clip, bubbles: true }));
    // As the browser does it: a one-line field loses the line breaks.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, words.replace(/\n/g, ""));
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }, advert);
  await page.getByRole("button", { name: "Build your roadmap" }).first().click();
  await waitForBuilder(page);
  await expect(page.locator("#advert")).toHaveValue(advert);
  expect(withIn(page)).toBe("go-roadmap");
});

test("an affiliate who sent them keeps their place on every link", async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(`${path}?with=maya-c`);
    const names = await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>(".front a[href]")].map((a) => new URL(a.href).searchParams.get("with")).concat([...document.querySelectorAll<HTMLInputElement>('input[name="with"]')].map((i) => i.value)));
    expect(names.length, path).toBeGreaterThan(3);
    expect(new Set(names), path).toEqual(new Set(["maya-c"]));
  }
});

test("with no script the forms and the buttons still take the name along", async ({ browser, page }) => {
  const plain = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() });
  const p = await plain.newPage();
  await p.goto("/go/roadmap");
  await p.locator("#go-job").fill("Data analyst");
  await p.getByRole("button", { name: "Build your roadmap" }).first().click();
  await expect(p).toHaveURL(/\/roadmap\/new\?with=go-roadmap&role=Data\+analyst$/);
  await p.goto("/go/cv");
  await p.getByRole("link", { name: "Build your exhbt" }).first().click();
  await expect(p).toHaveURL(/\/build\?with=go-cv$/);
  await p.goto("/go/video");
  await p.locator(".front-name button").click();
  await expect(p).toHaveURL(/\/build\?with=go-video$/);
  // The split's own page for the ads, whose form is the same one.
  await p.goto("/start?with=go-start");
  await p.locator(".front-name button").click();
  await expect(p).toHaveURL(/\/build\?with=go-start$/);
  await plain.close();
});

test("a new account from the CV's page is counted once, by the hour and under nobody, and a later log-in isn't", async ({ page }) => {
  const before = (await signups(page, "cv")).length;
  await page.goto("/go/cv");
  await page.getByRole("link", { name: "Build your exhbt" }).first().click();
  await expect(page).toHaveURL(/\/build\?/);
  const at = new URL(page.url()), email = uniqueEmail("landing");
  const first = await logIn(page, email, at.pathname + at.search);
  expect(new URL(first.headers().location!, at).searchParams.has("with"), "the name has done its work").toBe(false);
  await expect.poll(async () => (await signups(page, "cv")).length).toBe(before + 1);
  const row = (await signups(page, "cv")).at(-1)!;
  expect([row.userId, row.props, row.at.slice(13)]).toEqual([null, { page: "cv" }, ":00:00.000Z"]);
  await logIn(page, email, "/build?with=go-cv");
  // Not by somebody who asks not to be counted, by an affiliate's link, nor under a name that isn't one of our pages.
  for (const [next, headers] of [["/build?with=go-cv", { dnt: "1" }], ["/build?with=go-cv", { "sec-gpc": "1" }], ["/build?with=maya", undefined], ["/build?with=go-nothing", undefined], ["/build", undefined]] as const) {
    expect((await logIn(page, uniqueEmail("landing-no"), next, headers)).status(), next).toBe(307);
  }
  // One more that does count, so that the ones before it have had their time.
  await logIn(page, uniqueEmail("landing-last"), "/portfolio?with=go-cv");
  await expect.poll(async () => (await signups(page, "cv")).length).toBe(before + 2);
});

test("each says near its button that a paid plan puts it online, and doesn't sell one while nobody can buy", async ({ page }) => {
  for (const path of PAGES.filter((p) => p !== "/go/roadmap")) {
    const notes = page.locator("main p").filter({ hasText: /^Free to build/ });
    await page.request.get("/dev/payments?state=open", no);
    await page.goto(path);
    expect(await notes.count(), path).toBeGreaterThan(1);
    await expect(notes.first(), path).toHaveText("Free to build, and only you can see it. £9 a year puts it online.");
    await page.request.get("/dev/payments?state=closed", no);
    await page.goto(path);
    for (const note of await notes.all()) await expect(note, path).toHaveText("Free to build, and only you can see it. Putting it online needs a paid plan, and you can’t buy one yet.");
    await expect(page.getByText("£"), path).toHaveCount(0);
  }
});

test("the video plays only when asked, and a phone has the tall cut and a laptop the wide one", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => void (/\.mp4/.test(r.url()) && asked.push(new URL(r.url()).pathname)));
  for (const [width, height, cut] of [[1440, 900, "wide"], [820, 1180, "wide"], [390, 844, "tall"], [844, 390, "tall"]] as const) {
    asked.length = 0;
    await page.setViewportSize({ width, height });
    await page.goto("/go/video");
    const shown = page.locator("video:visible");
    await expect(shown, `${width}`).toHaveCount(1);
    await expect(shown).toHaveAttribute("data-cut", cut);
    for (const v of await page.locator("video").all()) expect(await v.evaluate((e: HTMLVideoElement) => [e.autoplay, e.loop, e.controls, e.preload, e.playsInline])).toEqual([false, false, true, "none", true]);
    await page.waitForLoadState("networkidle");
    expect(asked).toEqual([]);
    await shown.evaluate((v: HTMLVideoElement) => void v.play().catch(() => undefined));
    await expect.poll(() => new Set(asked)).toEqual(new Set([`/video/demo-${cut}.mp4`]));
  }
});

test("nothing runs off the side from 320 pixels up, and axe finds nothing", async ({ page }) => {
  test.setTimeout(240_000);
  for (const path of PAGES) {
    for (const width of [320, 375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
      if (width === 375 || width === 1440) {
        const found = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target).join(", ")}`), `${path} at ${width}`).toEqual([]);
      }
    }
  }
});
