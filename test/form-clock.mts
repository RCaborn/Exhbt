/** Things that come round again: read however a table writes them, and each picture through everything a form keeps. */
import { fill } from "../draw/text";
import { average, dirOf, hourName, inside, pointOf, settled, zones, type Kind } from "../forms/clock-read";
import { formOf } from "../forms/all";
import { recounted } from "../recount";
import { NOT, TABLES } from "./clock/tables";
import { drawn, edited, keeps, material, seen } from "./forms-kit";
import { end, is } from "./ok";

const near = (a: number, b: number, by = 0.01) => Math.abs(a - b) <= by, ones = (l: number[]) => l.map(() => 1), title = (g: NonNullable<ReturnType<typeof drawn>>) => fill(g.recipe.title, g.recipe);

/* sums on a round */
{ const a = average([350, 10], [1, 1], 360); is("350 and 10 average to nought", near(Math.min(a.at, 360 - a.at), 0) && near(a.r, Math.cos(Math.PI / 18))); is("opposite ways cancel", near(average([0, 180], [1, 1], 360).r, 0)); is("a line that points both ways agrees with itself turned round", near(average([5, 185], [1, 1], 360, true).at, 5) && near(average([5, 185], [1, 1], 360, true).r, 1)); is("11 pm and 1 am average to midnight", near(average([23, 1], [1, 1], 24).at % 24, 0) || near(average([23, 1], [1, 1], 24).at, 24));
  // Zar's table: n = 10 and r = 0.540 is about the edge at 5%, n = 20 and r = 0.385 too.
  const p = (n: number, r: number) => { const R = r * n; return Math.exp(Math.sqrt(1 + 4 * n + 4 * (n * n - R * R)) - (1 + 2 * n)); }; is("Rayleigh's test at the edge of 5%", near(p(10, 0.54), 0.05, 0.003) && near(p(20, 0.385), 0.05, 0.003)); is("all ways alike is no direction", average(Array.from({ length: 36 }, (_, i) => i * 10), ones(Array(36).fill(0)), 360).p > 0.99); }

/* what is read */
for (const [w, v] of [["N", 0], ["NNE", 22.5], ["north-east", 45], ["North East", 45], ["Northeast", 45], ["N.E.", 45], ["wsw", 247.5], ["north-westerly", 315], ["052°", 52], ["52 deg", 52], ["N45E", 45], ["S30W", 210], ["N 20° W", 340], ["360", 0]] as const) is(`${w} is ${v} degrees`, dirOf(w)?.at === v, String(dirOf(w)?.at)); for (const w of ["none", "Inbound", "new", "sewn", "400", "-20", "N95E", "", "NW3"]) is(`${w || "a gap"} is no direction`, dirOf(w) === null);
is("points in words", pointOf(52) === "north-east" && pointOf(350) === "north" && pointOf(30, 16) === "north-north-east"); is("hours in words", hourName(0) === "midnight" && hourName(12) === "noon" && hourName(17.5) === "5.30 pm" && hourName(24.25) === "12.15 am");
const Z = (t: string, k: Kind, both = false) => zones(t, k, both).map((z) => `${z.a}-${z.b}`).join(); for (const [t, k, want] of [["between north and east", "compass", "0-90"], ["face east and north", "compass", "0-90"], ["north-west to north-east", "compass", "315-45"], ["north, north-east or east", "compass", "0-90"], ["north- to east-facing", "compass", "0-90"], ["face south-west", "compass", "202.5-247.5"], ["between 300° and 40°", "compass", "300-40"], ["in North Wales", "compass", ""], ["the Northern Line", "compass", ""], ["between 5pm and midnight", "hour", "17-24"], ["5 to 7 pm", "hour", "17-19"], ["11 to 1 pm", "hour", "11-13"], ["from 22:00 to 06:00", "hour", "22-6"], ["at 7 pm", "hour", "19-20"], ["after midnight", "hour", "0-6"], ["in the evening", "hour", "18-24"], ["December to February", "month", "11-2"], ["in July", "month", "6-7"], ["it may be", "month", ""], ["in spring", "month", "2-5"]] as const) is(`"${t}" is ${want || "no stretch"}`, Z(t, k) === want, Z(t, k)); is("a street that runs north to south", Z("run north to south", "compass", true) === "337.5-22.5");
is("over the top of the round", inside(350, { a: 315, b: 45 }, "compass") && !inside(180, { a: 315, b: 45 }, "compass") && inside(23.5, { a: 22, b: 6 }, "hour") && !inside(6, { a: 22, b: 6 }, "hour") && inside(90, { a: 0, b: 90 }, "compass")); is("either end of a line will do", inside(185, { a: 337.5, b: 22.5 }, "compass", true));
is("the number says which width was meant", settled(zones("40 face north-east", "compass")[0]!, (q) => ({ n: q.a === 0 && q.b === 90 ? 40 : 19, of: 61 }), "40 face north-east").b === 90);

