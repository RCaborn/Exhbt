// A reviewer's throwaway: what is seen, said and pressed. It asserts little and prints a lot. Never kept.
import type { Locator, Page } from "@playwright/test";
import { withLinks } from "./fixtures/job-links";
import { FULL, LONG_NAME, type PortfolioFixture } from "./fixtures/portfolio-pages";
import { tilePage } from "./fixtures/tiles/pages";
import { buildAhead, holdBack } from "./helpers";
import { atRest, finger } from "./page-editor";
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

/* ========== The second run: what the first one left open ========== */
const clipped = async (page: Page, name: string, clip: { x: number; y: number; width: number; height: number }) => chunks("PIC", name, (await page.screenshot({ type: "jpeg", quality: 90, scale: "device", clip })).toString("base64"));
/** The name and the photo at the top of a page: the name's lines, and how much of the photo's box is under its words. */
const nameOverFace = (page: Page, root: string) =>
  page
    .locator(root)
    .first()
    .evaluate((r) => {
      const h = r.querySelector("h1");
      if (!h) return "no h1";
      const boxes: DOMRect[] = [];
      const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const p = n.parentElement!;
        if (!n.textContent!.trim() || p.matches("textarea") || getComputedStyle(p).visibility === "hidden") continue;
        const g = document.createRange();
        g.selectNodeContents(n);
        boxes.push(...g.getClientRects());
      }
      const field = h.querySelector<HTMLElement>("textarea, input");
      if (field) boxes.push(field.getBoundingClientRect());
      const photo = [...r.querySelectorAll("img")].map((i) => i.getBoundingClientRect()).filter((b) => b.width > 60).sort((a, b) => a.top - b.top)[0];
      const round = (b?: DOMRect) => b && [b.x, b.y, b.width, b.height].map(Math.round);
      const under = photo ? boxes.reduce((s, b) => s + Math.max(0, Math.min(b.right, photo.right) - Math.max(b.left, photo.left)) * Math.max(0, Math.min(b.bottom, photo.bottom) - Math.max(b.top, photo.top)), 0) / (photo.width * photo.height) : null;
      return { says: h.textContent!.trim().slice(0, 40), lines: new Set(boxes.map((b) => Math.round(b.top / 12))).size, boxes: boxes.map(round), photo: round(photo), shareOfThePhotoUnderTheNamesBoxes: under && Math.round(under * 100) };
    });

/* ---------- A. Gallery: the view, the editor, See as a visitor, and the page a visitor gets ---------- */
const GSIZES = { l1440: SIZES.l1440, l1280: SIZES.l1280, t1024: SIZES.t1024, t820: SIZES.t820, p390: SIZES.p390, l1920: { viewport: { width: 1920, height: 1080 } } };
for (const [size, use] of Object.entries(GSIZES))
  test.describe(`gallery ${size}`, () => {
    test.use(use as object);
    test(`gallery ${size}`, async ({ page, browser, baseURL }) => {
      test.setTimeout(240_000);
      hands(page, use);
      const f = await earlierPage(`zzg${size}`);
      await openRefresh(page, f);
      await showMe(page);
      await atRest(page).catch(() => {});
      await view(page).locator('[data-try="gallery"]').scrollIntoViewIfNeeded();
      await pick(page, "gallery");
      await go(page, view(page).getByRole("button", { name: "All Gallery", exact: true }));
      await expect.poll(() => lineAt(page)).toBe(0);
      await page.waitForTimeout(300);
      await pic(page, `g-${size}-1view`);
      const inView = await nameOverFace(page, '[data-copy="new"]');
      await go(page, view(page).getByRole("button", { name: "Use Gallery", exact: true }));
      await expect(view(page)).toHaveCount(0);
      await expect(undo(page)).toBeVisible();
      await settle(page);
      await page.mouse.move(5, 400);
      await page.waitForTimeout(500);
      await pic(page, `g-${size}-2editor`);
      const inEditor = await nameOverFace(page, '[data-canvas="edit"]');
      await waitSaved(page);
      let asVisitor: unknown = null;
      await step(`g-${size}-visitorview`, async () => {
        const b = bar(page).getByRole("button", { name: "See as a visitor", exact: true });
        if (!(await b.count())) return "behind the three dots here";
        await go(page, b);
        await expect(page.locator('[data-canvas="visitor"]')).toBeVisible();
        await settle(page);
        await page.waitForTimeout(500);
        await pic(page, `g-${size}-3asvisitor`);
        asVisitor = await nameOverFace(page, '[data-canvas="visitor"]');
        return asVisitor;
      });
      const them = await browser.newContext({ baseURL, ...(use as object) });
      const theirs = await them.newPage();
      await theirs.goto(`/p/${f.username}`);
      await settle(theirs);
      await theirs.waitForTimeout(500);
      await pic(theirs, `g-${size}-4public`);
      const inPublic = await nameOverFace(theirs, "[data-portfolio-home]");
      rev(`g-${size}`, { inView, inEditor, asVisitor, inPublic });
      await them.close();
    });
  });

