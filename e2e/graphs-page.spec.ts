import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { Recent, checked, drawGraph, drawSketch, drawStep } from "../components/graphs/drawn";
import { LAYERS, layout, readLook, type Checked, type Look } from "../components/graphs/draw";
import { shapePath } from "../components/graphs/draw/marks";
import { numbers } from "../components/graphs/numbers";
import { byCode, choose, readAll, settle } from "../lib/graphs";
import { SHAPES } from "../lib/graphs/limits";
import { recheck } from "../lib/graphs/recheck";
import type { Recipe } from "../lib/graphs/recipe";
import { NEW_THEMES, themeById } from "../lib/every-theme";
import { graphPairs, graphVars } from "../lib/graph-vars";
import { ALL_THEMES, contrastRatio, DEFAULT_THEME, mix } from "../lib/portfolio-themes";
import { asShown } from "./fixtures/graphs/cases/shown";
import { dirs, filesOf, FIXTURES, is } from "./graphs";

// What the app adds round the graph engine (decision 0046): the server's own check of a stored graph, its
// drawings and how long they are kept, the numbers table, the mark shapes, the layers, the weight of the
// heaviest graph and every look's shades. No page is opened.

const made = new Map<string, Checked>();
const sample = async (d: string) => {
  if (!made.has(d)) made.set(d, byCode(settle(await readAll(filesOf(d)))).graph!);
  return made.get(d)!;
};
const starts = (n: string) => dirs().find((d) => d.startsWith(n))!;
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

test("a stored graph is worked out again from its rows, and a changed one is refused", async () => {
  test.setTimeout(90_000);
  for (const d of dirs()) {
    const g = await sample(d), r = recheck(copy(g.recipe), g.data);
    is(`${d} stands`, r.ok, r.ok ? "" : r.why);
    is(`${d} has every number settled by its rows`, r.ok && (g.recipe.form === "few" || !r.unread.length), r.ok ? r.unread.join() : "");
    // Its own rows inside the recipe are read the same way.
    is(`${d} stands with its rows inside`, recheck({ ...g.recipe, data: g.data && { in: g.data } }).ok);
  }

  // And so do the graphs a model's own answers make.
  for (const file of ["haiku-answers.json", "haiku-answers-2.json"]) {
    const answers = JSON.parse(readFileSync(join(FIXTURES, file), "utf8")) as Record<string, unknown>;
    for (const [n, answer] of Object.entries(answers)) {
      const m = settle(await readAll(filesOf(starts(n)))), g = choose(m, asShown(n, m, answer)).graph!, r = recheck(g.recipe, g.data);
      is(`${file} ${n} as answered stands`, r.ok && (g.recipe.form === "few" || !r.unread.length), r.ok ? r.unread.join() : r.why);
    }
  }

  const g = await sample(starts("08")), change = (f: (r: Recipe) => void) => { const r = copy(g.recipe); f(r); return recheck(r, g.data).ok; };
  expect(change(() => {}), "untouched").toBe(true);
  expect(change((r) => { r.facts[0]!.value *= 1.1; }), "a value").toBe(false);
  expect(change((r) => { r.facts[0]!.text = "£999.99"; }), "what it prints").toBe(false);
  expect(change((r) => { r.facts[0]!.value = 999.99; r.facts[0]!.text = "£999.99"; r.facts[0]!.say = undefined; }), "both together").toBe(false);
  expect(change((r) => { r.facts[0]!.of = 12; }), "its whole").toBe(false);
  expect(change((r) => { r.title = "Takings reached {F999}"; }), "a number that isn't there").toBe(false);
  expect(change((r) => { r.y = ["Profit"]; }), "a column that isn't there").toBe(false);
  expect(change((r) => { if (r.guide) r.guide.at = "F999"; else r.mark = "F999"; }), "a line that isn't there").toBe(false);
  expect(change((r) => { (r as { form: string }).form = "pie"; }), "a form that isn't there").toBe(false);
  expect(recheck({ ...g.recipe, data: undefined }).ok, "no rows").toBe(false);

  const rows = (f: (d: NonNullable<Checked["data"]>) => void) => { const d = copy(g.data!); f(d); return recheck(g.recipe, d).ok; };
  const at = g.data!.cols.findIndex((c) => c.name === g.recipe.y[0]);
  expect(rows((d) => { d.cols[at]!.v = d.cols[at]!.v!.map((v) => (v === null ? v : v * 2)); }), "changed rows").toBe(false);
  expect(rows((d) => { d.cols[at]!.v!.pop(); }), "a short column").toBe(false);
  expect(rows((d) => { d.cols.push(d.cols[0]!); }), "a column twice").toBe(false);
  for (const junk of [null, "", 7, [], {}, { v: 1 }]) expect(recheck(junk, junk).ok).toBe(false);
});

