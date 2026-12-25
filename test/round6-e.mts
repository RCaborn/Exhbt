/**
 * What the last fresh reader found in the drawings of round six, each settled as a rule and held to what a reader sees.
 * Every project here is made up for this file. Each rule has cases that must change and cases that must not.
 */
import { end, is as check } from "./ok";
import type { Checked } from "../draw";
import { figure } from "../draw/figure";
import { guess, type Measure } from "../draw/text";
import { linesOf, wordsOf, type Word } from "./clear";
import { dice, fact, group, num, order, recipe, rows, says } from "./made";

const is = (what: string, good: boolean, got?: unknown) => check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 900));
type Seg = readonly [number, number, number, number]; const PHONES = [320, 340, 390] as const, r0 = Math.round;
/** Letters as the server takes them to be, and a little narrower, as they are on the page. */
const letters = (k = 1): Measure => (t, s, f) => guess(1)(t, s, f) * k;
const plain = (t: string) => t.replace(/\u00a0/g, " ").replace(/\u2019/g, "'").toLowerCase();
/** The level line of a limit, drawn whole or as a run of short pieces. */
const levelOf = (svg: string) => linesOf(svg).filter((q) => /gx-guide\b/.test(q.cls)).map((q) => q.at.filter((s) => Math.abs(s[1] - s[3]) < 0.6)).filter((f) => f.length).map((f): Seg => [Math.min(...f.map((s) => Math.min(s[0], s[2]))), f[0]![1], Math.max(...f.map((s) => Math.max(s[0], s[2]))), f[0]![1]]).filter((s) => s[2] - s[0] > 60).at(-1);
/** How far a point is from some words. */
const away = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));

type D = ReturnType<typeof figure>["drawings"][number]; const kept = new WeakMap<Checked, Map<string, D>>();
/** One drawing of a page, with letters of a certain width. Kept, for the sections that look at the same one. */
function draw(g: Checked, w: number, k: number): D { const of = kept.get(g) ?? new Map<string, D>(), key = `${w} ${k}`, d = of.get(key) ?? figure(g, [w], { measure: letters(k) }).drawings[0]!; kept.set(g, of.set(key, d)); return d; }
/** Where a limit's name stands at one size: at its line or off it with a pointer, how far from the nearest dot and the nearest other level line, and how close other words come on a row of its own. */
function named(g: Checked, w: number, k = 1) {
  const m = letters(k), d = draw(g, w, k), name = plain(g.recipe.guide!.name!), val = g.recipe.stated.find((f) => f.id === g.recipe.guide!.at)!.text.replace(/\u00a0/g, " "), own = levelOf(d.svg), T = wordsOf(d.svg, m).filter((q) => !/gx-tk/.test(q.cls)); let mine: Word[] = [];
  T.forEach((_, i) => { for (let n = 1; n <= 5 && !mine.length; n++) { const t = plain(T.slice(i, i + n).map((q) => q.t).join(" ")); if (t.startsWith(name) && t.includes(val.toLowerCase())) mine = T.slice(i, i + n); } }); if (!own || !mine.length) return { at: "off the picture" as const, say: `${w}: off the picture` };
  const x = Math.min(...mine.map((q) => q.x)), y = Math.min(...mine.map((q) => q.y)), b = { x, y, w: Math.max(...mine.map((q) => q.x + q.w)) - x, h: Math.max(...mine.map((q) => q.y + q.h)) - y }, line = own[1], near = (px: number, py: number) => away(b, px, py) < 9;
  const lead = linesOf(d.svg).filter((q) => /gx-lead\b/.test(q.cls)).flatMap((q) => q.at).map((s): Seg => (near(s[0], s[1]) ? s : [s[2], s[3], s[0], s[1]])).find((s) => near(s[0], s[1]) && Math.abs(s[3] - line) < 5), dots = d.hits.x.map((q, i) => [q, d.hits.y[i]!] as const);
  const dot = Math.min(...dots.map(([p, q]) => away(b, p, q))), rule = Math.min(99, ...linesOf(d.svg).filter((q) => /gx-(?:grid|axis)\b/.test(q.cls)).flatMap((q) => q.at).filter((s) => Math.abs(s[1] - s[3]) < 0.6 && Math.abs(s[1] - line) > 1 && Math.min(s[0], s[2]) < b.x + b.w && Math.max(s[0], s[2]) > b.x).map((s) => Math.max(b.y - s[1], s[1] - b.y - b.h, 0)));
  const row = Math.min(99, ...mine.flatMap((q) => T.filter((o) => !mine.includes(o) && Math.min(q.y + q.h, o.y + o.h) - Math.max(q.y, o.y) > Math.min(q.h, o.h) * 0.3).map((o) => Math.max(o.x - q.x - q.w, q.x - o.x - o.w)))), alone = lead ? Math.min(...dots.map(([p, q]) => Math.hypot(p - lead[2], q - lead[3]))) : 99, at = lead ? "pointer" as const : "line" as const;
  return { at, b, dot, rule, row, alone, lean: lead ? Math.abs(lead[0] - lead[2]) : 0, away: Math.max(line - b.y - b.h, b.y - line), say: `${w}: ${at}, ${r0(dot)} from a dot, ${r0(rule)} from a grid line, ${r0(row)} along its row${lead ? `, the pointer leans ${r0(Math.abs(lead[0] - lead[2]))} and ends ${r0(alone)} from a dot` : ""}` };
}
type Named = ReturnType<typeof named>; const tell = (l: readonly { id: string; q: Named }[]) => [l.length, l.slice(0, 8).map((p) => `${p.id} at ${p.q.say}`)];

