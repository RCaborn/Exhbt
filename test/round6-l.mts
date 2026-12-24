/** Lines, once more: what a second reader found wrong with round six. Made-up projects of our own, on other subjects than theirs, read off the finished picture. */
import { end, is as check } from "./ok";
import { graphOf, planOf } from "../graph5";
import { layout, type Checked } from "../draw";
import { figure } from "../draw/figure";
import { fill } from "../draw/text";
import { holes } from "../draw/tells";

const is = (what: string, good: boolean, got?: unknown) => check(what, good, got === undefined ? "" : (typeof got === "string" ? got : JSON.stringify(got) ?? "").slice(0, 700));
const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };

/* ---------------- a small project, and its pictures as a reader sees them ---------------- */
type Case = { title: string; measure: string; steps: string[]; across?: string; rowIs?: string; rows: Record<string, string>; strong?: string[]; note?: [text: string, on: string, at: string]; tested?: string; limit?: any; more?: string;
  /** The steps the answer copied, by their places: the file has them all, so the second picture is a run. */ copied?: number[]; /** The table has a row for each line, and this in its corner. */ corner?: string; /** The answer has no name for the steps. */ unnamed?: boolean };
type Two = { plain: Checked; every?: Checked };
async function made(o: Case): Promise<Two> {
  const rowIs = o.rowIs ?? "place", rows = Object.entries(o.rows).map(([name, v]) => ({ name, values: v.split(" ").map((x) => (x === "-" ? "" : x)) })), head = o.across ?? "Week", bar = (n: number) => `|${"---|".repeat(n)}`;
  const table = o.corner !== undefined ? `| ${[o.corner, ...o.steps].join(" | ")} |\n${bar(o.steps.length + 1)}\n${rows.map((r) => `| ${[r.name, ...r.values].join(" | ")} |`).join("\n")}` : `| ${[head, ...rows.map((r) => (rows.length > 1 ? r.name : o.measure))].join(" | ")} |\n${bar(rows.length + 1)}\n${o.steps.map((t, j) => `| ${[t, ...rows.map((r) => r.values[j])].join(" | ")} |`).join("\n")}`;
  const doc = `# What I found\n\n${o.more ?? "I took every number myself and checked each one twice."}\n\n${table}\n\nThe table gives ${o.measure} by ${head}, for each ${rowIs}.\n\n${o.title}.${o.note ? ` ${o.note[0]}.` : ""}${o.tested ? ` ${o.tested}.` : ""}\n`;
  const { paper } = await planOf([file("report.md", doc)]), at = o.copied ?? o.steps.map((_, j) => j);
  const d = graphOf(paper.m, paper, { kind: "lines", rowIs, rowsAre: `${rowIs}s`, across: at.map((j) => o.steps[j]!), acrossName: o.unnamed ? "" : head, strong: o.strong ?? [], limit: o.limit ?? { value: "", name: "", on: "" }, note: o.note ? { text: o.note[0], on: o.note[1], at: o.note[2] } : { text: "", on: "", at: "" }, tested: o.tested ?? "", file: none, measure: o.measure, title: o.title, rows: rows.map((r) => ({ name: r.name, values: at.map((j) => r.values[j]!) })) });
  if (!d.plain) throw new Error(`no graph: ${o.title} ${JSON.stringify({ ...d, plain: undefined }).slice(0, 900)}`); if (o.copied && !d.every) throw new Error(`no second picture: ${o.title} ${JSON.stringify(d.misses).slice(0, 600)}`); return { plain: d.plain, ...(d.every ? { every: d.every } : {}) };
}
type Word = { t: string; x: number; y: number; z: number; bold: boolean; large: boolean; scale: boolean };
type Pic = { title: string; words: Word[]; lines: { shade: string; dashed: boolean; pts: [number, number][] }[]; dots: { shade: string; w: number; at: [number, number][] }[]; said: string[]; w: number; h: number; view: string; hits: ReturnType<typeof layout>["hits"]; html: string };
const undone = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
function seen(g: Checked, w: number): Pic {
  const l = layout(g, w), svg = l.svg, at = new Map([...svg.matchAll(/<path id="([^"]+)" d="([^"]+)"\/>/g)].map((m) => [m[1]!, [...m[2]!.matchAll(/M([-\d.]+) ([-\d.]+)h/g)].map((q): [number, number] => [Number(q[1]), Number(q[2])])])), attr = (s: string, n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(s)?.[1] ?? "";
  const words = [...svg.matchAll(/<text([^>]*)>([\s\S]*?)<\/text>/g)].map((m) => { const c = attr(m[1]!, "class"); return { t: undone(m[2]!), x: Number(attr(m[1]!, "x")), y: Number(attr(m[1]!, "y")), z: Number(attr(m[1]!, "font-size")), bold: /gx-[bf]\b/.test(c), large: /gx-f\b/.test(c), scale: /gx-tk/.test(c) }; });
  const lines = [...svg.matchAll(/<path class="([^"]*\bgx-s-(strong|soft|quiet)\b[^"]*)" d="([^"]+)"/g)].map((m) => ({ shade: m[2]!, dashed: /gx-gap/.test(m[1]!), pts: [...m[3]!.matchAll(/([-\d.]+) ([-\d.]+)/g)].map((q): [number, number] => [Number(q[1]), Number(q[2])]) }));
  const dots = [...svg.matchAll(/<use href="#([^"]+)" class="gx-m gx-dot gx-(strong|soft|quiet)[^"]*" style="--w:([\d.]+)px"/g)].map((m) => ({ shade: m[2]!, w: Number(m[3]), at: at.get(m[1]!) ?? [] })), html = figure(g, [w]).html;
  // What is in view: the drawing's words and the lines under it, without what waits behind the press.
  return { title: fill(g.recipe.title, g.recipe), words, lines, dots, said: l.said, w, h: l.height, hits: l.hits, html, view: undone(html.replace(/<details[\s\S]*?<\/details>/g, " ").replace(/<div class="gx-sr">[\s\S]*$/, " ").replace(/aria-label="[^"]*"/g, "")) };
}
const both = (g: Checked): [Pic, Pic] => [seen(g, 720), seen(g, 340)], all = (t: Two): Pic[] => [t.plain, ...(t.every ? [t.every] : [])].flatMap(both);
const of = (p: Pic) => `${p.w}: ${p.words.map((q) => `${q.t}${q.large ? "*" : q.bold ? "+" : ""}`).join(" | ")} || ${p.lines.map((l) => `${l.shade}${l.dashed ? "~" : ""}`).join(",")} || ${p.said.join("; ")}`;
const num = (p: Pic, t: string) => p.words.find((q) => !q.scale && (q.t === t || q.t.startsWith(`${t} `) || q.t === `${t}%`));
/** What a press reads for the marks of one shade, each once. */
const reads = (p: Pic, shade: string) => [...new Set(p.hits!.shade.flatMap((s, k) => { const h = p.hits!.read(k); return s === shade ? [`${h.title} ${h.rows.map((r) => r.text).join(", ")}`] : []; }))];
/** The lines drawn dark, by name. */
const dark = (p: Pic, names: string[]) => names.filter((n) => p.lines.some((l) => l.shade === "strong") && reads(p, "strong").some((t) => t.includes(n)));
/** The lowest number of the upright scale, or where the page says it starts. */
const from = (p: Pic): number => { const low = Math.max(...p.words.filter((q) => q.scale).map((q) => q.y)), s = p.words.filter((q) => q.scale && q.x < p.w * 0.2 && q.y < low - 4).map((q) => Number(q.t.replace(/[^\d.\u2212-]/g, "").replace("\u2212", "-"))).filter((v) => !Number.isNaN(v)), said = /(?:scale|It) starts at (?:\u00a3)?([\d.,]+)/.exec(p.said.join(". "))?.[1]; return said ? Number(said.replace(/,/g, "")) : p.said.some((t) => /starts above zero/.test(t)) ? 0.001 : s.length > 2 ? Math.min(...s) : 0; };
/** How much of the picture's height its steepest line takes. */
const tall = (p: Pic) => Math.max(...p.lines.map((l) => { const y = l.pts.map((q) => q[1]); return (Math.max(...y) - Math.min(...y)) / p.h; }));
const dots = (p: Pic) => [...new Map(p.dots.flatMap((d) => d.at).map((q) => [q.join(), q])).values()].sort((a, b) => a[0] - b[0]);
/** The large dark dots of a single line, by their places from the left. */
const pickedAt = (p: Pic) => { const w = Math.min(...p.dots.map((d) => d.w)), l = dots(p); return p.dots.filter((d) => d.shade === "strong" && d.w > w + 0.5).flatMap((d) => d.at).sort((a, b) => a[0] - b[0]).map((q) => l.findIndex((o) => o[0] === q[0] && o[1] === q[1])).join(","); };
const YEARS = ["2016", "2018", "2020", "2022", "2024"];

/* ---------------- 10. no scale is called "$1" ---------------- */
for (const [what, o, name] of [
  ["steps that are headings, with the rows in the corner", { title: "The clay pot dried out first", measure: "Moisture reading", rowIs: "pot", corner: "Pot", steps: ["0", "12", "24", "36"], rows: { Clay: "81 60 38 21", Plastic: "80 74 66 59" }, unnamed: true, strong: ["Clay"] }, ""],
  ["a corner that names both", { title: "The clay pot dried out first", measure: "Moisture reading", rowIs: "pot", corner: "Pot / hours", steps: ["0", "12", "24", "36"], rows: { Clay: "81 60 38 21", Plastic: "80 74 66 59" }, unnamed: true, strong: ["Clay"] }, "Hours"],
  ["steps down the table, under their own heading", { title: "Longer ramps rolled the ball further", measure: "Distance rolled, cm", across: "Ramp length, cm", steps: ["20", "40", "60", "80"], rows: { Ball: "31 58 90 117" }, unnamed: true }, "Ramp length, cm"],
  ["ages with nothing over them but the rows", { title: "Older cyclists wore helmets more often", measure: "Wore a helmet, %", rowIs: "route", corner: "Route", steps: ["18–24", "25–34", "35–44"], rows: { Canal: "41 52 66", Hill: "44 50 61" }, unnamed: true }, ""],
] as [string, Case, string][]) for (const p of all(await made(o))) { is(`10 must: ${what}: no "$1", at ${p.w}`, !/\$1/.test(p.html), of(p)); is(`10 must: ${what}: the scale is called ${name || "nothing"}, at ${p.w}`, name ? p.view.includes(name) : !/\b(?:Hours|Pot|Route)\b/.test(p.words.map((q) => q.t).join(" | ")), of(p)); }
for (const [what, o, name] of [
  ["a name the answer gives", { title: "The clay pot dried out first", measure: "Moisture reading", rowIs: "pot", corner: "Pot", across: "Hours since watering", steps: ["0", "12", "24", "36"], rows: { Clay: "81 60 38 21", Plastic: "80 74 66 59" }, strong: ["Clay"] }, /Hours since watering/],
  ["money in the name", { title: "Dearer tickets sold less", measure: "Tickets sold", across: "Price ($)", steps: ["1", "2", "3", "4"], rows: { Sold: "90 71 52 30" } }, /Price, \$|Price \(\$\)|Price/],
  ["months that name themselves", { title: "Loans rose all spring", measure: "Books lent", across: "Month", steps: ["Jan", "Feb", "Mar", "Apr"], rows: { Lent: "204 231 266 290" } }, /Jan.*Apr/],
  ["a unit with a stroke in the corner is no pair of names", { title: "Faster water moved bigger stones", measure: "Stone width, mm", rowIs: "bed", corner: "Speed km/hour", steps: ["1", "2", "3", "4"], rows: { Gravel: "4 9 15 22", Sand: "1 2 4 5" }, unnamed: true, strong: ["Gravel"] }, /^(?!.*\bHour\b)/],
] as [string, Case, RegExp][]) for (const p of all(await made(o))) is(`10 must not: ${what}, at ${p.w}`, name.test(p.view) && !/\$1(?!\d)/.test(p.view.replace(/Price.*?\$/, "")), of(p));

end();
