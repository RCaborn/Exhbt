/**
 * A QR code for a short address, drawn here so that no package comes with it. One size only: version 4 (33 squares across) at
 * the M level, which reads with 15% of it hidden and holds 62 letters. An affiliate's link has 55 at the most
 * (lib/with.ts, NAME_MAX). e2e/affiliates-words.spec.ts reads one back.
 *
 *   qrSquares   the squares, row by row, true where one is dark
 *   qrPath      the same as an SVG path, in a box of QR_BOX across with the clear edge a reader needs
 */
const SIZE = 33;
const EDGE = 4;
export const QR_BOX = SIZE + 2 * EDGE;
export const QR_MOST = 62;
const BLOCKS = 2, DATA = 32, CHECK = 18;

const EXP: number[] = [], LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++, x = (x << 1) ^ (x & 0x80 ? 0x11d : 0)) {
  EXP[i] = x;
  LOG[x] = i;
}
const times = (a: number, b: number) => (a && b ? EXP[(LOG[a]! + LOG[b]!) % 255]! : 0);

/** The check bytes that let a reader mend what it can't see (Reed and Solomon's). */
function checkBytes(data: number[]): number[] {
  let by = [1];
  for (let i = 0; i < CHECK; i++) by = [...by, 0].map((v, j) => v ^ (j ? times(by[j - 1]!, EXP[i]!) : 0));
  const left = [...data, ...Array<number>(CHECK).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = left[i]!;
    by.forEach((g, j) => (left[i + j] = left[i + j]! ^ times(g, lead)));
  }
  return left.slice(data.length);
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** The level (M is 0) and the mask, with their own check bits. */
function formatBits(mask: number): number {
  let left = mask << 10;
  for (let i = 14; i >= 10; i--) if ((left >> i) & 1) left ^= 0x537 << (i - 10);
  return ((mask << 10) | left) ^ 0x5412;
}

/** How hard a drawing is to read: long runs, solid squares, shapes like a corner's, and too much of one colour. */
function hardness(at: boolean[][]): number {
  let sum = 0;
  const lines = [...at, ...at.map((_, c) => at.map((row) => row[c]!))].map((l) => l.map(Number).join(""));
  for (const l of lines) {
    for (const run of l.match(/0{5,}|1{5,}/g) ?? []) sum += run.length - 2;
    for (let i = 0; i + 11 <= SIZE; i++) if (/^(10111010000|00001011101)/.test(l.slice(i))) sum += 40;
  }
  for (let r = 0; r < SIZE - 1; r++) for (let c = 0; c < SIZE - 1; c++) if (at[r]![c] === at[r]![c + 1] && at[r]![c] === at[r + 1]![c] && at[r]![c] === at[r + 1]![c + 1]) sum += 3;
  const dark = at.flat().filter(Boolean).length / SIZE ** 2;
  return sum + 10 * Math.floor(Math.abs(dark - 0.5) * 20);
}

export function qrSquares(words: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(words)];
  if (bytes.length > QR_MOST) throw new Error(`A QR code of ours holds ${QR_MOST} letters.`);
  // Four bits say "bytes", eight say how many, and the rest is filled with the two bytes the standard names.
  let bits = `0100${[bytes.length, ...bytes].map((b) => b.toString(2).padStart(8, "0")).join("")}0000`;
  while (bits.length % 8) bits += "0";
  const data = bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)).slice(0, BLOCKS * DATA);
  for (let i = 0; data.length < BLOCKS * DATA; i++) data.push(i % 2 ? 0x11 : 0xec);
  const blocks = Array.from({ length: BLOCKS }, (_, b) => data.slice(b * DATA, (b + 1) * DATA));
  const checks = blocks.map(checkBytes);
  const mixed = [...Array.from({ length: DATA }, (_, i) => blocks.map((b) => b[i]!)), ...Array.from({ length: CHECK }, (_, i) => checks.map((b) => b[i]!))].flat();
  const stream = mixed.map((b) => b.toString(2).padStart(8, "0")).join("");

  const at = Array.from({ length: SIZE }, () => Array<boolean | null>(SIZE).fill(null));
  const put = (r: number, c: number, on: boolean) => r >= 0 && c >= 0 && r < SIZE && c < SIZE && (at[r]![c] = on);
  for (const [r0, c0] of [[0, 0], [0, SIZE - 7], [SIZE - 7, 0]] as const)
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) put(r0 + r, c0 + c, Math.max(Math.abs(r - 3), Math.abs(c - 3)) !== 2 && Math.max(Math.abs(r - 3), Math.abs(c - 3)) !== 4);
  for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) put(26 + r, 26 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 8; i < SIZE - 8; i++) at[6]![i] = at[i]![6] = i % 2 === 0;
  const formatAt = (i: number) => [i < 6 ? [i, 8] : i < 8 ? [i + 1, 8] : i === 8 ? [8, 7] : [8, 14 - i], i < 8 ? [8, SIZE - 1 - i] : [SIZE - 15 + i, 8]] as [number, number][];
  for (let i = 0; i < 15; i++) for (const [r, c] of formatAt(i)) at[r]![c] = false;
  at[SIZE - 8]![8] = true;

  // Two squares at a time, up and down from the right, round what stands already.
  const free: [number, number][] = [];
  for (let c = SIZE - 1, up = true; c > 0; c -= 2, up = !up) {
    if (c === 6) c--;
    for (let i = 0; i < SIZE; i++) for (const x of [c, c - 1]) if (at[up ? SIZE - 1 - i : i]![x] === null) free.push([up ? SIZE - 1 - i : i, x]);
  }
  const drawn = MASKS.map((masks, m) => {
    const one = at.map((row) => row.map(Boolean));
    free.forEach(([r, c], i) => (one[r]![c] = (stream[i] === "1") !== masks(r, c)));
    const format = formatBits(m);
    for (let i = 0; i < 15; i++) for (const [r, c] of formatAt(i)) one[r]![c] = ((format >> i) & 1) === 1;
    return one;
  });
  const hard = drawn.map(hardness);
  return drawn[hard.indexOf(Math.min(...hard))]!;
}

/** Neighbours in a row are one bar: half the letters, and no hairline between two squares. */
export const qrPath = (words: string): string =>
  qrSquares(words).flatMap((row, r) => [...row.map(Number).join("").matchAll(/1+/g)].map((bar) => `M${bar.index + EDGE} ${r + EDGE}h${bar[0].length}v1h-${bar[0].length}z`)).join("");
