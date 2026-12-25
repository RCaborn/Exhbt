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

for (const [size, use] of Object.entries(SIZES))
  test.describe(`walk ${size}`, () => {
    test.use(use as object);
    test(`walk ${size}`, async ({ page }) => {
      test.setTimeout(300_000);
      hands(page, use);
      await listen(page);
      await openRefresh(page, await earlierPage(`zz${size}`));
      await expect(offer(page)).toBeVisible();
      await settle(page);
      await pic(page, `${size}-1offer`);
      await step(`${size}-offer`, async () => ({ words: await words(page, ".pe-offer"), targets: await targets(page, ".pe-offer"), coarse: await page.evaluate(() => matchMedia("(pointer: coarse)").matches), bar: await words(page, '[role="toolbar"]'), high: await page.locator(".pe-offer-row").evaluate((e) => Math.round(e.getBoundingClientRect().height)) }));
      await go(page, offer(page).getByRole("button", { name: "Show me" }));
      await bothDrawn(page);
      await atRest(page).catch(() => {});
      await pic(page, `${size}-2view`);
      await step(`${size}-view`, async () => ({ bar: await words(page, ".pe-try-bar"), pill: await words(page, ".pe-try-pill"), dock: await words(page, ".pe-try-dock"), targets: await targets(page, "[data-refresh-view]"), row: await row(page), sideways: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) }));
      await step(`${size}-foot`, async () => {
        await scrollPages(page, "end");
        await page.waitForTimeout(300);
        await pic(page, `${size}-3foot`);
        return foot(page);
      });
      await scrollPages(page, 500);
      await step(`${size}-night`, async () => {
        await pick(page, "night2");
        await pic(page, `${size}-4night`);
        return { row: await row(page), foot: await (async () => (await scrollPages(page, "end"), await page.waitForTimeout(200), foot(page)))() };
      });
      await scrollPages(page, 0);
      await step(`${size}-gallery`, async () => {
        await view(page).locator('[data-try="gallery"]').scrollIntoViewIfNeeded();
        await pick(page, "gallery");
        await pic(page, `${size}-5gallery`);
        return { row: await row(page) };
      });
      await step(`${size}-ends`, async () => {
        await go(page, view(page).getByRole("button", { name: "All Gallery", exact: true }));
        await expect.poll(() => lineAt(page)).toBe(0);
        await pic(page, `${size}-6allnew`);
        const a = { line: await lineAt(page), targets: await targets(page, ".pe-try-pill") };
        await go(page, view(page).getByRole("button", { name: "All now", exact: true }));
        await expect.poll(() => lineAt(page)).toBe(100);
        await pic(page, `${size}-7allnow`);
        return { allNew: a, allNow: { targets: await targets(page, ".pe-try-pill") } };
      });
      await heard(page);
      await go(page, view(page).getByRole("button", { name: "Use Gallery", exact: true }));
      await expect(view(page)).toHaveCount(0);
      await expect(undo(page)).toBeVisible();
      await settle(page);
      await page.waitForTimeout(400);
      await pic(page, `${size}-8used`);
      await step(`${size}-used`, async () => ({ says: await words(page, ".astryx-toast"), bar: await words(page, '[role="toolbar"]'), targets: await targets(page, ".astryx-toast"), heard: await heard(page), focus: await onIt(page) }));
      await go(page, undo(page));
      await page.waitForTimeout(700);
      await pic(page, `${size}-9undone`);
      await step(`${size}-undone`, async () => ({ says: await words(page, ".astryx-toast"), bar: await words(page, '[role="toolbar"]'), heard: await heard(page), focus: await onIt(page) }));
      await page.waitForTimeout(5500);
      await step(`${size}-menu`, async () => {
        await openLook(page, `${size}-10more`);
        await pic(page, `${size}-11menu`);
        return { lines: await words(page, ".pe-refresh-lines"), all: await words(page, "[data-themes-menu]"), targets: await targets(page, ".pe-refresh-lines") };
      });
    });
  });

/* ---------- 2. Where the row of looks is cut, at every width ---------- */
test("the row at every width", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await openRefresh(page, await earlierPage("zzrow"));
  await showMe(page);
  const out: unknown[] = [];
  for (const w of [280, 320, 344, 353, 360, 375, 384, 390, 393, 400, 402, 408, 411, 412, 414, 420, 428, 430, 440, 480, 540, 600, 640, 700, 744, 768, 800, 810, 820, 834, 853, 912, 960, 1024]) {
    await page.setViewportSize({ width: w, height: 844 });
    await view(page).locator(".pe-try-looks").evaluate((e) => e.scrollTo({ left: 0, behavior: "instant" }));
    await settle(page);
    const r = await row(page);
    out.push([w, r.fits, r.needs, r.looks.filter((l) => (l[1] as number) >= 63.5).length, r.looks.filter((l) => (l[1] as number) > 0 && (l[1] as number) < 63.5).map((l) => `${l[0]} box ${l[1]} picture ${l[2]}`).join("; ")]);
  }
  rev("row", out);
});

