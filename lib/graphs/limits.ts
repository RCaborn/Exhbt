/**
 * The graph engine's plain constants: what is drawn, stored and said at most, the mark shapes and the
 * theme's variables. Apart from recipe.ts so the script a reader's browser loads doesn't carry zod.
 */

/**
 * Caps on what is drawn, stored and said. Word caps are checked by code, never by cutting: a
 * title over its cap is replaced by code's own, a note or a test line over its cap is left off.
 */
export const PLOT_LIMITS = {
  /** Words the model may write. */
  titleWords: 12,
  noteWords: 8,
  testedWords: 16,
  /** Words in view at laptop width before anything is pressed, the numbers on the scales left out. */
  seenWords: 40,
  nameWords: 4,
  /** Supporting graphs beside the main one. */
  also: 2,
  /** A column, group or row name on the page. Same as CHART_LIMITS.labelChars. */
  nameChars: 40,
  quoteChars: 160,
  /** The card: characters in all, facts, stated numbers, values listed per group column, sample rows. */
  cardChars: 6000,
  cardFacts: 40,
  cardStated: 30,
  cardLevels: 8,
  cardSampleRows: 3,
  /**
   * Rows drawn: on a container wider than 480px, and at or under it. The phone's rows are the
   * first `rowsPhone` of the same thinned order, so one drawing serves both: the rest sit in a
   * second path that a container query hides.
   */
  rows: 6000,
  rowsPhone: 2000,
  /** Rows kept inside the project's own document. More go to one stored file. */
  inlineRows: 400,
  /** The stored file, as JSON before compression (6,000 rows of three columns measured 103 KB, 46 KB gzipped). Rows are thinned until it fits. */
  fileBytes: 128_000,
  /** Columns kept: x, up to three y, the group and the row label. */
  columns: 6,
  /** Rows that keep their label (the highlighted set first). */
  labelledRows: 400,
  /** Facts kept with the project: the ones its words and marks use. */
  facts: 24,
  /** The tile's sketch: marks, and bytes of path data in all. */
  sketchMarks: 400,
  sketchBytes: 4000,
  /** Questions the simple version may ask. */
  questions: 3,
  /** A share of fewer rows than this prints as "5 of 6", with no percentage. (It was 5 in the first design; six people a side is too few as well.) */
  shareRows: 10,
} as const;

/** The shapes a mark can take. A theme names one for each shade; the drawing writes the path for it. */
export const SHAPES = ["disc", "ring", "cross", "saltire", "diamond", "square", "stroke", "slash", "tri", "tridown"] as const;

export type Shape = (typeof SHAPES)[number];

/**
 * Every variable the drawing reads, and nothing else colours it: no hex value appears in the SVG.
 * Each falls back to what the app has today, so every existing look draws a correct graph before
 * a theme designer touches it. A look sets them on its [data-look] wrapper.
 */
export const THEME_VARS = [
  { name: "--g-ground", is: "What the graph sits on. Also the halo behind words and around picked-out dots.", fallback: "var(--xp-figure, #ffffff)" },
  {
    name: "--g-ink",
    is: "Printed values, titles, the guide line, the ring on the mark. 7:1 or more on the ground.",
    fallback: "var(--xp-figure-ink, #0e0f12)",
  },
  { name: "--g-muted", is: "Axis words and tick numbers. 4.5:1 or more on the ground.", fallback: "var(--xp-figure-muted, #3e4044)" },
  { name: "--g-faint", is: "Tick marks and the axis line.", fallback: "#6f7278" },
  { name: "--g-grid", is: "Grid hairlines.", fallback: "var(--xp-figure-edge, #e5e6e8)" },
  { name: "--g-strong", is: "The strong shade: the picked-out set, the newer series. 4.5:1 or more on the ground.", fallback: "var(--chart-strong, #00755d)" },
  {
    name: "--g-soft",
    is: "The soft shade of the same hue: everything else that is measured. At least 3:1 apart from the strong shade.",
    fallback: "var(--chart-soft, #4fe9b4)",
  },
  { name: "--g-quiet", is: "A grey for rows outside the comparison (missed by both, days it did worse).", fallback: "#a4a8ae" },
  { name: "--g-font", is: "Labels and notes.", fallback: "var(--pf-font-body, Inter, system-ui, sans-serif)" },
  { name: "--g-font-figures", is: "The large printed numbers.", fallback: "var(--font-display)" },
  { name: "--g-dot", is: "A dot's width when the graph is crowded. Fewer rows, and the picked-out set, scale up from it.", fallback: "2.4px" },
  { name: "--g-soft-shape", is: "The soft marks' shape, one of SHAPES. Read by the drawing, since a path can't be chosen in CSS.", fallback: "disc" },
  { name: "--g-strong-shape", is: "The strong marks' shape, one of SHAPES.", fallback: "disc" },
  { name: "--g-quiet-shape", is: "The grey marks' shape, one of SHAPES.", fallback: "disc" },
  { name: "--g-cap", is: "How a line ends: round, butt or square.", fallback: "round" },
  { name: "--g-guide-dash", is: "The guide line's dashes, such as 6 4.", fallback: "none" },
  { name: "--g-frame", is: "The plot's left and bottom line. Transparent where a look draws ticks only.", fallback: "transparent" },
  { name: "--g-halo", is: "How far the ground shows round words and picked-out marks.", fallback: "5px" },
  { name: "--g-wide", is: "How wide the label face runs against Inter, so words are placed right before the page can measure them.", fallback: "1" },
  { name: "--g-hair", is: "A hairline's width.", fallback: "1px" },
  { name: "--g-line", is: "A series line's and the guide line's width.", fallback: "1.5px" },
  {
    name: "--g-tip",
    is: "The readout's ground. Glass where the browser can; the look sets a solid colour for a reader who asks for less transparency.",
    fallback: "color-mix(in srgb, var(--g-ground) 74%, transparent)",
  },
  { name: "--g-tip-edge", is: "The readout's and the zoom window's edge.", fallback: "color-mix(in srgb, var(--g-ink) 10%, transparent)" },
  {
    name: "--g-tip-shadow",
    is: "The glass's lit lip and the shadow under it: the readout, the window's handle.",
    fallback: "inset 0 1px 0 rgb(255 255 255 / 0.8), 0 14px 30px -12px rgb(14 15 18 / 0.34)",
  },
  { name: "--g-radius", is: "The readout's and the zoom window's corners.", fallback: "var(--xp-radius-box, 12px)" },
  { name: "--g-focus", is: "The focus ring on a graph.", fallback: "var(--g-ink)" },
] as const;