/** Twelve weeks of late buses, six before a new timetable and six after it, with a ceiling between the two averages. */
const buses = (limit: string, late: readonly number[]): Checked => {
  const D = rows(num("Late", [...late], 1), order("Week", late.map((_, i) => i + 1)));
  return { recipe: recipe({ form: "time", x: "Week", y: ["Late"], centre: "mean", title: "Fewer buses ran late under the new timetable", mark: "F2", steps: ["F1", "F2"], note: "The new timetable ran by day only", noteOn: "Week >= 7", guide: { kind: "level", at: "S1", axis: "y", name: limit }, stated: [says("S1", "6.5", 6.5)], names: { Late: "Late buses in every 1,000", Week: "Week", row: "week", F1: "Old timetable", F2: "New timetable" }, facts: [fact(D, "F1", "mean", "Late", "Week <= 6", { dp: 1 }), fact(D, "F2", "mean", "Late", "Week >= 7", { dp: 1 })] }), data: D };
};
const bent = new Map<number, { g: Checked; mid: number[]; limit: number; dp: number }>();
const bends = (i: number) => bent.get(i) ?? (bent.set(i, bendsOf(i)), bent.get(i)!);
/** Four to nine blocks of rising weight and how far a frame bent under each, copied from a report's table so that every number is printed, with a limit somewhere among them. */
function bendsOf(i: number): { g: Checked; mid: number[]; limit: number; dp: number } {
  const D = dice(i * 7919 + 11), n = D.int(4, 9), shape = D.pick(["fall", "rise", "hump", "dip", "line", "flat"]), top = D.pick([1, 8, 40, 900]), dp = top < 5 ? 2 : top < 100 ? 1 : 0, u = D.pick(["mm", "\u00b0C", "%", "", "minutes"]);
  const mid = Array.from({ length: n }, (_, k) => { const t = k / (n - 1), j = D.bell() * 0.05; return Number((top * (j + (shape === "fall" ? 0.3 + 0.7 * Math.exp(-3.2 * t) : shape === "rise" ? 1 - 0.7 * Math.exp(-3.2 * t) : shape === "hump" ? 0.35 + 0.6 * Math.sin(Math.PI * t) : shape === "dip" ? 0.95 - 0.6 * Math.sin(Math.PI * t) : shape === "flat" ? 0.6 + 0.09 * D.bell() : 0.3 + 0.6 * t))).toFixed(dp)); });
  const sorted = [...mid].sort((a, b) => a - b), j = D.int(1, n - 1), limit = Number(((sorted[j - 1]! + sorted[j]!) / 2).toFixed(dp)), first = Math.max(0, mid.findIndex((v, k) => k && (v < limit) !== (mid[0]! < limit))), names = mid.map((_, k) => `${k * 20} g`), data = rows({ name: "Block", type: "order", levels: names, v: names.map((_, k) => k), at: names.map((_, k) => k * 20), unit: "g" } as Parameters<typeof rows>[0], num("Bend", mid, dp, u || undefined));
  return { mid, limit, dp, g: { recipe: recipe({ form: "time", small: "run", from: { kind: "doc-table", file: "report.md", part: "table 1" }, x: "Block", y: ["Bend"], title: "A heavier block brought the bend past the limit", mark: "F1", guide: { kind: "level", at: "S1", axis: "y", name: D.pick(["Limit in the rules", "Safe limit", "Target", "Level the club promised in 2019", "Lowest pass mark for the frame", "Most the council allows"]) }, stated: [says("S1", `${limit.toFixed(dp)}${u ? `${u === "%" ? "" : " "}${u}` : ""}`, limit, u || undefined)], facts: [fact(data, "F1", "value", "Bend", `Block = ${names[first]}`, { dp })], names: { row: "block", Block: "Weight of the block", Bend: "Bend of the frame" } }), data } };
}