/* ---------- 3. Every way of answering, and what each keeps in the browser ---------- */
for (const [size, use] of [["p390", SIZES.p390], ["t820", SIZES.t820], ["l1440", SIZES.l1440]] as const)
  test.describe(`answers ${size}`, () => {
    test.use(use as object);
    for (const [way, leave] of Object.entries({
      notnow: async (page: Page) => go(page, offer(page).getByRole("button", { name: "Not now" })),
      keep: async (page: Page) => (await showMe(page), await go(page, view(page).getByRole("button", { name: "Keep mine", exact: true }))),
      cross: async (page: Page) => (await showMe(page), await go(page, view(page).getByRole("button", { name: "Close and keep mine" }))),
      escape: async (page: Page) => (await showMe(page), await atRest(page), await page.keyboard.press("Escape")),
      back: async (page: Page) => (await showMe(page), void (await page.goBack())),
    }))
      test(`answers ${size} ${way}`, async ({ page }) => {
        test.setTimeout(150_000);
        hands(page, use);
        await listen(page);
        await openRefresh(page, await earlierPage(`zza${size}${way}`));
        const before = await told(page);
        await heard(page);
        await leave(page);
        await expect(view(page)).toHaveCount(0);
        await page.waitForTimeout(700);
        await pic(page, `answer-${size}-${way}`);
        await step(`answer-${size}-${way}`, async () => ({
          cookieBefore: before,
          cookieAfter: await told(page),
          note: (await stateNow(page)).arrangement.refresh ?? null,
          says: await words(page, ".astryx-toast"),
          bar: await words(page, '[role="toolbar"]'),
          offerLeft: await card(page).count(),
          heard: await heard(page),
          focus: await onIt(page),
        }));
      });
  });

/* ---------- 4. Different people ---------- */
const PEOPLE: Record<string, () => Promise<PortfolioFixture>> = {
  free: () => earlierPage("zzfree", null, { plan: "free" }),
  premium: () => earlierPage("zzprem", "studio", { plan: "premium" }),
  drafts: async () => {
    const f = await earlierPage("zzdraft", "mono", { plan: "premium" });
    return { ...f, featured: null, exhbts: f.exhbts.map((e) => ({ ...e, draft: true })) };
  },
  jobs: async () => ({ ...withLinks("zzjobs"), look: "studio" }),
  night: () => earlierPage("zznight", "night"),
  bloom: () => earlierPage("zzbloom", "bloom"),
  long: async () => {
    const f = await earlierPage("zzlong", "ledger");
    return { ...f, person: { ...f.person, name: LONG_NAME } };
  },
};
for (const [size, use] of [["p390", SIZES.p390], ["l1440", SIZES.l1440]] as const)
  test.describe(`people ${size}`, () => {
    test.use(use as object);
    for (const [who, made] of Object.entries(PEOPLE))
      test(`people ${size} ${who}`, async ({ page }) => {
        test.setTimeout(200_000);
        hands(page, use);
        await listen(page);
        const seeded = await openRefresh(page, await made());
        const n = `who-${who}-${size}`;
        await settle(page);
        await pic(page, `${n}-1offer`);
        rev(`${n}-offer`, { offer: await words(page, ".pe-offer"), bar: await words(page, '[role="toolbar"]') });
        if (!(await card(page).count())) return;
        await go(page, offer(page).getByRole("button", { name: "Show me" }));
        await expect(view(page).locator('[data-copy="new"]')).toBeAttached();
        const first = who === "free" ? "exhbt2" : "plate";
        await bothDrawn(page, first);
        await atRest(page).catch(() => {});
        await pic(page, `${n}-2view`);
        await step(`${n}-view`, async () => ({ bar: await words(page, ".pe-try-bar"), pill: await words(page, ".pe-try-pill"), dock: await words(page, ".pe-try-dock"), row: who === "free" ? null : await row(page), slider: await line(page).evaluate((e) => [e.getAttribute("aria-label"), e.getAttribute("aria-valuetext")]) }));
        if (who === "night") await pick(page, "night2");
        if (who === "night") await pic(page, `${n}-2night`);
        const name = who === "free" ? "Exhbt" : who === "night" ? "Night" : "Plate";
        await go(page, view(page).getByRole("button", { name: `Use ${name}`, exact: true }));
        await expect(view(page)).toHaveCount(0);
        await expect(undo(page)).toBeVisible();
        await settle(page);
        await page.waitForTimeout(300);
        await pic(page, `${n}-3used`);
        await step(`${n}-used`, async () => ({ says: await words(page, ".astryx-toast"), bar: await words(page, '[role="toolbar"]'), undo: await page.evaluate(() => (window as any).__portfolioEditor.undoLabel()), heard: await heard(page) }));
        await step(`${n}-menu`, async () => {
          await openLook(page);
          await pic(page, `${n}-4menu`);
          return words(page, "[data-themes-menu]");
        });
        if (who !== "jobs") return;
        // Every project hidden, with a job link on.
        await step(`${n}-hidden`, async () => {
          await page.keyboard.press("Escape");
          await undo(page).click().catch(() => {});
          await changeWith(page, { hide: Object.values(seeded.ids) }, "hid every project");
          await page.waitForTimeout(400);
          await openLook(page);
          await go(page, lines(page).getByRole("button", { name: /^New looks/ }));
          await bothDrawn(page);
          await atRest(page).catch(() => {});
          await pic(page, `${n}-5hidden`);
          const dock = await words(page, ".pe-try-dock");
          await go(page, view(page).getByRole("button", { name: "Use Plate", exact: true }));
          await expect(view(page)).toHaveCount(0);
          await page.waitForTimeout(700);
          return { dock, says: await words(page, ".astryx-toast"), bar: await words(page, '[role="toolbar"]') };
        });
      });
  });

