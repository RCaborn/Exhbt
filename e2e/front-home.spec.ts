import AxeBuilder from "./axe";
import { expect, test, type Page } from "@playwright/test";
import { GO_PAGES } from "../lib/landings";
import { nameState } from "../lib/link-suggest";
import { buildAhead } from "./helpers";
import { field, KEY, kept, open, PHONE, put, answers } from "./start";

/*
 * Home under its first screen, and the ads page (decision 0051). The switches are this browser's own cookies, but the graphs'
 * and the story's are the server's variables, so what they change is looked at on /dev/front/home, which has them on. How
 * the story itself stands there is e2e/front-story.spec.ts's.
 */

const LAPTOP = { width: 1440, height: 900 };
const PARTS = "/dev/front/home";
/** The graphs without the story: today's steps, over the winter. */
const STEPS = `${PARTS}?story=off`;
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function switches(page: Page, on: { start?: boolean; themes?: boolean } = {}) {
  await page.request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await page.request.get(`/dev/start?switch=${on.start === false ? "off" : "on"}`, { maxRedirects: 0 });
  await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 });
  await page.request.get(`/dev/themes?set=${on.themes === false ? "off" : "on"}`, { maxRedirects: 0 });
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const looks = (page: Page) => page.getByRole("radiogroup", { name: "Look" });
const slider = (page: Page) => page.getByRole("slider", { name: "Week of the winter" });
const name = (page: Page) => page.getByRole("textbox", { name: "Your name" });
const build = (page: Page) => page.locator(".front-name").getByRole("button", { name: "Build your exhbt" });
const url = (page: Page) => page.locator(".front-url");
const status = (page: Page) => page.locator(".front-name-line");

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await request.get("/dev/home?switch=on", { maxRedirects: 0 });
  await request.get("/dev/start?switch=on", { maxRedirects: 0 });
  await buildAhead(request, ["/", "/start", "/build", PARTS, "/dev/themes?set=on", "/api/build/link", "/api/build/state"]);
});
test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  await switches(page);
});

test("Home says what the drawing says, in its order, and its rows lead where they say", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  const heads = await main.getByRole("heading", { level: 2 }).allTextContents();
  const mine = ["A CV says it.", "An exhbt shows it.", "Eight looks. Press one.", "Questions", "Put your name on it."];
  expect(heads.filter((h) => mine.includes(h))).toEqual(mine);
  await expect(main.getByRole("link", { name: "Free to build. £9 a year puts it online." })).toHaveAttribute("href", /\/pricing$/);
  await expect(main.getByRole("link", { name: "Get a free roadmap for the job you want." })).toHaveAttribute("href", /\/roadmap\/new$/);
  await expect(main.getByRole("link", { name: "Universities can give it to every student." })).toHaveAttribute("href", /\/universities$/);
  const asked = ["Will the AI make things up?", "Who can see my projects?", "Is the address really mine?"];
  expect((await main.locator(".front-qs summary").allTextContents()).map((s) => s.trim())).toEqual([...asked, "What if I stop paying?"]);
  await main.getByText("Is the address really mine?").click();
  await expect(main.getByText("On Free it’s reserved for you, and nobody else can take it. Nothing opens at it until you’re on a paid plan.")).toBeVisible();
  // Under the typed name, as on the ads page.
  await expect(main.locator(".front-own-note")).toHaveText("Free to build. £9 a year puts it online.");
  await main.getByText("What if I stop paying?").click();
  await expect(main.getByText("Nothing is deleted. Your exhbt goes back to being private")).toBeVisible();
  // While nobody can pay, nobody is told about stopping.
  await page.request.get("/dev/payments?state=closed", { maxRedirects: 0 });
  await page.goto("/");
  await expect(main.getByRole("link", { name: "Free to build. See the plans." })).toBeVisible();
  await expect(main.locator(".front-own-note")).toHaveText("Free to build.");
  await expect(main.locator(".front-qs summary")).toHaveText(asked);
  // With the start off, somebody on Free can't reserve an address, so Home doesn't say they can.
  await switches(page, { start: false });
  await page.goto("/");
  await main.getByText("Is the address really mine?").click();
  await expect(main.getByText("You choose it once you’re on a paid plan, and nobody else can take it. It’s a name on exhbt.co.uk, so there’s nothing to set up.")).toBeVisible();
  await expect(main.getByText(/reserved for you/)).toHaveCount(0);
});

