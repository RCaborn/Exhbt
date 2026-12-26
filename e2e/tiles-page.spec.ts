import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import type { Chart } from "../lib/exhbt/charts";
import { tilePage } from "./fixtures/tiles/pages";
import { is } from "./graphs";

/*
 * A wall of project tiles as a visitor's page draws it (decision 0050): the four sizes in every new theme, from 320 to
 * 1280 wide, with the line of a Full tile clear of every word, by mouse, touch and keys, with no script and on paper.
 * The graphs and the line's meeting point are worked out without a page in e2e/tiles-draw.spec.ts. A page is drawn from
 * what is stored, so the switch for sizing tiles (EXHBT_TILES) can be on or off.
 *
 * GOLDEN=write writes the golden copies: the wall's markup, with the graph engine's own drawings left out (it has golden
 * copies of its own, and its next round changes every one), and where each tile stands. The places are compared in the
 * agents' sandbox alone: GitHub's machines draw letters a fraction differently.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const LOOKS = NEW_THEMES.map((t) => t.id);
const WIDTHS = [320, 360, 390, 430, 600, 768, 820, 1024, 1280];
const GOLDEN = path.join(__dirname, "golden", "tiles");

const FOUR = { power: 4, galaxies: 3, cache: 2, pendulum: 1 } as const;
const FULLS = { power: 4, birds: 4, act: 4, hands: 4 } as const;
const TEN = { power: 4, galaxies: 3, planets: 2, rota: 1, signs: 3, act: 2, cache: 2, pendulum: 1, birds: 3, hands: 2 } as const;

/** Today's charts, which a project keeps while the engine hasn't drawn its graph. Every word and number is made up. */
const values = (rows: [string, ...number[]][]) => rows.map(([label, ...values]) => ({ label, values }));
const PLAIN: Chart[] = [
  { kind: "line", title: "Vitamin C by day", unit: "mg", xTitle: "Day", series: ["Fridge", "Worktop"], rows: values([["0", 49.7, 49.6], ["1", 48.7, 48.9], ["3", 47.6, 47.3], ["5", 46.6, 45.3], ["7", 45.8, 43.3]]) },
  { kind: "line", title: "Share of weddings", unit: "%", series: ["March", "August", "October", "December"], rows: values([["1600-43", 1.2, 5.7, 13.7, 2.5], ["1660-99", 4.8, 4.8, 15, 3.8], ["1700-49", 5.8, 4.7, 16.9, 4.6], ["1750-99", 6.7, 4.9, 12.7, 7.1]]) },
  { kind: "bar", title: "Holes sealed by drill bit", unit: "%", highlight: 3, rows: values([["3 mm", 7], ["4 mm", 17], ["6 mm", 41], ["8 mm", 76], ["10 mm", 46], ["12 mm", 11]]).map((r) => ({ label: r.label, value: r.values[0]! })) },
  { kind: "beforeAfter", title: "Items completed", unit: "%", beforeLabel: "First audit", afterLabel: "Second audit", lowerIsBetter: false, rows: values([["Name", 95, 98], ["Target volume", 28, 48], ["Oral intake", 73, 78], ["Output", 60, 68], ["Totals", 48, 60], ["Balance", 43, 55], ["Signed", 80, 81], ["Dated", 90, 97]]).map((r) => ({ label: r.label, before: r.values[0]!, after: r.values[1]! })) },
  { kind: "stackedBar", title: "Where the hours went", unit: "h", series: ["Lectures", "Reading", "Lab"], rows: values([["Autumn", 60, 80, 40], ["Spring", 55, 95, 62]]) },
  { kind: "scatter", title: "Bare ground by distance", xTitle: "Metres from the car park", yTitle: "Bare ground", unit: "m", xUnit: "m", highlight: 2, points: Array.from({ length: 18 }, (_, i) => ({ x: 20 + i * 47 + (i % 3) * 9, y: 4.7 - i * 0.16 + ((i * 7) % 5) * 0.12, ...(i === 2 ? { label: "Bridge" } : {}) })) },
];
const withChart = (doc: ExhbtDoc, chart: Chart): ExhbtDoc => ({ ...doc, sections: [...doc.sections.filter((s) => s.kind !== "graph" && s.kind !== "image"), { id: "graph-1", kind: "graph", chart }] });

