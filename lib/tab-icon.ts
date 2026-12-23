import { ringOf } from "./photo-ring";
import type { PortfolioTheme } from "./portfolio-themes";

/** The nearest face every device has, since an icon can't load one. */
const FACE: Partial<Record<string, string>> = { plate: "Georgia, serif", night2: "Georgia, serif", logbook: "Menlo, Consolas, monospace" };

/**
 * The tab icon of a page in a new theme: its round picture with the initials in, 64 units across. A tab draws it 16px
 * wide, where the ring at its real share of the circle is thinner than a pixel, so each line of it is drawn at least 3 units.
 */
export function tabIcon(theme: PortfolioTheme, letters: string): string {
  const rings = ringOf(theme).filter((r) => !r.blur);
  const outer = rings.filter((r) => !r.inset);
  const inner = rings.find((r) => r.inset);
  const LINE = 3;
  // The lines outside the picture, from the edge in, then the picture itself.
  const circles = outer.map((r, i) => `<circle cx="32" cy="32" r="${32 - i * LINE}" fill="${r.colour}"/>`);
  const r = 32 - outer.length * LINE;
  const { avatar, avatarInk } = theme.palette;
  const line = inner ? `<circle cx="32" cy="32" r="${r - LINE / 2}" fill="none" stroke="${inner.colour}" stroke-width="${LINE}"/>` : "";
  const size = Math.round(r * (letters.length > 1 ? 0.84 : 1.05));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">${circles.join("")}<circle cx="32" cy="32" r="${r}" fill="${avatar}"/>${line}<text x="32" y="33" dominant-baseline="central" text-anchor="middle" font-family="${FACE[theme.look] ?? "Inter, Arial, Helvetica, sans-serif"}" font-weight="700" font-size="${size}" fill="${avatarInk}">${letters}</text></svg>`;
}
