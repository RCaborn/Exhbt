import type { RawTable } from "../read";
import type { Ring, Rings } from "../rings";
import { squash } from "../num";
import { kindOf } from "../spread";
import type { PictureAnswer } from "./ask";
import { PICTURE_LIMITS } from "./ask";
import { fitAxis, labelDay, labelNumber, levelLines, toPixel, toValue, type Level, type Scale } from "./axes";
import { barsOf, endsOf, parted, type Bar } from "./bars";
import { boxAt, type Whiskers } from "./boxes";
import { dotsOf, fieldOf, hidden, type Dot } from "./dots";
import { alike, DARK, inksIn, layers, legendIn, whose, wipe, type Key, type Layers } from "./ink";
import { cornersOf, dashed, heightAt, pastEnd, straightTo, traceOf, type Trace } from "./lines";
import { left, type Shape } from "./again";
import { chroma, far, grainOf, light, median, Picture, type Box, type Pixels, type Rgb } from "./pixels";
import { evenly, printer } from "./round";
import { strayIn } from "./stray";
import { WHY, type Why } from "./why";
import { theirBoxes, theirsOf } from "./theirs";
import { wordsOn } from "./words";

/**
 * A picture of a graph read back into a table. Haiku said what is on it (ask.ts); here every place and every number is measured in the
 * picture's own ink. What was read is then drawn again and laid over the picture. Where anything doesn't fit there is no table, only a
 * plain reason: a wrong number with a student's name on it is worse than their own picture.
 */
export type Reading = {
  set: number;
  /** The name, the day or the number along the axis of names or of the across. */ x: string;
  y: number;
  /** Where it stands, in the picture's pixels. */ px: number;
  py: number;
  low?: number;
  high?: number;
  lowAt?: number;
  highAt?: number;
  /** Both ends of its error bar have a cap. */ capped?: boolean;
};
export type Read = {
  table: RawTable | null;
  sure: boolean;
  /** When not sure: one plain sentence each, the first the one to show. */
  reasons: string[];
  why: Why[];
  /** Things to say about a reading that did work: a line left out, places where a line is hidden. */
  notes: string[];
  readings: Reading[];
  boxes: (Whiskers & { name: string; values: number[]; out: number[] })[];
  /** How many of Haiku's own readings agreed with the ink, of how many. */
  agreed: [number, number];
  /** The redraw against the picture: the share of ink nothing explains, the share of the redraw with no ink under it, and the largest piece of bare ink in marks. */
  over?: { bare: number; empty: number; lump: number };
  /** Where the graph itself stands on the picture, and what each axis was told to say at each place, once the places were measured. */
  graph?: Box;
  told?: { bottom: { says: string; at: number }[]; side: { says: string; at: number }[] };
};
const toldBy = (bottom: Scale, side: Scale) => ({
  bottom: bottom.ticks.map((t) => ({ says: t.says, at: t.at })),
  side: side.ticks.map((t) => ({ says: t.says, at: t.at })),
});

const refuse = (why: Why, more: Partial<Read> = {}): Read => ({
  table: null,
  sure: false,
  reasons: [WHY[why]],
  why: [why],
  notes: [],
  readings: [],
  boxes: [],
  agreed: [0, 0],
  ...more,
});

/** Where the graph itself stands: as far as its level and upright lines, its ticks and its marks go. */
function frame(p: Picture, a: PictureAnswer, bottom: Scale, side: Scale, level: Level[], upright: Level[]): Box {
  // A tick that fell off the rule still shows how far the graph goes.
  const reach = (s: Scale, k: "bottom" | "side") => [
      ...s.ticks.map((t) => t.at),
      ...a[k].ticks.filter((t) => s.dropped.includes(t.says)).map((t) => t.at),
    ],
    xs = reach(bottom, "bottom"),
    ys = reach(side, "side"),
    gapX = Math.abs(bottom.b * (bottom.ticks[1]!.v - bottom.ticks[0]!.v)),
    // Unbroken lines say it best; the tops of the bars can fall in a row and look like a broken one.
    sound = (q: Level[]) => (q.some((v) => v.share > 0.9) ? q.filter((v) => v.share > 0.9) : q),
    mid = (v: number[], or: number) => (v.length ? median(v) : or),
    first = (q: Level[]) => Math.min(...sound(q).map((v) => v.l)),
    last = (q: Level[]) => Math.max(...sound(q).map((v) => v.r)),
    l = Math.min(
      mid(
        sound(level).map((q) => q.l),
        Infinity,
      ),
      Math.min(...xs) - 2,
    ),
    r = Math.max(
      mid(
        sound(level).map((q) => q.r),
        -Infinity,
      ),
      Math.max(...xs) + 2,
    ),
    t = Math.min(first(upright), Math.min(...ys) - 2),
    b = Math.max(last(upright), Math.max(...ys) + 2);
  // With no frame round it a bar or a dot may stand higher than the last number on the side.
  const gapY = Math.abs(side.b * (side.ticks[1]!.v - side.ticks[0]!.v)),
    over = level.some((q) => q.share > 0.9 && Math.abs(q.y - t) <= 4) ? 2 : Math.min(gapY, p.h * 0.2);
  // Bars about the first and last name may reach past a rule that is only as long as its ticks.
  const spare = level.some((q) => q.share > 0.9 && q.r - q.l > r - l - 6) && upright.length ? 2 : Math.min(gapX * 0.55, p.w * 0.08);
  return { l: Math.max(0, l - (l > spare ? 2 : 0)), t: Math.max(0, t - over), r: Math.min(p.w, r + spare), b: Math.min(p.h, b + 2) };
}

const BIGGER = "This is a small picture that was made bigger, so the numbers are rougher than they would be from the graph itself.";
/** Two numbers' distance as a share of the axis between its first and last tick. */
const share = (s: Scale, a: number, b: number): number => {
  const v = s.ticks.map((t) => t.at),
    n = Math.max(...v) - Math.min(...v);
  return Math.abs(toPixel(s, a) - toPixel(s, b)) / n;
};

export function measure(pixels: Pixels, answer: PictureAnswer, file = ""): Read {
  if (answer.kind === "not a graph") return refuse("not a graph");
  if (answer.kind === "another graph") return refuse("another kind");
  if (answer.photo) return refuse("photo");
  if (answer.cut) return refuse("cut");
  if (answer.secondScale) return refuse("two scales");
  if (!answer.sets.length || answer.sets.length > PICTURE_LIMITS.sets) return refuse(answer.sets.length ? "too much" : "no sets");
  // Bars that lie down are read as standing ones on the turned picture.
  const lying = (answer.kind.includes("bars") || answer.kind === "box plot") && answer.side.type === "names" && answer.bottom.type !== "names",
    up = new Picture(pixels);
  const grain = grainOf(up);
  const check = (r: Read): Read => {
    if (!r.sure || !r.graph) return r;
    const page = up.commonest({ l: 0, t: 0, r: up.w, b: up.h * 0.03 + 3 }).colour;
    for (const [axis, where] of [
      [answer.side, "left"],
      [answer.bottom, "under"],
    ] as const) {
      const off = wordsOn(up, { ...axis, ticks: r.told![where === "left" ? "side" : "bottom"] }, where, r.graph, page);
      if (off) return refuse(off === "mixed" ? "mixed names" : "tick size", { readings: r.readings, agreed: r.agreed, notes: r.notes });
    }
    return r;
  };
  if (!lying) return check(upright(up, answer, file, false, grain));
  const got = upright(
    up.turned(),
    {
      ...answer,
      bottom: answer.side,
      side: answer.bottom,
      sets: answer.sets.map((s) => ({ ...s, keyX: s.keyY, keyY: s.keyX })),
      marks: answer.marks.map((m) => ({ ...m, x: m.y, y: m.x })),
    },
    file,
    true,
    grain,
  );
  if (got.table?.rings)
    got.table.rings = {
      ...got.table.rings,
      wide: up.w / up.h,
      box: [0, 0, 1, 1],
      fine: got.table.rings.fine,
      marks: got.table.rings.marks.map((m) => ({ ...m, x: m.y, y: m.x })),
    };
  const g = got.graph;
  return check({
    ...got,
    readings: got.readings.map((r) => ({ ...r, px: r.py, py: r.px })),
    ...(g ? { graph: { l: g.t, t: g.l, r: g.b, b: g.r }, told: { bottom: got.told!.side, side: got.told!.bottom } } : {}),
  });
}

