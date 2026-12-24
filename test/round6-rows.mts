/**
 * Rows and every reading, held to what a reader sees: who is dark, which numbers are printed, what stands beside what.
 * Every project here is made up for this file. Each rule has cases that must change and cases that must not.
 */
import { end, is as check } from "./ok";
import { graphOf, planOf } from "../graph5";
import { layout, type Checked } from "../draw";
import { countWords, figure } from "../draw/figure";
import { fill } from "../draw/text";

const is = (what: string, good: boolean, got?: unknown) => check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 700));
const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
const answer = (a: any) => ({ kind: "dots", rowIs: "", rowsAre: "", across: [], acrossName: "", strong: [], limit: { value: "", name: "", on: "" }, note: { text: "", on: "", at: "" }, tested: "", file: none, ...a });
const graph = async (files: any[], a: any) => { const { paper } = await planOf(files); return graphOf(paper.m, paper, answer(a)); };

/* ---- what is on a picture ---- */
const SIZES = [340, 720] as const;
const drawn = (g: Checked, w: number) => layout(g, w);
const clean = (t: string) => t.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&rsquo;/g, "\u2019").replace(/\s+/g, " ").trim();
/** The words drawn, each with its size, without the numbers of a scale. */
const words = (g: Checked, w: number) => [...drawn(g, w).svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].filter((m) => !/gx-tk/.test(m[1]!)).map((m) => ({ text: clean(m[2]!), size: Math.max(0, ...[...m[0].matchAll(/font-size[:=]"?\s*([\d.]+)/g)].map((q) => Number(q[1]))) }));
const seen = (g: Checked, w: number) => words(g, w).map((q) => q.text).join(" | ");
const title = (g?: Checked) => (g ? fill(g.recipe.title, g.recipe) : "");
/** The names a press gives the dark marks, and the light ones. */
const who = (g: Checked, w: number, shade: "strong" | "soft") => { const h = drawn(g, w).hits; return [...new Set(h.shade.flatMap((s, k) => (s === shade ? [h.read(k).rows.map((r) => r.text).join(", ") || h.read(k).title] : [])))]; };
const dark = (g: Checked, w: number) => who(g, w, "strong"), light = (g: Checked, w: number) => who(g, w, "soft");
const both = (what: string, good: (w: number) => boolean, got: (w: number) => unknown) => { for (const w of SIZES) is(`${what}, ${w} wide`, good(w), got(w)); };

/* ---- a recipe by hand, for a drawing on its own ---- */
const rec = (over: any) => ({ v: 1, table: "T1", names: { row: "thing" }, title: "", minis: [], facts: [], stated: [], from: { kind: "csv", file: "made.csv" }, origin: "ai", misses: [], ...over });
const lev = (name: string, levels: string[], v: number[] = levels.map((_, i) => i)) => ({ name, type: "group", levels, v });
const num = (name: string, v: number[], more: any = {}) => ({ name, type: "number", dp: 0, v, ...more });
const made = (recipe: any, ...cols: any[]): Checked => ({ recipe: rec({ ...recipe, names: { row: "thing", ...Object.fromEntries(cols.map((c) => [c.name, c.name])), ...recipe.names } }), data: { rows: cols[0].v.length, cols } }) as any;

/* ================ 1. nothing is picked out unless the finding is about it ================ */
{
  const parks = lev("Park", ["Beeches", "Cooper Field", "Dell", "Eastgate", "Fen Side"]), bins = [num("Overflowing", [40, 71, 55, 38, 62]), num("Bins checked", [120, 130, 110, 140, 125])], shares = (over: any) => made({ form: "shares", x: "Park", y: ["Overflowing", "Bins checked"], title: "Overflowing bins are common in every park", ...over }, parks, ...bins);
  both("five parks and nobody named: none of them is dark", (w) => !dark(shares({}), w).length, (w) => dark(shares({}), w));
  both("the title calls one park by its name: that one is dark", (w) => dark(shares({ title: "Bins overflowed most often in Cooper Field" }), w).join() === "Cooper Field", (w) => dark(shares({ title: "Bins overflowed most often in Cooper Field" }), w));
  both("the plan's own row stays dark", (w) => dark(shares({ strong: "Dell" }), w).join() === "Dell", (w) => dark(shares({ strong: "Dell" }), w));
  both("the plan's two rows stay dark", (w) => dark(shares({ strongs: ["Dell", "Eastgate"] }), w).sort().join() === "Dell,Eastgate", (w) => dark(shares({ strongs: ["Dell", "Eastgate"] }), w));
  both("the marked share's row stays dark", (w) => dark(shares({ mark: "F1", facts: [{ id: "F1", kind: "share", table: "T1", cols: ["Overflowing", "Park"], where: "Park = Beeches", value: 33.3, text: "33%", of: 120, from: "all" }] }), w).join() === "Beeches", (w) => dark(shares({ mark: "F1", facts: [{ id: "F1", kind: "share", table: "T1", cols: ["Overflowing", "Park"], where: "Park = Beeches", value: 33.3, text: "33%", of: 120, from: "all" }] }), w));
  both("nobody is dark where the plan says nobody is", (w) => !dark(shares({ strong: "" }), w).length, (w) => dark(shares({ strong: "" }), w));

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"], late = made({ form: "shares", x: "Month", y: ["Late", "Parcels"], title: "One parcel in six arrived late" }, lev("Month", months), num("Late", [21, 19, 24, 17, 20, 22, 18, 23, 19, 25]), num("Parcels", [130, 122, 141, 118, 127, 133, 121, 138, 119, 144]));
  both("ten months: the last of them isn't dark for being last", (w) => !dark(late, w).length, (w) => dark(late, w));

  const fed = made({ form: "shares", x: "Feeder", y: ["Emptied"], title: "Birds emptied most feeders by noon" }, lev("Feeder", ["Seed", "Suet", "Nut"], [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2]), lev("Emptied", ["No", "Yes"], [1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 0]));
  const full = (g: Checked, w: number) => { const h = drawn(g, w).hits; return h.shade.filter((s) => s === "strong").length; };
  both("three feeders drawn dot by dot: no dot is dark", (w) => full(fed, w) === 0, (w) => full(fed, w));

  const few = (over: any) => made({ form: "few", y: ["S1", "S2", "S3"], title: "Three stalls sold cakes", stated: [["S1", 12], ["S2", 19], ["S3", 15]].map(([id, v]) => ({ id, text: String(v), value: v, quote: "" })), names: { S1: "Top stall", S2: "Gate stall", S3: "Hall stall", what: "Cakes sold" }, ...over }, num("n", [0])), hotFew = (g: Checked, w: number) => { const h = drawn(g, w).hits; return h.shade.flatMap((s, k) => (s === "strong" ? [h.read(k).rows[0]!.text] : [])); };
  both("three stated numbers and nobody named: none of them is dark", (w) => !hotFew(few({}), w).length, (w) => hotFew(few({}), w));
  both("the stated number the title is about is dark", (w) => hotFew(few({ title: "The gate stall sold the most cakes" }), w).join() === "Gate stall", (w) => hotFew(few({ title: "The gate stall sold the most cakes" }), w));
  both("the marked number stays dark", (w) => hotFew(few({ mark: "S1" }), w).join() === "Top stall", (w) => hotFew(few({ mark: "S1" }), w));

  const some = (n: number, at: number, k: number) => Array.from({ length: n }, (_, i) => Math.round(at + 14 * Math.sin(i * 1.7 + k) + 9 * Math.cos(i * 0.6 * (k + 1)))), kinds = (n: number, sets: number) => Array.from({ length: n * sets }, (_, i) => Math.floor(i / n));
  const spread = (names: string[], over: any = {}) => made({ form: "spreads", y: ["Wait"], by: "Clinic", title: "Waits differ between the clinics", ...over }, lev("Clinic", names, kinds(60, names.length)), num("Wait", names.flatMap((_, k) => some(60, 60 + 25 * k, k)), { unit: "min" })), darkSets = (g: Checked, w: number) => { const h = drawn(g, w).hits; return [...new Set(h.shade.flatMap((s, k) => (s === "strong" ? [h.read(k).rows.at(-1)!.text] : [])))]; };
  both("three spreads and nobody named: none is dark", (w) => !darkSets(spread(["Ash", "Birch", "Cedar"]), w).length, (w) => darkSets(spread(["Ash", "Birch", "Cedar"]), w));
  both("three spreads: the one the title names is dark", (w) => darkSets(spread(["Ash", "Birch", "Cedar"], { title: "Birch keeps people waiting longer" }), w).join() === "Birch", (w) => darkSets(spread(["Ash", "Birch", "Cedar"], { title: "Birch keeps people waiting longer" }), w));
  both("two spreads keep their two shades, the later one dark", (w) => darkSets(spread(["Old booking", "New booking"]), w).join() === "New booking", (w) => darkSets(spread(["Old booking", "New booking"]), w));

  const dots = (names: string[], over: any = {}) => made({ form: "cloud", x: "Depth", y: ["Light"], by: "Lake", title: "Light falls with depth", ...over }, lev("Lake", names, kinds(14, names.length)), num("Depth", names.flatMap(() => Array.from({ length: 14 }, (_, i) => i + 1))), num("Light", names.flatMap((_, k) => Array.from({ length: 14 }, (_, i) => 90 - 5 * i - 6 * k + (i % 3)))));
  const darkCloud = (g: Checked, w: number) => { const h = drawn(g, w).hits; return [...new Set(h.shade.flatMap((s, k) => (s === "strong" ? h.read(k).rows.flatMap((r) => (r.shade ? [r.text] : [])) : [])))]; };
  both("three lakes in one cloud and nobody named: none is dark", (w) => !darkCloud(dots(["Upper", "Middle", "Lower"]), w).length, (w) => darkCloud(dots(["Upper", "Middle", "Lower"]), w));
  both("two lakes keep their two shades, the later one dark", (w) => darkCloud(dots(["Upper", "Lower"]), w).join() === "Lower", (w) => darkCloud(dots(["Upper", "Lower"]), w));

  const year = made({ form: "shares", x: "School", y: ["Walk", "Pupils"], by: "Year", title: "More pupils walk to school than a year ago" }, lev("School", ["Hilltop", "Marsh Lane", "St Bride"], [0, 0, 1, 1, 2, 2]), lev("Year", ["2023", "2024"], [0, 1, 0, 1, 0, 1]), num("Walk", [80, 110, 64, 90, 71, 98]), num("Pupils", [240, 246, 210, 214, 230, 228]));
  both("two years in each row keep their two shades with a key", (w) => { const h = drawn(year, w).hits; return h.shade.filter((s) => s === "strong").length === 3 && /2023/.test(seen(year, w)) && /2024/.test(seen(year, w)); }, (w) => seen(year, w));
}
{
  // Three printers, forty jobs each, and the finding is about the first of them.
  const jobs = (k: number) => Array.from({ length: 40 }, (_, i) => 20 + 7 * k + ((i * 13 + 5 * k) % 29) + (i % 9 === 0 ? 25 + 6 * k : 0)), sets = ["Foyer", "Library", "Studio"], at = sets.map((_, k) => jobs(k)), sorted = at.map((v) => [...v].sort((a, b) => a - b)), pc = (v: number[], p: number) => { const z = (v.length - 1) * p, l = Math.floor(z); return l + 1 < v.length ? v[l]! + (z - l) * (v[l + 1]! - v[l]!) : v[l]!; }, say = (v: number) => v.toFixed(1);
  const csv = file("print_jobs.csv", ["printer,wait_s", ...sets.flatMap((n, k) => at[k]!.map((v) => `${n},${v}`))].join("\n")), report = file("report.md", `# Which printer keeps people waiting?\n\nI timed forty jobs on each of three printers, in seconds.\n\n| Printer | Median wait (s) | 95th percentile wait (s) |\n|---|---|---|\n${sets.map((n, k) => `| ${n} | ${say(pc(sorted[k]!, 0.5))} | ${say(pc(sorted[k]!, 0.95))} |`).join("\n")}\n\nThe foyer printer kept people waiting least.\n`);
  const ask = (strong: string[], t: string) => ({ rowIs: "printer", rowsAre: "printers", measure: "Wait, s", across: ["Median", "95th percentile"], rows: sets.map((n, k) => ({ name: n, values: [say(pc(sorted[k]!, 0.5)), say(pc(sorted[k]!, 0.95))] })), strong, title: t });
  const darkSets = (g: Checked, w: number) => { const h = drawn(g, w).hits; return [...new Set(h.shade.flatMap((s, k) => (s === "strong" ? [h.read(k).rows.at(-1)!.text] : [])))]; };
  const a = await graph([report, csv], ask(["Foyer"], "The foyer printer kept people waiting least")), b = await graph([report, csv], ask([], "Jobs waited longer on some printers than on others"));
  is("three printers: the spreads are drawn", a.every?.recipe.form === "spreads" && b.every?.recipe.form === "spreads", [a.every?.recipe.form, b.every?.recipe.form, a.misses]);
  if (a.every && b.every) { both("the printer the plan picks out is the dark one", (w) => darkSets(a.every!, w).join() === "Foyer", (w) => darkSets(a.every!, w)); both("and with none picked out none is dark", (w) => !darkSets(b.every!, w).length, (w) => darkSets(b.every!, w)); }
}
{
  // Rows that are each a part of the file: one of them holds every visit. With none picked out, that is the one drawn.
  const n = 60, visits = Array.from({ length: n }, (_, i) => ({ form: i % 2 ? "new" : "old", child: i % 5 === 0 ? "yes" : "no", min: 18 + ((i * 7) % 11) + (i % 2 ? 0 : 4) + (i % 5 === 0 ? 9 : 0) })), mean = (f: string, all: boolean) => { const v = visits.filter((q) => q.form === f && (all || q.child === "no")).map((q) => q.min); return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2); };
  const csv = file("visits.csv", ["visit,form,with_child,minutes", ...visits.map((q, i) => `${i + 1},${q.form},${q.child},${q.min}`)].join("\n")), report = file("report.md", `# Does the new form make visits shorter?\n\nI timed ${n} visits to the desk, in minutes.\n\n| Visits counted | Old form | New form |\n|---|---|---|\n| All visits | ${mean("old", true)} | ${mean("new", true)} |\n| Without a child | ${mean("old", false)} | ${mean("new", false)} |\n\nVisits were shorter on the new form either way.\n`);
  const ask = (strong: string[]) => ({ kind: "pairs", rowIs: "visits counted", rowsAre: "visits counted", measure: "Mean minutes", across: ["Old form", "New form"], rows: [{ name: "All visits", values: [mean("old", true), mean("new", true)] }, { name: "Without a child", values: [mean("old", false), mean("new", false)] }], strong, title: "Visits were shorter on the new form either way" });
  const a = await graph([report, csv], ask([])), b = await graph([report, csv], ask(["Without a child"])), rows = (g?: Checked) => g?.data?.rows;
  is("nobody picked out: all sixty visits are drawn, and not the last row's own", rows(a.every) === n, [rows(a.every), a.misses]); is("the row the plan picks out is still the one drawn", rows(b.every) === visits.filter((q) => q.child === "no").length, [rows(b.every), b.misses]);
}
void figure; void countWords; void graph; void title; void light;
end();