/** Stores a page and says where it is. Each test's person is its own, and the same on every run. */
async function put(request: APIRequestContext, name: string, look: string, sizes: Record<string, 1 | 2 | 3 | 4>, more: Parameters<typeof tilePage>[3] = {}, charts: readonly Chart[] = []) {
  const username = `tiles-${name}-${look}`;
  const data = await tilePage(username, look, sizes, more);
  if (charts.length) data.exhbts = data.exhbts.map((e, i) => ({ ...e, doc: withChart(e.doc as ExhbtDoc, charts[i]!) }));
  const res = await request.post("/dev/portfolio-parity", { data });
  expect(res.status(), await res.text()).toBe(200);
  return `/p/${username}`;
}
/** A page with no script, which is how each one arrives: every width is there from the server, so a new one needs no new visit. */
async function still(browser: Browser, baseURL: string, more = {}) {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, reducedMotion: "reduce", viewport: { width: 390, height: 844 }, ...more });
  return context.newPage();
}
// No frame is waited for: a page with its scripts off never calls one back. Measuring lays the page out.
const settle = (page: Page) => page.evaluate(() => document.fonts.ready.then(() => undefined));

/** What is wrong with the wall as it stands, in words. Nothing, if it is right. Runs in the browser. */
function faults(): string[] {
  const out: string[] = [];
  const box = (e: Element) => e.getBoundingClientRect();
  const wide = document.documentElement.scrollWidth - innerWidth;
  if (wide > 0) out.push(`the page is ${wide}px wider than the screen`);
  const wall = document.querySelector(".hg")!;
  const W = box(wall);
  const slots = [...wall.querySelectorAll(":scope>li")].map(box);
  // Every row is full: the tiles' own ground is the wall's, less the gaps between them.
  // Paper's wall is scaled, and a gap is told without the scale.
  const zoom = (wall as Element & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
  const gap = (parseFloat(getComputedStyle(wall).columnGap) || 0) * zoom;
  const rowGap = (parseFloat(getComputedStyle(wall).rowGap) || 0) * zoom;
  const ground = slots.reduce((sum, b) => sum + (b.width + gap) * (b.height + rowGap), 0);
  const all = (W.width + gap) * (Math.max(...slots.map((b) => b.bottom)) - W.top + rowGap);
  if (Math.abs(ground / all - 1) > 0.005) out.push(`the tiles cover ${((ground / all) * 100).toFixed(1)}% of the wall`);
  for (const tile of wall.querySelectorAll<HTMLElement>(".hg-tile")) {
    const T = box(tile);
    const name = tile.querySelector(".hg-go")!.textContent;
    const words = [...tile.querySelectorAll(".hg-n i,.hg-l,.hg-t,.hg-line,.st-s,.hg-steps li,blockquote,cite,mark")].filter((e) => box(e).width);
    for (const e of words) {
      const b = box(e);
      if (b.right > T.right + 1 || b.bottom > T.bottom + 1 || b.left < T.left - 8 || (e.clientWidth && e.scrollWidth > e.clientWidth + 2)) out.push(`"${e.textContent}" is cut on "${name}"`);
    }
    const view = [...tile.querySelectorAll<HTMLElement>(".hg-view")].find((v) => v.offsetWidth);
    const svg = view?.querySelector("svg");
    const letters = svg ? [...svg.querySelectorAll("text")] : [];
    const scale = svg?.getScreenCTM()?.a ?? 1;
    for (const t of letters) {
      const px = parseFloat(getComputedStyle(t).fontSize) * scale;
      // Paper is held nearer: a wall is printed at four fifths.
      if (px < (matchMedia("print").matches ? 9.4 : 11.9)) out.push(`"${t.textContent}" is ${px.toFixed(1)}px on "${name}"`);
      if (box(t).right > T.right + 1 || box(t).left < T.left - 1) out.push(`"${t.textContent}" leaves "${name}"`);
    }
    // A Medium tile's graph has no words to be read by, so its smallest mark, shape and stroke together, must be seen: two pixels, less a hair.
    if (tile.dataset.z === "2" && svg && !matchMedia("print").matches) {
      const m = svg.getScreenCTM()!;
      for (const use of svg.querySelectorAll("use:not(.gx-under)")) {
        const one = document.createElementNS("http://www.w3.org/2000/svg", "path");
        one.setAttribute("d", /^M[^M]*/.exec(svg.querySelector(use.getAttribute("href")!)!.getAttribute("d")!)![0]);
        svg.append(one);
        const shape = one.getBBox();
        one.remove();
        const px = (Math.max(shape.width, shape.height) + parseFloat(getComputedStyle(use).strokeWidth)) * Math.min(Math.abs(m.a), Math.abs(m.d));
        if (px < 1.85) out.push(`a mark on "${name}" is ${px.toFixed(1)}px across`);
      }
    }
    // The line: its strokes, from the last bead to the graph.
    const come = view?.querySelector(".st-come");
    if (!come) continue;
    if (box(come).width > T.width || box(come).left < T.left || box(come).right > T.right + 1) out.push(`the line's box is wider than "${name}"`);
    const strokes: [number, number, number, number][] = [];
    // What the line's own box holds above the graph's room is cut off there.
    const top = box(tile.querySelector(".st-land")!).top;
    for (const e of [...come.querySelectorAll("b"), tile.querySelector(".st-fall")]) {
      if (!e || getComputedStyle(e).display === "none" || !box(e).width) continue;
      const [r, s] = [box(e), getComputedStyle(e)];
      const b = { left: r.left, right: r.right, bottom: r.bottom, top: e.matches(".st-fall") ? r.top : Math.max(r.top, top) };
      if (s.borderLeftWidth !== "0px") strokes.push([b.left, b.top, b.left + 3, b.bottom]);
      if (s.borderRightWidth !== "0px") strokes.push([b.right - 3, b.top, b.right, b.bottom]);
      if (s.borderTopWidth !== "0px") strokes.push([b.left, r.top, b.right, r.top + 3]);
      if (s.borderBottomWidth !== "0px") strokes.push([b.left, b.bottom - 3, b.right, b.bottom]);
    }
    if (!strokes.length) out.push(`"${name}" has no line into its graph`);
    for (const e of [...words, ...letters]) {
      const b = box(e);
      const slack = b.height * (e.tagName === "text" ? 0.2 : 0.12);
      if (strokes.some((k) => k[0] < b.right - 0.5 && k[2] > b.left + 0.5 && k[1] < b.bottom - slack && k[3] > b.top + slack)) out.push(`the line crosses "${e.textContent}" on "${name}"`);
    }
    // On a laptop, and on paper, the line turns under the words and up to the graph in one piece.
    const [fall, corner] = [tile.querySelector(".st-fall")!, come.querySelector("b:nth-child(3)")!];
    if (box(fall).width && box(corner).height) {
      const short = box(corner).left - box(fall).right;
      if (short > 0.5 || Math.abs(box(corner).bottom - box(fall).bottom) > 0.75) out.push(`the line under the words of "${name}" stops ${short.toFixed(1)}px before it turns up`);
    }
    // On a phone the line goes straight down from the last bead, with no step to the side.
    const bead = [...tile.querySelectorAll(".st-bead")].at(-1);
    if (bead && innerWidth < 600 && strokes.length) {
      const off = strokes[0]![0] + 1.5 - (box(bead).left + box(bead).width / 2);
      if (Math.abs(off) > 1) out.push(`the line steps ${off.toFixed(1)}px sideways after the last bead of "${name}"`);
    }
  }
  return out;
}

/** Words on a tile that lie on others or leave it, by the letters themselves. Runs in the browser. */
function muddled(): string[] {
  const out: string[] = [];
  for (const tile of document.querySelectorAll<HTMLElement>(".hg-tile")) {
    const T = tile.getBoundingClientRect();
    const said: { b: DOMRect; e: Element; words: string }[] = [];
    for (const walk = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT); walk.nextNode(); ) {
      const e = walk.currentNode.parentElement!;
      const words = walk.currentNode.textContent!.trim();
      if (!words || e.closest(".sr-only,style") || getComputedStyle(e).visibility === "hidden") continue;
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      for (const b of range.getClientRects()) if (b.width > 2 && b.height > 4) said.push({ b, e, words });
    }
    for (const { b, words } of said) if (b.left < T.left - 1 || b.right > T.right + 1 || b.bottom > T.bottom + 1) out.push(`"${words}" leaves its tile`);
    said.forEach((x, i) =>
      said.slice(i + 1).forEach((y) => {
        const wide = Math.min(x.b.right, y.b.right) - Math.max(x.b.left, y.b.left);
        // The letters themselves: a face's own box reaches a fifth over and under them, and far more round a large figure.
        const [over, under] = [(b: DOMRect) => b.top + b.height * 0.22, (b: DOMRect) => b.bottom - b.height * 0.22];
        const tall = Math.min(under(x.b), under(y.b)) - Math.max(over(x.b), over(y.b));
        if (x.e !== y.e && wide > 2 && tall > 1.5) out.push(`"${x.words}" lies on "${y.words}"`);
      }),
    );
    for (const mark of tile.querySelectorAll(".tc-small :is(.tc-mark,.tc-stack)")) {
      const b = mark.getBoundingClientRect();
      if (b.top < T.top || (b.top + b.bottom) / 2 > T.bottom - 4 || b.left < T.left - 1 || b.right > T.right + 1) out.push(`a mark of "${tile.querySelector(".hg-go")!.textContent}" leaves its tile`);
    }
  }
  return out;
}

