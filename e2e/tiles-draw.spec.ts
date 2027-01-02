import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { layout, rowsOf, type Checked } from "../components/graphs/draw";
import type { TileProject, WallTheme } from "../components/portfolio/tiles/tile-ctx";
import { drawTile } from "../components/portfolio/tiles/tile-graph";
import { wallCss, WALL_CSS } from "../components/portfolio/tiles/wall-css";
import { NEW_THEMES } from "../lib/every-theme";
import { emptyDoc } from "../lib/exhbt/blocks";
import { byCode, readAll, settle } from "../lib/graphs";
import { homeProject } from "../lib/portfolio-home";
import type { NewThemeId } from "../lib/portfolio-themes-new-types";
import { setting } from "../lib/tiles/fit";
import type { TileSize } from "../lib/tiles/hang";
import { bands, phone, type Spot } from "../lib/tiles/lay";
import { roomOf } from "../lib/tiles/room";
import { tileOf } from "../lib/tiles/tile";
import { tileDocs } from "./fixtures/tiles/pages";
import { WORK } from "./fixtures/tiles/work";
import { dirs, filesOf, FIXTURES, is } from "./graphs";
import { reached, ROOT, wayTo } from "./imports";

/*
 * A tile's graph and the line into it (decision 0050), without a page: every sample graph at every place a tile can
 * have. What a browser makes of them is e2e/tiles-page.spec.ts.
 */

const THEMES = NEW_THEMES as readonly WallTheme[];
const samples = (async () =>
  Promise.all(
    dirs().map(async (d) => {
      const o = byCode(settle(await readAll(filesOf(d))));
      return { d, g: (o.graph ?? o.options?.[0])! };
    }),
  ))();

/** Every place a Medium, a Large or a Full tile stands in, whatever stands round it: up to five tiles, each way of sizing them. */
const PLACES = (() => {
  const seen = new Map<string, { size: TileSize; wide: Spot; slim: Spot }>();
  const all = (n: number): TileSize[][] => (n === 0 ? [[]] : all(n - 1).flatMap((a) => ([1, 2, 3, 4] as const).map((z) => [...a, z])));
  for (let n = 1; n <= 5; n++)
    for (const sizes of all(n)) {
      const [w, p] = [bands(sizes), phone(sizes)];
      sizes.forEach((size, i) => size > 1 && seen.set(`${size} ${w[i]!.w}x${w[i]!.h}`, { size, wide: w[i]!, slim: p[i]! }));
    }
  return [...seen.values()];
})();

/** Graphs already kept in projects, of files and of small tables. */
const kept = (() => {
  const at = path.join(FIXTURES, "kept");
  return readdirSync(at).sort().flatMap((f) => {
    const { every, plain } = JSON.parse(readFileSync(path.join(at, f), "utf8")) as { every?: Checked; plain?: Checked };
    return [every && { d: `${f.slice(0, -5)}, every reading`, g: every }, plain && { d: `${f.slice(0, -5)}, its table`, g: plain }].filter((q) => q !== undefined);
  });
})();
/** Whether it stands in a table in the text, a mark to each number. */
const typed = (g: Checked) => Boolean(g.recipe.small) || g.recipe.form === "shares";

const words = { number: "2.6%", label: "error, down from 4.1%", result: "Heat loss sharpened the forecast", title: "Does heat loss help?", line: "Next-day power demand, forecast for a whole winter.", steps: ["Cleaned five winters", "Added heat loss", "Tested on an unseen winter"] };
const tileWith = (g: { recipe: unknown; data?: unknown }): TileProject => ({ project: homeProject("p", { ...emptyDoc(), title: words.title }, "#"), work: words, has: ["graph", "number", "words"], graph: { recipe: g.recipe, rows: g.data } });
const drawAt = (tile: TileProject, theme: WallTheme, { size, wide, slim }: (typeof PLACES)[number]) => drawTile({ tile, size, wide, theme, type: setting(tile.work, { size, wide, phone: slim, shows: "graph" }, theme.id) });

