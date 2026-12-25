// A reviewer's throwaway: what is seen, said and pressed. It asserts little and prints a lot. Never kept.
import type { Locator, Page } from "@playwright/test";
import { withLinks } from "./fixtures/job-links";
import { FULL, LONG_NAME, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { buildAhead, holdBack } from "./helpers";
import { atRest } from "./page-editor";
import { changeWith, expect, fresh, settle, stateNow, test, typeIn, waitReady, waitSaved } from "./portfolio-editor";
import { bothDrawn, card, line, lineAt, offer, openRefresh, showMe, view } from "./refresh-page";

test.describe.configure({ mode: "parallel" });
test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, ["/dev/pages", "/dev/themes", "/dev/portfolio-kind", "/dev/portfolio-parity", "/portfolio", "/p/nobody", "/legal/cookies", "/admin/try", "/api/portfolio/put-away"]);
});

/* ---------- Printing ---------- */
const chunks = (tag: string, name: string, s: string) => {
  const n = Math.max(1, Math.ceil(s.length / 4000));
  let out = "";
  for (let i = 0; i < n; i++) out += `${tag}|${test.info().project.name}-${name}|${i}|${n}|${s.slice(i * 4000, (i + 1) * 4000)}\n`;
  process.stdout.write(`\n${out}`);
};
const rev = (name: string, what: unknown) => chunks("REV", name, Buffer.from(JSON.stringify(what)).toString("base64"));
async function pic(page: Page, name: string, quality = 58) {
  chunks("PIC", name, (await page.screenshot({ type: "jpeg", quality, scale: "css" })).toString("base64"));
}
/** Does it, and prints why if it can't: one step that fails doesn't take the others with it. */
async function step(name: string, does: () => Promise<unknown>) {
  try {
    const out = await does();
    if (out !== undefined) rev(name, out);
  } catch (e) {
    rev(`${name}-failed`, String(e).slice(0, 900));
  }
}

/* ---------- People ---------- */
async function earlierPage(tag: string, look: string | null = "classic", more: Partial<PortfolioFixture> = {}): Promise<PortfolioFixture> {
  const f = await tilePage(fresh(FULL, tag).username, look, { power: 1, galaxies: 1, rota: 1, signs: 1 }, { hung: false });
  return { ...f, ...more, person: { ...f.person, photo: true, ...more.person } };
}

/* ---------- Finding things ---------- */
const bar = (page: Page) => page.getByRole("toolbar", { name: "Your exhbt" });
const notes = (page: Page) => page.getByRole("region", { name: "Notifications" });
const lines = (page: Page) => page.locator(".pe-refresh-lines");
const go = (page: Page, l: Locator) => ((test.info().project.use.hasTouch || (page as unknown as { touchy?: boolean }).touchy) ? l.tap() : l.click());
const words = (page: Page, sel: string) => page.locator(sel).evaluateAll((all) => all.filter((e) => e.getClientRects().length > 0).map((e) => (e as HTMLElement).innerText.replace(/\s+/g, " ").trim()));
/** Everything in `sel` that can be pressed: its size, and what is under a finger at five points of it. */
const targets = (page: Page, sel: string) =>
  page.locator(sel).evaluateAll((roots) =>
    roots.flatMap((root) =>
      [...root.querySelectorAll<HTMLElement>("button, a[href], input, summary, [role=button]")].flatMap((e) => {
        const box = e.matches("input[type=radio]") ? (e.closest("label") ?? e) : e;
        if (!box.getClientRects().length || getComputedStyle(e).visibility === "hidden") return [];
        const r = box.getBoundingClientRect();
        const at = [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.15], [0.5, 0.85]].map(([x, y]) => {
          const hit = document.elementFromPoint(r.x + r.width * x!, r.y + r.height * y!);
          return !hit ? "off" : box.contains(hit) ? "ok" : `${hit.tagName.toLowerCase()}.${String(hit.className?.toString?.() ?? "").slice(0, 40)}`;
        });
        const name = (e.getAttribute("aria-label") ?? e.closest("label")?.textContent ?? e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
        return [`${name} <${e.tagName.toLowerCase()}> ${Math.round(r.width)}x${Math.round(r.height)} at ${Math.round(r.x)},${Math.round(r.y)} ${at.every((a) => a === "ok") ? "" : at.join("/")}`];
      }),
    ),
  );
