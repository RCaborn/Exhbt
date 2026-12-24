import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./editor-test";
import { LIMITS, wordCount, type ExhbtDoc, type Section } from "../lib/exhbt/blocks";
import { formatOf, FORMAT_RULES, type Format } from "../lib/exhbt/formats";
import { blockOptions, pageItems, rowsFor, type Cell, type Row } from "../lib/exhbt/layouts";
import { openBankingDoc } from "../lib/exhbt/sample";
import { newImageSection, newSection, roomFor } from "../lib/exhbt/sections";
import { ALL_THEMES, PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { labelOf } from "../components/exhbt-editor/labels";
import { HYSTERESIS, makePlan, orderWith, placeAt, pointFor, rowsInfo, type Box } from "../components/exhbt-editor/drag/plan";
import { docNow, finger, frame, freshName, grip, offered, openDoc, openTiming, pageOrder, plusClashes, READY, SAMPLES, toolbarClashes, typeIn, waitLive, waitReady } from "./page-editor";
import { expectHighShadow } from "./helpers";
import { uniqueBytes } from "./unique-bytes";
import { sampleDoc } from "./page-editor";

/*
 * Dragging on the edit-on-page editor (decision 0026, "Dragging" and "Smoothness"; the prototype's
 * checks, docs/briefs/edit-on-page/drag-prototype.md): a section slides, the flowchart is carried
 * with a line over a still page, nothing moves when a drag starts, a drag changes nothing but
 * transforms until the drop, no place flickers on a boundary, the keyboard does every move, the
 * page scrolls itself near an edge, and nothing animates under reduced motion. Then the "+" between
 * sections and the tray. Each runs on the sample of every layout the editor offers (offered() and
 * SAMPLES), so a layout added later is covered with no change here.
 *
 * Desktop project: everything but the touch checks. Touch project (Pixel 7): the touch checks.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const FRAMES = `${READY} article [data-section-id]`;
/** Tall enough for a whole sample, so a mouse drag never has to scroll. Widths (and so layouts) are a desktop's. */
const TALL = { width: 1440, height: 3600 };

type Rect = { x: number; y: number; w: number; h: number };

/** Signs in as a fresh user with every sample, in a look, and opens the editor on the sample of layout `f`. */
async function open(page: Page, f: Format, look?: string): Promise<string> {
  const user = freshName(`drag${f}`);
  await page.goto(`/dev/portfolio?username=${user}&plan=max&count=0&with=${SAMPLES[f].with}${look ? `&look=${look}` : ""}`);
  await page.goto(`/auth/dev?email=${user}@example.com&next=/exhbts`);
  const href = await page.locator('a[href$="/edit"]').first().getAttribute("href");
  await page.goto(href!);
  await waitReady(page);
  await settle(page);
  return href!;
}

/** Fonts in, pictures loaded, laid out. */
const settle = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((done) => (img.addEventListener("load", done, { once: true }), img.addEventListener("error", done, { once: true }))))));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });

/** The main column while something is carried. */
const lifting = (page: Page) => page.locator(`${READY} [data-xe-drag]`);
const place = (page: Page) => page.evaluate(() => window.__exhbtDrag?.state()?.place ?? null);
const said = (page: Page) => page.locator(`${READY} [data-said]`);
const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))).then(() => null));

