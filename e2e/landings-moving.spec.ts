import type { Page } from "@playwright/test";
import { HUNG, shareOf } from "../lib/front/go-gallery";
import { CV_PROJECT_LINE } from "../lib/exhbt";
import { EXAMPLES, foundTitle } from "../lib/front/example-graphs";
import { exampleOf } from "../lib/front/example-project";
import { HEAP } from "../lib/front/go-final";
import AxeBuilder from "./axe";
import { expect, test } from "./editor-test";
import { buildAhead, warm } from "./helpers";
import { switchOn } from "./start";

/*
 * The three landing pages that move (decision 0070): /go/final's heap, /go/zoom's fall and /go/gallery's walk. What all seven
 * landing pages share, their buttons and the names on their links among it, is in e2e/landings.spec.ts.
 */
const PAGES = ["/go/final", "/go/zoom", "/go/gallery"] as const;
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const no = { maxRedirects: 0 };
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test.beforeAll(async ({ request }) => {
  test.setTimeout(400_000);
  await buildAhead(request, [...PAGES, "/build", "/dev/home", "/dev/start", "/dev/portfolio-kind"]);
  await warm(request, [...PAGES]);
});
test.beforeEach(async ({ page }) => {
  await switchOn(page.context());
  await page.request.get("/dev/portfolio-kind?kind=page", no);
  await page.request.get("/dev/home?switch=on", no);
});

/** Everything the page asks for, address, body and referrer, to look for what was typed in it. */
function asked(page: Page) {
  const all: string[] = [];
  page.on("request", (r) => void all.push(`${decodeURIComponent(r.url())} ${r.postData() ?? ""} ${r.headers().referer ?? ""}`));
  return all;
}
const kept = (page: Page) => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));

/* ---- /go/final ---- */

test("final: a file chosen from the keyboard becomes its project", async ({ page }) => {
  await page.goto("/go/final");
  await expect(page.locator(".final-stage[data-live]")).toBeAttached();
  await page.locator(".final-pick").nth(1).focus();
  await page.keyboard.press("Space");
  const made = HEAP[1]!.makes, card = page.locator(`.final-card[data-makes="${made}"]`);
  await expect(card.getByRole("heading", { name: exampleOf(made).doc.title })).toBeVisible();
  await expect(card.locator(".final-found")).toHaveText(foundTitle(made));
  await expect(page.locator(".final-card:visible")).toHaveCount(1);
  await expect(page.locator(".final-pick").nth(1)).toBeChecked();
});

test("final: one file goes in by itself, and none does once somebody has touched the heap", async ({ page }) => {
  await page.goto("/go/final");
  const shown = page.locator(".final-card:visible");
  await expect(page.locator(".final-stage[data-live]")).toBeAttached();
  await expect(shown).toHaveCount(0);
  await expect(shown).toHaveAttribute("data-makes", HEAP[0]!.makes);
  await page.reload();
  await expect(page.locator(".final-stage[data-live]")).toBeAttached();
  const other = page.locator(".final-file").nth(4);
  await other.click({ force: true });
  await expect(shown).toHaveAttribute("data-makes", HEAP[4]!.makes);
  await page.waitForTimeout(3_000);
  await expect(shown).toHaveAttribute("data-makes", HEAP[4]!.makes);
});

test("final: a file's name is shown as it was typed, and leaves the page in nothing", async ({ page }) => {
  const sent = asked(page), typed = "<img src=x onerror=alert(1)> 🦉🦉.docx";
  await page.goto("/go/final");
  await expect(page.locator(".final-stage[data-live]")).toBeAttached();
  await page.getByLabel("What’s yours called?").fill(typed);
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.locator(".final-file[data-mine] span")).toHaveText(typed);
  await expect(page.locator(".final-stage img")).toHaveCount(0);
  const mine = page.locator('.final-card[data-makes="yours"]');
  await expect(mine).toBeVisible();
  // A name as long as the field takes stays between the walls.
  await page.getByLabel("What’s yours called?").fill("W".repeat(60));
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.locator(".final-file[data-mine] span")).toHaveText("W".repeat(40));
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Add it" }).click();
  expect(await kept(page)).not.toMatch(/onerror|WWWW/);
  await expect(page.locator('.final-stage[data-dev="2"]')).toBeAttached();
  await mine.getByRole("link", { name: "Build your exhbt" }).click();
  await expect(page).toHaveURL(/\/build\?(?:step=name&)?with=go-final$/);
  expect(sent.length).toBeGreaterThan(3);
  expect(sent.filter((s) => /onerror|WWWW/.test(s))).toEqual([]);
});