/* ---------- 5. As a screen reader has it ---------- */
test.describe("heard", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test("heard: the parts and their names, and every line said", async ({ page }) => {
    test.setTimeout(240_000);
    await listen(page);
    await openRefresh(page, await earlierPage("zzheard"));
    await settle(page);
    await heard(page);
    rev("aria-offer", await offer(page).ariaSnapshot());
    const log: unknown[] = [];
    const mark = async (what: string) => void log.push({ after: what, focus: await onIt(page), heard: await heard(page) });
    await offer(page).getByRole("button", { name: "Show me" }).click();
    await bothDrawn(page);
    await page.waitForTimeout(500);
    await mark("Show me");
    rev("aria-view", await view(page).ariaSnapshot());
    rev(
      "aria-ties",
      await view(page).evaluate((v) => ({
        dialog: { label: v.getAttribute("aria-label"), describedby: v.getAttribute("aria-describedby"), tag: v.tagName },
        buttons: [...v.querySelectorAll<HTMLElement>(".pe-try-dock button, .pe-try-bar button, .pe-try-pill button")].map((b) => ({ name: (b.getAttribute("aria-label") ?? b.textContent)!.trim(), labelled: b.getAttribute("aria-labelledby"), described: b.getAttribute("aria-describedby"), title: b.title })),
        radios: [...v.querySelectorAll<HTMLElement>("input[type=radio]")].map((r) => ({ name: r.closest("label")?.textContent?.trim(), aria: r.getAttribute("aria-label"), described: r.getAttribute("aria-describedby") })),
        slider: [...v.querySelector("input[type=range]")!.attributes].map((a) => `${a.name}=${a.value}`),
        headings: [...v.querySelectorAll("h1,h2,h3")].filter((h) => !h.closest("[data-copy]")).map((h) => h.textContent),
      })),
    );
    await pick(page, "night2");
    await mark("a pick: Night");
    await view(page).getByRole("button", { name: "All Night", exact: true }).click();
    await page.waitForTimeout(500);
    await mark("All Night");
    await view(page).getByRole("button", { name: "Use Night", exact: true }).click();
    await expect(undo(page)).toBeVisible();
    await page.waitForTimeout(1500);
    await mark("Use Night");
    rev("aria-toast", await notes(page).ariaSnapshot());
    await undo(page).click();
    await page.waitForTimeout(1500);
    await mark("Undo on the message");
    await openLook(page);
    await page.waitForTimeout(300);
    await mark("the Look menu opened");
    rev("aria-menu", await page.locator("[data-themes-menu]").ariaSnapshot());
    await lines(page).getByRole("button", { name: /^New looks/ }).click();
    await bothDrawn(page);
    await page.waitForTimeout(400);
    await mark("New looks, in the menu");
    await view(page).getByRole("button", { name: "Use Plate", exact: true }).click();
    await expect(undo(page)).toBeVisible();
    await page.waitForTimeout(1200);
    await mark("Use Plate");
    await openLook(page);
    await lines(page).getByRole("button", { name: /Go back to it/ }).click();
    await page.waitForTimeout(1500);
    await mark("Go back to it");
    // With the bar's own Undo.
    await openLook(page);
    await lines(page).getByRole("button", { name: /^New looks/ }).click();
    await bothDrawn(page);
    await view(page).getByRole("button", { name: "Use Plate", exact: true }).click();
    await expect(undo(page)).toBeVisible();
    await page.waitForTimeout(1200);
    await heard(page);
    await bar(page).getByRole("button", { name: /^Undo/ }).click();
    await page.waitForTimeout(1500);
    await mark("the bar's Undo");
    rev("heard", log);
  });
  test("heard: a slow save, Not now, Keep mine, and a view that won't load", async ({ page }) => {
    test.setTimeout(240_000);
    await listen(page);
    const log: unknown[] = [];
    const mark = async (what: string) => void log.push({ after: what, focus: await onIt(page), says: await words(page, ".astryx-toast"), heard: await heard(page) });
    await openRefresh(page, await earlierPage("zzslow"));
    await showMe(page);
    let open = false;
    const held: { continue(): Promise<void> }[] = [];
    await page.route(/\/portfolio(\?|$)/, (route) => {
      if (open || !route.request().headers()["next-action"]) return route.fallback();
      held.push(route);
    });
    await heard(page);
    await view(page).getByRole("button", { name: "Use Plate", exact: true }).click();
    await expect(undo(page)).toBeVisible({ timeout: 8000 });
    await page.waitForTimeout(700);
    await mark("Use Plate, the save held");
    await pic(page, "slow-1held");
    open = true;
    for (const r of held.splice(0)) await r.continue();
    await page.waitForTimeout(1500);
    await mark("the save let go");
    await pic(page, "slow-2in");
    await openRefresh(page, await earlierPage("zznotnow"));
    await heard(page);
    await offer(page).getByRole("button", { name: "Not now" }).click();
    await page.waitForTimeout(1200);
    await mark("Not now");
    await openRefresh(page, await earlierPage("zzkeep"));
    await showMe(page);
    await heard(page);
    await view(page).getByRole("button", { name: "Keep mine", exact: true }).click();
    await page.waitForTimeout(1500);
    await mark("Keep mine");
    rev("heard-slow", log);
  });
});

