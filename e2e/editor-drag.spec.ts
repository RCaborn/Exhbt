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

/* ------------------------------------------------------------------------------------------------
 * The plan, in-process: no page needed
 * ---------------------------------------------------------------------------------------------- */

test.describe("the drag's plan", () => {
  test.skip(({ isMobile }) => isMobile, "in-process; once is enough");

  /** A page: a lone row, a pair whose right side is a stack of two, a grid of five tiles on two lines, and a lone row. */
  const W = 700;
  const boxes: Record<string, Box> = {
    flow: { x: 0, y: 0, w: W, h: 120 },
    left: { x: 0, y: 164, w: 330, h: 300 },
    top: { x: 370, y: 164, w: 330, h: 120 },
    under: { x: 370, y: 308, w: 330, h: 140 },
    t1: { x: 0, y: 508, w: 220, h: 160 },
    t2: { x: 232, y: 508, w: 220, h: 160 },
    t3: { x: 464, y: 508, w: 236, h: 160 },
    t4: { x: 0, y: 680, w: 340, h: 200 },
    t5: { x: 352, y: 680, w: 200, h: 200 },
    last: { x: 0, y: 924, w: W, h: 100 },
  };
  const order = Object.keys(boxes);
  const rows = rowsInfo([
    { row: "one", cell: { cell: "item", item: { id: "flow", kind: "flow", index: 0, steps: [] }, as: "plain" } },
    {
      row: "pair",
      ratio: "even",
      reversed: false,
      left: { cell: "item", item: { id: "left", kind: "findings", index: 1 } as never, as: "plain" },
      right: { cell: "stack", name: "happened", items: ["top", "under"].map((id) => ({ cell: "item" as const, item: { id, kind: "graph", index: 2 } as never, as: "stacked" as const })) },
    },
    { row: "group", of: "grid", items: ["t1", "t2", "t3", "t4", "t5"].map((id) => ({ cell: "item" as const, item: { id, kind: "image", index: 3 } as never, as: "tile" as const })) },
    { row: "one", cell: { cell: "item", item: { id: "last", kind: "quote", index: 9 } as never, as: "plain" } },
  ]);

  test("every place has a point where it, and no other, is the nearest", () => {
    for (const id of [...order, "new"]) {
      const plan = makePlan(id, order, boxes, rows, W);
      for (let p = 0; p < plan.anchors.length; p++) {
        const at = pointFor(plan, p);
        expect(placeAt(plan, at.x, at.y, -1), `${id} at place ${p}`).toBe(p);
      }
    }
  });

  test("a pointer resting on the boundary between two places and trembling 2px either side never changes the place", () => {
    for (const id of ["last", "t2", "top", "new"]) {
      const plan = makePlan(id, order, boxes, rows, W);
      for (let p = 0; p + 1 < plan.anchors.length; p++) {
        const a = pointFor(plan, p);
        const b = pointFor(plan, p + 1);
        // Walk from one place's point towards the next until the place changes: that is the boundary.
        let current = p;
        let at = a;
        const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
        for (let i = 1; i <= n && current === p; i++) {
          at = { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n };
          current = placeAt(plan, at.x, at.y, current);
        }
        const crossed = current;
        const ux = (b.x - a.x) / n;
        const uy = (b.y - a.y) / n;
        for (let i = 0; i < 40; i++) {
          const d = i % 2 ? 2 : -2;
          current = placeAt(plan, at.x + ux * d, at.y + uy * d, current);
          expect(current, `${id}: between places ${p} and ${p + 1}`).toBe(crossed);
        }
      }
    }
    expect(HYSTERESIS).toBe(10);
  });

  test("a pointer still on the grip is at home, whatever row the section is in", () => {
    for (const id of ["top", "under", "t2", "t4", "last"]) {
      const b = boxes[id]!;
      // The toolbar sits above the section's top right corner, in the gap above it.
      const tools = { x: b.x + b.w - 150, y: b.y - 42, w: 150, h: 42 };
      const plan = makePlan(id, order, boxes, rows, W, tools);
      expect(placeAt(plan, b.x + b.w - 130, b.y - 18, plan.home), id).toBe(plan.home);
    }
    // A picture's toolbar sits inside its own top right corner (a tile in the grid, and every picture or graph): the grip is in it.
    for (const id of ["t1", "t2", "t3", "t5"]) {
      const b = boxes[id]!;
      const tools = { x: b.x + b.w - 8 - 36, y: b.y + 8, w: 36, h: 36 };
      const plan = makePlan(id, order, boxes, rows, W, tools);
      expect(placeAt(plan, tools.x + 18, tools.y + 18, plan.home), id).toBe(plan.home);
    }
  });

  test("places count the page items with the carried one taken out, as store.move does", () => {
    expect(orderWith(["a", "b", "c", "d"], "b", 0)).toEqual(["b", "a", "c", "d"]);
    expect(orderWith(["a", "b", "c", "d"], "b", 3)).toEqual(["a", "c", "d", "b"]);
    expect(orderWith(["a", "b"], "new", 1)).toEqual(["a", "new", "b"]);
  });
});

/* ------------------------------------------------------------------------------------------------
 * Where each section's toolbar sits (decision 0026, "The chrome"; the release 3 review's vision-1
 * and visual-fidelity-3)
 * ---------------------------------------------------------------------------------------------- */