function upright(p: Picture, a: PictureAnswer, file: string, lying: boolean, grain: number): Read {
  const whole = p.commonest({ l: 0, t: 0, r: p.w, b: p.h }),
    // Big bars can be the commonest colour of all. The page is what shows along the picture's four edges, where they agree.
    rim = [
      { l: 0, t: 0, r: p.w, b: p.h * 0.02 + 3 },
      { l: 0, t: 0, r: p.w * 0.015 + 3, b: p.h },
      { l: 0, t: p.h * 0.98 - 3, r: p.w, b: p.h },
    ].map((b) => p.commonest(b)),
    page = rim.every((q) => q.share > 0.55 && far(q.colour, rim[0]!.colour) < 20) ? rim[0]!.colour : whole.colour,
    turned = p.turned(),
    told = (k: "bottom" | "side") => a[k].ticks.map((t) => t.at);
  if (a.bottom.ticks.length < 2 || a.side.ticks.length < 3) return refuse("few ticks");

  /* ---------- the picture is straight and whole ---------- */
  const span = (v: number[]) => Math.max(...v) - Math.min(...v),
    room = (v: number[]) => (span(v) / Math.max(1, v.length - 1)) * 1.3 + 10,
    [sx, sy] = [told("bottom"), told("side")],
    area: Box = { l: 0, r: p.w, t: Math.min(...sy) - room(sy), b: Math.max(...sy) + room(sy) },
    level = levelLines(p, area, 0.5 * span(sx)),
    stands = levelLines(turned, { l: 0, r: p.h, t: Math.min(...sx) - room(sx), b: Math.max(...sx) + room(sx) }, 0.5 * span(sy));
  if (!level.length && !stands.length) return refuse(whole.share < 0.4 ? "photo" : "no axes");

  /* ---------- the axes ---------- */
  // On the turned copy of a picture whose bars lie down, the numbers stand to the right of the names.
  const side = fitAxis(turned, a.side.type, a.side.ticks, lying ? [Math.min(...sx) - 10, p.w] : [0, Math.max(...sx) + 10], page),
    bottom = fitAxis(p, a.bottom.type, a.bottom.ticks, [Math.min(...sy) - 10, p.h], page);
  if (!side || side.kind === "names" || side.kind === "dates") return refuse(whole.share < 0.3 ? "photo" : "side axis");
  if (!bottom) return refuse(whole.share < 0.3 ? "photo" : "bottom axis");
  // Under seventy steps from the first number to the last, half a step is most of a hundredth of the axis, and that is as good as it gets.
  if (Math.abs(side.ticks[side.ticks.length - 1]!.at - side.ticks[0]!.at) < 70 * grain) return refuse("too small");
  const box = frame(p, a, bottom, side, level, stands),
    inner = p.commonest(box),
    // The ground is the page's own colour wherever that shows in the graph; a grey or tinted panel has a colour of its own.
    pageIn = shareOf(p, box, page),
    // Wide bars can cover more of a tinted panel than it has left over, and boxes in the page's white can stand on one, so its edges are looked at first.
    [edgeW, edgeH] = [Math.max(4, (box.r - box.l) * 0.025), Math.max(4, (box.b - box.t) * 0.05)],
    edges = [
      { ...box, b: box.t + edgeH },
      { ...box, r: box.l + edgeW },
      { ...box, l: box.r - edgeW },
    ]
      .map((b) => p.commonest(b))
      .filter((q) => q.share > 0.7),
    // The box may reach past the panel into the page on one side, so an edge that isn't the page's colour counts for more than one that is.
    panel = edges.find((q) => far(q.colour, page) > 12)?.colour,
    ground = panel ?? (pageIn > 0.12 || (edges.length && a.kind.includes("bars")) ? page : inner.colour);
  const border = (q: Level[], w: number, ends: Level[]) =>
    q.some((s) => (s.r >= w - 1 && !ends.some((e) => e.y >= w - 5)) || (s.l <= 0 && !ends.some((e) => e.y <= 4)));
  if (border(level, p.w, stands) || border(stands, p.h, level)) return refuse("cut");
  const farRight = Math.max(...stands.filter((q) => q.share > 0.9).map((q) => q.y), 0);
  if (!lying && farRight > Math.max(...bottom.ticks.map((t) => t.at)) && secondScale(turned, { ...box, r: farRight }, page))
    return refuse("two scales");

  // A panel with a colour of its own ends where the page begins. What is printed above it, a title in a line's own ink say, is no mark.
  if (far(ground, page) > 12) {
    const row = (y: number) => {
      const own = Array.from({ length: 21 }, (_, k) => p.at(Math.round(box.l + 4 + ((box.r - box.l - 8) * k) / 20), y));
      return own.filter((c) => far(c, page) < far(c, ground)).length;
    };
    const top = Math.min(...side.ticks.map((t) => t.at));
    for (let y = Math.floor(top) - 3; y > box.t; y--) if (row(y) > 12 && row(y - 1) > 12) box.t = y + 1;
  }
  if (a.kind === "box plot") return boxPlot(p, a, bottom, side, box, ground, file, lying, grain);

  /* ---------- whose ink is whose ---------- */
  const legendBox: Box = { ...box };
  for (const s of a.sets)
    if (s.keyX !== null && s.keyY !== null) {
      legendBox.l = Math.min(legendBox.l, s.keyX - 25);
      legendBox.r = Math.max(legendBox.r, s.keyX + 25);
      legendBox.t = Math.min(legendBox.t, s.keyY - 25);
      legendBox.b = Math.max(legendBox.b, s.keyY + 25);
    }
  const clip: Box = { l: Math.max(0, legendBox.l), t: Math.max(0, legendBox.t), r: Math.min(p.w, legendBox.r), b: Math.min(p.h, legendBox.b) },
    solid = a.kind.includes("bars") || a.kind === "histogram",
    inks = inksIn(p, clip, ground, solid),
    owned = whose(p, a, inks, ground),
    real = a.sets.map((s, i) => ({ s, i })).filter((q) => q.s.drawn !== "fitted line");
  if (!real.length) return refuse("no sets");
  if (real.some((q) => !owned.inks[q.i])) return refuse(real.length > 1 ? "alike" : "colours");
  for (const x of real)
    for (const y of real) if (x.i < y.i && alike(owned.inks[x.i]!.colour, owned.inks[y.i]!.colour, ground, solid)) return refuse("alike");
  if (owned.doubt.length) return refuse("colours");
  // A fitted line in the dots' own colour is that ink too, so it is taken off the list and only its place is kept in mind.
  const fits = a.sets.map((s, i) => ({ s, i })).filter((q) => q.s.drawn === "fitted line"),
    fitAlike = fits.some((q) => !owned.inks[q.i] || real.some((r) => alike(owned.inks[r.i]!.colour, owned.inks[q.i]!.colour, ground, false))),
    colours = a.sets.map((s, i) => (s.drawn === "fitted line" && fitAlike ? null : (owned.inks[i]?.colour ?? null))) as (Rgb | null)[],
    q = layers(p, clip, colours, ground, solid);
  const banded = a.kind === "lines" && unshade(q, a.sets.length);
  const legend = keyBox(p, q, a, lying);
  if (!legend && real.length > 1 && real.some((r) => a.sets[r.i]!.keyX !== null)) return refuse("legend");
  if (legend?.mixed) return refuse("legend");
  if (legend) wipe(q, legend);
  // The axis, the frame and the grid may be in a set's own black or grey. They are taken off where they run level and thin.
  strike(p, q, level, false, colours);
  strike(p, q, stands, true, colours);
  // Nothing outside the graph is a mark.
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (x < box.l || x >= box.r || y < box.t || y >= box.b) q.who[y * p.w + x] = 0;

  const ctx: Ctx = {
    p,
    a,
    q,
    bottom,
    side,
    box,
    ground,
    level,
    stands,
    real: real.map((r) => r.i),
    colours,
    notes: banded ? ["The shaded band round each line is left out. It isn't a reading."] : [],
    lying,
    file,
    grain,
    fitted: fits.length > 0,
    same: fitAlike,
    key: legend,
  };
  if (side.dropped.length || bottom.dropped.length)
    if (side.dropped.length + bottom.dropped.length > 1 && side.ticks.length < 5 && bottom.ticks.length < 5) return refuse("side axis");
  if (solid) return bars(ctx);
  if (a.kind === "lines") return lines(ctx);
  return cloud(ctx);
}

/** The legend's words run from left to right whichever way the bars lie, so on a turned picture it is looked for on the picture as it was. */
function keyBox(p: Picture, q: Layers, a: PictureAnswer, lying: boolean): Key | null {
  if (!lying) return legendIn(p, q, a);
  const back: Layers = { w: q.h, h: q.w, who: new Uint8Array(q.who.length), full: new Float32Array(q.who.length), ground: q.ground };
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      back.who[x * q.h + y] = q.who[y * q.w + x]!;
      back.full[x * q.h + y] = q.full[y * q.w + x]!;
    }
  const b = legendIn(p.turned(), back, { ...a, sets: a.sets.map((s) => ({ ...s, keyX: s.keyY, keyY: s.keyX })) });
  return b && { mixed: b.mixed, l: b.t, t: b.l, r: b.b, b: b.r };
}