/* ---------- 6. The keyboard alone ---------- */
test.describe("keys", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test("keys: every stop from the top of the site to Undo", async ({ page }) => {
    test.setTimeout(240_000);
    await openRefresh(page, await earlierPage("zzkeys"));
    await settle(page);
    const stops: string[] = [];
    const tab = async (key = "Tab") => {
      await page.keyboard.press(key);
      stops.push(`${key}: ${await onIt(page)}`);
      return stops.at(-1)!;
    };
    stops.push(`at first: ${await onIt(page)}`);
    for (let i = 0; i < 30 && !/offer: button "Show me"/.test(await tab()); i++);
    await pic(page, "keys-1show");
    await page.keyboard.press("Enter");
    await bothDrawn(page);
    await page.waitForTimeout(400);
    stops.push(`the view open: ${await onIt(page)}`);
    await pic(page, "keys-2open");
    for (let i = 0; i < 8; i++) await tab();
    stops.push("backwards");
    for (let i = 0; i < 9; i++) await tab("Shift+Tab");
    // The rings, over the dark look and over the coloured one.
    for (const id of ["night2", "gallery"]) {
      await pick(page, id);
      await line(page).focus();
      await page.keyboard.press("ArrowLeft");
      for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft");
      await pic(page, `keys-3ring-line-${id}`);
      stops.push(`${id}: ${await onIt(page)}; the pill's ring ${await view(page).locator(".pe-try-pill").evaluate((e) => (({ outlineStyle: a, outlineWidth: b, outlineColor: c }) => `${a} ${b} ${c}`)(getComputedStyle(e)))}`);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await pic(page, `keys-3ring-name-${id}`);
      stops.push(`${id}: ${await onIt(page)}`);
      await view(page).locator(".pe-try-view").focus();
      await page.keyboard.press("PageDown");
      await page.waitForTimeout(500);
      await pic(page, `keys-3ring-pages-${id}`);
      stops.push(`${id}: ${await onIt(page)} scrolled ${await view(page).locator(".pe-try-view").evaluate((e) => e.scrollTop)}`);
    }
    // What the keys do on the line, for somebody who wants to read down the page.
    await scrollPages(page, 0);
    await line(page).focus();
    for (const k of ["PageDown", "ArrowDown", "Space", "End", "Home"]) {
      const a = await lineAt(page);
      await page.keyboard.press(k);
      await page.waitForTimeout(250);
      stops.push(`${k} on the line: from ${a} to ${await lineAt(page)}, the pages at ${await view(page).locator(".pe-try-view").evaluate((e) => Math.round(e.scrollTop))}`);
    }
    await view(page).getByRole("button", { name: "Use Gallery", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(undo(page)).toBeVisible();
    await page.waitForTimeout(500);
    stops.push(`used: ${await onIt(page)}`);
    let n = 0;
    for (; n < 80; n++) if (/^Tab: message: button .*Undo/.test(await tab())) break;
    stops.push(`Undo on the message is ${n + 1} presses of Tab away, and it is ${(await undo(page).isVisible().catch(() => false)) ? "still there" : "gone"}`);
    rev("keys", stops);
  });
});

/* ---------- 7. Words over glass, by what is on the screen ---------- */
for (const [size, use] of [["p390", SIZES.p390], ["l1440", SIZES.l1440]] as const)
  test.describe(`contrast ${size}`, () => {
    test.use(use as object);
    test(`contrast ${size}`, async ({ page, browser }) => {
      test.setTimeout(400_000);
      hands(page, use);
      const lab = await (await browser.newContext()).newPage();
      const worst: Record<string, [number, string]> = {};
      const measure = async (where: string) => {
        const items = await view(page).evaluate((v) => {
          const out: { n: string; c: string; x: number; y: number; w: number; h: number; px: number }[] = [];
          for (const e of v.querySelectorAll<HTMLElement>(".pe-try-pill button, .pe-try-does > *, .pe-try-looks label > span:last-child")) {
            const r = document.createRange();
            r.selectNodeContents(e);
            const b = r.getBoundingClientRect();
            const row = e.closest(".pe-try-looks")?.getBoundingClientRect();
            if (!b.width || (row && (b.left < row.left || b.right > row.right))) continue;
            const inner = (e.querySelector("span") ?? e) as HTMLElement;
            out.push({ n: e.closest(".pe-try-looks") ? "a look's name" : e.matches("p") ? "who will see it" : e.closest(".pe-try-pill") ? `the pill's ${e.textContent!.trim() === "Now" ? "Now" : "name"}` : e.textContent!.trim().startsWith("Use") ? "Use" : "Keep mine", c: getComputedStyle(inner).color, x: b.x, y: b.y, w: b.width, h: b.height, px: parseFloat(getComputedStyle(inner).fontSize) });
          }
          return out;
        });
        await view(page).evaluate((v) => {
          for (const e of v.querySelectorAll<HTMLElement>(".pe-try-pill, .pe-try-pill *, .pe-try-does *, .pe-try-looks label > span:last-child")) {
            e.style.setProperty("transition", "none", "important");
            e.style.setProperty("color", "transparent", "important");
          }
        });
        await page.waitForTimeout(60);
        const b64 = (await page.screenshot({ type: "png", scale: "css" })).toString("base64");
        await view(page).evaluate((v) => {
          for (const e of v.querySelectorAll<HTMLElement>(".pe-try-pill, .pe-try-pill *, .pe-try-does *, .pe-try-looks label > span:last-child")) {
            e.style.removeProperty("color");
            e.style.removeProperty("transition");
          }
        });
        const got = await lab.evaluate(
          async ({ b64, items }) => {
            const img = new Image();
            img.src = `data:image/png;base64,${b64}`;
            await img.decode();
            const c = document.createElement("canvas");
            [c.width, c.height] = [img.width, img.height];
            const g = c.getContext("2d", { willReadFrequently: true })!;
            g.drawImage(img, 0, 0);
            const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
            const lum = (d: Uint8ClampedArray, i: number) => 0.2126 * lin(d[i]!) + 0.7152 * lin(d[i + 1]!) + 0.0722 * lin(d[i + 2]!);
            const one = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
            return items.map((it) => {
              one.clearRect(0, 0, 1, 1);
              one.fillStyle = it.c;
              one.fillRect(0, 0, 1, 1);
              const fg = lum(one.getImageData(0, 0, 1, 1).data, 0);
              const d = g.getImageData(Math.max(0, Math.floor(it.x)), Math.max(0, Math.floor(it.y)), Math.max(1, Math.ceil(it.w)), Math.max(1, Math.ceil(it.h))).data;
              const r: number[] = [];
              for (let i = 0; i < d.length; i += 4) {
                const bg = lum(d, i);
                r.push((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05));
              }
              r.sort((a, b) => a - b);
              return { n: it.n, low: Math.round(r[Math.floor(r.length * 0.02)]! * 100) / 100, mid: Math.round(r[Math.floor(r.length / 2)]! * 100) / 100 };
            });
          },
          { b64, items },
        );
        for (const g of got) if (!worst[g.n] || g.low < worst[g.n]![0]) worst[g.n] = [g.low, `${where}, the middle ${g.mid}`];
      };
      await openRefresh(page, await earlierPage(`zzglass${size}`, "bloom"));
      await showMe(page);
      await atRest(page).catch(() => {});
      const all: Record<string, unknown> = {};
      for (const id of ["plate", "exhbt2", "field", "drawing", "night2", "ledger2", "logbook", "gallery"]) {
        await view(page).locator(`[data-try="${id}"]`).scrollIntoViewIfNeeded();
        await pick(page, id);
        const end = await view(page).locator(".pe-try-view").evaluate((e) => e.scrollHeight - e.clientHeight);
        for (const at of [50, 0]) {
          await line(page).evaluate((e, to) => {
            const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
            s.call(e, String(to));
            e.dispatchEvent(new Event("input", { bubbles: true }));
          }, at);
          for (const y of [0, Math.round(end * 0.2), Math.round(end * 0.45), Math.round(end * 0.7), end]) {
            await scrollPages(page, y);
            await page.waitForTimeout(80);
            await measure(`${id}, line at ${at}, scrolled ${y}`);
          }
        }
        all[id] = structuredClone(worst);
      }
      rev(`contrast-${size}`, { worst });
      await lab.context().close();
    });
  });

/* ---------- 8. Other ways of seeing: a contrast theme, larger letters, zoom, less motion ---------- */
const round = async (page: Page, n: string) => {
  await settle(page);
  await pic(page, `${n}-1offer`);
  await step(`${n}-offer`, () => targets(page, ".pe-offer"));
  await go(page, offer(page).getByRole("button", { name: "Show me" }));
  await bothDrawn(page);
  await atRest(page).catch(() => {});
  await pic(page, `${n}-2view`);
  await step(`${n}-view`, async () => ({ targets: await targets(page, "[data-refresh-view]"), row: await row(page), dock: await view(page).evaluate((v) => [".pe-try-bar", ".pe-try-pill", ".pe-try-dock"].map((s) => (({ x, y, width, height }) => [s, Math.round(x), Math.round(y), Math.round(width), Math.round(height)])(v.querySelector(s)!.getBoundingClientRect()))), window: await page.evaluate(() => [innerWidth, innerHeight, getComputedStyle(document.documentElement).fontSize]) }));
  await step(`${n}-night`, async () => {
    await view(page).locator('[data-try="night2"]').scrollIntoViewIfNeeded();
    await pick(page, "night2");
    await pic(page, `${n}-3night`);
    await scrollPages(page, "end");
    await page.waitForTimeout(200);
    return foot(page);
  });
  await go(page, view(page).getByRole("button", { name: "Use Night", exact: true }));
  await expect(view(page)).toHaveCount(0);
  await expect(undo(page)).toBeVisible();
  await settle(page);
  await page.waitForTimeout(300);
  await pic(page, `${n}-4used`);
  await step(`${n}-used`, () => targets(page, ".astryx-toast"));
  await step(`${n}-menu`, async () => {
    await openLook(page);
    await pic(page, `${n}-5menu`);
    return targets(page, ".pe-refresh-lines");
  });
};
const MODES: Record<string, { use: object; first?: (page: Page) => Promise<unknown> }> = {
  forced: { use: { viewport: { width: 1440, height: 900 } }, first: (p) => p.emulateMedia({ forcedColors: "active" }) },
  forceddark: { use: { viewport: { width: 390, height: 844 }, ...touch }, first: (p) => p.emulateMedia({ forcedColors: "active", colorScheme: "dark" }) },
  zoom1440: { use: { viewport: { width: 720, height: 450 }, deviceScaleFactor: 2 } },
  zoom1280: { use: { viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 } },
  zoom1366: { use: { viewport: { width: 683, height: 328 }, deviceScaleFactor: 2 } },
  letters1440: { use: { viewport: { width: 1440, height: 900 } }, first: async (p) => (await p.context().newCDPSession(p)).send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 26 } }) },
  letters390: { use: { viewport: { width: 390, height: 844 }, ...touch }, first: async (p) => (await p.context().newCDPSession(p)).send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 26 } }) },
  letters820: { use: { viewport: { width: 820, height: 1180 }, ...touch }, first: async (p) => (await p.context().newCDPSession(p)).send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 26 } }) },
  spaced: {
    use: { viewport: { width: 390, height: 844 }, ...touch },
    first: (p) => p.addInitScript(() => addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }" })))),
  },
};
for (const [mode, { use, first }] of Object.entries(MODES))
  test.describe(`mode ${mode}`, () => {
    test.use(use);
    test(`mode ${mode}`, async ({ page }) => {
      test.setTimeout(240_000);
      hands(page, use);
      await first?.(page);
      await openRefresh(page, await earlierPage(`zzm${mode}`));
      await round(page, `mode-${mode}`);
    });
  });
