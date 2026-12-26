import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { FIXTURES } from "./graphs";
import { project, sectionOf } from "./graphs-reading";

/*
 * The server draws a graph with widths of letters it has guessed, and the script draws it again with the page's own. A graph
 * already in front of a reader is drawn just as the server drew it, so that it can answer a hand without moving anything on
 * the page (components/graphs/GraphFeel.tsx). Here that is asked of every graph we keep, at a width and in a typeface each
 * time that aren't the ones the server guesses for.
 */

const KEPT = readdirSync(join(FIXTURES, "kept")).filter((f) => /^\d+\.json$/.test(f)).map((f) => f.slice(0, -5)).sort();

for (const [look, width] of [["exhbt2", 320], ["plate", 390], ["night2", 820], ["ledger2", 1280]] as const)
  test(`${look} at ${width}: every graph in front of a reader answers a press, and nothing on the page moves when it wakes`, async ({ page, request }) => {
    test.setTimeout(300_000);
    // The most projects one person's page holds is ten.
    const at = (k: number) => `wake-${look}-${Math.floor(k / 10)}`;
    for (let n = 0; n < KEPT.length; n += 10) {
      const exhbts = KEPT.slice(n, n + 10).map((id) => ({ key: `k${id}`, slug: `k${id}`, doc: project(sectionOf(id)) }));
      const r = await request.post("/dev/portfolio-parity", { data: { username: at(n), look, plan: "max", person: { name: "Alex McNeil", headline: "Student" }, featured: null, jobLinks: [], exhbts } });
      expect(r.ok(), await r.text()).toBe(true);
    }
    await page.setViewportSize({ width, height: 844 });
    // A graph far below starts early and out of sight, where it may take whatever height it needs. Here each waits until it is in view, and until the page has been measured.
    await page.addInitScript(() => {
      const Real = window.IntersectionObserver, held: (() => void)[] = [];
      let on = false;
      Object.assign(window, { wake: () => { on = true; held.splice(0).forEach((f) => f()); } });
      window.IntersectionObserver = class extends Real {
        constructor(f: IntersectionObserverCallback, o?: IntersectionObserverInit) {
          const graphs = o?.rootMargin === "100% 0px";
          super(graphs ? (a, b) => void (on ? f(a, b) : held.push(() => f(a, b))) : f, graphs ? { ...o, rootMargin: "0px" } : o);
        }
      };
    });
    const wrong: string[] = [];
    for (const [k, id] of KEPT.entries()) {
      await page.goto(`/p/${at(k)}/k${id}`);
      const plot = page.locator(".graph .gx-plot[data-main]");
      await expect(plot).toBeAttached();
      const tall = () => page.evaluate(() => document.documentElement.scrollHeight);
      await page.evaluate(() => document.fonts.ready);
      await plot.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await expect(plot).toBeInViewport();
      const before = await tall();
      await expect(plot.locator(".gx-tip"), `${id} is asleep`).toHaveCount(0);
      await page.evaluate(() => (window as unknown as { wake: () => void }).wake());
      if (!(await expect(plot.locator(".gx-tip")).toBeAttached({ timeout: 10_000 }).then(() => true, () => false))) {
        wrong.push(`${id} never answers a hand`);
        continue;
      }
      const after = await tall();
      if (Math.abs(after - before) > 1) wrong.push(`${id} moved the page by ${after - before}`);
      const answers = await plot.evaluate((p) => {
        const b = p.getBoundingClientRect(), open = () => !!p.querySelector(".gx-tip[data-on]")?.textContent?.trim();
        for (const y of [0.5, 0.3, 0.7, 0.15, 0.85, 0.4, 0.6])
          for (let x = 0.05; x < 1; x += 0.05) {
            const at = { bubbles: true, pointerId: 1, pointerType: "mouse", clientX: b.left + b.width * x, clientY: b.top + b.height * y, button: 0, isPrimary: true };
            for (const t of ["pointermove", "pointerdown", "pointerup"]) p.dispatchEvent(new PointerEvent(t, at));
            if (open()) return true;
          }
        return false;
      });
      if (!answers) wrong.push(`${id} has nothing to say when it is pressed`);
    }
    expect(wrong).toEqual([]);
  });

test("a graph somebody has pressed stays inside the page when they zoom in, and prints whole", async ({ page, request }) => {
  const r = await request.post("/dev/portfolio-parity", { data: { username: "wake-after", look: "exhbt2", plan: "max", person: { name: "Alex McNeil", headline: "Student" }, featured: null, jobLinks: [], exhbts: ["63", "82"].map((id) => ({ key: `k${id}`, slug: `k${id}`, doc: project(sectionOf(id)) })) } });
  expect(r.ok(), await r.text()).toBe(true);
  for (const id of ["63", "82"]) {
    await page.emulateMedia({ media: "screen" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/p/wake-after/k${id}`);
    const plot = page.locator(".graph .gx-plot[data-main]");
    // Straight to it, so it wakes in front of the reader and keeps the size it was sent at.
    await plot.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await expect(plot.locator(".gx-tip")).toBeAttached();
    const b = (await plot.boundingBox())!;
    // From the right, where a readout stands furthest out.
    right: for (let x = 0.98; x > 0.5; x -= 0.03)
      for (const y of [0.5, 0.35, 0.65, 0.2, 0.8]) {
        await page.mouse.click(b.x + b.width * x, b.y + b.height * y);
        if (await plot.locator(".gx-tip[data-on]").count()) break right;
      }
    await expect(plot.locator(".gx-tip[data-on]"), `${id} answers a press on its right half`).toBeVisible();

    // On paper the page sets its columns side by side, so the graph has less room than on the screen. It is drawn again for that room, or its letters would come out at half their size.
    const drawn = () => plot.evaluate((p) => {
      const room = p.parentElement!.getBoundingClientRect(), svg = [...p.querySelectorAll<SVGSVGElement>("svg.gx")].find((s) => s.getBoundingClientRect().width)!, at = svg.getBoundingClientRect();
      return { past: Math.round(at.right - room.right), size: at.width / svg.viewBox.baseVal.width, wide: svg.viewBox.baseVal.width };
    });
    const screen = await drawn();
    await page.emulateMedia({ media: "print" });
    expect((await drawn()).past, `${id} on paper, when the browser never says it is printing`).toBeLessThanOrEqual(1);
    await page.evaluate(() => dispatchEvent(new Event("beforeprint")));
    const paper = await drawn();
    expect(paper.past, `${id} on paper`).toBeLessThanOrEqual(1);
    expect(paper.size, `${id}: how large its letters print beside the size they are set in`).toBeGreaterThan(0.85);
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => dispatchEvent(new Event("afterprint")));
    await expect.poll(drawn, `${id} on the screen again`).toEqual(screen);

    await page.setViewportSize({ width: 640, height: 400 });
    await expect.poll(() => plot.evaluate((p) => [...p.querySelectorAll("svg.gx")].find((s) => s.getBoundingClientRect().width)!.getBoundingClientRect().right <= innerWidth)).toBe(true);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${id} at twice the size`).toBeLessThanOrEqual(0);
  }
});
