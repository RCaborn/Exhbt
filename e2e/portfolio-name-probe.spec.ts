import { PORTFOLIO_PAGES } from "./fixtures/portfolio-pages";
import { buildAhead } from "./helpers";
import { fresh, seed, settle, test } from "./portfolio-editor";

// A scratch look: why is Gallery's long name wider on GitHub's machine than on ours? Never committed.
const FULL = PORTFOLIO_PAGES.find((p) => p.name === "look-exhbt")!.fixture;
test("name probe", async ({ page, browser }) => {
  await buildAhead(page.request, ["/dev/portfolio-parity", "/p/nobody-here-yet"]);
  const person = { ...fresh(FULL, "nm"), look: "gallery" };
  await seed(page, { ...person, exhbts: person.exhbts.slice(0, 1), layout: null, featured: null, person: { ...person.person, name: "Wolfeschlegelsteinhausenbergerdorff", photo: false } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/p/${person.username}`);
  await settle(page);
  const said = await page.evaluate(async () => {
    const el = document.querySelector<HTMLElement>(".nh-name > span")!;
    const cs = getComputedStyle(el);
    const out: string[] = [`weight ${cs.fontWeight} stretch ${cs.fontStretch} size ${cs.fontSize} spacing ${cs.letterSpacing} family ${cs.fontFamily} variation ${cs.fontVariationSettings} optical ${cs.fontOpticalSizing} synthesis ${cs.fontSynthesis} html ${el.innerHTML.slice(0, 200)}`];
    for (const sheet of document.styleSheets) for (const r of sheet.cssRules) if (r instanceof CSSFontFaceRule && /Mona/.test(r.cssText)) out.push(r.cssText.replace(/\s+/g, " ").slice(0, 330));
    const span = document.createElement("span");
    span.textContent = el.textContent;
    document.body.append(span);
    const at = (css: string) => { span.style.cssText = `position:absolute;white-space:nowrap;font-family:${cs.fontFamily};${css}`; const s = parseFloat(getComputedStyle(span).fontSize); return (span.getBoundingClientRect().width / s).toFixed(3); };
    for (const s of [75, 100]) for (const px of [18, 26.6834, 39.4, 100]) for (const r of ["auto", "optimizeLegibility", "geometricPrecision"]) { const css = `font-weight:850;font-stretch:${s}%;font-size:${px}px;letter-spacing:-.03em;text-rendering:${r}`; at(css); await document.fonts.ready; out.push(`${css} ${at(css)}`); }
    const was = document.documentElement.scrollWidth - innerWidth;
    el.style.textRendering = "geometricPrecision";
    await new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d)));
    out.push(`the page is ${was}px too wide as it stands, ${document.documentElement.scrollWidth - innerWidth}px with geometricPrecision; the name ${el.getBoundingClientRect().width} ${el.getBoundingClientRect().right}`);
    span.style.cssText = `position:absolute;white-space:nowrap;font-family:Arial;font-size:100px`;
    out.push(`Arial ${span.getBoundingClientRect().width / 100}`);
    return out;
  });
  console.log(`#### name ${browser.version()}\n${said.join("\n")}\n####`);
});
