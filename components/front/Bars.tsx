import type { CSSProperties } from "react";
import { fmtMeasure } from "@/lib/exhbt/charts";
import { barsOf, type ExampleKey } from "@/lib/front/example-graphs";
import { graphVars } from "@/lib/graph-vars";
import { DEFAULT_THEME, type PortfolioTheme } from "@/lib/portfolio-themes";

/** A look's own ink and shades, under the names the stylesheet reads. */
function worn(theme: PortfolioTheme): CSSProperties {
  const v = graphVars(theme);
  return { color: v["--g-ink"], "--chart-soft": v["--g-soft"], "--chart-strong": v["--g-strong"] } as CSSProperties;
}

/**
 * Today's graph of an example project, as thin bars or as two dots on a line: what stands wherever the graph engine is off,
 * and under a story's steps until the story is here. One hue, two shades, every value printed. It takes the width and the
 * type size it is given. `plain` leaves the words out, for a picture. `theme` is the look it wears: put it on that look's
 * figure colour. `silent` hides it from a screen reader, where the words beside it already say it.
 */
export function Bars({ of, plain, theme, silent, className = "" }: { of: ExampleKey; plain?: boolean; theme?: PortfolioTheme; silent?: boolean; className?: string }) {
  const chart = barsOf(of);
  const box = { className: `front-chart ${className}`.trim(), "data-plain": plain || undefined, "aria-hidden": plain || silent || undefined, style: theme && theme !== DEFAULT_THEME ? worn(theme) : undefined };
  if (chart.kind === "beforeAfter") {
    const all = chart.rows.flatMap((r) => [r.before, r.after]);
    // Dots say where, not how much, so the scale leaves room at both ends for the numbers beside them.
    const low = Math.min(...all), high = Math.max(...all), room = (high - low) * 0.4;
    const at = (v: number) => `${(((v - low + room) / (high - low + 2 * room)) * 100).toFixed(1)}%`;
    // How far from its dot a number reaches, in the row's own type: the line under it stops there.
    const reach = (v: number) => (plain ? "0px" : `${(0.95 + fmtMeasure(v, chart.unit).length / 2).toFixed(2)}em`);
    return (
      <div {...box}>
        {!plain && (
          <>
            <p className="front-chart-title">{chart.title}</p>
            <p className="front-chart-key">
              <span>{chart.beforeLabel}</span>
              <span data-on>{chart.afterLabel}</span>
            </p>
          </>
        )}
        {chart.rows.map((r) => (
          <div key={r.label} className="front-chart-pair" style={{ "--x": at(r.before), "--y": at(r.after), "--x-reach": reach(r.before), "--y-reach": reach(r.after) } as CSSProperties}>
            {!plain && <span>{r.label}</span>}
            <i>
              <b>{!plain && fmtMeasure(r.before, chart.unit)}</b> <b data-on>{!plain && fmtMeasure(r.after, chart.unit)}</b>
            </i>
            {!plain && <em>+{Math.round(((r.after - r.before) / r.before) * 100)}%</em>}
          </div>
        ))}
      </div>
    );
  }
  const most = Math.max(...chart.rows.map((r) => r.value));
  return (
    <div {...box}>
      {!plain && <p className="sr-only">{chart.title}</p>}
      {chart.rows.map((r, i) => (
        <div key={r.label} className="front-chart-row" data-on={i === chart.highlight || undefined} style={{ "--v": `${((r.value / most) * 100).toFixed(1)}%` } as CSSProperties}>
          {!plain && (
            <>
              <span>{r.label}</span> <b>{fmtMeasure(r.value, chart.unit)}</b>
            </>
          )}
          <i />
        </div>
      ))}
    </div>
  );
}
