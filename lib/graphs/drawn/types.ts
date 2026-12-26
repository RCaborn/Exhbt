/** The words the reader of drawn graphs uses for things on a page. Places are in the page's own points, y upwards, from its bottom left corner. */
export type Pt = [number, number];
/** Left, bottom, right, top. */
export type Box = [number, number, number, number];
export type Matrix = number[];
/** One painted path: a dot, a bar, a stroke, a line through its readings. */
export type Shape = {
  pts: Pt[];
  closed: boolean;
  /** How many curves it is made of. */
  curved: number;
  /** How far its curves stray from a straight run between their ends. */
  dev?: number;
  /** The ends of its curves, without the middles added on the way. */
  anchors?: Pt[];
  box: Box;
  w: number;
  h: number;
  fill: string | null;
  stroke: string | null;
  lw: number;
  /** false for a solid line, or a name for the pattern. */
  dash: string | false;
  fa: number;
  sa: number;
  clip: Box | null;
  /** Its place in the page's list of commands, so what is drawn later is higher. */
  seq: number;
  /** How many pieces its path had. */
  subs: number;
  rect: boolean;
  /** Set once it has been taken for half of a cross. */
  used?: boolean;
};
export type Picture = { box: Box; clip: Box | null; seq: number; shading?: boolean };
/** A letter painted as a shape (signs.ts): what it says, where it starts, its direction, length and size. */
export type Sign = { str: string; x: number; y: number; dx: number; dy: number; w: number; fs: number };
export type Shapes = { shapes: Shape[]; images: Picture[]; clips: Box[]; signs: Sign[]; odd: number };
/** Words printed in one go: where they start, their direction, length and size. */
export type Run = {
  str: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  w: number;
  fs: number;
  n: number;
  power?: boolean;
  gone?: boolean;
  /** The runs this one was put together from. */
  of?: Run[];
  start: Pt;
  mid: Pt;
  end: Pt;
  box: Box;
  flat: boolean;
  upright: boolean;
};
export type Seg = { x0: number; x1: number; y0: number; y1: number; s: Shape; at: number; len: number };
export type Segs = { v: Seg[]; h: Seg[] };
export type Tick = { pos: number; str: string };
export type Fit = {
  scale: string;
  k: number;
  c: number;
  resid: number;
  unit?: string;
  vals?: number[];
  by?: string;
  format?: string;
  coarse?: boolean;
  ambiguous?: string;
  mult?: number;
  add?: number;
};
/** One side of a graph's box: its labels, where they stand and what scale they fit. */
export type Axis = {
  row: { r: Run; str: string; nearEdge: number; at: number; slanted: boolean }[];
  numeric: boolean;
  dated: boolean;
  cats: { name: string; pos: number }[] | null;
  fit: Fit | null;
  from: string | null;
  ticks: Tick[];
  runs: Run[];
  misfit?: boolean;
  marks?: number;
  grid?: number;
  touch?: number[];
  /** Numbers that stand between the long tick marks of the axis: each names a stretch, and not a place. */
  between?: boolean;
  /** The same row of numbers runs on past the box, on the same scale: the box isn't the whole graph. */
  beyond?: boolean;
  /** Its tick marks stand on this very edge. */
  own?: boolean;
  side?: string;
  inherited?: boolean;
  gapUsed?: number;
};
export type Sides = Record<"left" | "right" | "top" | "bottom", Axis | null>;
export type Frame = { box: Box; why: Set<string> };
export type Mark = { s: Shape; shape: string; c: Pt };
export type Key = { name: string; t: Run; keys: Shape[]; kx: number; y: number; in: boolean };
export type Marks = {
  pool: Shape[];
  bars: Shape[];
  marks: Mark[];
  lines: Shape[];
  bits: Shape[];
  areas: Shape[];
  legend: Key[] | null;
  keyTitle?: string;
  rules: Shape[];
  notes: string[];
  blockers: string[];
  unexplained: { box: Box }[];
};
type V = number | string;
export type Span = [V, V] | null;
/** One set of marks as it is read back: the numbers alone. */
export type Series = {
  name: string | null;
  kind: string;
  colour: string | null | undefined;
  shape?: string;
  dashed?: boolean;
  /** Its pattern of dashes, by a name of its own. */ dash?: string;
  points?: [V, V][];
  bars?: [V, V][];
  bins?: [V, V, V][];
  steps?: [V, V, V][];
  /** The group, then least, lower quarter, middle, upper quarter, most. */
  boxes?: [string, number, number, number, number, number][];
  errorX?: Span[];
  errorY?: Span[];
  error?: Span[];
  smoothed?: boolean;
  about?: string;
  breaks?: number[];
  /** Where each reading stood, in step with them: page points until the page is done, then fractions of the page from its top left corner (places.ts). */
  at?: Pt[];
  /** The five places of each box. */
  fives?: Pt[][];
  /** The two ends of each error bar. */
  ends?: ([Pt, Pt] | null)[];
  /** The same places as fractions of the plot's own frame, from its left and its top, in the way the graph is read. */
  own?: { at?: Pt[]; fives?: Pt[][]; ends?: ([Pt, Pt] | null)[]; arms?: [Pt, Pt][]; loose?: Pt[][]; way?: Pt[] };
  /** Where each box's two lines end, and the loose dots beyond them. */
  arms?: [Pt, Pt][];
  loose?: Pt[][];
  /** The way a smoothed line runs between its readings. */
  way?: Pt[];
};
export type AxisSaid = {
  scale: string | null;
  ticks?: number;
  names?: string[];
  /** Where each of the names stands along the axis: on the page, and then a fraction of it from the left or the top. */
  spots?: number[];
  from?: string | null;
  missPt?: number;
  missShare?: number;
  unit?: string;
  by?: string;
  inherited?: boolean;
  min?: V | null;
  max?: V | null;
};
export type Graph = {
  page: number;
  box: number[];
  blockers: string[];
  notes: string[];
  series: Series[];
  legend?: string[];
  /** The words that head the key. */
  keyTitle?: string;
  rules?: { x?: V; y?: V; colour: string; name?: string; dash?: string }[];
  /** The words within its box that aren't on an axis or in a key, each with the middle of where it stands. */
  words?: { text: string; at: Pt }[];
  offAxis?: number;
  /** Loose dots beyond the lines of a box plot; the furthest each way is its group's least or most. */
  loose?: number;
  xLabel?: string | null;
  yLabel?: string | null;
  title?: string | null;
  caption?: string | null;
  x?: AxisSaid | null;
  y?: AxisSaid | null;
  confidence?: number;
  why?: string[];
  status?: string;
  turned?: number;
  /** The page's width over its height, and the whole graph on it with its titles and key, as fractions from the top left: left, top, right, bottom. */
  wide?: number;
  whole?: Box;
  /** How far out a reading can be on each axis, in its unit: days for dates, a share of the reading on a scale of tens (fine.ts). */
  fine?: { x?: number; y?: number };
  /** Its bars or boxes lie on their side. */
  sideways?: boolean;
  /** The plot's own width over its height, where its bars start, and whether they are pieces on one another. */
  shape?: number;
  base?: number;
  pieces?: boolean;
  /** Only while it is being read. */
  manyColours?: boolean;
  area?: number;
  gaps?: number;
  unexplained?: number;
  total?: number;
  maybeKey?: string;
  /** What the key says, and which of its names have no marks in this graph; a key can serve several graphs in a row (panels.ts). */
  keys?: { name: string; colours: (string | null)[]; dashed: boolean }[];
  missing?: string[];
};
/** One set of marks while the graph is being read: still in places on the page. */
export type Lot = {
  kind: string;
  colour: string | null | undefined;
  at: Pt[];
  seq: number;
  shape?: string;
  size?: number;
  sizes?: number;
  dash?: string | false;
  joins?: Shape[];
  ey?: ([number, number] | undefined)[];
  ex?: ([number, number] | undefined)[];
  /** The line that runs through these marks: its colour and its pieces. */
  line?: string | null;
  hostOf?: boolean;
  path?: Pt[][];
  pieces?: Pt[][];
  smoothed?: boolean;
  /** A line with no markers on it. */
  bare?: boolean;
  /** Just two ends. */
  two?: boolean;
  curved?: number;
  dev?: number;
  lw?: number;
  name?: string;
  breaks?: number[];
  out?: Series;
};
/** A line on the page before it is known which marks it belongs to. */
export type Line = {
  colour: string | null;
  dash: string | false;
  pts: Pt[];
  curved: number;
  dev?: number;
  anchors?: Pt[];
  seq: number;
  subs: number;
  lw: number;
  two?: boolean;
  join?: string;
};
export type BarMid = { vert: boolean; at: number; end: number; err?: [number, number] };
export type BarLot = {
  kind: string;
  colour: string | null | undefined;
  name?: string;
  shape?: string;
  dash?: string | false;
  line?: string | null;
  bare?: boolean;
  out: { k: V; a: V | null; b: V | null; v: V; m: BarMid }[];
};
export type Bars = { series: BarLot[]; hist: boolean; vert: boolean; mids: BarMid[]; basePx: number };
/** Boxes of one colour: the name each stands under, and its five numbers from the least to the most. */
export type BoxLot = Omit<BarLot, "out"> & { fives: { k: string; at: Pt[]; v: number[]; arms: [Pt, Pt]; loose: Pt[] }[] };
export type Boxes = { vert: boolean; series: BoxLot[] };
export type Reader = (p: number) => V;
/** The end of an error bar: where, whether the bar is upright, and the set it belongs to. */
export type End = [number, number, number, Lot?];
/** Everything known about one graph while it is read; each step adds its part. */
export type Work = {
  F: Box;
  sh: Shapes;
  runs: Run[];
  used: Set<Run>;
  X: Axis | null;
  Y: Axis | null;
  vx: Reader | null;
  vy: Reader | null;
  g: Graph;
  M: Marks;
  series: Lot[];
  barInfo: Bars | null;
  boxInfo: Boxes | null;
  /** Marks that lie outside the axes. */
  off: number;
  lineS: Line[];
  errs: Shape[];
  ends: End[];
  arrows: Pt[][];
  /** Rules right across the graph that the key names. */
  ruled: Map<Shape, string>;
  /** Readings lost where a line leaves the axes. */
  cutLine: number;
};