/** Takes long thin lines out of the layers, but leaves the ink that merely crosses them. */
function strike(p: Picture, q: Layers, lines: Level[], standing: boolean, colours: (Rgb | null)[]): void {
  const { w, h, who } = q,
    m = Math.max(3, Math.round(w / 260)),
    at = (along: number, across: number) => (standing ? along * w + across : across * w + along),
    pale = (k: number) => k > 0 && (k === DARK || chroma(colours[k - 1] ?? [0, 0, 0]) < 40),
    [long, deep] = standing ? [h, w] : [w, h],
    first = Uint8Array.from(who);
  for (const v of lines) {
    if (v.share < 0.6) continue;
    for (let k = v.y - 1; k <= v.y + 1; k++) {
      if (k < m || k >= deep - m) continue;
      // A pale grid line under a black dot is no reason to take a bite out of the dot: only ink as faint as the line itself goes.
      const own: number[] = [];
      for (let x = v.l; x < v.r; x += 2) if (first[at(x, k)] && !first[at(x, k - m)] && !first[at(x, k + m)]) own.push(q.full[at(x, k)]!);
      const faint = median(own) + 0.25;
      for (let x = Math.max(0, v.l - 2); x < Math.min(long, v.r + 2); x++) {
        if (first[at(x, k - m)] || first[at(x, k + m)]) continue;
        // A faint grey passes for a thinned blue. Where it runs along a grid line and has no colour in it, it is the grid's.
        const set = first[at(x, k)]!,
          grid = set > 0 && set !== DARK && !pale(set) && q.full[at(x, k)]! < 0.45 && chroma(standing ? p.at(k, x) : p.at(x, k)) < 12;
        if (grid || (pale(set) && q.full[at(x, k)]! <= faint)) who[at(x, k)] = 0;
      }
    }
    // The strokes of the ticks stand on the axis: stubs no wider than a stroke, a few pixels long, in the axis's own ink.
    if (v.share > 0.9)
      for (const way of [1, -1])
        for (let x = Math.max(0, v.l - 2); x < Math.min(long, v.r + 2); x++) {
          const on = (X: number, d: number) => X >= 0 && X < long && v.y + way * d >= 0 && v.y + way * d < deep && pale(first[at(X, v.y + way * d)]!);
          if (!on(x, 3)) continue;
          let l = x,
            r = x;
          while (on(l - 1, 3) && x - l < 5) l--;
          while (on(r + 1, 3) && r - x < 5) r++;
          let d = 2;
          while (d < 12 && on(x, d)) d++;
          if (r - l < 3 && d < 9) for (let k = 1; k <= d; k++) if (on(x, k) || k === 1) who[at(x, v.y + way * k)] = 0;
        }
  }
}

/**
 * A shaded band round a line is the line's own colour, thinned. Where a set has more of such pale ink than of full ink, in stretches too thick
 * to be the soft edges of a line, the pale ink is taken off, and what is left stands out from the band as a line does from the page.
 */
function unshade(q: Layers, sets: number): boolean {
  let any = false;
  for (let k = 1; k <= sets; k++) {
    const pale: number[] = [];
    let firm = 0;
    for (let i = q.w; i < q.who.length - q.w; i++) {
      if (q.who[i] !== k) continue;
      const f = q.full[i]!;
      if (f >= 0.6) firm++;
      else if (f < 0.5 && [i - 1, i + 1, i - q.w, i + q.w].every((j) => q.who[j] === k && Math.abs(q.full[j]! - f) < 0.06)) pale.push(f);
    }
    if (pale.length < firm * 0.8 || !firm) continue;
    any = true;
    const deep = pale.sort((x, y) => x - y)[Math.floor(pale.length * 0.95)]!;
    for (let i = 0; i < q.who.length; i++) {
      if (q.who[i] !== k) continue;
      const f = (q.full[i]! - deep - 0.05) / (0.95 - deep);
      if (f <= 0.1) q.who[i] = 0;
      q.full[i] = Math.max(0, Math.min(1, f));
    }
  }
  return any;
}

type Ctx = {
  p: Picture;
  a: PictureAnswer;
  q: Layers;
  bottom: Scale;
  side: Scale;
  box: Box;
  ground: Rgb;
  /** Its long level lines. */ level: Level[];
  /** Its long upright lines: the side axis, the frame, the grid. */ stands: Level[];
  /** The sets that hold readings, from 0. */ real: number[];
  colours: (Rgb | null)[];
  notes: string[];
  lying: boolean;
  file: string;
  fitted: boolean;
  /** The fitted line is in the dots' own ink. */
  same: boolean;
  /** How many pixels go to one the graph was drawn with. */ grain: number;
  /** Where the legend stood. */ key: Box | null;
  /** Where the bars start, on an axis that has no nought. */ foot?: number;
  /** A line across the graph was left out, or a band. */ lost?: string[];
  /** The way a line runs where it bends between its readings. */ ways?: Map<number, { x: number; y: number }[]>;
};

function shareOf(p: Picture, b: Box, c: Rgb): number {
  let n = 0,
    all = 0;
  for (let y = Math.ceil(b.t); y < b.b; y += 3)
    for (let x = Math.ceil(b.l); x < b.r; x += 3) {
      all++;
      if (far(p.at(x, y), c) < 14) n++;
    }
  return all ? n / all : 0;
}

/** Small strokes standing out from the graph's right edge at even steps are a second scale's ticks, whatever the answer said. */
function secondScale(turned: Picture, box: Box, page: Rgb): boolean {
  let rows = 0,
    marks: number[] = [],
    last = 0;
  for (let x = Math.round(box.r) + 2; x < Math.min(turned.h, box.r + 12); x++) {
    const at: number[] = [];
    let s = -1;
    for (let y = Math.floor(box.t) - 2; y <= Math.min(turned.w - 1, box.b + 2); y++) {
      const on = y >= 0 && far(turned.at(y, x), page) > 90;
      if (on && s < 0) s = y;
      if (!on && s >= 0) {
        if (y - s <= 3) at.push((s + y) / 2);
        else at.push(NaN);
        s = -1;
      }
    }
    if (at.length < 3 || at.some(Number.isNaN)) continue;
    const gaps = at.slice(1).map((v, k) => v - at[k]!);
    if (Math.max(...gaps) - Math.min(...gaps) <= 2.1 && gaps[0]! > 10) {
      rows++;
      marks = at;
      last = x;
    }
  }
  if (rows < 2) return false;
  // R's lattice and others repeat the ticks on the far side and print nothing beside them. A scale of its own has numbers.
  const said = marks.filter((y) => {
    let n = 0;
    for (let x = last + 3; x < Math.min(turned.h, last + 14 + turned.h * 0.06); x++)
      for (let Y = Math.round(y) - 6; Y <= y + 6; Y++) if (Y >= 0 && Y < turned.w && far(turned.at(Y, x), page) > 60) n++;
    return n > 5;
  }).length;
  return said >= 2;
}

/* ------------------------------------------------------------------------------------------ */
/* Bars                                                                                        */
/* ------------------------------------------------------------------------------------------ */

