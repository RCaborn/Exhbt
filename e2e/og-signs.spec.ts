import { inflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { portfolioCard, projectCard } from "../lib/og/card";
import { BRICOLAGE_600, BRICOLAGE_LETTERS_600, INTER_400, INTER_600, INTER_LETTERS_400, INTER_LETTERS_600, SIGNS_400, SIGNS_600 } from "../lib/og/fonts";
import * as THEME_FACES from "../lib/og/theme-fonts";
import { themedPortfolioCard, themedProjectCard } from "../lib/og/themed-card";
import { NEW_THEMES } from "../lib/every-theme";

/*
 * The signs and accented letters in a shared link's picture (lib/og/card.tsx). The renderer looks for a character none of
 * its faces holds at Google's font service, while it draws. That service refuses the signs people write most, and the
 * picture goes out with an empty box in it; a letter it does send is thin beside the bold ones in the same name, and that
 * letter of the name has gone to Google. So: no picture of a result, or of a name in Latin letters, may ask anybody for
 * anything. No page is opened here.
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

// Polish, Vietnamese, Turkish, Romanian, Czech typed letter by letter, Welsh, Hausa, Akan, and Yoruba, whose dotted vowels have no
// joined form with a tone on top.
const NAMES = ["\u0141ukasz \u017b\u00f3\u0142kiewski", "Nguy\u1ec5n Th\u1ecb \u00c1nh", "\u015eeyma Ya\u011fmur \u0130nan", "\u0218tefan \u021bu\u021bu", "Zoe\u0308 Dvor\u030ca\u0301kova\u0301", "Si\u00e2n \u0174yn", "\u0181ala \u0199ofa", "K\u025b\u0301t\u025b \u0254\u0300d\u0254\u0301", "Ad\u00e9b\u00e1y\u1ecd\u0300 \u1ecc\u0300\u1e63un"];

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

test("a name keeps to the site's own faces, whichever Latin letters it is written in", async () => {
  for (const name of NAMES) {
    expect(await size(portfolioCard({ name, headline: `${name}, economics graduate`, photo: null, host: "name.exhbt.co.uk" })), name).toBeGreaterThan(5_000);
    expect(await size(projectCard({ name, photo: null, host: "name.exhbt.co.uk", title: `${name} on rents`, headline: null, skills: [name] })), name).toBeGreaterThan(5_000);
    expect(asked, name).toEqual([]);
  }
});

for (const theme of NEW_THEMES)
  test(`${theme.id}: a result with a sign in it, and a name in any Latin letters, are drawn from the site's own faces`, async () => {
    for (const value of RESULTS) {
      expect(await size(themedProjectCard(theme, { name: "Alex McNeil", photo: null, host: "alex.exhbt.co.uk", title: `Does it hold for \u03b2 \u2265 ${value}?`, headline: { value, label: "error, p \u2264 0.05" }, skills: ["R\u00b2", "A\u2192B testing"] })), value).toBeGreaterThan(5_000);
      expect(asked, value).toEqual([]);
    }
    for (const name of NAMES) {
      expect(await size(themedPortfolioCard(theme, { name, headline: `${name}, economics graduate`, photo: null, host: "name.exhbt.co.uk" })), name).toBeGreaterThan(5_000);
      expect(asked, name).toEqual([]);
    }
    expect(await size(themedPortfolioCard(theme, { name: "Alex McNeil", headline: "Error under \u00b14%, \u224840 projects", photo: null, host: "alex.exhbt.co.uk" }))).toBeGreaterThan(5_000);
    expect(asked).toEqual([]);
  });

test("a letter from another alphabet is still looked for, so a name is never left out", async () => {
  await size(portfolioCard({ name: "\u738b\u4f1f", headline: null, photo: null, host: "wei.exhbt.co.uk" }));
  expect(asked.length).toBeGreaterThan(0);
});

test("the files of signs and accented letters hold no digit and no plain letter: a word is drawn in the face that holds its first one", () => {
  for (const face of [SIGNS_400, SIGNS_600, INTER_LETTERS_400, INTER_LETTERS_600, BRICOLAGE_LETTERS_600]) {
    const has = holds(face);
    expect(has.size).toBeGreaterThan(100);
    expect([...has].filter((c) => c < 0x80)).toEqual([]);
  }
  const letters = Object.entries(THEME_FACES).filter(([name]) => name.includes("_LETTERS_"));
  expect(letters.length).toBe(7);
  for (const [name, face] of letters) expect([...holds(face)].filter((c) => c < 0x80), name).toEqual([]);
  // The reader works: it finds the digits where they are.
  for (const face of [INTER_400, INTER_600, BRICOLAGE_600]) expect(holds(face).has(0x31)).toBe(true);
  // Night's own \u00b1, made of its + and \u2212: from another face it would be wider than the room kept for it.
  expect(holds(THEME_FACES.INSTRUMENT_SERIF_400).has(0xb1)).toBe(true);
});
