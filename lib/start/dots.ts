import type { KeptStart } from "./state";

/*
 * The dots on the page behind the start's sheet (decision 0045), as numbers. What lies on the page is worked out from
 * the answers and nothing else: each answer adds its share of the full field, and each share has a seed made from the
 * answer. So the same answers give the same dots after a refresh, Back or in a second tab, and two names give two
 * fields. components/start/field.ts draws them; nothing here touches the browser.
 */

export const CELL = 6;
/** Mint, a mint a step darker, jade and grey, in the order a dot's `c` counts them. */
export const DOT_INKS = ["#4fe9b4", "#3dcc9f", "#00755d", "#c6c9cd"] as const;

export type Dot = {
  /** Where it lies on the page, in CSS pixels. */
  px: number;
  py: number;
  /** Its place as shares of the field's width and height, for when the dots wait inside a frame. */
  u: number;
  v: number;
  /** Dice kept for later: when it leaves in a burst, and how near a word it may lie. */
  a: number;
  b: number;
  w: number;
  /** It falls in a thin part of the field and isn't drawn. */
  sparse: boolean;
  /** Its colour (DOT_INKS) and its radius. */
  c: 0 | 1 | 2 | 3;
  r: number;
  /** Where it rests now. */
  x: number;
  y: number;
  on: boolean;
  /** In flight, and taken back. */
  air: boolean;
  dead: boolean;
};

/** Clear ground: a box no dot lies within `hard` of, and round which they thin out as far as `soft`. */
export type Clear = [x: number, y: number, w: number, h: number, hard: number, soft: number];
export type Size = { w: number; h: number };
/** One answer's dots: a name for them, their seed, and how much of the full field they are. */
export type Share = [key: string, seed: number, part: number];

/** Every dot there is room for: one to 42 square pixels, and never more than 26,000. */
export const fieldTotal = ({ w, h }: Size) => Math.min(26_000, Math.round((w * h) / 42));

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}
/** A die that gives the same throws for the same seed. */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const ramp = (a: number, b: number, v: number) => {
  const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const knot = (i: number, j: number) => {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise, `s` pixels to a lump: where the dots gather. */
const lump = (x: number, y: number, s: number) => {
  const i = Math.floor(x / s);
  const j = Math.floor(y / s);
  const u = ramp(0, 1, x / s - i);
  const v = ramp(0, 1, y / s - j);
  const [a, b, c, d] = [knot(i, j), knot(i + 1, j), knot(i, j + 1), knot(i + 1, j + 1)];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

/**
 * `n` dots from one seed. They gather in loose clusters. Jade collects towards the lower right and grey thins out beyond
 * it. On a wide page the whole field also thins towards the window's edges.
 */
export function makeDots(seed: number, n: number, { w: W, h: H }: Size): Dot[] {
  const r = dice(seed);
  const cols = Math.max(1, Math.floor(W / CELL));
  const rows = Math.max(1, Math.floor(H / CELL));
  const V = H - 340;
  const big = W > 700;
  const out: Dot[] = [];
  for (let i = 0; i < n; i++) {
    const [u, v, a, b, k, z, q, w] = [r(), r(), r(), r(), r(), r(), r(), r()];
    const px = (Math.floor(u * cols) + a) * CELL;
    const py = (Math.floor(v * rows) + b) * CELL;
    const L = lump(px, py, 118) * 0.62 + lump(px + 900, py + 300, 44) * 0.38;
    const far = big ? Math.hypot((px - W * 0.46) / (W * 0.58), (py - V * 0.44) / (V * 0.74)) : 0;
    const dense = (0.18 + 1.3 * L) * (1 - 0.86 * ramp(0.55, 1.12, far));
    const s = (px / W) * 0.62 + (py / V) * 0.5 + (L - 0.5) * 0.5;
    const grey = 0.01 + 0.6 * ramp(0.78, 1.16, s);
    const jade = 0.02 + 0.3 * ramp(0.52, 0.84, s) * (1 - ramp(0.92, 1.2, s));
    out.push({
      px, py, u, v, a, b, w,
      sparse: q > dense,
      c: k < grey ? 3 : k < grey + jade ? 2 : (k * 97) % 1 < 0.56 ? 0 : 1,
      r: z < 0.3 ? 1.5 : z < 0.7 ? 1.25 : 1.05,
      x: px, y: py, on: false, air: false, dead: false,
    });
  }
  return out;
}

/** Whether a dot at rest on the page clears every word and piece on it. */
export function clears(d: Pick<Dot, "px" | "py" | "w">, keep: readonly Clear[]): boolean {
  for (const [x, y, w, h, hard, soft] of keep) {
    const dx = Math.max(x - d.px, 0, d.px - x - w);
    const dy = Math.max(y - d.py, 0, d.py - y - h);
    if (dx >= soft || dy >= soft) continue;
    const m = Math.hypot(dx, dy);
    if (m < hard || (m < soft && d.w > ((m - hard) / (soft - hard)) ** 1.5)) return false;
  }
  return true;
}
/** Waiting inside a frame with no project in it, clear of its edge and of the sentence in its middle (`hw` by `hh`, half its size). */
export type Frame = [x: number, y: number, w: number, h: number, hw: number, hh: number];
export function placeInFrame(d: Dot, [x, y, w, h, hw, hh]: Frame): boolean {
  d.x = x + 13 + d.u * (w - 26);
  d.y = y + 13 + d.v * (h - 26);
  const m = Math.hypot(Math.max(0, Math.abs(d.x - x - w / 2) - hw), Math.max(0, Math.abs(d.y - y - h / 2) - hh));
  const edge = Math.min(d.x - x, d.y - y, x + w - d.x, y + h - d.y);
  return !d.sparse && d.b < 0.2 + 0.6 * ramp(12, 44, edge) && !(m < 2 || (m < 30 && d.w > (m / 30) ** 1.5));
}

type Answers = Pick<KeptStart, "name" | "heading" | "job" | "studying" | "study" | "link" | "noLink">;

/**
 * What each answer adds. A letter of the name is seeded by the name up to that letter, so typing on never moves a dot
 * that has landed and taking a letter away takes its dots back. The rest are seeded by the whole name (`nameSeed`, the
 * name as it was when its screen was left), so two people with the same answers have two fields.
 */
export function sharesOf(s: Answers, nameSeed: string, work: boolean): Share[] {
  const out: Share[] = [["base", 7, 0.015]];
  const add = (key: string, text: string, part: number) => out.push([key, hash(`${nameSeed}|${key}|${text}`), part]);
  const letters = (key: string, text: string, max: number, part: number) => {
    for (let i = 0; i < Math.min(text.length, max); i++) add(`${key}${i}`, text.slice(0, i + 1), part);
  };
  const name = s.name.trim();
  for (let i = 0; i < Math.min(name.length, 16); i++) out.push([`n${i}`, hash(`n|${name.slice(0, i + 1)}`), 0.006]);
  if (s.job.trim()) letters("j", s.job.trim(), 12, 0.01);
  else if (s.heading) add("heading", s.heading, 0.12);
  if (s.studying) {
    if (s.study.level) add("level", s.study.level, 0.04);
    letters("s", s.study.subject.trim(), 8, 0.01);
    letters("p", s.study.place.trim(), 8, 0.005);
    if (s.study.year) add("year", s.study.year, 0.03);
  }
  if (work) add("work", "", 0.38);
  if (s.link && !s.noLink) letters("l", s.link, 10, 0.02);
  return out;
}
