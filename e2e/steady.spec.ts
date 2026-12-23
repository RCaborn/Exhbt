import { expect, test, type Page } from "@playwright/test";

// What a page has drawn stays where it is while the rest arrives: first our two typefaces, which the device's own letters stand
// in for until then (app/typeface-stand-ins.css), and then its scripts.

/** A page's words: what each heading, sentence and link says, where it starts and how tall it is. The same words twice are told apart by their number. */
const words = (page: Page) =>
  page.evaluate(() => {
    const met = new Map<string, number>();
    return [...document.querySelectorAll<HTMLElement>("h1, h2, h3, p, li, a, button")]
      .filter((e) => e.checkVisibility() && e.textContent?.trim())
      .map((e) => {
        const text = e.textContent!.trim().slice(0, 40);
        const nth = met.get(text) ?? 0;
        met.set(text, nth + 1);
        const box = e.getBoundingClientRect();
        return { text: nth ? `${text} (${nth + 1})` : text, y: Math.round(box.y + scrollY), tall: Math.round(box.height) };
      });
  });

/** Hold a kind of file back, as a slow connection does. `come()` lets them through; `asked()` counts them. */
async function hold(page: Page, files: RegExp) {
  let come!: () => void;
  let asked = 0;
  const held = new Promise<void>((done) => (come = done));
  await page.route(files, async (route) => {
    asked++;
    await held;
    await route.continue();
  });
  return { come, asked: () => asked };
}

/** Two frames on, whatever has come has been drawn. */
const drawn = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

/** Safari's engine doesn't call its typefaces ready until the whole page has loaded, so never ask this with the scripts held back. */
const typefacesDrawn = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await drawn(page);
};

for (const [size, width, height, deviceScaleFactor] of [["laptop", 1440, 900, 1], ["phone", 390, 844, 3]] as const)
  test.describe(`on a ${size}`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor });
    for (const path of ["/", "/pricing", "/demo", "/demo/power-demand", "/login"])
      test(`${path}: nothing on the first screen moves as the typefaces arrive`, async ({ page }) => {
        const typefaces = await hold(page, /\.woff2?(\?|$)/);
        await page.goto(path, { waitUntil: "domcontentloaded" });
        await expect(page.locator("h1").first()).toBeVisible();
        await expect.poll(typefaces.asked, "the page asks for its typefaces").toBeGreaterThan(1);
        // Chromium on Linux rounds each letter's width to a whole dot of the screen; phones and people's laptops don't. In a long line it adds up to a pixel.
        await page.evaluate(() => void (document.body.style.textRendering = "geometricPrecision"));
        const before = (await words(page)).filter((w) => w.y < height);
        typefaces.come();
        await typefacesDrawn(page);
        const after = new Map((await words(page)).map((w) => [w.text, w]));
        expect(before.length, "words on the first screen").toBeGreaterThan(4);
        const moved = before.flatMap((was) => {
          const now = after.get(was.text);
          return now && Math.abs(now.y - was.y) <= 4 && Math.abs(now.tall - was.tall) <= 4 ? [] : [`${was.text}: from ${was.y}, ${was.tall} tall, to ${now?.y}, ${now?.tall} tall`];
        });
        expect(moved).toEqual([]);
      });
  });

// A browser asks the rule declared last first. Were the stand-ins ever to come after the real ones, they would be used for good.
test("once the typefaces are here, every word is drawn in them", { tag: "@safari" }, async ({ page }) => {
  const urls: string[] = [];
  page.on("request", (r) => void (/\.woff2(\?|$)/.test(r.url()) && urls.push(r.url())));
  await page.goto("/pricing");
  await typefacesDrawn(page);
  const faces = [
    { family: "Bricolage Grotesque Variable", weight: "600", file: /bricolage-grotesque-latin-opsz-normal/ },
    { family: "Inter", weight: "400", file: /inter-latin-400-normal/ },
    { family: "Inter", weight: "500", file: /inter-latin-500-normal/ },
    { family: "Inter", weight: "600", file: /inter-latin-600-normal/ },
  ].map(({ file, ...face }) => ({ ...face, url: urls.find((u) => file.test(u)) }));
  expect(faces.filter((f) => !f.url), "files this page never asked for").toEqual([]);
  const widths = await page.evaluate(async (faces) => {
    const wide = (family: string, weight: string) => {
      const line = document.createElement("span");
      line.textContent = "Could a small charity plan its volunteer shifts from its own records?";
      line.style.cssText = `position:absolute;white-space:nowrap;font:${weight} 32px "${family}"`;
      document.body.append(line);
      const width = line.getBoundingClientRect().width;
      line.remove();
      return width;
    };
    const seen: { face: string; page: number; file: number }[] = [];
    for (const [i, { family, weight, url }] of faces.entries()) {
      // The same file under a name of its own: how wide the line is when it is surely drawn in it.
      document.fonts.add(await new FontFace(`Sure ${i}`, `url("${url}")`, { weight: "200 800" }).load());
      seen.push({ face: `${family} ${weight}`, page: wide(family, weight), file: wide(`Sure ${i}`, weight) });
    }
    return seen;
  }, faces);
  for (const w of widths) expect(Math.abs(w.page - w.file), `${w.face}: ${w.page}px on the page, ${w.file}px in its own file`).toBeLessThan(0.5);
});

test("the roadmap's first question stays where it was drawn as its scripts run, on a phone", { tag: "@safari" }, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // Its typefaces never come, so the scripts are all that could move anything.
  await page.route(/\.woff2?(\?|$)/, (route) => route.abort());
  const scripts = await hold(page, /\/_next\/static\/.*\.js(\?|$)/);
  await page.goto("/roadmap/new", { waitUntil: "domcontentloaded" });
  const question = page.locator("#step-1");
  const top = async () => (await question.boundingBox())!.y;
  await expect(question).toBeVisible();
  await expect.poll(scripts.asked, "the page asks for its scripts").toBeGreaterThan(1);
  await drawn(page);
  const before = await top();
  await expect(page.locator("form[data-ready]"), "nothing has run yet").toHaveCount(0);
  scripts.come();
  await expect(page.locator("form[data-ready]")).toBeVisible();
  await drawn(page);
  expect(Math.abs((await top()) - before), "how far the question moved").toBeLessThan(1);
});
