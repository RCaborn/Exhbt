import type { Page } from "@playwright/test";
import { PLAN_NAMES } from "../lib/entitlements";
import { emptyDoc, text, type ExhbtDoc } from "../lib/exhbt/blocks";
import { NEW_THEMES } from "../lib/every-theme";
import { portfolioHost } from "../lib/hosts";
import { contrastRatio } from "../lib/portfolio-themes";
import { expect, test } from "./editor-test";
import { freshName, openDoc, READY, sampleDoc, waitReady } from "./page-editor";

/*
 * The project editor as a new student meets it: an empty project in the look their exhbt has. Its example words are read
 * and pressed before anything is typed, so they are as easy to read as any other words, and a press on any line of them
 * puts the cursor in. axe leaves example words out.
 */

const EMPTY: ExhbtDoc = {
  ...emptyDoc(),
  flow: [{ step: "" }, { step: "" }, { step: "" }],
  sections: [
    { id: "flow", kind: "flow" },
    { id: "findings-1", kind: "findings", items: [[], []] },
    { id: "reflection-1", kind: "reflection", text: [] },
  ],
};

const hex = (colour: number[]) => `#${colour.slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("")}`;
const ratio = (ink: number[], ground: number[]) => contrastRatio(hex(ink), hex(ground));

/** The editor on a project of somebody whose exhbt has `look`. */
async function openIn(page: Page, look: string | null, doc: ExhbtDoc) {
  const username = freshName(`new${look ?? "none"}`);
  const res = await page.request.post("/dev/portfolio-parity", { data: { username, plan: "max", look, person: { name: "Maya Clarke" }, exhbts: [{ key: "a", slug: "a", doc, draft: true }], featured: null } });
  expect(res.status(), await res.text()).toBe(200);
  const { ids } = (await res.json()) as { ids: Record<string, string> };
  await page.goto(`/auth/dev?email=${username}@example.com&next=${encodeURIComponent(`/exhbts/${ids.a}/edit`)}`);
  await waitReady(page);
}

for (const look of [...NEW_THEMES.map((t) => t.id), "classic", "night"])
  test(`the example words of an empty project can be read: ${look}`, async ({ page }) => {
    for (const story of [false, true]) {
      await openIn(page, look, { ...EMPTY, ...(story ? { story } : {}) });
      const words = await page.locator(`${READY} article`).evaluate((article) => {
        const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const rgb = (colour: string) => {
          c.clearRect(0, 0, 1, 1);
          c.fillStyle = colour;
          c.fillRect(0, 0, 1, 1);
          return [...c.getImageData(0, 0, 1, 1).data];
        };
        const ground = (e: Element) => {
          for (let at: Element | null = e; at; at = at.parentElement) {
            const colour = rgb(getComputedStyle(at).backgroundColor);
            if (colour[3]! > 250) return colour;
          }
          return [255, 255, 255];
        };
        return [...article.querySelectorAll<HTMLElement>("textarea.xe-text, .xe-rest, .xe-rich-ph")]
          .filter((e) => e.checkVisibility() && !(e instanceof HTMLTextAreaElement && (e.value || !e.placeholder)))
          .map((e) => ({
            path: e.closest<HTMLElement>("[data-path]")!.dataset.path!,
            ink: rgb(getComputedStyle(e, e.tagName === "TEXTAREA" ? "::placeholder" : e.classList.contains("xe-rest") ? "::before" : null).color),
            ground: ground(e),
          }));
      });
      const paths = words.map((w) => w.path);
      expect(paths, "the last step's are among them").toContain("flow.2.step");
      expect(words.filter((w) => ratio(w.ink, w.ground) < 4.5).map((w) => `${w.path} ${ratio(w.ink, w.ground).toFixed(2)}`), story ? "as a story" : "in boxes").toEqual([]);
    }
  });

for (const look of ["exhbt2", "classic"])
  test(`a press on any line of the example words puts the cursor in: ${look}`, async ({ page }) => {
    await openIn(page, look, EMPTY);
    const fields = page.locator(`${READY} article [data-path]`);
    let lines = 0;
    const missed: string[] = [];
    for (let i = 0; i < (await fields.count()); i++) {
      const field = fields.nth(i);
      const path = (await field.getAttribute("data-path"))!;
      if (!/^(title|context|gap|flow\.\d+\.(step|detail)|sections\.\d+\.(title|text|items\.\d+))$/.test(path) || !(await field.isVisible()) || (await field.locator("[data-path]").count())) continue;
      await field.evaluate((e) => e.scrollIntoView({ block: "center" }));
      const box = async () => (await field.boundingBox())!;
      const line = await field.evaluate((e) => parseFloat(getComputedStyle(e.querySelector("p") ?? e).lineHeight));
      const rows = Math.max(1, Math.round((await box()).height / line));
      for (let row = 0; row < rows; row++) {
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        const b = await box();
        await page.mouse.click(b.x + Math.min(40, b.width / 2), b.y + ((row + 0.5) * b.height) / rows);
        lines++;
        if (!(await expect.poll(() => field.evaluate((e) => e === document.activeElement || e.contains(document.activeElement)), { timeout: 2_000 }).toBe(true).then(() => true, () => false))) missed.push(`${path}, line ${row + 1} of ${rows}`);
      }
    }
    expect(lines, "some take two lines").toBeGreaterThan(10);
    expect(missed).toEqual([]);
  });

test("the tile's two lines are asked for only in a look that has tiles", async ({ page }) => {
  await page.request.get("/dev/pages?set=tiles", { maxRedirects: 0 });
  for (const [look, asked] of [["exhbt2", 1], ["night", 0]] as const) {
    await openIn(page, look, EMPTY);
    await page.evaluate(() => window.__exhbtUi!.open("card"));
    const sheet = page.locator('dialog[data-sheet="card"]');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByLabel("Your result, in a few words"), look).toHaveCount(asked);
    await expect(sheet.getByLabel("The line under your result"), look).toHaveCount(asked);
  }
});

test("on Free nothing leads to the address kept for them, which opens for nobody, and the finish names it", async ({ page }) => {
  await page.request.get("/dev/portfolio-kind?kind=page", { maxRedirects: 0 });
  const name = freshName("keptfinish");
  const doc = sampleDoc("case-study");
  await openDoc(page, name, { ...doc, title: "Shorter lunch queues", gap: text("Would a second till cut the wait?") }, { plan: "free" });
  await expect(page.locator(`${READY} article`).getByRole("link", { name: /^All of .* work$/ })).toHaveAttribute("href", "/portfolio");
  await page.getByRole("button", { name: "Review and publish" }).click();
  await expect(page.locator('dialog[data-sheet="publish"] [data-finish="free"]')).toContainText(`${PLAN_NAMES.premium} puts it online at ${portfolioHost(name)}, so anyone you send its link to can open it.`);
});
