import { inflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { portfolioCard, projectCard } from "../lib/og/card";
import { BRICOLAGE_600, INTER_400, INTER_600, SIGNS_400, SIGNS_600 } from "../lib/og/fonts";
import { INSTRUMENT_SERIF_400 } from "../lib/og/theme-fonts";
import { themedPortfolioCard, themedProjectCard } from "../lib/og/themed-card";
import { NEW_THEMES } from "../lib/every-theme";

/*
 * The signs in a shared link's picture (lib/og/card.tsx). The renderer looks for a sign none of its faces holds at
 * Google's font service, while it draws. That service refuses the ones people write most, and the picture goes out with an
 * empty box in it. So: no picture of a result may ask anybody for anything. No page is opened here.
 */

/** What a face holds: the characters in a WOFF file's cmap (formats 4 and 12). */
function holds(b64: string): Set<number> {
  const file = Buffer.from(b64, "base64");
  let table: Buffer | undefined;
  for (let i = 0, at = 44; i < file.readUInt16BE(12); i++, at += 20) {
    if (file.toString("latin1", at, at + 4) !== "cmap") continue;
    const [from, packed, whole] = [file.readUInt32BE(at + 4), file.readUInt32BE(at + 8), file.readUInt32BE(at + 12)];
    const bytes = file.subarray(from, from + packed);
    table = packed < whole ? inflateSync(bytes) : bytes;
  }
  const out = new Set<number>();
  for (let i = 0; i < table!.readUInt16BE(2); i++) {
    const t = table!.subarray(table!.readUInt32BE(4 + i * 8 + 4));
    if (t.readUInt16BE(0) === 12) {
      for (let g = 0; g < t.readUInt32BE(12); g++) for (let c = t.readUInt32BE(16 + g * 12); c <= t.readUInt32BE(20 + g * 12); c++) out.add(c);
    } else if (t.readUInt16BE(0) === 4) {
      const n = t.readUInt16BE(6);
      for (let s = 0; s < n; s += 2) for (let c = t.readUInt16BE(16 + n + s); c <= t.readUInt16BE(14 + s) && c < 0xffff; c++) out.add(c);
    }
  }
  return out;
}

const RESULTS = ["\u224840%", "\u226595%", "\u22645 ms", "\u00b16%", "\u221218%", "2.4\u03c3", "10\u207b\u00b3", "R\u00b2 0.91", "1.2 \u00b5m", "\u00bd day", "3 \u2192 7", "\u03c7\u00b2 11.4", "CO\u2082", "12\u202f000", "\u0394 0.3", "30\u00b0C"];

let asked: string[];
const real = globalThis.fetch;
test.beforeEach(() => {
  asked = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    asked.push(String(input instanceof Request ? input.url : input));
    throw new Error("A link picture may not ask for anything.");
  }) as typeof fetch;
});
test.afterEach(() => {
  globalThis.fetch = real;
});
const size = async (picture: Response) => (await picture.arrayBuffer()).byteLength;

test("a result with a sign in it is drawn from the site's own faces", async () => {
  for (const value of RESULTS) {
    const label = "error of the forecast, p \u2264 0.05";
    expect(await size(projectCard({ name: "Alex McNeil", photo: null, host: "alex.exhbt.co.uk", title: `Does it hold for \u03b2 \u2265 ${value}?`, headline: { value, label }, skills: ["R\u00b2", "A\u2192B testing"] })), value).toBeGreaterThan(5_000);
    expect(asked, value).toEqual([]);
  }
  expect(await size(portfolioCard({ name: "Alex McNeil", headline: "Error under \u00b14%, \u224840 projects", photo: null, host: "alex.exhbt.co.uk" }))).toBeGreaterThan(5_000);
  expect(asked).toEqual([]);
});

for (const theme of NEW_THEMES)
  test(`${theme.id}: a result with a sign in it is drawn from the site's own faces`, async () => {
    for (const value of RESULTS) {
      expect(await size(themedProjectCard(theme, { name: "Alex McNeil", photo: null, host: "alex.exhbt.co.uk", title: `Does it hold for \u03b2 \u2265 ${value}?`, headline: { value, label: "error, p \u2264 0.05" }, skills: ["R\u00b2", "A\u2192B testing"] })), value).toBeGreaterThan(5_000);
      expect(asked, value).toEqual([]);
    }
    expect(await size(themedPortfolioCard(theme, { name: "Alex McNeil", headline: "Error under \u00b14%, \u224840 projects", photo: null, host: "alex.exhbt.co.uk" }))).toBeGreaterThan(5_000);
    expect(asked).toEqual([]);
  });

test("a letter from another alphabet is still looked for, so a name is never left out", async () => {
  await size(portfolioCard({ name: "\u738b\u4f1f", headline: null, photo: null, host: "wei.exhbt.co.uk" }));
  expect(asked.length).toBeGreaterThan(0);
});

test("the signs' own file holds no digit and no Latin letter: a word is drawn in the face that holds its first letter", () => {
  for (const face of [SIGNS_400, SIGNS_600]) {
    const has = holds(face);
    expect(has.size).toBeGreaterThan(100);
    expect([...has].filter((c) => c < 0x80)).toEqual([]);
  }
  // The reader works: it finds the digits where they are.
  for (const face of [INTER_400, INTER_600, BRICOLAGE_600]) expect(holds(face).has(0x31)).toBe(true);
  // Night's own \u00b1, made of its + and \u2212: from another face it would be wider than the room kept for it.
  expect(holds(INSTRUMENT_SERIF_400).has(0xb1)).toBe(true);
});
