/**
 * The words on show under `at` that would be hard to read: less than 4.5 to 1 against what is behind them. `ground` is the
 * page's own colour, which in a contrast theme is the reader's (black, as Playwright draws a dark one). A graph's words are
 * part of its drawing, so they are left to the graph's own tests. Runs in the browser: page.evaluate(dimWords, { at: ".st", ground: "#000" }).
 */
export function dimWords({ at, ground }: { at: string; ground: string }) {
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
  let seen = 0;
  for (const root of document.querySelectorAll(at))
    for (const e of root.querySelectorAll("*")) {
      const own = [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
      if (!own || e.closest("svg, style, script, .sr-only, details:not([open]) > :not(summary)") || !e.checkVisibility({ visibilityProperty: true })) continue;
      seen++;
      const under: string[] = [ground];
      for (let p: Element | null = e; p; p = p.parentElement) under.splice(1, 0, getComputedStyle(p).backgroundColor);
      const [a, b] = [light([...under, getComputedStyle(e).color]), light(under)], ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) dim.push(`${e.textContent!.trim().slice(0, 40)}: ${ratio.toFixed(1)}`);
    }
  return { seen, dim };
}