test.describe("mode calm", () => {
  test.use({ viewport: { width: 390, height: 844 }, ...touch });
  test("mode calm", async ({ page }) => {
    test.setTimeout(200_000);
    hands(page, touch);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openRefresh(page, await earlierPage("zzcalm"));
    /** Whether anything moves over the next half second: the animations that run, and the places the line is at. */
    const moves = (does: () => Promise<unknown>) =>
      Promise.all([
        page.evaluate(
          () =>
            new Promise<unknown>((done) => {
              const seen = new Set<string>();
              const spots = new Set<string>();
              const t0 = performance.now();
              const look = () => {
                for (const a of document.getAnimations()) {
                  const el = (a.effect as KeyframeEffect | null)?.target as Element | null;
                  const kf = (a.effect as KeyframeEffect | null)?.getKeyframes?.() ?? [];
                  seen.add(`${(a as CSSTransition).transitionProperty ?? (a as CSSAnimation).animationName ?? "script"} on ${el?.className?.toString().slice(0, 50)} ${JSON.stringify(a.effect?.getComputedTiming().duration)}ms ${JSON.stringify(kf.map((k) => [k.transform, k.opacity, k.translate, k.scale]))}`);
                }
                const l = document.querySelector<HTMLElement>(".pe-try-moves");
                if (l) spots.add(l.style.transform);
                if (performance.now() - t0 < 1200) requestAnimationFrame(look);
                else done({ animations: [...seen].slice(0, 40), line: [...spots].slice(0, 20) });
              };
              look();
            }),
        ),
        does(),
      ]).then(([a]) => a);
    rev("calm", {
      open: await moves(async () => offer(page).getByRole("button", { name: "Show me" }).tap()),
      end: await moves(async () => view(page).getByRole("button", { name: "All Plate", exact: true }).tap()),
      use: await moves(async () => view(page).getByRole("button", { name: "Use Plate", exact: true }).tap()),
      undo: await moves(async () => undo(page).tap()),
    });
  });
});