// Rem is what a reader's own text size changes, and the page has px of its own beside it.
for (const [on, viewport] of [["a phone", PHONE], ["a small phone", { width: 320, height: 640 }], ["a laptop", { width: 1280, height: 800 }]] as const) {
  test(`with the text at twice its size on ${on}, nothing is cut, broken in two or laid over anything else`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const path of ["/", "/dev/front/top", PARTS, "/pricing", "/universities", "/demo", "/start", ...GO_PAGES.map((l) => l.path)]) {
      await page.goto(path);
      await page.addStyleTag({ content: "html { font-size: 200% !important }" });
      await page.locator("[data-feed][data-ready], .front-looks, .front-main:not(:has([data-feed])) h1").first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => sideways(page), `${path} sideways`).toBeLessThanOrEqual(0);
      const wrong = await page.evaluate(() => {
        const out: string[] = [];
        // The box of the words that are drawn: a date's whole day and month is there for a screen reader alone.
        const box = (e: Element) => {
          const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), all: DOMRect[] = [];
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const r = document.createRange();
            r.selectNodeContents(n);
            if (!n.parentElement!.closest(".sr-only")) all.push(...r.getClientRects());
          }
          const left = Math.min(...all.map((q) => q.left)), top = Math.min(...all.map((q) => q.top));
          return new DOMRect(left, top, Math.max(...all.map((q) => q.right)) - left, Math.max(...all.map((q) => q.bottom)) - top);
        };
        // No word of these stands on two lines.
        for (const e of document.querySelectorAll(".front-main :is(h1, h2), .front-alex-name, .front-dates li")) {
          const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode())
            for (const m of (n.textContent ?? "").matchAll(/[\p{L}\p{N}]+/gu)) {
              const r = document.createRange();
              r.setStart(n, m.index);
              r.setEnd(n, m.index + m[0].length);
              if (!e.closest(".sr-only") && !n.parentElement!.closest(".sr-only") && new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size > 1) out.push(`broken: ${m[0]}`);
            }
        }
        // Words that lie over a picture, or in one, keep clear of each other and inside it.
        const groups: [string, string][] = [[".front-dates", "li, .front-dates-year, .front-dates-gap"], [".front-chart-pair", ":scope > span, b, em"], [".front-winter", ".front-winter-words > span, .front-winter-days > span"], [".front-plot", ":scope > span"], [".front-pane", ".front-pane-name b:first-child, .astryx-button"], [".front-look-who", ".front-look-round, .front-look-name"], [".front-look-top", "span"], [".front-example-bar", "p, a"]];
        for (const [where, what] of groups)
          for (const g of document.querySelectorAll(where)) {
            const all = [...g.querySelectorAll(what)].filter((e) => e.checkVisibility()).map((e) => ({ t: e.textContent!.trim(), r: box(e) }));
            const face = (g.closest(".front-feed, .front-look, .front-said") ?? g).getBoundingClientRect();
            all.forEach((a, i) => {
              if (a.r.left < face.left - 1 || a.r.right > face.right + 1) out.push(`${where} cut: ${a.t}`);
              for (const b of all.slice(i + 1)) if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 4) out.push(`${where} over: ${a.t} / ${b.t}`);
            });
          }
        for (const b of document.querySelectorAll(".front-main .astryx-button, .front-shot-pill")) {
          const words = box(b), edge = b.getBoundingClientRect(), pad = parseFloat(getComputedStyle(b).paddingLeft);
          if (words.left < edge.left + pad - 1 || words.right > edge.right - pad + 1 || words.bottom > edge.bottom) out.push(`button: ${b.textContent}`);
        }
        return out;
      });
      expect(wrong, path).toEqual([]);
    }
  });
}