test("final: a tablet that is turned over keeps every file it shows inside the heap", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/go/final");
  await expect(page.locator(".final-stage[data-live]")).toBeAttached();
  const out = () =>
    page.evaluate(() => {
      const s = document.querySelector(".final-stage")!.getBoundingClientRect();
      const files = [...document.querySelectorAll<HTMLElement>(".final-file")].filter((f) => f.offsetWidth);
      return files.filter((f) => {
        const r = f.getBoundingClientRect();
        return !/^translate\(-?[\d.]+px, -?[\d.]+px\) rotate\(-?[\d.]+rad\)$/.test(f.style.transform) || r.left < s.left - 8 || r.right > s.right + 8 || r.bottom > s.bottom + 8 || r.top < s.top - 8;
      }).map((f) => `${f.textContent} ${f.style.transform}`);
    });
  const files = page.locator(".final-file:visible");
  await expect(files).toHaveCount(HEAP.length);
  for (const [width, height, count] of [[1040, 820, HEAP.filter((f) => !f.wide).length], [820, 1180, HEAP.length]] as const) {
    await page.setViewportSize({ width, height });
    await expect(files).toHaveCount(count);
    await expect.poll(out, { message: `${width}` }).toEqual([]);
  }
});

/* ---- /go/zoom ---- */

const fallTo = (page: Page, share: number) =>
  page.evaluate((s) => {
    const r = document.querySelector("[data-zoom]")!.getBoundingClientRect();
    scrollTo(0, scrollY + r.top + s * (r.height - innerHeight));
  }, share);

test("zoom: the end of the fall has the finding, the button and the header back", async ({ page }) => {
  await page.goto("/go/zoom");
  const section = page.locator("[data-zoom][data-live]"), bar = page.locator(".front-bar");
  await expect(section).toBeAttached();
  await fallTo(page, 0.5);
  await expect(bar).toBeHidden();
  await fallTo(page, 1);
  await expect(section.locator(".go-zoom-found")).toHaveCSS("opacity", "1");
  await expect(section.locator("[data-end]")).toHaveCSS("opacity", "1");
  await expect(bar).toBeVisible();
  await section.locator("[data-end]").getByRole("link", { name: "Build your exhbt" }).click();
  await expect(page).toHaveURL(/\/build\?(?:step=name&)?with=go-zoom$/);
});

test("zoom: the header comes back for somebody who leaves the fall in one jump, asks for less motion or loses the graphics card", async ({ page }) => {
  const section = page.locator("[data-zoom]"), bar = page.locator(".front-bar");
  const into = async () => {
    await page.goto("/go/zoom");
    await expect(page.locator("[data-zoom][data-live]")).toBeAttached();
    await fallTo(page, 0.5);
    await expect(bar).toBeHidden();
  };
  await into();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(bar).toBeVisible();
  await expect(bar).toHaveCSS("opacity", "1");

  await into();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(section).not.toHaveAttribute("data-live");
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".front-bar, [data-zoom] [data-part], [data-first], [data-page], [data-end]")].filter((e) => e.getAttribute("style")).length)).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await into();
  await page.evaluate(() => document.querySelector<HTMLCanvasElement>("[data-sky]")!.getContext("webgl")!.getExtension("WEBGL_lose_context")!.loseContext());
  await expect(section).not.toHaveAttribute("data-live");
  await expect(bar).toBeVisible();
  await expect(section.locator(".go-zoom-plot svg")).toBeInViewport();
});

test("zoom: a browser with no WebGL gets the still, with every dot", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
      if (/webgl/.test(String(a[0]))) {
        document.documentElement.dataset.asked = "webgl";
        return null;
      }
      return real.apply(this, a);
    } as never;
  });
  await page.goto("/go/zoom");
  await expect(page.locator("html[data-asked]")).toBeAttached();
  await still["/go/zoom"](page);
});

/* ---- /go/gallery ---- */

test("gallery: a name goes over the door, and to the start after the # when the button is pressed", async ({ page }) => {
  const sent = asked(page), name = "Siobhán O’Brien-Wójcik";
  await page.goto("/go/gallery");
  await expect(page.locator(".gal-walk[data-walk]")).toBeAttached();
  await page.locator("#gal-name").fill(name);
  await expect(page.locator(".gal-letters")).toHaveText(/Siobhán\s*O’Brien-Wójcik/);
  await expect(page.locator(".gal-plate")).toContainText("siobhan-obrien-wojcik");
  await expect(page.locator("#gal-artist")).toHaveValue(name);
  expect(sent.filter((s) => /Siobh/i.test(s))).toEqual([]);
  expect(await kept(page)).not.toMatch(/Siobh/i);
  await page.locator(".gal-name button").click();
  await expect(page.locator(".start[data-ready]")).toBeAttached();
  await expect(page.locator(".start")).toContainText(name);
  expect(new URL(page.url()).searchParams.get("with")).toBe("go-gallery");
  expect(sent.filter((s) => /Siobh/i.test(s.split(" ")[0]!.split("#")[0]!))).toEqual([]);
});