test.describe("each section's toolbar, at 1440 wide", () => {
  test.skip(({ isMobile }) => isMobile, "the phone and tablet specs check their own");

  for (const f of offered()) {
    test(`${f}: no toolbar covers any words, its own section's included, another section's pictures or controls, or a chip; the grip is at its section's top right corner; only a picture's lies over its own section`, async ({ page }) => {
      await openTiming(page, f, { full: true });
      await waitLive(page);
      expect(await toolbarClashes(page)).toEqual([]);
      const corners = await page.locator(`${READY} article [data-section-id]`).evaluateAll((els) =>
        els.flatMap((fr) => {
          const id = fr.getAttribute("data-section-id");
          const kind = fr.getAttribute("data-kind");
          const box = fr.getBoundingClientRect();
          const grip = fr.querySelector(":scope > .xe-tools [data-grip]")!.getBoundingClientRect();
          const tools = [...fr.querySelectorAll(":scope > .xe-tools button")].filter((b) => b.getClientRects().length > 0).map((b) => b.getBoundingClientRect());
          const bad: string[] = [];
          // The grip is at the corner, wherever the toolbar sits: no button to its right, none above it (design round 2, item 2)...
          if (!tools.every((r) => r.right <= grip.right + 0.5 && r.top >= grip.top - 0.5)) bad.push(`${id}: the grip is not at the corner`);
          // ...the section's own top right corner: above it, on it, or beside it (a flowchart's 2rem in, clear of its first box's grip; 23 Nov).
          const corner = { x: box.right - (kind === "flow" ? 32 : 0), y: box.top };
          if (kind !== "image" && (Math.abs(grip.left + grip.width / 2 - corner.x) > grip.width || Math.abs(grip.top + grip.height / 2 - corner.y) > grip.height)) bad.push(`${id}: the grip is not at the section's corner`);
          // A picture's toolbar is inside its own top right corner, over the picture (design round 2, item 1: only pictures).
          if (kind === "image" && !tools.every((r) => r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && r.top >= box.top - 0.5)) bad.push(`${id}: not inside`);
          return bad;
        }),
      );
      expect(corners).toEqual([]);
    });
  }

  test("a tile too narrow for the row takes a column down its right edge from the grip (grip, up, down, the action, remove), inside its picture; where it goes on in a second, Remove is at its foot, farthest from the grip", async ({ page }) => {
    await openTiming(page, "gallery", { full: true });
    await waitLive(page);
    const tiles = await page.locator(`${READY} article [data-as="tile"]`).evaluateAll((els) =>
      els.map((fr) => {
        const tools = fr.querySelector<HTMLElement>(":scope > .xe-tools")!;
        const pic = fr.querySelector("img")!.getBoundingClientRect();
        const buttons = [...tools.querySelectorAll("button")].filter((b) => b.getClientRects().length > 0).map((b) => ({ tool: b.getAttribute("data-tool") ?? "grip", r: b.getBoundingClientRect() }));
        const grip = buttons.find((b) => b.tool === "grip")!.r;
        // The first column: the buttons under the grip, at its right edge, top to bottom.
        const column = buttons.filter((b) => Math.abs(b.r.right - grip.right) < 1).sort((a, b) => a.r.top - b.r.top).map((b) => b.tool);
        const far = (r: DOMRect) => Math.hypot(r.left + r.width / 2 - (grip.left + grip.width / 2), r.top + r.height / 2 - (grip.top + grip.height / 2));
        const remove = buttons.find((b) => b.tool === "remove")!.r;
        return {
          id: fr.getAttribute("data-section-id"),
          shape: tools.dataset.shape ?? "row",
          column,
          inside: buttons.every((b) => b.r.left >= pic.left - 0.5 && b.r.right <= pic.right + 0.5 && b.r.top >= pic.top - 0.5 && b.r.bottom <= pic.bottom + 0.5),
          farthest: buttons.reduce((a, b) => (far(b.r) > far(a.r) ? b : a)).tool,
          // Where the column goes on in a second, Remove is at the foot of it, level with the first's last button.
          atFoot: Math.abs(remove.bottom - Math.max(...buttons.filter((b) => Math.abs(b.r.right - grip.right) < 1).map((b) => b.r.bottom))) < 1,
        };
      }),
    );
    // The sample has both: narrow tiles at 1440 (design round 2, item 6), and wide ones keeping the row.
    expect(tiles.some((t) => t.shape === "row")).toBe(true);
    expect(tiles.some((t) => t.shape !== "row")).toBe(true);
    for (const t of tiles) {
      expect(t.inside, `${t.id}: inside its picture`).toBe(true);
      // Remove is the farthest from the grip, in a row or down a column (23 Nov: it had wrapped to the top of a second column, beside the grip).
      expect(t.farthest, `${t.id} (${t.shape})`).toBe("remove");
      if (t.shape === "row") continue;
      // From the top: grip, move up, move down, the action (Make lead image), then Remove, which goes on in a second column only where the picture is too short.
      expect(t.column.slice(0, 4), `${t.id} (${t.shape})`).toEqual(["grip", "up", "down", "action"]);
      if (t.shape === "column") expect(t.column, t.id!).toEqual(["grip", "up", "down", "action", "remove"]);
      if (t.shape === "wrap") expect(t.atFoot, `${t.id}: Remove at the foot of the second column`).toBe(true);
    }
  });

  test("the flowchart's Remove takes it off in every layout: a case study's and research's too, whose Remove was off until decision 0032", async ({ page }) => {
    // Until decision 0032 a case study and research always drew their flowchart: Remove was there but off, and said why.
    for (const f of offered()) {
      await openTiming(page, f, { full: true });
      const tools = frame(page, "flow").locator("> .xe-tools");
      const remove = tools.locator('[data-tool="remove"]');
      await expect(remove, f).not.toHaveAttribute("aria-disabled", "true");
      await expect(remove, f).toHaveAccessibleName("Remove Flowchart");
      await expect(remove, f).toHaveAccessibleDescription("");
      await expect(remove, f).toHaveAttribute("data-tip", "Remove Flowchart");
      await frame(page, "flow").hover();
      // Where the toolbar is its compact pair, Remove is in its menu.
      if ((await tools.getAttribute("data-place")) === "compact" && (await tools.getAttribute("data-open")) === null) await tools.locator('[data-tool="menu"]').click();
      await remove.click();
      expect(await pageOrder(page), f).not.toContain("flow");
      expect((await docNow(page)).flowOff, f).toBe(true);
      // Its boxes are kept, to come back with it.
      expect((await docNow(page)).flow.length, f).toBeGreaterThan(0);
    }
  });

  test("each toolbar is one Tab stop: the arrows, Home and End move along it; the grip's arrows move a section only while it is carried", async ({ page }) => {
    await openTiming(page, "case-study", { full: true });
    const stops = () =>
      page.locator(`${READY} article [data-section-id] > .xe-tools`).evaluateAll((bars) =>
        bars.map((t) => [...t.querySelectorAll("button")].filter((b) => b.tabIndex === 0 && !b.closest("[hidden]")).map((b) => b.getAttribute("aria-label"))),
      );
    // One stop each, the grip.
    for (const s of await stops()) expect(s).toEqual([expect.stringMatching(/^Drag .* to move it$/)]);
    // Every toolbar is drawn in one order, Remove farthest from the grip and the grip at the corner (design round 2, item 2):
    // from the grip, the left arrow goes along it, button by button as drawn, and Home and End go to its ends.
    const id = "reflection-1";
    const tools = frame(page, id).locator(":scope > .xe-tools");
    const name = await nameOf(page, id);
    const drawn = await tools.locator("button").evaluateAll((bs) =>
      bs
        .filter((b) => b.getClientRects().length > 0)
        .map((b) => ({ name: b.getAttribute("aria-label")!, r: b.getBoundingClientRect() }))
        .sort((p, q) => (Math.abs(p.r.top - q.r.top) > 4 ? p.r.top - q.r.top : p.r.left - q.r.left))
        .map((b) => b.name),
    );
    expect(drawn).toEqual([`Remove ${name}`, `Move ${name} up`, `Move ${name} down`, `Drag ${name} to move it`]);
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    await grip(page, id).focus();
    await page.keyboard.press("ArrowLeft");
    expect(await focused()).toBe(`Move ${name} down`);
    await page.keyboard.press("ArrowLeft");
    expect(await focused()).toBe(`Move ${name} up`);
    await page.keyboard.press("ArrowRight");
    expect(await focused()).toBe(`Move ${name} down`);
    await page.keyboard.press("Home");
    expect(await focused()).toBe(`Remove ${name}`);
    await page.keyboard.press("End");
    await expect(grip(page, id)).toBeFocused();
    // The stop follows the focus while it is in the toolbar, and Tab leaves the toolbar in one press, from any of its buttons.
    await page.keyboard.press("Home");
    await page.keyboard.press("Tab");
    expect(await page.evaluate((i) => Boolean(document.activeElement?.closest(`[data-section-id="${i}"] > .xe-tools`)), id)).toBe(false);
    // Back with Shift+Tab: the stop went back to the grip when the focus left.
    await page.keyboard.press("Shift+Tab");
    await expect(grip(page, id)).toBeFocused();
    for (const s of await stops()) expect(s).toEqual([expect.stringMatching(/^Drag .* to move it$/)]);
    // Carried from the keyboard, the arrows move the section, and Home and End do nothing to the focus; dropped, the arrows are the toolbar's again.
    const order = await pageOrder(page);
    await page.keyboard.press("Space");
    await expect(lifting(page)).toHaveAttribute("data-xe-drag", "keys");
    await page.keyboard.press("ArrowDown");
    expect(await place(page)).toBe(order.indexOf(id) + 1);
    await page.keyboard.press("Home");
    await page.keyboard.press("End");
    await expect(grip(page, id)).toBeFocused();
    await expect(lifting(page)).toHaveAttribute("data-xe-drag", "keys");
    await page.keyboard.press("ArrowUp");
    expect(await place(page)).toBe(order.indexOf(id));
    await page.keyboard.press("Escape");
    await expect(lifting(page)).toHaveCount(0);
    expect(await pageOrder(page)).toEqual(order);
    await page.keyboard.press("ArrowLeft");
    expect(await focused()).toBe(`Move ${name} down`);
  });

  test("research with two reference lines: neither toolbar covers the line above, the References heading or a Web address chip", async ({ page }) => {
    await openTiming(page, "research", { full: true });
    await waitLive(page);
    const n = (await pageOrder(page)).length;
    expect(await page.evaluate((at) => window.__exhbtEditor!.insert("link", at), n)).toBeTruthy();
    await expect.poll(async () => (await pageOrder(page)).length).toBe(n + 1);
    // The toolbars are placed in the frame after the new line is drawn: WebKit answers before that frame (as the tests below wait).
    await expect.poll(() => toolbarClashes(page)).toEqual([]);
  });

  test("research's hypothesis, beside the graph: its toolbar runs down the gutter from its corner, clear of its words, and stays clear of a long first line", async ({ page }) => {
    await openTiming(page, "research", { full: true });
    await waitLive(page);
    // Above, the switch and the context line; on its top edge, the switch: a column in the gap between the pair's two columns (23 Nov).
    await expect(frame(page, "aim-1").locator(":scope > .xe-tools")).toHaveAttribute("data-place", "side");
    expect(await toolbarClashes(page)).toEqual([]);
    // Long words, within the aim's 20, so its first line runs to its right edge; typed, then left (the formatting buttons go).
    const at = (await docNow(page)).sections.findIndex((s) => s.id === "aim-1");
    await typeIn(page, `sections.${at}.text`, LONG_AIM);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await expect.poll(() => toolbarClashes(page)).toEqual([]);
  });

  test("typing a long first box into a case study's flowchart: its toolbar, on the flowchart's top edge, moves off the words as they reach it", async ({ page }) => {
    await openTiming(page, "case-study", { full: true });
    await waitLive(page);
    const tools = frame(page, "flow").locator(":scope > .xe-tools");
    await expect(tools).toHaveAttribute("data-place", "edge");
    // Eight long words, the step's most: they run under the row on the edge, so the toolbar is placed again as they are typed (23 Nov).
    await typeIn(page, "flow.0.step", LONG_STEP);
    await expect(tools).toHaveAttribute("data-place", "compact");
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await expect.poll(() => toolbarClashes(page)).toEqual([]);
  });

  test("words put back by Undo, without a keystroke, under the flowchart's toolbar on its edge: the toolbar moves off them", async ({ page }) => {
    await openTiming(page, "case-study", { full: true });
    await waitLive(page);
    const tools = frame(page, "flow").locator(":scope > .xe-tools");
    await expect(tools).toHaveAttribute("data-place", "edge");
    const firstBox = (step: string, name: string) =>
      page.evaluate(([s, n]) => window.__exhbtEditor!.patchDoc((d) => ({ ...d, flow: d.flow.map((b, i) => (i === 0 ? { ...b, step: s } : b)) }), n), [step, name] as const);
    // A long first box from outside the keyboard, as a rewrite gives one: the toolbar moves to the compact pair (decision 0026).
    await firstBox(LONG_STEP, "a long first box");
    await expect(tools).toHaveAttribute("data-place", "compact");
    // Short again, and the page laid out again (a window narrow enough to change the column's width, and back): the row is back on the edge.
    await firstBox("Define the strategies", "a short first box");
    await page.setViewportSize({ width: 800, height: 900 });
    await page.waitForTimeout(300);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(tools).toHaveAttribute("data-place", "edge");
    // Undo puts the long words back under the row: the toolbar moves off them.
    await page.locator(`${READY} h1`).focus();
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(async () => (await docNow(page)).flow[0]!.step).toBe(LONG_STEP);
    await expect(tools).toHaveAttribute("data-place", "compact");
    expect(await toolbarClashes(page)).toEqual([]);
  });

  test("research's hypothesis: its gutter column clears its words whatever the font, and every toolbar is placed again when fonts finish loading", async ({ page }) => {
    await openTiming(page, "research", { full: true });
    await waitLive(page);
    const placed = () => page.evaluate(() => (window as unknown as { __exhbtPlace: { placed: number } }).__exhbtPlace.placed);
    // Narrower and wider letters move where each line ends, and the space hanging at its end with it (the runner's fonts, 23 Nov).
    for (const spacing of ["-0.4px", "0.3px", "0.6px", "1px"]) {
      await page.addStyleTag({ content: `[data-section-id="aim-1"] [data-path$=".text"] { letter-spacing: ${spacing} !important; }` });
      const before = await placed();
      await page.evaluate(() => document.fonts.dispatchEvent(new Event("loadingdone")));
      await expect.poll(placed, { message: spacing }).toBeGreaterThan(before);
      await expect.poll(() => toolbarClashes(page), { message: spacing }).toEqual([]);
    }
  });

  test("a graph with a long title: its toolbar covers none of it, in research and a case study", async ({ page }) => {
    for (const f of ["research", "case-study"] as const) {
      await openTiming(page, f, { full: true });
      await waitLive(page);
      await page.evaluate(() =>
        window.__exhbtEditor!.patch("graph-1", (s) => (s.kind === "graph" ? { ...s, chart: { ...s.chart, title: "Words recalled out of forty, a mean for each group, after the walk" } } : s)),
      );
      await expect(frame(page, "graph-1")).toContainText("a mean for each group, after the walk");
      await expect.poll(() => toolbarClashes(page), { message: f }).toEqual([]);
    }
  });

  test("a toolbar drawn as a column: the up and down arrows move along it from the grip, and the grip still carries the section from the keyboard", async ({ page }) => {
    await openTiming(page, "research", { full: true });
    await waitLive(page);
    const id = "aim-1";
    const tools = frame(page, id).locator(":scope > .xe-tools");
    await expect(tools).toHaveAttribute("data-place", "side");
    await expect(tools).toHaveAttribute("aria-orientation", "vertical");
    const name = await nameOf(page, id);
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    const order = await pageOrder(page);
    expect(order[0]).toBe(id);
    // The first section: Move up is off, so the arrows pass it.
    await grip(page, id).focus();
    await page.keyboard.press("ArrowDown");
    expect(await focused()).toBe(`Move ${name} down`);
    await page.keyboard.press("ArrowDown");
    expect(await focused()).toBe(`Remove ${name}`);
    await page.keyboard.press("ArrowUp");
    expect(await focused()).toBe(`Move ${name} down`);
    await page.keyboard.press("Home");
    await expect(grip(page, id)).toBeFocused();
    await page.keyboard.press("End");
    expect(await focused()).toBe(`Remove ${name}`);
    await page.keyboard.press("ArrowLeft");
    expect(await focused()).toBe(`Move ${name} down`);
    // Carried from the keyboard, the down arrow moves the section, not the focus; Escape puts it back.
    await grip(page, id).focus();
    await page.keyboard.press("Space");
    await expect(lifting(page)).toHaveAttribute("data-xe-drag", "keys");
    await page.keyboard.press("ArrowDown");
    expect(await place(page)).toBe(1);
    await expect(grip(page, id)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(lifting(page)).toHaveCount(0);
    expect(await pageOrder(page)).toEqual(order);
  });
});

/* ------------------------------------------------------------------------------------------------
 * Dragging with the mouse
 * ---------------------------------------------------------------------------------------------- */

test.describe("dragging with a mouse", () => {
  test.skip(({ isMobile }) => isMobile, "the touch checks are below");

  for (const f of offered()) {
    test(`${f}: the hidden copy the drag measures in lays the page out as the page does`, async ({ page }) => {
      await page.setViewportSize(TALL);
      await open(page, f);
      for (const id of await pageOrder(page)) {
        await grip(page, id).focus();
        await page.keyboard.press("Space");
        await expect(lifting(page)).toHaveAttribute("data-xe-drag", "keys");
        expect(await page.evaluate(() => window.__exhbtDrag!.fidelity()), `${f}, ${id} lifted`).toEqual([]);
        await page.keyboard.press("Escape");
        await expect(lifting(page)).toHaveCount(0);
      }
    });

    test(`${f}: picked up by its grip with a mouse, every section stays where it is, at its own place`, async ({ page }) => {
      await page.setViewportSize(TALL);
      await open(page, f);
      const order = await pageOrder(page);
      const before = await drawn(page);
      for (const [i, id] of order.entries()) {
        await pickUp(page, id);
        expect(await place(page), `${f}, ${id}`).toBe(i);
        expect(await drawn(page), `${f}, ${id}`).toEqual(before);
        await page.keyboard.press("Escape");
        await page.mouse.up();
        await expect(lifting(page)).toHaveCount(0);
        // The section goes back from where it was let go, raised over its neighbours for those 180ms.
        await settled(page);
      }
      expect(await pageOrder(page)).toEqual(order);
    });

    test(`${f}: a click on a grip, or a nudge under 6px, is not a drag; a section's words can still be selected`, async ({ page }) => {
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
      expect(await page.evaluate(() => {
        const el = document.activeElement as HTMLTextAreaElement | null;
        return (el?.selectionEnd ?? 0) - (el?.selectionStart ?? 0) || window.getSelection()?.toString().length || 0;
      })).toBeGreaterThan(3);
    });

    test(`${f}: nothing moves when a drag starts; until the drop only transforms change; the drop moves things by transform alone, in 180ms`, async ({ page }) => {
      await page.setViewportSize(TALL);
      await open(page, f);
      const order = await pageOrder(page);
      const last = order[order.length - 1]!;
      const before = await drawn(page);
      const boxes = await layout(page);
      const name = await nameOf(page, last);
      const from = await pickUp(page, last);
      // Nothing moved as it lifted.
      expect(await drawn(page)).toEqual(before);
      expect(await layout(page)).toEqual(boxes);
      expect(await place(page)).toBe(order.length - 1);
      await expect(lifting(page)).toHaveAttribute("data-xe-style", "slide");
      // Carried to the top of the column: the others slide down to make room, by transform only.
      const top = before[order[0]!]!;
      const to = { x: top.x + top.w / 2, y: top.y - 12 };
      for (let i = 1; i <= 6; i++) {
        await page.mouse.move(from.x + ((to.x - from.x) * i) / 6, from.y + ((to.y - from.y) * i) / 6, { steps: 4 });
        expect(await layout(page), `layout boxes at step ${i}`).toEqual(boxes);
      }
      await expect.poll(() => place(page)).toBe(0);
      await expect(page.locator(`${READY} [data-xe-landing]`)).toBeVisible();
      await expect(page.locator(`${READY} [data-xe-line]`)).toBeHidden();
      await expect.poll(async () => (await drawn(page))[order[0]!]!.y, { message: "the first section has slid down" }).toBeGreaterThan(before[order[0]!]!.y + 20);
      expect(await layout(page)).toEqual(boxes);
      await recordMotion(page);
      await page.mouse.up();
      // Dropped: first, and what slides into place does so by transform alone, in 180ms.
      expect(await pageOrder(page)).toEqual([last, ...order.slice(0, -1)]);
      const motion = await frameMotion(page);
      expect(motion.length).toBeGreaterThan(0);
      for (const m of motion) expect(m).toEqual({ ms: 180, props: ["transform"] });
      await settled(page);
      await expect(lifting(page)).toHaveCount(0);
      await expect(page.locator(`${READY} [data-xe-copy]`)).toHaveCount(0);
      expect(await styled(page)).toEqual([]);
      await expect(said(page)).toHaveText(`${name} dropped in place 1 of ${order.length}.`);
    });

    test(`${f}: the flowchart is carried with a line over a still page, by mouse and by keyboard; any other section slides`, async ({ page }) => {
      await page.setViewportSize(TALL);
      await open(page, f);
      const order = await pageOrder(page);
      expect(order).toContain("flow");
      const before = await drawn(page);
      const boxes = await layout(page);
      const from = await pickUp(page, "flow");
      await expect(lifting(page)).toHaveAttribute("data-xe-style", "line");
      const end = before[order[order.length - 1]!]!;
      const to = { x: end.x + end.w / 2, y: end.y + end.h + 30 };
      for (let i = 1; i <= 6; i++) {
        await page.mouse.move(from.x + ((to.x - from.x) * i) / 6, from.y + ((to.y - from.y) * i) / 6, { steps: 4 });
        await page.waitForTimeout(40);
        expect(await drawn(page), `a still page at step ${i}`).toEqual(before);
        expect(await layout(page)).toEqual(boxes);
      }
      await expect(page.locator(`${READY} [data-xe-line]`)).toBeVisible();
      await expect(page.locator(`${READY} [data-xe-landing]`)).toBeHidden();
      await expect(said(page)).toHaveText(`Flowchart would go to place ${order.length} of ${order.length}.`);
      await page.mouse.up();
      expect(await pageOrder(page)).toEqual([...order.filter((id) => id !== "flow"), "flow"]);
      await settled(page);

      // Any other section: the page makes room.
      const now = await pageOrder(page);
      const still = await drawn(page);
      const other = now[0]!;
      const start = await pickUp(page, other);
      await expect(lifting(page)).toHaveAttribute("data-xe-style", "slide");
      const flow = still.flow!;
      await page.mouse.move(flow.x + flow.w / 2, flow.y + flow.h + 30, { steps: 30 });
      expect(start.y).toBeLessThan(flow.y);
      await expect(page.locator(`${READY} [data-xe-landing]`)).toBeVisible();
      await expect(page.locator(`${READY} [data-xe-line]`)).toBeHidden();
      const slid = async () => {
        const mid = await drawn(page);
        return now.filter((id) => Math.abs(mid[id]!.y - still[id]!.y) > 0.5 || Math.abs(mid[id]!.x - still[id]!.x) > 0.5).length;
      };
      await expect.poll(slid).toBeGreaterThan(0);
      await page.mouse.up();
      expect((await pageOrder(page)).at(-1)).toBe(other);
      await settled(page);

      // From the keyboard the flowchart keeps its place and the line moves.
      await grip(page, "flow").focus();
      const rest = await layout(page);
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowUp");
      await expect(lifting(page)).toHaveAttribute("data-xe-style", "line");
      await expect(page.locator(`${READY} [data-xe-line]`)).toBeVisible();
      expect(await layout(page)).toEqual(rest);
      expect(await styled(page)).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(lifting(page)).toHaveCount(0);
    });

    test(`${f}: dropped into a pair, out of a pair, into the image grid and out of it, the stored order is the place shown`, async ({ page }) => {
      await page.setViewportSize(TALL);
      await open(page, f);
      const pair = firstPair(await rowsNow(page))!;
      expect(pair, "every sample has a pair").toBeTruthy();
      const left = ids(pair.left);
      const right = ids(pair.right);
      let order = await pageOrder(page);
      // Into the pair: a section from elsewhere carried to the gap between its two sides.
      const mover = [...order].reverse().find((id) => !left.includes(id) && !right.includes(id))!;
      let at = await client(page);
      const L = union(left.map((id) => at[id]!));
      const R = union(right.map((id) => at[id]!));
      await pickUp(page, mover);
      await page.mouse.move((L.x + L.w + R.x) / 2, R.y + Math.min(R.h, L.h) / 2, { steps: 20 });
      const into = order.filter((id) => id !== mover).indexOf(right[0]!);
      await expect.poll(() => place(page)).toBe(into);
      await expect(said(page)).toHaveText(`${await nameOf(page, mover)} would go to place ${into + 1} of ${order.length}.`);
      await page.mouse.up();
      expect(await pageOrder(page)).toEqual(orderWith(order, mover, into));
      await settled(page);
      // A drop is one undo entry: Undo puts the pair back.
      await page.keyboard.press("ControlOrMeta+z");
      expect(await pageOrder(page)).toEqual(order);

      // Out of a pair: its second side, carried to the foot of the page.
      const out = right[0]!;
      at = await client(page);
      const end = at[order[order.length - 1]!]!;
      await pickUp(page, out);
      await page.mouse.move(end.x + end.w / 2, end.y + end.h + 40, { steps: 20 });
      await expect.poll(() => place(page)).toBe(order.length - 1);
      await page.mouse.up();
      expect(await pageOrder(page)).toEqual(orderWith(order, out, order.length - 1));
      await settled(page);

      const tiles = grid(await rowsNow(page));
      if (!tiles) return;
      // Into the grid: between two tiles on one line.
      order = await pageOrder(page);
      at = await client(page);
      const ts = tiles.items.map((c) => c.item.id);
      const k = ts.findIndex((id, i) => i > 0 && Math.abs(at[id]!.y - at[ts[i - 1]!]!.y) < 1);
      const [a, b] = [ts[k - 1]!, ts[k]!];
      const visitor = order.find((id) => !ts.includes(id) && id !== "flow")!;
      await pickUp(page, visitor);
      await page.mouse.move((at[a]!.x + at[a]!.w + at[b]!.x) / 2, at[a]!.y + at[a]!.h / 2, { steps: 20 });
      const between = order.filter((id) => id !== visitor).indexOf(b);
      await expect.poll(() => place(page)).toBe(between);
      await page.mouse.up();
      expect(await pageOrder(page)).toEqual(orderWith(order, visitor, between));
      await settled(page);
      // And a tile out of it, to the foot of the page.
      order = await pageOrder(page);
      at = await client(page);
      const last = at[order[order.length - 1]!]!;
      await pickUp(page, a);
      await page.mouse.move(last.x + last.w / 2, last.y + last.h + 40, { steps: 20 });
      await expect.poll(() => place(page)).toBe(order.length - 1);
      await page.mouse.up();
      expect(await pageOrder(page)).toEqual(orderWith(order, a, order.length - 1));
    });

    test(`${f}: no flicker: resting on a boundary and trembling 2px either side 40 times never changes the place`, async ({ page }) => {
      await page.setViewportSize(TALL);
      await open(page, f);
      const order = await pageOrder(page);
      const rows = await rowsNow(page);
      const pair = firstPair(rows)!;
      const at = await client(page);
      const L = union(ids(pair.left).map((id) => at[id]!));
      const R = union(ids(pair.right).map((id) => at[id]!));
      const mover = order[order.length - 1]!;
      await pickUp(page, mover);
      // Every place, every change of it and every new transform a section is given, recorded in the page as each move comes.
      await recordPlaces(page);

      /** Walks the pointer a pixel at a time towards a point until the place changes, then rests there and trembles 2px either side, 40 times. */
      const restOnBoundary = async (from: Point, to: Point, where: string) => trembleOn(page, await walkToBoundary(page, from, to, where), where);

      const mid = L.y + Math.min(L.h, R.h) / 2;
      await restOnBoundary({ x: L.x + L.w * 0.55, y: mid }, { x: R.x + R.w * 0.45, y: mid }, "beside a pair, across its gap");
      // Down past the pair's foot, which is the foot of its taller side: in Event's sample the stack beside the flowchart is the
      // taller, and 30px under the flowchart is still beside the graph, in the pair's own row.
      await restOnBoundary({ x: L.x + L.w * 0.2, y: L.y + L.h * 0.3 }, { x: L.x + L.w * 0.2, y: Math.max(L.y + L.h, R.y + R.h) + 30 }, "down the side of a pair");
      // Beside a stack: at the height of a stacked part, across from the other side; and between two stacked parts.
      const stacked = rows.flatMap((r) => (r.row === "pair" ? [r.left, r.right].filter((c) => c.cell === "stack").map((c) => ({ stack: ids(c), other: ids(c === r.left ? r.right : r.left) })) : []));
      for (const { stack, other } of stacked) {
        const S = at[stack[stack.length - 1]!]!;
        const O = union(other.map((id) => at[id]!));
        const y = S.y + S.h / 2;
        if (y < O.y + O.h) await restOnBoundary({ x: O.x + O.w / 2, y }, { x: S.x + S.w / 2, y }, "beside a stack");
        if (stack.length > 1) {
          const [s1, s2] = [at[stack[0]!]!, at[stack[1]!]!];
          await restOnBoundary({ x: s1.x + s1.w / 2, y: s1.y + s1.h * 0.4 }, { x: s2.x + s2.w / 2, y: s2.y + s2.h * 0.6 }, "between two parts of a stack");
        }
      }
      const tiles = grid(rows);
      if (tiles) {
        const ts = tiles.items.map((c) => at[c.item.id]!);
        const k = ts.findIndex((t, i) => i > 0 && Math.abs(t.y - ts[i - 1]!.y) < 1);
        const [t1, t2] = [ts[k - 1]!, ts[k]!];
        // Event's grid is two pictures on one row, under the poster: no second row to rest between.
        const below = ts.find((t) => t.y > t1.y + t1.h);
        await restOnBoundary({ x: t1.x + t1.w * 0.3, y: t1.y + t1.h / 2 }, { x: t2.x + t2.w * 0.7, y: t1.y + t1.h / 2 }, "along a row of the grid");
        if (below) await restOnBoundary({ x: t1.x + t1.w / 2, y: t1.y + t1.h * 0.6 }, { x: below.x + below.w / 2, y: below.y + below.h * 0.4 }, "between two rows of the grid");
      }
      await page.keyboard.press("Escape");
      await expect(lifting(page)).toHaveCount(0);
      expect(await pageOrder(page)).toEqual(order);
    });

    test(`${f}: the keyboard moves a section across a pair${f === "gallery" ? " and into and out of the image grid" : ""}, each step read out`, async ({ page }) => {
      await open(page, f);
      let order = await pageOrder(page);
      const pair = firstPair(await rowsNow(page))!;
      const inPair = [...ids(pair.left), ...ids(pair.right)];
      const after = order.indexOf(inPair[inPair.length - 1]!) + 1;
      const mover = order[after]!;
      let name = await nameOf(page, mover);
      const g = grip(page, mover);
      await g.focus();
      await expect(g).toHaveAccessibleDescription(/press Space or Enter, use the arrow keys/);
      const before = await layout(page);
      await page.keyboard.press("Space");
      await expect(said(page)).toHaveText(`Picked up ${lowerFirst(name)}, place ${after + 1} of ${order.length}.`);
      await expect(lifting(page)).toHaveAttribute("data-xe-drag", "keys");
      expect(await layout(page)).toEqual(before);
      for (let i = 1; i <= inPair.length; i++) {
        await page.keyboard.press("ArrowUp");
        await expect(said(page)).toHaveText(`${name} would go to place ${after + 1 - i} of ${order.length}.`);
      }
      // Still nothing has changed its layout box: the page has slid, or a line has been drawn.
      expect(await layout(page)).toEqual(before);
      await page.keyboard.press("Space");
      const to = after - inPair.length;
      await expect(said(page)).toHaveText(`${name} dropped in place ${to + 1} of ${order.length}.`);
      expect(await pageOrder(page)).toEqual(orderWith(order, mover, to));
      await expect(grip(page, mover)).toBeFocused();
      // Into the pair, and Escape puts it back. (Its name may have changed with its place: the key figure is the first figure.)
      order = await pageOrder(page);
      name = await nameOf(page, mover);
      await page.keyboard.press("Enter");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await expect(said(page)).toHaveText(`${name} would go to place ${to + 3} of ${order.length}.`);
      await page.keyboard.press("Escape");
      await expect(said(page)).toHaveText(`Moving ${lowerFirst(name)} cancelled. It's back where it was.`);
      expect(await pageOrder(page)).toEqual(order);
      await expect(lifting(page)).toHaveCount(0);
      // Space, down, up, Space: dropped where it was.
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("Space");
      await expect(said(page)).toHaveText(`${name} dropped where it was.`);

      const tiles = grid(await rowsNow(page));
      if (!tiles) return;
      // A link goes into the run of pictures, splitting it, and out at the far side.
      order = await pageOrder(page);
      const grids = async () => (await rowsNow(page)).filter((r) => r.row === "group" && r.of === "grid").length;
      const runs = await grids();
      const ts = tiles.items.map((c) => c.item.id);
      const link = order.find((id) => id.startsWith("link-"))!;
      const from = order.indexOf(link);
      const into = order.indexOf(ts[2]!) - (order.indexOf(ts[2]!) > from ? 1 : 0);
      await grip(page, link).focus();
      await page.keyboard.press("Space");
      for (let p = from; p !== into; p += into < from ? -1 : 1) await page.keyboard.press(into < from ? "ArrowUp" : "ArrowDown");
      await page.keyboard.press("Space");
      expect(await pageOrder(page)).toEqual(orderWith(order, link, into));
      expect(await grids(), "the run of pictures is split in two").toBe(runs + 1);
      await expect(grip(page, link)).toBeFocused();
      order = await pageOrder(page);
      await page.keyboard.press("Space");
      for (let p = order.indexOf(link); p < order.length - 1; p++) await page.keyboard.press("ArrowDown");
      await expect(said(page)).toHaveText(new RegExp(`would go to place ${order.length} of ${order.length}`));
      await page.keyboard.press("Space");
      expect(await pageOrder(page)).toEqual(orderWith(order, link, order.length - 1));
      expect(await grids()).toBe(runs);
      // The ends stop.
      await grip(page, order[0]!).focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowUp");
      await expect(said(page)).toHaveText(`Picked up ${lowerFirst(await nameOf(page, order[0]!))}, place 1 of ${order.length}.`);
      await page.keyboard.press("Escape");
    });
  }

  test("move up and move down do the same a place at a time, with the motion, and keep the focus", async ({ page }) => {
    await open(page, "case-study");
    const order = await pageOrder(page);
    const id = order[order.length - 1]!;
    await frame(page, id).hover();
    const up = frame(page, id).locator('[data-tool="up"]');
    await up.focus();
    await recordMotion(page);
    await page.keyboard.press("Enter");
    expect(await pageOrder(page)).toEqual(orderWith(order, id, order.length - 2));
    const moved = await frameMotion(page);
    expect(moved.length).toBeGreaterThan(0);
    for (const m of moved) expect(m).toEqual({ ms: 180, props: ["transform"] });
    await expect(said(page)).toHaveText(`${await nameOf(page, id)} moved up, to place ${order.length - 1} of ${order.length}.`);
    await expect(frame(page, id).locator('[data-tool="up"]')).toBeFocused();
    for (let i = 2; i < order.length; i++) await page.keyboard.press("Enter");
    expect((await pageOrder(page))[0]).toBe(id);
    // At the top, move up is off and the focus goes to move down.
    await expect(frame(page, id).locator('[data-tool="up"]')).toBeDisabled();
    await expect(frame(page, id).locator('[data-tool="down"]')).toBeFocused();
  });
});

/* ------------------------------------------------------------------------------------------------
 * The page scrolling itself, reduced motion, the look's colours, axe
 * ---------------------------------------------------------------------------------------------- */

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
const atFoot = (page: Page) => page.evaluate(() => Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1);
const pageHeight = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight);