/** The words printed in a drawing, each with the band its letters stand in: as tall as a capital, and a tail where one has it. */
const printed = (svg: string) =>
  [...svg.matchAll(/<text class="([^"]*)" x="(-?[\d.]+)" y="(-?[\d.]+)"([^>]*)>([^<]*)</g)].map((m) => {
    const size = /gx-big/.test(m[1]!) ? 20 : 12;
    const wide = m[5]!.length * size * 0.62;
    const x = Number(m[2]);
    return { text: m[5]!, left: /"end"/.test(m[4]!) ? x - wide : /"middle"/.test(m[4]!) ? x - wide / 2 : x, top: Number(m[3]) - size * 0.72, foot: Number(m[3]) + (/[gjpqy,]/.test(m[5]!) ? 2.5 : 0) };
  });

test("the line comes into every graph at a point inside it, through no word, and ends on a dot only where the graph has something", async () => {
  test.setTimeout(300_000);
  const landed = { dot: 0, bare: 0 };
  for (const { d, g } of await samples)
    for (const theme of THEMES)
      for (const place of PLACES.filter((p) => p.size > 2)) {
        const at = `${d}, ${theme.id}, ${place.size} at ${place.wide.w}x${place.wide.h}`;
        const drawn = drawAt(tileWith(g), theme, place);
        is(`${at}: drawn for four walls`, drawn?.views.map((v) => v.at).join() === "s,m,l,xl");
        for (const v of drawn!.views) {
          const m = v.meets!;
          is(`${at}, ${v.at}: inside the drawing`, m.x >= -10 && m.x <= v.w + 10 && m.y > 0 && m.y <= v.h + 1, `${m.x},${m.y} in ${v.w}x${v.h}`);
          const over = printed(v.svg).filter((t) => t.left < m.x - 1 && m.y + 1.5 > t.top && m.y - 1.5 < t.foot);
          is(`${at}, ${v.at}: through no word`, over.length === 0, over.map((t) => t.text).join(" | "));
          if (m.through === "people") landed.bare++;
          else {
            landed.dot++;
            const starts = [...v.svg.matchAll(/M(-?[\d.]+) (-?[\d.]+)(?=[LHhV])/g)].some((q) => Math.abs(Number(q[1]) - m.x) < 0.2 && Math.abs(Number(q[2]) - m.y) < 0.2);
            is(`${at}, ${v.at}: the dot is on a line the graph draws, or beside the name of the row that was found`, starts || m.through === "end" || m.x < 0, `${m.x},${m.y}`);
          }
        }
      }
  expect(landed.dot).toBeGreaterThan(landed.bare);
});

/** How many pixels one of a drawing's own units is, on a phone's wall for "s" and a laptop's 1,200 pixels for "xl": the two walls a tile's room is worked out for. */
const pixels = (tile: TileProject, { size, wide, slim }: (typeof PLACES)[number], v: { at: string; w: number; h: number }) => {
  const type = setting(tile.work, { size, wide, phone: slim, shows: "graph" }, THEMES[0]!.id), room = roomOf(tile.work, { size, wide, phone: slim, shows: "graph" }, THEMES[0]!.id, type)[v.at === "s" || v.at === "m" ? "phone" : "wide"];
  return { px: Math.min(room.w / v.w, room.h === null ? Infinity : room.h / v.h), room };
};