/* ---------- 9. Getting out at awkward moments ---------- */
test.describe("awkward", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const open = async (page: Page, tag: string) => (await listen(page), await openRefresh(page, await earlierPage(tag)));
  const about = async (page: Page) => ({ view: await view(page).count(), url: new URL(page.url()).pathname, look: (await stateNow(page)).arrangement.themeId, note: (await stateNow(page)).arrangement.refresh ?? null, says: await words(page, ".astryx-toast"), focus: await onIt(page), editorUp: await page.locator('[data-editor="portfolio"][data-ready="true"]').count() });
  test("awkward: a slow connection", async ({ page }) => {
    test.setTimeout(200_000);
    const let1 = await holdBack(page, /Compare/);
    await open(page, "zzwait");
    await heard(page);
    await offer(page).getByRole("button", { name: "Show me" }).click();
    await page.waitForTimeout(900);
    await pic(page, "wait-1held");
    const during = { aria: await offer(page).ariaSnapshot(), heard: await heard(page), focus: await onIt(page) };
    await offer(page).getByRole("button", { name: "Not now" }).click();
    await page.waitForTimeout(500);
    const put = await about(page);
    await let1();
    await page.waitForTimeout(2500);
    rev("wait-notnow", { during, put, later: await about(page) });
    await pic(page, "wait-2let");
  });
  test("awkward: Escape and Back at once", async ({ page }) => {
    test.setTimeout(260_000);
    await open(page, "zzquick");
    const out: Record<string, unknown> = {};
    await offer(page).getByRole("button", { name: "Show me" }).click();
    await expect(view(page)).toHaveCount(1);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(1200);
    out.escapeAsItOpens = await about(page);
    // Again, from the menu: Use, then Back before it has gone.
    await openLook(page);
    await lines(page).getByRole("button", { name: /^New looks/ }).click();
    await bothDrawn(page);
    await view(page).getByRole("button", { name: "Use Plate", exact: true }).click();
    await page.evaluate(() => history.back());
    await page.waitForTimeout(2000);
    out.useThenBack = await about(page).catch((e) => String(e).slice(0, 300));
    out.useThenBackUrl = page.url();
    await page.goto("/portfolio");
    await waitReady(page);
    out.afterReload = await about(page);
    // The cross's own tooltip, and Escape.
    await openLook(page);
    await lines(page).getByRole("button", { name: /^New looks/ }).click();
    await expect(view(page)).toHaveCount(1);
    await page.waitForTimeout(800);
    await view(page).getByRole("button", { name: "Close and keep mine" }).hover();
    await page.waitForTimeout(900);
    await pic(page, "awkward-tooltip");
    let presses = 0;
    while ((await view(page).count()) && presses < 5) {
      await page.keyboard.press("Escape");
      presses++;
      await page.waitForTimeout(900);
    }
    out.escapesWithTooltip = presses;
    // Double presses.
    await openLook(page);
    await lines(page).getByRole("button", { name: /^New looks/ }).click();
    await expect(view(page)).toHaveCount(1);
    await page.waitForTimeout(700);
    const was = (await stateNow(page)).arrangement.themeId;
    await view(page).getByRole("button", { name: /^Use / }).dblclick();
    await page.waitForTimeout(1800);
    out.doubleUse = { was, ...(await about(page)) };
    rev("awkward", out);
  });
  test("awkward: from the menu, half way down the page", async ({ page }) => {
    test.setTimeout(200_000);
    await open(page, "zzdown");
    await page.evaluate(() => scrollTo(0, 1400));
    await page.waitForTimeout(400);
    const y0 = await page.evaluate(() => Math.round(scrollY));
    await openLook(page);
    await lines(page).getByRole("button", { name: /^New looks/ }).click();
    await bothDrawn(page);
    const inside = await view(page).locator(".pe-try-view").evaluate((e) => e.scrollTop);
    await view(page).getByRole("button", { name: "Keep mine", exact: true }).click();
    await page.waitForTimeout(1200);
    const y1 = await page.evaluate(() => Math.round(scrollY));
    await openLook(page);
    await lines(page).getByRole("button", { name: /^New looks/ }).click();
    await bothDrawn(page);
    await scrollPages(page, 1200);
    await view(page).getByRole("button", { name: "Use Plate", exact: true }).click();
    await expect(undo(page)).toBeVisible();
    await page.waitForTimeout(700);
    rev("down", { y0, inside, afterKeep: y1, afterUse: await page.evaluate(() => Math.round(scrollY)), says: await words(page, ".astryx-toast") });
    await pic(page, "down-used");
  });
});

