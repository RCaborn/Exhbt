import { expect, test } from "@playwright/test";
import { stacksOf } from "../components/affiliates/Dashboard";
import { affiliateLink, NAME_MAX } from "../lib/affiliates";
import { postsFor } from "../lib/affiliate-posts";
import { AFFILIATE_REWARD, priceEach } from "../lib/entitlements";
import { QR_BOX, QR_MOST, qrPath, qrSquares } from "../lib/qr";

// What an affiliate is given to share, and the sums their dashboard draws (decision 0062). It opens no page.

/* ---------------- Reading a QR code back, by the standard and by none of lib/qr.ts's own steps ---------------- */

const MASK: ((r: number, c: number) => boolean)[] = [
  (r, c) => !((r + c) % 2), (r) => !(r % 2), (_, c) => !(c % 3), (r, c) => !((r + c) % 3), (r, c) => !(((r >> 1) + Math.floor(c / 3)) % 2),
  (r, c) => !((r * c) % 2) && !((r * c) % 3), (r, c) => !((((r * c) % 2) + ((r * c) % 3)) % 2), (r, c) => !((((r + c) % 2) + ((r * c) % 3)) % 2),
];
/** The squares that hold no words in version 4: the corners with their edge and level bits, the dotted lines and the small target. */
const fixed = (r: number, c: number) => (r < 9 && (c < 9 || c > 24)) || (r > 24 && c < 9) || r === 6 || c === 6 || (r > 23 && r < 29 && c > 23 && c < 29);
const by2 = (n: number) => (n << 1) ^ (n & 128 ? 0x11d : 0);

function read(at: boolean[][]): { level: number; words: string; faults: number } {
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

test("a QR code reads back as the link, for the shortest name and the longest, and one square turned is noticed", () => {
  for (const name of ["maya", "abc", "a1-b2-c3-d4-e5-f6-g7", "x".repeat(NAME_MAX)]) {
    const link = affiliateLink(name), at = qrSquares(link);
    // Level M is written as 0.
    expect(read(at), name).toEqual({ level: 0, faults: 0, words: link });
    at[20]![20] = !at[20]![20];
    expect(read(at).faults, name).toBeGreaterThan(0);
  }
});

test("it has its corners, a clear edge of four squares, and holds no more than it can", () => {
  const at = qrSquares(affiliateLink("maya"));
  expect(at).toHaveLength(33);
  for (const [r, c] of [[0, 0], [0, 26], [26, 0]] as const) {
    expect(at.slice(r, r + 7).map((row) => row.slice(c, c + 7).map(Number).join(""))).toEqual(["1111111", "1000001", "1011101", "1011101", "1011101", "1000001", "1111111"]);
  }
  const corners = [...qrPath(affiliateLink("maya")).matchAll(/M(\d+) (\d+)/g)].flatMap((m) => [Number(m[1]), Number(m[2])]);
  expect(Math.min(...corners)).toBe(4);
  expect(Math.max(...corners)).toBe(QR_BOX - 5);
  expect(() => qrSquares("a".repeat(QR_MOST + 1))).toThrow();
  expect(read(qrSquares("a".repeat(QR_MOST))).words).toHaveLength(QR_MOST);
});

test("every post to copy starts with Ad, says what the sender gets, and ends with their own link", () => {
  const posts = postsFor("maya");
  expect(posts.length).toBeGreaterThan(1);
  for (const { where, words } of posts) {
    expect(words, where).toMatch(/^Ad\. /);
    expect(words, where).toMatch(new RegExp(`(I get|Our society gets) ${AFFILIATE_REWARD} `));
    expect(words.endsWith(affiliateLink("maya")), where).toBe(true);
    // Free is said only beside what putting a page online costs, as it is on Home.
    expect(words, where).toMatch(/free/i);
    expect(words, where).toContain(`${priceEach("premium")} puts it online`);
  }
});

test.describe("The students by week", () => {
  const NOW = new Date("2026-12-23T12:00:00Z"); // a Wednesday
  const sale = (at: string, is: "paid" | "ready" | "waiting" = "ready") => ({ at, is });

  test("a week starts on Monday, and the paid stand under the rest", () => {
    const { by, stacks } = stacksOf([sale("2026-12-20T23:59:59Z", "waiting"), sale("2026-12-21T00:00:00Z", "waiting"), sale("2026-12-23T09:00:00Z", "paid")], NOW);
    expect(by).toBe("week");
    expect(stacks).toHaveLength(8);
    expect(stacks.at(-1)!.name).toBe("Week of 21 December");
    expect(stacks.at(-1)!.sales.map((s) => s.is)).toEqual(["paid", "waiting"]);
    expect(stacks.at(-2)!.sales).toHaveLength(1);
    // Each month is named once.
    const ticks = stacks.map((s) => s.tick).filter(Boolean);
    expect(new Set(ticks).size).toBe(ticks.length);
  });

  test("past twenty weeks they are drawn by month, a year of them at most, and nobody in it is counted twice", () => {
    const sales = [sale("2026-08-01T00:00:00Z"), sale("2026-12-01T00:00:00Z"), sale("2026-12-22T00:00:00Z")];
    const { by, stacks } = stacksOf(sales, NOW);
    expect(by).toBe("month");
    expect(stacks).toHaveLength(12);
    expect(stacks.at(-1)).toMatchObject({ name: "December 2026" });
    expect(stacks.at(-1)!.sales).toHaveLength(2);
    expect(stacks.flatMap((s) => s.sales)).toHaveLength(3);
    // One from before the year is left out of the picture, and the heading counts what is drawn.
    expect(stacksOf([...sales, sale("2025-12-31T23:00:00Z")], NOW).stacks.flatMap((s) => s.sales)).toHaveLength(3);
  });
});