/* ---------- B. What the cross says to a mouse and to the keyboard ---------- */
const tipNow = (page: Page) =>
  page.locator('[role="tooltip"]').evaluateAll((all) =>
    all
      .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden" && getComputedStyle(e).opacity !== "0")
      .map((e) => {
        const words = [...e.querySelectorAll("*"), e].reverse().find((x) => [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) ?? e;
        const r = e.getBoundingClientRect();
        let ground = "";
        for (let p: Element | null = words; p && !ground; p = p.parentElement) {
          const b = getComputedStyle(p).backgroundColor;
          if (b !== "rgba(0, 0, 0, 0)" && b !== "transparent") ground = b;
        }
        return { says: e.textContent!.trim(), color: getComputedStyle(words).color, ground, box: [r.x, r.y, r.width, r.height].map(Math.round) };
      }),
  );
test.describe("tip", () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  test("tip", async ({ page }) => {
    test.setTimeout(200_000);
    await openRefresh(page, await earlierPage("zztip"));
    await showMe(page);
    await atRest(page).catch(() => {});
    const out: Record<string, unknown> = {};
    const cross = view(page).getByRole("button", { name: "Close and keep mine" });
    for (const id of ["plate", "gallery", "night2"]) {
      await pick(page, id);
      await cross.hover();
      await page.waitForTimeout(1200);
      out[`mouse-${id}`] = await tipNow(page);
      await clipped(page, `tip-mouse-${id}`, { x: 1080, y: 0, width: 360, height: 150 });
      await page.mouse.move(700, 300);
      await page.waitForTimeout(900);
    }
    await line(page).focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
    await page.waitForTimeout(1200);
    out.keyboard = { focus: await onIt(page), tip: await tipNow(page) };
    await clipped(page, "tip-keyboard", { x: 1080, y: 0, width: 360, height: 150 });
    rev("tip", out);
  });
});

/* ---------- C. The pill with the line at an end, on the dark look and the coloured ones ---------- */
for (const [size, use] of [["p390", { ...SIZES.p390, deviceScaleFactor: 2 }], ["l1440", { ...SIZES.l1440, deviceScaleFactor: 2 }]] as const)
  test.describe(`pill ${size}`, () => {
    test.use(use as object);
    test(`pill ${size}`, async ({ page }) => {
      test.setTimeout(200_000);
      hands(page, use);
      await openRefresh(page, await earlierPage(`zzpill${size}`, "night"));
      await showMe(page);
      await atRest(page).catch(() => {});
      for (const [id, name] of [["night2", "Night"], ["gallery", "Gallery"], ["plate", "Plate"]] as const)
        await step(`pill-${size}-${id}`, async () => {
          await view(page).locator(`[data-try="${id}"]`).scrollIntoViewIfNeeded();
          await pick(page, id);
          const out: unknown[] = [];
          for (const [end, b] of [["new", `All ${name}`], ["now", "All now"]] as const) {
            await go(page, view(page).getByRole("button", { name: b, exact: true }));
            await page.waitForTimeout(700);
            await page.mouse.move(5, 5);
            await page.waitForTimeout(300);
            const box = (await view(page).locator(".pe-try-pill").boundingBox())!;
            await clipped(page, `pill-${size}-${id}-${end}`, { x: Math.max(0, box.x - 20), y: box.y - 20, width: Math.min(box.width + 40, page.viewportSize()!.width - Math.max(0, box.x - 20)), height: box.height + 40 });
            out.push([b, await view(page).locator(".pe-try-pill button").evaluateAll((all) => all.map((e) => [e.textContent!.trim(), getComputedStyle(e).color, getComputedStyle(e.querySelector("span.inline-flex") ?? e).color]))]);
          }
          return out;
        });
    });
  });

