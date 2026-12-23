/*
 * What each of the eight new themes sets beyond the variables every look has (`themeStyle` in
 * components/portfolio/themeFonts.ts; decision 0047). The names, and what each one is for. The values are in
 * lib/portfolio-themes-new.ts, and the type below makes every theme set every name.
 *
 * Only the type is used by the app, so none of this reaches a browser.
 *
 * Sizes of marks are in CSS pixels with no unit: they are read by whatever draws a graph. A name ending in -wide is
 * the same thing on a laptop (from 860px); the one without it is the phone's, and an inline style can't hold a media query.
 */

/** Text sizes are "size/line height", to go straight into `font`: `font: 600 var(--pf-type-name) var(--font-display)`. */
const TYPE = {
  name: "The person's name. A theme's largest: a long name is fitted down from it.",
  intro: "The line about them under the name.",
  status: "Where they are and what they're looking for.",
  "tile-title": "A project's title on the home page.",
  "tile-word": "The result inside that title, where a theme sets it larger (Gallery). The title's own size otherwise.",
  "tile-text": "The sentence under it.",
  title: "The title on a project's own page.",
  lead: "The summary under that title.",
  number: "The main number.",
  "number-words": "The words beside the main number.",
  heading: "A heading inside a project.",
  key: "What each mark on a graph means.",
  foot: "The sign-off at the foot of the page.",
  next: "The next project's title.",
} as const;

const TILE = {
  "photo-size": "The round picture's width.",
  "tile-gap": "Between tiles: rows, then columns.",
  "tile-pad": "Inside a tile.",
  "tile-spans": "How many of 12 columns each tile takes, in order, then again from the start.",
  "tile-words": "Where the first tile's words sit against its graph: above, below, left or right.",
  "tile-words-rest": "The same for the tiles after it.",
  "tile-graph": "How tall the first tile's graph is.",
  "tile-graph-rest": "The same for the tiles after it.",
} as const;

/** Every kind of mark: the shape it is drawn as, its size and the weight of its line (0 is filled), and how solid it is. */
const MARKS = {
  "many-shape": "The many: every measurement that isn't the finding. disc, ring, cross, saltire, diamond, square, stroke, slash, tri or tridown.",
  "many-size": "A disc's or a ring's radius; half the width or height of any other shape.",
  "many-weight": "The line it is drawn with. 0 is filled.",
  "many-alpha": "How solid.",
  "many-blend": "How overlapping marks add up: normal, multiply or screen.",
  "many-colour": "Its colour. 3:1 on the graph (Exhbt's is the one exception, lib/portfolio-themes-new.ts).",
  "crowd-shape": "The many on a crowded graph, drawn smaller and fainter so that where they pile up shows.",
  "crowd-size": "As many-size.",
  "crowd-weight": "As many-weight.",
  "crowd-alpha": "As many-alpha.",
  "crowd-blend": "As many-blend.",
  "crowd-colour": "As many-colour.",
  "crowd-fill": "How solid the inside of an open shape is.",
  "missed-shape": "The ones left out of the comparison: not found, not counted.",
  "missed-size": "As many-size.",
  "missed-weight": "As many-weight.",
  "missed-colour": "A grey of the theme's own. 3:1 on the graph.",
  "finding-shape": "The marks the result is about.",
  "finding-size": "As many-size, and always larger.",
  "finding-weight": "As many-weight.",
  "finding-colour": "4.5:1 on the graph.",
  "finding-gap": "How far the graph's ground shows round it.",
  "finding-edge": "The width of a line round it. 0 is none.",
  "finding-edge-colour": "That line's colour.",
  "finding-glow": "How far a halo reaches (Night). 0 is none.",
  "finding-glow-alpha": "How solid the halo is at its middle.",
  "finding-core": "The size of a lighter point inside it (Night). 0 is none.",
  "finding-core-colour": "That point's colour.",
  "outlier-shape": "A value that went badly wrong.",
  "outlier-size": "As many-size.",
  "outlier-weight": "As many-weight.",
  "outlier-colour": "4.5:1 on the graph.",
  "outlier-gap": "As finding-gap.",
} as const;