function bars(c: Ctx): Read {
  const { a, q, p, bottom, side, box } = c,
    hist = a.kind === "histogram" || (bottom.kind === "numbers" && a.kind === "bars"),
    zero = side.kind === "tens" ? null : toPixel(side, 0),
    base = zero !== null && zero > box.t - 6 && zero < box.b + 6 ? zero : null;
  let all: Bar[] = c.real.flatMap((i) => barsOf(p, q, i + 1));
  if (!all.length) return refuse("no marks");
  if (hist) all = parted(all);
  if (all.some((b) => b.t < box.t + 1.5 && box.t > 0)) return refuse("cut");
  // A row or two of blended colour along an axis is no bar where the same set has a proper one.
  all = all.filter((b) => b.b - b.t > 2 || !all.some((o) => o.set === b.set && o.b - o.t > 4 && o.l < b.r && b.l < o.r));
  // The soft edge of a thick axis can be the bars' own grey: a few rows at the foot, not as wide as a bar.
  const full = median(all.filter((b) => b.b - b.t > 4).map((b) => b.r - b.l));
  all = all.filter((b) => b.b - b.t > 4 || !(Math.abs(b.r - b.l - full) > full * 0.25));
  // Slivers no wider than an outline aren't bars.
  const wide = median(all.map((b) => b.r - b.l));
  all = all.filter((b) => b.r - b.l > wide * 0.4);
  if (all.some((b) => b.r - b.l > wide * 1.7) && !hist) return refuse("marks differ");
  const readings: Reading[] = [],
    shapes: Shape[] = [];
  const foot = base ?? median(all.map((b) => b.b));
  if (base === null) c.foot = foot;
  if (base === null && a.kind === "stacked bars") return refuse("no zero");
  if (base === null) {
    // Bars on an axis that starts above nothing stand on its line. Their ends can still be read.
    if (all.some((b) => Math.abs(b.b - foot) > 3)) return refuse("no zero");
  }
  if (hist) {
    if (bottom.kind === "names") return refuse("bottom axis");
    if (c.real.length > 1) return refuse("another kind");
    const s = [...all].sort((x, y) => x.l - y.l),
      w = median(s.map((b) => b.r - b.l)),
      touch = s.filter((b, k) => k && b.l - s[k - 1]!.r < Math.max(4, w * 0.2)).length;
    if (a.kind === "histogram" && touch < (s.length - 1) * 0.4) return refuse("marks differ");
    // The edge between two bars is the middle of the line between them.
    const edges: { from: number; to: number; b: Bar | null }[] = [];
    s.forEach((b, k) => {
      const prev = s[k - 1],
        l = prev && b.l - prev.r < Math.max(4, w * 0.2) ? (prev.r + b.l) / 2 : b.l - 0.5,
        next = s[k + 1],
        r = next && next.l - b.r < Math.max(4, w * 0.2) ? (b.r + next.l) / 2 : b.r + 0.5;
      const last = edges[edges.length - 1];
      if (last && l - last.to > w * 0.5) {
        // Nothing stands here, and the bars go on beyond it: the stretch holds none.
        const n = Math.round((l - last.to) / w),
          from = last.to;
        for (let i = 0; i < n; i++) edges.push({ from: from + ((l - from) * i) / n, to: from + ((l - from) * (i + 1)) / n, b: null });
      }
      edges.push({ from: l, to: r, b });
    });
    const cuts = evenly([...edges.map((e) => toValue(bottom, e.from)), toValue(bottom, edges[edges.length - 1]!.to)], Math.abs(1 / bottom.b), 1.4),
      say = printer(Math.abs(0.5 / bottom.b), cuts.step);
    edges.forEach((e, k) => {
      const y = e.b ? toValue(side, e.b.t) : 0;
      readings.push({
        set: c.real[0]!,
        x: `${say(cuts.values[k]!)} to ${say(cuts.values[k + 1]!)}`,
        y,
        px: (e.from + e.to) / 2,
        py: e.b ? e.b.t : foot,
      });
      if (e.b) shapes.push({ ...e.b, set: c.real[0]! + 1, kind: "bar", b: Math.max(e.b.b, foot) });
    });
  } else {
    if (bottom.kind !== "names" && bottom.kind !== "dates") return refuse("bottom axis");
    const step = Math.abs(bottom.b),
      name = (b: Bar) => {
        const m = (b.l + b.r) / 2;
        return bottom.ticks.reduce((x, y) => (Math.abs(y.at - m) < Math.abs(x.at - m) ? y : x));
      };
    const gap = bottom.ticks.length > 1 ? median(bottom.ticks.slice(1).map((t, k) => Math.abs(t.at - bottom.ticks[k]!.at))) : step;
    const groups = new Map<string, Bar[]>();
    for (const b of all) {
      const t = name(b);
      if (Math.abs(t.at - (b.l + b.r) / 2) > gap * 0.52) return refuse("names");
      groups.set(t.says, [...(groups.get(t.says) ?? []), b]);
    }
    for (const t of bottom.ticks) {
      const g = groups.get(t.says) ?? [];
      if (a.kind === "stacked bars") {
        const above = g.filter((b) => (b.t + b.b) / 2 < foot).sort((x, y) => y.b - x.b),
          below = g.filter((b) => (b.t + b.b) / 2 >= foot).sort((x, y) => x.t - y.t);
        for (const [run, dir] of [
          [above, 1],
          [below, -1],
        ] as const) {
          let at = foot;
          for (const b of run) {
            const [near, end] = dir === 1 ? [b.b, b.t] : [b.t, b.b];
            if (Math.abs(near - at) > 3) return refuse("marks differ");
            readings.push({ set: b.set - 1, x: t.says, y: toValue(side, end) - toValue(side, at), px: (b.l + b.r) / 2, py: end });
            shapes.push({ kind: "bar", ...b });
            at = end;
          }
        }
        if (new Set(g.map((b) => b.set)).size !== g.length) return refuse("marks differ");
        continue;
      }
      if (new Set(g.map((b) => b.set)).size !== g.length) return refuse("marks differ");
      for (const b of g) {
        const down = base !== null && (b.t + b.b) / 2 > base,
          end = down ? b.b : b.t,
          root = down ? b.t : b.b;
        // A thick black outline standing on a thick axis is a good few pixels of nothing but black.
        const black = (from: number, to: number) => {
          for (let y = Math.ceil(from); y < Math.floor(to); y++)
            for (const k of [0.25, 0.75]) if (light(p.at(Math.round(b.l + (b.r - b.l) * k), y)) > 110) return false;
          return true;
        };
        if (Math.abs(root - foot) > (black(Math.min(root, foot), Math.max(root, foot)) ? 9 : 4)) return refuse("marks differ");
        const r: Reading = { set: b.set - 1, x: t.says, y: toValue(side, end), px: (b.l + b.r) / 2, py: end };
        errorsAt(c, r, 0, c.colours[b.set - 1]!, down);
        readings.push(r);
        shapes.push({ kind: "bar", ...b });
      }
    }
  }
  return finish(c, readings, shapes);
}

/** The colour most of an upright line has. */
const columnOf = (p: Picture, v: Level): Rgb => {
  const all = Array.from({ length: 41 }, (_, k) => p.at(v.y, Math.round(v.l + ((v.r - 1 - v.l) * k) / 40)));
  return [0, 1, 2].map((k) => median(all.map((q) => q[k]!))) as Rgb;
};
/** Adds the ends of the error bar that stands at a reading, when one does. */
function errorsAt(c: Ctx, r: Reading, skip: number, fill: Rgb | null, down = false): void {
  const line = c.stands.find((v) => Math.abs(v.y + 0.5 - r.px) < 3),
    grid = line ? columnOf(c.p, line) : null,
    e = endsOf(c.p, r.px, r.py, skip, c.ground, down ? null : fill, grid);
  if (!e) return;
  const put = (at: number, k: "low" | "high") => {
    if (Number.isNaN(at)) return;
    r[k] = toValue(c.side, at);
    r[k === "low" ? "lowAt" : "highAt"] = at;
  };
  put(e.top, "high");
  put(e.foot, "low");
  r.capped = e.capped;
}

/**
 * Whether the strokes found at the marks are error bars. Haiku's word and the ink have to agree: where it said there are some, a good share of
 * the marks has both ends; where it said there are none, every mark has both and both have caps. A line that runs through a dot has neither.
 */
function errorBars(c: Ctx, readings: Reading[], shapes: Shape[]): void {
  const n = readings.length;
  // GraphPad Prism draws the upper half alone. An SD or a standard error is as long below as above, so the half that is there says it all.
  const kind = meant(c.a.errorBars);
  if (
    n > 1 &&
    c.side.kind !== "tens" &&
    (kind === "SD" || kind === "SE") &&
    readings.every((r) => r.high !== undefined && r.low === undefined && r.high > r.y) &&
    !readings.every((r) => Math.abs(r.highAt! - readings[0]!.highAt!) < 1.5)
  ) {
    for (const r of readings) r.low = 2 * r.y - r.high!;
    c.notes.push(
      `Your graph shows only the upper half of each error bar. ${kind === "SD" ? "An SD" : "A standard error"} is as long below the average as above it.`,
    );
    return;
  }
  const whole = readings.filter((r) => r.low !== undefined && r.high !== undefined),
    said = c.a.errorBars.trim(),
    // Strokes that all end at one height are the grid's or the frame's.
    level = (k: "lowAt" | "highAt") => whole.filter((r) => Math.abs(r[k]! - whole[0]![k]!) < 1.5).length > Math.max(2, whole.length * 0.6),
    are =
      whole.length > 0 &&
      !level("lowAt") &&
      !level("highAt") &&
      (said ? whole.length >= n * 0.4 : n > 2 && whole.length === n && whole.every((r) => r.capped));
  // Strokes that were seen but not at every mark still stand on the picture, so the redraw has to know of them.
  if (said)
    for (const r of readings)
      for (const y of [r.lowAt, r.highAt]) if (y !== undefined) shapes.push({ set: r.set + 1, kind: "stem", x: r.px, from: r.py, to: y });
  if (!are || whole.length < n)
    for (const r of readings) {
      delete r.low;
      delete r.high;
      delete r.lowAt;
      delete r.highAt;
    }
  if (whole.length < n && (are || meant(said))) c.notes.push("The error bars couldn't all be read, so they are left out.");
  else if (are && !meant(said)) c.notes.push("Your graph doesn't say what its error bars show.");
}
/** What the picture says its error bars are, in the short words the rest of the engine knows, or "". */
function meant(said: string): string {
  const k = kindOf(said),
    much = /(\d{2}(?:\.\d)?) ?%/.exec(said)?.[1];
  return k === "se" ? "SE" : k === "sd" ? "SD" : k === "ci" ? `${much ? `${much}% ` : ""}CI` : "";
}