/* ---------- D. The cookie page, as it is drawn ---------- */
test.describe("cookies", () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test("cookies", async ({ page }) => {
    test.setTimeout(150_000);
    await page.request.get("/dev/pages?set=story.tiles.refresh", { maxRedirects: 0 });
    await page.goto("/legal/cookies");
    const it = page.locator("li", { hasText: "exhbt_refresh_told" });
    rev("cookie-page", { items: await it.allInnerTexts(), all: (await page.locator("li", { hasText: "exhbt_" }).allInnerTexts()).slice(0, 40) });
    await it.first().scrollIntoViewIfNeeded();
    await pic(page, "cookie-page");
  });
});

/* ---------- E. Keep mine and the cross, by touch, once the view is at rest ---------- */
for (const [size, use] of [["p390", SIZES.p390], ["t820", SIZES.t820]] as const)
  test.describe(`leave ${size}`, () => {
    test.use(use as object);
    for (const [way, name] of [["keep", "Keep mine"], ["cross", "Close and keep mine"]] as const)
      test(`leave ${size} ${way}`, async ({ page }) => {
        test.setTimeout(150_000);
        hands(page, use);
        await listen(page);
        await openRefresh(page, await earlierPage(`zzl${size}${way}`));
        const before = await told(page);
        await go(page, offer(page).getByRole("button", { name: "Show me" }));
        await bothDrawn(page);
        await atRest(page);
        await page.waitForTimeout(600);
        await heard(page);
        await go(page, view(page).getByRole("button", { name, exact: true }));
        await expect(view(page)).toHaveCount(0);
        await page.waitForTimeout(800);
        await pic(page, `leave-${size}-${way}`);
        rev(`leave-${size}-${way}`, { before, after: await told(page), note: (await stateNow(page)).arrangement.refresh ?? null, says: await words(page, ".astryx-toast"), heard: await heard(page), focus: await onIt(page) });
      });
  });

/* ---------- F. Short windows: the view, and where Look opens ---------- */
const spots = (page: Page) =>
  page.evaluate(() => {
    const l = document.querySelector(".pe-refresh-lines");
    if (!l) return null;
    const out: unknown[] = [];
    for (let p = l.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(p).overflowY)) out.push([p.tagName, String(p.className).slice(0, 30), "scrolled", Math.round(p.scrollTop), "of", p.scrollHeight - p.clientHeight, "the lines' top in it", Math.round(l.getBoundingClientRect().top - p.getBoundingClientRect().top)]);
    const a = document.activeElement as HTMLElement | null;
    return { lines: [...l.children].map((c) => Math.round(c.getBoundingClientRect().top)), scrollers: out, focus: a ? `${a.tagName.toLowerCase()} ${(a.getAttribute("aria-label") ?? a.closest("label")?.textContent ?? a.textContent ?? "").trim().slice(0, 40)}` : null };
  });