/** What shows of each look in the dock's row: [name, px of its box, px of its picture, the picture's width]. */
const row = (page: Page) =>
  view(page).locator(".pe-try-looks").evaluate((el) => {
    const R = el.getBoundingClientRect();
    const seen = (b: DOMRect) => Math.round(Math.max(0, Math.min(b.right, R.right) - Math.max(b.left, R.left)) * 10) / 10;
    return { fits: el.clientWidth, needs: el.scrollWidth, left: Math.round(el.scrollLeft), looks: [...el.querySelectorAll("label")].map((l) => [l.textContent!.trim(), seen(l.getBoundingClientRect()), seen(l.querySelector(".theme-swatch")!.getBoundingClientRect()), Math.round(l.querySelector(".theme-swatch")!.getBoundingClientRect().width)]) };
  });
/** How far down the last words of each copy reach, against the top of the dock, once the pages are scrolled to their end. */
const foot = (page: Page) =>
  view(page).evaluate((v) => {
    const dock = v.querySelector(".pe-try-dock")!.getBoundingClientRect().top;
    const last = (which: string) => {
      const w = document.createTreeWalker(v.querySelector(`[data-copy="${which}"]`)!, NodeFilter.SHOW_TEXT);
      let low = 0, says = "";
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.textContent!.trim() || !n.parentElement!.getClientRects().length || getComputedStyle(n.parentElement!).visibility === "hidden") continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        const b = r.getBoundingClientRect().bottom;
        if (b > low) [low, says] = [b, n.textContent!.trim().slice(0, 40)];
      }
      return [Math.round(low), says];
    };
    const s = v.querySelector(".pe-try-view")!;
    return { dock: Math.round(dock), now: last("now"), new: last("new"), scrolled: Math.round(s.scrollTop), of: s.scrollHeight - s.clientHeight };
  });
const scrollPages = (page: Page, to: number | "end") => view(page).locator(".pe-try-view").evaluate((e, t) => e.scrollTo(0, t === "end" ? e.scrollHeight : t), to);
const pick = async (page: Page, id: string) => {
  await go(page, view(page).locator(`[data-try="${id}"]`));
  await bothDrawn(page, id);
  await page.waitForTimeout(500);
  await atRest(page).catch(() => {});
};
/** Opens the Look menu, wherever this window has it. `also`: a picture of the menu it is in on a phone. */
async function openLook(page: Page, also?: string) {
  const look = bar(page).getByRole("button", { name: "Look", exact: true });
  if (await look.count()) await go(page, look);
  else {
    await go(page, bar(page).getByRole("button", { name: "More", exact: true }));
    const item = page.getByRole("menuitem", { name: "Look", exact: true }).or(page.getByRole("dialog", { name: "More" }).getByRole("button", { name: "Look", exact: true }));
    await expect(item).toBeVisible();
    await atRest(page).catch(() => {});
    if (also) await pic(page, also);
    await go(page, item);
  }
  await expect(lines(page)).toBeVisible();
  await atRest(page).catch(() => {});
}
const undo = (page: Page) => notes(page).getByRole("button", { name: "Undo", exact: true });
const told = async (page: Page) => (await page.context().cookies()).filter((c) => c.name === "exhbt_refresh_told").map((c) => decodeURIComponent(c.value));

/** Notes every change of every live region, with the time: what a screen reader is given to say. */
const listen = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { heard: unknown[] };
    w.heard = [];
    const LIVE = '[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"], output';
    const last = new WeakMap<Element, string>();
    const note = (el: Element, added: boolean) => {
      const says = (el.textContent ?? "").replace(/\s+/g, " ").trim();
      if (last.get(el) === says) return;
      last.set(el, says);
      const behind = document.querySelector("dialog:modal");
      const which = el.hasAttribute("data-said") ? "the editor's line" : el.hasAttribute("data-astryx-live-region") ? "Astryx's line" : `${el.tagName.toLowerCase()}[${el.getAttribute("role") ?? el.getAttribute("aria-live")}] ${String(el.className).slice(0, 40)}`;
      w.heard.push({ at: Math.round(performance.now()), which, how: el.getAttribute("aria-live") ?? el.getAttribute("role"), says, ...(added ? { arrived: true } : {}), ...(behind && !behind.contains(el) ? { behindADialog: true } : {}), ...(el.closest("[aria-hidden=true],[inert]") ? { hidden: true } : {}) });
    };
    const watch = () =>
      new MutationObserver((all) => {
        const now = new Map<Element, boolean>();
        for (const m of all) {
          const at = m.target instanceof Element ? m.target : m.target.parentElement;
          const r = at?.closest(LIVE);
          if (r && !now.has(r)) now.set(r, false);
          for (const a of m.addedNodes) if (a instanceof Element) for (const x of [a, ...a.querySelectorAll("*")]) if (x.matches(LIVE)) now.set(x, true);
        }
        for (const [r, added] of now) note(r, added);
      }).observe(document, { subtree: true, childList: true, characterData: true });
    watch();
  });
