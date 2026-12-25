import { FOUND, NOISE, SIZE } from "./planet-rows";

/**
 * The 12,000 test planets of Home's first screen (decision 0060): the rows, what they count to, and where each stands in the
 * drawing. The server draws them from this, and so does the script that lets a hand read one, so a dot is in the same place
 * in both. The rows are made up (./planet-rows.ts).
 */

/** The box they are drawn in. It is stretched to its place, and a dot stays round (./cloud.ts says how). */
export const BOX = [1000, 600] as const;
/** How many test planets were hidden round each star. */
export const EACH = 8;
/** Under this many Earths across, a planet is small, as the project says it (lib/exhbt.ts). */
export const SMALL = 2;
/** What `found` says of a planet. */
export const BOTH = 0, ONLY = 1, NEITHER = 2;

export type Rows = { /** Of each star, in parts per million. */ noise: Float32Array; /** Of each planet, in Earths. */ size: Float32Array; found: Uint8Array };

/** Numbers of `bits` bits each, lowest first, out of base64. */
function unpack(s: string, bits: number, many: number): number[] {
  const bytes = atob(s);
  return Array.from({ length: many }, (_, i) => {
    let v = 0;
    for (let k = 0; k < bits; k++) v |= ((bytes.charCodeAt((i * bits + k) >> 3) >> ((i * bits + k) & 7)) & 1) << k;
    return v;
  });
}

let rows: Rows | undefined;
export const planetRows = (): Rows =>
  (rows ??= {
    noise: Float32Array.from(unpack(NOISE, 12, 1500), (v) => (v + 150) / 10),
    size: Float32Array.from(unpack(SIZE, 12, 12_000), (v) => (v + 1000) / 1000),
    found: Uint8Array.from(unpack(FOUND, 2, 12_000)),
  });

/** What the rows come to. Every count on the page is one of these. */
export function countsOf({ noise, size, found }: Rows) {
  const all = [0, 0, 0], small = [0, 0, 0];
  found.forEach((f, i) => {
    all[f]!++;
    if (size[i]! < SMALL) small[f]!++;
  });
  return { stars: noise.length, planets: size.length, all: { both: all[BOTH]!, only: all[ONLY]!, neither: all[NEITHER]! }, small: { both: small[BOTH]!, only: small[ONLY]!, neither: small[NEITHER]! } };
}
export type Counts = ReturnType<typeof countsOf>;

const log = (a: number, b: number) => (v: number) => Math.log(v / a) / Math.log(b / a);
/** How far along the drawing a star's noise is, and how far up it a size, from 0 to 1. */
export const across = log(14.4, 440), up = log(0.965, 4.15);

/** Where every planet stands, to the whole unit. Eight round one star share its noise, so each stands a hair to one side of it, or they would hide each other. */
export function spotsOf({ noise, size }: Rows): { x: Float32Array; y: Float32Array } {
  const aside = (i: number) => (Math.imul(i, 2654435761) >>> 0) / 2 ** 32 - 0.5;
  return {
    x: Float32Array.from(size, (_, i) => Math.round((across(noise[(i / EACH) | 0]!) + aside(i) * 0.004) * BOX[0])),
    y: Float32Array.from(size, (s) => Math.round((1 - up(s)) * BOX[1])),
  };
}

/** The planets of one kind as one path. Relative moves in order across, so each costs about seven letters and, zipped, a byte and a half. */
export function pathOf(rows: Rows, kind: number): string {
  const { x, y } = spotsOf(rows);
  let [a, b] = [0, 0];
  return [...rows.found.keys()]
    .filter((i) => rows.found[i] === kind)
    .sort((i, j) => x[i]! - x[j]! || y[i]! - y[j]!)
    .map((i, n) => {
      const to = n ? `m${x[i]! - a}${y[i]! < b ? "" : " "}${y[i]! - b}h0` : `M${x[i]} ${y[i]}h0`;
      [a, b] = [x[i]!, y[i]!];
      return to;
    })
    .join("");
}

export const say = (n: number) => n.toLocaleString("en-GB");

/** The steps of the work, in order, as the graph is drawn again. The last is the drawing the page comes with. */
export const STEPS = ["stars", "noise", "hid", "usual", "found"] as const;
export type Step = (typeof STEPS)[number];

/** What stands under the graph at each step: the project's own step (lib/exhbt.ts), then what the dots are. */
export const stepWords = (c: Counts): Record<Step, readonly [string, string]> => ({
  stars: ["Downloaded survey light curves.", `Each dot is a star. There are ${say(c.stars)}.`],
  noise: ["Measured each star’s noise spectrum.", "Quiet stars go left, noisy ones right."],
  hid: [`Hid ${say(c.planets)} test planets.`, "There are eight round every star. The smallest are at the bottom."],
  usual: ["Searched with both filters.", `The usual filter finds ${say(c.all.both)} and misses the grey ones.`],
  found: [`${Math.round((c.small.only / c.small.both) * 100)}% more small test planets found.`, `The per-star filter finds the usual one’s ${say(c.small.both)} and ${say(c.small.only)} more.`],
});

/** One planet, in words. */
export const planetWords = ({ noise, size, found }: Rows, i: number): readonly [string, string] => [
  `Test planet ${say(i + 1)}.`,
  `${size[i]!.toFixed(1)} Earths across, round a star with ${say(Math.round(noise[(i / EACH) | 0]!))} parts per million of noise. ${["Both filters", "Only the per-star filter", "Neither filter"][found[i]!]} found it.`,
];
export const atRest = (c: Counts) => `${say(c.planets)} test planets. Press one.`;
