/**
 * Six things that were left, each held to what a reader sees: the finished title, the words on the picture, and the lines round it.
 * Every project here is made up for this file. Each rule has cases that must change and cases that must not.
 */
import { end, is as check } from "./ok";
import { graphOf, lookAt, planOf } from "../graph5";
import { layout, speak, type Checked } from "../draw";
import { countWords, figure } from "../draw/figure";
import { fill, guess } from "../draw/text";
import { readLook } from "../draw/look";

const is = (what: string, good: boolean, got?: unknown) => check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 700));
const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
const answer = (a: any) => ({ kind: "dots", rowIs: "", rowsAre: "", across: [], acrossName: "", strong: [], limit: { value: "", name: "", on: "" }, note: { text: "", on: "", at: "" }, tested: "", file: none, ...a });
const graph = async (files: any[], a: any) => { const { paper } = await planOf(files); return graphOf(paper.m, paper, answer(a)); };

/* ---- what is on a picture ---- */
const SIZES = [340, 720] as const;
const clean = (t: string) => t.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;|&rsquo;/g, "\u2019").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
type Word = { text: string; x: number; y: number; w: number; h: number; size: number; scale: boolean; quiet: boolean };
/** Every word drawn, with the room it takes. */
function words(g: Checked, w: number, o: any = {}): Word[] {
  const m = guess(readLook().wide), l = layout(g, w, o), get = (s: string, n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(s)?.[1] ?? "";
  return [...l.svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].map((q) => { const a = q[1]!, c = get(a, "class"), text = clean(q[2]!), size = Number(get(a, "font-size")), wide = m(text, size, /gx-f\b/.test(c) ? "f" : /gx-b\b/.test(c) ? "b" : "r"), x = Number(get(a, "x")), to = get(a, "text-anchor"); return { text, size, w: wide, h: size * 0.74, x: to === "end" ? x - wide : to === "middle" ? x - wide / 2 : x, y: Number(get(a, "y")) - size * 0.74, scale: /gx-tk/.test(c), quiet: /gx-mute/.test(c) }; });
}
const seen = (g: Checked, w: number, o: any = {}) => words(g, w, o).filter((q) => !q.scale).map((q) => q.text).join(" | ");
const title = (g?: Checked) => (g ? fill(g.recipe.title, g.recipe) : "");
/** Words that lie on each other or run past an edge. */
const clash = (g: Checked, w: number): string[] => { const l = words(g, w), h = layout(g, w).height; return [...l.flatMap((a, i) => l.slice(i + 1).flatMap((b) => (a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1 ? [`${a.text} on ${b.text}`] : []))), ...l.flatMap((a) => (a.x < -1.5 || a.x + a.w > w + 1.5 || a.y < -1.5 || a.y + a.h > h + 1.5 ? [`${a.text} runs out`] : []))]; };
const both = (what: string, good: (w: number) => boolean, got: (w: number) => unknown) => { for (const w of SIZES) is(`${what}, ${w} wide`, good(w), got(w)); };
/** The parts of a figure that are words round the picture: over it, under it, and behind the press. */
const part = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => clean(m[1]!)).filter(Boolean);
function page(g: Checked, o: any = {}) {
  const { html, drawings } = figure(g, SIZES, o), last = drawings[SIZES.length - 1]!, minis = drawings.slice(SIZES.length).filter((_, k) => k % 2 === 1);
  const over = part(html, /<p class="gx-each">([\s\S]*?)<\/p>/g).join(" "), under = part(html, /<figcaption[^>]*>([\s\S]*?)<details/g).join(" "), press = part(html, /<li>([\s\S]*?)<\/li>/g), tested = part(html, /<p data-tested>([\s\S]*?)<\/p>/g).join(" ");
  const head = clean(/<h3[\s\S]*?<\/h3>/.exec(html)?.[0] ?? ""), count = countWords(`${head} ${over} ${under} ${[last, ...minis].map((d) => d.svg).join(" ")} How the data was read`);
  return { html, head, over, under, tested, press, count, told: clean(/aria-label="([^"]*)"/.exec(html)?.[1] ?? ""), drawings };
}

