import { IBM_Plex_Sans, Instrument_Serif, Inter_Tight, JetBrains_Mono, Mona_Sans, Newsreader, Nunito } from "next/font/google";
import localFont from "next/font/local";
import { chartWash, contrastRatio, DEFAULT_THEME, redressed, type FontKey, type PortfolioTheme } from "@/lib/portfolio-themes";
import { graphVars } from "@/lib/graph-vars";
import type { WordFace } from "@/lib/portfolio-themes-new-types";
import type { AnyThemeVar } from "@/lib/theme-vars";

/*
 * The faces a portfolio look can use besides the site's own Bricolage Grotesque and Inter
 * (decision 0018). Variable fonts, latin and latin-ext (names with accents), no preload: each is an
 * @font-face rule, and a browser downloads a file only when text on the page uses that face, so a
 * portfolio fetches its own look's faces and no others. The builder's look step shows every look,
 * so it fetches them all.
 */
// (next/font reads these options at build time, so each call spells them out.)
const interTight = Inter_Tight({ subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const newsreader = Newsreader({ subsets: ["latin", "latin-ext"], style: ["normal"], axes: ["opsz"], display: "swap", preload: false });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const plexSans = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const nunito = Nunito({ subsets: ["latin", "latin-ext"], display: "swap", preload: false });

// The new themes' faces (decision 0047). Mona Sans with its width axis: Drawing and Gallery set their headings narrow.
const monaSans = Mona_Sans({ subsets: ["latin", "latin-ext"], axes: ["wdth"], display: "swap", preload: false });
const instrumentSerif = Instrument_Serif({ subsets: ["latin", "latin-ext"], weight: "400", style: ["normal", "italic"], display: "swap", preload: false });
// Plate's italic, under a name of its own. Asked for through Newsreader above it would join that family, and the italic
// words on a Classic page, which the browser slants today, would change. Google's file, with its licence beside it.
const newsreaderItalic = localFont({ src: "./fonts/newsreader-italic.woff2", weight: "200 800", style: "italic", display: "swap", preload: false, adjustFontFallback: false });
// Instrument Serif draws its 1 like its l, so "11%" reads as two letters, and has no ±. Night takes the figure from Libre
// Caslon Condensed, at the size that matches Instrument's others, and a ± made of Instrument's own + and −: a file of 744
// bytes, for those two characters and nothing else.
const nightFigures = localFont({
  src: "./fonts/night-figures.woff",
  weight: "400",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "unicode-range", value: "U+31, U+B1" },
    { prop: "size-adjust", value: "95%" },
  ],
});
// It has no Vietnamese or Yoruba letters either (ễ, ọ), and its names came out in two hands. These are Newsreader's, at weight
// 410 and narrowed to 72%, which gives them Instrument's own stems and widths, with the tone marks that sit on ọ and ẹ:
// 10 KB, fetched only for a name that needs them.
const nightLetters = localFont({
  src: "./fonts/night-letters.woff2",
  weight: "400",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+100-24F, U+259, U+2BC, U+300-302, U+304, U+30C, U+1E00-1EFF" }],
});

const SANS = '"Inter", system-ui, sans-serif';
const FAMILY: Record<FontKey, string> = {
  bricolage: `"Bricolage Grotesque Variable", ${SANS}`,
  inter: SANS,
  "inter-tight": `${interTight.style.fontFamily}, ${SANS}`,
  newsreader: `${newsreader.style.fontFamily}, Georgia, "Times New Roman", serif`,
  "jetbrains-mono": `${jetbrainsMono.style.fontFamily}, ui-monospace, Menlo, Consolas, monospace`,
  "plex-sans": `${plexSans.style.fontFamily}, ${SANS}`,
  nunito: `${nunito.style.fontFamily}, ${SANS}`,
  "newsreader-italic": `${newsreaderItalic.style.fontFamily}, ${newsreader.style.fontFamily}, Georgia, "Times New Roman", serif`,
  "mona-sans": `${monaSans.style.fontFamily}, ${SANS}`,
  "instrument-serif": `${nightFigures.style.fontFamily}, ${instrumentSerif.style.fontFamily}, ${nightLetters.style.fontFamily}, Georgia, "Times New Roman", serif`,
};

/** The CSS font-family for a face. */
export const fontFamily = (key: FontKey) => FAMILY[key];

/** The CSS font-family for a look's headings. */
export const headingFamily = (t: Pick<PortfolioTheme, "type">) => FAMILY[t.type.display];

/**
 * Everything a look sets, as CSS custom properties on the wrapper of a portfolio page (the home
 * page's root, the exhbt page's frame). One set, decision 0018:
 *   --pf-*      the page: ground, text, rules, cards, wells, buttons, ticks, pills, the highlight,
 *               the flowchart's last box, initials, the editing page's error colour, corners,
 *               faces (the names of decision 0016 kept)
 *   --band-*    the best-work band
 *   --chart-*   the graphs' two shades and their ramp
 *   --font-display  the heading face (the site's own variable, so every heading inside follows)
 *   --g-*       the graph engine's names (lib/graph-vars.ts), on a new theme only
 * A new theme sets more --pf-* names besides: marks, lines, axes, notes, glass, the type scale and the tiles
 * (lib/theme-vars.ts says what each is for).
 * The exhbt page's --xp-* names (decision 0022) and the graphs' text colours are read from these
 * in globals.css (`[data-look]`), so a look defines each colour once.
 */