const LINES = {
  "result-line-colour": "The line the result is read from.",
  "result-line-width": "Its width.",
  "result-line-cap": "How it ends: round, butt or square.",
  "result-line-gap": "The width of the ground drawn under it, so it reads over marks.",
  "other-line-width": "The line it is compared with.",
  "other-line-dash": "That line's dashes.",
  "guide-colour": "A line that says what a value would be, such as no change.",
  "guide-width": "Its width.",
  "guide-dash": "Its dashes, or none.",
  "guide-alpha": "How solid.",
} as const;

const AXES = {
  "axis-style": "How the axes are drawn: ticks (Exhbt), frame (Plate), ell (Field), ruler (Drawing), scalebar (Night), rows (Ledger), paper (Logbook) or wall (Gallery).",
  "axis-colour": "The axis line and its ticks.",
  "axis-room-left": "Room for the figures down the side.",
  "axis-room-foot": "Room for the figures along the foot.",
  "axis-font": "The figures along an axis, as a whole `font` value.",
  "axis-track": "Their letter spacing.",
  "axis-stretch": "Their width.",
} as const;

const NOTES = {
  "note-end": "How a note's leader meets the mark: line, dot, curve, arrow, ring, shelf, open or heavy.",
  "note-font": "A note on a graph, as a whole `font` value.",
  "note-track": "Its letter spacing.",
  "note-case": "Its case.",
  "note-stretch": "Its width.",
  "area-font": "The name of an area on a graph, as a whole `font` value.",
  "area-track": "Its letter spacing.",
  "area-case": "Its case.",
  "area-stretch": "Its width.",
  "number-dress": "What is drawn round the main number: stroke (a flat stroke behind it), none, tag, dimension (a dimension line under it), double (a double rule), box or huge.",
} as const;

const GLASS = {
  "glass-tint": "The see-through ground of anything that floats over the page.",
  "glass-blur": "How far what is behind it is blurred.",
  "glass-saturate": "And how much its colour is lifted.",
  "glass-edge": "The lit edge and the shadow, as a whole `box-shadow` value.",
  "glass-radius": "Its corners.",
  "glass-solid": "The ground for a reader who asks for less transparency or more contrast, and for a browser that can't blur.",
  "readout-ground": "The panel that says what a mark is: its ground,",
  "readout-edge": "its edge and shadow,",
  "readout-radius": "and its corners.",
} as const;

const SURFACES = {
  focus: "The focus ring. 3:1 on the ground.",
  scheme: "light or dark, for `color-scheme`.",
  "photo-ring": "The ring round the profile picture, as a whole `box-shadow` value.",
  "tile-shadow": "A tile's edge and shadow, as a whole `box-shadow` value.",
  "button-height": "The main button's height.",
  "button-shadow": "Its edge and shadow, as a whole `box-shadow` value.",
  "radius-swatch": "The corners of the theme's own small picture in a list of themes.",
  "title-weight": "The weight of a project's title.",
  "display-stretch": "The width of the heading face, for Mona Sans.",
  "name-case": "The case the name is set in.",
  "font-second": "The second voice: the line about them, summaries, the words beside a number. Plate's is an italic; the body face otherwise.",
} as const;

export const THEME_VARS = { ...TYPE, ...TILE, ...MARKS, ...LINES, ...AXES, ...NOTES, ...GLASS, ...SURFACES };

type Fonts = "axis-font" | "note-font" | "area-font" | "font-second";
type Paired = keyof typeof TYPE | keyof typeof TILE;
type Name<T extends string> = T extends keyof typeof TYPE ? `--pf-type-${T}` : `--pf-${T}`;

/** The names whose values are written out for each theme. The four faces are left to themeStyle, which knows each face's real name. */
export type ThemeVar = Name<Exclude<keyof typeof THEME_VARS, Fonts>> | `${Name<Paired>}-wide`;
/** Every name a new theme sets. */
export type AnyThemeVar = ThemeVar | Name<Fonts>;

/** Every name, for the script that writes the values and the test that checks them. */
export const themeVarNames = (): string[] =>
  Object.keys(THEME_VARS).flatMap((k) => (k in TYPE ? [`--pf-type-${k}`, `--pf-type-${k}-wide`] : k in TILE ? [`--pf-${k}`, `--pf-${k}-wide`] : [`--pf-${k}`]));