/** The wall's markup with what the engine draws left out, and every id put in order of first appearance. */
const markup = (page: Page) =>
  page.locator(".hg").evaluate((wall) => {
    const copy = wall.cloneNode(true) as Element;
    copy.querySelectorAll(".hg-view,.gx-box,svg").forEach((e) => (e.innerHTML = ""));
    copy.querySelectorAll(".hg-view,.hg-view *").forEach((e) => e.removeAttribute("style"));
    copy.querySelectorAll("[aria-label]").forEach((e) => e.closest(".hg-fig") && e.setAttribute("aria-label", ""));
    copy.querySelectorAll("[class]").forEach((e) => e.setAttribute("class", [...e.classList].sort().join(" ")));
    let html = copy.outerHTML;
    const ids = [...new Set(html.match(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g))];
    ids.forEach((id, i) => (html = html.replaceAll(id, `id-${i + 1}`)));
    return html.replace(/></g, ">\n<") + "\n";
  });
const places = (page: Page) =>
  page.locator(".hg").evaluate((wall) => {
    const W = wall.getBoundingClientRect();
    const half = (v: number) => Math.round(v * 2) / 2;
    return [...wall.querySelectorAll(".hg-slot,.hg-n,.hg-l,.hg-t,.hg-line,.st-s,.hg-fig")].map((e) => {
      const b = e.getBoundingClientRect();
      return [e.classList[0]!, half(b.left - W.left), half(b.top - W.top), half(b.width), half(b.height)] as const;
    });
  });