/* ---- a recipe by hand, for a drawing on its own ---- */
const rec = (over: any) => ({ v: 1, table: "T1", names: { row: "thing" }, title: "", minis: [], facts: [], stated: [], from: { kind: "csv", file: "made.csv" }, origin: "ai", misses: [], ...over });
const lev = (name: string, levels: string[], v: number[] = levels.map((_, i) => i)) => ({ name, type: "group", levels, v });
const num = (name: string, v: (number | null)[], more: any = {}) => ({ name, type: "number", dp: 0, v, ...more });
const made = (recipe: any, ...cols: any[]): Checked => ({ recipe: rec({ ...recipe, names: { row: "thing", ...Object.fromEntries(cols.map((c) => [c.name, c.name])), ...recipe.names } }), data: { rows: cols[0].v.length, cols } }) as any;

/* ---- small projects, typed as a student types them ---- */
type Case = { title: string; measure: string; rowIs?: string; rowsAre?: string; strong?: string[]; note?: [string, string, string]; tested?: string; more?: string };
const rest = (o: Case) => ({ title: o.title, measure: o.measure, rowIs: o.rowIs ?? "place", rowsAre: o.rowsAre ?? `${o.rowIs ?? "place"}s`, strong: o.strong ?? [], tested: o.tested ?? "", ...(o.note ? { note: { text: o.note[0], on: o.note[1], at: o.note[2] } } : {}) });
const doc = (o: Case, table: string) => file("report.md", `# What I found\n\n${o.more ?? "I took every number myself and checked each one twice."}\n\n${table}\n\n${o.title}.${o.note ? ` ${o.note[0]}.` : ""}${o.tested ? ` ${o.tested}.` : ""}\n`);
const plain = (d: Awaited<ReturnType<typeof graph>>, what: string): Checked => { if (!d.plain) throw new Error(`no graph: ${what} ${JSON.stringify({ ...d, plain: undefined, every: undefined }).slice(0, 700)}`); return d.plain; };
/** Lines: a table with the steps down it and a column for each line. */
async function lines(o: Case & { across: string; steps: string[]; rows: Record<string, string> }): Promise<Checked> {
  const rows = Object.entries(o.rows).map(([name, v]) => ({ name, values: v.split(" ").map((x) => (x === "-" ? "" : x)) })), one = rows.length < 2, d = await graph([doc(o, `| ${o.across} | ${rows.map((r) => (one ? o.measure : r.name)).join(" | ")} |\n|${"---|".repeat(rows.length + 1)}\n${o.steps.map((t, j) => `| ${t} | ${rows.map((r) => r.values[j]).join(" | ")} |`).join("\n")}\n\nThe table gives ${o.measure} by ${o.across}, for each ${o.rowIs ?? "place"}.`)], { kind: "lines", across: o.steps, acrossName: o.across, rows, ...rest(o) }); return plain(d, o.title);
}
/** One number a row, or two. */
async function table(o: Case & { across?: [string, string]; rows: Record<string, string> }): Promise<Checked> {
  const rows = Object.entries(o.rows).map(([name, v]) => ({ name, values: v.split(" ").map((x) => (x === "-" ? "" : x)) })), heads = o.across ?? [o.measure], is1 = o.rowIs ?? "place", d = await graph([doc(o, `| ${is1.charAt(0).toUpperCase()}${is1.slice(1)} | ${heads.join(" | ")} |\n|${"---|".repeat(heads.length + 1)}\n${rows.map((r) => `| ${r.name} | ${r.values.join(" | ")} |`).join("\n")}\n\nThe table gives ${o.measure} for each ${is1}.`)], { kind: o.across ? "pairs" : "dots", across: o.across ?? [], rows, ...rest(o) }); return plain(d, o.title);
}
/** So many readings round a middle, spread evenly, whose average is the middle to the last figure. */
const round = (mid: number, spread: number, n: number, dp = 1) => Array.from({ length: n }, (_, i) => { const k = ((i * 7) % n) - (n - 1) / 2; return (mid + (k / ((n - 1) / 2)) * spread).toFixed(dp); });
/** Every reading in a file of its own, and the averages typed in the write-up. */
async function readings(o: Case & { heading: string; groups: Record<string, string[]>; averages: Record<string, string>; pairs?: boolean }) {
  const by = o.rowIs ?? "group", list = Object.entries(o.groups).flatMap(([g, v]) => v.map((x) => [g, x] as const)), csv = `no,${by},${o.heading}\n${list.map(([g, x], i) => `${i + 1},${g},${x}`).join("\n")}\n`;
  return graph([doc(o, `| ${by.charAt(0).toUpperCase()}${by.slice(1)} | ${o.measure} |\n|---|---|\n${Object.entries(o.averages).map(([g, v]) => `| ${g} | ${v} |`).join("\n")}`), file("readings.csv", csv)], { kind: "dots", rows: Object.entries(o.averages).map(([name, v]) => ({ name, values: [v] })), ...rest(o) });
}