/** What has been said since the last time this was asked, leaving out the lines that were emptied. */
const heard = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { heard: { says: string }[] };
    return w.heard.splice(0).filter((h) => h.says);
  });
const onIt = (page: Page) =>
  page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    if (!e || e === document.body) return "nothing (body)";
    const s = getComputedStyle(e);
    const where = e.closest("[data-refresh-view]") ? "view" : e.closest(".pe-offer") ? "offer" : e.closest(".astryx-toast") ? "message" : e.closest("[data-themes-menu]") ? "Look menu" : e.closest("[role=toolbar]") ? "bar" : e.closest("[data-canvas], [data-portfolio-home]") ? "page" : "site";
    const name = (e.getAttribute("aria-label") ?? e.closest("label")?.textContent ?? e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    return `${where}: ${e.tagName.toLowerCase()}${e.getAttribute("role") ? `[${e.getAttribute("role")}]` : ""}${e.id ? `#${e.id}` : ""} "${name}" ring ${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`;
  });

/* ---------- 1. The whole of it, at each size ---------- */
const touch = { hasTouch: true, isMobile: true };
const SIZES = {
  p390: { viewport: { width: 390, height: 844 }, ...touch },
  p320: { viewport: { width: 320, height: 640 }, ...touch },
  p402: { viewport: { width: 402, height: 874 }, ...touch },
  p412: { viewport: { width: 412, height: 915 }, ...touch },
  side: { viewport: { width: 844, height: 390 }, ...touch },
  t820: { viewport: { width: 820, height: 1180 }, ...touch },
  t1024: { viewport: { width: 1024, height: 768 }, ...touch },
  l1440: { viewport: { width: 1440, height: 900 } },
  l1280: { viewport: { width: 1280, height: 720 } },
} as const;
const hands = (page: Page, use: object) => void ((page as unknown as { touchy?: boolean }).touchy = "hasTouch" in use);

/* ========== The same walk on Safari's engine: any-iphone and any-safari ========== */
const styleOf = (page: Page) =>
  view(page).evaluate((v) =>
    [".pe-try-dock", ".pe-try-pill"].map((s) => {
      const e = v.querySelector(s)!;
      const of = (p?: string) => {
        const c = getComputedStyle(e, p) as CSSStyleDeclaration & { webkitBackdropFilter?: string };
        return { backdrop: c.backdropFilter ?? "", webkit: c.webkitBackdropFilter ?? "", ground: c.backgroundColor, image: c.backgroundImage.slice(0, 120), content: c.content };
      };
      return { s, itself: of(), before: of("::before"), after: of("::after") };
    }),
  );
