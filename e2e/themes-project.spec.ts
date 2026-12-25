import { expect, test } from "@playwright/test";
import { ROOMS } from "../components/charts/themed/lay";
import { markOf, ROLES } from "../components/charts/themed/Mark";
import { framed } from "../components/charts/themed/ThemedChart";
import { scaleFor } from "../components/charts/scale";
import { shapeClip, shapePath } from "../components/charts/themed/shapes";
import { THEMED_CSS } from "../components/charts/themed/css";
import { projectSheet } from "../components/exhbt/project-sheet";
import { NEW_THEMES } from "../lib/every-theme";
import { PORTFOLIO_THEMES } from "../lib/portfolio-themes";
import { lookFonts } from "./fixtures/look-fonts";

/*
 * A project's page in the new themes (decision 0047), from its stylesheets and marks. No page is opened; the pages
 * themselves, their graphs and their paper are e2e/themes-project-pages.spec.ts.
 */

/** What it can't do without: a variable read with something to fall back on is a choice a theme may make. */
const used = (css: string) => [...new Set([...css.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]!))];
/** Names a stylesheet sets for itself, or that the chart puts on its own elements. */
const own = (css: string) => new Set([...css.matchAll(/(--[\w-]+):/g)].map((m) => m[1]!));
// Counts and places, and never a colour: the small chart on a Medium tile says how far in its bars stand on each side (--l, --r) and where zero is (--at).
const COUNTS = ["--len", "--nx", "--ny", "--side", "--zero", "--l", "--r", "--at", ...ROOMS.flatMap(({ id }) => ["il", "ir", "fh", "mw", "y"].map((v) => `--${v}-${id}`))];

test("only a new theme brings a stylesheet, and every rule in it is under that theme's own wrapper", () => {
  for (const t of PORTFOLIO_THEMES) if (!t.parts) expect(projectSheet(t), t.id).toBeNull();
  for (const t of NEW_THEMES) {
    const css = projectSheet(t)!;
    expect(css.split("{").length, t.id).toBe(css.split("}").length);
    expect(css, t.id).not.toMatch(/undefined|NaN|&/);
    // Every selector, once the at-rules and what is between braces are gone.
    const selectors = css.replace(/@(media|container)[^{]*\{/g, "").replace(/\{[^{}]*\}/g, "\n").split("\n");
    const loose = selectors.flatMap((s) => s.split(/,(?![^()]*\))/)).map((s) => s.replace(/}/g, "").trim()).filter((s) => s && !s.startsWith(`[data-look="${t.look}"]`));
    expect(loose, t.id).toEqual([]);
  }
});

test("the page and its graphs take every value from a variable the theme sets, and name no colour", () => {
  for (const t of NEW_THEMES) {
    const set = lookFonts.themeStyle(t) as Record<string, string>;
    for (const [what, css] of [["page", projectSheet(t)!], ["graphs", THEMED_CSS]] as const) {
      expect(used(css).filter((v) => !(v in set) && !own(css).has(v) && !COUNTS.includes(v)), `${t.id} ${what}`).toEqual([]);
      expect(css.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi), `${t.id} ${what}`).toBeNull();
    }
  }
});

test("each theme's series can be told apart without colour: no two marks have the same shape, size and line", () => {
  for (const t of NEW_THEMES) {
    const drawn = ROLES.map((role) => {
      const m = markOf(t, role);
      return JSON.stringify(shapePath(m.shape, m.size, m.weight));
    });
    expect(new Set(drawn).size, t.id).toBe(ROLES.length);
  }
});

test("a finding's bullet is its mark, whole and in the middle of its box", () => {
  expect(shapeClip("disc", 4, 18)).toBe('path("M5 9a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z")');
  for (const t of NEW_THEMES) {
    const m = markOf(t, "finding");
    const places = [...shapeClip(m.shape, m.size, 18).matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].flatMap((p) => [Number(p[1]), Number(p[2])]);
    expect(places.length, t.id).toBeGreaterThan(0);
    for (const v of places) expect(v >= 0 && v <= 18, `${t.id} ${v}`).toBe(true);
  }
});

test("inside Plate's frame every printed value has room, and a share's axis stops at 100", () => {
  const scale = (id: string, values: number[], unit?: string) => framed(NEW_THEMES.find((t) => t.id === id)!, scaleFor(values, { zero: true }), values, unit);
  for (const values of [[-12, 48, 22], [420, 380], [16, 18], [64, 52, 31], [97, 40], [-90, -20]]) {
    const s = scale("plate", values);
    if (Math.max(...values) > 0) expect(s.at(Math.max(...values)), String(values)).toBeLessThanOrEqual(84);
    if (Math.min(...values) < 0) expect(s.at(Math.min(...values)), String(values)).toBeGreaterThanOrEqual(16);
  }
  const share = scale("plate", [97, 40], "%");
  expect(Math.max(...share.ticks)).toBe(100);
  expect(share.at(100)).toBeLessThan(100);
  expect(scale("logbook", [97, 40])).toEqual(expect.objectContaining({ lo: 0, hi: 100 }));
});