/** Sixty such frames at four widths, with letters as wide as they are on the page. */
const FRAMES = Array.from({ length: 60 }, (_, k) => k + 1).flatMap((i) => [...PHONES, 720].map((w) => ({ i, w }))), PAGE = 0.98;

/* ================ 1. a limit's name that can't sit at its line is still read as that line's name ================ */
{
  const LIMS = ["Most the council allows 6.5", "Council\u2019s late-bus ceiling 6.5", "Limit in the rules 6.5", "Level the club promised in 2019, 6.5", "Trust ceiling 6.5"], pages: { id: string; q: Named }[] = [];
  for (let i = 1; i <= 24; i++) { const D = dice(i * 4409 + 3), limit = D.pick(LIMS), g = buses(limit, Array.from({ length: 12 }, (_, k) => Math.max(0.4, Math.round((k < 6 ? 8.8 : 5) * 10 + D.bell() * 26) / 10))); for (const w of PHONES) pages.push({ id: `buses ${i}`, q: named(g, w) }); }
  const led = pages.filter(({ q }) => q.at === "pointer"), bad = (f: (q: Extract<Named, { b: unknown }>) => boolean) => led.filter(({ q }) => "b" in q && f(q));
  is("1: some of these names do need a pointer", led.length >= 20, tell(led));
  is("1 must: the pointer stands upright, which can only be followed one way", !bad((q) => q.lean > 3).length, tell(bad((q) => q.lean > 3)));
  is("1 must: the words are clear of every dot, where their number would be taken for that dot\u2019s, on all but one of the 24", new Set(bad((q) => q.dot < 20).map((p) => p.id)).size <= 1, tell(bad((q) => q.dot < 20)));
  is("1 must: and of every line of the grid, whose name they would seem to be", bad((q) => q.rule < 10).length <= 1, tell(bad((q) => q.rule < 10)));
  is("1 must: the pointer ends where no dot stands", !bad((q) => q.alone < 14).length, tell(bad((q) => q.alone < 14)));
  is("1 must not: a name that leaves the picture", !pages.some(({ q }) => q.at === "off the picture"), tell(pages.filter(({ q }) => q.at === "off the picture")));
  // The words of an average stand over the only free part of the line. From under it the pointer meets nothing else.
  const under = buses("Council\u2019s late-bus ceiling 6.5", [11.9, 9.1, 9.6, 9.2, 9.1, 5.2, 6.3, 1.3, 3.1, 3.6, 2.7, 5.2]);
  for (const w of [320, 340] as const) { const q = named(under, w); is(`1 must: with other words over the free part of its line, the name hangs under it, ${w} wide`, q.at === "pointer" && q.lean <= 3 && q.alone >= 14 && q.dot >= 20, q.say); }
  // Where every number of a line is printed, a pointer could end at a point of that line.
  const lines = FRAMES.filter(({ w }) => w < 500).map(({ i, w }) => ({ id: `frame ${i}`, q: named(bends(i).g, w, PAGE) })), ends = lines.filter(({ q }) => q.at === "pointer" && q.alone < 12); is("1 must: among printed numbers too, no pointer ends at a point of the line", !ends.length, tell(ends));
}
end();