test("gallery: the longest and the oddest names stay on the building", async ({ page }) => {
  for (const size of [{ width: 1440, height: 900 }, { width: 320, height: 640 }]) {
    await page.setViewportSize(size);
    await page.goto("/go/gallery");
    for (const name of ["W".repeat(40), "<b>Bo</b>", "王小明", "Maximiliana Featherstonehaugh-Cholmondeley", "محمد علي"]) {
      await page.locator("#gal-name").fill(name);
      await expect(page.locator(".gal-front b")).toHaveCount(0);
      const out = () =>
        page.evaluate(() => {
          const b = document.querySelector(".gal-build")!.getBoundingClientRect(), l = [...document.querySelectorAll(".gal-letters > span")].map((e) => e.getBoundingClientRect());
          return l.some((r) => r.left < b.left || r.right > b.right) ? "off the building" : "";
        });
      await expect.poll(out, { message: `${name} at ${size.width}` }).toBe("");
      expect(await sideways(page), name).toBeLessThanOrEqual(0);
    }
  }
});

for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768], [390, 844]] as const) {
  test(`gallery: at every stop the piece and the whole of its label are in the window, at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/go/gallery");
    await expect(page.locator(".gal-walk[data-walk]")).toBeAttached();
    for (let i = 0; i < HUNG.length; i++) {
      await page.evaluate((share) => {
        const r = document.querySelector(".gal-walk")!.getBoundingClientRect();
        scrollTo(0, scrollY + r.top + share * (r.height - innerHeight));
      }, shareOf(i, HUNG.length));
      const cut = () =>
        page.evaluate((n) => {
          const room = document.querySelectorAll<HTMLElement>(".gal-room")[n]!, bar = document.querySelector(".front-bar")!.getBoundingClientRect().bottom;
          if (room.dataset.away !== undefined) return ["away"];
          return [...room.querySelectorAll(".gal-words, .gal-frame, .gal-label")].flatMap((e) => {
            const r = e.getBoundingClientRect(), by = [bar - r.top, -r.left, r.right - innerWidth, r.bottom - innerHeight].map(Math.round);
            return by.some((v) => v > 0) ? [`${e.className} past the top, left, right, foot by ${by}`] : [];
          });
        }, i);
      await expect.poll(cut, { message: `stop ${i}`, timeout: 8_000 }).toEqual([]);
    }
  });
}

/* ---- all three, still ---- */

/** What the whole page has on it with nothing moving. */
const still: Record<(typeof PAGES)[number], (page: Page) => Promise<void>> = {
  "/go/final": async (page) => {
    const card = page.locator(`.final-card[data-makes="${EXAMPLES.find((k) => k === HEAP[0]!.makes)}"]`);
    await expect(card).toBeVisible();
    await expect(card.locator(".final-main")).toHaveCSS("opacity", "1");
    await expect(page.locator(".final-stage[data-live]")).toHaveCount(0);
    await expect(page.locator(".final-file:visible").first()).toBeVisible();
  },
  "/go/zoom": async (page) => {
    const section = page.locator("[data-zoom]");
    await expect(section).not.toHaveAttribute("data-live");
    await expect(section.locator(".go-zoom-plot svg")).toBeVisible();
    await expect(section.locator(".go-zoom-beat:visible")).toHaveCount(2);
    for (const part of await section.locator("[data-part], [data-end]").all()) await expect(part).toHaveCSS("opacity", "1");
    await expect(section.locator("[data-sky]")).toBeHidden();
    await expect(section.locator(".go-zoom-cv-line")).toHaveText(CV_PROJECT_LINE.replace(/\.$/, ""));
  },
  "/go/gallery": async (page) => {
    await expect(page.locator(".gal-walk")).not.toHaveAttribute("data-walk");
    await expect(page.locator(".gal-room")).toHaveCount(HUNG.length);
    for (const room of await page.locator(".gal-hang").all()) await expect(room).toBeVisible();
    await expect(page.locator(".gal-walk canvas")).toBeHidden();
  },
};

test("with less motion asked for each is a whole still page, and stays one", async ({ page }) => {
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of PAGES)
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path, { waitUntil: "networkidle" });
      // Longer than the heap waits before a file goes in by itself.
      if (path === "/go/final") await page.waitForTimeout(3_000);
      await still[path](page);
      expect(await sideways(page), `${path} at ${width}`).toBeLessThanOrEqual(0);
      const found = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target).join(", ")}`), `${path} at ${width}`).toEqual([]);
    }
});

test("with no script each is the same whole page, and its button takes the name along", async ({ browser, page }) => {
  const plain = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState(), viewport: { width: 320, height: 640 } });
  const p = await plain.newPage();
  for (const path of PAGES) {
    await p.goto(path);
    await still[path](p);
    const act = p.getByRole(path === "/go/gallery" ? "button" : "link", { name: "Build your exhbt" }).first();
    if (path === "/go/final") {
      // The heap is a group of radio buttons, and the stylesheet answers them.
      await p.locator(".final-pick").nth(1).focus();
      await p.keyboard.press("Space");
      await expect(p.locator(".final-card:visible")).toHaveAttribute("data-makes", HEAP[1]!.makes);
      await expect(p.locator(".final-yours")).toBeHidden();
    }
    await act.click();
    await expect(p).toHaveURL(new RegExp(`/build\\?with=go-${path.slice(4)}$`));
  }
  await plain.close();
});
