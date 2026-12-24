import localFont from "next/font/local";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { headingFamily } from "@/components/portfolio/themeFonts";

/*
 * The looks' heading faces for the small pictures of Alex's page (SmallPage.tsx). For universities shows all eight looks at
 * once and Pricing three, and the whole faces are 20 to 130 KB each. These hold the letters of Alex's name, initials and
 * found titles, at the one weight and width the look sets them in: 3 to 5 KB each, licence beside them. A letter that
 * isn't in one is drawn in the next family. e2e/front-plans.spec.ts checks that every letter used is in them.
 */
// (next/font reads these options at build time, so each call spells them out. The names here are the families' names on the
// page, so they are not the ones components/portfolio/themeFonts.ts gives the whole faces.)
const miniNewsreader = localFont({ src: "./fonts/newsreader.woff2", weight: "200 900", display: "swap", preload: false, adjustFontFallback: false });
const miniNunito = localFont({ src: "./fonts/nunito.woff2", weight: "200 900", display: "swap", preload: false, adjustFontFallback: false });
const miniPlex = localFont({ src: "./fonts/plex-sans.woff2", weight: "200 900", display: "swap", preload: false, adjustFontFallback: false });
const miniMono = localFont({ src: "./fonts/jetbrains-mono.woff2", weight: "200 900", display: "swap", preload: false, adjustFontFallback: false });
const miniInstrument = localFont({ src: "./fonts/instrument-serif.woff2", weight: "200 900", display: "swap", preload: false, adjustFontFallback: false });
const miniDrawing = localFont({ src: "./fonts/mona-sans-drawing.woff2", weight: "200 900", display: "swap", preload: false, adjustFontFallback: false });
const miniGallery = localFont({ src: "./fonts/mona-sans-gallery.woff2", weight: "200 900", display: "swap", preload: false, adjustFontFallback: false });

const SANS = '"Inter", system-ui, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';

/** The family a look's words take in a small picture. */
export function miniFamily(t: PortfolioTheme): string {
  switch (t.type.display) {
    case "newsreader": return `${miniNewsreader.style.fontFamily}, ${SERIF}`;
    case "nunito": return `${miniNunito.style.fontFamily}, ${SANS}`;
    case "plex-sans": return `${miniPlex.style.fontFamily}, ${SANS}`;
    case "jetbrains-mono": return `${miniMono.style.fontFamily}, ui-monospace, Menlo, Consolas, monospace`;
    case "instrument-serif": return `${miniInstrument.style.fontFamily}, ${SERIF}`;
    case "mona-sans": return `${(t.look === "gallery" ? miniGallery : miniDrawing).style.fontFamily}, ${SANS}`;
    // The site's own two, which are here already. Inter Tight stands as Inter: no look of today's set needs its own file.
    case "inter-tight": return SANS;
    default: return headingFamily(t);
  }
}
