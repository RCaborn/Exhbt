import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { demoExhbts } from "../lib/exhbt";
import { chartsOf } from "../lib/exhbt/blocks";
import { withoutFinish } from "./helpers";

/*
 * The example exhbt beside the list of its parts, on Home and on What is an exhbt (decision 0036). Pointing to a part
 * outlines it on the example and brings it into sight. Where the browser can tie an animation to the scroll, the
 * example is put together as it is scrolled into view: each part arrives whole, in one step, and its marks draw. The
 * two tests tagged @safari also run in Safari's engine (the `safari` project in playwright.config.ts): the outline
 * through Home's zoom, and the picture complete.
 */

const PAGES = [
  // Home's four arrive in its list's order. What is an exhbt's arrive top to bottom: its checks sit under the person.
  // `list` is the page's own list of the parts, which print shows in place of the choices (the first match: on Home
  // the example draws a list of its own further down).
  { path: "/", page: "home", order: ["question", "how", "found", "file"], list: 'section[aria-labelledby="one-exhbt"] dl' },
  { path: "/what-is-an-exhbt", page: "guide", order: ["person", "checks", "question", "how", "found"], list: 'ol[aria-label="The parts of an exhbt"]' },
] as const;

const MARKS = ".xp-flow-arrow svg, [data-checks] .xp-tick svg, [data-chart] [role=img] > div > div > span:nth-child(2)";

/**
 * The rule that draws a chart's line from right to left, for a row whose line falls (its before dot's value sits on
 * the dot's right: components/exhbt/BeforeAfterChart.tsx). It has something to move only while the example's graph has
 * such a row. The example's graph rises on every row since Alex McNeil's exhbts came in (decision 0038), so on both
 * pages this rule alone finds nothing, and its draw is not seen by any browser test.
 */
const FALLING_LINE =
  '[data-example-parts][data-assemble] [data-chart] [role="img"] > div > div:has(> span:nth-child(3) > [class*="left-[calc(100%+6px)]"]) > span:nth-child(2)';
const falls = chartsOf(demoExhbts[0]!.doc).some((c) => c.kind === "beforeAfter" && c.rows.some((r) => r.before > r.after));

/** The picture now: each part's elements' opacities, how many of its marks have a box, and how many of those are not fully drawn. */
const picture = (page: Page) =>
  page.evaluate((marks) => {
    const frame = document.querySelector("[data-example-parts]")!;
    const parts: Record<string, number[]> = {};
    for (const el of frame.querySelectorAll("*")) {
      const part = getComputedStyle(el).getPropertyValue("--example-part").trim();
      if (part) (parts[part] ??= []).push(Number(getComputedStyle(el).opacity));
    }
    const boxed = [...frame.querySelectorAll(marks)].filter((m) => m.getClientRects().length);
    return { parts, marks: boxed.length, undrawn: boxed.filter((m) => getComputedStyle(m).clipPath !== "none").length };
  }, MARKS);

/**
 * The page, hydrated (the outline is placed once the client has run), with the picture armed: it is put together only
 * once it has been out of sight, so the page is scrolled to its end and back.
 */
async function ready(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator(".example-mark[data-placed]")).toBeAttached();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator("[data-example-parts]")).toHaveAttribute("data-assemble");
  await page.evaluate(() => scrollTo(0, 0));
}

const whole = { undrawn: 0 };
const allWhole = (parts: Record<string, number[]>) => Object.values(parts).flat().every((o) => o === 1);

/**
 * Whether the outline and the checked row are each wholly on the screen, and how far Home's window has scrolled (it
 * has none on What is an exhbt).
 */
const inSight = (page: Page) =>
  page.evaluate(() => {
    const whole = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight;
    };
    let row: Element = document.querySelector('[role="radiogroup"] input:checked')!;
    while (row.parentElement!.getAttribute("role") !== "radiogroup") row = row.parentElement!;
    return {
      outline: whole(document.querySelector(".example-mark")!),
      row: whole(row),
      window: document.querySelector("[data-example-parts] [inert]")?.scrollTop ?? 0,
    };
  });