test("wk walk", async ({ page }) => {
  test.setTimeout(400_000);
  await listen(page);
  await openRefresh(page, await earlierPage("zzwk"));
  await expect(offer(page)).toBeVisible();
  await settle(page);
  await pic(page, "wk-1offer");
  await step("wk-offer", async () => ({ words: await words(page, ".pe-offer"), targets: await targets(page, ".pe-offer"), window: await page.evaluate(() => [innerWidth, innerHeight]) }));
  await go(page, offer(page).getByRole("button", { name: "Show me" }));
  await bothDrawn(page);
  await atRest(page).catch(() => {});
  await page.waitForTimeout(600);
  await pic(page, "wk-2view");
  await step("wk-view", async () => ({ bar: await words(page, ".pe-try-bar"), pill: await words(page, ".pe-try-pill"), dock: await words(page, ".pe-try-dock"), targets: await targets(page, "[data-refresh-view]"), row: await row(page), sideways: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), glass: await styleOf(page), focus: await onIt(page) }));
  // Whether this engine draws a blur at all here: a plain box over the page's words, half way up.
  await step("wk-blur", async () => {
    await page.evaluate(() => {
      const d = document.querySelector("[data-refresh-view]")!;
      const b = document.createElement("div");
      b.id = "zz-blur";
      b.style.cssText = "position:fixed;left:10%;top:18%;width:60%;height:22%;z-index:99;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);background:rgba(255,255,255,.2);outline:2px solid red";
      d.append(b);
    });
    await page.waitForTimeout(400);
    await pic(page, "wk-3blur");
    const says = await page.evaluate(() => {
      const c = getComputedStyle(document.getElementById("zz-blur")!) as CSSStyleDeclaration & { webkitBackdropFilter?: string };
      document.getElementById("zz-blur")!.remove();
      return [c.backdropFilter, c.webkitBackdropFilter];
    });
    return says;
  });
  await step("wk-foot", async () => {
    await scrollPages(page, "end");
    await page.waitForTimeout(400);
    await pic(page, "wk-4foot");
    return foot(page);
  });
  await scrollPages(page, 500);
  await step("wk-night", async () => {
    await pick(page, "night2");
    await pic(page, "wk-5night");
    return row(page);
  });
  await scrollPages(page, 0);
  await step("wk-gallery", async () => {
    await view(page).locator('[data-try="gallery"]').scrollIntoViewIfNeeded();
    await pick(page, "gallery");
    await pic(page, "wk-6gallery");
    await go(page, view(page).getByRole("button", { name: "All Gallery", exact: true }));
    await expect.poll(() => lineAt(page)).toBe(0);
    await page.waitForTimeout(400);
    await pic(page, "wk-7allnew");
    return row(page);
  });
  if (!test.info().project.use.hasTouch)
    await step("wk-tip", async () => {
      await view(page).getByRole("button", { name: "Close and keep mine" }).hover();
      await page.waitForTimeout(1200);
      await pic(page, "wk-8tip");
      await page.mouse.move(600, 300);
      await page.waitForTimeout(700);
    });
  await heard(page);
  await go(page, view(page).getByRole("button", { name: "Use Gallery", exact: true }));
  await expect(view(page)).toHaveCount(0);
  await expect(undo(page)).toBeVisible();
  await settle(page);
  await page.waitForTimeout(600);
  await pic(page, "wk-9used");
  await step("wk-used", async () => ({ says: await words(page, ".astryx-toast"), targets: await targets(page, ".astryx-toast"), heard: await heard(page), focus: await onIt(page) }));
  await go(page, undo(page));
  await page.waitForTimeout(900);
  await pic(page, "wk-10undone");
  await step("wk-undone", async () => ({ says: await words(page, ".astryx-toast"), heard: await heard(page), focus: await onIt(page) }));
  await page.waitForTimeout(5500);
  await step("wk-menu", async () => {
    await openLook(page);
    await pic(page, "wk-11menu");
    return { lines: await words(page, ".pe-refresh-lines"), targets: await targets(page, ".pe-refresh-lines") };
  });
  await step("wk-again", async () => {
    await go(page, lines(page).getByRole("button", { name: /^New looks/ }));
    await bothDrawn(page);
    await atRest(page).catch(() => {});
    await page.waitForTimeout(600);
    await go(page, view(page).getByRole("button", { name: "Close and keep mine" }));
    await page.waitForTimeout(900);
    return { view: await view(page).count(), says: await words(page, ".astryx-toast"), focus: await onIt(page) };
  });
});
for (const way of ["keep", "back"] as const)
  test(`wk leave ${way}`, async ({ page }) => {
    test.setTimeout(200_000);
    await listen(page);
    await openRefresh(page, await earlierPage(`zzwk${way}`));
    await go(page, offer(page).getByRole("button", { name: "Show me" }));
    await bothDrawn(page);
    await atRest(page).catch(() => {});
    await page.waitForTimeout(700);
    await heard(page);
    if (way === "keep") await go(page, view(page).getByRole("button", { name: "Keep mine", exact: true }));
    else await page.goBack();
    await expect(view(page)).toHaveCount(0);
    await page.waitForTimeout(900);
    await pic(page, `wk-leave-${way}`);
    rev(`wk-leave-${way}`, { told: await told(page), says: await words(page, ".astryx-toast"), heard: await heard(page), focus: await onIt(page), url: new URL(page.url()).pathname });
  });