async function golden(page: Page, name: string) {
  const got = { html: "", at: {} as Record<string, Awaited<ReturnType<typeof places>>> };
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await settle(page);
    if (width === 1280) got.html = await markup(page);
    got.at[width] = await places(page);
    // A picture of each for a person to look at, before a golden copy is renewed on purpose.
    if (process.env.EXHBT_SHOTS) await page.screenshot({ path: path.join(process.env.EXHBT_SHOTS, `tiles-${name}-${width}.png`), fullPage: true });
  }
  const [html, at] = [path.join(GOLDEN, `${name}.html`), path.join(GOLDEN, `${name}.places.json`)];
  if (process.env.GOLDEN === "write") {
    fs.mkdirSync(GOLDEN, { recursive: true });
    fs.writeFileSync(html, got.html);
    fs.writeFileSync(at, `{\n${Object.entries(got.at).map(([w, l]) => `"${w}": [\n${l.map((x) => JSON.stringify(x)).join(",\n")}\n]`).join(",\n")}\n}\n`);
    return;
  }
  expect(got.html, `${name}: the markup`).toBe(fs.readFileSync(html, "utf8"));
  if (process.env.CI) return;
  const want = JSON.parse(fs.readFileSync(at, "utf8")) as typeof got.at;
  for (const [w, list] of Object.entries(want)) {
    const moved = list.flatMap((x, i) => (got.at[w]![i] && x.slice(1).every((v, k) => Math.abs((v as number) - (got.at[w]![i]!.slice(1)[k] as number)) <= 0.5) ? [] : [`${x} is now ${got.at[w]![i]}`]));
    expect(moved, `${name} at ${w}`).toEqual([]);
  }
}