/* ------------------------------------------------------------------------------------------ */
/* Dots                                                                                        */
/* ------------------------------------------------------------------------------------------ */

/** Where a told mark should stand, going by Haiku's reading of it, or else by the place it gave. */
function toldAt(c: Ctx, m: PictureAnswer["marks"][number]): { x: number; y: number } {
  const v = c.bottom.kind === "dates" ? labelDay(m.at) : c.bottom.kind === "names" ? null : labelNumber(m.at),
    n = c.bottom.kind === "names" ? c.bottom.ticks.find((t) => same(t.says, m.at)) : undefined;
  return {
    x: n ? n.at : v !== null && (c.bottom.kind !== "tens" || v > 0) ? toPixel(c.bottom, v) : m.x,
    y: c.side.kind === "tens" && m.value <= 0 ? m.y : toPixel(c.side, m.value),
  };
}
const same = (a: string, b: string): boolean => a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") === b.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Whether words stand just to the right of a place: ink in no set's colour, in several short columns with gaps between them. */
function worded(c: Ctx, x: number, y: number): boolean {
  const cols: number[] = [];
  for (let X = Math.round(x) + 3; X < Math.min(c.p.w, x + 40); X++) {
    let n = 0;
    for (let Y = Math.max(0, Math.round(y) - 7); Y <= Math.min(c.p.h - 1, y + 7); Y++) {
      const q = c.p.at(X, Y);
      if (far(q, c.ground) > 90 && !c.colours.some((o) => o && far(o, q) < 70)) n++;
    }
    cols.push(n);
  }
  const ink = cols.filter((n) => n >= 2 && n <= 14).length;
  return ink >= 8 && cols.filter((n) => n < 2).length >= 3;
}

/** Dots of see-through ink that are darker at their middle than the others of their set, with no second dot found beside them to say why. */
function coated(q: Layers, readings: Reading[], r: number): number {
  let n = 0;
  for (const set of new Set(readings.map((d) => d.set))) {
    const own = readings.filter((d) => d.set === set),
      coat = own.map((d) => {
        const v: number[] = [];
        for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) v.push(q.coats?.[(Math.floor(d.py) + y) * q.w + Math.floor(d.px) + x] ?? 1);
        return median(v);
      }),
      usual = median(coat);
    own.forEach((d, k) => {
      if (coat[k]! > usual * 1.12 && !own.some((o) => o !== d && Math.hypot(o.px - d.px, o.py - d.py) < 1.1 * r)) n++;
    });
  }
  return n;
}

function cloud(c: Ctx): Read {
  const { a, q } = c,
    readings: Reading[] = [],
    shapes: Shape[] = [];
  let odd = 0;
  for (const i of c.real) {
    const told = a.marks.filter((m) => m.set === i + 1).map((m) => toldAt(c, m)),
      f = fieldOf(q, i + 1, told, c.same, c.fitted && !c.same);
    if (!f) return refuse("no marks");
    const got = dotsOf(f);
    odd += got.odd;
    if (got.dots.length > PICTURE_LIMITS.measured) return refuse("too much");
    for (const d of got.dots) {
      // A dot nobody told us of, with words beside it, is an entry of the key that Haiku didn't point out.
      if (!told.some((t) => Math.hypot(t.x - d.x, t.y - d.y) < 3 * f.r) && worded(c, d.x + f.r, d.y)) return refuse("legend");
      readings.push({ set: i, x: String(toValue(c.bottom, d.x)), y: toValue(c.side, d.y), px: d.x, py: d.y });
      shapes.push({ set: i + 1, kind: "dot", x: d.x, y: d.y, r: f.r });
    }
  }
  if (!readings.length) return refuse("no marks");
  const under = c.fitted ? 0 : coated(q, readings, (shapes[0] as { r: number }).r);
  if (under > Math.max(2, readings.length * 0.1)) return refuse("pile");
  if (under)
    c.notes.push(
      `${under === 1 ? "One dot is" : `${under} dots are`} darker than the rest, so more than one may lie there. ${under === 1 ? "It is" : "Each is"} read as one.`,
    );
  if (odd > Math.max(0, readings.length * 0.03)) return refuse("pile");
  if (c.fitted) c.notes.push("The fitted line on your graph is left out. It isn't a reading.");
  if (c.bottom.kind === "names")
    for (const r of readings) {
      const t = c.bottom.ticks.reduce((x, y) => (Math.abs(y.at - r.px) < Math.abs(x.at - r.px) ? y : x));
      if (Math.abs(t.at - r.px) > Math.abs(c.bottom.b) * 0.45) return refuse("names");
      r.x = t.says;
    }
  for (const r of readings) errorsAt(c, r, shapes[0]!.kind === "dot" ? (shapes[0] as { r: number }).r : 4, null);
  return finish(c, readings, shapes);
}

/* ------------------------------------------------------------------------------------------ */
/* Lines                                                                                       */
/* ------------------------------------------------------------------------------------------ */

