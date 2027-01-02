import { expect, test } from "@playwright/test";
import { stacksOf } from "../components/affiliates/Dashboard";
import { affiliateLink, NAME_MAX } from "../lib/affiliates";
import { QR_BOX, QR_MOST, qrPath, qrSquares } from "../lib/qr";
import { read } from "./qr-read";

// An affiliate's QR code, and the sums their dashboard draws (decision 0062). It opens no page. What they post is in affiliates-kit-rules.spec.ts.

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
  // The drawing says the very squares, though neighbours in a row are one bar.
  const link = affiliateLink("maya"), drawn = Array.from({ length: QR_BOX }, () => Array<boolean>(QR_BOX).fill(false));
  for (const [, x, y, wide] of qrPath(link).matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) for (let i = 0; i < Number(wide); i++) drawn[Number(y)]![Number(x) + i] = true;
  expect(drawn.slice(4, -4).map((row) => row.slice(4, -4))).toEqual(qrSquares(link));
  expect(drawn.flat().filter(Boolean)).toHaveLength(qrSquares(link).flat().filter(Boolean).length);
  expect(() => qrSquares("a".repeat(QR_MOST + 1))).toThrow();
  expect(read(qrSquares("a".repeat(QR_MOST))).words).toHaveLength(QR_MOST);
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