test("each page has one picture, every rule that moves it finds what it moves, and nothing else follows the scroll", async ({ page }) => {
  for (const { path, page: name } of PAGES) {
    await ready(page, path);
    await expect(page.locator("[data-example-parts]")).toHaveCount(1);
    const missing = await page.evaluate((name) => {
      const rules: CSSStyleRule[] = [];
      const walk = (list: CSSRuleList) => {
        for (const r of Array.from(list)) {
          if (r instanceof CSSStyleRule) rules.push(r);
          else if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
        }
      };
      for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules);
      // A rule moves something if it names an animation or a timeline. `animation: none` also sets the timeline back
      // to `auto`, and takes a part out of the picture's movement rather than adding one.
      const moves = (s: CSSStyleDeclaration) =>
        ["animation-name", "animation-timeline", "view-timeline-name", "timeline-scope"].some((p) => !["", "none", "auto"].includes(s.getPropertyValue(p).trim()));
      // Each selector of the rule on its own, without the :where() that only takes its weight away.
      const selectors = (text: string) => {
        const out: string[] = [];
        let depth = 0;
        let from = 0;
        for (let i = 0; i <= text.length; i++) {
          const c = text[i];
          if (c === "(") depth++;
          else if (c === ")") depth--;
          else if ((c === "," && depth === 0) || i === text.length) {
            out.push(text.slice(from, i).trim().replace(/^:where\(([\s\S]*)\)$/, "$1"));
            from = i + 1;
          }
        }
        return out;
      };
      const other = name === "home" ? 'data-example-parts="guide"' : 'data-example-parts="home"';
      return rules
        .filter((r) => r.selectorText.includes("data-example-parts") && moves(r.style))
        .flatMap((r) => selectors(r.selectorText))
        .filter((s) => !s.includes(other) && document.querySelectorAll(s).length === 0);
    }, name);
    expect(missing, path).toEqual(falls ? [] : [FALLING_LINE]);
    const elsewhere = await page.evaluate(
      () => document.getAnimations().filter((a) => a.timeline !== document.timeline && !(a.effect as KeyframeEffect | null)?.target?.closest("[data-example-parts]")).length,
    );
    expect(elsewhere, path).toBe(0);
  }
});

test("beside the picture, the list's rows choose the part that is outlined, by pointer and by arrow keys", { tag: "@safari" }, async ({ page }) => {
  await ready(page, "/");
  const choices = page.getByRole("radiogroup", { name: "Point to a part" });
  /** Whether the outline's box is the box round the part's elements, as the screen shows them (the picture is zoomed). */
  const outlines = (part: string) =>
    page.evaluate((part) => {
      const frame = document.querySelector("[data-example-parts]")!;
      const els = [...frame.querySelectorAll("*")].filter((el) => getComputedStyle(el).getPropertyValue("--example-part").trim() === part);
      const r = els.map((el) => el.getBoundingClientRect()).filter((b) => b.width > 0);
      const m = frame.querySelector(".example-mark")!.getBoundingClientRect();
      const near = (a: number, b: number) => Math.abs(a - b) < 1.5;
      return near(m.top, Math.min(...r.map((b) => b.top))) && near(m.bottom, Math.max(...r.map((b) => b.bottom))) && near(m.left, Math.min(...r.map((b) => b.left))) && near(m.right, Math.max(...r.map((b) => b.right)));
    }, part);
  await expect(choices.getByRole("radio", { name: "The question" })).toBeChecked();
  await expect.poll(() => outlines("question")).toBe(true);
  // With the list 80px down the screen the question's outline is partly above it; pressing the chosen row brings it in.
  await choices.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 80));
  await choices.getByText("The question", { exact: true }).click();
  await expect(page.locator("[data-example-parts]")).toHaveAttribute("data-pointed");
  await expect.poll(() => inSight(page)).toEqual({ outline: true, row: true, window: 0 });
  await choices.getByText("What you found", { exact: true }).click();
  await expect(choices.getByRole("radio", { name: "What you found" })).toBeChecked();
  await expect.poll(() => outlines("found")).toBe(true);
  // A part pointed to is whole wherever the scroll has reached.
  await expect(page.locator("[data-example-parts]")).toHaveAttribute("data-pointed");
  expect(await page.locator("[data-example-parts] [data-found]").evaluate((el) => el.getAnimations().length)).toBe(0);
  // Here the window shows the whole example, so it never scrolls: the page comes to the part if it must.
  await expect.poll(() => inSight(page)).toEqual({ outline: true, row: true, window: 0 });
  await choices.getByRole("radio", { name: "What you found" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(choices.getByRole("radio", { name: "The file behind it" })).toBeChecked();
  await expect.poll(() => outlines("file")).toBe(true);
  await expect.poll(() => inSight(page)).toEqual({ outline: true, row: true, window: 0 });
});