/* each table, offered once, drawn under its own title, and kept whole */
const made = Object.fromEntries(await Promise.all(Object.entries(TABLES).map(async ([k, v]) => { const m = await material(`${k}.csv`, v.rows, v.report); return [k, { m, v, g: drawn("clock", m, { strong: [], ...v }) }] as const; })));
for (const [k, { m, v, g }] of Object.entries(made)) { const o = m.tables.flatMap((t) => formOf("clock")!.offers(t, m)); is(`${k}: offered in 14 words at most`, o.length > 0 && o.every((q) => q.says.split(/\s+/).length <= 14), o.map((q) => q.says).join(" | ")); is(`${k}: the title given stands`, !!g && title(g) === v.title, g ? `${title(g)} | ${g.recipe.misses?.join()}` : ""); const words = !/\d/.test(v.title.replace(/\d+ ?(?:am|pm|knots)/g, "")) /* a time or a speed is no count */; keeps(k, g, words ? { /* "Two thirds" and "most" stay true when one case turns round, so the check below turns many */ spare: ["edit"] } : {});
  if (words && g) { let q = g; const [a = 0, b = 0] = (g.recipe.set?.ends ?? []) as number[], R = ({ compass: 360, hour: 24, month: 12 } as const)[(g.recipe.set?.kind ?? "compass") as Kind], few = /^(?:few|hardly)/i.test(v.title), many = !!g.data!.cols.find((c) => c.name === "n"), at = g.data!.cols.find((c) => c.name === "at")!, wide = (b - a + R) % R || R;
    at.v!.forEach((x, i) => { if (x !== null) { const hot = inside(x / 10 ** (at.dp ?? 0), { a, b }, (g.recipe.set?.kind ?? "compass") as Kind, !!g.recipe.set?.both); if (few ? !hot : hot || !g.recipe.set?.ends || !(g.recipe.set.ends as number[]).length) q = many ? edited(q, { part: "n", row: i, to: few ? 0 : 1 }) : edited(q, { part: "at", row: i, to: few ? a + wide / 2 : (a + wide / 2 + R / (g.recipe.set?.both ? 4 : 2)) % R }); } });
    const next = recounted(q); is(`${k}: turned round, its title gives way`, title(next) !== v.title, title(next)); } }
for (const [k, v] of Object.entries(NOT)) { const m = await material(`${k}.csv`, v.rows, v.report ?? "# A\n\nWords."); const o = m.tables.flatMap((t) => formOf("clock")!.offers(t, m)); is(`${k}: no round is offered`, !o.length, o.map((q) => `${q.parts.at}: ${q.says}`).join()); }