function lines(c: Ctx): Read {
  const { a, q, p, bottom } = c,
    readings: Reading[] = [],
    shapes: Shape[] = [],
    marked = c.real.filter((i) => a.sets[i]!.drawn !== "line"),
    plain = c.real.filter((i) => a.sets[i]!.drawn === "line");
  const traces = new Map<number, Trace>();
  for (const i of c.real) {
    const t = traceOf(q, i + 1);
    if (!t) return refuse("no marks");
    traces.set(i, t);
  }
  /* Marked lines: the markers are the readings. */
  let behind = 0,
    tiny = false;
  const found = new Map<number, Dot[]>();
  const fields = new Map<number, ReturnType<typeof fieldOf>>();
  for (const i of marked) {
    const told = a.marks.filter((m) => m.set === i + 1).map((m) => toldAt(c, m)),
      f = fieldOf(q, i + 1, told, true);
    // Said to have markers, and there are none to see: it is read as a plain line.
    if (!f || f.r < traces.get(i)!.half * 1.7) {
      plain.push(i);
      continue;
    }
    const got = dotsOf(f, true);
    // Markers no bigger than a few pixels (gnuplot's plus and cross): too few of them can be made out, so the line is read where it bends and at the places Haiku named.
    if (told.length >= 4 && got.dots.length < told.length * 0.7 && f.r < 3.5) {
      tiny = true;
      plain.push(i);
      continue;
    }
    if (got.odd > 1 + got.dots.length * 0.05) return refuse("pile");
    fields.set(i, f);
    found.set(i, got.dots);
  }
  if (found.size) {
    // Lines on one graph are nearly always read at the same places across. One that lacks a marker where another has it is looked at again there.
    const across: number[] = [];
    for (const d of [...found.values()].flat().sort((x, y) => x.x - y.x))
      if (!across.length || d.x - across[across.length - 1]! > 3) across.push(d.x);
    for (const [i, dots] of found) {
      const f = fields.get(i)!,
        t = traces.get(i)!;
      const own = dots.filter((d) => d.seen > 0.45);
      const shared = across.filter((x) => own.some((d) => Math.abs(d.x - x) <= 3)).length;
      const gone: number[] = [];
      if (shared >= across.length * 0.6)
        for (const x of across) {
          if (own.some((d) => Math.abs(d.x - x) <= 3)) continue;
          const y = heightAt(t, x, p.w * 0.2);
          if (y === null) {
            gone.push(x);
            continue;
          }
          const h = hidden(f, x, y, Math.max(6, f.r * 1.5));
          if (h) own.push(h);
          else gone.push(x);
        }
      // A marker wholly behind another's: its line runs straight to it from the one beside it, so where that line would meet the place across says where it is.
      for (const x of gone) {
        const over = [...found]
            .flatMap(([k, ds]) => (k === i ? [] : ds.map((d) => ({ d, r: fields.get(k)!.r }))))
            .find((o) => Math.abs(o.d.x - x) <= 3),
          next = [...own].sort((m, n) => Math.abs(m.x - x) - Math.abs(n.x - x))[0],
          y = over && next ? straightTo(t, next.x, x, f.r + 2, over.r + 2) : null;
        if (y !== null && over && Math.abs(y - over.d.y) < over.r) own.push({ set: i + 1, x: over.d.x, y, seen: 0 });
        else behind++;
      }
      for (const d of own.sort((x, y) => x.x - y.x)) {
        const r: Reading = { set: i, x: String(toValue(bottom, d.x)), y: toValue(c.side, d.y), px: d.x, py: d.y };
        errorsAt(c, r, f.r, null);
        readings.push(r);
        shapes.push({ set: i + 1, kind: "dot", x: d.x, y: d.y, r: f.r });
      }
      // Some programs join their marks with a smooth curve. It is laid over as it was followed, but only where every mark we were told of was found.
      const told = a.marks.filter((m) => m.set === i + 1).map((m) => toldAt(c, m)),
        bent =
          told.length >= 3 &&
          told.every((m) => own.some((d) => Math.abs(d.x - m.x) < p.w * 0.012 + 3 && Math.abs(d.y - m.y) < p.h * 0.03 + 3)) &&
          bowed(t, own),
        way = bent
          ? [...t.y].map((y, k) => ({ x: t.from + k + 0.5, y })).filter((v, k) => !Number.isNaN(v.y) && (k % 5 === 0 || k > t.y.length - 3))
          : own.map((d) => ({ x: d.x, y: d.y }));
      if (bent) {
        // Within a marker the trace follows the marker's own edge, so there the line goes through its middle.
        const free = way.filter((v) => own.every((d) => Math.abs(d.x - v.x) > f.r + 2)),
          off = free.some((v) => {
            const k = own.findIndex((d) => d.x > v.x),
              [m, n] = [own[k - 1], own[k]];
            return m && n && Math.abs(m.y + ((v.x - m.x) / (n.x - m.x)) * (n.y - m.y) - v.y) > Math.max(2, 1.2 * t.half);
          });
        if (off)
          (c.ways ??= new Map()).set(
            i,
            [...free, ...own.map((d) => ({ x: d.x, y: d.y }))].sort((m, n) => m.x - n.x),
          );
      }
      shapes.push({ set: i + 1, kind: "line", at: way, half: t.half, loose: bent, dashed: dashed(q, t) });
    }
  }
  if (behind) c.notes.push(`${behind} ${behind === 1 ? "mark that another hides is" : "marks that others hide are"} left out.`);
  /* Plain lines: read at their corners, or, where they curve, at even steps along the bottom. */
  if (plain.length) {
    const most = 40,
      corners = plain.map((i) => cornersOf(traces.get(i)!, 1.1, most));
    let at: number[] = [];
    let curve = false;
    if (bottom.kind === "names") at = bottom.ticks.map((t) => t.at);
    else if (corners.every((k) => k !== null) && !curvy(corners as { x: number; y: number }[][])) {
      const xs = (corners as { x: number; y: number }[][]).flat().map((k) => k.x),
        said = a.marks.filter((m) => plain.includes(m.set - 1)).map((m) => toldAt(c, m).x);
      // Where there are marks, small as they are, a reading belongs at the place that was named; where there are none, at the bend itself.
      const [one, two] = tiny ? [said, xs] : [xs, said];
      for (const x of [...one, ...two].map((v, k) => ({ v, k })).sort((m, n) => Number(m.k >= one.length) - Number(n.k >= one.length) || m.v - n.v))
        if (!at.some((v) => Math.abs(v - x.v) < Math.max(5, p.w * 0.012))) at.push(x.v);
      at.sort((x, y) => x - y);
    } else {
      curve = true;
      const xs = steps(
        bottom,
        Math.min(...plain.map((i) => traces.get(i)!.from)),
        Math.max(...plain.map((i) => traces.get(i)!.from + traces.get(i)!.y.length)),
      );
      at = xs;
    }
    let lost = 0,
      steep = 0;
    for (const i of plain) {
      const t = traces.get(i)!,
        broken = curve && dashed(q, t),
        own: { x: number; y: number }[] = [];
      for (const x of at) {
        const y = heightAt(t, x, p.w * 0.06) ?? (c.stands.some((v) => Math.abs(v.y + 0.5 - x) < 4) ? pastEnd(t, x) : null);
        if (y === null) {
          // Its first or last stretch may run under another line as well: then it comes out from beside that line.
          const inside = x > t.from && x < t.from + t.y.length,
            seen = [...t.y].map((v, k) => ({ v, x: t.from + k + 0.5 })).filter((v) => !Number.isNaN(v.v)),
            end = x <= t.from ? seen[0]! : seen[seen.length - 1]!,
            beside = (k: number) => Math.abs((heightAt(traces.get(k)!, end.x, p.w * 0.03) ?? Infinity) - end.v) < 4 * t.half + 8;
          if (inside || (Math.abs(x - end.x) < p.w * 0.06 && plain.some((k) => k !== i && beside(k)))) lost++;
          continue;
        }
        // A broken line that starts or ends all but upright may have its last dash anywhere between two gaps, so its end can't be placed.
        const near = x - t.from < 4 ? heightAt(t, x + 6, 20) : t.from + t.y.length - x < 4 ? heightAt(t, x - 6, 20) : null;
        if (broken && near !== null && Math.abs(near - y) > 18) {
          steep++;
          continue;
        }
        own.push({ x, y });
        const r: Reading = { set: i, x: String(toValue(bottom, x)), y: toValue(c.side, y), px: x, py: y };
        if (a.errorBars) errorsAt(c, r, t.half + 1, null);
        readings.push(r);
      }
      // Laid over the picture as it was followed, so that the stretches between the even steps are held to the ink as well.
      const way = curve
        ? [...t.y].map((y, k) => ({ x: t.from + k + 0.5, y })).filter((v, k) => !Number.isNaN(v.y) && (k % 5 === 0 || k > t.y.length - 3))
        : own;
      if (curve && !broken) (c.ways ??= new Map()).set(i, way);
      shapes.push({ set: i + 1, kind: "line", at: way, half: t.half, loose: curve, dashed: dashed(q, t) });
    }
    if (lost) c.notes.push(`${lost} ${lost === 1 ? "place" : "places"} where one line hides another ${lost === 1 ? "is" : "are"} left out.`);
    if (steep)
      c.notes.push(
        `${steep === 1 ? "One end" : `${steep} ends`} of a broken line ${steep === 1 ? "is" : "are"} too steep to read, so ${steep === 1 ? "it is" : "they are"} left out.`,
      );
    if (curve) c.notes.push("The lines have no marks on them, so they are read at even steps along the bottom.");
  }
  if (!readings.length) return refuse("no marks");
  if (bottom.kind === "names")
    for (const r of readings) {
      const t = bottom.ticks.reduce((x, y) => (Math.abs(y.at - r.px) < Math.abs(x.at - r.px) ? y : x));
      if (Math.abs(t.at - r.px) > Math.max(6, Math.abs(bottom.b) * 0.25)) return refuse("names");
      r.x = t.says;
    }
  return finish(c, readings, shapes);
}
/** Whether a line leaves the straight way between its marks for a good part of its length. */
function bowed(t: Trace, own: Dot[]): boolean {
  let n = 0,
    off = 0;
  for (let k = 1; k < own.length; k++) {
    const [a, b] = [own[k - 1]!, own[k]!];
    for (let x = Math.ceil(a.x); x < b.x; x++) {
      const y = t.y[x - t.from];
      if (y === undefined || Number.isNaN(y)) continue;
      n++;
      if (Math.abs(y - a.y - ((b.y - a.y) * (x + 0.5 - a.x)) / (b.x - a.x)) > t.half + 1.5) off++;
    }
  }
  return off > n * 0.12;
}
/** Corners by the dozen, each turning the same way as the last: a smooth curve cut into straight bits, whose corners nobody drew. */
function curvy(all: { x: number; y: number }[][]): boolean {
  return all.some((k) => {
    if (k.length < 5) return false;
    let same = 0;
    const turn = (i: number) => Math.sign((k[i + 1]!.y - k[i]!.y) / (k[i + 1]!.x - k[i]!.x) - (k[i]!.y - k[i - 1]!.y) / (k[i]!.x - k[i - 1]!.x));
    for (let i = 2; i < k.length - 1; i++) if (turn(i) === turn(i - 1)) same++;
    const gaps = k.slice(1).map((q, i) => q.x - k[i]!.x),
      even = Math.max(...gaps) / Math.min(...gaps) < 1.6;
    return same >= (k.length - 3) * 0.85 && !even;
  });
}
/** Even places along the bottom, at a round step, between 12 and 40 of them. */
function steps(s: Scale, from: number, to: number): number[] {
  if (s.kind === "tens") return Array.from({ length: 25 }, (_, k) => from + 0.5 + ((to - from - 1) * k) / 24);
  const [a, b] = [toValue(s, from), toValue(s, to)].sort((x, y) => x - y) as [number, number],
    raw = (b - a) / 25,
    ten = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 2.5, 5, 10].map((k) => k * ten).find((k) => k >= raw * 0.99)!,
    out: number[] = [],
    slack = Math.abs(2.5 / s.b);
  for (let k = Math.ceil((a - slack) / step); k * step <= b + slack; k++) out.push(toPixel(s, k * step));
  return out;
}

/* ------------------------------------------------------------------------------------------ */
/* Box plots                                                                                   */
/* ------------------------------------------------------------------------------------------ */