test("on What is an exhbt the list sticks beside the picture, and a row brings its part into sight beside it", async ({ page }) => {
  // The desktop project's screen, and a laptop's (1366 by 768, less the browser's own bars).
  for (const [width, height] of [[1440, 900], [1366, 657]] as const) {
    const at = `${width} by ${height}`;
    await page.setViewportSize({ width, height });
    await ready(page, "/what-is-an-exhbt");
    const choices = page.getByRole("radiogroup", { name: "Point to a part" });
    await expect(choices.getByRole("radio", { name: "The person and the work" }), at).toBeChecked();
    // The lowest part: before a row brought it into sight, its outline was wholly below the screen.
    await choices.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 80));
    await choices.getByText("What I found", { exact: true }).click();
    await expect(page.locator("[data-example-parts]"), at).toHaveAttribute("data-chosen", "found");
    await expect.poll(() => inSight(page), at).toEqual({ outline: true, row: true, window: 0 });
    // The example draws no link to the work, so "The work" keeps its place and its words but is not a choice.
    await expect(choices.getByText("The work", { exact: true }), at).toBeVisible();
    await expect(choices.getByRole("radio"), at).toHaveCount(5);
    // The arrow keys go over "The work", and the focused row stays on the screen with its part.
    await choices.getByRole("radio", { name: "What I found" }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(choices.getByRole("radio", { name: "The checks" }), at).toBeChecked();
    await expect(choices.getByRole("radio", { name: "The checks" }), at).toBeFocused();
    await expect.poll(() => inSight(page), at).toEqual({ outline: true, row: true, window: 0 });
    await page.keyboard.press("ArrowDown");
    await expect(choices.getByRole("radio", { name: "The person and the work" }), at).toBeChecked();
    await expect.poll(() => inSight(page), at).toEqual({ outline: true, row: true, window: 0 });
  }
});

test.describe("stacked, on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("a pill outlines its part and brings it into sight", async ({ page }) => {
    await ready(page, "/");
    // Home's window shows a phone only its first screen, so its picture is not put together there: it stays whole.
    expect(await page.locator("[data-example-parts]").evaluate((f) => f.getAnimations({ subtree: true }).length)).toBe(0);
    const pills = page.getByRole("group", { name: "Point to a part" });
    await expect(pills.getByRole("button", { name: "The question" })).toHaveAttribute("aria-pressed", "true");
    await pills.getByRole("button", { name: "What you found" }).click();
    await expect(pills.getByRole("button", { name: "What you found" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-example-parts]")).toHaveAttribute("data-chosen", "found");
    // Home's window is cropped on a phone: it scrolls to the part, at once, and the part's top is on the screen.
    const home = await page.evaluate(() => {
      const win = document.querySelector("[data-example-parts] [inert]")!;
      const w = win.getBoundingClientRect();
      const m = document.querySelector(".example-mark")!.getBoundingClientRect();
      return { scrolled: win.scrollTop > 0, inWindow: m.top >= w.top && m.top < w.bottom, onScreen: m.top >= 0 && m.top < innerHeight };
    });
    expect(home).toEqual({ scrolled: true, inWindow: true, onScreen: true });
    // What is an exhbt's card is not cropped, so the page comes to the part.
    await ready(page, "/what-is-an-exhbt");
    await page.getByRole("group", { name: "Point to a part" }).getByRole("button", { name: "What I found" }).click();
    await expect(page.locator("[data-example-parts]")).toHaveAttribute("data-chosen", "found");
    const top = await page.locator(".example-mark").evaluate((m) => m.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThan(844);
  });
});