/** A colour as the look draws it: `value` (a CSS colour, e.g. var(--xp-link)) resolved inside the exhbt's page. */
const lookColour = (page: Page, value: string) =>
  page.evaluate((v) => {
    const probe = document.createElement("span");
    probe.style.color = v;
    document.querySelector(`[data-editor="page"] article`)!.appendChild(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  }, value);

/** WCAG contrast between two rgb() colours. */
function contrast(a: string, b: string): number {
  const lum = (c: string) => {
    const [r, g, bl] = c
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map((n) => {
        const v = Number(n) / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
}

/* ------------------------------------------------------------------------------------------------
 * Release 4, brief Q: the rows the four new layouts bring. Each test carries a section to a place
 * beside one of them, rests on the boundary there trembling 2px either side 40 times (the place
 * and every section's transform must not change), then drops the section where the place was
 * shown: the stored order is that place. A block of its own, so nothing above it is touched.
 * ---------------------------------------------------------------------------------------------- */

test.describe("release 4's new rows: no flicker on a boundary, and a drop lands where the place said", () => {
  test.skip(({ isMobile }) => isMobile, "a mouse's checks; the touch checks are below");

  /** Counts every change of place, and every time a section is given a new transform, from now on. */
  const arm = (page: Page) =>
    page.evaluate((sel) => {
      const w = window as unknown as { __places: number; __slides: number };
      w.__places = 0;
      w.__slides = 0;
      const main = document.querySelector<HTMLElement>("[data-xe-drag]")!;
      new MutationObserver(() => (w.__places += 1)).observe(main, { attributes: true, attributeFilter: ["data-xe-place"] });
      const slides = new MutationObserver((list) => (w.__slides += list.length));
      document.querySelectorAll(sel).forEach((el) => slides.observe(el, { attributes: true, attributeFilter: ["style"] }));
    }, FRAMES);
  const seenCounts = (page: Page) => page.evaluate(() => ({ places: (window as unknown as { __places: number }).__places, slides: (window as unknown as { __slides: number }).__slides }));

  /**
   * Walks the pointer a pixel at a time from one point towards another until the place changes, rests there and
   * trembles 2px either side 40 times, and checks that neither the place nor any section's transform moved. Leaves
   * the pointer on the boundary, the button still down; returns the place it crossed to.
   */
  async function rest(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, where: string): Promise<number> {
    await page.mouse.move(from.x, from.y, { steps: 10 });
    const start = await place(page);
    const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y));
    let p = from;
    for (let i = 1; i <= n && (await place(page)) === start; i++) {
      p = { x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n };
      await page.mouse.move(p.x, p.y);
    }
    expect(await place(page), `${where}: the pointer crossed a boundary`).not.toBe(start);
    const crossed = (await place(page))!;
    const ux = (to.x - from.x) / n;
    const uy = (to.y - from.y) / n;
    await page.waitForTimeout(250);
    const before = await seenCounts(page);
    for (let i = 0; i < 40; i++) {
      const d = i % 2 ? 2 : -2;
      await page.mouse.move(p.x + ux * d, p.y + uy * d);
    }
    await page.mouse.move(p.x, p.y);
    await page.waitForTimeout(400);
    expect(await seenCounts(page), where).toEqual(before);
    expect(await place(page), where).toBe(crossed);
    return crossed;
  }

  /** Drops where the pointer is, and checks the stored order is the place that was shown. */
  async function dropAt(page: Page, order: string[], mover: string, shown: number, where: string) {
    await expect(said(page)).toContainText(`would go to place ${shown + 1} of ${order.length}`);
    await page.mouse.up();
    expect(await pageOrder(page), `${where}: the stored order is the place shown`).toEqual(orderWith(order, mover, shown));
    await expect(lifting(page)).toHaveCount(0);
  }

  /** The section of a kind, by its kind and (for images) its stage. */
  const pick = (doc: ExhbtDoc, test: (s: Section) => boolean) => doc.sections.filter(test).map((s) => s.id);

  test("Before and after: beside an image marked Before, at the place where an image marked After would form the pair", async ({ page }) => {
    await page.setViewportSize(TALL);
    // The sample's four pictures are two pairs (Before, After, Before, After). Any run of pictures that does not open with a
    // Before then an After is one plain grid (lib/exhbt/layouts.ts, rowsFor: "before-after", then "group" of "images"), so a Before
    // is alone only with something that is not a picture after it. So the page is arranged (it has the flowchart's marker): the
    // first Before, then the flowchart, then the second pair, the rest, and the first After last of all, alone too. Carrying that
    // After to straight after the lone Before is the place where the two would form a pair.
    const base = sampleDoc("before-after");
    const byId = (id: string) => base.sections.find((s) => s.id === id)!;
    const [lone, mover] = ["image-1", "image-2"];
    expect([byId(lone), byId(mover)].map((s) => (s.kind === "image" ? s.stage : null)), "the sample's first two pictures are a Before and an After").toEqual(["before", "after"]);
    expect(base.sections.some((s) => s.kind === "flow"), "the sample has no marker of its own").toBe(false);
    const others = base.sections.filter((s) => s.kind !== "image");
    const doc: ExhbtDoc = { ...base, sections: [byId(lone), { id: "flow", kind: "flow" }, byId("image-3"), byId("image-4"), ...others, byId(mover)] };
    await openDoc(page, freshName("flickba"), doc);
    await waitLive(page);
    await settle(page);
    const order = await pageOrder(page);
    expect([order[0], order[order.length - 1]], "the lone Before first, the lone After last").toEqual([lone, mover]);
    const rowIds = (r: Row) => (r.row === "group" ? r.items.map((c) => c.item.id) : r.row === "one" ? ids(r.cell) : [...ids(r.left), ...ids(r.right)]);
    expect((await rowsNow(page)).map(rowIds).find((r) => r.includes(lone)), "the Before is on a row of its own").toEqual([lone]);
    await pickUp(page, mover);
    await arm(page);
    // Measured after the pick-up: picking up scrolls to the carried section, and nothing slides until the place changes.
    const at = await client(page);
    const B = at[lone]!;
    // Down the Before: across its middle is the boundary between the place before it and the place after it, where After joins it.
    const x = B.x + B.w / 2;
    const shown = await rest(page, { x, y: B.y + B.h * 0.2 }, { x, y: B.y + B.h * 0.85 }, "down the lone Before");
    expect(shown, "the place straight after the Before").toBe(order.filter((id) => id !== mover).indexOf(lone) + 1);
    await dropAt(page, order, mover, shown, "dropped after the lone Before");
    // And it did form the pair: the Before then the After, one row.
    const pair = (await rowsNow(page)).find((r) => r.row === "group" && r.of === "before-after" && r.items.some((c) => c.item.id === lone));
    expect(pair && pair.row === "group" ? pair.items.map((c) => c.item.id) : null, "the two form a Before and after pair").toEqual([lone, mover]);
  });

  test("Before and after: across the gap between a Before and its After, and out again", async ({ page }) => {
    await page.setViewportSize(TALL);
    await open(page, "before-after");
    const order = await pageOrder(page);
    const rows = await rowsNow(page);
    const pair = rows.find((r): r is Extract<Row, { row: "group" }> => r.row === "group" && r.of === "before-after" && r.items.length === 2)!;
    expect(pair, "the sample has a Before and after pair").toBeTruthy();
    const [b, a] = pair.items.map((c) => c.item.id) as [string, string];
    const mover = order[order.length - 1]!;
    await pickUp(page, mover);
    await arm(page);
    const at = await client(page);
    const B = at[b]!;
    const A = at[a]!;
    const y = B.y + B.h / 2;
    // The plan gives each tile's half nearer a gap to that gap (components/exhbt-editor/drag/plan.ts, anchorFor: "in a group"), so
    // from the Before's right half to the After's left half is one place, the gap between them. The boundaries are the tiles'
    // middles: the Before's, where "before the Before" gives way to "between", and the After's, where "between" gives way to "after the After".
    const between = order.filter((id) => id !== mover).indexOf(a);
    expect(await rest(page, { x: B.x + B.w * 0.2, y }, { x: B.x + B.w * 0.8, y }, "across the Before's middle, left to right"), "into the gap from the Before").toBe(between);
    expect(await rest(page, { x: A.x + A.w * 0.8, y }, { x: A.x + A.w * 0.2, y }, "across the After's middle, right to left"), "into the gap from the After").toBe(between);
    // Dropped in the gap: the stored order is the place shown, between the Before and its After.
    await dropAt(page, order, mover, between, "dropped between the Before and its After");
  });

  /** Build's sample: its row of buttons, the section straight above it, and a picture to carry that is on neither. */
  async function buildRow(page: Page) {
    await page.setViewportSize(TALL);
    await open(page, "build");
    const order = await pageOrder(page);
    const buttons = (await rowsNow(page)).find((r): r is Extract<Row, { row: "group" }> => r.row === "group" && r.of === "buttons")!;
    expect(buttons && buttons.items.length, "Build's sample has a row of buttons").toBeGreaterThan(1);
    const bs = buttons.items.map((c) => c.item.id);
    const above = order[order.indexOf(bs[0]!) - 1]!;
    const doc = await docNow(page);
    const mover = pick(doc, (s) => s.kind === "image")[1]!;
    expect(mover, "a second picture to carry").toBeTruthy();
    expect(bs.includes(mover) || mover === above, "the carried section is not on the row or straight above it").toBe(false);
    return { order, bs, above, mover, at: await client(page) };
  }

  test("Build: along the row of link buttons", async ({ page }) => {
    const { order, bs, mover, at } = await buildRow(page);
    const [b1, b2] = [at[bs[0]!]!, at[bs[1]!]!];
    await pickUp(page, mover);
    await arm(page);
    const along = await rest(page, { x: b1.x + b1.w * 0.3, y: b1.y + b1.h / 2 }, { x: b2.x + b2.w * 0.7, y: b1.y + b1.h / 2 }, "along the row of buttons");
    await dropAt(page, order, mover, along, "dropped between two buttons");
  });

  test("Build: between the row of link buttons and the section above it", async ({ page }) => {
    const { order, bs, above, mover, at } = await buildRow(page);
    const row = union(bs.map((id) => at[id]!));
    const U = at[above]!;
    await pickUp(page, mover);
    await arm(page);
    const x = row.x + row.w * 0.3;
    await rest(page, { x, y: U.y + U.h * 0.5 }, { x, y: row.y + row.h * 0.6 }, "from the section above down to the row of buttons");
    await rest(page, { x, y: row.y + row.h * 0.6 }, { x, y: U.y + U.h * 0.5 }, "from the row of buttons up to the section above");
    await page.mouse.move(x, row.y + row.h * 0.6, { steps: 20 });
    await dropAt(page, order, mover, (await place(page))!, "dropped by the buttons");
  });

  test("Essay: beside the key points and the pull quote, on each side", async ({ page }) => {
    await page.setViewportSize(TALL);
    await open(page, "essay");
    const order = await pageOrder(page);
    const rows = await rowsNow(page);
    const pair = firstPair(rows)!;
    expect(pair, "Essay's sample has the key points beside the pull quote").toBeTruthy();
    const at = await client(page);
    const L = union(ids(pair.left).map((id) => at[id]!));
    const R = union(ids(pair.right).map((id) => at[id]!));
    const mover = order[order.length - 1]!;
    const foot = Math.max(L.y + L.h, R.y + R.h) + 30;
    await pickUp(page, mover);
    await arm(page);
    const mid = L.y + Math.min(L.h, R.h) / 2;
    // The gap, each way.
    await rest(page, { x: L.x + L.w * 0.55, y: mid }, { x: R.x + R.w * 0.45, y: mid }, "across the pair, key points to pull quote");
    await rest(page, { x: R.x + R.w * 0.45, y: mid }, { x: L.x + L.w * 0.55, y: mid }, "across the pair, pull quote to key points");
    // Down each side to the pair's foot: the key points' side, and the pull quote's.
    await rest(page, { x: L.x + L.w * 0.2, y: L.y + L.h * 0.3 }, { x: L.x + L.w * 0.2, y: foot }, "down the key points' side");
    // The pull quote's side has no boundary to rest on: its outer edge is the end of the pair's row, which is the place after the
    // pair all the way down (plan.ts, anchorFor: "the end of a row that holds things side by side"). So the place there is one place,
    // the same at the top of the pull quote and below the pair, and a drop there is that place.
    const after = order.indexOf(ids(pair.right)[ids(pair.right).length - 1]!) + 1;
    await page.mouse.move(R.x + R.w * 0.8, R.y + R.h * 0.3, { steps: 10 });
    expect(await place(page), "beside the pull quote's outer half").toBe(after);
    await page.mouse.move(R.x + R.w * 0.8, foot, { steps: 10 });
    expect(await place(page), "under the pull quote").toBe(after);
    await dropAt(page, order, mover, after, "dropped at the end of the pair's row");
  });

  test("Event: along the image grid, and between it and the poster row above it", async ({ page }) => {
    await page.setViewportSize(TALL);
    await open(page, "event");
    const order = await pageOrder(page);
    const rows = await rowsNow(page);
    const tiles = grid(rows)!;
    expect(tiles, "Event's sample has a grid of pictures").toBeTruthy();
    const ts = tiles.items.map((c) => c.item.id);
    const mover = order[order.length - 1]!;
    await pickUp(page, mover);
    await arm(page);
    const at = await client(page);
    const [t1, t2] = [at[ts[0]!]!, at[ts[1]!]!];
    const pair = firstPair(rows)!;
    const P = union([...ids(pair.left), ...ids(pair.right)].map((id) => at[id]!));
    const y = t1.y + t1.h / 2;
    const along = await rest(page, { x: t1.x + t1.w * 0.3, y }, { x: t2.x + t2.w * 0.7, y }, "along the grid, left to right");
    await rest(page, { x: t2.x + t2.w * 0.7, y }, { x: t1.x + t1.w * 0.3, y }, "along the grid, right to left");
    // From the grid up into the row above it (the lower part of that row is already the place before the grid, so the walk starts below).
    await rest(page, { x: t1.x + t1.w / 2, y: t1.y + t1.h * 0.5 }, { x: t1.x + t1.w / 2, y: P.y + P.h * 0.1 }, "from the grid up into the stacked row above it");
    // Back to the gap in the grid, and drop: the stored order is the place shown.
    await page.mouse.move((t1.x + t1.w + t2.x) / 2, y, { steps: 20 });
    await expect.poll(() => place(page)).toBe(along);
    await dropAt(page, order, mover, along, "dropped between the two pictures of the grid");
  });
});

test.describe("while carrying", () => {
  test.skip(({ isMobile }) => isMobile, "the touch checks are below");

  test("the page scrolls itself with the pointer still near the bottom edge and near the top edge, and stops at its ends", async ({ page }) => {
    await open(page, "gallery");
    const order = await pageOrder(page);
    const height = await pageHeight(page);
    const view = page.viewportSize()!;
    await pickUp(page, order[0]!);
    await page.mouse.move(view.width / 2, view.height - 12, { steps: 12 });
    const p0 = await place(page);
    await expect.poll(() => scrollY(page), { timeout: 10_000 }).toBeGreaterThan(300);
    await expect.poll(() => atFoot(page), { timeout: 30_000 }).toBe(true);
    // It stops at its end: the carried copy never makes the page longer.
    await page.waitForTimeout(500);
    expect(await pageHeight(page)).toBe(height);
    // The place keeps up with the page moving under a still pointer.
    expect(await place(page)).not.toBe(p0);
    // Near the top edge it scrolls back, and stops at the top.
    await page.mouse.move(view.width / 2, 70, { steps: 12 });
    // On WebKit the page once stayed at its foot here (24 Nov): a failure says whether the section was still carried, and where to.
    const stuck = async (e: Error) => {
      throw new Error(`${e.message}\nStill carried: ${await lifting(page).count()}; its place: ${await place(page)}; scrollY: ${await scrollY(page)}.`);
    };
    await expect.poll(() => scrollY(page), { timeout: 30_000 }).toBe(0).catch(stuck);
    await page.mouse.up();
    await expect(lifting(page)).toHaveCount(0);
  });

  test("with reduced motion nothing animates, during or after a drag, from the keyboard or from the move buttons", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(TALL);
    await open(page, "case-study");
    const motion = () => page.evaluate((root) => document.getAnimations().filter((a) => ((a.effect as KeyframeEffect).target as Element | null)?.closest(root)).length, READY);
    const order = await pageOrder(page);
    const before = await client(page);
    const last = order[order.length - 1]!;
    await pickUp(page, last);
    const target = before[order[1]!]!;
    await page.mouse.move(target.x + target.w / 2, target.y - 12, { steps: 10 });
    await expect.poll(() => place(page)).toBe(1);
    expect(await page.locator(FRAMES).evaluateAll((els) => els.map((e) => getComputedStyle(e).transitionDuration))).toEqual(order.map(() => "0s"));
    expect(await motion()).toBe(0);
    await page.mouse.up();
    expect(await motion()).toBe(0);
    expect(await pageOrder(page)).toEqual(orderWith(order, last, 1));
    // Dropped straight into its place.
    const after = await client(page);
    expect(Math.abs(after[last]!.y - before[order[1]!]!.y)).toBeLessThan(1);
    await grip(page, last).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    expect(await motion()).toBe(0);
    await page.keyboard.press("Space");
    expect(await motion()).toBe(0);
    await frame(page, last).hover();
    await frame(page, last).locator('[data-tool="down"]').click();
    expect(await motion()).toBe(0);
  });

  // One test per look (all eight), so a busy machine can't run one test out of time.
  for (const theme of PORTFOLIO_THEMES) {
    test(`in the ${theme.name || theme.id} look, the frame, the line, the room made and the lifted copy take the look's colours and pass contrast`, async ({ page }) => {
      await page.setViewportSize(TALL);
      await open(page, "case-study", theme.id);
      const link = await lookColour(page, "var(--xp-link)");
      const ground = await page.locator(`${READY} article`).evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(contrast(link, ground), `${theme.id}: the link colour on the ground`).toBeGreaterThanOrEqual(3);
      if (theme.id === "exhbt") expect(link).toBe("rgb(0, 117, 93)");
      // The frame, while the focus is in the section.
      await grip(page, "findings").focus();
      expect(await frame(page, "findings").evaluate((el) => getComputedStyle(el).outlineColor), theme.id).toBe(link);
      // Lifted from the keyboard, the section itself is the card: the ground, an outline in the link colour, and
      // Astryx's high shadow (--shadow-high).
      await page.keyboard.press("Space");
      const card = await frame(page, "findings").evaluate((el) => {
        const s = getComputedStyle(el, "::before");
        return { bg: s.backgroundColor, outline: s.outlineColor, width: s.outlineWidth };
      });
      expect(card, theme.id).toEqual({ bg: ground, outline: link, width: "2px" });
      await expectHighShadow(frame(page, "findings"), "::before");
      await page.keyboard.press("Escape");
      // The flowchart's line.
      await grip(page, "flow").focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowDown");
      expect(await page.locator(`${READY} [data-xe-line]`).evaluate((el) => getComputedStyle(el).backgroundColor), theme.id).toBe(link);
      await page.keyboard.press("Escape");
      if (theme.id !== "exhbt" && theme.id !== "night") return;
      // With a mouse: the copy's card and the dashed room made.
      const at = await client(page);
      await pickUp(page, "findings");
      const copy = await page.locator(`${READY} [data-xe-copy] .xe-card`).evaluate((el) => {
        const s = getComputedStyle(el);
        return { bg: s.backgroundColor, outline: s.outlineColor, width: s.outlineWidth };
      });
      expect(copy, theme.id).toEqual({ bg: ground, outline: link, width: "2px" });
      await expectHighShadow(page.locator(`${READY} [data-xe-copy] .xe-card`));
      const end = at[(await pageOrder(page)).at(-1)!]!;
      await page.mouse.move(end.x + end.w / 2, end.y + end.h + 30, { steps: 10 });
      expect(await page.locator(`${READY} [data-xe-landing]`).evaluate((el) => getComputedStyle(el).borderTopColor), theme.id).toBe(link);
      await page.keyboard.press("Escape");
      await page.mouse.up();
    });
  }

  for (const f of offered()) {
    test(`${f}: axe finds nothing with a section lifted`, async ({ page }) => {
      await open(page, f);
      const order = await pageOrder(page);
      await grip(page, order[1]!).focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowDown");
      await expect(lifting(page)).toHaveAttribute("data-xe-drag", "keys");
      await axe(page, `${f} lifted`);
      await page.keyboard.press("Escape");
    });
  }
});

/* ------------------------------------------------------------------------------------------------
 * The "+" between sections
 * ---------------------------------------------------------------------------------------------- */

/** What a menu or the tray offers: each kind, and whether it can be added. */
const kindsIn = (page: Page, sel: string) =>
  page.locator(sel).evaluateAll((els) => els.map((b) => `${b.getAttribute("data-block")}${(b as HTMLButtonElement).disabled || b.getAttribute("aria-disabled") === "true" ? " (full)" : ""}`));
const expectedKinds = (doc: ExhbtDoc) => blockOptions(doc).map((o) => `${o.kind}${o.full ? " (full)" : ""}`);
const wordsLeftText = (doc: ExhbtDoc) => `${LIMITS.totalWords - wordCount(doc)} words left of ${LIMITS.totalWords}.`;
const MENU = `${READY} [data-xe-menu]`;

/** A case study with every kind the layout holds at its cap. */
function fullCaseStudy(): ExhbtDoc {
  const sections: Section[] = [...openBankingDoc.sections];
  const f = "case-study" as const;
  for (const kind of FORMAT_RULES[f].kinds) {
    while (roomFor(sections, kind, f) > 0) sections.push(kind === "image" ? { ...newImageSection("x", sections, { w: 1200, h: 800 }), alt: "A picture" } : newSection(kind, sections));
  }
  return { ...openBankingDoc, format: "case-study", sections };
}

test.describe("the + between sections", () => {
  test.skip(({ isMobile }) => isMobile, "desktop");

  for (const f of offered()) {
    test(`${f}: each + has its own name; the menu offers every kind the layout holds, with the real caps and reasons; nothing moves when it opens`, async ({ page }) => {
      await open(page, f);
      const doc = await docNow(page);
      const rows = rowsFor(pageItems(doc), formatOf(doc));
      const first = (r: Row) => (r.row === "one" ? ids(r.cell)[0]! : r.row === "pair" ? ids(r.left)[0]! : r.items[0]!.item.id);
      const names = await page.locator(`${READY} .xe-plus`).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
      expect(names).toEqual([...rows.map((r) => `Add a section before ${labelOf(doc, first(r))}`), "Add a section"]);
      expect(new Set(names).size).toBe(names.length);
      const before = await drawn(page);
      const end = page.locator(`${READY} #add-section`);
      await expect(page.locator(`${READY} [data-path="sections"] button`)).toHaveId("add-section");
      await end.click();
      await expect(page.locator(MENU)).toBeVisible();
      expect(await drawn(page)).toEqual(before);
      expect(await kindsIn(page, `${MENU} .xe-plus-item`)).toEqual(expectedKinds(doc));
      for (const o of blockOptions(doc)) {
        const item = page.locator(`${MENU} [data-block="${o.kind}"]`);
        await expect(item).toContainText(o.name);
        if (o.full) await expect(item).toHaveAccessibleDescription(o.full);
      }
      await expect(page.locator(`${MENU} [data-testid="words-left"]`)).toHaveText(wordsLeftText(doc));
      await page.keyboard.press("Escape");
      await expect(page.locator(MENU)).toHaveCount(0);
      await expect(end).toBeFocused();
    });

    test(`${f}: a new block lands where its + was, with the cursor in it`, async ({ page }) => {
      await open(page, f);
      // The kinds whose new block takes the cursor. Build's, Before and after's and Event's samples hold a quote, a "What I'd
      // do next" and every link they may: the quote is taken out first, so there is room for one.
      const typed = (o: { kind: string; full?: string }) => !o.full && ["quote", "reflection", "link", "pullquote"].includes(o.kind);
      if (!blockOptions(await docNow(page)).some(typed)) {
        await page.evaluate((id) => window.__exhbtEditor!.remove(id), (await docNow(page)).sections.find((s) => s.kind === "quote")!.id);
        await settle(page);
      }
      const order = await pageOrder(page);
      const doc = await docNow(page);
      const kind = blockOptions(doc).find(typed)!;
      const starts = await page.locator(`${READY} .xe-insert:not([data-end])`).evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-at"))));
      const at = starts[Math.floor(starts.length / 2)]!;
      await page.locator(`${READY} .xe-insert[data-at="${at}"] .xe-plus`).click();
      await page.locator(`${MENU} [data-block="${kind.kind}"]`).click();
      const now = await pageOrder(page);
      expect(now.length).toBe(order.length + 1);
      const added = now[at]!;
      expect(now.filter((id) => id !== added)).toEqual(order);
      await expect(said(page)).toHaveText(`${kind.name} added, place ${at + 1} of ${now.length}.`);
      await expect.poll(() => page.evaluate((id) => Boolean(document.activeElement?.closest(`[data-section-id="${id}"]`)), added)).toBe(true);
    });
  }

  test("the same words said twice are announced twice: the live region is emptied and set again", async ({ page }) => {
    await open(page, "case-study");
    const region = said(page);
    await expect(region).toHaveCount(1);
    await region.evaluate((el) => {
      const seen: string[] = [];
      (window as unknown as { __said: string[] }).__said = seen;
      new MutationObserver(() => el.textContent && seen.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
    });
    const words = "There is no room for it.";
    await page.evaluate((w) => window.__exhbtUi!.say(w), words);
    await expect(region).toHaveText(words);
    await page.evaluate((w) => window.__exhbtUi!.say(w), words);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __said: string[] }).__said.length)).toBe(2);
    await expect(region).toHaveText(words);
  });

  test("closing the figures sheet of a graph just added puts the focus on that graph's Edit figures, from the keyboard too", async ({ page }) => {
    await open(page, "case-study");
    const before = await docNow(page);
    await page.locator(`${READY} #add-section`).focus();
    await page.keyboard.press("Enter");
    await page.locator(`${MENU} [data-block="graph"]`).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    const doc = await docNow(page);
    const added = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.closest("[data-section-id]")?.getAttribute("data-section-id") ?? null);
    expect(doc.sections.some((x) => x.id === added && x.kind === "graph")).toBe(true);
    expect(before.sections.some((x) => x.id === added)).toBe(false);
    await expect(page.locator(":focus")).toHaveAccessibleName(/^Edit figures/);
  });

  test("a new graph opens its figures sheet; on a full case study the + says so, and Things to fix opens it", async ({ page }) => {
    await open(page, "case-study");
    await page.locator(`${READY} #add-section`).click();
    await page.locator(`${MENU} [data-block="graph"]`).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    await openDoc(page, freshName("dragfull"), fullCaseStudy());
    const doc = await docNow(page);
    expect(blockOptions(doc).every((o) => o.full)).toBe(true);
    await page.locator(`${READY} #add-section`).click();
    await expect(page.locator(`${MENU} .xe-plus-full`)).toHaveText("This case study is full. Remove a section to add another, or try another layout.");
    expect(await kindsIn(page, `${MENU} .xe-plus-item`)).toEqual(expectedKinds(doc));
    // "Things to fix" landing on the end + opens its menu.
    await page.keyboard.press("Escape");
    await expect(page.locator(MENU)).toHaveCount(0);
    await page.evaluate(() => window.__exhbtUi!.jumpTo("sections"));
    await expect(page.locator(MENU)).toBeVisible();
    // The path is on the "+" alone, so the jump's anchor is one button, with the menu open beside it.
    await expect(page.locator(`${READY} [data-path="sections"] button`)).toBeFocused();
  });

  test("a new link opens its Web address popover with the cursor in it", async ({ page }) => {
    // Research holds three links, and its sample has room for another.
    await open(page, "research");
    expect(blockOptions(await docNow(page)).find((o) => o.kind === "link")?.full).toBeUndefined();
    await page.locator(`${READY} #add-section`).click();
    await page.locator(`${MENU} [data-block="link"]`).click();
    const n = (await docNow(page)).sections.map((s) => s.kind).lastIndexOf("link");
    // board.add jumps to the new link's href: the jump opens its popover (J's LinkExtras) and puts the cursor in the field.
    const input = page.locator(`${READY} [data-path="sections.${n}.href"]`);
    await expect(input).toBeFocused();
    expect(await input.evaluate((el) => el.closest("[popover]")!.matches(":popover-open"))).toBe(true);
    await page.keyboard.type("https://example.com/the-paper");
    await expect.poll(async () => ((await docNow(page)).sections[n] as { href?: string }).href).toBe("https://example.com/the-paper");
  });

  test("on a gallery with the flowchart off, Flowchart from the + before the last section goes back there", async ({ page }) => {
    await page.setViewportSize(TALL);
    await open(page, "gallery");
    await frame(page, "flow").hover();
    await frame(page, "flow").locator('[data-tool="remove"]').click();
    const order = await pageOrder(page);
    expect(order).not.toContain("flow");
    const starts = await page.locator(`${READY} .xe-insert:not([data-end])`).evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-at"))));
    const at = starts[starts.length - 1]!;
    const plus = page.locator(`${READY} .xe-insert[data-at="${at}"] .xe-plus`);
    await expect(plus).toHaveAccessibleName(`Add a section before ${await nameOf(page, order[at]!)}`);
    await plus.click();
    await page.locator(`${MENU} [data-block="flow"]`).click();
    expect(await pageOrder(page)).toEqual(orderWith(order, "flow", at));
    // The stored marker is there, not at the flowchart's usual place.
    const doc = await docNow(page);
    const marker = doc.sections.findIndex((s) => s.kind === "flow");
    expect(doc.sections[marker + 1]!.id).toBe(order[at]);
    expect(doc.flowOff).toBeUndefined();
  });

  // At rest the "+" is quiet but whole: drawn at full strength in a quieter colour of the look, its plus at least 3:1 on its own
  // ground (WCAG 1.4.11; the review's accessibility-4). One test per look, each in every colourway.
  for (const look of PORTFOLIO_THEMES) {
    test(`at rest in the ${look.name || look.id} look, every colourway: the + is at full strength and its plus is at least 3:1`, async ({ page }) => {
      for (const theme of ALL_THEMES.filter((t) => t.id === look.id || t.id.startsWith(`${look.id}-`))) {
        await openTiming(page, "case-study", { look: theme.id });
        await page.mouse.move(0, 0);
        const rest = await page.locator(`${READY} .xe-insert[data-at="1"] .xe-plus`).evaluate((el) => {
          // Any colour the browser computes (rgb(), color(srgb …), with alpha) as rgb() on what is behind it.
          const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
          const rgba = (c: string) => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = c;
            ctx.fillRect(0, 0, 1, 1);
            const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
            return [r!, g!, b!, a! / 255] as const;
          };
          const over = (top: readonly [number, number, number, number], under: readonly [number, number, number, number]) => [0, 1, 2].map((i) => Math.round(top[i]! * top[3] + under[i]! * (1 - top[3]))).concat(1) as unknown as readonly [number, number, number, number];
          let ground = rgba("#fff");
          const chain: Element[] = [];
          for (let n: Element | null = el.parentElement; n; n = n.parentElement) chain.unshift(n);
          for (const n of chain) ground = over(rgba(getComputedStyle(n).backgroundColor), ground);
          const fill = over(rgba(getComputedStyle(el).backgroundColor), ground);
          const plus = over(rgba(getComputedStyle(el).color), fill);
          let opacity = 1;
          for (let n: Element | null = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity);
          const css = (c: readonly number[]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
          return { opacity, plus: css(plus), fill: css(fill) };
        });
        expect(rest.opacity, theme.id).toBe(1);
        expect(contrast(rest.plus, rest.fill), `${theme.id}: the plus ${rest.plus} on ${rest.fill}`).toBeGreaterThanOrEqual(3);
      }
    });
  }

  test("with a mouse, at any width, a + whose gap can't hold the full one takes the small place in the top 32px of its gap, and no + covers words or a control", async ({ page }) => {
    // The rule follows the gap, not the width (design round 2, item 4): 700px (a narrow window), 912px (a main column under
    // 42rem beside the sidebar) and 1440px, on each layout.
    for (const width of [700, 912, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const f of offered()) {
        await openTiming(page, f, { full: true });
        const gaps = await page.locator(`${READY} .xe-insert:not([data-end])`).evaluateAll((els) =>
          els.map((el) => {
            const top = el.getBoundingClientRect().top;
            const plus = el.querySelector(".xe-plus")!.getBoundingClientRect();
            return { gap: el.nextElementSibling!.getBoundingClientRect().top - top, small: el.hasAttribute("data-small"), foot: plus.bottom - top };
          }),
        );
        for (const g of gaps) {
          expect(g.small, `${width}px, ${f}: a ${Math.round(g.gap)}px gap`).toBe(g.gap < 36);
          if (g.small) expect(g.foot, `${width}px, ${f}: the small one's foot`).toBeLessThanOrEqual(32);
        }
        expect(await plusClashes(page), `${width}px, ${f}`).toEqual([]);
      }
    }
  });
});

