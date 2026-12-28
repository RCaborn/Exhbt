/**
 * The graph engine's plain constants: what is drawn, stored and said at most, the mark shapes and the
 * theme's variables. Apart from recipe.ts so the script a reader's browser loads doesn't carry zod.
 * Anything draw/ or a form uses (not only as a type) is imported from here, never from recipe.ts.
 */

/** The forms that are each a module of their own, found through forms/index.ts. */
export const MORE_FORMS = [
  "ranges",
  "people",
  "stay",
  "spans",
  "grid",
  "scale",
  "curve",
  "places",
  "sift",
  "net",
  "clock",
  "build",
  "thirds",
  "field",
  "tree",
  "path",
  "cases",
  "piles",
  "panels",
  "agree",
  "placed",
  "ranked",
  "events",
  "control",
  "boxes",
  "volcano",
  "prices",
  "classes",
  "band",
  "evens",
  "quarters",
  "pyramid",
  "orbit",
  "course",
  "sets",
  "levels",
  "within",
  "tracks",
  "skyline",
  "funnel",
  "spots",
  "round",
  "stars",
  "vowels",
  "family",
  "asked",
] as const;

export type MoreForm = (typeof MORE_FORMS)[number];

/**
 * Caps on what is drawn, stored and said. Word caps are checked by code, never by cutting: a
 * title over its cap is replaced by code's own, a note or a test line over its cap is left off.
 */
export const PLOT_LIMITS = {
  /** Words the model may write. */
  titleWords: 12,
  /** A title of up to this many words is kept where it still stands on two lines of a 340px screen. The model is only told of titleWords. */
  titleMost: 14,
  /** The one follow-up message to the model, when its title or its view was lost. */
  againWords: 90,
  noteWords: 8,
  testedWords: 16,
  /** Words in view at laptop width before anything is pressed, the numbers on the scales and the names of a list's rows left out. */
  seenWords: 40,
  /** Rows a list can have and still name every one of them, whatever else the page says: a name beside its row is read as the numbers along a scale are. */
  namedRows: 16,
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
  /** Past this many readings a line is drawn from fewer of them, and its names are tried at fewer places: a log of 5,000 took minutes on a phone's drawing, and a visitor's page is drawn on the server. */
  slim: 900,
  /** Rows kept inside the project's own document. More go to one stored file. */
  inlineRows: 400,
  /** The stored file, as JSON before compression (6,000 rows of three columns measured 103 KB, 46 KB gzipped). Rows are thinned until it fits. */
  fileBytes: 128_000,
  /** Columns kept: x, up to three y, the group and the row label. */
  columns: 6,
  /** The same for a form of forms/, where a pressed mark says its whole record. */
  partColumns: 14,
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

/** What the reader takes from one file. Past any of these the file is refused in words, or cut and the cut is said. */
export const READ_LIMITS = {
  /** A CSV, text or notebook file, in bytes. */
  textBytes: 40_000_000,
  /** One sheet's XML once inflated. A 40 MB sheet is refused: the same data as CSV is a fraction of the size. */
  sheetBytes: 24_000_000,
  zipEntries: 2_000,
  /** What a packed file may come to once it is unpacked: SPSS, R and MATLAB pack their numbers. */
  unpackedBytes: 80_000_000,
  sheets: 6,
  rows: 200_000,
  cells: 2_000_000,
  columns: 60,
  /** Cells kept past those in one row of a CSV, for a square of readings alone. */
  wide: 2_000,
  /** Tables kept from one project, made ones included. */
  tables: 8,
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
  /** What the graph sits on. Also the halo behind words and around picked-out dots. */
  { name: "--g-ground", fallback: "var(--xp-figure, #ffffff)" },
  /** Printed values, titles, the guide line, the ring on the mark. 7:1 or more on the ground. */
  { name: "--g-ink", fallback: "var(--xp-figure-ink, #0e0f12)" },
  /** Axis words and tick numbers. 4.5:1 or more on the ground. */
  { name: "--g-muted", fallback: "var(--xp-figure-muted, #3e4044)" },
  /** Tick marks and the axis line. */
  { name: "--g-faint", fallback: "#6f7278" },
  /** Grid hairlines. */
  { name: "--g-grid", fallback: "var(--xp-figure-edge, #e5e6e8)" },
  /** The strong shade: the picked-out set, the newer series. 4.5:1 or more on the ground. */
  { name: "--g-strong", fallback: "var(--chart-strong, #00755d)" },
  /** The soft shade of the same hue: everything else that is measured. At least 3:1 apart from the strong shade. */
  { name: "--g-soft", fallback: "var(--chart-soft, #4fe9b4)" },
  /** A grey for rows outside the comparison (missed by both, days it did worse). */
  { name: "--g-quiet", fallback: "#a4a8ae" },
  /** Labels and notes. */
  { name: "--g-font", fallback: "var(--pf-font-body, Inter, system-ui, sans-serif)" },
  /** The large printed numbers. */
  { name: "--g-font-figures", fallback: "var(--font-display)" },
  /** A dot's width when the graph is crowded. Fewer rows, and the picked-out set, scale up from it. */
  { name: "--g-dot", fallback: "2.4px" },
  /** The soft marks' shape, one of SHAPES. Read by the drawing, since a path can't be chosen in CSS. */
  { name: "--g-soft-shape", fallback: "disc" },
  /** The strong marks' shape, one of SHAPES. */
  { name: "--g-strong-shape", fallback: "disc" },
  /** The grey marks' shape, one of SHAPES. */
  { name: "--g-quiet-shape", fallback: "disc" },
  /** How a line ends: round, butt or square. */
  { name: "--g-cap", fallback: "round" },
  /** The guide line's dashes, such as 6 4. */
  { name: "--g-guide-dash", fallback: "none" },
  /** The plot's left and bottom line. Transparent where a look draws ticks only. */
  { name: "--g-frame", fallback: "transparent" },
  /** How far the ground shows round words and picked-out marks. */
  { name: "--g-halo", fallback: "5px" },
  /** How wide the label face runs against Inter, so words are placed right before the page can measure them. */
  { name: "--g-wide", fallback: "1" },
  /** The least room any figure takes in the look's faces, in hundredths of the letter size. Our own 1 is narrow; in many faces it is as wide as an 8. */
  { name: "--g-one", fallback: "0" },
  /** A hairline's width. */
  { name: "--g-hair", fallback: "1px" },
  /** A series line's and the guide line's width. */
  { name: "--g-line", fallback: "1.5px" },
  /** The readout's ground. Glass where the browser can; the look sets a solid colour for a reader who asks for less transparency. */
  { name: "--g-tip", fallback: "color-mix(in srgb, var(--g-ground) 74%, transparent)" },
  /** The readout's and the zoom window's edge. */
  { name: "--g-tip-edge", fallback: "color-mix(in srgb, var(--g-ink) 10%, transparent)" },
  /** The glass's lit lip and the shadow under it: the readout, the window's handle. */
  { name: "--g-tip-shadow", fallback: "inset 0 1px 0 rgb(255 255 255 / 0.8), 0 14px 30px -12px rgb(14 15 18 / 0.34)" },
  /** The readout's and the zoom window's corners. */
  { name: "--g-radius", fallback: "var(--xp-radius-box, 12px)" },
  /** The focus ring on a graph. */
  { name: "--g-focus", fallback: "var(--g-ink)" },
] as const;
