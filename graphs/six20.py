W='/home/user/Exhbt/.claude/worktrees/graphsix/'
p=W+'e2e/tiles-draw.spec.ts'; s=open(p,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:120]); s=s.replace(a,b)
rep('''import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { rowsOf } from "../components/graphs/draw";
''','''import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { layout, rowsOf, type Checked } from "../components/graphs/draw";
''')
rep('''import { bands, phone, type Spot } from "../lib/tiles/lay";
import { tileOf } from "../lib/tiles/tile";
''','''import { bands, phone, type Spot } from "../lib/tiles/lay";
import { roomOf } from "../lib/tiles/room";
import { tileOf } from "../lib/tiles/tile";
''')
rep('''import { dirs, filesOf, is } from "./graphs";
''','''import { dirs, filesOf, FIXTURES, is } from "./graphs";
''')
rep('''const words = { number: "2.6%",''','''/** Graphs already kept in projects, of files and of small tables. */
const kept = (() => {
  const at = path.join(FIXTURES, "kept");
  return readdirSync(at).sort().flatMap((f) => {
    const { every, plain } = JSON.parse(readFileSync(path.join(at, f), "utf8")) as { every?: Checked; plain?: Checked };
    return [every && { d: `${f.slice(0, -5)}, every reading`, g: every }, plain && { d: `${f.slice(0, -5)}, its table`, g: plain }].filter((q) => q !== undefined);
  });
})();
/** Whether it stands in a table in the text, a mark to each number. */
const typed = (g: Checked) => Boolean(g.recipe.small) || g.recipe.form === "shares";

const words = { number: "2.6%",''')
rep('''test("Large and Full print their scales and leave the finding to the heading; Medium is the shape alone, but for the names of rows of people", async () => {''','''/** How many pixels one of a drawing's own units is, on the wall it is drawn for. */
const pixels = (tile: TileProject, { size, wide, slim }: (typeof PLACES)[number], v: { at: string; w: number; h: number }) => {
  const type = setting(tile.work, { size, wide, phone: slim, shows: "graph" }, THEMES[0]!.id), room = roomOf(tile.work, { size, wide, phone: slim, shows: "graph" }, THEMES[0]!.id, type)[v.at === "s" || v.at === "m" ? "phone" : "wide"];
  return { px: Math.min(room.w / v.w, room.h === null ? Infinity : room.h / v.h), room };
};

test("a small table keeps every value and name on a Large and a Full tile, in words large enough to read", () => {
  test.setTimeout(400_000);
  const clean = (t: string) => t.replace(/&#39;|&rsquo;/g, "\\u2019").replace(/&amp;/g, "&").replace(/\\s+/g, " ").trim(), smallest: number[] = [];
  for (const { d, g } of kept.filter((q) => typed(q.g) && (q.g.recipe.small === "names" || q.g.recipe.small === "pair"))) {
    // What its page prints beside its marks, without the note: the tile's heading says what was found.
    const page = layout({ ...g, recipe: { ...g.recipe, note: undefined, noteOn: undefined, unclear: undefined } }, 720, { id: "p" }), all = (svg: string) => [...svg.matchAll(/<text class="([^"]*)"[^>]*>([^<]*)</g)].filter((m) => !/\\bgx-tk\\b/.test(m[1]!)).map((m) => clean(m[2]!));
    const values = (svg: string) => all(svg).flatMap((t) => t.match(/\\d[\\d,.:]*/g) ?? []).sort().join(" "), rows = [...new Set(page.hits.y.map((_, i) => page.hits.read(i).rows[0]!.text.split(",")[0]!))];
    for (const place of PLACES.filter((p) => p.size > 2)) {
      const tile = tileWith(g);
      for (const v of drawAt(tile, THEMES[0]!, place)!.views) {
        const at = `${d}, ${place.size} at ${place.wide.w}x${place.wide.h}, ${v.at}`, said = all(v.svg).join(" ").toLowerCase();
        is(`${at}: each value its page prints`, values(v.svg) === values(page.svg), `${values(v.svg)} | ${values(page.svg)}`);
        is(`${at}: the name of each row`, rows.every((r) => said.includes(clean(r).toLowerCase().split(" ")[0]!)), said);
        const px = pixels(tile, place, v).px * Math.min(...[...v.svg.matchAll(/font-size="([\\d.]+)"/g)].map((m) => Number(m[1])), 13);
        smallest.push(px);
        is(`${at}: words of 9 pixels at the least`, px >= 9, px.toFixed(1));
      }
    }
  }
  // Most are far larger: only a long table comes near it.
  smallest.sort((a, b) => a - b);
  expect(smallest.length).toBeGreaterThan(100);
  expect(smallest[Math.floor(smallest.length / 4)]!).toBeGreaterThan(11);
});

test("the line drawn across a graph has its name on every Large and Full tile", () => {
  test.setTimeout(400_000);
  let lines = 0;
  for (const { d, g } of kept.filter((q) => q.g.recipe.guide?.kind === "level" && q.g.recipe.guide.name)) {
    const name = g.recipe.guide!.name!.toLowerCase().split(/[\\s,]+/);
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
        const at = `${d}, ${place.wide.w}x${place.wide.h}, ${v.at}`, { room } = pixels(tile, place, v), [x0, y0, w, h] = /viewBox="(\\S+) (\\S+) (\\S+) (\\S+)"/.exec(v.svg)!.slice(1).map(Number) as [number, number, number, number];
        const wide = room.w, high = room.h ?? room.w * 0.9, px = Math.min(wide / w, high / h), dots = [...v.svg.matchAll(/<circle class="gx-open" cx="([\\d.]+)" cy="([\\d.]+)" r="([\\d.]+)"/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), r: Number(m[3]) + 0.8 }));
        const filled = [...v.svg.matchAll(/<path id="[^"]*" d="([^"]*)"/g)].flatMap((m) => [...m[1]!.matchAll(/M(-?[\\d.]+) (-?[\\d.]+)/g)].map((q) => ({ x: Number(q[1]), y: Number(q[2]), r: dots[0]!.r }))), all = [...dots, ...filled];
        const names = [...v.svg.matchAll(/<text class="gx-t gx-b" x="(-?[\\d.]+)" y="(-?[\\d.]+)" font-size="([\\d.]+)">([^<]*)</g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), size: Number(m[3]), text: m[4]! }));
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

test("Large and Full print their scales and leave the finding to the heading; Medium is the shape alone, but for the names of rows of people", async () => {''')
rep('''          // Dates and rows of people have no other scale than what they say.
          if (said && !["dated", "shares"].includes(g.recipe.form)) is(''','''          // Dates have no other scale than what they say, and a small table prints the value of every mark.
          if (said && g.recipe.form !== "dated" && !typed(g as Checked)) is(''')
open(p,'w',encoding='utf-8').write(s)