/* ------------------------------------------------------------------------------------------------
 * The tray
 * ---------------------------------------------------------------------------------------------- */

const TRAY = `${READY} [data-xe-tray]`;
const block = (page: Page, kind: string) => page.locator(`${TRAY} [data-block="${kind}"]`);
const PNG = uniqueBytes(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));

/** Presses the mouse on a block in the tray and moves past the 6px threshold. */
async function liftBlock(page: Page, kind: string) {
  const g = (await block(page, kind).boundingBox())!;
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width / 2 - 5, g.y + g.height / 2 + 6, { steps: 4 });
  await expect(lifting(page)).toHaveAttribute("data-xe-drag", "pointer");
  return g;
}

test.describe("the tray", () => {
  test.skip(({ isMobile }) => isMobile, "a desktop only; the touch check says it is not there");

  test("it sits beside the page, never over it, clear of where the page scrolls itself, at 77rem and not at 76rem", async ({ page }) => {
    for (const f of offered()) {
      await open(page, f);
      const tray = page.locator(TRAY);
      await expect(tray).toBeVisible();
      const view = page.viewportSize()!;
      const t = (await tray.boundingBox())!;
      const article = (await page.locator(`${READY} article`).boundingBox())!;
      expect(t.x, f).toBeGreaterThanOrEqual(article.x + article.width);
      expect(t.x + t.width, f).toBeLessThanOrEqual(view.width);
      expect(t.y, f).toBeGreaterThanOrEqual(view.height * 0.2);
      expect(t.y + t.height, f).toBeLessThanOrEqual(view.height * 0.8);
      await page.evaluate(() => window.scrollTo(0, 900));
      expect(await tray.boundingBox()).toEqual(t);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      // The same kinds as the +, and the words left.
      const doc = await docNow(page);
      expect(await kindsIn(page, `${TRAY} .xe-tray-block`)).toEqual(expectedKinds(doc));
      await expect(page.locator(`${TRAY} [data-testid="tray-words-left"]`)).toHaveText(wordsLeftText(doc));
    }
    await page.setViewportSize({ width: 1232, height: 800 });
    await expect(page.locator(TRAY)).toBeVisible();
    const narrow = (await page.locator(TRAY).boundingBox())!;
    const article = (await page.locator(`${READY} article`).boundingBox())!;
    expect(narrow.x).toBeGreaterThanOrEqual(article.x + article.width);
    expect(narrow.x + narrow.width).toBeLessThanOrEqual(1232);
    await page.setViewportSize({ width: 1216, height: 800 });
    await expect(page.locator(TRAY)).toBeHidden();
  });

  test("a block dragged from it lands in a gap, beside the findings and in the image grid, by the rules of a moved section", async ({ page }) => {
    await page.setViewportSize(TALL);
    await open(page, "case-study");
    let order = await pageOrder(page);
    let before = await drawn(page);
    const boxes = await layout(page);
    const tile = await liftBlock(page, "quote");
    expect(await drawn(page)).toEqual(before);
    expect(await place(page)).toBe(-1);
    await expect(lifting(page)).toHaveAttribute("data-xe-style", "slide");
    await expect(page.locator(`${READY} [data-xe-landing]`)).toBeHidden();
    await expect(said(page)).toHaveText("Picked up a new section: quote. Carry it onto the page.");
    const chip = (await page.locator(`${READY} [data-xe-chip]`).boundingBox())!;
    expect([Math.round(chip.width), Math.round(chip.height)]).toEqual([Math.round(tile.width), Math.round(tile.height)]);
    // Into the gap above the last section: the room is made, by transform.
    let at = await client(page);
    const last = order[order.length - 1]!;
    const prev = union(order.slice(0, -1).map((id) => at[id]!));
    await page.mouse.move(at[last]!.x + at[last]!.w / 2, (prev.y + prev.h + at[last]!.y) / 2, { steps: 25 });
    await expect.poll(() => place(page)).toBe(order.length - 1);
    await expect(said(page)).toHaveText(`Quote would go to place ${order.length} of ${order.length + 1}.`);
    expect(await layout(page)).toEqual(boxes);
    await expect(page.locator(`${READY} [data-xe-landing]`)).toBeVisible();
    await expect.poll(async () => (await drawn(page))[last]!.y).toBeGreaterThan(before[last]!.y + 40);
    await recordMotion(page);
    await page.mouse.up();
    let now = await pageOrder(page);
    expect(now[order.length - 1]).toMatch(/^quote-/);
    expect(now.filter((id) => id !== now[order.length - 1])).toEqual(order);
    await expect(said(page)).toHaveText(`Quote added in place ${order.length} of ${order.length + 1}.`);
    const motion = await frameMotion(page);
    expect(motion.length).toBeGreaterThan(0);
    for (const m of motion) expect(m.ms).toBe(180);
    await settled(page);

    // Let go off the page: nothing is added.
    order = await pageOrder(page);
    await liftBlock(page, "link");
    await page.mouse.move(1400, 500, { steps: 6 });
    expect(await place(page)).toBe(-1);
    await page.mouse.up();
    await expect(said(page)).toHaveText("Link was not added.");
    expect(await pageOrder(page)).toEqual(order);

    // Beside the findings: a picture dropped in the gap between the findings and the figure beside them is chosen there.
    at = await client(page);
    const pair = firstPair(await rowsNow(page))!;
    const L = union(ids(pair.left).map((id) => at[id]!));
    const R = union(ids(pair.right).map((id) => at[id]!));
    await liftBlock(page, "image");
    await page.mouse.move((L.x + L.w + R.x) / 2, R.y + R.h / 2, { steps: 25 });
    const into = order.indexOf(ids(pair.right)[0]!);
    await expect.poll(() => place(page)).toBe(into);
    const chooser = page.waitForEvent("filechooser");
    await page.mouse.up();
    await (await chooser).setFiles({ name: "beside.png", mimeType: "image/png", buffer: PNG });
    await expect.poll(async () => (await pageOrder(page)).length).toBe(order.length + 1);
    now = await pageOrder(page);
    expect(now[into]).toMatch(/^image-/);
    expect(now.filter((id) => id !== now[into])).toEqual(order);

    // Into the image grid of a gallery: between two tiles on one line.
    await open(page, "gallery");
    order = await pageOrder(page);
    before = await drawn(page);
    at = await client(page);
    const ts = grid(await rowsNow(page))!.items.map((c) => c.item.id);
    const k = ts.findIndex((id, i) => i > 0 && Math.abs(at[id]!.y - at[ts[i - 1]!]!.y) < 1);
    const [a, b] = [at[ts[k - 1]!]!, at[ts[k]!]!];
    await liftBlock(page, "quote");
    await page.mouse.move((a.x + a.w + b.x) / 2, a.y + a.h / 2, { steps: 25 });
    const between = order.indexOf(ts[k]!);
    await expect.poll(() => place(page)).toBe(between);
    await page.mouse.up();
    now = await pageOrder(page);
    expect(now[between]).toMatch(/^quote-/);
    expect(now.filter((id) => id !== now[between])).toEqual(order);
  });

  test("with the flowchart off, its block dropped in a gap lands there", async ({ page }) => {
    await page.setViewportSize(TALL);
    await open(page, "gallery");
    await frame(page, "flow").hover();
    await frame(page, "flow").locator('[data-tool="remove"]').click();
    await settled(page);
    const order = await pageOrder(page);
    await expect(block(page, "flow")).toBeVisible();
    const at = await client(page);
    const lastRow = (await rowsNow(page)).at(-1)!;
    const firstOfLast = lastRow.row === "group" ? lastRow.items[0]!.item.id : lastRow.row === "pair" ? ids(lastRow.left)[0]! : ids(lastRow.cell)[0]!;
    const above = union(order.slice(0, order.indexOf(firstOfLast)).map((id) => at[id]!));
    const target = at[firstOfLast]!;
    await liftBlock(page, "flow");
    await expect(lifting(page)).toHaveAttribute("data-xe-style", "line");
    await page.mouse.move(target.x + 40, (above.y + above.h + target.y) / 2, { steps: 25 });
    const p = order.indexOf(firstOfLast);
    await expect.poll(() => place(page)).toBe(p);
    await expect(page.locator(`${READY} [data-xe-line]`)).toBeVisible();
    await page.mouse.up();
    expect(await pageOrder(page)).toEqual(orderWith(order, "flow", p));
    const doc = await docNow(page);
    expect(doc.sections[doc.sections.findIndex((s) => s.kind === "flow") + 1]!.id).toBe(firstOfLast);
    await expect(block(page, "flow")).toHaveCount(0);
  });

  test("from the keyboard: Enter adds a block after the section last in focus, or at the end; a full kind is refused with its reason", async ({ page }) => {
    await open(page, "case-study");
    const quote = block(page, "quote");
    await quote.focus();
    await expect(quote).toHaveAccessibleDescription(/Press Enter to add it after the section you were last in, or at the end of the page/);
    let order = await pageOrder(page);
    await page.keyboard.press("Enter");
    await expect(said(page)).toHaveText(`Quote added at the end, place ${order.length + 1} of ${order.length + 1}.`);
    expect((await pageOrder(page)).at(-1)).toMatch(/^quote-/);
    await expect(quote).toBeFocused();
    // After the section the focus was last in.
    order = await pageOrder(page);
    await grip(page, "findings").focus();
    await block(page, "link").focus();
    await page.keyboard.press("Enter");
    const at = order.indexOf("findings") + 1;
    await expect(said(page)).toHaveText(`Link added after ${lowerFirst(await nameOf(page, "findings"))}, place ${at + 1} of ${order.length + 1}.`);
    expect((await pageOrder(page))[at]).toMatch(/^link-/);
    // A full kind: dimmed, its reason read out and shown beside it, and it cannot be dragged.
    const findings = block(page, "findings");
    const reason = blockOptions(await docNow(page)).find((o) => o.kind === "findings")!.full!;
    await expect(findings).toHaveAttribute("aria-disabled", "true");
    await expect(findings).toHaveAccessibleDescription(reason);
    order = await pageOrder(page);
    await findings.focus();
    await page.keyboard.press("Enter");
    await expect(said(page)).toHaveText(`${reason}.`);
    const g = (await findings.boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x - 300, g.y + 40, { steps: 10 });
    await expect(lifting(page)).toHaveCount(0);
    await page.mouse.up();
    expect(await pageOrder(page)).toEqual(order);
    // The reason is shown beside the tray, level with the block, wholly in view: nothing round it clips it (the review's visual-fidelity-1).
    const shownWhy = async () => {
      const why = page.locator(`${TRAY} [data-xe-why="findings"]`);
      await expect(why).toBeVisible();
      await expect(why).toHaveText(reason);
      const clipped = await why.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const out: string[] = [];
        if (r.left < 0 || r.top < 0 || r.right > window.innerWidth || r.bottom > window.innerHeight) out.push("off the screen");
        for (let n = el.parentElement; n; n = n.parentElement) {
          const s = getComputedStyle(n);
          if (s.overflowX === "visible" && s.overflowY === "visible") continue;
          const c = n.getBoundingClientRect();
          if (r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5) out.push(`clipped by ${n.tagName.toLowerCase()}.${n.className}`);
        }
        return out;
      });
      expect(clipped).toEqual([]);
      const [w, b, t] = await Promise.all([why.boundingBox(), findings.boundingBox(), page.locator(TRAY).boundingBox()]);
      expect(w!.x + w!.width).toBeLessThanOrEqual(t!.x);
      expect(Math.abs(w!.y + w!.height / 2 - (b!.y + b!.height / 2))).toBeLessThanOrEqual(1);
    };
    await block(page, "quote").focus();
    await findings.hover();
    await shownWhy();
    await page.mouse.move(5, 5);
    await expect(page.locator(`${TRAY} [data-xe-why]`)).toHaveCount(0);
    // From the keyboard too, and a screen reader hears it as the block's description (above).
    await findings.focus();
    await shownWhy();
    await expect(page.locator(TRAY)).toHaveAccessibleName("Sections to add");
    await expect(page.locator(`${TRAY} .xe-tray-title`)).toHaveText("Add a section");
  });

  test("carrying a block from it near the bottom edge scrolls the page, and stops at its end", async ({ page }) => {
    await open(page, "gallery");
    const height = await pageHeight(page);
    const g = (await block(page, "quote").boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x - 300, g.y + 30, { steps: 8 });
    await expect(lifting(page)).toHaveAttribute("data-xe-drag", "pointer");
    const view = page.viewportSize()!;
    await page.mouse.move(view.width / 2, view.height - 10, { steps: 10 });
    const p0 = await place(page);
    await expect.poll(() => scrollY(page), { timeout: 10_000 }).toBeGreaterThan(300);
    await expect.poll(() => atFoot(page), { timeout: 30_000 }).toBe(true);
    expect(await place(page)).not.toBe(p0);
    await page.waitForTimeout(400);
    expect(await pageHeight(page)).toBe(height);
    await page.mouse.up();
    expect((await pageOrder(page)).at(-1)).toMatch(/^quote-/);
  });
});

