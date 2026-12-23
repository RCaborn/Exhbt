import type { CSSProperties } from "react";
import { GRAPH_CSS } from "@/components/graphs/draw/css";
import { headingFamily } from "@/components/portfolio/themeFonts";
import { demoOwner } from "@/lib/exhbt";
import { EXAMPLES, foundTitle, type ExampleKey } from "@/lib/front/example-graphs";
import { graphVars } from "@/lib/graph-vars";
import { graphsOn } from "@/lib/graphs-switch";
import { contrastRatio, DEFAULT_THEME, type PortfolioTheme } from "@/lib/portfolio-themes";
import { Bars } from "./Bars";
import { draw } from "./ExampleGraph";
import "./small-page.css";

const CLOUDS: readonly ExampleKey[] = ["small-planets", "galaxy-distances"];
/** Some faces are drawn larger or smaller than the others at the same size. */
const SIZE: Partial<Record<PortfolioTheme["type"]["display"], number>> = { newsreader: 1.06, "instrument-serif": 1.16, "jetbrains-mono": 0.8, "mona-sans": 1.08 };

/** One graph's marks alone, as a symbol: no axes and no words, in the colours of whatever uses it. */
function symbolOf(of: ExampleKey) {
  const cloud = CLOUDS.includes(of);
  const { svg } = draw(of, DEFAULT_THEME, 320, cloud, cloud ? 257 : 190);
  // A cloud keeps its two thousand marks only when it is drawn with its words, so its box is cut to its frame.
  const frame = cloud && svg.match(/gx-frame" d="M([\d.]+) ([\d.]+)V([\d.]+)H([\d.]+)"/)?.slice(1).map(Number);
  const box = frame ? `${frame[0]} ${frame[1]} ${frame[3] - frame[0]} ${frame[2] - frame[1]}` : svg.match(/viewBox="([^"]+)"/)![1];
  const marks = svg
    .replace(/^<svg[^>]*>|<\/svg>$/g, "")
    .replace(/<g data-layer="ground">.*?<\/g>|<g class="gx-till-\w+">.*?<\/g>|<text.*?<\/text>|<path class="[^"]*(?:gx-till-\w+|gx-lead)"[^>]*>/g, "")
    // A small graph's marks are made larger, or they would be too fine to see.
    .replace(/--w:([\d.]+px)/g, "--w:calc($1*var(--mark,1))");
  return `<symbol id="front-${of}" viewBox="${box}" preserveAspectRatio="none">${marks}</symbol>`;
}

/** The four graphs a page's SmallPages share. Put it on the page once, before them. */
export function SmallGraphs() {
  if (!graphsOn()) return null;
  return (
    <>
      <style href="exhbt-graph-marks" precedence="medium">
        {GRAPH_CSS}
      </style>
      <svg className="front-mini-marks" aria-hidden focusable="false" dangerouslySetInnerHTML={{ __html: EXAMPLES.map(symbolOf).join("") }} />
    </>
  );
}

/**
 * Alex's page as a small picture in one look: its first project large, the other three under it. Everything in it is sized
 * by its width. Its words are drawn by the stylesheet, so a screen reader, a search and a copy pass them by. `order` is the
 * projects, the first one first. The page needs <SmallGraphs /> once. For the server only: a look's data is large.
 */
export function SmallPage({ theme, order = EXAMPLES, className = "" }: { theme: PortfolioTheme; order?: readonly ExampleKey[]; className?: string }) {
  const p = theme.palette, v = theme.parts?.vars, g = graphVars(theme);
  // A graph hangs on a print of its own where the page is painted and the print isn't.
  const print = contrastRatio(p.ground, p.figure) > 1.5;
  const look = {
    "--mini-ground": p.ground, "--mini-ink": p.heading, "--mini-soft": p.soft, "--mini-line": p.line, "--mini-figure": p.figure,
    "--mini-avatar": p.avatar, "--mini-avatar-ink": p.avatarInk, "--mini-ring": v?.["--pf-photo-ring"], "--mini-round": theme.photo === "square" ? "0" : "50%",
    "--mini-face": headingFamily(theme), "--mini-weight": theme.type.displayWeight, "--mini-size": SIZE[theme.type.display],
    "--mini-stretch": v?.["--pf-display-stretch"], "--mini-case": v?.["--pf-name-case"],
    "--g-ground": g["--g-ground"], "--g-soft": g["--g-soft"], "--g-strong": g["--g-strong"], "--g-quiet": g["--g-quiet"],
  } as CSSProperties;
  const graph = (of: ExampleKey) => (
    <div className="front-mini-graph" data-of={CLOUDS.includes(of) ? "cloud" : "days"}>
      {graphsOn() ? (
        <svg focusable="false">
          <use href={`#front-${of}`} />
        </svg>
      ) : (
        <Bars of={of} plain theme={theme} silent />
      )}
    </div>
  );
  const [lead, ...rest] = order;
  return (
    <div className={`front-mini ${className}`.trim()} style={look} data-print={print || undefined} aria-hidden>
      <div className="front-mini-page">
        <div className="front-mini-top">
          <i data-t={demoOwner.name.split(" ").map((w) => w[0]).join("")} />
          <div>
            <b data-t={demoOwner.name} />
            <span data-t={demoOwner.headline} />
          </div>
        </div>
        <div className="front-mini-lead">
          <b data-t={foundTitle(lead)} />
          {graph(lead)}
        </div>
        <div className="front-mini-rest">
          {rest.map((of) => (
            <div key={of}>
              <b data-t={foundTitle(of)} />
              {graph(of)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
