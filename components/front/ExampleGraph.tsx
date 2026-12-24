import type { CSSProperties } from "react";
import { CSS } from "@/components/graphs/css";
import { layout, readLook } from "@/components/graphs/draw";
import { checked } from "@/components/graphs/drawn";
import { graphOf, type GraphKey } from "@/lib/front/example-graphs";
import { graphPairs, graphVars } from "@/lib/graph-vars";
import { frontGraphs } from "@/lib/front/preview";
import { DEFAULT_THEME, type PortfolioTheme } from "@/lib/portfolio-themes";
import { Bars } from "./Bars";

/** The widths a graph can be drawn for. The stylesheet shows the widest that fits the box, and knows these four (.front-graph in front.css). */
type Width = 320 | 480 | 700 | 1000;

const drawn = new Map<string, { svg: string; said: string[]; w: number }>();
/** One drawing, kept: a cloud of three thousand marks takes 50 ms. */
export function draw(of: GraphKey, theme: PortfolioTheme, w: number, words: boolean, height?: number) {
  const vars = graphVars(theme);
  const look = readLook((n) => vars[n as `--g-${string}`]);
  const key = [of, w, words, height, JSON.stringify(look)].join(" ");
  const had = drawn.get(key);
  if (had) return had;
  const { recipe, rows } = graphOf(of);
  const graph = checked(recipe, rows);
  // The rows are ours and in this repo, so this is a mistake in them, and a test's to find (e2e/front-rules.spec.ts).
  if (!graph) throw new Error(`The example's graph "${of}" doesn't agree with its rows`);
  let id = 5381;
  for (const c of key) id = (id * 33) ^ c.charCodeAt(0);
  const { svg, said } = layout(graph, w, { look, words, height, id: `x${(id >>> 0).toString(36)}` });
  const now = { svg, said, w };
  // A page asks for a handful of sizes. This only stops a mistake from filling the server.
  if (drawn.size > 200) drawn.clear();
  drawn.set(key, now);
  return now;
}

/**
 * A graph of the example, drawn on the server by the graph engine while its switch is on, and today's bars while it is off.
 * No script goes with it. The essay has no bars, so with the engine off it is nothing at all.
 *
 *   widths   the widths to draw it at, from 320, 480, 700 and 1000. The box shows the widest that fits. Each adds to the page
 *            (4 to 16 KB, compressed), so name only the ones its box can be.
 *   height   the height in pixels of each of those, in order. Left out, each takes the height it needs.
 *   plain    a picture with no words, fitted to the box. Give one width and one height. As it is, a cloud is thinned to 400
 *            marks, for something small (under 3 KB). "full" keeps every mark, for something large.
 *   theme    the look it wears. Put it on that look's figure colour.
 *   silent   a screen reader passes it by, where the words beside it already say it.
 */
export function ExampleGraph({
  of,
  widths = [320, 700],
  height = [],
  plain = false,
  theme = DEFAULT_THEME,
  silent = false,
  className = "",
}: {
  of: GraphKey;
  widths?: readonly Width[];
  height?: readonly number[];
  plain?: boolean | "full";
  theme?: PortfolioTheme;
  silent?: boolean;
  className?: string;
}) {
  if (!frontGraphs()) return of === "essay" ? null : <Bars of={of} plain={Boolean(plain)} theme={theme} silent={silent} className={className} />;
  const { more, paper } = graphPairs(theme);
  const vars = { ...graphVars(theme), "--g-strong-more": more.strong, "--g-soft-more": more.soft, "--g-strong-paper": paper.strong, "--g-soft-paper": paper.soft } as CSSProperties;
  const sizes = widths.map((w, i) => draw(of, theme, w, plain !== true, height[i]));
  return (
    <div className={`graph front-graph ${className}`.trim()} data-plain={plain ? String(plain) : undefined} style={vars} aria-hidden={silent || undefined}>
      <style href="exhbt-graph" precedence="medium">
        {CSS}
      </style>
      {sizes.map(({ svg, said, w }, i) => (
        <div key={w} data-from={i ? w : undefined} data-to={sizes[i + 1]?.w} style={plain ? undefined : { maxWidth: `${Math.round(w * 1.25)}px` }}>
          <div dangerouslySetInnerHTML={{ __html: svg }} />
          {!plain && said.length > 0 && <p className="front-graph-lines">{said.map((s) => `${s}.`).join(" ")}</p>}
        </div>
      ))}
    </div>
  );
}
