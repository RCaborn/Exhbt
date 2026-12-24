import type { CSSProperties } from "react";
import { chartSummary, type Chart } from "@/lib/exhbt/charts";
import { graphPairs, graphVars, READER_VARS } from "@/lib/graph-vars";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { Sketch } from "./draw/sketch";

const DOT = /M[-\d.]+ [-\d.]+h\.01/g;
/** The finding's marks are drawn last, over the rest. */
const SHADES = ["quiet", "soft", "strong"] as const;

const CSS = `
.gs-ground{--g-strong:var(--chart-strong);--g-soft:var(--chart-soft);--g-quiet:var(--pf-faint);--g-ink:var(--pf-ink);--g-muted:var(--pf-soft);--g-strong-more:var(--pf-ink);--g-soft-more:var(--pf-soft);--g-strong-paper:var(--pf-ink);--g-soft-paper:var(--pf-soft)}
.gs{width:100%;min-width:0;font-family:var(--pf-font-body)}
.gs svg{display:block;width:100%;max-width:30rem;height:auto;margin-top:1rem;overflow:visible}
.gs path{fill:none;stroke:var(--c);stroke-linecap:round;stroke-linejoin:round}
.gs figcaption{font-size:.9375rem;font-weight:600;line-height:1.3;color:var(--g-ink);text-wrap:balance;overflow-wrap:anywhere}
@media (prefers-contrast:more){.gs{--g-strong:var(--g-strong-more)!important;--g-soft:var(--g-soft-more)!important}}
@media (forced-colors:active){.gs{${READER_VARS}}}
@media print{.gs{--g-strong:var(--g-strong-paper)!important;--g-soft:var(--g-soft-paper)!important;break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}}`;

/** The part of the 100 by 100 box the drawing stands in, with room for its widest mark: most graphs are wider than tall. */
function boxOf(s: Sketch): string {
  let y = 0, top = 100, foot = 0;
  for (const [, c, rest] of `${s.quiet}${s.soft}${s.guide}${s.strong}`.matchAll(/([MLHVhvlz])([^MLHVhvlz]*)/g)) {
    const n = (rest!.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (c === "H" || c === "h") continue;
    for (let i = 0; i < n.length; i += c === "V" || c === "v" ? 1 : 2) {
      const to = c === "V" || c === "v" ? n[i]! : n[i + 1]!;
      y = c === "v" || c === "l" ? y + to : to;
      top = Math.min(top, y);
      foot = Math.max(foot, y);
    }
  }
  return foot > top ? `-4 ${Math.floor(top - 5)} 108 ${Math.ceil(foot - top + 10)}` : "-4 -4 108 108";
}

const varsOf = (theme: PortfolioTheme) => {
  const { more, paper } = graphPairs(theme);
  return { ...graphVars(theme), "--g-strong-more": more.strong, "--g-soft-more": more.soft, "--g-strong-paper": paper.strong, "--g-soft-paper": paper.soft } as CSSProperties;
};

/**
 * A project's graph at card size on the person's page and a job link's page: the small drawing the server stored with the
 * recipe (`sketchOf`) under its finding. It has no axes, because the whole graph is one press away, and the sentence a
 * screen reader gets is the plain chart's. It imports no part of the engine, so a page drawn in the browser can use it. A
 * card is wider than a tile, so its marks are two thirds of the size components/graphs/draw/sketch.ts gives a tile's. One
 * that isn't told its theme takes the page's own graph shades.
 */
export function SketchView({ sketch: s, chart, theme }: { sketch: Sketch; chart: Chart; theme?: PortfolioTheme }) {
  const all = SHADES.flatMap((n) => s[n].match(DOT) ?? []).length, size = all <= 14 ? 4 : all <= 40 ? 2.8 : all <= 110 ? 2 : 1.4;
  const marks = (n: (typeof SHADES)[number]) => {
    const dots = s[n].match(DOT) ?? [], line = s[n].replace(DOT, ""), c = { "--c": `var(--g-${n})` } as CSSProperties;
    const wide = n !== "strong" ? size : dots.length <= 3 ? Math.max(4.2, size * 1.4) : size * 1.15;
    return [line && <path key={`${n}-l`} d={line} style={c} strokeWidth={0.9} />, dots.length > 0 && <path key={n} d={dots.join("")} style={c} strokeWidth={Math.round(wide * 10) / 10} />];
  };
  return (
    <figure className={theme ? "gs" : "gs gs-ground"} style={theme && varsOf(theme)}>
      <style href="exhbt-sketch" precedence="medium">
        {CSS}
      </style>
      <figcaption>{chart.title}</figcaption>
      <svg viewBox={boxOf(s)} role="img" aria-label={chartSummary(chart)}>
        {marks("quiet")}
        {marks("soft")}
        {s.guide && <path d={s.guide} style={{ "--c": "var(--g-ink)" } as CSSProperties} strokeWidth={1} vectorEffect="non-scaling-stroke" />}
        {marks("strong")}
      </svg>
    </figure>
  );
}
