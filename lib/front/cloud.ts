import { GALAXIES, PLANETS, PLANETS_MORE } from "./example-data";

/**
 * Two of the example's graphs as points in a box of 1,000 by 600, for the pictures on Home that are stretched to their
 * place and worn in eight looks. The graph engine draws a graph for one width and one look; here one set of points does
 * for every width and all eight, so the page carries them once. The rows are made up (./example-data.ts).
 *
 * Each point is a stroke of no length, which a round end turns into a dot that stays round however the box is stretched.
 */
export const BOX = [1000, 600] as const;

type Scale = (v: number) => number;
const between = (a: number, b: number, from: number, to: number): Scale => (v) => from + ((v - a) / (b - a)) * (to - from);
const log = (a: number, b: number, from: number, to: number): Scale => {
  const s = between(Math.log(a), Math.log(b), from, to);
  return (v) => s(Math.log(v));
};

/** Relative moves in order across, so a point costs about six letters. */
function dots(points: (readonly [number, number])[]): string {
  let [x, y] = [0, 0];
  return points
    .map(([a, b]) => [Math.round(a), Math.round(b)] as const)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map(([a, b], i) => {
      const to = i ? `m${a - x}${b < y ? "" : " "}${b - y}h0` : `M${a} ${b}h0`;
      [x, y] = [a, b];
      return to;
    })
    .join("");
}

/** Every other one is `More`: drawn on a laptop, left out on a phone. */
const halves = <T,>(l: T[]) => [l.filter((_, i) => i % 2 === 0), l.filter((_, i) => i % 2 === 1)] as const;

/**
 * Made up, waits for Alex's yes. The size, in Earths, at which the per-star filter finds half of the test planets, by the
 * star's noise in parts per million.
 */
const FINDS_HALF = [
  [32.8, 0.968], [38.8, 1.062], [49.1, 1.206], [62.2, 1.365], [78.7, 1.542], [99.6, 1.736], [126, 1.949], [159.5, 2.183], [201.8, 2.437],
  [255.4, 2.714], [323.1, 3.014], [408.9, 3.338], [460, 3.508],
] as const;

const across = log(13.6, 445, 8, 992), up = log(0.965, 4.15, 598, 2);
const share = (y: number) => Math.round(y / 0.06) / 100;

function planets() {
  const at = (kind: number, of: typeof PLANETS_MORE = PLANETS) => of.size.flatMap((s, i) => (of.found[i] === kind ? [[across(of.noise[i]! / 10), up(s / 1000)] as const] : []));
  const [both, bothMore] = halves(at(0)), [missed, missedMore] = halves(at(2));
  return {
    points: { many: dots(both), manyMore: dots(bothMore), missed: dots(missed), missedMore: dots(missedMore), found: dots(at(1)) },
    /** The same cloud fuller, for where it is as wide as the page. */
    fuller: { manyFuller: dots(at(0, PLANETS_MORE)), missedFuller: dots(at(2, PLANETS_MORE)) },
    line: `M${FINDS_HALF.map(([n, s]) => `${Math.round(across(n))} ${Math.round(up(s))}`).join("L")}`,
    /** Where a size is, from the top, in per cent. */
    ticks: [4, 3, 2, 1.5, 1].map((v) => ({ v: String(v), at: share(up(v)) })),
  };
}

function galaxies() {
  const x = between(0, 1.12, 8, 992), y = between(-0.3, 0.3, 598, 2);
  // A third of them, so that two marks for each still read as two clouds.
  const at = (l: readonly number[]) => GALAXIES.redshift.flatMap((z, i) => (i % 3 === 0 && z < 11_200 && Math.abs(l[i]!) < 3000 ? [[x(z / 10_000), y(l[i]! / 10_000)] as const] : []));
  const [before, beforeMore] = halves(at(GALAXIES.template)), [now, nowMore] = halves(at(GALAXIES.boosted));
  return {
    points: { before: dots(before), beforeMore: dots(beforeMore), now: dots(now), nowMore: dots(nowMore) },
    ticks: [0.2, 0, -0.2].map((v) => ({ v: String(v), at: share(y(v)) })),
  };
}

let made: { planets: ReturnType<typeof planets>; galaxies: ReturnType<typeof galaxies> } | null = null;
export const clouds = () => (made ??= { planets: planets(), galaxies: galaxies() });
