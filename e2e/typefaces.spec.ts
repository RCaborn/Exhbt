import { expect, test, type Page } from "@playwright/test";

// Our two typefaces, and the device's own letters that stand in for them until they arrive (app/typeface-stand-ins.css).

/** A page's text, whole: what each heading, sentence and link says, where it starts and how tall it is. */
const words = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("h1, h2, h3, p, li, a, button")]
      .filter((e) => e.checkVisibility() && e.textContent?.trim())
      .map((e) => {
        const box = e.getBoundingClientRect();
        return { text: e.textContent!.trim().slice(0, 40), y: Math.round(box.y + scrollY), tall: Math.round(box.height) };
      }),
  );

/** Hold the typefaces' files back, as a slow connection does. `come()` lets them through; `asked()` counts them. */
async function hold(page: Page) {
  let come!: () => void;
  let asked = 0;
  const held = new Promise<void>((done) => (come = done));
  await page.route(/\.woff2?(\?|$)/, async (route) => {
    asked++;
    await held;
    await route.continue();
  });
  return { come, asked: () => asked };
}

const drawn = (page: Page) => page.evaluate(() => document.fonts.ready.then(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))));

for (const [size, width, height] of [["laptop", 1440, 900], ["phone", 390, 844]] as const)
  for (const path of ["/", "/pricing", "/demo", "/demo/power-demand", "/login"])
    test(`${path} on a ${size}: nothing on the first screen moves when the typefaces arrive`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const files = await hold(page);
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(page.locator("h1").first()).toBeVisible();
      await expect.poll(files.asked, "the page asks for its typefaces").toBeGreaterThan(1);
      const before = await words(page);
      files.come();
      await drawn(page);
      const after = await words(page);
      expect(after.map((w) => w.text), "the same words, before and after").toEqual(before.map((w) => w.text));
      const moved = after.map((w, i) => ({ ...w, was: before[i]! })).filter((w) => w.y < height && (Math.abs(w.y - w.was.y) > 4 || Math.abs(w.tall - w.was.tall) > 4));
      expect(moved, "moved, or changed height").toEqual([]);
    });

// A browser asks the rule declared last first. Were the stand-ins ever to come after the real ones, they would be used for good.
test("once the typefaces are here, every word is drawn in them", { tag: "@safari" }, async ({ page }) => {
  const urls: string[] = [];
  page.on("request", (r) => void (/\.woff2(\?|$)/.test(r.url()) && urls.push(r.url())));
  await page.goto("/pricing");
  await drawn(page);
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
