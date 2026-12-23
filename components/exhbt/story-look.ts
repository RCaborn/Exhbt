import type { CSSProperties } from "react";
import { graphPairs, graphVars } from "@/lib/graph-vars";
import { contrastRatio, type PortfolioTheme } from "@/lib/portfolio-themes";

/** Each new theme's heading face against Bricolage Grotesque, so a step's number and the finding look the same size in all of them. */
const FACE: Record<string, number> = { plate: 1.05, field: 0.96, drawing: 0.88, night2: 1.2, ledger2: 0.99, logbook: 0.85, gallery: 0.93 };

/** The page's own ground is another colour than the one a graph stands on, so the graph gets a plate of its own. */
export const plated = ({ palette: p }: PortfolioTheme): boolean => p.ground.toLowerCase() !== p.figure.toLowerCase();

/**
 * Whether the look's highlighter can be drawn behind words. A dark look's reads as a stain, one that is all but the
 * page's own colour can't be seen, and one that needs its own ink (Mono's black) can't sit under half a word. Those
 * underline instead.
 */
export const highlights = ({ palette: p }: PortfolioTheme): boolean =>
  contrastRatio(p.ground, "#ffffff") < 3 && contrastRatio(p.highlight, p.ground) >= 1.15 && contrastRatio(p.heading, p.highlight) >= 4.5;

/** What a story reads from a look besides the page's own variables: the line, which is the graph's own strong colour, and the pen. */
export function storyVars(theme: PortfolioTheme): CSSProperties {
  const g = graphVars(theme), { more, paper } = graphPairs(theme), p = theme.palette;
  const vars: Record<`--${string}`, string | number> = {
    "--st-line": g["--g-strong"],
    "--st-line-more": more.strong,
    "--st-line-paper": paper.strong,
    "--st-soft-line": g["--g-soft"],
    "--dk": FACE[theme.id] ?? 1,
    ...(highlights(theme) ? { "--st-pen": p.highlight } : { "--st-under": g["--g-strong"] }),
    ...(plated(theme) ? { "--st-plate": g["--g-ground"], "--pad": "12px" } : {}),
  };
  return vars as CSSProperties;
}