const openByHand = async (page: Page) => {
  const look = bar(page).getByRole("button", { name: "Look", exact: true });
  if (await look.count()) return go(page, look);
  await go(page, bar(page).getByRole("button", { name: "More", exact: true }));
  const item = page.getByRole("menuitem", { name: "Look", exact: true }).or(page.getByRole("dialog", { name: "More" }).getByRole("button", { name: "Look", exact: true }));
  await expect(item).toBeVisible();
  await page.waitForTimeout(700);
  await go(page, item);
};
const SHORT: Record<string, object> = {
  z1440: { viewport: { width: 720, height: 450 }, deviceScaleFactor: 2 },
  z1280: { viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 },
  z1366: { viewport: { width: 683, height: 328 }, deviceScaleFactor: 2 },
  side: { viewport: { width: 844, height: 390 }, ...touch },
  sidebars: { viewport: { width: 750, height: 342 }, ...touch },
  bars390: { viewport: { width: 390, height: 664 }, ...touch },
  bars320: { viewport: { width: 320, height: 454 }, ...touch },
  l600: { viewport: { width: 1440, height: 600 } },
};
for (const [n, use] of Object.entries(SHORT))
  test.describe(`short ${n}`, () => {
    test.use(use);
    test(`short ${n}`, async ({ page }) => {
      test.setTimeout(240_000);
      hands(page, use);
      await openRefresh(page, await earlierPage(`zzs${n}`));
      await settle(page);
      await pic(page, `short-${n}-1offer`);
      await go(page, offer(page).getByRole("button", { name: "Not now" }));
      await page.waitForTimeout(6500);
      const sampled = async () => {
        const out: unknown[] = [];
        await openByHand(page);
        await expect(lines(page)).toBeAttached();
        for (const ms of [100, 300, 600, 900]) {
          await page.waitForTimeout(ms);
          out.push(await spots(page));
        }
        return out;
      };
      await step(`short-${n}-look-first`, async () => {
        const out = await sampled();
        await pic(page, `short-${n}-2look`);
        return out;
      });
      const news = lines(page).getByRole("button", { name: /^New looks/ });
      await news.scrollIntoViewIfNeeded();
      await go(page, news);
      await bothDrawn(page);
      await atRest(page).catch(() => {});
      await pic(page, `short-${n}-3view`);
      await step(`short-${n}-view`, async () => ({ targets: await targets(page, "[data-refresh-view]"), row: await row(page), parts: await view(page).evaluate((v) => [".pe-try-bar", ".pe-try-pill", ".pe-try-dock"].map((s) => (({ x, y, width, height }) => [s, Math.round(x), Math.round(y), Math.round(width), Math.round(height)])(v.querySelector(s)!.getBoundingClientRect()))) }));
      await view(page).locator('[data-try="night2"]').scrollIntoViewIfNeeded();
      await pick(page, "night2");
      await go(page, view(page).getByRole("button", { name: "Use Night", exact: true }));
      await expect(view(page)).toHaveCount(0);
      await expect(undo(page)).toBeVisible();
      await page.waitForTimeout(500);
      await pic(page, `short-${n}-4used`);
      await step(`short-${n}-look-used`, async () => {
        const out = await sampled();
        await pic(page, `short-${n}-5look`);
        return out;
      });
    });
  });