/** Where every frame is drawn, on the page (so scrolling doesn't count as moving). Includes any transform. */
const drawn = (page: Page) =>
  page.locator(FRAMES).evaluateAll((els) => {
    const out: Record<string, { x: number; y: number; w: number; h: number }> = {};
    for (const e of els) {
      const r = e.getBoundingClientRect();
      out[(e as HTMLElement).dataset.sectionId!] = { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
    }
    return out;
  });

/** Every frame's layout box: its offsets summed up the page, and its offset size. Transforms don't change these. */
const layout = (page: Page) =>
  page.locator(FRAMES).evaluateAll((els) => {
    const out: Record<string, { x: number; y: number; w: number; h: number }> = {};
    for (const e of els as HTMLElement[]) {
      let x = 0;
      let y = 0;
      for (let n: HTMLElement | null = e; n; n = n.offsetParent as HTMLElement | null) {
        x += n.offsetLeft;
        y += n.offsetTop;
      }
      out[e.dataset.sectionId!] = { x, y, w: e.offsetWidth, h: e.offsetHeight };
    }
    return out;
  });

/** Frames with a transform, a transition or an opacity set by the drag. */
const styled = (page: Page) => page.locator(FRAMES).evaluateAll((els) => els.filter((e) => (e as HTMLElement).style.transform || (e as HTMLElement).style.opacity || (e as HTMLElement).style.transition).map((e) => (e as HTMLElement).dataset.sectionId));

/** Presses the mouse on a section's grip and moves past the 6px threshold. Returns where the pointer is. */
async function pickUp(page: Page, id: string) {
  await frame(page, id).hover();
  const g = (await grip(page, id).boundingBox())!;
  const at = { x: g.x + g.width / 2, y: g.y + g.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 4, at.y + 8, { steps: 4 });
  await expect(lifting(page)).toHaveAttribute("data-xe-drag", "pointer");
  return { x: at.x + 4, y: at.y + 8 };
}

/** Where every frame is drawn in the window now (where the mouse goes). */
const client = (page: Page) =>
  page.locator(FRAMES).evaluateAll((els) => {
    const out: Record<string, { x: number; y: number; w: number; h: number }> = {};
    for (const e of els) {
      const r = e.getBoundingClientRect();
      out[(e as HTMLElement).dataset.sectionId!] = { x: r.left, y: r.top, w: r.width, h: r.height };
    }
    return out;
  });
const union = (list: Rect[]): Rect => {
  const x = Math.min(...list.map((b) => b.x));
  const y = Math.min(...list.map((b) => b.y));
  return { x, y, w: Math.max(...list.map((b) => b.x + b.w)) - x, h: Math.max(...list.map((b) => b.y + b.h)) - y };
};

/** The page's rows now, as the editor draws them. */
async function rowsNow(page: Page): Promise<Row[]> {
  const doc = await docNow(page);
  return rowsFor(pageItems(doc), formatOf(doc));
}
const ids = (c: Cell) => (c.cell === "item" ? [c.item.id] : c.items.map((x) => x.item.id));
const firstPair = (rows: Row[]) => rows.find((r): r is Extract<Row, { row: "pair" }> => r.row === "pair");
/** The page's largest run of pictures in the grid, if it has one of two or more. */
const grid = (rows: Row[]) =>
  rows
    .filter((r): r is Extract<Row, { row: "group" }> => r.row === "group" && r.of === "grid" && r.items.length > 1)
    .sort((a, b) => b.items.length - a.items.length)[0];

/** "Graph 1", as the words read out name it. */
const nameOf = async (page: Page, id: string) => labelOf(await docNow(page), id);
/** A flowchart box of eight long words, the step's most: in a case study at 1440 it runs under the toolbar's row on the flowchart's edge. */
const LONG_STEP = "Characterise bank and fintech equilibrium strategies under heterogeneous payoffs";
/** An aim of long words, within its 20: its first line runs to the section's right edge. */
const LONG_AIM = "Undergraduates walking briskly beforehand remember considerably more vocabulary afterwards than comparable undergraduates remaining seated";
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Records every animation a frame is given from now on, as it starts: its length and what it
 * animates. Read with frameMotion(); recorded rather than read off the page afterwards, because a
 * 180ms animation can be over before a slow machine gets round to looking.
 */
const recordMotion = (page: Page) =>
  page.evaluate((sel) => {
    const w = window as unknown as { __motion: { ms: unknown; props: string[] }[]; __animate?: typeof Element.prototype.animate };
    w.__motion = [];
    if (!w.__animate) {
      w.__animate = Element.prototype.animate;
      Element.prototype.animate = function (this: Element, keyframes, options) {
        if (this.matches(sel) && Array.isArray(keyframes)) {
          const props = [...new Set(keyframes.flatMap((k) => Object.keys(k)))].filter((k) => !["offset", "easing", "composite"].includes(k));
          w.__motion.push({ ms: typeof options === "number" ? options : options?.duration, props });
        }
        return w.__animate!.call(this, keyframes, options);
      };
    }
  }, FRAMES);
const frameMotion = (page: Page) => page.evaluate(() => (window as unknown as { __motion: { ms: unknown; props: string[] }[] }).__motion);

/* The no-flicker check's walk to a boundary and its trembling there, with what each move does recorded in the page. */

type Point = { x: number; y: number };
/** The trembles on a boundary, 2px either side; and the walk's moves between two reads of the recorder. */
const TREMBLES = 40;
const MOVES_PER_READ = 16;
/** A walk, as the recorder saw it: the place it started from and the place now; the moves shown to the page and those stopped; the move the place changed on, to what, and where the page saw that move. */
type Walked = { start: number | null; place: number | null; shown: number; stopped: number; crossed: { move: number; place: number | null; x: number; y: number } | null };
/** The trembling and the 400ms after it, as the recorder saw them: the moves; the place at rest, after each move and at each of the engine's own updates; each change to data-xe-place, and each style a section was given. */
type Trembled = {
  place: number | null;
  moves: number;
  places: { move: number; place: number | null; by: "rest" | "move" | "engine" }[];
  marks: { move: number; from: string | null; to: string | null }[];
  slides: { move: number; id: string; style: string | null }[];
};
type Recorder = { walk(): number | null; walked(): Walked; tremble(): void; trembled(): Trembled };
/** Where a walk found the place changed: the pixel, the place it changed to, and the walk's step, a pixel along its line. */
type Boundary = { at: Point; crossed: number | null; step: Point };

/**
 * The no-flicker check's recorder, in the page, for the drag in progress: what each pointer move does to the place, kept
 * there so that no move waits for a read. A read is a round trip, and WebKit's are slow: one after every pixel of the walks
 * took the gallery's and Event's checks past their 90s on CI runners (28 Nov). Each mousemove is counted before any of the
 * page's listeners hears it (on the window, capturing), and the place is read once the drag has followed it (on the
 * document, where dnd-kit's MouseSensor listens, added after it). The drag follows the mousemove, not the pointermove that
 * comes before it. The engine's own update of the place, data-xe-place on the main column, is recorded as it comes too, so
 * a change between two moves, or after the last, is not missed.
 *  - walk(), then the walk's moves: once the place has changed, the moves still on their way are stopped on the window,
 *    before the drag hears them, so the drag rests where the place changed, as if the walk had stopped on that pixel.
 *    walked() says where.
 *  - tremble(), then the trembles: every place is kept, with the move it came on, and every change to data-xe-place or to
 *    a section's style. trembled() returns them.
 */
const recordPlaces = (page: Page) =>
  page.evaluate((sel) => {
    const main = document.querySelector<HTMLElement>("[data-xe-drag]")!;
    const now = () => window.__exhbtDrag?.state()?.place ?? null;
    let mode: "off" | "walk" | "tremble" = "off";
    let start: number | null = null;
    let moves = 0;
    let stopped = 0;
    let at = { x: NaN, y: NaN };
    let crossed: Walked["crossed"] = null;
    let places: Trembled["places"] = [];
    let marks: Trembled["marks"] = [];
    let slides: Trembled["slides"] = [];
    const saw = (place: number | null, by: "move" | "engine") => {
      if (mode === "walk") {
        if (!crossed && place !== start) crossed = { move: moves, place, ...at };
      } else if (mode === "tremble") places.push({ move: moves, place, by });
    };
    const gate = (e: Event) => {
      if (mode === "walk" && crossed) {
        e.stopImmediatePropagation();
        if (e.type === "mousemove") stopped += 1;
      } else if (e.type === "mousemove") {
        moves += 1;
        at = { x: (e as MouseEvent).clientX, y: (e as MouseEvent).clientY };
      }
    };
    window.addEventListener("pointermove", gate, true);
    window.addEventListener("mousemove", gate, true);
    document.addEventListener("mousemove", () => saw(now(), "move"));
    // Several changes in one batch: each record's old value is the one before it, the attribute now the one after the last.
    new MutationObserver((list) =>
      list.forEach((m, i) => {
        const to = i + 1 < list.length ? list[i + 1]!.oldValue : main.getAttribute("data-xe-place");
        if (mode === "tremble") marks.push({ move: moves, from: m.oldValue, to });
        saw(to === null ? null : Number(to), "engine");
      }),
    ).observe(main, { attributes: true, attributeFilter: ["data-xe-place"], attributeOldValue: true });
    const styles = new MutationObserver((list) => {
      if (mode === "tremble") for (const m of list) slides.push({ move: moves, id: (m.target as HTMLElement).dataset.sectionId!, style: (m.target as HTMLElement).getAttribute("style") });
    });
    document.querySelectorAll(sel).forEach((el) => styles.observe(el, { attributes: true, attributeFilter: ["style"] }));
    (window as unknown as { __exhbtFlicker: Recorder }).__exhbtFlicker = {
      walk: () => {
        mode = "walk";
        start = now();
        moves = 0;
        stopped = 0;
        crossed = null;
        return start;
      },
      walked: () => {
        const w: Walked = { start, place: now(), shown: moves, stopped, crossed };
        if (crossed) mode = "off";
        return w;
      },
      tremble: () => {
        mode = "tremble";
        moves = 0;
        places = [{ move: 0, place: now(), by: "rest" }];
        marks = [];
        slides = [];
      },
      trembled: () => {
        mode = "off";
        return { place: now(), moves, places, marks, slides };
      },
    };
  }, FRAMES);
/** One thing asked of the recorder in the page: one round trip. */
const recorder = <K extends keyof Recorder>(page: Page, what: K) =>
  page.evaluate((k) => (window as unknown as { __exhbtFlicker: Recorder }).__exhbtFlicker[k](), what) as Promise<ReturnType<Recorder[K]>>;

/**
 * Walks the pointer a pixel at a time from one point towards another until the place changes, with nothing read between
 * two moves: the recorder stops the walk on the pixel the place changed on, and is asked every 16 moves whether it has.
 */
async function walkToBoundary(page: Page, from: Point, to: Point, where: string): Promise<Boundary> {
  await page.mouse.move(from.x, from.y, { steps: 10 });
  const start = await recorder(page, "walk");
  const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y));
  const point = (i: number): Point => ({ x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n });
  let sent = 0;
  let w: Walked;
  do {
    for (const last = Math.min(n, sent + MOVES_PER_READ); sent < last; ) {
      const p = point(++sent);
      await page.mouse.move(p.x, p.y);
    }
    w = await recorder(page, "walked");
  } while (!w.crossed && sent < n);
  expect(w.place, `${where}: the pointer crossed a boundary`).not.toBe(start);
  const k = w.crossed!.move;
  const at = point(k);
  // The recorder's own check, that it saw the walk as it was: each move sent reached the page, the place changed on the k-th
  // the drag was shown, which is where the walk's k-th move went, and the drag was shown none after it.
  expect(
    { heard: w.shown + w.stopped, shown: w.shown, near: Math.abs(w.crossed!.x - at.x) <= 1 && Math.abs(w.crossed!.y - at.y) <= 1, place: w.place },
    `${where}: the walk's ${sent} moves, as the page heard them (the place changed on move ${k}, which the page saw at ${w.crossed!.x},${w.crossed!.y} and the walk sent to ${at.x.toFixed(1)},${at.y.toFixed(1)})`,
  ).toEqual({ heard: sent, shown: k, near: true, place: w.crossed!.place });
  return { at, crossed: w.place, step: { x: (to.x - from.x) / n, y: (to.y - from.y) / n } };
}

