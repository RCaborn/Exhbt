import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import * as art from "../components/brand/logo-art";

/*
 * One copy of the logo's drawing (components/brand/logo-art.ts, decision 0052). The files saved from it by
 * scripts/logo-files.mjs hold the same shapes. No page is opened here.
 */
const read = (file: string) => readFileSync(join(__dirname, "..", file), "utf8");
const shapes = (file: string) => [...read(file).matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
const hole = ({ cx, cy, r }: { cx: number; cy: number; r: number }) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`;

test("the saved files are the drawing the site uses", () => {
  const { TILE, FRAME, DOT, WORD, SMALL_TILE, SMALL_FRAME, SMALL_DOT } = art;
  expect(shapes("app/icon.svg")).toEqual([SMALL_TILE, SMALL_FRAME]);
  expect(shapes("docs/brand/mark.svg")).toEqual([TILE, FRAME]);
  expect(shapes("docs/brand/lockup.svg")).toEqual([TILE, FRAME, WORD]);
  expect(shapes("docs/brand/one-ink-mark.svg")).toEqual([TILE + FRAME + hole(DOT)]);
  expect(shapes("docs/brand/one-ink-mark-16.svg")).toEqual([SMALL_TILE + SMALL_FRAME + hole(SMALL_DOT)]);
  expect(shapes("docs/brand/one-ink-lockup.svg")).toEqual([TILE + FRAME + hole(DOT) + WORD]);
});

test("the pictures for a phone's home screen and for emails keep their sizes", () => {
  const size = (file: string) => {
    const png = readFileSync(join(__dirname, "..", file));
    // Width, height and colour type, from the PNG's header: 2 is a picture with no see-through part, 6 has one.
    return [png.readUInt32BE(16), png.readUInt32BE(20), png[25]];
  };
  expect(size("app/apple-icon.png")).toEqual([180, 180, 2]);
  expect(size("public/brand/exhbt-mark.png")).toEqual([96, 96, 6]);
});
