import type { PortfolioTheme } from "./portfolio-themes";

/** One line of the ring round a person's picture, in px at the size the theme draws it on a page. */
export type RingLine = { inset: boolean; blur: number; reach: number; colour: string };

/**
 * The ring of a new theme (`--pf-photo-ring`, a CSS box-shadow), as numbers for the places CSS doesn't reach: the tab
 * icon and the link's picture. Largest first, so each is drawn over the one behind it. None on an earlier look.
 */
export function ringOf(theme: PortfolioTheme): RingLine[] {
  const css = theme.parts?.vars["--pf-photo-ring"];
  if (!css || css === "none") return [];
  return css
    .split(/,(?![^(]*\))/)
    .map((line) => {
      const inset = /\binset\b/.test(line);
      const [, sizes = "", colour = ""] = /^((?:-?[\d.]+(?:px)?\s+){2,4})(.+)$/.exec(line.replace("inset", "").trim()) ?? [];
      const n = sizes.trim().split(/\s+/).map(parseFloat);
      return { inset, blur: n.length > 3 ? n[2]! : 0, reach: n.length > 3 ? n[3]! : (n[2] ?? 0), colour: colour.trim() };
    })
    .filter((l) => l.colour)
    .sort((a, b) => b.blur - a.blur || b.reach - a.reach);
}
