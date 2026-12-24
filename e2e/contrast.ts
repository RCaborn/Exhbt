/**
 * What is on show under `at` and would be hard to see: words less than 4.5 to 1 against what is behind them, a graph's own
 * too, and the bars, stems, dots and lines of a graph less than 3 to 1. `ground` is the page's own colour, which in a
 * contrast theme is the reader's (black or white, as Playwright draws one). Runs in the browser:
 * page.evaluate(dimWords, { at: ".st", ground: "#000" }).
 */
export function dimWords({ at, ground }: { at: string; ground: string }) {
  /** Marks that are boxes: a contrast theme takes the colour off any box that isn't in one of its own. */
  const BOX = '[data-chart] span:is([style*="--chart-"], [class*="--chart-"]), .tc-stem, .tc-stack i, .tc-parts i';
  /** Marks that are drawn, which it leaves as they are. */
  const DRAWN = "svg .gx-m:not(.gx-under), [data-chart] svg :is(path, polyline, polygon, circle, rect):not(.tc-under, .tc-gap, .tc-ring, .tc-core, .tc-glow *)";
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  /** How light these colours are, each painted over the one before. */
  const light = (colours: string[]) => {
    for (const c of colours) {
      pen.fillStyle = c;
      pen.fillRect(0, 0, 1, 1);
    }
    const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const dim: string[] = [];
  let seen = 0, marks = 0;
  for (const root of document.querySelectorAll(at))
    for (const e of root.querySelectorAll("*")) {
      const own = [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()), box = e.matches(BOX), drawn = e.matches(DRAWN), mark = box || drawn;
      if ((!own && !mark) || e.closest("title, desc, style, script, .sr-only, .gx-sr, details:not([open]) > :not(summary)") || !e.checkVisibility({ visibilityProperty: true })) continue;
      // An open ring shows by its edge, and a hatched part by its lines.
      const css = getComputedStyle(e), paints = box ? [css.backgroundColor, css.backgroundImage.match(/rgba?\([^)]*\)/)?.[0]] : drawn ? [css.fill, css.stroke] : [e.closest("svg") ? css.fill : css.color];
      seen++;
      if (mark) marks++;
      // What is painted behind the middle of it.
      const b = e.getBoundingClientRect(), [x, y] = [b.left + b.width / 2, b.top + b.height / 2], under: string[] = [];
      for (let p: Element | null = box ? e.parentElement : e; p; p = p.parentElement) {
        const c = p.getBoundingClientRect();
        if (p === e || (c.left <= x && x <= c.right && c.top <= y && y <= c.bottom)) under.unshift(getComputedStyle(p).backgroundColor);
      }
      under.unshift(ground);
      const back = light(under), ratio = Math.max(...paints.filter((c) => c && c !== "none").map((c) => light([...under, c!])).map((lit) => (Math.max(lit, back) + 0.05) / (Math.min(lit, back) + 0.05)));
      if (ratio < (mark ? 3 : 4.5)) dim.push(`${mark ? `a mark, ${e.tagName.toLowerCase()}.${e.getAttribute("class") ?? ""}` : e.textContent!.trim().slice(0, 40)}: ${ratio.toFixed(1)}`);
    }
  return { seen, marks, dim };
}