test("scrolled into view, the parts arrive whole and in order and the marks draw; once past, all of it is whole", async ({ page }) => {
  for (const { path, order } of PAGES) {
    await ready(page, path);
    const frame = page.locator("[data-example-parts]");
    const [top, bottom] = await frame.evaluate((f) => [f.getBoundingClientRect().top + scrollY, f.getBoundingClientRect().bottom + scrollY]);
    const arrived: string[] = [];
    for (let y = Math.max(0, top - 900); y <= bottom + 120; y += 20) {
      await page.evaluate((y) => new Promise((done) => (scrollTo(0, y), requestAnimationFrame(() => requestAnimationFrame(done)))), y);
      const { parts, marks, undrawn } = await picture(page);
      // Never half there: each element of a part is hidden or whole, and a part's elements together.
      for (const [part, values] of Object.entries(parts)) {
        expect(new Set(values).size, `${path} ${part} at ${y}`).toBe(1);
        expect([0, 1], `${path} ${part} at ${y}`).toContain(values[0]);
        if (values[0] === 1 && !arrived.includes(part)) arrived.push(part);
      }
      // Before the picture is reached, every part is held back and every mark is still to draw, so a mark that never
      // draws can't pass as drawn at the end.
      if (y === Math.max(0, top - 900)) {
        expect(Object.values(parts).flat(), `${path} before it`).not.toContain(1);
        expect(marks, `${path} marks before it`).toBeGreaterThan(0);
        expect(undrawn, `${path} marks undrawn before it, of ${marks}`).toBe(marks);
      }
    }
    expect(arrived, path).toEqual(order);
    const end = await picture(page);
    expect(allWhole(end.parts), path).toBe(true);
    expect(end, path).toMatchObject(whole);
  }
});

test("the picture is whole in print, under reduced motion, with its end on the screen and once scrolled past", { tag: "@safari" }, async ({ page }) => {
  for (const { path, list } of PAGES) {
    await ready(page, path);
    await page.emulateMedia({ media: "print" });
    let now = await picture(page);
    expect(allWhole(now.parts), `${path} in print`).toBe(true);
    expect(now, `${path} in print`).toMatchObject(whole);
    // Print shows the page's list of the parts, not the choices.
    await expect(page.locator(list).first(), `${path} in print`).toBeVisible();
    await expect(page.getByRole("radiogroup", { name: "Point to a part" }), `${path} in print`).toBeHidden();
    await expect(page.getByRole("group", { name: "Point to a part" }), `${path} in print`).toBeHidden();
    await page.emulateMedia({ media: "screen", reducedMotion: "reduce" });
    now = await picture(page);
    expect(allWhole(now.parts), `${path} with reduced motion`).toBe(true);
    expect(now, `${path} with reduced motion`).toMatchObject(whole);
    expect(await page.locator("[data-example-parts]").evaluate((f) => f.getAnimations({ subtree: true }).length)).toBe(0);
    await page.emulateMedia({ media: "screen", reducedMotion: "no-preference" });
    // With the picture's end on the screen, every part has been in sight for longer than its range.
    await page.locator("[data-example-parts]").evaluate((f) => scrollTo(0, f.getBoundingClientRect().bottom + scrollY - innerHeight));
    await expect.poll(async () => allWhole((await picture(page)).parts), `${path} with its end on the screen`).toBe(true);
    expect(await picture(page), `${path} with its end on the screen`).toMatchObject(whole);
    await page.locator("[data-example-parts]").evaluate((f) => scrollTo(0, f.getBoundingClientRect().bottom + scrollY + 120));
    await expect.poll(async () => allWhole((await picture(page)).parts), `${path} scrolled past`).toBe(true);
    expect(await picture(page), `${path} scrolled past`).toMatchObject(whole);
  }
});

