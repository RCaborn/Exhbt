import { loose, tied } from "../exhbt/tied";
import type { NewThemeId } from "../portfolio-themes-new-types";
import type { TileShows, TileSize } from "./hang";
import type { Spot } from "./lay";
import WIDTHS from "./widths.json";

/**
 * How large the words on a tile can be set (decision 0050). Everything is worked out from the letters, the tile's
 * size and its shape, so the server writes it into the page and nothing moves once the page has loaded. No word is
 * ever cut: a long one is set smaller, and a title never under 15 pixels. One unit is a pixel on a wall 1,120 wide,
 * or on a phone's wall 350 wide. Pinned by e2e/tiles-fit.spec.ts.
 */

/** The height of a row, and the two walls' widths. */
export const ROW = 118;
export const WALL = 1120;
export const SLIM = 350;

/** What a tile knows of a project. An empty string is a thing it does not have. */
export type TileWork = {
  /** The key figure, "2.6%" or "Half", and what it counts, in four words at most. */
  number: string;
  label: string;
  /** The result in six words at most, as the person typed it for their tile. */
  result: string;
  /** What the project's last box says was found, which heads the tile where they typed no result. */
  found?: string;
  /** Its title, which is mostly its question. */
  title: string;
  /** Ten words at most, typed by the person. The title stands there where they typed none. */
  line: string;
  /** Its steps, as the project shows them, and what stands beside each, or "". */
  steps: readonly string[];
  details?: readonly string[];
  quote?: { words: string; who: string } | null;
  /** How many rows today's simple chart has, while the engine has not drawn the graph. */
  bars?: number;
  /** It has a shape, which is what a Medium tile shows of it (components/charts/themed/SmallChart.tsx), in the room of any other graph's. */
  shape?: boolean;
};
/** The advert's phrase on a tile, and the student's own step that shows it (lib/jobs/phrase.ts). */
export type TilePair = { asks: string; by?: string | null };

type Dress = {
  /** The gaps on a laptop, across and down, and on a phone. */
  gx: number;
  gy: number;
  gs: number;
  /** The room inside a tile, by size, on a laptop and on a phone. */
  pad: readonly number[];
  slim: readonly number[];
  /** How large its numbers and its labels run. */
  num: number;
  lab: number;
  /** The height of a line of number, of label and of title. */
  nh: number;
  rh: number;
  tl: number;
  /** How tight each sits. */
  nt: number;
  rt: number;
  tt: number;
  /** The same for a word that stands in for a number, such as Half: figures can be set tight, but an l and an f then touch. */
  wt: number;
  /** How far that word's last letter leans out. */
  wo?: number;
  /** How much larger its running words are set. */
  ln: number;
  /** What stands under a large number, in ems of it. */
  under: number;
  /** For a face that is drawn wider when it is set small: how much wider, for each pixel under 96. */
  near?: number;
  /** The room a frame round the number takes, in ems of it. */
  frame?: number;
};
const RULED = { gx: 1, gy: 1, gs: 1, pad: [0, 24, 25, 28, 38], slim: [0, 15, 18, 20, 20] };
const CARDS = { gx: 16, gy: 16, gs: 12, pad: [0, 18, 22, 25, 34], slim: [0, 14, 17, 19, 19] };
/** What each theme changes. */
export const DRESS: Record<NewThemeId, Dress> = {
  exhbt2: { ...CARDS, num: 1, lab: 1, nh: 0.84, rh: 1.16, tl: 0.98, nt: -0.028, rt: -0.015, tt: -0.022, wt: 0.01, ln: 1, under: 0.05, near: 0.00142 },
  plate: { ...RULED, num: 1.08, lab: 1.06, nh: 0.8, rh: 1.1, tl: 1, nt: -0.03, rt: -0.015, tt: -0.02, wt: 0, wo: 0.07, ln: 1.08, under: 0 },
  field: { ...CARDS, pad: [0, 20, 24, 27, 36], num: 0.95, lab: 0.98, nh: 0.86, rh: 1.16, tl: 1.02, nt: -0.028, rt: -0.015, tt: -0.022, wt: -0.01, ln: 1, under: 0 },
  drawing: { ...CARDS, gx: 18, gy: 18, gs: 14, pad: [0, 20, 23, 25, 34], num: 1.02, lab: 1.02, nh: 0.8, rh: 1.16, tl: 1, nt: -0.01, rt: 0.005, tt: 0, wt: 0.01, ln: 1, under: 0.13 },
  night2: { ...RULED, num: 1.34, lab: 1.3, nh: 0.74, rh: 1.04, tl: 0.96, nt: -0.02, rt: -0.005, tt: -0.015, wt: 0, ln: 1, under: 0 },
  ledger2: { ...RULED, num: 0.94, lab: 0.96, nh: 0.86, rh: 1.16, tl: 1.04, nt: -0.04, rt: -0.015, tt: -0.022, wt: -0.022, ln: 1, under: 0.13 },
  logbook: { ...RULED, num: 0.74, lab: 0.86, nh: 1.24, rh: 1.2, tl: 1.14, nt: -0.08, rt: -0.05, tt: -0.06, wt: -0.06, ln: 1, under: 0, frame: 0.3 },
  gallery: { gx: 30, gy: 50, gs: 26, pad: [0, 0, 0, 0, 0], slim: [0, 0, 0, 0, 0], num: 1.42, lab: 1.1, nh: 0.77, rh: 1.02, tl: 0.9, nt: -0.012, rt: -0.012, tt: -0.02, wt: 0.005, ln: 1, under: 0 },
};