/* ------------------------------------------------------------------------------------------------
 * By touch (the touch project: a Pixel 7)
 * ---------------------------------------------------------------------------------------------- */

test.describe("by touch", () => {
  test.skip(({ isMobile }) => !isMobile, "runs in the touch project");


  test("a swipe on a section's words or a picture scrolls and moves nothing; a quick swipe from a grip picks nothing up; a 260ms press does; no tray", async ({ page }) => {
    await open(page, "gallery");
    await expect(page.locator(TRAY)).toBeHidden();
    const touch = await finger(page);
    const order = await pageOrder(page);

    const words = frame(page, "findings");
    await words.scrollIntoViewIfNeeded();
    const w = (await words.boundingBox())!;
    const y0 = await scrollY(page);
    await touch.down(w.x + 80, w.y + 40);
    await touch.slide({ x: w.x + 80, y: w.y + 40 }, { x: w.x + 80, y: w.y - 260 });
    await touch.up();
    // Touches made in the page (WebKit: finger, page-editor.ts) can't scroll it, so the scroll is checked only under real ones.
    if (touch.native) await expect.poll(() => scrollY(page)).toBeGreaterThan(y0 + 150);
    expect(await pageOrder(page)).toEqual(order);
    await expect(lifting(page)).toHaveCount(0);

    const tiles = grid(await rowsNow(page))!.items.map((c) => c.item.id);
    const picture = frame(page, tiles[2]!).locator("img").first();
    await picture.scrollIntoViewIfNeeded();
    const t = (await picture.boundingBox())!;
    const y1 = await scrollY(page);
    await touch.down(t.x + t.width / 2, t.y + t.height / 2);
    await touch.slide({ x: t.x + t.width / 2, y: t.y + t.height / 2 }, { x: t.x + t.width / 2, y: t.y + t.height / 2 - 220 });
    await touch.up();
    if (touch.native) await expect.poll(() => scrollY(page)).toBeGreaterThan(y1 + 120);
    expect(await pageOrder(page)).toEqual(order);
    await expect(lifting(page)).toHaveCount(0);

    // A quick swipe that starts on a grip picks nothing up.
    const id = tiles[1]!;
    // The grip sits above the section's corner: brought to the middle of the screen, clear of the top bar.
    await grip(page, id).evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    const g = (await grip(page, id).boundingBox())!;
    const at = { x: g.x + g.width / 2, y: g.y + g.height / 2 };
    await touch.down(at.x, at.y);
    await touch.slide(at, { x: at.x, y: at.y + 120 }, 5);
    await touch.up();
    await expect(lifting(page)).toHaveCount(0);
    expect(await pageOrder(page)).toEqual(order);

    // A 260ms press picks up; nothing moves as it does; carried up over the first half of the tile before it, it drops
    // before that one. Up, because the grip is at a tile's top: on a phone the tiles are stacked, and down past the next
    // one is most of a window. The whole way is brought to the middle first. In the window's top and bottom fifths the
    // page scrolls itself under the finger, and the place read here would be old by the time the finger lifts.
    const lower = tiles[2]!;
    const way = async () => {
      const from = (await grip(page, lower).boundingBox())!;
      const above = (await frame(page, id).boundingBox())!;
      return [{ x: from.x + from.width / 2, y: from.y + from.height / 2 }, { x: above.x + above.width * 0.2, y: above.y + above.height * 0.3 }] as const;
    };
    const tall = page.viewportSize()!.height;
    const [a, b] = await way();
    await page.evaluate((top) => window.scrollBy({ top, behavior: "instant" }), (a.y + b.y - tall) / 2);
    await page.waitForTimeout(300);
    const [start, over] = await way();
    for (const y of [start.y, over.y]) expect(Math.abs(y - tall / 2), "clear of the fifths where the page scrolls itself").toBeLessThan(tall * 0.3);
    const still = await drawn(page);
    const boxes = await layout(page);
    await touch.down(start.x, start.y);
    await page.waitForTimeout(260);
    await touch.move(start.x, start.y + 2);
    await expect(lifting(page)).toHaveAttribute("data-xe-drag", "pointer");
    expect(await drawn(page)).toEqual(still);
    await touch.slide(start, over, 14);
    await page.waitForTimeout(250);
    expect(await layout(page)).toEqual(boxes);
    const shown = (await place(page))!;
    expect(shown).toBe(order.indexOf(id));
    await touch.up();
    expect(await pageOrder(page)).toEqual(orderWith(order, lower, shown));
    await settled(page);
    await expect(lifting(page)).toHaveCount(0);
  });
});