test("a small table keeps every value and name on a Large and a Full tile, in words large enough to read", () => {
  test.setTimeout(400_000);
  const clean = (t: string) => t.replace(/&#39;|&rsquo;/g, "\u2019").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(), smallest: number[] = [];
  for (const { d, g } of kept.filter((q) => typed(q.g) && (q.g.recipe.small === "names" || q.g.recipe.small === "pair"))) {
    // What its page prints beside its marks, without the note: the tile's heading says what was found.
    const page = layout({ ...g, recipe: { ...g.recipe, note: undefined, noteOn: undefined, unclear: undefined } }, 720, { id: "p" }), all = (svg: string) => [...svg.matchAll(/<text class="([^"]*)"[^>]*>([^<]*)</g)].filter((m) => !/\bgx-tk\b/.test(m[1]!)).map((m) => clean(m[2]!));
    const words = (svg: string) => all(svg).join(" ").split(" ").sort(), needs = words(page.svg);
    for (const place of PLACES.filter((p) => p.size > 2)) {
      const tile = tileWith(g);
      for (const v of drawAt(tile, THEMES[0]!, place)!.views) {
        const at = `${d}, ${place.size} at ${place.wide.w}x${place.wide.h}, ${v.at}`, has = words(v.svg), lacks = needs.filter((w) => has.filter((q) => q === w).length < needs.filter((q) => q === w).length);
        is(`${at}: every word its page prints`, lacks.length === 0, `without ${[...new Set(lacks)].join(" ")}`);
        if (v.at !== "s" && v.at !== "xl") continue;
        const px = pixels(tile, place, v).px * Math.min(...[...v.svg.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1])), 13);
        smallest.push(px);
        is(`${at}: words of 10 pixels at the least`, px >= 10, px.toFixed(1));
      }
    }
  }
  // Only a long table comes near it.
  smallest.sort((a, b) => a - b);
  expect(smallest.length).toBeGreaterThan(100);
  expect(smallest[Math.floor(smallest.length / 4)]!).toBeGreaterThanOrEqual(13);
});

test("the line drawn across a graph has its name on every Large and Full tile", () => {
  test.setTimeout(400_000);
  let lines = 0;
  for (const { d, g } of kept.filter((q) => q.g.recipe.guide?.kind === "level" && q.g.recipe.guide.name)) {
    const name = g.recipe.guide!.name!.toLowerCase().replace(/'/g, "\u2019").split(/[\s,]+/);
    for (const place of PLACES.filter((p) => p.size > 2))
      for (const v of drawAt(tileWith(g), THEMES[0]!, place)!.views) {
        const said = printed(v.svg).map((t) => t.text.toLowerCase()).join(" ");
        is(`${d}, ${place.size} at ${place.wide.w}x${place.wide.h}, ${v.at}: "${g.recipe.guide!.name}"`, name.every((w) => said.includes(w)), said);
        lines++;
      }
  }
  expect(lines).toBeGreaterThan(100);
});

test("people drawn as circles fill a Medium tile, each group under its own name, and no name touches a circle", () => {
  let groups = 0;
  for (const { d, g } of kept.filter((q) => q.g.recipe.form === "shares"))
    for (const place of PLACES.filter((p) => p.size === 2)) {
      const tile = tileWith(g);
      for (const v of drawAt(tile, THEMES[0]!, place)!.views) {
        if (!v.svg.includes('class="gx-open"')) continue;
        const at = `${d}, ${place.wide.w}x${place.wide.h}, ${v.at}`, { room } = pixels(tile, place, v), [x0, y0, w, h] = /viewBox="(\S+) (\S+) (\S+) (\S+)"/.exec(v.svg)!.slice(1).map(Number) as [number, number, number, number];
        const wide = room.w, high = room.h ?? room.w * 0.9, px = Math.min(wide / w, high / h), dots = [...v.svg.matchAll(/<circle class="gx-open" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), r: Number(m[3]) + 0.8 }));
        const filled = [...v.svg.matchAll(/<path id="[^"]*" d="([^"]*)"/g)].flatMap((m) => [...m[1]!.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)].map((q) => ({ x: Number(q[1]), y: Number(q[2]), r: dots[0]!.r }))), all = [...dots, ...filled];
        const names = [...v.svg.matchAll(/<text class="gx-t gx-b" x="(-?[\d.]+)" y="(-?[\d.]+)" font-size="([\d.]+)">([^<]*)</g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), size: Number(m[3]), text: m[4]! }));
        groups += names.length;
        is(`${at}: names of 13 pixels`, names.length > 0 && names.every((n) => Math.abs(n.size * px - 13) < 0.3), names.map((n) => (n.size * px).toFixed(1)).join());
        // A capital's top is 0.73 of the type's size over its foot, and a tail 0.2 under it.
        is(`${at}: no circle on a name`, names.every((n) => all.every((c) => c.y + c.r < n.y - n.size * 0.73 || c.y - c.r > n.y + n.size * 0.2)), names.map((n) => n.text).join(" | "));
        is(`${at}: inside the tile`, all.every((c) => c.x - c.r >= x0 && c.x + c.r <= x0 + w + 0.5 && c.y - c.r >= y0 && c.y + c.r <= y0 + h + 0.5) && names.every((n) => n.y - n.size * 0.8 >= y0));
        const across = (Math.max(...all.map((c) => c.x + c.r)) - Math.min(...all.map((c) => c.x - c.r))) * px, tall = (Math.max(...all.map((c) => c.y + c.r)) - Math.min(...names.map((n) => n.y - n.size))) * px;
        is(`${at}: as wide or as tall as the tile lets them`, across > wide * 0.85 || tall > high * 0.8 || dots[0]!.r * px > 18, `${across.toFixed()}x${tall.toFixed()} in ${wide.toFixed()}x${high.toFixed()}`);
        is(`${at}: a circle is 4 pixels at the least`, dots[0]!.r * 2 * px >= 4, (dots[0]!.r * 2 * px).toFixed(1));
      }
    }
  expect(groups).toBeGreaterThan(10);
});