/* ================ 1. a number the title works out stands on the picture ================ */
const DAYS = ["0", "1", "2", "4", "6", "7"];
{
  /** The words a picture has for it, once and nowhere on anything else. */
  const says = (what: string, g: Checked, t: string) => { both(`1 must: ${what}: ${t}`, (w) => seen(g, w).split(" | ").filter((q) => q === t).length === 1, (w) => `${title(g)} || ${seen(g, w)}`); both(`1 must: ${what}: on top of nothing`, (w) => !clash(g, w).length, (w) => clash(g, w)); both(`1 must: ${what}: small`, (w) => { const l = words(g, w), q = l.find((v) => v.text === t); return !q || q.size <= 15; }, (w) => seen(g, w)); const p = page(g); is(`1 must: ${what}: at most forty words`, p.count <= 40, `${p.count}: ${p.head} | ${p.over} | ${p.under}`); };
  const not = (what: string, g: Checked, re: RegExp) => both(`1 must not: ${what}`, (w) => !seen(g, w).split(" | ").some((q) => re.test(q)), (w) => `${title(g)} || ${seen(g, w)}`), WORKED = /\d(?:%| per cent)? (?:less|more|fewer)\b|\d(?:%| per cent) of \D?\d|\btimes \D?\d/;
  /** The number stands nearest the second of the two, never the first. */
  const beside = (what: string, g: Checked, t: string, second: string, first: string) => both(`1 must: ${what}: it stands by ${second}`, (w) => { const l = words(g, w), q = l.find((v) => v.text === t), at = (n: string) => l.filter((v) => !v.scale && v.text.startsWith(n)).map((v) => Math.hypot(Math.max(0, v.x - q!.x - q!.w, q!.x - v.x - v.w), Math.max(0, v.y - q!.y - q!.h, q!.y - v.y - v.h))), a = q ? Math.min(...at(second)) : Infinity, b = q ? Math.min(Infinity, ...at(first)) : 0; return a < 45 && a < b; }, (w) => words(g, w).map((v) => `${v.text} ${Math.round(v.x)},${Math.round(v.y)}`).join(" | "));

  const butt = { measure: "Water in the butt, cm", across: "Day", steps: DAYS, rowIs: "butt" };
  const fell = await lines({ ...butt, title: "The water butt lost 35% of its water in a dry week", rows: { Butt: "80 77 73 66 57 52" } }); says("a line that fell", fell, "35% less"); beside("a line that fell", fell, "35% less", "52", "80");
  const rose = await lines({ measure: "Height of the beans, cm", across: "Week", steps: ["1", "2", "3", "4", "5"], rowIs: "bean", title: "Beans under the lamp grew 140% in a month", rows: { Beans: "5.0 7.1 9.2 10.6 12.0" } }); says("a line that rose", rose, "140% more"); beside("a line that rose", rose, "140% more", "12.0", "5.0");
  const heaps = await lines({ measure: "Weight of the heap, kg", across: "Week", steps: ["0", "2", "4", "6"], rowIs: "heap", title: "The covered heap lost 30% of its weight", strong: ["Covered"], rows: { Covered: "20.0 18.1 15.8 14.0", Open: "20.0 16.4 13.1 11.0" } }); says("one line of two", heaps, "30% less"); beside("one line of two", heaps, "30% less", "14.0", "20.0");
  const wheel = await table({ measure: "Spin energy, J", rowIs: "wheel", title: "The heavy wheel handed on 82% of its spin", across: ["Put in", "Handed on"], strong: ["Heavy wheel"], rows: { "Heavy wheel": "6.50 5.33", "Light wheel": "4.10 2.62" } }); says("a row's two readings", wheel, "82% of 6.50"); beside("a row's two readings", wheel, "82% of 6.50", "5.33", "6.50");
  const cloth = await table({ measure: "Cloth wasted, m", rowIs: "blade", rowsAre: "blades", title: "Blunt blades wasted 24% more cloth", strong: ["Blunt"], rows: { Sharp: "25.0", Blunt: "31.0" } }); says("two rows", cloth, "24% more"); beside("two rows", cloth, "24% more", "31.0", "25.0");
  const pipes = await table({ measure: "Heat lost in an hour, kJ", rowIs: "pipe", title: "Lagged pipes lost 40 per cent less heat", strong: ["Lagged"], rows: { Bare: "150", Lagged: "90" } }); says("typed as per cent", pipes, "40 per cent less");
  const knots = await table({ measure: "Time to tie the knot, s", rowIs: "glove", title: "Thick gloves slowed the knot by 14 s", strong: ["Thick gloves"], rows: { "Bare hands": "36", "Thick gloves": "50" } }); says("a change in the measure's own unit", knots, "14 s more"); beside("a change in the measure's own unit", knots, "14 s more", "50", "36");
  const flow = await table({ measure: "Water carried, litres a minute", rowIs: "pipe", title: "The wide pipe carried 2.5 times as much water", strong: ["Wide pipe"], rows: { "Narrow pipe": "4.0", "Wide pipe": "10.0" } }); says("so many times", flow, "2.5 times 4.0");
  const oven = await table({ measure: "Gas used, kWh", rowIs: "oven", title: "The old oven burned 25% more gas", strong: ["Old oven"], rows: { "Old oven": "50", "New oven": "40" } }); says("the second of the two is the one the title is about, wherever it stands", oven, "25% more"); beside("the one the title is about", oven, "25% more", "50", "40");
  const three = await table({ measure: "Rainfall let through, mm", rowIs: "cover", title: "Felt let through 45% less rain", strong: ["Felt"], rows: { Bare: "40", Hessian: "31", Felt: "22" } }); says("one row of three says less than which", three, "45% less than 40");

  // Every reading: two averages drawn over their own readings, and two level lines through the days.
  const crews = await readings({ measure: "Mean crates packed in an hour", heading: "crates an hour", rowIs: "crew", title: "The night crew packed 12% more crates an hour", strong: ["Night"], groups: { Day: round(50, 9, 24), Night: round(56, 9, 26) }, averages: { Day: "50.0", Night: "56.0" } }); is("1: the crews have both pictures", !!crews.every && !!crews.plain && crews.every.recipe.form === "marks", { misses: crews.misses, every: crews.every?.recipe.form });
  if (crews.every) { says("two averages", crews.every, "12% more"); beside("two averages", crews.every, "12% more", "56.0", "50.0"); } if (crews.plain) says("the same two as rows", crews.plain, "12% more");
  const visits = [...round(50, 13, 27, 0), ...round(70, 15, 31, 0)], sign = await graph([file("report.md", `# The new sign\n\nI counted visits to the stall on 58 days. The sign went up on day 28.\n\n| Part of the count | Mean visits a day |\n|---|---|\n| Before the sign (days 1 to 27) | 50.0 |\n| With the sign (days 28 to 58) | 70.0 |\n\nVisits rose 40% once the sign went up.\n`), file("visits.csv", `day,visits\n${visits.map((v, i) => `${i + 1},${v}`).join("\n")}\n`)], { title: "Visits rose 40% once the sign went up", measure: "Mean visits a day", rowIs: "part of the count", rowsAre: "parts of the count", rows: [{ name: "Before the sign (days 1 to 27)", values: ["50.0"] }, { name: "With the sign (days 28 to 58)", values: ["70.0"] }] });
  is("1: the days are drawn in order, with two level lines", sign.every?.recipe.form === "time", { form: sign.every?.recipe.form, misses: sign.misses }); if (sign.every) { says("two level lines", sign.every, "40% more"); beside("two level lines", sign.every, "40% more", "70", "50"); }

  // Two measures over the same weeks are two lines that share their rows: the words stand by the line they are about, once.
  { const week = lev("Week", ["1", "2", "3", "4", "5", "6"]), old = num("Old boiler", [52, 49, 51, 48, 49, 50], { unit: "kWh" }), fresh = num("New boiler", [47, 46, 45, 43, 41, 40], { unit: "kWh" }), base = { form: "run", small: "run", x: "Week", y: ["Old boiler", "New boiler"], title: "The new boiler used 20% less gas than the old one by week six" };
    for (const strong of ["New boiler", "Old boiler"]) { const g = made({ ...base, strong }, week, old, fresh); says(`two measures, ${strong} picked out`, g, "20% less"); beside(`two measures, ${strong} picked out`, g, "20% less", "New boiler", "Old boiler"); } }
  // The page has room for forty words. This one goes before any other that would be in view without it.
  { const say = "we weighed every load twice on two sets of scales and wrote down the lower of each pair before anyone saw the other".split(" ").map((w) => w.replace("two", "both")), at = (n: number) => made({ form: "marks", small: "names", by: "Load", y: ["Coal"], strong: "Wet day", title: "Wet days took 25% more coal than dry ones", tested: n ? `${say.slice(0, n).join(" ")} here` : "" }, lev("Load", ["Dry day", "Wet day"]), num("Coal", [40, 50], { unit: "kg" }));
    const all = Array.from({ length: say.length + 1 }, (_, n) => ({ n, g: at(n), p: page(at(n)) })), has = (q: (typeof all)[number]) => q.p.drawings.slice(0, SIZES.length).every((d) => clean(d.svg.replace(/<\/text>/g, " | </text>")).includes("25% more")), whole = (q: (typeof all)[number]) => !q.n || q.p.tested.endsWith("here.");
    is("1 must: with words to spare the label is there", has(all[0]!), all[0]!.p.count); is("1 must not: never over forty words", all.every((q) => q.p.count <= 40), all.map((q) => q.p.count)); is("1 must not: where it would push another line out, it goes and the line stays", all.some((q) => q.n && !has(q) && whole(q) && q.p.count === 40), all.map((q) => `${q.n} ${q.p.count} ${has(q)} ${q.p.tested}`)); is("1 must not: a line is never lost to it", all.every((q) => q.p.tested === page(q.g, { sums: false }).tested), all.map((q) => `${q.n} ${q.p.count} ${has(q)} ${whole(q)}`)); }

  not("the title gives both numbers itself", await lines({ ...butt, title: "The water butt fell 35%, from 80 cm to 52 cm", rows: { Butt: "80 77 73 66 57 52" } }), WORKED);
  not("two pairs would fit", await table({ measure: "Gas used, kWh", rowIs: "kettle", title: "Lids cut the gas a kettle used by 25%", across: ["No lid", "With a lid"], rows: { Copper: "20.0 15.0", Steel: "40.0 30.0" } }), WORKED);
  not("nothing on the scale is no amount of it", await table({ measure: "Temperature in the shed, °C", rowIs: "shed", title: "The painted shed was 20% warmer", strong: ["Painted"], rows: { Bare: "15.0", Painted: "18.0" } }), WORKED);
  not("the scale is in per cent itself", await table({ measure: "Damp in the wall, %", rowIs: "wall", title: "The north wall was 20% damper", strong: ["North"], rows: { South: "15%", North: "18%" } }), WORKED);
  { const g = await lines({ ...butt, title: "The water butt lost 35% of its water in a dry week", note: ["35% down after the tap was left on", "Butt", "7"], rows: { Butt: "80 77 73 66 57 52" } }); both("1 must not: the note has it already: said once", (w) => (seen(g, w).match(/35%/g) ?? []).length === 1, (w) => seen(g, w)); }
  not("a share of people is no share of what is drawn", await lines({ ...butt, title: "Only 35% of pupils saw the water butt run low", rows: { Butt: "80 77 73 66 57 52" } }), WORKED);
  not("the per cent is what a row is called", await table({ measure: "Time to freeze, minutes", rowIs: "mix", rowsAre: "mixes", title: "The 20% sugar mix froze last", strong: ["20% sugar"], rows: { "10% sugar": "50", "20% sugar": "60" } }), WORKED);
  not("no two numbers come to it", await lines({ ...butt, title: "The water butt lost 50% of its water in a dry week", rows: { Butt: "80 77 73 66 57 52" } }), WORKED);
  not("a rise is never printed as a fall", await table({ measure: "Cloth wasted, m", rowIs: "blade", rowsAre: "blades", title: "Sharp blades wasted 24% more cloth", strong: ["Sharp"], rows: { Sharp: "25.0", Blunt: "31.0" } }), WORKED);
  not("a title with no number", await table({ measure: "Cloth wasted, m", rowIs: "blade", rowsAre: "blades", title: "Blunt blades wasted more cloth", strong: ["Blunt"], rows: { Sharp: "25.0", Blunt: "31.0" } }), WORKED);
  // Many rows, and a title about all of them: one that happens to have changed by as much isn't what it is about.
  not("a title about all of them, and a row that happens to fit", await table({ measure: "Lap time, s", rowIs: "runner", title: "Runners were 10% faster in spikes", across: ["Trainers", "Spikes"], rows: { Asha: "80.0 72.0", Ben: "91.0 85.2", Cato: "77.0 70.6", Dev: "84.0 77.1", Ede: "88.0 81.9", Fay: "79.0 75.4" } }), WORKED);
}

end();
