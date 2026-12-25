import { expect, test, type Page } from "@playwright/test";
import { NEW_THEMES, themeById } from "../lib/every-theme";
import { FONTS, type FontKey, type PortfolioTheme } from "../lib/portfolio-themes";
import { NOT_A_LOOK } from "../lib/plan-rules";
import { asItWas } from "./as-it-was";
import { startBlank } from "./add-exhbt";

/*
 * The new themes' switch and rules in the app itself (decision 0047): what can be saved with it off and on, what a new
 * account's page starts on and when that is stored, the plan's line, paper, and the faces each theme's page downloads.
 * The rules themselves are in e2e/themes-new.spec.ts. /dev/themes stands in for the variable and the day, for one browser.
 */

const stamp = () => Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 100);
const set = async (page: Page, to: string) => expect((await page.request.get(`/dev/themes?set=${to}`, { maxRedirects: 0 })).status()).toBe(307);
/** Every account in development is made when the server starts, so with this day each is a new one. */
const NEW_ACCOUNTS = "on&from=2020-01-01";

async function seed(page: Page, look: string, extra = "") {
  const username = `th${look.replace(/[^a-z]/g, "").slice(0, 8)}${stamp()}`;
  const res = await page.request.get(`/dev/portfolio?username=${username}&plan=max&look=${look}&count=1${extra}`, { maxRedirects: 0 });
  expect(res.status(), await res.text()).toBe(307);
  return username;
}
const shown = (page: Page) => page.locator("[data-portfolio-home]").first();
const signIn = (page: Page, email: string, next: string) => page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`);

/** On the step builder, presses an earlier look and sends `theme` in its place: what the server says to someone who asks for it. */
async function askFor(page: Page, theme: string) {
  await expect(page.locator("[data-ready=true] [data-testid=preview]")).toBeAttached();
  const press = (await page.locator("[data-testid=preview] [data-portfolio-home]").getAttribute("data-theme")) === "night" ? "mono" : "night";
  await page.route("**/portfolio*", (route) => {
    const body = route.request().postData() ?? "";
    return route.request().headers()["next-action"] && body.includes(`"themeId":"${press}"`) ? route.continue({ postData: body.replace(`"themeId":"${press}"`, `"themeId":"${theme}"`) }) : route.fallback();
  });
  // With the new themes on, the earlier looks are under their own heading, and a press only tries one: "Use" is what saves.
  const tries = await page.locator("[data-themes-step]").count();
  if (tries && !(await page.locator(`[data-theme-option="${press}"]`).isVisible())) await page.getByText("Earlier looks").click();
  await page.locator(`[data-theme-option="${press}"]`).click();
  if (tries) await page.getByRole("button", { name: new RegExp(`^Use ${themeById(press)!.name}$`) }).click();
}

test.describe("The switch, in the app", () => {
  // Each opens four or five screens, and the first one to ask for a screen waits while it is built.
  test.slow();

  test("off, a new theme can't be saved; on, it can, and the page keeps it with the switch off again", async ({ page }) => {
    const username = await seed(page, "mono");
    await set(page, "off");
    await signIn(page, `${username}@example.com`, "/portfolio?step=look");
    await askFor(page, "night2");
    await expect(page.getByText(NOT_A_LOOK).first()).toBeVisible();
    await page.goto(`/p/${username}`);
    await expect(shown(page)).toHaveAttribute("data-theme", "mono");

    await page.unrouteAll();
    await set(page, "on");
    await page.goto("/portfolio?step=look");
    await askFor(page, "night2");
    await expect(page.getByTestId("save-status")).toHaveText("Saved");
    await set(page, "off");
    await page.goto(`/p/${username}`);
    await expect(shown(page)).toHaveAttribute("data-theme", "night2");
    // And in the builder, where its other settings still save.
    await page.unrouteAll();
    await page.goto("/portfolio?step=look");
    await expect(page.locator("[data-testid=preview] [data-portfolio-home]")).toHaveAttribute("data-theme", "night2");
  });

  test("a new account's page starts on the new Exhbt, and is stored on it when they start their first project", async ({ page }) => {
    const email = `new-${stamp()}@example.com`;
    const preview = page.locator("[data-testid=preview] [data-portfolio-home]");
    await set(page, NEW_ACCOUNTS);
    await signIn(page, email, "/portfolio?step=look");
    await expect(preview).toHaveAttribute("data-theme", "exhbt2");
    // Looking stores nothing: with the switch off, it is today's Exhbt.
    await set(page, "off");
    await page.goto("/portfolio?step=look");
    await expect(preview).toHaveAttribute("data-theme", "exhbt");

    await set(page, NEW_ACCOUNTS);
    await startBlank(page);
    await page.waitForURL(/\/exhbts\/[^/]+\/edit/);
    await set(page, "off");
    await page.goto("/portfolio?step=look");
    await expect(preview).toHaveAttribute("data-theme", "exhbt2");
  });

  test("an account from before the day starts on today's Exhbt, whatever they make", async ({ page }) => {
    await set(page, "on&from=2099-01-01");
    await signIn(page, `old-${stamp()}@example.com`, "/exhbts");
    await startBlank(page);
    await page.waitForURL(/\/exhbts\/[^/]+\/edit/);
    await page.goto("/portfolio?step=look");
    await expect(page.locator("[data-testid=preview] [data-portfolio-home]")).toHaveAttribute("data-theme", "exhbt");
  });

  test("the plan's line about looks loses its colours with the switch on, on pricing, home and for universities", async ({ page }) => {
    await asItWas(page);
    for (const path of ["/pricing", "/", "/universities"]) {
      await set(page, "off");
      await page.goto(path);
      await expect(page.getByText("Every look for your exhbt, in every colour", { exact: true }).first(), path).toBeVisible();
      await set(page, "on");
      await page.goto(path);
      await expect(page.getByText("Every look for your exhbt", { exact: true }).first(), path).toBeVisible();
      await expect(page.getByText("in every colour"), path).toHaveCount(0);
    }
  });

  test("/dev/themes says no to anything it doesn't know", async ({ page }) => {
    for (const q of ["set=yes", "", "set=on&from=soon"]) expect((await page.request.get(`/dev/themes?${q}`, { maxRedirects: 0 })).status(), q).toBe(400);
  });
});

/** The names a face loads under. Plate's italic is a file of the app's own, named after its variable in themeFonts.ts. */
const family = (k: FontKey) => (k === "bricolage" ? "Bricolage Grotesque Variable" : k === "newsreader-italic" ? "newsreaderItalic" : FONTS[k].label);
/** What a page may download: its look's faces, and the site's own two, which every page has. */
const facesOf = (t: PortfolioTheme) => {
  const w = t.parts?.words;
  const faces = new Set(["bricolage" as const, "inter" as const, t.type.display, t.type.body, ...(w ? [w.axis.face, w.note.face, w.area.face, w.second] : [])].map(family));
  // Instrument Serif's figure 1 is a file of its own (themeFonts.ts).
  return faces.has(family("instrument-serif")) ? faces.add("nightFigures") : faces;
};
const loaded = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    return [...new Set([...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/^["']|["']$/g, "")))];
  });

test.describe("Each new theme's page", () => {
  for (const t of NEW_THEMES) {
    test(`${t.id}: draws in its own colours, downloads its own faces and no others, and prints on white`, async ({ page }) => {
      const username = await seed(page, t.id, "&rich=1&with=open-banking");
      for (const path of [`/p/${username}`, `/p/${username}/open-banking`]) {
        await page.goto(path);
        const root = page.locator(`[data-look="${t.look}"]`).first();
        await expect(root).toBeVisible();
        const value = (name: string) => root.evaluate((el, n) => getComputedStyle(el).getPropertyValue(n).trim(), name);
        expect(await value("--pf-finding-colour")).toBe(t.parts!.vars["--pf-finding-colour"]);
        const faces = await loaded(page);
        expect(faces.filter((f) => !facesOf(t).has(f)), path).toEqual([]);
        expect(faces, path).toContain(family(t.type.display));
        await page.emulateMedia({ media: "print" });
        expect(await value("--pf-ground")).toBe("#ffffff");
        expect(await value("--g-ground")).toBe("#ffffff");
        await page.emulateMedia({ media: "screen" });
      }
    });
  }

  test("Night's 1 and ±, and the Vietnamese and Yoruba letters its face lacks, come from two files of its own, and no other letter does", async ({ page }) => {
    await page.goto(`/p/${await seed(page, "night2")}`);
    const root = page.locator("[data-look]").first();
    await expect(root).toBeVisible();
    await root.evaluate((el) => el.append(Object.assign(document.createElement("p"), { id: "ones", className: "pf-display", textContent: "±11% l\u1ec5\u1ecb\u1ecd\u0300\u1e63" })));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    // How many signs each downloaded file drew: the ± and the two ones; "% l"; and ễ, ị, ọ with its grave, and ṣ. Asked again until all have come.
    await expect
      .poll(async () => {
        const { root: doc } = await cdp.send("DOM.getDocument");
        const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: doc.nodeId, selector: "#ones" });
        const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
        return fonts.map((f) => (f.isCustomFont ? f.glyphCount : `${f.glyphCount} in ${f.familyName}`)).sort();
      })
      .toEqual([3, 3, 5]);
  });

  test("Exhbt's marks are firmer for a reader who asks for more contrast, and an earlier look asks for no new face", async ({ page }) => {
    const username = await seed(page, "exhbt2");
    await page.emulateMedia({ contrast: "more" });
    await page.goto(`/p/${username}`);
    const many = () => page.locator("[data-look]").first().evaluate((el) => getComputedStyle(el).getPropertyValue("--pf-many-colour").trim());
    expect(await many()).toBe("#179274");
    await page.emulateMedia({ contrast: "no-preference" });
    expect(await many()).toBe("#3dcc9f");

    await page.goto(`/p/${await seed(page, "classic")}`);
    expect((await loaded(page)).filter((f) => !facesOf(themeById("classic")!).has(f))).toEqual([]);
  });
});