test("What is an exhbt's picture passes axe when it is whole", async ({ page }) => {
  // At the top of the page the parts below the screen are held, and axe leaves out what it cannot see.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page, "/what-is-an-exhbt");
  expect(allWhole((await picture(page)).parts)).toBe(true);
  await withoutFinish(page);
  const scan = await new AxeBuilder({ page }).include("[data-example-parts]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"]).analyze();
  expect(scan.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join("; ")}`)).toEqual([]);
});

/*
 * PROBE, on a throwaway branch only (never merged): why Safari's engine leaves marks undrawn on Home with the picture's
 * end on the screen (the test above, "/ with its end on the screen"). Each arm injects one stylesheet before the
 * picture is armed, and each runs the test's own steps for "/" ("media") and the same with no media changes ("plain").
 * The read the assertion uses comes first; the details after it, so measuring cannot mend what it measures.
 */
const PROBE_MARK_SET = `:is(.xp-flow-arrow svg, [data-checks] .xp-tick svg, [data-chart] [role="img"] > div > div > span:nth-child(2))`;
const probeRange = (start: number, end: number) =>
  `@supports (animation-timeline: view()) and (timeline-scope: none) { @media screen and (prefers-reduced-motion: no-preference) {
    [data-example-parts="home"][data-assemble] ${PROBE_MARK_SET} {
      animation-range: contain calc((${start}px + var(--i, 0) * 16px) / var(--z, 1)) contain calc((${end}px + var(--i, 0) * 16px) / var(--z, 1));
    } } }`;
const PROBE_CLIP = `@media screen and (width >= 64rem) {
  [data-example-parts="home"] > figure > div, [data-example-parts="home"] [inert] { display: flow-root; overflow: clip; } }`;
const PROBE_ARMS: Record<string, string> = {
  a: "/* probe a: control, the injection alone */",
  b: PROBE_CLIP,
  c: probeRange(36, 96),
  d: `${PROBE_CLIP}\n${probeRange(36, 96)}`,
  e: `${PROBE_CLIP}\n${probeRange(12, 72)}`,
};

const probeDetail = (page: Page) =>
  page.evaluate((marks) => {
    const round = (n: number) => Math.round(n * 100) / 100;
    const span = (el: Element | null | undefined) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return [round(b.top), round(b.bottom)];
    };
    const out: Record<string, unknown> = {};
    try {
      const frame = document.querySelector("[data-example-parts]")!;
      const box = frame.querySelector(":scope > figure > div");
      const win = frame.querySelector<HTMLElement>("[inert]");
      out.y = scrollY;
      out.ih = innerHeight;
      out.sh = document.documentElement.scrollHeight;
      try {
        out.fonts = `${document.fonts.status} ${[...document.fonts].filter((f) => f.status === "loaded").length}/${document.fonts.size}`;
      } catch (e) {
        out.fonts = `err ${e}`;
      }
      out.ov = [box ? getComputedStyle(box).overflow : null, win ? getComputedStyle(win).overflow : null];
      out.win = win ? [win.scrollHeight, win.clientHeight, win.scrollTop] : null;
      const title = frame.querySelector(".xp-title");
      out.title = title ? [getComputedStyle(title).fontSize, round(title.getBoundingClientRect().height)] : null;
      out.z = getComputedStyle(frame.querySelector("article")!).getPropertyValue("--z").trim();
      out.rects = {
        frame: span(frame),
        box: span(box),
        win: span(win),
        aside: span(frame.querySelector("aside")),
        main: span(frame.querySelector("article .\\@container\\/main")),
        note: span(frame.querySelector("[data-checks-note]")),
        ticks: span(frame.querySelector("[data-checks]")),
        chart: span(frame.querySelector("[data-chart]")),
      };
      out.marks = [...frame.querySelectorAll(marks)]
        .filter((m) => m.getClientRects().length)
        .map((m, n) => {
          const o: Record<string, unknown> = { n };
          try {
            o.k = m.closest(".xp-flow-arrow") ? "arrow" : m.closest("[data-checks]") ? "tick" : "line";
            o.i = getComputedStyle(m).getPropertyValue("--i").trim() || "0";
            o.d = round(innerHeight - m.getBoundingClientRect().bottom);
            o.clip = getComputedStyle(m).clipPath;
            const a = m.getAnimations()[0] as (Animation & { rangeStart?: unknown; rangeEnd?: unknown }) | undefined;
            if (!a) {
              o.anim = "none";
              return o;
            }
            try {
              const t = a.currentTime as unknown;
              o.t = t == null ? null : typeof t === "number" ? round(t) : String(t);
            } catch (e) {
              o.t = `err ${e}`;
            }
            try {
              const p = a.effect?.getComputedTiming().progress;
              o.p = typeof p === "number" ? round(p) : (p ?? null);
            } catch (e) {
              o.p = `err ${e}`;
            }
            try {
              const tl = a.timeline as (AnimationTimeline & { source?: Element | null }) | null;
              o.tl = tl ? tl.constructor.name : null;
              const src = tl?.source;
              o.src =
                src === undefined
                  ? "undef"
                  : src === null
                    ? null
                    : src === document.documentElement
                      ? "html"
                      : `${src.tagName.toLowerCase()}${src.hasAttribute("inert") ? "[inert]" : ""}${src.matches("[data-example-parts] > figure > div") ? "(frame)" : ""}`;
            } catch (e) {
              o.src = `err ${e}`;
            }
            try {
              const cs = getComputedStyle(m);
              o.ar = `${cs.getPropertyValue("animation-range-start")} / ${cs.getPropertyValue("animation-range-end")}`;
            } catch (e) {
              o.ar = `err ${e}`;
            }
          } catch (e) {
            o.err = String(e);
          }
          return o;
        });
    } catch (e) {
      out.err = String(e);
    }
    return out;
  }, MARKS);

/** Scrolls on from where the picture's end is on the screen, 4px at a time to 100px, and says where each undrawn mark first reads drawn. */
const probeSweep = (page: Page, undrawn: number[]) =>
  page.evaluate(
    async ({ marks, undrawn }) => {
      const frame = document.querySelector("[data-example-parts]")!;
      const all = [...frame.querySelectorAll(marks)].filter((m) => m.getClientRects().length);
      const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const base = scrollY;
      const done: Record<number, [number, number] | null> = Object.fromEntries(undrawn.map((n) => [n, null]));
      for (let step = 4; step <= 100; step += 4) {
        scrollTo(0, base + step);
        await frames();
        for (const n of undrawn) {
          if (done[n] === null && getComputedStyle(all[n]!).clipPath === "none") done[n] = [step, Math.round((innerHeight - all[n]!.getBoundingClientRect().bottom) * 100) / 100];
        }
      }
      scrollTo(0, base);
      await frames();
      const back = all.map((m, n) => [n, getComputedStyle(m).clipPath]).filter(([, c]) => c !== "none");
      return { done, back, y: scrollY };
    },
    { marks: MARKS, undrawn },
  );

for (const arm of Object.keys(PROBE_ARMS)) {
  for (const flow of ["media", "plain"] as const) {
    test(`probe ${arm} ${flow}`, { tag: ["@safari", "@probe"] }, async ({ page }) => {
      const path = "/";
      await page.goto(path);
      await page.addStyleTag({ content: PROBE_ARMS[arm]! });
      await expect(page.locator(".example-mark[data-placed]")).toBeAttached();
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await expect(page.locator("[data-example-parts]")).toHaveAttribute("data-assemble");
      await page.evaluate(() => scrollTo(0, 0));
      if (flow === "media") {
        await page.emulateMedia({ media: "print" });
        await picture(page);
        await page.emulateMedia({ media: "screen", reducedMotion: "reduce" });
        await picture(page);
        await page.locator("[data-example-parts]").evaluate((f) => f.getAnimations({ subtree: true }).length);
        await page.emulateMedia({ media: "screen", reducedMotion: "no-preference" });
      }
      await page.locator("[data-example-parts]").evaluate((f) => scrollTo(0, f.getBoundingClientRect().bottom + scrollY - innerHeight));
      await expect.poll(async () => allWhole((await picture(page)).parts), `${path} with its end on the screen`).toBe(true);
      const first = await picture(page);
      const detail = await probeDetail(page);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 500)))));
      const again = await picture(page);
      const detailAgain = await probeDetail(page);
      const marks = (detail.marks ?? []) as { n: number; clip: string }[];
      const undrawn = marks.filter((m) => m.clip !== "none").map((m) => m.n);
      const sweep = undrawn.length || again.undrawn ? await probeSweep(page, undrawn.length ? undrawn : ((detailAgain.marks ?? []) as { n: number; clip: string }[]).filter((m) => m.clip !== "none").map((m) => m.n)) : null;
      const record = { arm, flow, retry: test.info().retry, repeat: test.info().repeatEachIndex, first: { undrawn: first.undrawn, marks: first.marks }, again: { undrawn: again.undrawn }, detail, detailAgain: { marks: ((detailAgain.marks ?? []) as Record<string, unknown>[]).map((m) => [m.n, m.clip, m.src, m.t]) }, sweep };
      console.log(`PROBE ${JSON.stringify(record)}`);
      const brief = {
        u: marks.filter((m) => m.clip !== "none"),
        again: again.undrawn,
        sweep,
        y: detail.y,
        sh: detail.sh,
        fonts: detail.fonts,
        ov: detail.ov,
        title: detail.title,
        rects: detail.rects,
      };
      expect(first, `PROBE-FAIL ${arm} ${flow} ${JSON.stringify(brief)}`).toMatchObject(whole);
    });
  }
}