export function themeStyle(t: PortfolioTheme): React.CSSProperties {
  const p = t.palette;
  const s = t.shape;
  return {
    "--pf-ground": p.ground,
    "--pf-ink": p.ink,
    "--pf-heading": p.heading,
    "--pf-soft": p.soft,
    "--pf-faint": p.faint,
    "--pf-line": p.line,
    "--pf-rule": p.rule,
    "--pf-edge": p.edge,
    "--pf-card": p.card,
    "--pf-well": p.well,
    "--pf-well-edge": p.wellEdge,
    "--pf-figure": p.figure,
    "--pf-accent": p.link,
    "--pf-button-bg": p.button,
    "--pf-button-text": p.buttonInk,
    "--pf-action": p.action,
    "--pf-action-ink": p.actionInk,
    "--pf-action-hover": p.actionHover,
    "--pf-highlight": p.highlight,
    "--pf-highlight-ink": p.highlightInk,
    "--pf-tick": p.tick,
    "--pf-tick-ink": p.tickInk,
    "--pf-pill": p.pill,
    "--pf-pill-ink": p.pillInk,
    "--pf-pill-edge": p.pillEdge,
    "--pf-flow-end": p.flowEnd,
    "--pf-flow-end-ink": p.flowEndInk,
    "--pf-flow-end-soft": p.flowEndSoft,
    "--pf-avatar": p.avatar,
    "--pf-avatar-ink": p.avatarInk,
    "--pf-error": p.error,
    "--pf-radius": s.radius,
    "--pf-radius-lg": s.radiusLarge,
    "--pf-radius-box": s.radiusBox,
    "--pf-radius-pill": s.radiusPill,
    "--pf-radius-button": s.radiusButton,
    "--pf-edge-width": s.edgeWidth,
    "--pf-rule-style": s.ruleStyle,
    "--font-display": FAMILY[t.type.display],
    "--pf-font-body": FAMILY[t.type.body],
    "--pf-font-lead": FAMILY[t.type[t.type.lead]],
    "--pf-display-weight": String(t.type.displayWeight),
    "--pf-tracking": t.type.tracking,
    "--band-bg": p.band,
    "--band-text": p.bandInk,
    "--band-soft": p.bandSoft,
    "--band-accent": p.bandAccent,
    "--band-edge": p.bandEdge,
    // The band's photo stand-in (PortfolioHeader on the demo reads these names).
    "--band-initials-bg": p.avatar,
    "--band-initials-text": p.avatarInk,
    "--chart-strong": p.chartStrong,
    "--chart-soft": p.chartSoft,
    "--chart-1": p.chartRamp[0],
    "--chart-2": p.chartRamp[1],
    "--chart-3": p.chartRamp[2],
    "--chart-4": p.chartRamp[3],
    "--chart-wash": chartWash(p),
    ...(t.parts ? { ...newVars(t.parts), ...graphVars(t), "--g-font": FAMILY[t.parts.words.note.face], "--g-font-figures": FAMILY[t.type.display] } : {}),
  } as React.CSSProperties;
}

/** What only a new theme sets: its own variables, and its faces by the names they load under. */
function newVars({ words, vars }: NonNullable<PortfolioTheme["parts"]>): Record<AnyThemeVar, string> {
  const font = (w: WordFace) => `${w.italic ? "italic" : "normal"} ${w.weight} ${w.size}px/1.2 ${FAMILY[w.face]}`;
  return { ...vars, "--pf-axis-font": font(words.axis), "--pf-note-font": font(words.note), "--pf-area-font": font(words.area), "--pf-font-second": FAMILY[words.second] };
}

/**
 * The attributes that go with themeStyle: which look (and colourway) it is, whether its ground is
 * dark (print resets it to paper), and its layout treatments, which globals.css and the components
 * read. `data-theme` keeps the stored id for tests and for decision 0022's selectors. `data-theme-set` is on a new theme
 * only, for the rules every new theme shares.
 */
export function lookAttrs(t: PortfolioTheme): Record<string, string> {
  return {
    "data-look": t.look,
    "data-theme": t.id,
    "data-hero": t.treatment.hero,
    "data-band": t.treatment.band,
    "data-work": t.treatment.work,
    ...(isDark(t) ? { "data-dark": "true" } : {}),
    ...(t.set === "new" ? { "data-theme-set": "new" } : {}),
  };
}

const isDark = (t: PortfolioTheme) => contrastRatio(t.palette.ground, "#ffffff") > 3;

/**
 * What a look changes on paper, as a rule to put on the page beside themeStyle, or null when it prints as it is. The
 * look's values are inline, so these need !important, and they are worked out from data rather than written by hand.
 *
 * An earlier look: a dark one takes the default look's colours, so a printout isn't a page of black ink; a light one is null.
 * A new theme: its own paper version, and its firmer colours for a reader who asks for more contrast (Exhbt's marks).
 */
export function printStyle(t: PortfolioTheme): string | null {
  if (t.parts) {
    const here = `[data-look="${t.look}"]`;
    const rules = [
      t.parts.contrast && `@media (prefers-contrast:more){${here}{${changes(t, redressed(t, "contrast"))}}}`,
      `@media print{${here}{${changes(t, redressed(t, "paper"))}}}`,
    ];
    return rules.filter(Boolean).join("");
  }
  if (!isDark(t)) return null;
  const light = Object.entries(themeStyle(DEFAULT_THEME))
    .filter(([k]) => k.startsWith("--pf-") || k.startsWith("--band-") || k.startsWith("--chart-"))
    .filter(([k]) => !/radius|font|weight|tracking|edge-width|rule-style/.test(k))
    .map(([k, v]) => `${k}:${v} !important`)
    .join(";");
  return `@media print{[data-look][data-dark]{${light}}}`;
}

/** The variables that are different in `b`, as declarations. */
function changes(a: PortfolioTheme, b: PortfolioTheme): string {
  const was = themeStyle(a) as Record<string, string>;
  return Object.entries(themeStyle(b)).filter(([k, v]) => was[k] !== v).map(([k, v]) => `${k}:${v} !important`).join(";");
}
