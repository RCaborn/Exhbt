import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { devices, expect, test, type Page } from "@playwright/test";
import { datedFolder } from "./fixtures/folder/load";
import { uniqueEmail } from "./helpers";
test.describe.configure({ timeout: 420_000, mode: "parallel" });
test("drop @probe", async ({ page, context }) => {
  await page.goto("/login");
  const said = await page.evaluate(async () => {
    const d = new DataTransfer();
    d.items.add(new File(["hello"], "a.txt"));
    const out: unknown[] = [["made", d.items.length, d.files.length]];
    let later: Promise<unknown> = Promise.resolve();
    document.body.addEventListener("drop", (e) => {
      const i = e.dataTransfer?.items[0];
      const entry = i?.webkitGetAsEntry?.() ?? null;
      out.push([!!e.dataTransfer, e.dataTransfer?.items.length, e.dataTransfer?.files.length, i?.kind, String(entry), i?.getAsFile()?.name]);
      if (entry) later = new Promise((r) => (entry as FileSystemFileEntry).file((f) => r("got " + f.name), (x) => r("no " + x)));
    });
    document.body.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: d }));
    out.push(await later);
    return out;
  });
  console.log("PROBE", JSON.stringify(said));
  await page.evaluate(() => addEventListener("offline", () => ((window as unknown as { off: number }).off = 1)));
  await context.setOffline(true);
  await page.waitForTimeout(500);
  console.log("PROBE offline", await page.evaluate(() => JSON.stringify([navigator.onLine, (window as unknown as { off?: number }).off])));
});
for (const [size, w, h] of [["laptop", 1280, 800], ["phone", 390, 844]] as const)
  test(`pictures ${size}`, async ({ browser }, info) => {
    const phone = size === "phone";
    const c = await browser.newContext({ ...(phone ? { ...devices["Pixel 7"], defaultBrowserType: undefined, deviceScaleFactor: 1.5 } : {}), viewport: { width: w, height: h } });
    const p = await c.newPage();
    p.on("pageerror", (e) => console.log("PROBE", size, "ERR", e.message));
    p.on("console", (m) => m.type() === "error" && console.log("PROBE", size, "console", m.text().slice(0, 300)));
    const shot = async (page: Page, n: string, full = true) => {
      await page.waitForTimeout(700);
      const t = full ? await page.evaluate(() => document.documentElement.scrollHeight) : h;
      if (full) await page.setViewportSize({ width: w, height: Math.max(h, t) });
      await page.waitForTimeout(250);
      const b = (await page.screenshot({ type: "jpeg", quality: 72 })).toString("base64");
      if (full) await page.setViewportSize({ width: w, height: h });
      for (let i = 0; i < b.length; i += 6000) console.log(`PIC ${size}-${n} ${i / 6000} ${b.slice(i, i + 6000)}`);
      console.log("PROBE", size, n, "sideways", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    };
    const dir = datedFolder("tidy", info.outputPath("in"));
    const all = (readdirSync(dir, { recursive: true }) as string[]).map((f) => path.join(dir, f)).filter((f) => statSync(f).isFile());
    const give = phone ? all : dir;
    await p.request.get("/dev/folder?set=on&next=/account");
    await p.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("pics"))}&next=/account`);
    await p.request.get("/dev/plan?plan=premium&next=/account");
    await p.goto("/exhbts/new");
    await shot(p, "1-chooser");
    await p.goto("/exhbts/new?start=folder");
    await expect(p.locator(phone ? "#folder-files:not([webkitdirectory])" : "#folder-files[webkitdirectory]")).toBeAttached();
    await shot(p, "2-choose");
    const box = p.locator("#folder-files");
    const bare = info.outputPath("bare");
    mkdirSync(bare);
    for (const f of ["Projects.zip", "scan.pages", "Notes.gdoc", "photo.jpg"]) writeFileSync(path.join(bare, f), "x");
    await box.setInputFiles(phone ? [path.join(bare, "Projects.zip")] : { name: "Projects.zip", mimeType: "application/zip", buffer: Buffer.from("x") }).catch(() => undefined);
    await shot(p, "2b-problem");
    await box.setInputFiles(phone ? readdirSync(bare).map((f) => path.join(bare, f)) : bare);
    await p.waitForSelector('[data-screen="projects"]');
    await shot(p, "2c-none-found");
    await p.getByRole("button", { name: phone ? "Choose other files" : "Choose another folder" }).click();
    await expect(p.locator(phone ? "#folder-files:not([webkitdirectory])" : "#folder-files[webkitdirectory]")).toBeAttached();
    let hold: null | (() => void) = null;
    let n = 0;
    await p.route("**/api/exhbts/draft", async (r) => {
      n++;
      if (n === 2) await new Promise<void>((d) => (hold = d));
      await (n === 3 ? r.fulfill({ status: 503, json: { error: "x", why: "ai" } }) : r.continue());
    });
    await p.locator("#folder-files").setInputFiles(give);
    await p.waitForSelector('[data-screen="projects"]');
    await shot(p, "3-projects");
    if ((await p.locator("[data-pile]").count()) > 1) {
      const second = p.locator("[data-pile]").nth(1);
      if (!phone) {
        await second.locator(".pile-art").hover();
        await shot(p, "3b-pile-lifted", false);
      }
      await second.locator("[data-count]").click();
      await shot(p, "4-pile-open");
      await second.locator(".file-row button").first().click();
      await shot(p, "5-file-menu", false);
      console.log("PROBE", size, "menu", await p.getByRole("menuitem").first().evaluate((el) => { const out: unknown[] = []; for (let e: HTMLElement | null = el as HTMLElement; e; e = e.parentElement) if (e.scrollTop) out.push([e.className.slice(0, 40), e.scrollTop, e.scrollHeight, e.clientHeight]); return JSON.stringify(out); }));
      await p.keyboard.press("Escape");
      await p.waitForTimeout(400);
      await second.locator("[data-count]").click();
    }
    await p.locator("[data-left-out]").click();
    await shot(p, "6-left-out");
    await p.locator("[data-left-out]").click();
    const boxes = await p.getByRole("checkbox").all();
    for (const b of boxes) if (!(await b.isChecked())) await b.click();
    await shot(p, "6b-ticked");
    await p.locator(".folder-buttons button").first().click();
    await p.locator("[data-draft] [aria-pressed]").nth(1).click();
    await p.waitForTimeout(1200);
    await shot(p, "7-drafting");
    if (boxes.length > 1) {
      while (!hold) await p.waitForTimeout(200);
      (hold as () => void)();
    }
    await p.waitForSelector("[data-draft] h2 a", { timeout: 90_000 });
    await shot(p, "8-end");
    const again = p.getByRole("button", { name: "Try again" });
    if (await again.count()) {
      await again.click();
      await p.waitForSelector("[data-draft] [data-state]", { state: "attached", timeout: 1 }).catch(() => undefined);
      await expect(again).toHaveCount(0);
      await p.waitForSelector("[data-draft] h2 a", { timeout: 90_000 });
      await shot(p, "9-end-all");
    }
    await c.close();
  });