/** A move of the trembling, as a failure names it: 1 to 40 go 2px back from the boundary (odd) and 2px on past it (even), the 41st back onto it. */
const trembleMove = (k: number) => (k === 0 ? "at rest, before the first tremble" : k <= TREMBLES ? `tremble ${k} of ${TREMBLES}, 2px ${k % 2 ? "back" : "on"}` : "back on the boundary, or in the 400ms after");

/**
 * Rests on the boundary a walk found, trembles 2px either side of it 40 times along the walk's line, comes back onto it and
 * waits 400ms, with nothing read until the end. Then: the place never changed, not even for a moment between two moves, nor
 * did data-xe-place, and no section was given a new transform.
 */
async function trembleOn(page: Page, { at: p, crossed, step: u }: Boundary, where: string) {
  await page.waitForTimeout(250);
  await recorder(page, "tremble");
  for (let i = 0; i < TREMBLES; i++) {
    const d = i % 2 ? 2 : -2;
    await page.mouse.move(p.x + u.x * d, p.y + u.y * d);
  }
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(400);
  const t = await recorder(page, "trembled");
  const changed = t.places.filter((s) => s.place !== crossed).map((s) => `${trembleMove(s.move)}: ${s.by === "engine" ? "the engine moved the place to" : "the place was"} ${s.place}`);
  expect(changed, `${where}: the place stays ${crossed}`).toEqual([]);
  expect(
    {
      places: t.marks.map((m) => `${trembleMove(m.move)}: data-xe-place went from ${m.from} to ${m.to}`),
      slides: t.slides.map((s) => `${trembleMove(s.move)}: ${s.id} was given style="${s.style}"`),
    },
    where,
  ).toEqual({ places: [], slides: [] });
  expect(t.place, where).toBe(crossed);
  // The recorder's own check: it heard each move, and read the place after each.
  expect({ moves: t.moves, reads: t.places.filter((s) => s.by === "move").length }, `${where}: the ${TREMBLES + 1} moves, as the page heard them`).toEqual({ moves: TREMBLES + 1, reads: TREMBLES + 1 });
}