/* ---------- G, H, J. The words for a held look, for nothing published, and for a second new look ---------- */
test.describe("words", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const menu = (page: Page) => words(page, "[data-themes-menu]");
  test("words: a saved look their plan doesn't have, by the older way and by this one", async ({ page }) => {
    test.setTimeout(300_000);
    await openRefresh(page, await earlierPage("zzheld", "studio", { plan: "premium" }));
    const out: Record<string, unknown> = {};
    await openLook(page);
    out.before = await menu(page);
    await page.locator("[data-themes-menu] label.pe-theme", { hasText: "Plate" }).click();
    await page.waitForTimeout(500);
    await page.locator("[data-themes-menu]").getByRole("button", { name: "Use Plate", exact: true }).click();
    await page.waitForTimeout(900);
    out.olderWaySays = await words(page, ".astryx-toast");
    if (!(await page.locator("[data-themes-menu]").isVisible().catch(() => false))) await openByHand(page);
    await page.waitForTimeout(500);
    out.olderWay = await menu(page);
    out.linesByTheOlderWay = await words(page, ".pe-refresh-lines");
    await waitSaved(page);
    await page.reload();
    await waitReady(page);
    await openByHand(page);
    await page.waitForTimeout(600);
    out.reloaded = await menu(page);
    rev("words-held", out);
  });
  test("words: a paid plan with nothing published, from the menu", async ({ page }) => {
    test.setTimeout(240_000);
    const f = await earlierPage("zznone", "mono", { plan: "premium" });
    await openRefresh(page, { ...f, featured: null, exhbts: f.exhbts.map((e) => ({ ...e, draft: true })) });
    const out: Record<string, unknown> = { offer: await card(page).count() };
    await openLook(page);
    out.lines = await words(page, ".pe-refresh-lines");
    await pic(page, "none-1menu");
    await lines(page).getByRole("button", { name: /^New looks/ }).click();
    await bothDrawn(page);
    await atRest(page).catch(() => {});
    await pic(page, "none-2view");
    out.view = { bar: await words(page, ".pe-try-bar"), dock: await words(page, ".pe-try-dock"), nowSays: (await words(page, '[data-copy="now"]')).join(" ").slice(0, 600) };
    await view(page).getByRole("button", { name: "Use Plate", exact: true }).click();
    await expect(undo(page)).toBeVisible();
    await page.waitForTimeout(500);
    out.used = await words(page, ".astryx-toast");
    await pic(page, "none-3used");
    rev("words-none", out);
  });
  test("words: a second new look on top of the first", async ({ page }) => {
    test.setTimeout(240_000);
    await listen(page);
    await openRefresh(page, await earlierPage("zztwice"));
    const look = async () => (await stateNow(page)).arrangement.themeId;
    const out: Record<string, unknown> = { at: await look() };
    await showMe(page);
    await view(page).getByRole("button", { name: "Use Plate", exact: true }).click();
    await expect(undo(page)).toBeVisible();
    await waitSaved(page);
    await openLook(page);
    await lines(page).getByRole("button", { name: /^New looks/ }).click();
    await expect(view(page)).toHaveCount(1);
    await page.waitForTimeout(1500);
    out.secondView = { opensOn: await view(page).locator('[data-copy="new"]').getAttribute("data-theme"), dock: await words(page, ".pe-try-dock"), messageOver: await words(page, ".astryx-toast") };
    await pic(page, "twice-1view");
    await pick(page, "night2");
    await view(page).getByRole("button", { name: "Use Night", exact: true }).click();
    await expect(undo(page)).toBeVisible();
    await waitSaved(page);
    await openLook(page);
    out.menu = await words(page, ".pe-refresh-lines");
    await pic(page, "twice-2menu");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    await undo(page).click();
    await page.waitForTimeout(700);
    out.undo = { look: await look(), says: await words(page, ".astryx-toast") };
    await openLook(page);
    out.menuAfterUndo = await words(page, ".pe-refresh-lines");
    await lines(page).getByRole("button", { name: /Go back to it/ }).click();
    await page.waitForTimeout(700);
    out.back = { look: await look(), says: await words(page, ".astryx-toast") };
    rev("words-twice", out);
  });
});

/* ---------- K. It won't load ---------- */
test.describe("broken", () => {
  test.use({ viewport: { width: 390, height: 844 }, ...touch });
  test("broken: the view can't be fetched, then it can", async ({ page }) => {
    test.setTimeout(200_000);
    hands(page, touch);
    await listen(page);
    await openRefresh(page, await earlierPage("zzbroken"));
    let asked = 0;
    await page.route(/Compare/, (r) => (asked++, r.abort()));
    await heard(page);
    await go(page, offer(page).getByRole("button", { name: "Show me" }));
    const said: unknown[] = [];
    for (let i = 0; i < 12; i++) {
      await page.waitForTimeout(1000);
      const w = await words(page, ".astryx-toast");
      said.push([i + 1, w, await view(page).count()]);
      if (w.length) break;
    }
    await pic(page, "broken-1");
    const first = { asked, said, heard: await heard(page), offer: await words(page, ".pe-offer"), focus: await onIt(page) };
    await page.unroute(/Compare/);
    await go(page, offer(page).getByRole("button", { name: "Show me" })).catch(() => {});
    await page.waitForTimeout(3500);
    await pic(page, "broken-2");
    rev("broken", { first, second: { view: await view(page).count(), says: await words(page, ".astryx-toast") } });
  });
});

