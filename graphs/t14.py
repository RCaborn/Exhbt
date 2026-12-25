p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/test/round6-tiles.mts'; s=open(p,encoding='utf-8').read()
s=s.replace('''/**
 * Graphs in a tile, which gives them a height: circles drawn without words, for a tile that writes the names itself,
 * and rows that close up to the height, never touching. Every table here is made up for this file.
 */''','''/**
 * Graphs in a tile, which gives them a height: circles drawn without words, for a tile that writes the names itself,
 * rows that close up to the height, never touching, and strips of dots that share it out. Then what a reader sees at every
 * width: no reading hidden under its average, no name cut short for want of a row. Every table here is made up for this file.
 */''')
s=s.replace('''import { layout, type Checked } from "../draw";
''','''import { layout, readLook, type Checked, type Laid } from "../draw";
''')
new='''
/* ---- strips of dots in a tile ---- */
/** What a drawing holds, in the order it is drawn: each shade of dots with its places and its size, each line and each word. */
type Item = { kind: "dots"; at: [number, number][]; wide: number } | { kind: "line"; cls: string; d: string } | { kind: "word"; text: string; x: number; y: number; size: number };
const drawn = (l: Laid): Item[] => {
  const paths = new Map([...l.svg.matchAll(/<path id="([^"]+)" d="([^"]*)"/g)].map((m) => [m[1]!, [...m[2]!.matchAll(/M(-?[\\d.]+) (-?[\\d.]+)h\\.01/g)].map((q): [number, number] => [Number(q[1]), Number(q[2])])]));
  const get = (s: string, n: string) => new RegExp(`\\\\s${n}="([^"]*)"`).exec(s)?.[1] ?? "";
  return [...l.svg.replace(/<defs>[\\s\\S]*?<\\/defs>/, "").matchAll(/<use href="#([^"]+)" class="([^"]*)" style="--w:([\\d.]+)px"\\/>|<path class="gx-l ([^"]*)" d="([^"]*)"\\/>|<text\\b([^>]*)>([\\s\\S]*?)<\\/text>/g)].flatMap((m): Item[] =>
    m[1] ? (m[2]!.includes("gx-under") ? [] : [{ kind: "dots", at: paths.get(m[1])!, wide: Number(m[3]) }]) : m[4] ? [{ kind: "line", cls: m[4], d: m[5]! }] : [{ kind: "word", text: m[7]!.replace(/<[^>]*>/g, ""), x: Number(get(m[6]!, "x")), y: Number(get(m[6]!, "y")), size: Number(get(m[6]!, "font-size")) }]);
};
const GROUPS = ["Oak", "Beech", "Scots pine", "Larch"];
/** `n` planks of each wood, and the load that broke each: a fixed run of numbers round the wood's own middle. */
const planks = (n: number, woods = 3, more: any = {}): Checked => {
  const middle = [62, 48, 31, 40], v: number[] = [], k: number[] = [];
  for (let j = 0; j < woods; j++) for (let i = 0; i < n; i++) { k.push(j); v.push(Math.round(10 * (middle[j]! + 9 * Math.sin(1.7 * i + j) * Math.cos(0.6 * i)))); }
  const mean = (j: number) => { const own = v.filter((_, i) => k[i] === j); return Math.round(own.reduce((a, b) => a + b, 0) / own.length) / 10; };
  return {
    recipe: rec({ form: "marks", y: ["Breaking load"], by: "Wood", centre: "mean", names: { row: "plank", rows: "planks", Wood: "Wood", "Breaking load": "Breaking load" }, title: "Oak planks took {F1} before they broke", strong: "Oak", mark: "F1",
      facts: Array.from({ length: woods }, (_, j) => ({ id: `F${j + 1}`, kind: "mean", table: "T1", cols: ["Breaking load", "Wood"], where: `Wood = ${GROUPS[j]}`, value: mean(j), text: `${mean(j).toFixed(1)} kg`, from: "all" })), ...more }),
    data: { rows: v.length, cols: [{ name: "Breaking load", type: "number", unit: "kg", dp: 1, v }, { name: "Wood", type: "group", levels: GROUPS.slice(0, woods), v: k }] },
  } as any;
};
const LIMIT = { stated: [{ id: "S1", text: "55", value: 55, unit: "kg", quote: "The shelf has to hold 55 kg." }], guide: { kind: "level", at: "S1", axis: "x", name: "Load the shelf has to hold 55 kg" } };
for (const [name, g] of [["fifteen planks", planks(5)], ["fifty-four planks", planks(18)], ["six hundred planks", planks(150, 4)], ["fifteen planks and a limit", planks(5, 3, LIMIT)]] as const) for (const [w, h] of [[382, 244], [460, 280], [520, 330], [300, 270]] as const) {
  const at = `${name}, ${w} by ${h}`, l = layout(g, w, { height: h, id: "s" }), page = drawn(layout(g, w, { id: "s" })), it = drawn(l), words = it.flatMap((q) => (q.kind === "word" ? [q] : [])), dots = (list: Item[]) => Math.min(...list.flatMap((q) => (q.kind === "dots" ? [q.wide] : [])));
  is(`${at}: no average is printed, since the tile's heading has said what was found`, g.recipe.facts.every((f) => !words.some((q) => q.text.includes(f.text!.replace(" kg", "")))) && !words.some((q) => /average|mean/.test(q.text)), words.map((q) => q.text));
  is(`${at}: every wood has its name`, GROUPS.slice(0, g.data!.cols[1]!.levels!.length).every((n) => words.some((q) => q.text === n)), words.map((q) => q.text));
  is(`${at}: dots no smaller than three fifths of the page's`, dots(it) >= 0.6 * dots(page), { tile: dots(it), page: dots(page) });
  const low = Math.max(...words.map((q) => q.y), ...l.hits.y);
  // Only six hundred of them may need a larger drawing than the tile, which is then brought down to it.
  if (g.recipe.facts.length < 4) is(`${at}: all of it inside the height`, low <= h, { low, h });
  const row = (n: string) => { const ys = l.hits.y.filter((_, i) => l.hits.read(i).rows[0]!.text.includes(n) || l.hits.read(i).title.includes(n)); return ys.reduce((a, b) => a + b, 0) / ys.length; };
  if (w * 0.75 > h) is(`${at}: where the tile is wider than tall a name stands beside its dots`, words.filter((q) => GROUPS.includes(q.text)).every((q) => Number.isNaN(row(q.text)) || Math.abs(q.y - 5 - row(q.text)) < 8), words.filter((q) => GROUPS.includes(q.text)).map((q) => [q.text, q.y, row(q.text)]));
}

/* ---- readings few enough to count ---- */
/** The dots that lie under a line drawn after them. */
const hidden = (l: Laid, cls: RegExp): number => {
  const it = drawn(l), last = new Map<string, number>(); it.forEach((q, i) => { if (q.kind === "dots") for (const [x, y] of q.at) last.set(`${x},${y}`, i); });
  return [...last].filter(([at, i]) => { const [x, y] = at.split(",").map(Number) as [number, number]; return it.slice(i + 1).some((q) => q.kind === "line" && cls.test(q.cls) && [...q.d.matchAll(/M(-?[\\d.]+) (-?[\\d.]+)(?:V(-?[\\d.]+)|h(-?[\\d.]+))/g)].some((m) => { const a = Number(m[1]), b = Number(m[2]); return m[3] !== undefined ? Math.abs(x - a) < 1.5 && y > Math.min(b, Number(m[3])) && y < Math.max(b, Number(m[3])) : Math.abs(y - b) < 1.5 && x > a && x < a + Number(m[4]); })); }).length;
};
for (const w of [320, 720]) for (const n of [3, 5, 9, 14]) is(`${n} planks a wood, ${w} wide: none lies under the tick at the average`, hidden(layout(planks(n), w, { id: "h" }), /gx-mean/) === 0, hidden(layout(planks(n), w, { id: "h" }), /gx-mean/));
is("thirty a wood are too many to count, and there the tick lies over them so that it can be seen", hidden(layout(planks(30), 720, { id: "h" }), /gx-mean/) > 0);
/** Three pours at each of six slopes, close together at every one of them. */
const pours = (): Checked => {
  const x: number[] = [], v: number[] = []; [412, 298, 215, 160, 141, 138].forEach((m, j) => [-3, 1, 4].forEach((d) => { x.push(j * 5); v.push(m + d); }));
  const mean = (j: number) => Math.round(v.slice(j * 3, j * 3 + 3).reduce((a, b) => a + b, 0) / 3) / 10;
  return {
    recipe: rec({ form: "cloud", x: "Slope", y: ["Time to drain"], centre: "mean", names: { row: "pour", rows: "pours", Slope: "Slope", "Time to drain": "Time to drain" }, title: "A slope of 15 degrees drained the tray in {F1}", mark: "F1",
      facts: Array.from({ length: 6 }, (_, j) => ({ id: j === 3 ? "F1" : `F${j + 10}`, kind: "mean", table: "T1", cols: ["Time to drain", "Slope"], where: `Slope = ${j * 5}`, value: mean(j), text: `${mean(j).toFixed(1)} s`, from: "all" })) }),
    data: { rows: v.length, cols: [{ name: "Slope", type: "number", unit: "degrees", dp: 0, v: x }, { name: "Time to drain", type: "number", unit: "s", dp: 1, v }] },
  } as any;
};
for (const w of [320, 720]) {
  const l = layout(pours(), w, { id: "b" }), bars = drawn(l).flatMap((q) => (q.kind === "line" && /gx-mid/.test(q.cls) ? [...q.d.matchAll(/M(-?[\\d.]+) (-?[\\d.]+)h([\\d.]+)/g)].map((m) => m.slice(1).map(Number) as [number, number, number]) : []));
  is(`three pours a slope, ${w} wide: a bar at each average`, bars.length === 6, bars);
  is(`three pours a slope, ${w} wide: none lies under its bar`, hidden(l, /gx-mid/) === 0, hidden(l, /gx-mid/));
  is(`three pours a slope, ${w} wide: each bar reaches out past them on both sides`, bars.every(([x, , wide]) => { const own = l.hits.x.filter((q) => Math.abs(q - x - wide / 2) < 14); return own.length === 3 && x < Math.min(...own) - 2 && x + wide > Math.max(...own) + 2; }), bars.map(([x, , wide]) => [x, x + wide, l.hits.x.filter((q) => Math.abs(q - x - wide / 2) < 14)]));
}

/* ---- names whole ---- */
for (const w of [300, 320, 380, 720]) {
  const l = layout(planks(5, 3, LIMIT), w, { id: "n" }), words = drawn(l).flatMap((q) => (q.kind === "word" ? [q.text] : [])).join(" ");
  is(`the line's name stands on the picture, ${w} wide`, /Load the shelf has to hold 55 kg/.test(words) && !l.said.some((t) => /upright line/.test(t)), { words, said: l.said });
}

/* ---- marks taller than a dot ---- */
const slanted = readLook((n) => ({ "--g-dot": "3.2px", "--g-soft-shape": "slash", "--g-strong-shape": "slash" })[n as "--g-dot"] ?? undefined);
{
  const n = 14, people: Checked = { recipe: rec({ form: "marks", small: "pair", y: ["Left hand", "Right hand"], by: "Climber", names: { row: "climber", rows: "climbers", Climber: "Climber", "Left hand": "Left hand", "Right hand": "Right hand" } }),
    data: { rows: n, cols: [{ name: "Climber", type: "group", levels: Array.from({ length: n }, (_, i) => `Climber ${i + 1}`), v: Array.from({ length: n }, (_, i) => i) }, { name: "Left hand", type: "number", dp: 0, unit: "kg", v: Array.from({ length: n }, (_, i) => 30 + ((i * 7) % 12)) }, { name: "Right hand", type: "number", dp: 0, unit: "kg", v: Array.from({ length: n }, (_, i) => 30 + ((i * 7) % 12) + (i % 3)) }] } } as any;
  for (const [w, h] of [[520, 260], [520, undefined], [720, undefined]] as const) {
    const l = layout(people, w, { height: h, look: slanted, id: "g" }), ys = [...new Set(l.hits.y.map((y) => Math.round(y * 10) / 10))].sort((a, b) => a - b), pitch = Math.min(...ys.slice(1).map((y, i) => y - ys[i]!));
    const strokes = [...l.svg.matchAll(/<path id="[^"]+" d="([^"]*)"/g)].flatMap((m) => [...m[1]!.matchAll(/M-?[\\d.]+ (-?[\\d.]+)l-?[\\d.]+[ -](-?[\\d.]+)/g)].map((q) => Math.abs(Number(q[2]))));
    is(`slanted marks in rows ${Math.round(pitch)} apart (${w} by ${h ?? "its own height"}): none reaches into the next row`, strokes.length > 0 && Math.max(...strokes) < pitch, { pitch, tallest: Math.max(...strokes) });
  }
}
end();
'''
assert s.rstrip().endswith('end();'); s=s.rstrip()[:-len('end();')].rstrip()+'\n'+new
open(p,'w',encoding='utf-8').write(s)
