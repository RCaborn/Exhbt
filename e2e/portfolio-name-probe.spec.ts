import { PORTFOLIO_PAGES } from "./fixtures/portfolio-pages";
import { buildAhead } from "./helpers";
import { fresh, seed, settle, test } from "./portfolio-editor";

// A scratch look: is Gallery's long name too wide only until its own face has come? Never committed.
const FULL = PORTFOLIO_PAGES.find((p) => p.name === "look-exhbt")!.fixture;
for (const look of ["gallery", "drawing", "exhbt2"])
  for (const i of [1, 2])
    test(`name probe ${look} ${i}`, async ({ page }) => {
      await buildAhead(page.request, ["/dev/portfolio-parity", "/p/nobody-here-yet"]);
      const person = { ...fresh(FULL, "nm"), look };
      await seed(page, { ...person, exhbts: person.exhbts.slice(0, 1), layout: null, featured: null, person: { ...person.person, name: "Wolfeschlegelsteinhausenbergerdorff", photo: false } });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/p/${person.username}`);
      const measure = () =>
        page.evaluate(() => {
          const el = document.querySelector<HTMLElement>(".nh-name > span")!;
          const cs = getComputedStyle(el);
          const range = document.createRange();
          range.selectNodeContents(el);
          const width = Math.max(...[...range.getClientRects()].map((r) => r.width));
          return { width: Math.round(width * 10) / 10, size: cs.fontSize, over: document.documentElement.scrollWidth - innerWidth, face: cs.fontFamily.slice(0, 60), here: document.fonts.check(`${cs.fontWeight} 20px ${cs.fontFamily.split(",")[0]}`), status: document.fonts.status, loading: [...document.fonts].filter((f) => f.status !== "unloaded").map((f) => `${f.family}:${f.status}`).join(" ") };
        });
      const first = await measure();
      await settle(page);
      console.log(`#### ${look} ${i}\nat once ${JSON.stringify(first)}\nsettled ${JSON.stringify(await measure())}\n####`);
    });