/* ---------- L. More contrast, and less seen through ---------- */
for (const [size, use] of [["p390", SIZES.p390], ["l1440", SIZES.l1440]] as const)
  test.describe(`eyes ${size}`, () => {
    test.use(use as object);
    test(`eyes ${size}`, async ({ page }) => {
      test.setTimeout(200_000);
      hands(page, use);
      await page.emulateMedia({ contrast: "more" });
      await openRefresh(page, await earlierPage(`zze${size}`, "bloom"));
      await settle(page);
      await pic(page, `eyes-${size}-1offer`);
      await go(page, offer(page).getByRole("button", { name: "Show me" }));
      await bothDrawn(page);
      await pick(page, "night2");
      await pic(page, `eyes-${size}-2more`);
      await page.emulateMedia({ contrast: "no-preference" });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
      await page.waitForTimeout(300);
      await pic(page, `eyes-${size}-3solid`);
      rev(`eyes-${size}`, { solid: await page.evaluate(() => matchMedia("(prefers-reduced-transparency: reduce)").matches) });
    });
  });

/* ---------- M. The line, dragged ---------- */
for (const [size, use] of [["p390", SIZES.p390], ["t820", SIZES.t820]] as const)
  test.describe(`drag ${size}`, () => {
    test.use(use as object);
    test(`drag ${size}`, async ({ page }) => {
      test.setTimeout(200_000);
      hands(page, use);
      await openRefresh(page, await earlierPage(`zzd${size}`));
      await showMe(page);
      await atRest(page);
      await page.waitForTimeout(600);
      const hand = await finger(page);
      const { width, height } = page.viewportSize()!;
      const scrolled = () => view(page).locator(".pe-try-view").evaluate((e) => Math.round(e.scrollTop));
      const pillAt = async () => (await view(page).locator(".pe-try-pill").boundingBox())!;
      const log: unknown[] = [];
      const stroke = async (what: string, from: { x: number; y: number }, to: { x: number; y: number }, steps = 12) => {
        const a = await lineAt(page);
        await hand.down(from.x, from.y);
        await hand.slide(from, to, steps);
        const held = await lineAt(page);
        await hand.up();
        await page.waitForTimeout(700);
        log.push([what, "from", a, "held at", held, "left at", await lineAt(page), "the pages at", await scrolled()]);
      };
      let p = await pillAt();
      await stroke("the pill, by its middle, to the left edge", { x: p.x + p.width / 2, y: p.y + 24 }, { x: 4, y: p.y + 30 });
      await pic(page, `drag-${size}-1left`);
      p = await pillAt();
      await stroke("the pill, by its middle, to the right edge", { x: p.x + p.width / 2, y: p.y + 24 }, { x: width - 4, y: p.y + 20 });
      await pic(page, `drag-${size}-2right`);
      p = await pillAt();
      await stroke("a quick flick of the pill to the middle", { x: p.x + p.width / 2, y: p.y + 24 }, { x: width / 2, y: p.y + 24 }, 3);
      await stroke("a sideways stroke on the page itself", { x: width * 0.2, y: height * 0.3 }, { x: width * 0.8, y: height * 0.3 });
      await stroke("an upright stroke on the page itself", { x: width * 0.2, y: height * 0.6 }, { x: width * 0.2, y: height * 0.2 });
      p = await pillAt();
      await stroke("a wobbly press on Now, 3 px", { x: p.x + 24, y: p.y + 24 }, { x: p.x + 27, y: p.y + 25 }, 2);
      rev(`drag-${size}`, log);
    });
  });