const axe = async (page: Page, where: string) => {
  const { violations } = await new AxeBuilder({ page }).include(READY).withTags(WCAG).analyze();
  expect(violations.map((v) => `${where} ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
};

for (const f of offered().filter((x) => x === "case-study")) {
    test(`${f}: a click on a grip, or a nudge under 6px, is not a drag; a section's words can still be selected`, async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { seen: unknown[] }; w.seen = [];
        const say = (t: EventTarget | null) => t instanceof Element ? `${t.tagName.toLowerCase()}${t.getAttribute("data-path") ? `[${t.getAttribute("data-path")}]` : ""}${t.getAttribute("aria-label") ? `"${t.getAttribute("aria-label")}"` : ""}.${String(t.getAttribute("class") ?? "").slice(0, 40)}` : t === document ? "document" : String(t);
        for (const type of ["pointerdown", "mousedown", "mousemove", "mouseup", "click", "selectstart", "focusin", "focusout", "dragstart", "pointercancel", "scroll"]) {
          window.addEventListener(type, (e) => w.seen.push([Math.round(performance.now()), type, say(e.target), Math.round(scrollY), (e as MouseEvent).clientX ?? "", (e as MouseEvent).clientY ?? ""]), true);
          if (type === "mousedown" || type === "selectstart") window.addEventListener(type, (e) => w.seen.push([Math.round(performance.now()), `${type}, at the end, prevented ${e.defaultPrevented}`]));
        }
      });
      await open(page, f);
      const order = await pageOrder(page);
      const id = order[order.length - 1]!;
      await frame(page, id).scrollIntoViewIfNeeded();
      const before = await drawn(page);
      await frame(page, id).hover();
      const g = (await grip(page, id).boundingBox())!;
      await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2);
      await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
      await page.mouse.down();
      await page.mouse.move(g.x + g.width / 2 + 3, g.y + g.height / 2 + 3, { steps: 3 });
      await page.mouse.up();
      await expect(lifting(page)).toHaveCount(0);
      expect(await pageOrder(page)).toEqual(order);
      expect(await drawn(page)).toEqual(before);
      // Selecting a section's words by dragging across them selects them, and carries nothing: here, a flowchart box's.
      const words = page.locator(`${READY} [data-section-id="flow"] [data-path="flow.0.step"]`);
      await words.scrollIntoViewIfNeeded();
      const t = (await words.boundingBox())!;
      // Along the middle of its first line. The middle of the box is no line's when the words wrap onto two (the essay's first
      // box): it is the edge between them, where the browser may take either line, and the drag selected nothing.
      const y = t.y + (await words.evaluate((el) => parseFloat(getComputedStyle(el).paddingTop) + Math.min(el.clientHeight, parseFloat(getComputedStyle(el).lineHeight) || 18) / 2));
      await page.mouse.move(t.x + 4, y);
      await page.mouse.down();
      await page.mouse.move(t.x + t.width * 0.6, y, { steps: 8 });
      await page.mouse.up();
      await expect(lifting(page)).toHaveCount(0);
      const got = await page.evaluate(() => { const el = document.activeElement as HTMLTextAreaElement | null; return (el?.selectionEnd ?? 0) - (el?.selectionStart ?? 0) || window.getSelection()?.toString().length || 0; });
      if (got <= 3) console.log("NOTHING CHOSEN", JSON.stringify({ t, y, now: await words.boundingBox(), at: await page.evaluate(([x, y]) => document.elementsFromPoint(x!, y!).slice(0, 5).map((e) => `${e.tagName} ${e.getAttribute("data-path") ?? ""} ${String(e.getAttribute("class") ?? "").slice(0, 50)}`), [t.x + 4, y]), end: await page.evaluate(([x, y]) => document.elementsFromPoint(x!, y!).slice(0, 5).map((e) => `${e.tagName} ${e.getAttribute("data-path") ?? ""} ${String(e.getAttribute("class") ?? "").slice(0, 50)}`), [t.x + t.width * 0.6, y]), active: await page.evaluate(() => { const e = document.activeElement as HTMLTextAreaElement | null; return [e?.tagName, e?.getAttribute("data-path"), e?.selectionStart, e?.selectionEnd, e?.value?.slice(0, 40)]; }), seen: await page.evaluate(() => (window as unknown as { seen: unknown[] }).seen.slice(-70)), tools: await page.evaluate(() => [...document.querySelectorAll("[data-place]")].map((e) => [e.getAttribute("data-place"), JSON.stringify(e.getBoundingClientRect()), getComputedStyle(e).opacity, getComputedStyle(e).pointerEvents])) }));
      expect(await page.evaluate(() => {
        const el = document.activeElement as HTMLTextAreaElement | null;
        return (el?.selectionEnd ?? 0) - (el?.selectionStart ?? 0) || window.getSelection()?.toString().length || 0;
      })).toBeGreaterThan(3);
    });
}