function boxPlot(p: Picture, a: PictureAnswer, bottom: Scale, side: Scale, box: Box, ground: Rgb, file: string, lying: boolean, grain: number): Read {
  if (bottom.kind !== "names") return refuse("bottom axis");
  const gap = bottom.ticks.length > 1 ? Math.abs(bottom.b) : box.r - box.l,
    got = bottom.ticks.map((t) => ({ name: t.says, w: boxAt(p, t.at, gap, [box.t + 4, box.b - 4], ground) }));
  if (got.some((g) => !g.w)) return refuse("boxes");
  const boxes = got.map(({ name, w }) => {
    // On the turned picture of a lying box the numbers grow downwards.
    const five = [w!.low, w!.q1, w!.middle, w!.q3, w!.high],
      [low, q1, middle, q3, high] = (side.b < 0 ? five : five.reverse()) as [number, number, number, number, number],
      v = [low, q1, middle, q3, high].map((y) => toValue(side, y));
    return { ...w!, low, q1, middle, q3, high, name, values: v, out: w!.loose.map((d) => toValue(side, d.y)) };
  });
  // Haiku read each box by eye. Nine in ten of those numbers have to be close to the measured ones.
  let ok = 0,
    n = 0;
  for (const t of a.boxes) {
    const m = boxes.find((b) => same(b.name, t.at));
    if (!m) return refuse("names");
    for (const [k, v] of [t.low, t.lowerQuarter, t.middle, t.upperQuarter, t.high].entries()) {
      n++;
      if (share(side, v, m.values[k]!) <= 0.035) ok++;
    }
  }
  if (!n || a.boxes.length < boxes.length || ok < n * 0.8) return refuse("disagree", { agreed: [ok, n], boxes });
  const fine = Math.abs((0.5 * grain) / side.b),
    all = boxes.flatMap((b) => [...b.values, ...b.out]),
    snap = evenly(all, fine * 2),
    say = printer(fine, snap.step);
  let k = 0;
  for (const b of boxes) {
    b.values = b.values.map(() => snap.values[k++]!);
    b.out = b.out.map(() => snap.values[k++]!);
  }
  const y = heading(a.side.title, "Value"),
    marks: Ring[] = boxes.flatMap((b, row) => [b.low, b.q1, b.middle, b.q3, b.high].map((v, c) => ({ row, col: c + 1, x: b.x / p.w, y: v / p.h })));
  const loose = boxes.reduce((s, b) => s + b.out.length, 0),
    notes = loose
      ? boxes
          .filter((b) => b.out.length)
          .map((b) => `${b.name} has ${b.out.length === 1 ? "a loose dot" : "loose dots"} at ${b.out.map(say).join(", ")}.`)
      : [];
  if (grain > 1.5) notes.push(BIGGER);
  for (const b of boxes) if (b.crowded) notes.push(`Some loose dots at ${b.name} lie on top of each other, so they aren't all listed.`);
  const table: RawTable = {
    from: { kind: "picture", file },
    // "Wait lower quartile (min)": the words forms/boxes.ts knows the five numbers of a box by, with the unit last.
    head: [
      heading(a.bottom.title, "Group"),
      ...["lowest", "lower quartile", "median", "upper quartile", "highest"].map((w) => y.replace(/^(.*?)\s*(\([^()]*\))?$/, `$1 ${w} $2`).trim()),
    ],
    rows: boxes.map((b) => [b.name, ...b.values.map(say)]),
    ...(a.title ? { caption: a.title } : {}),
    ...(notes.length ? { notes } : {}),
    confirm: true,
    rings: { wide: p.w / p.h, box: [0, 0, 1, 1], fine: { y: fine }, marks },
    theirs: theirBoxes({ a, bottom, side, box, lying }, boxes),
  };
  return { table, sure: true, reasons: [], why: [], notes, readings: [], boxes, agreed: [ok, n], graph: box, told: toldBy(bottom, side) };
}

/* ------------------------------------------------------------------------------------------ */
/* The checks every kind goes through, and the table                                           */
/* ------------------------------------------------------------------------------------------ */

const heading = (s: string, or: string): string => squash(s).slice(0, 60) || or;

function finish(c: Ctx, readings: Reading[], shapes: Shape[]): Read {
  const { a, bottom, side } = c;
  // A key nobody placed leaves its own samples in the picture: a mark from each of two sets, side by side or one above the other, that no reading speaks of.
  if (c.real.length > 1 && a.sets.every((s) => s.keyX === null || s.keyY === null)) {
    const spoken = a.marks.map((m) => ({ set: m.set - 1, ...toldAt(c, m) })),
      odd = readings.filter(
        (r) => !spoken.some((m) => m.set === r.set && Math.abs(m.x - r.px) < c.p.w * 0.02 && Math.abs(m.y - r.py) < c.p.h * 0.05),
      );
    if (odd.some((r) => odd.some((o) => o.set !== r.set && (Math.abs(o.px - r.px) < 2 || Math.abs(o.py - r.py) < 2)))) return refuse("legend");
  }
  if (a.kind !== "histogram" && a.kind !== "stacked bars") errorBars(c, readings, shapes);
  /* 1. What was read, drawn again and laid over the picture. */
  for (const r of readings)
    for (const y of [r.lowAt, r.highAt]) if (y !== undefined) shapes.push({ set: r.set + 1, kind: "stem", x: r.px, from: r.py, to: y });
  const over = left(c.q, shapes, c.same ? 2 : 0);
  /* 2. Haiku's own readings against the ink's. */
  let ok = 0,
    n = 0;
  const off: number[] = [];
  for (const m of a.marks) {
    const i = m.set - 1;
    if (!c.real.includes(i)) continue;
    n++;
    const t = toldAt(c, m),
      own = readings.filter((r) => r.set === i);
    let near: Reading | undefined;
    if (bottom.kind === "names") near = own.find((r) => same(r.x, m.at)) ?? undefined;
    else if (a.kind === "histogram" || a.kind === "bars") near = own.reduce((x, y) => (Math.abs(y.px - m.x) < Math.abs(x.px - m.x) ? y : x), own[0]!);
    else near = own.reduce((x, y) => (Math.hypot(y.px - t.x, y.py - t.y) < Math.hypot(x.px - t.x, x.py - t.y) ? y : x), own[0]!);
    if (!near) continue;
    const wide = Math.max(...bottom.ticks.map((q) => q.at)) - Math.min(...bottom.ticks.map((q) => q.at)),
      dy = side.kind === "tens" && m.value <= 0 ? 1 : share(side, m.value, near.y);
    let good = dy <= 0.03;
    if (a.kind !== "histogram" && a.kind !== "bars" && bottom.kind !== "names") {
      // A line without marks is read beside the place Haiku named, so its height there is what counts.
      if (a.kind === "lines") {
        const at = between(own, t.x);
        // One line under another there: the place was left out, and nobody read it wrongly.
        if (
          at === null &&
          c.real.some(
            (k) =>
              k !== i &&
              Math.abs(
                (between(
                  readings.filter((r) => r.set === k),
                  t.x,
                ) ?? Infinity) - t.y,
              ) <= 8,
          )
        ) {
          n--;
          continue;
        }
        good = at !== null && Math.abs(at - t.y) <= Math.max(6, 0.03 * (c.box.b - c.box.t));
      } else good = good && Math.abs(near.px - t.x) <= Math.max(8, 0.03 * wide);
    }
    if (good) ok++;
    if (near && !(side.kind === "tens" && m.value <= 0)) off.push((toPixel(side, m.value) - toPixel(side, near.y)) / (c.box.b - c.box.t));
  }
  const agreed: [number, number] = [ok, n],
    slips = n - ok,
    allowed = n < 3 ? 0 : Math.max(1, Math.floor(n * 0.2)),
    more = { agreed, readings, notes: c.notes, over };
  if (over.bare > 0.05 || over.empty > 0.05 || over.lump > 0.6) return refuse("doesn't cover", more);
  const stray = strayIn(c.p, c.q, c.box, c.key, c.level, c.stands, shapes, a.kind);
  if (stray.mark) return refuse("left out", more);
  if (stray.rule && !c.fitted) (c.lost ??= []).push("a line across it that belongs to none of its names");
  if (stray.rule && !c.fitted)
    c.notes.push("A line across your graph is left out, because it doesn't belong to any of the names. If it matters, say so under the graph.");
  if (!n || slips > allowed) return refuse("disagree", more);
  // A shift they all share is the rule's fault, not the eye's: a few readings may lean one way by chance, many can't.
  if (n >= 4 && Math.abs(median(off)) > Math.max(0.012, 0.055 / Math.sqrt(n))) return refuse("disagree", more);
  const names = c.real.map((i) => squash(a.sets[i]!.name));
  if (c.real.length > 1 && (names.some((s) => !s) || new Set(names.map((s) => s.toLowerCase())).size < names.length)) return refuse("no names", more);
  /* 3. A number printed beside a mark is the true one, if it is the one that was measured. */
  for (const m of a.marks) {
    const v = m.printed ? labelNumber(m.printed) : null;
    if (v === null) continue;
    const near = readings.find(
      (r) => r.set === m.set - 1 && (bottom.kind === "names" ? same(r.x, m.at) : Math.abs(r.px - m.x) < 8 && Math.abs(r.py - m.y) < 40),
    );
    if (!near) continue;
    const places = (m.printed.split(/[.]/)[1] ?? "").replace(/\D.*/, "").length,
      slack = Math.abs(1.5 / side.b) + 0.5 * 10 ** -places;
    if (side.kind !== "tens" && Math.abs(v - near.y) > slack) {
      if (share(side, v, near.y) > 0.02) return refuse("printed", more);
      continue;
    }
    near.y = v;
  }
  if (c.grain > 1.5) c.notes.push(BIGGER);
  /* 4. Rounded to what the pixels can carry. */
  const pen = (side.by === "strokes" ? 0.5 : 1) * c.grain,
    fineY = Math.abs(pen / side.b),
    fineX = Math.abs(((bottom.by === "strokes" ? 0.5 : 1) * c.grain) / bottom.b),
    ys = evenly(
      readings.map((r) => r.y),
      side.kind === "tens" ? 0 : fineY * 2,
    ),
    sayY = printer(fineY, ys.step, side.kind === "tens" ? 10 ** Math.abs(pen / side.b) - 1 : undefined);
  readings.forEach((r, k) => (r.y = Number(sayY(ys.values[k]!))));
  const ends = readings.flatMap((r) => [r.low, r.high]).filter((v) => v !== undefined),
    sayE = printer(fineY, null, side.kind === "tens" ? 10 ** Math.abs(pen / side.b) - 1 : undefined);
  if (ends.length) for (const r of readings) for (const k of ["low", "high"] as const) if (r[k] !== undefined) r[k] = Number(sayE(r[k]!));
  if (a.kind !== "histogram" && (bottom.kind === "numbers" || bottom.kind === "tens")) {
    const xs = readings.map((r) => Number(r.x));
    // Marks that share a place across share one number there.
    const at = together(
        readings.map((r) => r.px),
        a.kind === "lines" ? 3 : 0.35,
      ),
      mean = at.map((g) => median(xs.filter((_, k) => at[k] === g))),
      sx = evenly(mean, bottom.kind === "tens" ? 0 : fineX * 2),
      say = printer(fineX, sx.step, bottom.kind === "tens" ? 10 ** Math.abs((0.5 * c.grain) / bottom.b) - 1 : undefined);
    readings.forEach((r, k) => (r.x = say(sx.values[k]!)));
  }
  if (bottom.kind === "dates" && a.kind !== "bars") {
    const day = readings.map((r) => Number(r.x)),
      slack = Math.abs(1.6 / bottom.b),
      first = (d: number) => {
        const t = new Date(d * 864e5),
          y = t.getUTCFullYear(),
          m = t.getUTCMonth(),
          [p0, p1] = [Date.UTC(y, m, 1) / 864e5, Date.UTC(y, m + 1, 1) / 864e5];
        return d - p0 < p1 - d ? p0 : p1;
      },
      months = day.every((d) => Math.abs(first(d) - d) <= slack);
    readings.forEach((r, k) => {
      const d = months ? first(day[k]!) : Math.round(day[k]!);
      r.x = new Date(d * 864e5).toISOString().slice(0, months ? 7 : 10);
    });
  }
  return {
    table: tableOf(c, readings, { x: bottom.kind === "numbers" ? fineX : undefined, y: side.kind === "tens" ? undefined : fineY }),
    sure: true,
    reasons: [],
    why: [],
    notes: more.notes,
    readings,
    boxes: [],
    agreed,
    graph: c.box,
    told: toldBy(bottom, side),
  };
}
/** A line's height between two of its readings. */
function between(own: Reading[], x: number): number | null {
  const s = [...own].sort((a, b) => a.px - b.px),
    k = s.findIndex((r) => r.px >= x - 4);
  if (k < 0) return null;
  if (k === 0 || Math.abs(s[k]!.px - x) <= 4) return s[k]!.px - x > 12 ? null : s[k]!.py;
  const [a, b] = [s[k - 1]!, s[k]!];
  return a.py + ((b.py - a.py) * (x - a.px)) / (b.px - a.px);
}
const together = (v: number[], slack: number): number[] => {
  const heads: number[] = [];
  return v.map((x) => {
    const k = heads.findIndex((h) => Math.abs(h - x) <= slack);
    return k >= 0 ? k : heads.push(x) - 1;
  });
};

