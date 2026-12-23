import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext } from "@playwright/test";
import { NEW_THEMES } from "../lib/every-theme";
import { LONG_NAME, PORTFOLIO_PAGES, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { buildAhead } from "./helpers";
import { expect, field, fresh, openEditor, seed, settle, test, textbox, typeIn, waitSavedOnPage } from "./portfolio-editor";

/*
 * A person's home page in each new theme, in a browser (decision 0047): the round picture, a name of any length in any
 * script, tiles that keep their words off their pictures, and nothing of it on a page in an earlier look. What the page
 * is given to draw is in e2e/themed-home.spec.ts, and the earlier looks are held by e2e/portfolio-parity.spec.ts.
 */

const FULL = PORTFOLIO_PAGES.find((p) => p.name === "look-exhbt")!.fixture;
const NAMES = ["Wolfeschlegelsteinhausenbergerdorff", "Bartholomew Featherstonehaugh-Cholmondeley", "e e cummings jr", LONG_NAME, "Christopher Montgomery-Wallace", "Ana María Fernández", "Zoë Ångström", "محمد عبد الله", "王小明", "X"];
const wearing = (look: string): PortfolioFixture => ({ ...fresh(FULL, "th-home"), look });
const ahead = (request: APIRequestContext) => buildAhead(request, ["/dev/portfolio-parity", "/p/nobody-here-yet", "/portfolio"]);

/** What is wrong with the page as it is drawn, in words: nothing, if it is right. */
const faults = (root: Element) => {
  const out: string[] = [];
  if (document.documentElement.scrollWidth > innerWidth) out.push(`${document.documentElement.scrollWidth - innerWidth}px wider than the screen`);
  const boxes = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].filter((r) => r.width > 0);
  };
  const meet = (a: DOMRect, b: DOMRect, slack = 2) => a.left < b.right - slack && b.left < a.right - slack && a.top < b.bottom - slack && b.top < a.bottom - slack;
  const name = root.querySelector(".nh-name > span")!;
  const face = root.querySelector("[data-avatar]")!.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(name).fontSize);
  // The letters themselves, in place of the taller box of the line they sit on.
  const letters = boxes(name).map((r) => new DOMRect(r.left, (r.top + r.bottom) / 2 - size * 0.36, r.width, size * 0.72));
  // Never as small as the line under it. Gallery's keeps every word whole, so a word of 35 letters is smaller there.
  if (size < (root.getAttribute("data-theme") === "gallery" ? 18 : 22)) out.push(`the name is ${size}px`);
  if (letters.some((r) => r.right > innerWidth || r.left < 0)) out.push("the name runs off the page");
  if (letters.some((r) => meet(r, face))) out.push("the name lies over the picture");
  // And the tails that hang under a line, which the box above leaves out.
  const walk = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
  const tails: DOMRect[] = [];
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null)
    [...n.data].forEach((c, i) => {
      if (!/[gjpqy]/.test(c)) return;
      const range = document.createRange();
      range.setStart(n!, i);
      range.setEnd(n!, i + 1);
      const r = range.getBoundingClientRect();
      tails.push(new DOMRect(r.left, (r.top + r.bottom) / 2, r.width, size * 0.5));
    });
  const [cx, cy] = [face.left + face.width / 2, face.top + face.height / 2];
  const from = (r: DOMRect) => Math.hypot(Math.max(r.left - cx, 0, cx - r.right), Math.max(r.top - cy, 0, cy - r.bottom));
  if (tails.some((r) => from(r) < face.width / 2)) out.push("a tail of the name lies over the picture");
  const bio = root.querySelector(".nh-bio")?.getBoundingClientRect();
  if (bio && letters.some((r) => meet(r, bio))) out.push("the name lies over the words under it");
  for (const tile of root.querySelectorAll(".nh-tile")) {
    const parts = [".nh-title", ".nh-text", ".nh-n", ".nh-fig"].flatMap((s) => [...tile.querySelectorAll(s)].map((el) => [s, el.getBoundingClientRect()] as const));
    parts.forEach(([a, box], i) => parts.slice(i + 1).forEach(([b, other]) => meet(box, other) && out.push(`${a} lies over ${b} in "${tile.querySelector(".nh-title")!.textContent}"`)));
  }
  return out;
};

