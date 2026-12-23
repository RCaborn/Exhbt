/*
 * Measures how wide each letter of each new theme's heading face runs, in a browser with the real faces, and writes
 * lib/name-widths.ts (decision 0047). A name is fitted to its page from these on the server, so no script is needed to
 * fit it and nothing moves once the page is drawn. Run it when a theme's heading face, weight or width changes:
 *   node scripts/name-widths.mjs http://localhost:3000
 * It needs the development server, for /dev/portfolio.
 */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const LOOKS = ["exhbt2", "plate", "field", "drawing", "night2", "ledger2", "logbook", "gallery"];
export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 -'.,&%£+−×/";

const base = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch();
const page = await browser.newPage();
page.setDefaultTimeout(180_000);
const rows = [];
for (const look of LOOKS) {
  await page.goto(`${base}/dev/portfolio?username=widths-${look.replace(/\d/, "")}&plan=max&count=1&look=${look}`, { waitUntil: "load", timeout: 180_000 });
  const widths = await page.evaluate(async (letters) => {
    const root = document.querySelector("[data-look]");
    const span = document.createElement("span");
    span.className = "pf-display";
    span.style.cssText = "position:absolute;visibility:hidden;white-space:pre;font-size:100px;letter-spacing:0;font-stretch:var(--pf-display-stretch);font-variant-numeric:normal";
    root.append(span);
    span.textContent = letters;
    const cs = getComputedStyle(span);
    // Every family in the list: Night's 1 comes from a file of its own (components/portfolio/themeFonts.ts).
    await Promise.all(cs.fontFamily.split(",").map((family) => document.fonts.load(`${cs.fontWeight} 100px ${family}`, letters)));
    await document.fonts.ready;
    const of = (s) => ((span.textContent = s), span.getBoundingClientRect().width);
    // Each letter between two others, so a space keeps its width.
    const pair = of("nn");
    return [...letters].map((c) => Math.round(of(`n${c}n`) - pair));
  }, LETTERS);
  rows.push(`  ${look}: "${widths.map((w) => w.toString(36).padStart(2, "0")).join("")}",`);
  console.log(look, widths.slice(0, 6).join(" "));
}
await browser.close();
writeFileSync(
  new URL("../lib/name-widths.ts", import.meta.url),
  `import type { NewThemeId } from "./portfolio-themes-new-types";

/*
 * How wide each letter of each new theme's heading face runs, in hundredths of its size, two characters of base 36 to a
 * letter, in the order of LETTERS. Written by scripts/name-widths.mjs from the faces themselves: run it, don't edit this.
 */
export const LETTERS = ${JSON.stringify(LETTERS)};
export const LETTER_WIDTHS: Record<NewThemeId, string> = {
${rows.join("\n")}
};
`,
);