/* what is on them */
const on = (k: string, w = 720) => seen(made[k]!.g!, w); is("calm hours stand in the middle", /32 calm/.test(on("wind")), on("wind")); is("the wind is where it came from", /came from/.test(on("wind"))); is("the average only where the write-up speaks of one", /on average/.test(on("beds")) && !/on average/.test(on("gulls"))); is("both ends of a street are said", /two dots/.test(on("streets"))); is("a dot for so many", /Each dot is 10 calls/.test(on("hours"))); is("the hours are named by what they hold", /5 pm to 10 pm/.test(on("calls")));

/* a table in the write-up alone */
{ const m = await material("notes.csv", [["a", "b"], ["x", 1], ["y", 2]], "# Where moss grows\n\nMost patches of moss faced north.\n\n| Side of the trunk facing | Patches |\n|---|---|\n| North | 21 |\n| North-east | 13 |\n| East | 6 |\n| South-east | 2 |\n| South | 1 |\n| South-west | 3 |\n| West | 7 |\n| North-west | 15 |\n"); const g = drawn("clock", m, { title: "49 of 68 patches of moss face between north-west and north-east", strong: [], rowIs: "patch", rowsAre: "patches" }); is("a table in the write-up alone", !!g && title(g).startsWith("49 of 68"), g ? `${title(g)} | ${g.recipe.misses?.join()}` : ""); keeps("moss", g); }

/* words a picture can't bear */
const say = (k: string, t: string, strong: string[] = []) => { const g = drawn("clock", made[k]!.m, { ...made[k]!.v, title: t, strong }); return g ? title(g) : ""; }, no = (what: string, k: string, t: string) => is(what, say(k, t) !== t && say(k, t).length > 0, say(k, t)), yes = (what: string, k: string, t: string) => is(what, say(k, t) === t, say(k, t));
no("most is more than half", "gulls", "Most gulls flew north"); no("an average is worked out as a direction", "pigeons", "On average the pigeons headed 212°"); no("few is few", "gulls", "Few gulls flew west"); no("half is half", "calls", "Half of all calls came between 5pm and 10pm"); no("a peak is the most", "hours", "Calls peak at 4 am"); no("it says which way", "gulls", "Gulls fly in bigger flocks at dawn"); no("and not that they went every way", "pigeons", "The pigeons went in no particular direction"); no("none are none", "months", "Nobody drowned in winter");
yes("the month with the most", "months", "Drownings peak in July"); yes("a season", "months", "Nearly four times as many drowned in summer as in winter"); yes("few", "gulls", "Hardly any gulls flew east"); yes("the hour with the most", "hours", "7 pm is the busiest hour for ambulance calls"); yes("without a number or a point", "beds", "Students went to bed late");

/* an edit */
{ const g = made.few!.g!, next = recounted(edited(g, { part: "at", row: 0, to: 200 })); is("an edited direction changes the count in the title", /^8 of 12/.test(title(next)), title(next)); }

/* from an answer that names the offer, through graphOf, as a real one arrives */
{ const { file } = await import("./book"), { graphOf, planOf } = await import("../graph5"), cell = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""));
  for (const [k, v] of Object.entries(TABLES)) { const { paper } = await planOf([file(`${k}.csv`, v.rows.map((r) => r.map(cell).join(",")).join("\n")), file("report.md", v.report)]), offer = (paper.offers ?? []).find((o) => o.form === "clock");
    const d = graphOf(paper.m, paper, { finding: v.title, kind: "picture", measure: "", across: [], acrossName: "", rows: [], rowIs: v.rowIs ?? "", rowsAre: v.rowsAre ?? "", strong: v.strong ?? [], limit: { value: "", name: "", on: "" }, title: v.title, note: { text: "", on: "", at: "" }, tested: "", file: { table: "", form: offer?.id ?? "", x: "", y: [], by: "" } }), g = d.show === "none" ? null : d[d.show];
    is(`${k}: offered, picked and drawn under its own title`, !!offer && g?.recipe.form === "clock" && title(g) === v.title, `${offer?.says} | ${d.show} ${g?.recipe.form} | ${g ? title(g) : JSON.stringify(d.misses)}`); } }
end();