/* ---------- how wide words are ---------- */

/** The faces measured in widths.json: a theme's display face as a name, a title and a label, and its running words. */
export type Face = "name" | "text" | "rest" | "body";
const PLACE_OF = new Map([...WIDTHS.chars].map((c, i) => [c, i]));
/** A letter the table doesn't hold is taken to be a wide one. */
const strange = (c: string) => (/[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(c) ? 100 : 66);
/** How wide some words are, in ems. */
export function emOf(s: string, look: NewThemeId, face: Face = "text", track = 0): number {
  const widths: readonly number[] = WIDTHS[look][face];
  let t = 0;
  for (const c of s.normalize("NFD")) if (!/\p{M}/u.test(c)) t += (widths[PLACE_OF.get(c) ?? -1] ?? strange(c)) / 100 + track;
  return t;
}

/** A word this long may break after its hyphen; a shorter one, such as next-day, stays whole. */
const UNBROKEN = 13;
/** Where a line may break: after a space, but not between a number and its unit, or after the hyphen of a long word. */
export const bitsOf = (s: string): string[] => tied(s).split(/(?<= )/).flatMap((b) => (b.trimEnd().length < UNBROKEN ? [b] : b.split(/(?<=-)/))).filter(Boolean).map(loose);
/** The same words in runs, for the page to print: `whole` is a hyphened word, or a number with its unit, that must not break, so what is drawn is what was measured. */
export const keptRuns = (s: string): { words: string; whole: boolean }[] =>
  tied(s)
    .split(/((?<!\S)\S+-\S+|(?<!\S)\S{0,9}\d\u00a0\S{1,9}(?!\S))/)
    .filter(Boolean)
    .map((words) => ({ words: loose(words), whole: /^\S+(?:-|\u00a0)\S+$/.test(words) && words.length < UNBROKEN }));

/** How much wider a line runs than the table says: two in a hundred are kept back for pairs of letters it doesn't know. */
const runs = (look: NewThemeId, size: number) => 1.022 * (1 + (DRESS[look].near ?? 0) * Math.max(0, 96 - size));
const slack = (look: NewThemeId, size: number, face: Face) => (face === "body" ? 1.012 : runs(look, size));
/** The height of a line of title, in ems: a theme's own when it is set large, looser as it gets small and runs to more lines. */
const leadOf = (size: number, tl: number) => Math.max(tl, Math.min(1.14, tl + 0.16 * Math.min(1, Math.max(0, (40 - size) / 20))));

type FitTo = { face?: Face; track?: number; lh?: number | ((size: number) => number); max?: number; min?: number; tail?: number; calm?: number };
/** The largest size, up to `max`, at which words fit a box, broken between words or after a hyphen. `calm` gives up that share of the size to save a line. */
export function fitWords(s: string, w: number, h: number, look: NewThemeId, { face = "text", track = 0, lh = 1.1, max = 99, min = 15, tail = 0, calm = 1 }: FitTo = {}): number {
  const bits = bitsOf(s).map((b) => [emOf(b, look, face, track), emOf(b.trimEnd(), look, face, track)] as const);
  /** How many lines at this size, or 0 when a word is wider than the box. */
  const rows = (z: number) => {
    const room = w / (z * slack(look, z, face));
    let lines = 1;
    let x = 0;
    for (const [all, bare] of bits) {
      if (bare > room) return 0;
      if (x + bare > room) {
        lines++;
        x = 0;
      }
      x += all;
    }
    return lines;
  };
  const fits = (z: number) => {
    const n = rows(z);
    return n > 0 && (n * (typeof lh === "function" ? lh(z) : lh) + tail) * z <= h;
  };
  let lo = min;
  let hi = max;
  if (fits(hi)) lo = hi;
  else {
    for (let i = 0; i < 12; i++) {
      const z = (lo + hi) / 2;
      if (fits(z)) lo = z;
      else hi = z;
    }
    lo = Math.floor(lo * 4) / 4;
  }
  if (calm < 1) {
    const n = rows(lo);
    for (let z = lo; z >= Math.max(min, lo * calm); z -= 0.5) if (rows(z) < n && fits(z)) return z;
  }
  return lo;
}

/** A name in at most `rows` lines: the width in ems of its longest line when it is broken as evenly as it can be. */
export function nameEm(name: string, look: NewThemeId, rows: number, size = 96): number {
  const bits = bitsOf(name);
  const n = bits.length;
  const cased = (s: string) => (look === "drawing" ? s.toUpperCase() : s);
  const wide = (a: number, b: number) => emOf(cased(bits.slice(a, b).join("").trimEnd()), look, "name", DRESS[look].tt) * runs(look, size);
  // The narrowest longest line for the first i pieces on m lines, a line at a time: a name of many words costs no more than a short one.
  let best = Array.from({ length: n + 1 }, (_, i) => (i ? wide(0, i) : 0));
  for (let m = 2; m <= Math.min(rows, n); m++) {
    const before = best;
    best = before.map((one, i) => {
      let low = one;
      for (let cut = 1; cut < i; cut++) low = Math.min(low, Math.max(before[cut]!, wide(cut, i)));
      return low;
    });
  }
  return best[n]!;
}

/* ---------- a key figure ---------- */

/** A figure's unit is set at this share of it, and a sign in front takes this much room besides. */
const UNIT = 0.42;
const SIGN = 0.05;
const SIGNED = /^[+\u2212\u00a3$\u20ac-]+/;
/** "95 ms" as its figure and its unit; anything else is all figure. */
export function splitOf(s: string): readonly [figure: string, unit: string] {
  const m = /^([+\u2212\u00a3$\u20ac-]*[\d.,]+%?)(\s.+)$/.exec(s);
  return m ? [m[1]!, m[2]!] : [s, ""];
}
export const isWord = (s: string): boolean => !/\d/.test(s);
/** How wide a figure and its unit are, in ems of the figure. */
export function figureEm(s: string, look: NewThemeId): number {
  const L = DRESS[look];
  const [v, unit] = splitOf(s);
  const word = isWord(v);
  const signs = (SIGNED.exec(v) ?? [""])[0].length * SIGN;
  return (emOf(v, look, "name", word ? L.wt : L.nt) + (unit ? emOf(unit, look, "name", -0.02) * UNIT : 0) + signs + (word ? (L.wo ?? 0) : 0)) * 1.01 + (L.frame ?? 0);
}

/** How many lines some words take in a column. */
export function rowsOf(s: string, w: number, size: number, look: NewThemeId, face: Face = "body", track = 0): number {
  const room = w / (size * slack(look, size, face));
  let lines = 1;
  let x = 0;
  for (const b of bitsOf(s)) {
    if (x && x + emOf(b.trimEnd(), look, face, track) > room) {
      lines++;
      x = 0;
    }
    x += emOf(b, look, face, track);
  }
  return lines;
}
const longestBit = (s: string, look: NewThemeId) => Math.max(...bitsOf(s).map((x) => emOf(x.trimEnd(), look, "rest", DRESS[look].rt)));

type Head = { big: number; label: number; gap: number; beside: boolean; share?: number; under?: number };
/**
 * A number and its few words, the words beside it or under it, as large as the room lets them be: [number, words].
 * The words give up to a twelfth of their size to save a line.
 */
export function headOf(n: string, few: string, w: number, h: number, look: NewThemeId, { big, label, gap, beside, share = 1, under = 0 }: Head): [number, number] {
  const L = DRESS[look];
  const em = figureEm(n, look);
  const longest = longestBit(few, look);
  // A number cut down to the room has wider letters than it had before, so it is measured again at its new size.
  const less = (z: number) => Math.min(z, (share * w) / (em * runs(look, z)));
  for (let f = 1; f > 0.24; f -= 0.03) {
    const b = less(less(less(big * f)));
    const full = Math.max(15, label * (f > 0.5 ? Math.max(f, 0.76) : 1.52 * f));
    const room = beside ? w - b * em * runs(look, b) - gap : w;
    if (longest * full * runs(look, full) > room) continue;
    const lines = (x: number) => rowsOf(few, room, x, look, "rest", L.rt);
    const most = lines(full);
    let l = full;
    if (most > 1) {
      for (let x = full; x >= Math.max(15, full * 0.92); x -= 0.25) {
        if (lines(x) < most) {
          l = x;
          break;
        }
      }
    }
    const words = lines(l) * l * L.rh;
    const tall = b * (L.nh + under);
    if (beside ? Math.max(tall, words) <= h : tall + gap + words <= h) return [b, l];
  }
  // A very long result: the number at its smallest, then its words as large as the rest of the room allows.
  const b = Math.min(big * 0.25, (0.5 * w) / em);
  const max = Math.max(15, label * 0.5);
  return [b, fitWords(few, beside ? w - b * em * runs(look, b) - gap : w, beside ? h : h - b * (L.nh + under) - gap, look, { face: "rest", track: L.rt, lh: L.rh, max })];
}

/** The words under a Small tile's number go up in steps, so neighbours share a size or differ by a clear one. */
const RUNGS = [15, 17, 19, 21, 23, 26, 30, 34, 38, 42];
function grown(few: string, n: number, l: number, w: number, h: number, look: NewThemeId, gap: number, share: number): number {
  const L = DRESS[look];
  const longest = longestBit(few, look);
  let best = l;
  for (const rung of RUNGS) {
    const q = rung * L.lab;
    if (q > best && q <= n * share && longest * q * runs(look, q) <= w && n * L.nh + gap + rowsOf(few, w, q, look, "rest", L.rt) * q * L.rh <= h) best = q;
  }
  return best;
}

/* ---------- what stands in a tile ---------- */

/** The shape a size takes on a laptop, from the place it was given. */
export type Lay = "wide" | "stack" | "side" | "poster" | "strip" | "block";
export const layOf = (z: TileSize, t: Pick<Spot, "h">): Lay => (z === 4 ? "wide" : z === 3 ? (t.h === 4 ? "stack" : "side") : z === 2 ? (t.h === 3 ? "poster" : "side") : t.h === 1 ? "strip" : "block");
/** And on a phone: a whole row, or for a Small one half a row, or a row it has to itself. */
export type Slim = "whole" | "half" | "lone";
export const slimOf = (z: TileSize, p: Pick<Spot, "w">): Slim => (z > 1 ? "whole" : p.w === 1 ? "half" : "lone");

/** The steps a tile has room for: four at most. A longer list keeps its first two and its last two, and one that answers the advert takes the second place. */
export function stepsOf(steps: readonly string[], by?: string | null): readonly string[] {
  const n = steps.length;
  if (n < 5) return steps;
  const m = by ? steps.indexOf(by) : -1;
  return [steps[0]!, steps[m > 1 && m < n - 2 ? m : 1]!, steps[n - 2]!, steps[n - 1]!];
}

/** On a page for a job the two larger sizes read as a sentence. "Mentions" is true of every phrase, because each is a piece of the advert. */
export const LEAD = "Your advert mentions";
/** The most words that sentence and its step have together; over it, the tile leaves LEAD out. */
export const PAIR_WORDS = 14;
/** The most rows of today's chart that stand no taller than a Full tile's heading. */
const SHORT = 2;
const count = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export type TileParts = {
  /** It shows a graph or a picture. */
  drawn: boolean;
  /** Its steps run across the foot: there is no graph for them to lead into, or it is today's chart with a row or two, which would leave a gap beside a column of steps. */
  across: boolean;
  steps: boolean;
  /** LEAD, or "". */
  lead: string;
  /** The steps it prints, or none. */
  how: readonly string[];
  /** The step among them that answers the advert, which is marked, or "". */
  own: string;
  /** The step printed under the phrase, or "". */
  by: string;
  num: boolean;
  /** Its heading, where that is words. */
  head: string;
  line: string;
};
/**
 * What stands in a tile, from its size, what it shows and the pair it carries: the page that draws it and the sums
 * below both ask this. A Small tile has the phrase and its number, and no step. A step that only says what the tile's
 * own heading says is left out.
 *
 * From Medium up a tile says what was found and what the project is about: "8 mm was the favourite by a long way" over
 * "What size hole should you drill in a bee hotel?". Either alone tells a stranger too little. A tile with room for one of
 * them, which is a Small one, one led by a quote and one that answers an advert, has the title.
 */
export function partsOf(work: TileWork, z: TileSize, see: TileShows, pair?: TilePair | null): TileParts {
  const answers = pair?.by ?? "";
  const drawn = see === "graph" || see === "picture";
  const short = z === 4 && see === "graph" && work.bars !== undefined && work.bars <= SHORT;
  const across = z > 2 && (!drawn || short) && work.steps.length > 0;
  const steps = across || (z === 4 && work.steps.length > 0);
  // A match stored before 25 Dec 2026 may quote the step's detail, which led the step then: "22 Sundays" is the step "Checked every hole".
  const own = answers && (work.steps.includes(answers) ? answers : (work.steps[work.details?.indexOf(answers) ?? -1] ?? ""));
  const num = work.number !== "" && see !== "words" && see !== "quote";
  const head = work.result || (z > 1 && see !== "quote" && !pair && work.found) || work.title;
  const about = work.line || (num || head !== work.title ? work.title : "");
  const again = [head, work.title, `${work.number} ${work.label}`].some((s) => bare(s) !== "" && bare(s) === bare(answers));
  const by = z > 1 && !again && !(steps && own) ? answers : "";
  return {
    drawn,
    across,
    steps,
    lead: pair && z > 2 && count(LEAD) + count(pair.asks) + count(by) <= PAIR_WORDS ? LEAD : "",
    how: steps ? stepsOf(work.steps, own || by) : [],
    own: steps ? own : "",
    by,
    num,
    head,
    // Beside a Medium graph, which has no words of its own, a heading in words needs the title. A number has its label.
    line: !by && !(pair && z === 4) && see !== "quote" && (z > 2 || (z === 2 && (!drawn || (!num && !work.line)))) ? about : "",
  };
}

/* ---------- every size on one tile ---------- */

type Key = "block" | "strip" | "poster" | "side2" | "stack" | "side3" | "wide";
type Three = readonly [number: number, label: number, line: number];
/** The number at its largest, the label and the line, for each size and shape on a laptop; then for a number set on its own; then on a phone. */
const TYPE: Record<Key, Three> = { block: [100, 30, 0], strip: [60, 19, 0], poster: [76, 20, 16.5], side2: [90, 19.5, 16.5], stack: [112, 28, 17.5], side3: [112, 27, 17], wide: [178, 37, 19] };
const ALONE: Record<Exclude<Key, "block" | "strip">, Three> = { poster: [210, 25, 16.5], side2: [178, 25, 16.5], stack: [270, 38, 17.5], side3: [190, 34, 17], wide: [330, 58, 19] };
const TYPE_SLIM: Record<"half" | "lone" | "whole2" | "whole3" | "whole4", Three> = { half: [54, 17, 0], lone: [76, 22, 0], whole2: [60, 19, 16], whole3: [100, 22, 16], whole4: [136, 27, 16.5] };
/** Under all that is in a Large or Full tile it says where a press leads, "Read the project": the room for that line and the space over it. */
export const READ = 48;
/** The least and the most a Full tile gives a graph from the engine, which is drawn to the room it has. Today's chart and words are as tall as they are. */
const GRAPH = [430, 506] as const;
/** The most height a heading in words takes over a Full tile's steps, about three lines at its largest: a long one is set smaller, so the steps beside a short graph don't leave a gap under it. */
const HEADING = 142;
/** A heading over today's chart, at its smallest, by size. */
const LEAST = [15, 15, 18, 24, 24] as const;
/** The share of the tile its words take beside a graph, by how many columns it has. */
const COLUMN: Partial<Record<Key, Record<number, number>>> = { side2: { 5: 0.44, 6: 0.42, 8: 0.36, 12: 0.4 }, side3: { 8: 0.34, 9: 0.33, 12: 0.34 }, wide: { 12: 0.345 } };
/** A title at its largest, alone and beside a graph, and a quote at its largest. */
const TITLE: Record<Exclude<Key, "block" | "strip">, readonly [number, number]> = { poster: [66, 25], side2: [62, 28], stack: [76, 34], side3: [66, 30], wide: [64, 44] };
const QUOTE: Record<Exclude<Key, "block" | "strip">, number> = { poster: 48, side2: 40, stack: 92, side3: 72, wide: 84 };

/**
 * A tile's sizes as numbers for its style, in pixels: number (n), label (l), line (p), title (t) and quote (q), each on a
 * laptop (w) and on a phone (s); `cw`, the width of the words' column; `hw` and `hs`, the height of a line of title in ems;
 * and `fh`, how tall a Full tile with a graph from the engine, or a picture, stands on a laptop.
 */
export type TileType = Partial<Record<"nw" | "ns" | "lw" | "ls" | "pw" | "ps" | "tw" | "ts" | "qw" | "qs" | "cw" | "hw" | "hs" | "fh", number>>;
export type Setting = { size: TileSize; wide: Pick<Spot, "w" | "h">; phone: Pick<Spot, "w">; shows: TileShows; pair?: TilePair | null };

/**
 * Every size on one tile. On a laptop a tile's height is fixed, so everything else is added up first and the number,
 * title or quote is given what is left. A Full tile has a row of its own, so it comes down to what is in it, and that
 * height is only the most it may take. On a phone a tile is as tall as its words.
 */
export function setting(work: TileWork, at: Setting, look: NewThemeId): TileType {
  const s: TileType = {};
  onLaptop(work, at, look, s);
  onPhone(work, at, look, s);
  if (at.shows !== "quote") {
    if (s.tw) s.hw = leadOf(s.tw, DRESS[look].tl);
    if (s.ts) s.hs = leadOf(s.ts, DRESS[look].tl);
  }
  return s;
}

const nameType = (z: TileSize, look: NewThemeId): FitTo => ({ face: "name", track: DRESS[look].tt, lh: (q) => leadOf(q, DRESS[look].tl), tail: z > 1 ? 0.17 : 0, calm: z > 1 ? 1 : 0.9 });
/** A theme whose numbers run very large sets a title standing alone larger too. */
const tallOf = (look: NewThemeId) => (DRESS[look].num > 1.2 ? 1.25 : 1);

function onLaptop(work: TileWork, { size: z, wide: t, shows: see, pair }: Setting, look: NewThemeId, s: TileType): void {
  const L = DRESS[look];
  const lay = layOf(z, t);
  const key: Key = lay === "side" ? (z === 3 ? "side3" : "side2") : lay;
  const large = key as Exclude<Key, "block" | "strip">;
  const P = partsOf(work, z, see, pair);
  const alone = z > 1 && !P.drawn;
  const title = P.head;
  const pad = L.pad[z]!;
  const W = (t.w * (WALL + L.gx)) / 12 - L.gx;
  const inW = W - pad * 2;
  const inH = t.h * ROW - L.gy - pad * 2;
  const side = P.drawn ? COLUMN[key] : undefined;
  const col = side ? W * side[t.w]! - pad : inW;
  const more = t.w === 12 && z < 4 ? 1.36 : t.w >= 8 && z < 3 ? 1.14 : 1;
  const rows = (x: string, size: number, w = col) => rowsOf(x, w, size, look);

  let [big, label, line] = alone ? ALONE[large] : TYPE[key];
  if (lay === "block" && t.h === 3) big *= 1.3;
  else if (lay === "block" && t.w > 3 && !pair) big *= 1.2;
  if (lay === "block" && pair) label = 21;
  line *= more > 1.2 ? 1.12 : 1;
  label *= more * L.lab;
  big *= more * L.num;
  if (side) s.cw = col;
  if (line) s.pw = line;

  // What the phrase, the line, the steps and the graph take, before the number is given the rest.
  const say = 15.5 * L.ln;
  let used = z === 3 ? READ : 0;
  let room = col;
  if (pair) {
    const chip = (size: number) => {
      const lines = (x: string) => rows(x, size, (col - 1.2 * size) / 1.06);
      return (lines(pair.asks) + (P.lead && lines(`${P.lead} ${pair.asks}`) > 1 ? 1 : 0)) * size * 1.56;
    };
    if (lay === "strip") {
      const em = (x: string) => emOf(x, look, "body") * 1.02;
      s.cw = Math.min(0.58 * inW, Math.max(em(pair.asks) * 1.06 * 15.5 + 26, P.by ? em(P.by) * say + 30 : 0));
      room = inW - s.cw - 18;
    } else if (z < 3) used += chip(15.5) + 14 + (P.by ? 8 + rows(P.by, say, col - 28) * say * 1.3 : 0);
    else if (z === 3) used += chip(19) + 15 + (P.by ? (side && !pad ? 40 : 16) + rows(P.by, 17.5, col - 27) * 17.5 * 1.3 : 0);
    else used += chip(24) + 20;
  }
  if (P.line) used += 14 + rows(P.line, line * L.ln) * line * L.ln * 1.4;
  if (P.across) {
    const size = z === 4 ? 19 : 16.5;
    used += 44 + Math.max(...P.how.map((x) => rows(x, size, (inW - 54) / 4))) * size * 1.3;
  } else if (P.steps) used += 98 + P.how.reduce((n, x) => n + rows(x, 18.5, col - 27) * 18.5 * 1.3, 0);
  const simple = P.drawn && see === "graph" && !(z === 2 && work.shape) ? (work.bars ?? 0) : 0;
  if (P.drawn && !side) used += simple ? 40 + 52 * simple : lay === "stack" ? 235 : 150;
  const left = inH - used - (alone ? 10 : 0);

  if (P.num) {
    const poster = alone && lay === "poster";
    const [n, l] = headOf(work.number, work.label, room, left, look, {
      big,
      label,
      gap: lay === "strip" ? 18 : side ? (lay === "wide" ? 20 : 14) : alone && lay !== "poster" ? 24 : lay === "stack" ? 20 : 16,
      beside: !side && lay !== "block" && !poster,
      share: lay === "strip" ? 0.5 : side || lay === "block" || poster ? 1 : alone ? 0.54 : 0.47,
      under: z > 2 ? L.under : 0,
    });
    s.nw = n;
    s.lw = lay === "block" && !pair && pad ? grown(work.label, n, l, room, left, look, 16, 0.35) : l;
  } else if (see === "quote" && work.quote) {
    const { words, who } = work.quote;
    s.tw = label * 0.8;
    const foot = 20 + s.tw * 0.2 + rows(title, s.tw) * s.tw * 1.16 + 9 + rows(who, line * L.ln) * line * L.ln * 1.35;
    s.qw = fitWords(words, inW, left - foot, look, { track: -0.018, lh: 1.14, max: QUOTE[large], min: 17 });
  } else {
    const most = z === 1 ? (lay === "strip" ? 34 : 54) : simple && lay === "stack" ? 60 : TITLE[large][alone ? 0 : 1];
    s.tw = fitWords(title, room, lay === "wide" && side ? Math.min(left, HEADING) : left, look, { ...nameType(z, look), max: most * (alone || z === 1 ? tallOf(look) : 1) });
    // Over a chart of many rows a heading would be left with the smallest type there is. It keeps a heading's size, and the row grows by a line.
    if (simple && z > 1 && s.tw < LEAST[z]!) s.tw = fitWords(title, room, 900, look, { ...nameType(z, look), max: LEAST[z]! });
  }
  if (z === 4 && P.drawn && !simple) {
    const head = s.nw ? s.nw * (L.nh + L.under) + 20 + rowsOf(work.label, room, s.lw!, look, "rest", L.rt) * s.lw! * L.rh : (rowsOf(title, room, s.tw!, look, "name", L.tt) * leadOf(s.tw!, L.tl) + 0.17) * s.tw!;
    s.fh = Math.min(GRAPH[1], Math.max(GRAPH[0], head + used)) + pad * 2 + READ;
  }
}

function onPhone(work: TileWork, { size: z, phone: p, shows: see, pair }: Setting, look: NewThemeId, s: TileType): void {
  const L = DRESS[look];
  const slim = slimOf(z, p);
  const P = partsOf(work, z, see, pair);
  const alone = z > 1 && !P.drawn;
  const title = P.head;
  const pad = L.slim[z]!;
  const inW = (slim === "half" ? (SLIM - L.gs) / 2 : SLIM) - pad * 2;
  const type = slim === "whole" ? TYPE_SLIM[(["whole2", "whole2", "whole2", "whole3", "whole4"] as const)[z]] : TYPE_SLIM[slim];
  let [big, label] = type;
  const line = type[2];
  if (alone) {
    big = [0, 0, 170, 176, 190][z]!;
    label *= 1.2;
  }
  if (pair && !alone) big *= z === 1 ? 1 : 0.9;
  if (line) s.ps = line;
  const beside = !alone && z !== 4 && slim !== "half";

  if (P.num) {
    const [n, l] = headOf(work.number, work.label, inW, beside ? big * L.num * (L.nh + 0.2) : 900, look, {
      big: big * L.num,
      label: label * L.lab,
      gap: 14,
      beside,
      share: beside ? (slim === "lone" ? 0.5 : z === 3 ? 0.52 : 0.47) : 1,
    });
    s.ns = n;
    s.ls = slim === "half" && !pair ? grown(work.label, n, l, inW, 128 - pad * 2, look, 10, 0.36) : l;
  } else if (see === "quote" && work.quote) {
    s.ts = label * L.lab * 0.86;
    s.qs = fitWords(work.quote.words, inW, [0, 0, 130, 170, 210][z]!, look, { track: -0.018, lh: 1.14, max: [0, 0, 38, 46, 54][z]! });
  } else if (see === "words") {
    const h = slim === "half" ? 128 : slim === "lone" ? 58 : [0, 0, 150, 150, 160][z]!;
    const max = slim === "half" ? 32 * tallOf(look) : slim === "lone" ? 25 : [0, 0, 42, 42, 42][z]!;
    s.ts = fitWords(title, inW, h, look, { ...nameType(z, look), max });
  } else s.ts = fitWords(title, inW, [0, 0, 76, 92, 130][z]!, look, { ...nameType(z, look), max: [0, 0, 21, 25, 32][z]! });
}