test("a graph cut down from a longer file can't claim a number past its rows", async () => {
  const g = copy(await sample(starts("08"))), f = g.recipe.facts.find((q) => q.kind === "mean" && q.cols[0] === g.recipe.y[0])!;
  g.recipe.thin = { shown: g.data!.rows, of: 5000, how: "even" };
  const whole = recheck(g.recipe, g.data);
  expect(whole.ok && whole.unread.includes(f.id)).toBe(true);
  f.value = 99_999;
  f.text = "£99,999";
  f.say = undefined;
  expect(recheck(g.recipe, g.data).ok).toBe(false);
});

test("the server draws only what it has checked, and never takes a drawing", async () => {
  const g = await sample(starts("03")), theme = DEFAULT_THEME, one = drawGraph(g.recipe, g.data, theme)!;
  expect(one.html).toContain('data-size="phone"');
  expect(drawGraph(copy(g.recipe), copy(g.data), theme), "the same graph comes from memory").toBe(one);
  expect(drawGraph(g.recipe, g.data, themeById("night")!)!.id, "another look is another drawing").not.toBe(one.id);
  const bad = copy(g.recipe);
  bad.facts[0]!.value += 5;
  expect(drawGraph(bad, g.data, theme)).toBeNull();
  expect(drawStep(bad, g.data, theme, "marks")).toBeNull();
  expect(drawSketch(bad, g.data)).toBeNull();

  const fake = { soft: 'M0 0"/><script>alert(1)</script>', strong: "", quiet: "", guide: "", value: "£1m" };
  expect(checked({ ...g.recipe, sketch: fake }, g.data)!.recipe.sketch).toBeUndefined();
  expect(drawSketch({ ...g.recipe, sketch: fake }, g.data)).toEqual(drawSketch(g.recipe, g.data));

  const loud = copy(g.recipe);
  loud.title = '<img src=x onerror="alert(1)">';
  loud.names = Object.fromEntries(Object.entries(loud.names).map(([k, v]) => [k, `${v}<b>`]));
  const html = drawGraph(loud, g.data, theme)!.html;
  expect(html).not.toMatch(/<img|<b>(?!Tested|How)/);
});

test("recent drawings are kept up to a size, the oldest going first", () => {
  const r = new Recent<string>(100), made: string[] = [], get = (k: string, n: number) => r.get(k, () => { made.push(k); return "x".repeat(n); }, (v) => v.length);
  get("a", 40);
  get("b", 40);
  get("a", 40);
  expect(made.join("")).toBe("ab");
  get("c", 40);
  expect(r.size).toBe(2);
  get("a", 40);
  expect(made.join(""), "a was asked for since b, so b went").toBe("abc");
  get("b", 40);
  expect(made.join("")).toBe("abcb");
  get("huge", 500);
  expect(r.size, "one that wouldn't fit pushes nothing out").toBe(2);
});

test("every shape is as wide as it is tall where it should be, and each shade takes its own", async () => {
  // The path is written in the pixels it is shown at, so a shape can only lean if its own points do.
  for (const shape of SHAPES) {
    const d = shapePath(shape, [[50, 50]], 10);
    let x = 0, y = 0, sx = 0, sy = 0;
    const X: number[] = [], Y: number[] = [], put = () => { X.push(x); Y.push(y); };
    for (const [, c, rest] of d.matchAll(/([MhvlzL])([^Mhvlz]*)/g)) {
      const n = (rest!.match(/-?\d*\.?\d+/g) ?? []).map(Number);
      if (c === "M") { [x, y] = [n[0]!, n[1]!]; [sx, sy] = [x, y]; put(); }
      else if (c === "h") { x += n[0]!; put(); }
      else if (c === "v") { y += n[0]!; put(); }
      else if (c === "l") for (let i = 0; i < n.length; i += 2) { x += n[i]!; y += n[i + 1]!; put(); }
      else [x, y] = [sx, sy];
    }
    const [l, r, t, b] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)];
    expect.soft((l + r) / 2, `${shape} is centred across`).toBeCloseTo(50, 0);
    if (shape !== "tri" && shape !== "tridown") expect.soft((t + b) / 2, `${shape} is centred down`).toBeCloseTo(50, 0);
    if (["cross", "saltire", "diamond"].includes(shape)) expect.soft(r - l, `${shape} is square`).toBeCloseTo(b - t, 5);
    if (shape.startsWith("tri")) expect.soft((b - t) / (r - l), `${shape} is about as tall as it is wide`).toBeCloseTo(0.9, 1);
  }
  const g = await sample(starts("08"));
  for (const wide of [320, 720]) {
    const plain = layout(g, wide), look: Look = { ...readLook(), soft: "cross", strong: "diamond", quiet: "tri" }, shaped = layout(g, wide, { look });
    expect(shaped.hits.x, "a shape moves no mark").toEqual(plain.hits.x);
    expect(shaped.hits.y).toEqual(plain.hits.y);
    expect([shaped.width, shaped.height]).toEqual([plain.width, plain.height]);
    const paths = [...shaped.svg.matchAll(/<path id="[^"]*" d="([^"]*)"/g)].map((m) => m[1]!);
    expect(paths.some((d) => /^M[\d.]+ [\d.]+h[\d.]+M[\d.]+ [\d.]+v/.test(d)), "crosses").toBe(true);
    expect(paths.some((d) => /^M[\d.]+ [\d.]+l[^M]*z/.test(d)), "diamonds").toBe(true);
    expect(shaped.svg).not.toContain("h.01");
  }
  expect(readLook((n) => (n === "--g-soft-shape" ? "url(#x)" : undefined)).soft, "an unknown shape is a dot").toBe("disc");
});

