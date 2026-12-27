import { expect } from "@playwright/test";

/* Reading a QR code of version 4 back, by the standard and by none of lib/qr.ts's own steps. */

const MASK: ((r: number, c: number) => boolean)[] = [
  (r, c) => !((r + c) % 2), (r) => !(r % 2), (_, c) => !(c % 3), (r, c) => !((r + c) % 3), (r, c) => !(((r >> 1) + Math.floor(c / 3)) % 2),
  (r, c) => !((r * c) % 2) && !((r * c) % 3), (r, c) => !((((r * c) % 2) + ((r * c) % 3)) % 2), (r, c) => !((((r + c) % 2) + ((r * c) % 3)) % 2),
];
/** The squares that hold no words in version 4: the corners with their edge and level bits, the dotted lines and the small target. */
const fixed = (r: number, c: number) => (r < 9 && (c < 9 || c > 24)) || (r > 24 && c < 9) || r === 6 || c === 6 || (r > 23 && r < 29 && c > 23 && c < 29);
const by2 = (n: number) => (n << 1) ^ (n & 128 ? 0x11d : 0);

export function read(at: boolean[][]): { level: number; words: string; faults: number } {
  const bit = (r: number, c: number) => (at[r]![c] ? 1 : 0);
  const format = ([[8, 0], [8, 1], [8, 2], [8, 3], [8, 4]] as const).reduce((n, [r, c]) => (n << 1) | bit(r, c), 0) ^ 0b10101;
  const mask = MASK[format & 7]!, bits: number[] = [];
  for (let right = 32, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let i = 0; i < 33; i++) for (const c of [right, right - 1]) {
      const r = up ? 32 - i : i;
      if (!fixed(r, c)) bits.push(bit(r, c) ^ (mask(r, c) ? 1 : 0));
    }
  }
  const all = Array.from({ length: 100 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(""), 2));
  const blocks = [0, 1].map((b) => all.filter((_, i) => i % 2 === b));
  // A block with nothing wrong comes to nought at each of the first eighteen powers of two.
  let faults = 0;
  for (const block of blocks) for (let p = 0; p < 18; p++) {
    const sum = block.reduce((s, byte) => { for (let i = 0; i < p; i++) s = by2(s); return s ^ byte; }, 0);
    if (sum) faults++;
  }
  const data = blocks.flatMap((b) => b.slice(0, 32)).map((b) => b.toString(2).padStart(8, "0")).join("");
  expect(data.slice(0, 4), "says it holds letters").toBe("0100");
  const n = parseInt(data.slice(4, 12), 2);
  return { level: format >> 3, faults, words: String.fromCharCode(...Array.from({ length: n }, (_, i) => parseInt(data.slice(12 + i * 8, 20 + i * 8), 2))) };
}
