import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { tsImport } from "tsx/esm/api";

/**
 * Writes the logo's saved pictures from components/brand/logo-art.ts, the one copy of the drawing:
 * the tab icon, Apple's icon, the picture in emails, and the files for print and other people's pages in docs/brand/.
 * Run from the repo root after a change to the drawing: node scripts/logo-files.mjs
 * e2e/logo.spec.ts fails while the tab icon or a file in docs/brand/ differs from the drawing.
 */
const { DOT, FRAME, SMALL_DOT, SMALL_FRAME, SMALL_TILE, TILE, WORD } = await tsImport("../components/brand/logo-art.ts", import.meta.url);
const MINT = "#4FE9B4";
const INK = "#0E0F12";

const svg = (w, h, inside) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${inside}</svg>`;
const path = (fill, d) => `<path fill="${fill}" d="${d}"/>`;
const circle = ({ cx, cy, r }) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${INK}"/>`;
/** One ink: the brackets and the dot are cut out of the tile. */
const oneInk = (...d) => `<path fill="currentColor" fill-rule="evenodd" d="${d.join("")}"/>`;
const hole = ({ cx, cy, r }) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`;

const small = svg(16, 16, path(MINT, SMALL_TILE) + path(INK, SMALL_FRAME) + circle(SMALL_DOT));
const files = {
  "app/icon.svg": small,
  "docs/brand/mark.svg": svg(220, 220, path(MINT, TILE) + path(INK, FRAME) + circle(DOT)),
  "docs/brand/lockup.svg": svg(792, 220, path(MINT, TILE) + path(INK, FRAME) + circle(DOT) + path(INK, WORD)),
  "docs/brand/one-ink-mark.svg": svg(220, 220, oneInk(TILE, FRAME, hole(DOT))),
  "docs/brand/one-ink-mark-16.svg": svg(16, 16, oneInk(SMALL_TILE, SMALL_FRAME, hole(SMALL_DOT))),
  "docs/brand/one-ink-lockup.svg": svg(792, 220, oneInk(TILE, FRAME, hole(DOT), WORD)),
};
mkdirSync("docs/brand", { recursive: true });
for (const [name, text] of Object.entries(files)) writeFileSync(name, `${text}\n`);

const png = (picture, size) => sharp(Buffer.from(picture.replace("<svg ", `<svg width="${size}" height="${size}" `)));
// Apple rounds the corners itself, so its picture is a full square.
const square = svg(220, 220, path(MINT, "M0 0h220v220H0z") + path(INK, FRAME) + circle(DOT));
await png(square, 180).flatten({ background: MINT }).removeAlpha().png({ compressionLevel: 9 }).toFile("app/apple-icon.png");
// Emails draw it at 24px, so it is the small drawing.
await png(small, 96).png({ compressionLevel: 9 }).toFile("public/brand/exhbt-mark.png");