test.describe("A home page in a new theme", () => {
  test.slow();

  for (const t of NEW_THEMES)
    test(`${t.id}: a round picture with its ring, every part clear of the next, and no fault axe can find`, async ({ page }) => {
      await ahead(page.request);
      const person = wearing(t.id);
      for (const photo of [true, false]) {
        await seed(page, { ...person, person: { ...person.person, photo } });
        for (const width of [1280, 768, 390]) {
          await page.setViewportSize({ width, height: 844 });
          await page.goto(`/p/${person.username}`);
          const home = page.locator("[data-portfolio-home]");
          await expect(home).toHaveAttribute("data-theme", t.id);
          const face = home.locator("[data-avatar]");
          await expect(face).toHaveAttribute("data-avatar", photo ? "photo" : "initials");
          if (!photo) await expect(face).toContainText("MC");
          const ring = await face.evaluate((el) => {
            const [s, b] = [getComputedStyle(el), el.getBoundingClientRect()];
            return { square: Math.abs(b.width - b.height) < 1, round: s.borderRadius, edge: s.boxShadow !== "none", gap: b.width - (el.querySelector("img")?.getBoundingClientRect().width ?? b.width) };
          });
          expect(ring, `${t.id} at ${width}`).toMatchObject({ square: true, round: "50%" });
          // Ledger's is a plain seal; the photo sits inside its colour, which is the ring.
          if (t.id !== "ledger2") expect(ring.edge, t.id).toBe(true);
          if (photo) expect(ring.gap).toBeCloseTo(8, 0);
          expect(await home.evaluate(faults), `${t.id} at ${width}`).toEqual([]);
        }
      }
      const axe = await new AxeBuilder({ page }).include("[data-portfolio-home]").analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    });

  for (const t of NEW_THEMES)
    test(`${t.id}: a name of any length, in any script, keeps to the page and off the picture`, async ({ page }) => {
      await ahead(page.request);
      const person = wearing(t.id);
      for (const name of NAMES) {
        await seed(page, { ...person, exhbts: person.exhbts.slice(0, 1), layout: null, featured: null, person: { ...person.person, name, photo: false } });
        await page.setViewportSize({ width: 1280, height: 844 });
        await page.goto(`/p/${person.username}`);
        const home = page.locator("[data-portfolio-home]");
        // The name is fitted to the theme's own face, so it is measured in that face and not in the one drawn until it comes.
        await settle(page);
        // The words are written once, with their spaces, however many lines they take.
        await expect(home.getByRole("heading", { level: 1 })).toHaveText(name);
        for (const width of [1280, 390, 320]) {
          await page.setViewportSize({ width, height: 844 });
          expect(await home.evaluate(faults), `${name} at ${width}`).toEqual([]);
        }
      }
    });

  test("on paper the name and the opening project share a sheet, and eight projects take three, or four in Gallery", async ({ page }) => {
    await ahead(page.request);
    for (const t of NEW_THEMES) {
      const username = `thp${t.id.slice(0, 5)}${Math.random().toString(36).slice(2, 7)}`;
      expect((await page.request.get(`/dev/portfolio?username=${username}&plan=max&look=${t.id}&rich=1&count=8&photo=1`, { maxRedirects: 0 })).status()).toBe(307);
      await page.goto(`/p/${username}`);
      await page.evaluate(() => document.fonts.ready);
      const pdf = await page.pdf({ format: "A4", printBackground: true });
      expect(pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g)?.length, t.id).toBeLessThanOrEqual(t.id === "gallery" ? 4 : 3);
    }
  });

  test("the button goes to the work, and a tile opens its project from anywhere on it", async ({ page }) => {
    await ahead(page.request);
    const person = wearing("plate");
    await seed(page, person);
    await page.goto(`/p/${person.username}`);
    await page.getByRole("link", { name: "See the work" }).click();
    await expect(page).toHaveURL(/#(best-)?work$/);
    const tile = page.locator(".nh-tile").first();
    const opens = await tile.evaluate((el) => {
      const link = el.querySelector("a")!;
      const on = (part: string) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const b = el.querySelector(part)!.getBoundingClientRect();
        return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest("a") === link;
      };
      return [on(".nh-title"), on(".nh-fig")];
    });
    expect(opens).toEqual([true, true]);
  });

  test("a page in an earlier look loads none of it", async ({ page }) => {
    await ahead(page.request);
    const sent: string[] = [];
    page.on("response", async (res) => {
      if (/\.(js|css)\b/.test(res.url()) && (await res.text().catch(() => "")).includes("nh-hero")) sent.push(res.url());
    });
    for (const look of ["exhbt", "studio"]) {
      const person = wearing(look);
      await seed(page, person);
      await page.goto(`/p/${person.username}`);
      await expect(page.locator("[data-portfolio-home]")).toHaveAttribute("data-theme", look);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator(".nh, .rp")).toHaveCount(0);
      expect(await page.content(), look).not.toContain("nh-hero");
    }
    expect(sent).toEqual([]);
  });

  test("the editor draws a new theme's page, and a name typed into it is saved and shown", async ({ page }) => {
    await ahead(page.request);
    for (const id of ["gallery", "plate"]) {
      const person = wearing(id);
      await openEditor(page, person);
      await expect(page.locator(".nh")).toBeAttached();
      await expect(textbox(page, "profile.name")).toBeVisible();
      await typeIn(page, "profile.name", "Maya Clarke-Winterbourne");
      await waitSavedOnPage(page);
      await expect(field(page, "profile.name")).toBeVisible();
      // The page's own parts keep to the screen. The tools over them are the editor's, and have tests of their own.
      const past = await page.locator(".nh :is(.nh-name, .nh-bio, .nh-face, .nh-tile)").evaluateAll((els) => els.filter((el) => el.getBoundingClientRect().right > innerWidth).map((el) => el.className));
      expect(past, id).toEqual([]);
      await page.goto(`/p/${person.username}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Maya Clarke-Winterbourne");
    }
  });
});