for (const [on, viewport] of [["a laptop", LAPTOP], ["a phone", PHONE]] as const) {
  test.describe(`on ${on}`, () => {
    test.use({ viewport, hasTouch: viewport === PHONE });

    test("the CV's line runs into the project's first step", async ({ page }) => {
      await page.goto(STEPS);
      const at = await page.evaluate(() => {
        const box = (s: string) => {
          return document.querySelector(s)!.getBoundingClientRect();
        };
        const line = box(".front-cv-line i"), step = box(".front-steps li"), head = box(".front-cv + .front-h2"), cv = box(".front-cv");
        return { line: { l: line.left, r: line.right, t: line.top, b: line.bottom }, step: { l: step.left, t: step.top }, head: { t: head.top, b: head.bottom, l: head.left }, cv: { b: cv.bottom } };
      });
      if (viewport === LAPTOP) {
        // Level with the middle of the first step's mark, and as far as it.
        expect(Math.abs(at.line.t + 2 - (at.step.t + 12)), JSON.stringify(at)).toBeLessThan(2);
        expect(Math.abs(at.line.r - (at.step.l + 11))).toBeLessThan(2);
      } else {
        // Down past the heading, on the steps' own line.
        expect(Math.abs(at.line.l - (at.step.l + 9)), JSON.stringify(at)).toBeLessThan(1.5);
        expect(at.line.b).toBeGreaterThanOrEqual(at.head.t - 1);
        expect(Math.abs(at.head.b - at.step.t)).toBeLessThan(1.5);
      }
    });

    test("what was found stands clear of its graph, with the graphs on or off", async ({ page }) => {
      for (const path of ["/", STEPS, PARTS]) {
        await page.goto(path);
        const gap = await page.locator(".front-said :is(.front-found, .st-f)").evaluate((h) => (document.querySelector(".front-said .front-winter") ?? h.nextElementSibling!).getBoundingClientRect().top - h.getBoundingClientRect().bottom);
        expect(gap, path).toBeGreaterThan(12);
      }
    });

    test("nothing runs off the side at any width, in any look, on Home or the ads page", async ({ page }) => {
      for (const path of ["/", PARTS, "/start"]) {
        await page.goto(path);
        for (const width of viewport === PHONE ? [320, 360, 387, 390, 600] : [768, 1023, 1024, 1440]) {
          await page.setViewportSize({ width, height: viewport.height });
          expect(await sideways(page), `${path} at ${width}`).toBeLessThanOrEqual(0);
          if (path === "/start") continue;
          for (const radio of await looks(page).getByRole("radio").all()) {
            await radio.check();
            const at = `${path} at ${width} in ${await radio.getAttribute("value")}`;
            expect(await sideways(page), at).toBeLessThanOrEqual(0);
            // The picture hides what runs off it, so the name is measured: inside its page, and clear of the round beside it.
            const [out, over] = await page.locator(".front-look").evaluate((look) => {
              const words = document.createRange();
              words.selectNodeContents(look.querySelector(".front-look-name")!);
              const all = [...words.getClientRects()], round = look.querySelector(".front-look-round")!.getBoundingClientRect(), box = look.getBoundingClientRect();
              return [all.some((r) => r.right > box.right - 12), all.some((r) => r.right > round.left + 1 && r.left < round.right - 1 && r.bottom > round.top + 8 && r.top < round.bottom - 8)];
            });
            expect([out, over], `the name ${at}`).toEqual([false, false]);
          }
        }
      }
    });

    test("the address is as wide as the page and no wider, typed or not, with the start on or off", async ({ page }) => {
      const over = () => url(page).evaluate((p) => p.lastElementChild!.getBoundingClientRect().right - p.getBoundingClientRect().right);
      for (const start of [false, true]) {
        await switches(page, { start });
        await page.goto("/");
        await page.evaluate(() => document.fonts.ready);
        for (const width of viewport === PHONE ? [320, 390, 600] : [1024, 1440]) {
          await page.setViewportSize({ width, height: viewport.height });
          expect(await over(), `at ${width}`).toBeLessThanOrEqual(0);
          expect(await over(), `at ${width}`).toBeGreaterThan(-width * 0.06);
        }
      }
      await name(page).fill("Alexandra Featherstonehaugh-Smythe");
      await expect.poll(over).toBeLessThanOrEqual(0);
    });

    test("it passes axe", async ({ page }) => {
      for (const path of ["/", PARTS, "/start"]) {
        await page.goto(path);
        await expect(name(page)).toBeVisible();
        await name(page).fill("Priya Shah");
        const found = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target).join(", ")}`), path).toEqual([]);
      }
    });

    test("a name is an address and a page, and goes to the start with nothing in between", async ({ page }) => {
      const sent: string[] = [];
      page.on("request", (r) => sent.push(`${r.url()} ${r.postData() ?? ""}`));
      await page.goto("/");
      await expect(url(page)).toHaveText("your-name.exhbt.co.uk");
      await expect(status(page)).toBeEmpty();
      const before = await page.evaluate(() => [Object.keys(localStorage).length, document.cookie, location.href]);
      const who = `Priya Shah${Date.now().toString(36)}`;
      const { address } = nameState(who, 40);
      await name(page).pressSequentially(who);
      await expect(url(page)).toHaveText(`${address}.exhbt.co.uk`);
      await expect(page.locator(".front-yours-who")).toContainText(who);
      await expect(page.locator(".front-yours-who > span")).toHaveText("PS");
      await expect(status(page)).toHaveText("We’ll check it’s free when you start.");
      // As wide as it can be without running over.
      const [wide, room] = await url(page).evaluate((p) => [[...p.children].reduce((n, e) => n + e.getBoundingClientRect().width, 0), p.clientWidth]);
      expect(wide!).toBeLessThanOrEqual(room! + 0.5);
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => [Object.keys(localStorage).length, document.cookie, location.href])).toEqual(before);
      expect(sent.filter((s) => /priya/i.test(decodeURIComponent(s)))).toEqual([]);

      await build(page).click();
      await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
      await expect(page).toHaveURL(/\/build\?step=[a-z-]+$/);
      await expect(page.locator("#start-name")).toHaveCount(0);
      await expect.poll(async () => (await kept(page))?.state).toMatchObject({ name: who, link: address, linkTyped: true });
      expect(sent.filter((s) => /priya/i.test(decodeURIComponent(s)) && !s.includes("/api/build/link"))).toEqual([]);
      // The browser's Back is Home, with the name still in the field.
      await page.goBack();
      await expect(page.getByRole("heading", { name: "Put your name on it." })).toBeAttached();
      await expect(url(page)).toHaveText(/^(your-name|priya-shah.*)\.exhbt\.co\.uk$/);
    });
  });
}

test("what the line under the field says, for each kind of name", async ({ page }) => {
  await page.goto("/start");
  await build(page).click();
  await expect(status(page)).toHaveText("Type your name to start.");
  await expect(name(page)).toBeFocused();
  await expect(name(page)).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(/\/start$/);
  for (const [typed, address, line] of [
    ["Alex McNeil", "alex-mcneil", "The example has this one. You pick yours next."],
    ["王小明", "your-name", "An address uses the letters a to z, numbers and hyphens."],
    ["Al", "your-name", "An address needs at least three letters or numbers."],
    ["Admin", "your-name", "Exhbt uses that one itself. Try your full name."],
    ["   ", "your-name", ""],
  ] as const) {
    await name(page).fill(typed);
    await expect(url(page), typed).toHaveText(`${address}.exhbt.co.uk`);
    await expect(status(page), typed).toHaveText(line);
    await expect(name(page)).not.toHaveAttribute("aria-invalid", "true");
  }
});

test("the example's own address isn't handed on, and Enter does what the button does", async ({ page }) => {
  await page.goto("/start");
  await name(page).fill("Alex McNeil");
  await name(page).press("Enter");
  await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
  await expect.poll(async () => (await kept(page))?.state).toMatchObject({ name: "Alex McNeil", linkTyped: false });
});

test("answers already in the browser are not written over by a new name", async ({ page }) => {
  await put(page, answers("Rosa Diaz"));
  await open(page, "/build#name=Priya+Shah&link=priya-shah");
  await expect(page).toHaveURL(/\/build\?step=link$/);
  expect((await kept(page))!.state.name).toBe("Rosa Diaz");
  await expect(field(page)).not.toHaveValue("priya-shah");
  await page.evaluate((k) => localStorage.removeItem(k), KEY);
});

test("with no script the looks still change, and the button opens the start with nothing typed in the address", async ({ browser, baseURL }) => {
  const c = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await c.newPage();
  await switches(page);
  await page.goto("/");
  const ground = () => page.locator(".front-look").evaluate((e) => getComputedStyle(e).backgroundColor);
  const first = await ground();
  await looks(page).getByRole("radio", { name: "Night, Max plan" }).check();
  expect(await ground()).not.toBe(first);
  await expect(page.locator(".front-dock p")).toHaveText(/Night\s*Max plan/, { useInnerText: true });
  await name(page).fill("Priya Shah");
  await build(page).click();
  await expect(page).toHaveURL(/\/build\??$/);
  await c.close();
});

test("the looks are eight radios, moved through with the arrow keys, each with its plan", async ({ page }) => {
  await page.goto(PARTS);
  const radios = looks(page).getByRole("radio");
  await expect(radios).toHaveCount(8);
  const said = await radios.evaluateAll((l) => l.map((r) => r.getAttribute("aria-label")));
  expect(said[0]).toBe("Exhbt, Free");
  expect(said.slice(1).every((s) => /, (Premium|Max) plan$/.test(s!))).toBe(true);
  await radios.first().focus();
  const seen = new Set<string>();
  for (let i = 0; i < 8; i++) {
    seen.add(await page.locator(".front-look").evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e.querySelector(".front-look-name")!).fontFamily].join()));
    // The marks are a look's own: a dot, or a shape drawn in place of it.
    const shape = await radios.nth(i).getAttribute("data-many");
    await expect(page.locator('.front-look-tiles g[data-mark="many"] path')).toHaveCount(shape ? 2 : 0);
    // Past the last one Chrome goes round to the first and Safari stays put.
    if (i < 7) await page.keyboard.press("ArrowRight");
  }
  expect(seen.size).toBe(8);
  await expect(radios.last()).toBeChecked();
  await page.keyboard.press("ArrowLeft");
  await expect(radios.nth(6)).toBeChecked();
});

test("pressing a look leaves the page where it was", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto(PARTS);
  const radios = await looks(page).getByRole("radio").all();
  await radios[0]!.scrollIntoViewIfNeeded();
  const at = await page.evaluate(() => scrollY);
  for (const radio of [...radios.slice(1), radios[0]!]) {
    await radio.check();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    expect(await page.evaluate(() => scrollY), (await radio.getAttribute("value"))!).toBe(at);
  }
});

test("a look pressed before the page's script has loaded stays pressed", async ({ page }) => {
  let go = () => {};
  const held = new Promise<void>((done) => (go = done));
  await page.route(/\.js(\?|$)/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(PARTS, { waitUntil: "commit" });
  const night = looks(page).getByRole("radio", { name: /^Night/ });
  await night.check();
  await expect(page.locator(".front-wear")).not.toHaveAttribute("data-over-dark");
  go();
  // The script has the page once this is set, and it reads the radio that is on.
  await expect(async () => {
    await name(page).fill("");
    await name(page).fill("Priya Shah");
    await expect(url(page)).toHaveText("priya-shah.exhbt.co.uk", { timeout: 500 });
  }).toPass();
  await expect(night).toBeChecked();
  await expect(page.locator(".front-wear")).toHaveAttribute("data-over-dark");
});

test("a look's words can be read on it: axe passes a picture by, so they are measured here", async ({ page }) => {
  for (const themes of [true, false]) {
    await switches(page, { themes });
    await page.goto(PARTS);
    for (const radio of await looks(page).getByRole("radio").all()) {
      await radio.check();
      const words = await page.locator(".front-look").evaluate((look) => {
        const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const light = (colour: string) => {
          c.clearRect(0, 0, 1, 1);
          c.fillStyle = colour;
          c.fillRect(0, 0, 1, 1);
          const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const under = (e: Element): string => (/(?:, 0\)|^transparent)$/.test(getComputedStyle(e).backgroundColor) ? under(e.parentElement!) : getComputedStyle(e).backgroundColor);
        return [...look.querySelectorAll(".front-look-top, .front-look-name, .front-look-line, .front-look-round, .front-look-title, .front-look-axis, .front-look-graph span")].map((e) => {
          const [a, b] = [light(getComputedStyle(e).color), light(under(e))].sort((x, y) => y - x);
          return { of: e.className || e.textContent, ratio: (a! + 0.05) / (b! + 0.05) };
        });
      });
      expect(words.length).toBeGreaterThan(3);
      expect(words.filter((w) => w.ratio < 4.5), (await radio.getAttribute("aria-label"))!).toEqual([]);
    }
  }
});

test("with the themes off there are today's eight looks", async ({ page }) => {
  await switches(page, { themes: false });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Eight looks. Press one." })).toBeVisible();
  await expect(looks(page).getByRole("radio")).toHaveCount(8);
  await looks(page).getByRole("radio", { name: "Studio, Max plan" }).check();
  await expect(page.locator(".front-look")).toHaveCSS("background-color", "rgb(211, 56, 28)");
});

test("with the start off there is no field: the address is Alex's, and the ads page asks about the job", async ({ page }) => {
  await switches(page, { start: false });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your own address." })).toBeAttached();
  await expect(url(page)).toHaveText("alex-mcneil.exhbt.co.uk");
  await expect(name(page)).toHaveCount(0);
  await page.goto("/start?utm_source=poster&other=1");
  await expect(page.getByRole("heading", { level: 1, name: "What job do you want?" })).toBeVisible();
  await page.getByRole("textbox", { name: "Describe the job you want" }).fill("Data analyst");
  await page.getByRole("button", { name: "Build your roadmap" }).click();
  await expect(page).toHaveURL(/\/roadmap\/new\?(?=.*utm_source=poster)(?=.*role=Data)(?!.*other)/);
});

test("the ads page is the one headline and the one action", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/start");
  await expect(page.getByRole("heading", { level: 1, name: "Make a website from your coursework." })).toBeVisible();
  await expect(page.getByText("Free to build. £9 a year puts it online.")).toBeVisible();
  await expect(build(page)).toBeInViewport();
  expect(await page.getByRole("main").getByRole("link").count()).toBe(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test.describe("the week", () => {
  const words = (page: Page) => page.locator(".front-week").innerText();
  test("keys move it a day or a week, and it stops at both ends", async ({ page }) => {
    await page.goto(PARTS);
    const s = slider(page);
    await expect(s).toHaveAttribute("aria-valuetext", "18 to 24 January: Calendar only 6.0%, With heat loss 1.6%");
    await expect(s).toHaveAttribute("aria-valuemax", "176");
    await s.focus();
    for (const [key, at] of [["ArrowRight", 111], ["ArrowLeft", 110], ["PageUp", 117], ["PageDown", 110], ["Home", 1], ["ArrowLeft", 1], ["End", 176], ["ArrowRight", 176]] as const) {
      await page.keyboard.press(key);
      await expect(s, key).toHaveAttribute("aria-valuenow", String(at));
    }
    expect(await words(page)).toContain("25 to 31 March");
    await expect(page.locator(".front-week path")).toHaveCount(3);
  });

  test("a mouse drags it, and a press beside it brings it there", async ({ page }) => {
    await page.setViewportSize(LAPTOP);
    await page.goto(PARTS);
    const s = slider(page);
    await expect(s).toBeVisible();
    await s.scrollIntoViewIfNeeded();
    const drawn = () => page.locator('.front-week path[data-line="real"]').getAttribute("d");
    const before = await drawn();
    const [box, plot] = [(await s.boundingBox())!, (await page.locator(".front-winter-plot").boundingBox())!];
    const day = plot.width / 182, y = plot.y + plot.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 20 * day, y, { steps: 6 });
    await page.mouse.up();
    await expect(s).toHaveAttribute("aria-valuenow", "90");
    await expect.poll(drawn).not.toBe(before);
    await page.mouse.click(plot.x + 3.5 * day, y);
    await expect(s).toHaveAttribute("aria-valuenow", "1");
  });

  test("a finger across drags it, and a finger down the page only scrolls", async ({ browser, baseURL, browserName }) => {
    test.skip(browserName !== "chromium", "the touches are sent through Chromium's own protocol");
    const c = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true, baseURL });
    const page = await c.newPage();
    await switches(page);
    await page.goto(PARTS);
    const s = slider(page);
    await expect(s).toBeVisible();
    await page.locator(".front-winter").evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    const cdp = await c.newCDPSession(page);
    const plot = (await page.locator(".front-winter-plot").boundingBox())!;
    const day = plot.width / 182;
    const swipe = async (from: [number, number], to: [number, number]) => {
      const at = (i: number) => [{ x: from[0] + ((to[0] - from[0]) * i) / 10, y: from[1] + ((to[1] - from[1]) * i) / 10 }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
      for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const x = plot.x + 113 * day, y = plot.y + plot.height / 2;
    const top = await page.evaluate(() => scrollY);
    await swipe([x, y], [x - 60 * day, y + 4]);
    await expect.poll(async () => Number(await s.getAttribute("aria-valuenow"))).toBeLessThan(60);
    expect(await page.evaluate(() => scrollY)).toBe(top);
    const was = await s.getAttribute("aria-valuenow");
    await swipe([x, y], [x + 3, y - 200]);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top);
    await expect(s).toHaveAttribute("aria-valuenow", was!);
    await c.close();
  });

  test("with no script the first week is drawn, and a screen reader has the winter in one sentence", async ({ page, browser, baseURL }) => {
    const c = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const still = await c.newPage();
    await still.goto(PARTS);
    await expect(still.locator(".front-week path")).toHaveCount(3);
    await expect(still.getByRole("slider")).toHaveCount(0);
    await expect(still.locator(".front-week")).toContainText("18 to 24 January");
    await c.close();
    await page.goto(PARTS);
    await expect(page.locator(".front-winter figcaption")).toHaveText(/^Forecast error on each of 182 days.*The average was 4\.1%.*2\.6%.*1\.5 points lower\. 7 days went over 10%, the highest 14\.3%\.$/);
  });
});

test("with less motion asked for, a swatch doesn't give under a press", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".front-dock i").first()).toHaveCSS("transition-duration", "0s");
});