/** What a row of names is called where the axis has no title of its own. */
const sortOf = (names: string[]): string => {
  const all = (r: RegExp) => names.every((n) => r.test(n.trim()));
  if (all(/^(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?$/i)) return "Month";
  if (
    all(/^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?$/i) ||
    all(/^(?:\d{1,2} )?(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?(?: \d{1,2})?$/i)
  )
    return "Day";
  return "Name";
};
function tableOf(c: Ctx, readings: Reading[], fine: Rings["fine"]): RawTable {
  const { a, p } = c,
    many = c.real.length > 1,
    x = heading(a.bottom.title, c.bottom.kind === "names" ? sortOf(c.bottom.ticks.map((t) => t.says)) : "Across"),
    // "Share of trips" over 0%, 20% and 40% is in per cent, though only its numbers say so.
    per = a.side.ticks.length > 1 && a.side.ticks.every((t) => /\d\s*%$/.test(t.says.trim())) && !/%|per ?cent/i.test(a.side.title) ? " (%)" : "",
    y0 = `${heading(a.side.title, "Value")}${per}`,
    y = y0 === x ? `${y0} (up)` : y0,
    head = [x, y],
    bars = readings.filter((r) => r.low !== undefined || r.high !== undefined),
    rings: Ring[] = [];
  // One column for bars as long above as below, two where they differ; none when only some marks have one, or half of one can't be seen.
  const half = Math.abs(1.6 / c.side.b),
    both = bars.length === readings.length && bars.every((r) => r.low !== undefined && r.high !== undefined),
    evenBars = both && c.side.kind !== "tens" && bars.every((r) => Math.abs(r.high! + r.low! - 2 * r.y) <= half * 2);
  let errors: (string | undefined)[] | undefined;
  if (evenBars) {
    head.push(`${y} ± ${meant(a.errorBars)}`.trim());
    errors = [undefined, undefined, y];
  } else if (both) {
    head.push(`${y}, low end`, `${y}, high end`);
    errors = [undefined, undefined, y, y];
  }
  if (many) {
    head.push("Set");
    errors?.push(undefined);
  }
  const places = (v: number[]) => Math.min(8, Math.max(0, ...v.map((q) => (String(q).split(".")[1] ?? "").length))),
    digits = places(readings.map((r) => r.y)),
    endDigits = places(readings.flatMap((r) => [r.low ?? 0, r.high ?? 0])),
    put = (v: number, d = digits) => (c.side.kind === "tens" ? String(v) : v.toFixed(d));
  const rows = readings.map((r, row) => {
    const out = [r.x, put(r.y)];
    rings.push({ row, col: 1, x: r.px / p.w, y: r.py / p.h });
    if (evenBars) {
      out.push(((r.high! - r.low!) / 2).toFixed(endDigits));
      for (const at of [r.highAt, r.lowAt]) if (at !== undefined) rings.push({ row, col: 2, x: r.px / p.w, y: at / p.h });
    } else if (both) {
      out.push(put(r.low!, endDigits), put(r.high!, endDigits));
      rings.push({ row, col: 2, x: r.px / p.w, y: r.lowAt! / p.h }, { row, col: 3, x: r.px / p.w, y: r.highAt! / p.h });
    }
    if (many) out.push(squash(a.sets[r.set]!.name));
    return out;
  });
  const notes = [...c.notes],
    lost = [
      ...(c.lost ?? []),
      ...(bars.length && !both ? ["error bars that can't all be measured"] : []),
      ...(notes.some((n) => /shaded band/.test(n)) ? ["a shaded band"] : []),
      ...(notes.some((n) => /^The error bars couldn't all be read/.test(n)) ? ["error bars that can't all be measured"] : []),
      ...(notes.some((n) => /^\d+ marks? that/.test(n)) ? ["marks that others hide"] : []),
      ...(notes.some((n) => /too steep to read/.test(n)) ? ["the end of a broken line"] : []),
    ],
    theirs = theirsOf(
      c,
      readings,
      ["at", "v", ...(evenBars ? (["err"] as const) : both ? (["low", "high"] as const) : []), ...(many ? (["set"] as const) : [])],
      lost,
    );
  return {
    from: { kind: "picture", file: c.file },
    head,
    rows,
    ...(a.title ? { caption: a.title } : {}),
    ...(errors ? { errors } : {}),
    ...(notes.length ? { notes } : {}),
    confirm: true,
    rings: { wide: p.w / p.h, box: [0, 0, 1, 1], fine, marks: rings },
    ...(theirs ? { theirs } : {}),
  };
}