test("Large and Full print their scales and leave the finding to the heading; Medium is the shape alone, but for the names of rows of people", async () => {
  test.setTimeout(300_000);
  let named = 0;
  for (const { d, g } of await samples)
    for (const place of PLACES) {
      const drawn = drawAt(tileWith(g), THEMES[0]!, place)!;
      const at = `${d}, ${place.size} at ${place.wide.w}x${place.wide.h}`;
      const said = g.recipe.facts.find((f) => f.id === g.recipe.mark)?.text;
      for (const v of drawn.views) {
        const text = printed(v.svg).map((t) => t.text);
        is(`${at}, ${v.at}: one name for a screen reader, the tile's own`, !v.svg.includes("aria-label") && v.svg.includes('aria-hidden="true"'));
        if (place.size === 2) {
          // Which row of circles is which can't be told by looking, so those rows keep their names, and nothing else does.
          const names = g.recipe.form === "shares" && v.svg.includes('class="gx-open"') ? rowsOf(g).cols.find((c) => c.name === g.recipe.x)!.levels!.map((l) => g.recipe.names?.[l] ?? l) : [];
          named += names.length;
          is(`${at}, ${v.at}: no words${names.length ? " but its rows' names" : ""}`, text.join(" | ").toLowerCase() === names.join(" | ").toLowerCase(), text.join(" | "));
          const [w, h] = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/.exec(v.svg)!.slice(1).map(Number) as [number, number];
          is(`${at}, ${v.at}: a round mark stays round`, !v.svg.includes('"none"') || Math.abs(w / h / (v.w / v.h) - 1) < 0.13, `${w}x${h} in ${v.w}x${v.h}`);
        }
        else {
          is(`${at}, ${v.at}: a scale is printed`, text.some((t) => /\d/.test(t)) || text.length > 1, text.join(" | "));
          // Dates have no other scale than what they say, and a small table prints the value of every mark.
          if (said && g.recipe.form !== "dated" && !typed(g as Checked)) is(`${at}, ${v.at}: "${said}" isn't said twice`, !text.includes(said), text.join(" | "));
        }
      }
      if (place.size > 2) is(`${at}: said to a screen reader`, drawn.said.length > 20);
      else is(`${at}: nothing said twice`, drawn.said === "" && drawn.data === null);
    }
  expect(named).toBeGreaterThan(0);
});

test("a graph with two scales names both on a Large and a Full tile, on every wall", async () => {
  let both = 0;
  for (const { d, g } of await samples) {
    if (g.recipe.form !== "cloud") continue;
    for (const place of PLACES.filter((p) => p.size > 2))
      for (const v of drawAt(tileWith(g), THEMES[0]!, place)!.views) {
        const names = [...v.svg.matchAll(/<text class="([^"]*)"[^>]*>([^<]*)</g)].filter((m) => !/^[\s\d.,%\u2212+-]*$/.test(m[2]!) && !/\bgx-halo\b/.test(m[1]!));
        is(`${d}, ${place.size} at ${place.wide.w}x${place.wide.h}, ${v.at}: both names`, names.length >= 2, names.map((m) => m[2]).join(" | "));
        both++;
      }
  }
  expect(both).toBeGreaterThan(0);
});