test.describe("A wall of project tiles", () => {
  test.slow();

  for (const look of LOOKS)
    test(`${look}: the four sizes at every width, no row with a hole and no word cut or crossed`, async ({ browser, baseURL, request }) => {
      const page = await still(browser, baseURL!);
      for (const [name, sizes] of [["four", FOUR], ["fulls", FULLS], ["ten", TEN]] as const) {
        const url = await put(request, name, look, sizes);
        await page.goto(url);
        await settle(page);
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 844 });
          await settle(page);
          const wrong = await page.evaluate(faults);
          is(`${name} at ${width}`, wrong.length === 0, wrong.join("\n"));
        }
      }
      await page.context().close();
    });

  for (const [name, look, sizes] of [...LOOKS.map((l) => ["four", l, FOUR] as const), ["fulls", "exhbt2", FULLS] as const, ["ten", "exhbt2", TEN] as const])
    test(`golden: ${name} in ${look}`, async ({ browser, baseURL, request }) => {
      const page = await still(browser, baseURL!);
      await page.goto(await put(request, `gold-${name}`, look, sizes));
      await golden(page, `${name}-${look}`);
      await page.context().close();
    });

  test("a picture is shown whole, as it can be a chart from their report, and has all the height of a large tile", async ({ page, request }) => {
    for (const look of ["exhbt2", "gallery"])
      for (const z of [1, 2, 3, 4] as const) {
        // A project with a picture and no graph, as one made from a report with a chart in it is.
        const username = `tiles-picture${z}-${look}`;
        const f = await tilePage(username, look, { signs: z });
        const doc = f.exhbts[0]!.doc as ExhbtDoc;
        const res = await request.post("/dev/portfolio-parity", { data: { ...f, exhbts: [{ ...f.exhbts[0], doc: { ...doc, sections: doc.sections.filter((x) => x.kind !== "graph") } }] } });
        expect(res.status(), await res.text()).toBe(200);
        for (const width of [1280, 390]) {
          await page.setViewportSize({ width, height: 844 });
          await page.goto(`/p/${username}`);
          await settle(page);
          const at = `${look}, size ${z} at ${width}`;
          const got = await page.locator(".hg-tile").first().evaluate((tile) => {
            const place = tile.querySelector<HTMLElement>(".hg-fig[data-pic]"), img = place?.querySelector("img");
            if (!place || !img) return null;
            const [t, p] = [tile.getBoundingClientRect(), place.getBoundingClientRect()];
            return { fit: getComputedStyle(img).objectFit, beside: tile.matches("[data-lay=side], [data-lay=wide]") && getComputedStyle(tile).flexDirection === "row", over: Math.round(Math.max(p.bottom - t.bottom, p.right - t.right, t.top - p.top)), short: Math.round(t.height - p.height), high: Math.round(p.height) };
          });
          if (z === 1) {
            expect(got, `${at}: a Small tile has no picture`).toBeNull();
            continue;
          }
          expect(got?.fit, at).toBe("contain");
          expect(got!.over, `${at}: runs over the tile's edge`).toBeLessThanOrEqual(1);
          expect(got!.high, at).toBeGreaterThan(80);
          if (got!.beside) expect(got!.short, `${at}: the height it leaves`).toBeLessThanOrEqual(2);
        }
      }
  });

  for (const look of LOOKS)
    test(`${look}: axe finds nothing at 1280 or 390`, async ({ page, request }) => {
      const url = await put(request, "ten", look, TEN);
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(url);
        await settle(page);
        const { violations } = await new AxeBuilder({ page }).include("[data-portfolio-home]").withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(", ")}`), `at ${width}`).toEqual([]);
      }
    });

  test("nothing on the wall moves once the page has arrived, while its scripts start and a hand comes over it", async ({ page, request, browserName }) => {
    for (const look of ["exhbt2", "gallery"]) {
      const url = await put(request, "ten", look, TEN);
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(url);
        await settle(page);
        const before = await places(page);
        await expect(page.locator(".hg-fig[data-feels]").first()).toBeAttached();
        expect(await places(page), `${look} at ${width}`).toEqual(before);
        // The graph's readout comes and goes with nothing round it moving (a tile lifts whole under a mouse, in some looks).
        await page.locator(".hg-fig[data-feels]").first().hover();
        await expect(page.locator(".gx-tip[data-on]")).toBeAttached();
        await page.mouse.move(0, 0);
        await expect.poll(() => places(page), `${look} at ${width}, once the mouse has gone`).toEqual(before);
        // Told by the browser itself, from the first paint on, for anything that moved inside the wall.
        const shifts = browserName !== "chromium" ? 0 : await page.evaluate(
          () =>
            new Promise<number>((done) => {
              let sum = 0;
              new PerformanceObserver((l) => {
                for (const e of l.getEntries() as (PerformanceEntry & { value: number; sources: { node: Node | null }[] })[]) if (e.sources.some((s) => (s.node instanceof Element ? s.node : s.node?.parentElement)?.closest(".hg"))) sum += e.value;
              }).observe({ type: "layout-shift", buffered: true });
              setTimeout(() => done(sum), 300);
            }),
        );
        expect(shifts, `${look} at ${width}: the browser's own count`).toBeLessThan(0.01);
      }
    }
  });

  test("a mouse opens the project from anywhere on its tile, and the keys read its graph", async ({ page, request }) => {
    const url = await put(request, "hand", "exhbt2", FOUR);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(url);
    const tile = page.locator('.hg-tile[data-z="4"]');
    const graph = tile.locator(".hg-fig[data-feels]");
    await expect(graph).toBeAttached();
    await graph.focus();
    await page.keyboard.press("ArrowRight");
    const tip = graph.locator(".gx-tip");
    await expect(tip).toBeVisible();
    const first = await tip.textContent();
    await page.keyboard.press("ArrowRight");
    await expect(tip).not.toHaveText(first!);
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
    await graph.click();
    await expect(page).toHaveURL(/\/power$/);
  });

  test("a finger on a graph reads it, and a tap on the words opens the project", async ({ browser, baseURL, request }) => {
    const url = await put(request, "touch", "exhbt2", FOUR);
    const page = await (await browser.newContext({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })).newPage();
    await page.goto(url);
    const tile = page.locator('.hg-tile[data-z="4"]');
    const graph = tile.locator(".hg-fig[data-feels]");
    await expect(graph).toBeAttached();
    await graph.scrollIntoViewIfNeeded();
    await expect(async () => {
      await graph.tap();
      await expect(graph.locator(".gx-tip")).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await tile.locator(".hg-n").tap();
    await expect(page).toHaveURL(/\/power$/);
    await page.context().close();
  });

  for (const look of LOOKS)
    test(`${look}: on paper, four projects are one sheet, and no tile is printed off it`, async ({ page, request, browserName }) => {
      test.skip(browserName !== "chromium", "only Chromium prints to a file");
      const url = await put(request, "four", look, FOUR);
      await page.goto(url);
      await settle(page);
      const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
      expect(pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g)?.length).toBe(1);
      await page.emulateMedia({ media: "print" });
      // As wide as the sheet inside its margins, whichever way they are set.
      await page.setViewportSize({ width: 794, height: 1123 });
      expect(await page.evaluate(faults)).toEqual([]);
      const inside = await page.locator(".hg-slot").evaluateAll((els) => els.map((e) => getComputedStyle(e).breakInside));
      expect(new Set(inside)).toEqual(new Set(["avoid"]));
      const starts = await page.evaluate(() =>
        [".nh-hero", ".hg-on", "[data-section=contact]"].map((s) => {
          const el = document.querySelector(s)!;
          return Math.round(el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft));
        }),
      );
      expect(starts, "the name, the wall and what follows it start at one line").toEqual([starts[1], starts[1], starts[1]]);
    });

  test("today's chart on a Medium tile is a shape with a few words, all apart and inside a tile no taller than a drawn graph's", async ({ page, request }) => {
    test.slow();
    const sizes = { power: 2, galaxies: 2, cache: 2, pendulum: 2, birds: 2, hands: 2 } as const;
    const shows = Object.fromEntries(Object.keys(sizes).map((k) => [k, "graph"]));
    for (const look of LOOKS) {
      const tall: Record<string, number> = {};
      for (const name of ["drawn", "plain"]) {
        await page.emulateMedia({ media: "screen" });
        await page.goto(await put(request, name, look, sizes, { shows }, name === "plain" ? PLAIN : []));
        await page.setViewportSize({ width: 1280, height: 844 });
        await settle(page);
        tall[name] = await page.locator(".hg").evaluate((e) => e.getBoundingClientRect().height);
      }
      await expect(page.locator(".hg-fig[data-small]")).toHaveCount(PLAIN.length);
      is(`${look}: the wall is no taller than with drawn graphs`, tall.plain! <= tall.drawn! + 2, `${tall.plain} and ${tall.drawn}`);
      for (const width of [1280, 820, 390, 320]) {
        await page.setViewportSize({ width, height: 844 });
        await settle(page);
        expect(await page.evaluate(muddled), `${look} at ${width}`).toEqual([]);
      }
      await page.emulateMedia({ media: "print" });
      await page.setViewportSize({ width: 794, height: 1123 });
      expect(await page.evaluate(muddled), `${look} on paper`).toEqual([]);
    }
  });

  test("a Full tile is as tall as what is in it, its graph starts by its heading, and it says where a press leads, once", async ({ page, request }) => {
    test.slow();
    for (const look of LOOKS) {
      await page.goto(await put(request, "snug", look, { rota: 4, planets: 4, act: 4, power: 4 }, { shows: { act: "words" } }));
      for (const width of [1440, 1000, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await settle(page);
        const tiles = await page.locator(".hg-tile").evaluateAll((all) =>
          all.map((tile) => {
            const T = tile.getBoundingClientRect();
            const read = tile.querySelector(".hg-read")!.getBoundingClientRect();
            const shown = [...tile.querySelectorAll(".st-s, .hg-steps li, .hg-line, .tc-draw, .hg-view, .st-fall")].map((e) => e.getBoundingClientRect()).filter((b) => b.width && b.height);
            const chart = tile.querySelector("[data-simple]")?.getBoundingClientRect();
            return {
              over: Math.round(read.top - Math.max(...shown.filter((b) => b.left < read.right).map((b) => b.bottom))),
              under: Math.round(T.bottom - read.bottom - parseFloat(getComputedStyle(tile.querySelector(".hg-read")!).bottom)),
              level: chart && getComputedStyle(tile).flexDirection === "row" ? Math.round(chart.top - tile.querySelector(".hg-h")!.getBoundingClientRect().top) : 0,
            };
          }),
        );
        for (const [i, t] of tiles.entries()) {
          const at = `${look}, tile ${i} at ${width}`;
          is(`${at}: "Read the project" stands clear of what is over it, and close to it`, t.over >= 6 && t.over <= 60, `${t.over}`);
          is(`${at}: nothing is left under it`, Math.abs(t.under) <= 1, `${t.under}`);
          is(`${at}: the graph starts level with the heading`, Math.abs(t.level) <= 12, `${t.level}`);
        }
      }
    }
    await expect(page.locator(".hg-tile a")).toHaveCount(4);
    await expect(page.getByRole("link", { name: /Read the project/ })).toHaveCount(0);
    await expect(page.locator(".hg-read").first()).toHaveAttribute("aria-hidden", "true");
    // Pressing the words opens the project, as anywhere on the tile.
    await page.setViewportSize({ width: 1280, height: 900 });
    await settle(page);
    await page.locator(".hg-read").first().scrollIntoViewIfNeeded();
    await settle(page);
    const b = (await page.locator(".hg-read").first().boundingBox())!;
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await expect(page).toHaveURL(/\/rota$/);
  });

  test("the top of the page says what they study, and About me comes when there is more to say", async ({ page, request }) => {
    const next = new Date().getFullYear() + 1;
    for (const [education, about] of [[{ lines: [`Computer science, ${next}`] }, false], [{ lines: [`Computer science, ${next}`], tools: "Python" }, true], [{ lines: [`Computer science, ${next}`, "A levels, 2024"] }, true]] as const) {
      const f = await tilePage("tiles-studies", "exhbt2", { power: 4 });
      const res = await request.post("/dev/portfolio-parity", { data: { ...f, person: { ...f.person, lookingFor: "A placement year" }, layout: { ...(f.layout as object), v: 1, slots: ["education"], tiles: { education } } } });
      expect(res.status(), await res.text()).toBe(200);
      await page.goto("/p/tiles-studies");
      await expect(page.locator(".nh-status")).toHaveText(`Computer science, finishing ${next}Based in LeedsLooking for a placement year`);
      await expect(page.locator("[data-section=about]")).toHaveCount(about ? 1 : 0);
      await expect(page.getByRole("link", { name: "About", exact: true })).toHaveCount(about ? 1 : 0);
    }
  });

  test("a page nobody has hung, and a page in an earlier look, have nothing of the wall", async ({ page, request }) => {
    const root = () => page.locator("[data-portfolio-home]").evaluate((el) => el.outerHTML);
    for (const look of ["exhbt", "night", "mono"]) {
      const url = await put(request, "early", look, FOUR, { hung: false });
      await page.goto(url);
      await settle(page);
      const plain = await root();
      await put(request, "early", look, FOUR);
      await page.goto(url);
      await settle(page);
      expect(await root(), `${look}: a stored hang changes nothing`).toBe(plain);
      expect(plain).not.toMatch(/class="[^"]*\bhg\b/);
    }
    await page.goto(await put(request, "bare", "exhbt2", FOUR, { hung: false }));
    await expect(page.locator(".hg")).toHaveCount(0);
    await expect(page.locator('style[data-href*="exhbt-wall"]')).toHaveCount(0);
  });
});
