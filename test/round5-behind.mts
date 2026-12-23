import { above, asks, behind, hunt } from "../behind";
import { deep } from "../every";
import { readAll } from "../read-all";
import type { Copied } from "../plan";
import { end, is } from "./ok";
import { randomCopied, randomFile, rng, type Null } from "./round5-random";
import { WAYS, copy, csv, file, mean, type Row } from "./round5-ways";
/** The hunt for the readings behind a write-up's numbers: it finds the right ones in every way a file may be split, and luck doesn't pass for a match. FILES=200 runs the long version. */
const text = (s: string) => new TextEncoder().encode(s), files = Number(process.env.FILES ?? 45);

/* Each way of splitting a file, with numbers worked out from it the plain way. */
for (const [name, make] of Object.entries(WAYS)) for (const seed of [101, 404]) {
  const w = make(rng(seed)), b = behind(w.copied, await readAll(w.files)); is(`${name} (${seed}): found`, !!b && b.hit === b.of && b.stat === w.stat && b.y.some((y) => y.toLowerCase().includes(w.y.toLowerCase())), JSON.stringify(b && { ...b, made: undefined })?.slice(0, 300) ?? "nothing");
}

/* One number of six is a slip: found, not called a match, and asked about in plain words. */
{
  const w = WAYS["groups by columns"]!(rng(101)), m = await readAll(w.files), right = w.copied.rows[1]!.cells[0]!, slip: Copied = { ...w.copied, rows: w.copied.rows.map((r, i) => (i !== 1 ? r : { ...r, cells: [{ ...right, v: Number((right.v + 9).toFixed(1)), text: (right.v + 9).toFixed(1) }, r.cells[1]!] })) }, b = behind(slip, m);
  is("a slip: five of six come back", b?.hit === 5 && b.of === 6, JSON.stringify(b)); is("a slip: which one, and what the file gives", b?.miss?.row === 1 && b.miss.col === 0 && Math.abs(b.miss.v - right.v) < 0.051, JSON.stringify(b?.miss)); const q = b && asks(b, slip, m); is("a slip: asked in plain words", q === `Your write-up gives ${(right.v + 9).toFixed(1)} cm for Sand, Week 2, but pots.csv works out at ${right.text} cm. Which is right?`, q ?? "no question");
  const two: Copied = { ...slip, rows: slip.rows.map((r, i) => (i ? r : { ...r, cells: [{ ...r.cells[0]!, v: 3.3, text: "3.3" }, r.cells[1]!] })) }; is("two slips: nothing is said", !behind(two, m));
}
/* A number in brackets: a loss in a set of accounts, an aside in a sentence. The file says which, and nobody is asked. */
{
  const w = WAYS["groups by columns"]!(rng(101)), m = await readAll(w.files), aside: Copied = { ...w.copied, rows: w.copied.rows.map((r, i) => (i !== 1 ? r : { ...r, cells: [{ ...r.cells[0]!, v: -r.cells[0]!.v, text: `(${r.cells[0]!.text})` }, r.cells[1]!] })) }, b = behind(aside, m); is("brackets: an aside is put right", !!b && b.hit === b.of && !b.miss && b.above === true, JSON.stringify(b)); is("brackets: the number without them", !!b && above(aside).rows[1]!.cells[0]!.v === w.copied.rows[1]!.cells[0]!.v && !/\(/.test(above(aside).rows[1]!.cells[0]!.text) && deep(aside, b, m).every !== null);
  const r = rng(6), sites = ["Hove", "Lancing", "Shoreham"], lines = Array.from({ length: 48 }, (_, i) => `${i + 1},${sites[i % 3]},${((i % 3) * 4 - 6 + 2 * (r() - 0.5)).toFixed(2)}`), v = sites.map((s) => { const q = lines.filter((l) => l.includes(s)).map((l) => Number(l.split(",")[2])); return q.reduce((a, x) => a + x, 0) / q.length; }), c: Copied = { kind: "dots", measure: "Mean weekly profit", unit: "\u00a3", across: [], rows: sites.map((name, i) => ({ name, cells: [{ v: Number(v[i]!.toFixed(2)), dp: 2, text: v[i]! < 0 ? `(${(-v[i]!).toFixed(2)})` : v[i]!.toFixed(2) }] })), rowIs: "shop", rowsAre: "shops", strong: [], title: "Only Shoreham made money", from: { kind: "typed", file: "report.md" }, leftOut: [] }, z = behind(c, await readAll([{ name: "weeks.csv", bytes: text(`week,shop,profit (\u00a3)\n${lines.join("\n")}\n`) }]));
  is("brackets: a loss stays a loss", !!z && z.hit === 3 && !z.above, JSON.stringify(z));
}
/* A seedling of 0.3 mm on day 0 is that small. A reaction of 0.412 among hundreds of ms was typed in seconds. */
{
  const r = rng(52), G = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), D = [0, 7, 14, 21, 28], S = ["Oats", "Rye", "Maize"], rows: Row[] = S.flatMap((s, k) => D.flatMap((d) => Array.from({ length: 5 }, (_, i): Row => ({ tray: `${s[0]}${d}-${i}`, seed: s, day: d, "height mm": Math.max(0.1, 0.8 + d * (4 + k) + (d ? 4 : 0.4) * G()).toFixed(1) })))), of = (s: string, d: number) => mean(rows.filter((q) => q.seed === s && q.day === d).map((q) => Number(q["height mm"])));
  const c = copy({ kind: "lines", measure: "Mean height", unit: "mm", rows: S.map((s) => [s, D.map((d) => of(s, d))]), across: D.map((d) => `Day ${d}`), at: D, acrossName: "Day", rowIs: "seed", dp: 1 }), m = await readAll([file("trays.csv", csv(rows))]), b = behind(c, m); is("small first readings stay as they were typed", !!b && !b.miss && b.hit === 15 && !m.tables[0]!.notes.some((n) => /metres/.test(n)), `${JSON.stringify(b?.miss)} ${m.tables[0]!.notes.join(" ")}`);
  const taps: Row[] = Array.from({ length: 60 }, (_, i): Row => ({ person: `P${i + 1}`, hand: ["Left", "Right"][i % 2]!, "reaction ms": i === 20 || i === 41 ? (0.3 + 0.1 * r()).toFixed(3) : Math.round(370 + (i % 2 ? 0 : 25) + 40 * G()) })), z = await readAll([file("taps.csv", csv(taps))]); is("a time typed in seconds is still read as one", z.tables[0]!.notes.some((n) => /^2 values in "reaction ms" read as seconds/.test(n)), z.tables[0]!.notes.join(" "));
}
/* The same numbers over again are no readings. */
{
  const rows = [["Oak", "31.4"], ["Ash", "28.9"], ["Elm", "35.2"], ["Yew", "22.7"]], c: Copied = { kind: "dots", measure: "Mean girth", unit: "cm", across: [], rows: rows.map(([name, v]) => ({ name: name!, cells: [{ v: Number(v), dp: 1, text: v! }] })), rowIs: "tree", rowsAre: "trees", strong: [], title: "Elm grew widest", from: { kind: "typed", file: "report.md" }, leftOut: [] };
  is("one row a number is no match", !behind(c, await readAll([{ name: "means.csv", bytes: text(`tree,mean girth (cm)\n${rows.map((q) => q.join(",")).join("\n")}\n`) }])));
  is("the average written on every row is no match", !behind(c, await readAll([{ name: "all.csv", bytes: text(`tree,leaf,group mean girth (cm)\n${rows.flatMap(([n, v]) => [1, 2, 3, 4, 5].map((i) => `${n},${i},${v}`)).join("\n")}\n`) }])));
}
/* Files made up at random against numbers made up at random, in three ways each harder than the last. */
{
  const r = rng(2026), n: Record<Null, [number, number]> = { any: [0, 0], range: [0, 0], shuffled: [0, 0] }; let ms = 0;
  for (let f = 0; f < files; f++) { const m = await randomFile(r); for (const how of ["any", "range", "shuffled"] as Null[]) for (let k = 0; k < 16; k++) { const c = randomCopied(r, m.tables[0]!, how); if (!c) continue; const h = hunt(c, m); ms += h.ms; n[how][0]++; if (h.best) n[how][1]++; } }
  const say = (q: [number, number]) => `${q[1]} of ${q[0]} (${((1000 * q[1]) / q[0]).toFixed(1)} in 1,000)`;
  console.log(`   by luck: numbers from nowhere ${say(n.any)}; from the column's own range, under its own names ${say(n.range)}; the right names after the rows were dealt out again ${say(n.shuffled)}; ${(ms / (n.any[0] + n.range[0] + n.shuffled[0])).toFixed(0)} ms each`);
  is("numbers from nowhere: at most 1 in 1,000", n.any[1] <= Math.max(0, n.any[0] / 1000), say(n.any)); is("numbers from the column's own range: at most 1 in 1,000, or one", n.range[1] <= Math.max(1, n.range[0] / 1000), say(n.range)); is("the rows dealt out again: under 1 in 100", n.shuffled[1] <= n.shuffled[0] / 100, say(n.shuffled));
}
/* 5,000 rows and 12 columns, in processor time: other work on the machine doesn't count. */
{
  const r = rng(77), m = await randomFile(r, 5000, 12), t = m.tables[0]!, all: number[] = []; for (const how of ["any", "range", "shuffled"] as Null[]) for (let k = 0; k < 5; k++) { const c = randomCopied(r, t, how); if (!c) continue; hunt(c, m); const u = process.cpuUsage(); hunt(c, m); const v = process.cpuUsage(u); all.push((v.user + v.system) / 1000); }
  all.sort((a, b) => a - b); console.log(`   ${t.n} rows, ${t.cols.length} columns: median ${all[all.length >> 1]!.toFixed(0)} ms, slowest ${all[all.length - 1]!.toFixed(0)} ms`); is("5,000 rows in under 400 ms", all[all.length - 1]! < 400, all.map((q) => q.toFixed(0)).join(", "));
  const c = randomCopied(r, t, "any")!, h = hunt(c, m, 5); is("it stops when told to", h.ms < 120, `${h.ms}`);
}
end();
