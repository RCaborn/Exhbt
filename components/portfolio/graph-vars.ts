import type { FontKey, PortfolioTheme } from "@/lib/portfolio-themes";

/**
 * A new theme's values under the names the graph engine reads (decision 0046, THEME_VARS in lib/graphs/limits.ts, which
 * says what each one is for). An earlier look sets none, and the engine falls back to the look's own colours.
 *
 * Soft is the many, strong is the finding, quiet is what was left out. `--g-dot` is a width where the theme holds a
 * radius, so it is twice the crowded mark's.
 */
export function graphVars(t: PortfolioTheme, family: Record<FontKey, string>): Record<`--g-${string}`, string> {
  const { vars: v, words } = t.parts!;
  const p = t.palette;
  const axis = v["--pf-axis-style"];
  return {
    "--g-ground": p.figure,
    "--g-ink": p.ink,
    "--g-muted": p.soft,
    "--g-faint": v["--pf-axis-colour"],
    "--g-grid": p.line,
    "--g-strong": v["--pf-finding-colour"],
    "--g-soft": v["--pf-many-colour"],
    "--g-quiet": v["--pf-missed-colour"],
    "--g-font": family[words.note.face],
    "--g-font-figures": family[t.type.display],
    "--g-dot": `${Number(v["--pf-crowd-size"]) * 2}px`,
    "--g-soft-shape": v["--pf-many-shape"],
    "--g-strong-shape": v["--pf-finding-shape"],
    "--g-quiet-shape": v["--pf-missed-shape"],
    "--g-cap": v["--pf-result-line-cap"],
    "--g-guide-dash": v["--pf-guide-dash"],
    "--g-frame": ["ticks", "scalebar", "wall"].includes(axis) ? "transparent" : v["--pf-axis-colour"],
    // Wider on squared paper, so its lines stop short of the words.
    "--g-halo": axis === "paper" ? "7.5px" : "5px",
    "--g-wide": String(words.noteWidth),
    "--g-hair": "1px",
    "--g-line": `${v["--pf-result-line-width"]}px`,
    "--g-tip": v["--pf-readout-ground"],
    // The theme's edge is drawn as part of its shadow.
    "--g-tip-edge": "transparent",
    "--g-tip-shadow": v["--pf-readout-edge"],
    "--g-radius": v["--pf-readout-radius"],
    "--g-focus": v["--pf-focus"],
  };
}