/* ---------- 10. A later day ---------- */
test.describe("later", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test("later: back to the page from before, with things written since", async ({ page }) => {
    test.setTimeout(240_000);
    await listen(page);
    await page.clock.setFixedTime(new Date("2026-12-27T12:00:00"));
    const seeded = await openRefresh(page, await earlierPage("zzlater", "mono", { featured: "signs" }));
    const was = await stateNow(page);
    await showMe(page);
    await view(page).getByRole("button", { name: "Use Plate", exact: true }).click();
    await expect(undo(page)).toBeVisible();
    await waitSaved(page);
    await openLook(page);
    const today = await words(page, ".pe-refresh-lines");
    await pic(page, "later-1sameday");
    await page.keyboard.press("Escape");
    await page.clock.setFixedTime(new Date("2027-01-12T09:00:00"));
    await page.reload();
    await waitReady(page);
    await typeIn(page, "profile.headline", "Junior data analyst, starting in March");
    await changeWith(page, { hide: [Object.values(seeded.ids)[1]!] }, "hid a project");
    await waitSaved(page);
    const before = await stateNow(page);
    await openLook(page);
    const lineNow = await words(page, ".pe-refresh-lines");
    await pic(page, "later-2menu");
    await heard(page);
    await lines(page).getByRole("button", { name: /Go back to it/ }).click();
    await page.waitForTimeout(900);
    const now = await stateNow(page);
    await pic(page, "later-3back");
    rev("later", { today, lineNow, says: await words(page, ".astryx-toast"), heard: await heard(page), headline: { was: was.profile.headline, before: before.profile.headline, now: now.profile.headline }, hidden: { was: was.arrangement.hidden.length, now: now.arrangement.hidden.length }, look: { was: was.arrangement.themeId, now: now.arrangement.themeId }, bar: await words(page, '[role="toolbar"]') });
  });
});

/* ---------- 11. The cookie page and the page a founder tries it from ---------- */
test.describe("pages", () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test("pages: the cookie line and the Try page", async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto(`/auth/dev?email=zz${Date.now()}@example.com&next=/account`);
    await page.request.get("/dev/admin?role=admin");
    await page.goto("/admin/try");
    await settle(page);
    const row = page.getByRole("heading", { level: 2, name: /refresh/i });
    await row.scrollIntoViewIfNeeded();
    await pic(page, "try-page");
    rev("try-page", (await page.locator("main").innerText()).split("\n").filter(Boolean));
    await page.request.get("/dev/pages?set=story.tiles.refresh", { maxRedirects: 0 });
    await page.goto("/legal/cookies");
    rev("cookie-page", await page.locator("li", { hasText: "exhbt_refresh_told" }).allInnerTexts());
    await page.locator("li", { hasText: "exhbt_refresh_told" }).scrollIntoViewIfNeeded();
    await pic(page, "cookie-page");
  });
});