test("a graph drawn up to a layer keeps the place of everything it shares with the whole one", async () => {
  test.setTimeout(90_000);
  const layers = (svg: string) => new Map(svg.split(/(?=<g data-layer=")/).slice(1).map((s) => [/^<g data-layer="(\w+)"/.exec(s)![1]!, s.replace(/<\/svg>$/, "")])), frame = (svg: string) => /viewBox="[^"]*" width="[^"]*" height="[^"]*"/.exec(svg)![0];
  const paths = (svg: string) => new Map([...svg.matchAll(/<path id="([^"]*)" d="([^"]*)"/g)].map((m) => [m[1]!, m[2]!]));
  for (const d of dirs()) {
    const g = await sample(d);
    for (const [name, w, o] of [["phone", 320, {}], ["laptop", 720, {}], ["small", 150, { words: false, height: 100 }]] as const) {
      const whole = layout(g, w, o).svg, all = layers(whole), places = paths(whole);
      for (const [i, upTo] of LAYERS.entries()) {
        const svg = layout(g, w, { ...o, upTo }).svg, got = layers(svg), at = `${d} ${name} up to ${upTo}`;
        is(`${at}: the same frame`, frame(svg) === frame(whole));
        is(`${at}: nothing past it`, [...got.keys()].every((l) => LAYERS.indexOf(l as (typeof LAYERS)[number]) <= i), [...got.keys()].join());
        is(`${at}: nothing missing`, LAYERS.slice(0, i + 1).every((l) => got.get(l) === all.get(l)));
        is(`${at}: every mark where it was`, [...paths(svg)].every(([id, p]) => places.get(id) === p));
      }
      if (name === "small") {
        is(`${d} small is 150 by 100 with no words`, / width="150" height="100"/.test(whole) && !whole.includes("<text"));
        is(`${d} small is light`, whole.length < 12_000, `${whole.length}`);
      }
    }
  }
});

test("the cloud of 5,000 is under 60 KB at its three widths together, and says how many marks it shows", async () => {
  const g = await sample(starts("06"));
  expect(g.data!.rows).toBeGreaterThan(4900);
  for (const shapes of [["disc", "disc"], ["cross", "diamond"], ["tri", "square"]] as const) {
    const look = { ...readLook(), soft: shapes[0], strong: shapes[1] } as Look, drawn = [320, 520, 720].map((w) => layout(g, w, { look }));
    const bytes = drawn.reduce((n, l) => n + Buffer.byteLength(l.svg), 0), said = new Set(drawn.map((l) => l.said[0]));
    expect(bytes, shapes.join()).toBeLessThan(60 * 1024);
    expect([...said], "one count, true at every width").toHaveLength(1);
    const count = Number(/Each set shows (\d+) (?:dots|crosses|triangles)/.exec([...said][0]!)![1]);
    for (const l of drawn) {
      const sets = [...l.svg.matchAll(/<path id="[^"]*" d="([^"]*)"/g)].map((m) => (m[1]!.split("M").length - 1) / (shapes[0] === "cross" && /v/.test(m[1]!) ? 2 : 1));
      // Where the two shades have shapes of their own, the strong set also stands in the soft shape for the steps before it.
      expect(sets.filter((n) => n !== 1), "marks in each set").toEqual(shapes[0] === shapes[1] ? [count, count] : [count, count, count]);
      expect(sets.filter((n) => n === 1), "one mark at the head of each tall line").toHaveLength(2);
    }
  }
  const html = drawGraph(g.recipe, g.data, DEFAULT_THEME)!.html;
  expect(html).toContain("Each set shows 400 dots, chosen evenly.");
  expect(Buffer.byteLength(html)).toBeLessThan(60 * 1024);
});

test("the numbers are one table, in the graph's own words, 30 rows at most", async () => {
  for (const d of dirs()) {
    const g = await sample(d), html = drawGraph(g.recipe, g.data, DEFAULT_THEME)!.html, id = /aria-controls="([^"]*)"/.exec(html)![1];
    is(`${d}: one table`, html.split("<table>").length === 2 && html.includes(`id="${id}"`));
    const table = numbers(g), cells = [...table.matchAll(/<t[hd](?: [^>]*)?>([^<]*)/g)].map((m) => m[1]!);
    is(`${d}: no empty heading, no code and no column's own name`, cells.every((c) => c && !/&[lg]t;|_|undefined|NaN| = /.test(c)), cells.join(" | "));
    is(`${d}: a value`, /<td/.test(table));
  }
  const g = copy(await sample(starts("08"))), f = g.recipe.facts.find((q) => q.where)!;
  g.recipe.facts = Array.from({ length: 34 }, (_, i) => ({ ...f, id: `F${i + 500}`, kind: "p95" as const }));
  const long = numbers(g);
  expect(long.split("<tr>").length - 2).toBe(30);
  expect(long).toMatch(/The first 30 of \d\d rows\./);
});

test("a project with no file is drawn from the numbers its write-up gives", async () => {
  const text = "We asked people about the kiosk. Before the change 9 of 20 finished the task. After it 16 of 20 did.\n";
  const g = byCode(settle(await readAll([{ name: "report.md", bytes: new TextEncoder().encode(text) }]))).graph!;
  expect(g.recipe.form).toBe("few");
  expect(recheck(g.recipe, g.data).ok).toBe(true);
  expect(numbers(g)).toMatch(/9 of 20[\s\S]*16 of 20/);
  expect(drawGraph(g.recipe, g.data, DEFAULT_THEME)!.html).toContain("See the numbers");
});

test("every look and theme gives the graph shades it can be read in", () => {
  const low: string[] = [], need = (t: string, what: string, fg: string, bg: string, min: number) => { const r = contrastRatio(fg, bg); if (r < min) low.push(`${t}: ${what} is ${r.toFixed(2)}, needs ${min}`); };
  for (const t of [...ALL_THEMES, ...NEW_THEMES]) {
    const v = graphVars(t), ground = v["--g-ground"]!, brand = t.id === "exhbt" || t.id === "exhbt2";
    const m = { strong: v["--g-strong"]!, soft: v["--g-soft"]!, quiet: v["--g-quiet"]! };
    for (const [k, c] of Object.entries(v)) if (/ground|ink|muted|faint|grid|strong$|soft$|quiet$|focus/.test(k)) expect(c, `${t.id} ${k}`).toMatch(/^#[0-9a-f]{6}$/);
    need(t.id, "ink on the ground", v["--g-ink"]!, ground, 7);
    need(t.id, "axis words", v["--g-muted"]!, ground, 4.5);
    need(t.id, "the axis", v["--g-faint"]!, ground, 3);
    need(t.id, "the strong marks", m.strong, ground, 4.5);
    need(t.id, "the grey marks", m.quiet, ground, 3);
    // The brand's own pair is the one exception, settled on 22 Dec 2026: the finding is told apart by its size
    // as well, every value is printed in ink, and the darker pair below takes over when it is asked for.
    need(t.id, "the soft marks", m.soft, ground, brand ? 2 : 3);
    // The grid stays behind the marks: Gallery's own line is its wall's colour, and shouted over them.
    if (contrastRatio(v["--g-grid"]!, ground) > 0.75 * contrastRatio(m.soft, ground)) low.push(`${t.id}: the grid is as loud as the marks`);
    need(t.id, "the two shades apart", m.strong, m.soft, brand ? 2.75 : 3);

    const { more, paper } = graphPairs(t);
    if (brand) expect(more, `${t.id}'s darker pair`).toEqual({ strong: "#0e0f12", soft: "#179274" });
    need(t.id, "strong marks, more contrast", more.strong, ground, 4.5);
    need(t.id, "soft marks, more contrast", more.soft, ground, 3);
    need(t.id, "the two apart, more contrast", more.strong, more.soft, 3);
    need(t.id, "strong marks on paper", paper.strong, "#ffffff", 4.5);
    need(t.id, "soft marks on paper", paper.soft, "#ffffff", 3);
    need(t.id, "grey marks on paper", m.quiet, "#ffffff", 3);
    need(t.id, "the two apart on paper", paper.strong, paper.soft, 3);
    // Glass over the marks: the ground at 74% over the darkest mark still carries ink.
    need(t.id, "words on the glass", v["--g-ink"]!, mix(m.strong, ground, 0.74), 4.5);
    for (const s of ["soft", "strong", "quiet"]) expect(SHAPES as readonly string[], `${t.id} ${s} shape`).toContain(v[`--g-${s}-shape`]);
    expect(Number(v["--g-wide"])).toBeGreaterThanOrEqual(1);
  }
  expect(low).toEqual([]);
  expect(new Set(ALL_THEMES.map((t) => t.id)).size).toBe(18);
});