test("a project whose graph can't be drawn has its plain chart, and one with neither has its words", async () => {
  const docs = await tileDocs();
  for (const [key, doc] of Object.entries(docs)) {
    const tile = tileOf({ ...homeProject(key, doc, "#"), imageUrl: "x" }, doc);
    // Where the words tell the project by themselves, a quote waits behind them (lib/tiles/tile.ts).
    const last = tile.has.filter((h) => h !== "quote").at(-1);
    is(`${key}: words come last, but for a quote`, last === "words" && new Set(tile.has).size === tile.has.length, tile.has.join(" "));
    is(`${key}: its own words, untouched`, tile.work.result === WORK[key]!.result && tile.work.line === WORK[key]!.line && tile.work.number === WORK[key]!.number);
    if (tile.has.includes("graph")) is(`${key}: always a chart to fall back on`, Boolean(tile.chart));
  }
  const place = PLACES.find((p) => p.size === 4)!;
  const broken = tileWith({ recipe: { form: "cloud", nonsense: true } });
  expect(drawAt(broken, THEMES[0]!, place)).toBeNull();
});

test("each theme's part of the stylesheet speaks of that theme alone, and no blur is written", () => {
  for (const t of THEMES) {
    const css = wallCss(t.id as NewThemeId);
    expect(css).not.toMatch(/(^|[\s,{])T \./);
    for (const sel of css.replace(/@[\w-]+[^{]*\{/g, "").matchAll(/([^{}]+)\{/g)) for (const s of sel[1]!.split(/,(?![^(]*\))/)) if (s.trim()) expect(s.trim(), t.id).toMatch(new RegExp(`^\\[data-theme=${t.id}\\]`));
  }
  expect(WALL_CSS + THEMES.map((t) => wallCss(t.id as NewThemeId)).join("")).not.toMatch(/backdrop-filter|blur\(/);
});

const ENGINE = /^(components\/graphs\/draw\/(?!css\.ts)|components\/graphs\/drawn\.ts|components\/portfolio\/tiles\/(tile-graph|feel|Soon)\.tsx?$)/;
const isBrowsers = (file: string) => /^\s*"use client"/m.test(readFileSync(path.join(ROOT, file), "utf8").slice(0, 400));
/** The browser files a page's own code names. Next sends every one of them, and all it imports, whichever the page draws. */
function sentWith(page: string): string[] {
  const seen = new Set([page]);
  const sent: string[] = [];
  for (const file of seen)
    for (const [next, by] of reached(file)) {
      if (by !== file || seen.has(next)) continue;
      if (isBrowsers(next)) sent.push(next);
      else seen.add(next);
    }
  return [...new Set(sent)];
}

for (const page of ["app/(portfolio)/p/[username]/page.tsx", "app/(portfolio)/p/[username]/[slug]/page.tsx", "app/(marketing)/page.tsx", "app/(app)/job-links/[id]/preview/page.tsx"])
  test(`${page}: no visitor is sent what draws a graph, whatever the look`, () => {
    const sent = sentWith(page);
    expect(sent, "the tiles were followed").toContain("components/portfolio/tiles/ReadGraph.tsx");
    for (const entry of sent) {
      const from = reached(entry);
      // GraphFeel.tsx is the project page's own, and asks for the engine by `import()` as ReadGraph.tsx does.
      expect([...from.keys()].filter((f) => ENGINE.test(f)).map((f) => wayTo(from, f)), entry).toEqual([]);
    }
  });

test("the editor is not sent the engine with its own code", () => {
  const from = reached("components/portfolio-editor/PortfolioEditor.tsx");
  expect([...from.keys()].filter((f) => ENGINE.test(f)).map((f) => wayTo(from, f))).toEqual([]);
  // And a browser that draws a new theme has the one that fetches it, by the only file that may name it.
  expect([...reached("components/portfolio/themes/themed.ts").keys()]).toContain("components/portfolio/tiles/Soon.tsx");
});
