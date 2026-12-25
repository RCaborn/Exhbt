import { figureRoom, graphPairs as pairsOfLook, graphVars as varsOfLook, mix, type PortfolioTheme } from "./portfolio-themes";

/**
 * What the graph engine reads on a person's page (decision 0046; THEME_VARS in lib/graphs/limits.ts says what each name is
 * for). An earlier look's values are worked out in lib/portfolio-themes.ts. A new theme (decision 0047) brings its own:
 * soft is the many, strong is the finding, quiet is what was left out. The two faces come from the page (`themeStyle`).
 */
export function graphVars(t: PortfolioTheme): Record<`--g-${string}`, string> {
  if (!t.parts) return varsOfLook(t);
  const { vars: v, words } = t.parts;
  const p = t.palette;
  const axis = v["--pf-axis-style"];
  return {
    "--g-ground": p.figure,
    "--g-ink": p.ink,
    "--g-muted": p.soft,
    "--g-faint": v["--pf-axis-colour"],
    // Gallery's line is made for its painted wall. On the white print it would be as loud as a mark.
    "--g-grid": axis === "wall" ? mix(p.figure, p.ink, 0.12) : p.line,
    "--g-strong": v["--pf-finding-colour"],
    "--g-soft": v["--pf-many-colour"],
    "--g-quiet": v["--pf-missed-colour"],
    // A width where the theme holds a radius, so it is twice the crowded mark's.
    "--g-dot": `${Number(v["--pf-crowd-size"]) * 2}px`,
    "--g-soft-shape": v["--pf-many-shape"],
    "--g-strong-shape": v["--pf-finding-shape"],
    "--g-quiet-shape": v["--pf-missed-shape"],
    "--g-cap": v["--pf-result-line-cap"],
    "--g-guide-dash": v["--pf-guide-dash"],
    "--g-frame": ["ticks", "scalebar", "wall"].includes(axis) ? "transparent" : v["--pf-axis-colour"],
    // Wider on squared paper, so its lines stop short of the words.
    "--g-halo": axis === "paper" ? "7.5px" : "5px",
    // Never under 1: until a narrow face has loaded, its words are in Inter and need Inter's room.
    "--g-wide": String(Math.max(1, words.noteWidth)),
    ...figureRoom(t.type.display, words.note.face),
    "--g-hair": "1px",
    "--g-line": `${v["--pf-result-line-width"]}px`,
    // The readout's glass is the engine's own, over the theme's ground. The theme's edge is drawn as part of its shadow.
    "--g-tip-edge": "transparent",
    "--g-tip-shadow": v["--pf-readout-edge"],
    "--g-radius": v["--pf-readout-radius"],
    "--g-focus": v["--pf-focus"],
  };
}

/** The strong and soft shades for a reader who asks for more contrast, and for white paper. */
export function graphPairs(t: PortfolioTheme): Record<"more" | "paper", { strong: string; soft: string }> {
  if (!t.parts) return pairsOfLook(t);
  const { vars, contrast, paper } = t.parts;
  const pair = (over: typeof paper | undefined) => ({
    strong: over?.vars?.["--pf-finding-colour"] ?? vars["--pf-finding-colour"],
    soft: over?.vars?.["--pf-many-colour"] ?? vars["--pf-many-colour"],
  });
  return { more: pair(contrast), paper: pair(paper) };
}

/**
 * The same names in a reader's own contrast theme, whatever the look. A browser puts its words and boxes in the reader's
 * colours by itself and leaves a drawing alone, so without these a graph keeps the look's ink on the reader's black page.
 */
export const READER_VARS =
  "--g-ground:Canvas!important;--g-ink:CanvasText!important;--g-muted:CanvasText!important;--g-faint:CanvasText!important;--g-grid:color-mix(in srgb,CanvasText 35%,Canvas)!important;--g-frame:color-mix(in srgb,CanvasText 60%,Canvas)!important;--g-strong:CanvasText!important;--g-soft:GrayText!important;--g-quiet:color-mix(in srgb,GrayText 75%,Canvas)!important";

/** A look whose page is another colour than its graphs puts the graph at the end of a story on a plate (decision 0053). */
export const plated = ({ palette: p }: PortfolioTheme): boolean => p.ground.toLowerCase() !== p.figure.toLowerCase();
