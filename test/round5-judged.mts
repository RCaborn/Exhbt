/** What two judges tripped on in the first fair test's ten graphs, each as a rule. The numbers were right; what was missing was what a stranger needs to read them. */
import { graphOf, lookAt, planOf } from "../graph5";
import { countWords, figure } from "../draw/figure";
import { clump } from "../draw/marks";
import { fewer } from "../draw/text";

let ok = 0, bad = 0; const is = (what: string, good: boolean, got?: unknown) => { if (good) ok++; else { bad++; console.log(`FAIL ${what}${got === undefined ? "" : `: ${JSON.stringify(got)}`}`); } };
const file = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) });
const base = { finding: "", acrossName: "", rowIs: "thing", rowsAre: "things", strong: [] as string[], limit: { value: "", name: "", on: "" }, note: { text: "", on: "", at: "" }, tested: "", file: { table: "", form: "", x: "", y: [], by: "" } };
type G = NonNullable<ReturnType<typeof graphOf>["plain"]>;
const html = (g: G | undefined | null, w = 720) => (g ? figure(g, [w]).html : ""), words = (g: G | undefined | null, w = 720) => html(g, w).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
/** The graph, after a second look that found every one of its lines true. */
function looked(paper: Awaited<ReturnType<typeof planOf>>["paper"], answer: unknown): G | undefined {
  paper.looks = true; const ask = lookAt(paper, answer); return graphOf(paper.m, paper, answer, undefined, ask ? { lines: ask.lines.map((_, i) => ({ line: i + 1, check: "", answer: "true", wrong: "", better: "" })) } : undefined).plain;
}
/** Every piece of writing on the picture, with its class. */
const texts = (g: G | undefined | null, w = 720) => [...html(g, w).matchAll(/<text class="([^"]*)"[^>]*>(.*?)<\/text>/gs)].map((m) => ({ is: m[1]!, says: m[2]!.replace(/<[^>]+>/g, "").replace(/\u00a0/g, " ").trim() })), says = (g: G | undefined | null, w = 720) => texts(g, w).map((t) => t.says);
const table = (head: string[], rows: string[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
async function lines(head: string, across: string[], rows: [string, string[]][], more: Record<string, unknown> & { title: string }, prose = "") {
  const { paper } = await planOf([file("r.md", `${table([head, ...rows.map((r) => r[0])], across.map((a, k) => [a, ...rows.map((r) => r[1][k]!)]))}\n\n${prose || more.title}`)]);
  return looked(paper, { ...base, kind: "lines", acrossName: head, across, rows: rows.map(([name, values]) => ({ name, values })), ...more });
}
async function dots(measure: string, rows: [string, string[]][], more: Record<string, unknown> & { title: string }, prose = "") {
  const { paper } = await planOf([file("r.md", `${table(["Name", ...rows[0]![1].map((_, k) => `Value ${k + 1}`)], rows.map(([n, v]) => [n, ...v]))}\n\n${prose || more.title}`)]);
  return looked(paper, { ...base, kind: "dots", measure, across: [], rows: rows.map(([name, values]) => ({ name, values })), ...more });
}

/* ---------------- a number that matters carries its unit, and the rest lean on the scale ---------------- */
{
  const g = await lines("Cost", ["8", "9", "10", "11", "12", "13", "14"], [["Small board", ["71", "141", "281", "560", "1,119", "2,236", "4,471"]], ["Rented server", ["22", "43", "85", "167", "335", "675", "1,349"]]], { measure: "Median time for one hash, ms", strong: ["Rented server"], title: "Rented server stayed within the 250 ms limit up to cost 11", limit: { value: "250", name: "Login time limit", on: "values" }, note: { text: "Over the limit", on: "Rented server", at: "12" } }, "The rented server stayed within the 250 ms login time limit up to cost 11, at 167 ms, and took 335 ms at cost 12."), t = says(g);
  is("the marked number has its unit", t.includes("335 ms"), t); is("the step the title names has its number", t.includes("167 ms"), t); is("the limit has its unit", t.some((q) => /^Login time limit 250 ms$/.test(q)), t);
  is("the quiet line's end is a number alone", t.includes("4,471") && !t.includes("4,471 ms"), t); is("both lines end in a number", t.some((q) => /^1,349/.test(q)) && t.includes("4,471"), t);
  const pounds = await dots("Mean basket, £", [["Before", ["30.71"]], ["After", ["34.12"]]], { title: "Baskets rose from £30.71 to £34.12" }); is("a sign in front is said once", says(pounds).includes("£30.71") && says(pounds).includes("£34.12"), says(pounds));
}
/* ---------------- a number and its unit are one thing to read ---------------- */
{
  is("a unit after a number isn't a word", countWords('<text class="gx-tn">335 ms</text>') === 0); is("nor is one with a sign", countWords('<text class="gx-tn">9.79 m/s²</text>') === 0); is("words after a number still are", countWords('<text class="gx-tn">13 of 16 dogs barked</text>') === 3, countWords('<text class="gx-tn">13 of 16 dogs barked</text>'));
  is("a unit inside a sentence still is", countWords("<h3>Within the 250 ms limit</h3>") === 4); is("a limit's name still is", countWords('<text class="gx-ln">Login time limit 250 ms</text>') === 3);
}
/* ---------------- what the small dots are is the last thing to go ---------------- */
{
  const all = ["Each grid line is 10 times the one below", "Small dots are the 417 runs, large ones their medians"];
  is("said in full where there is room", fewer(all, 0).join("|") === all.join("|")); is("said shortly where there isn't", fewer(all, 1).join("|") === "Each grid line is \u00d710|Small dots are the 417 runs", fewer(all, 1)); is("with a full stop too", fewer(all.map((t) => `${t}.`), 1).join("|") === "Each grid line is \u00d710.|Small dots are the 417 runs.", fewer(all.map((t) => `${t}.`), 1));
}
/* ---------------- a bunch of readings in a short space is a cloud and not an arch ---------------- */
{
  const at = Array.from({ length: 30 }, (_, i) => 200 + ((i * 7919) % 30) / 30 * 3.2), off = clump(at, 4, 26), pairs = at.map((v, i) => [v, Math.abs(off[i]!)] as const).sort((a, b) => a[0] - b[0]);
  // In an arch the readings near the middle stand furthest from the line and the ends stand on it, or the other way round: distance follows the value. In a cloud it doesn't.
  const mid = pairs.slice(10, 20).reduce((s, q) => s + q[1], 0) / 10, ends = [...pairs.slice(0, 10), ...pairs.slice(20)].reduce((s, q) => s + q[1], 0) / 20; is("distance from the line doesn't follow the value", Math.abs(mid - ends) < 5, { mid, ends });
  is("nobody leaves the column", off.every((v) => Math.abs(v) <= 26), off); is("the same readings always stand in the same place", JSON.stringify(clump(at, 4, 26)) === JSON.stringify(off));
  const three = clump([100, 100.5, 101], 4, 26); is("three readings step aside from each other", new Set(three.map((v) => v.toFixed(1))).size === 3, three);
  const far = clump([100, 140, 180, 220], 4, 26); is("readings with room between them stay on the line", far.every((v) => v === 0), far);
  const two = clump([...at, ...at.map((v) => v + 90)], 4, 26), one = off; is("each bunch is judged on its own", two.slice(0, 30).every((v, i) => Math.abs(v - one[i]!) < 1e-9) && two.slice(30).every((v, i) => Math.abs(v - one[i]!) < 1e-6), { a: two.slice(0, 4), b: two.slice(30, 34), c: one.slice(0, 4) });
}
/* ---------------- lines that end together are named in the order they came in ---------------- */
{
  const g = await lines("Month", ["Sept", "Oct", "Nov", "Dec"], [["Schoolchildren", ["300", "210", "120", "60"]], ["Mothers", ["54", "19", "9", "2"]], ["Helpers", ["30", "12", "5", "2"]]], { measure: "Evacuees still billeted", strong: ["Schoolchildren"], title: "Schoolchildren still billeted fell from 300 to 60" }), t = says(g);
  is("the higher line's name stands above", t.indexOf("Mothers") >= 0 && t.indexOf("Helpers") >= 0 && (() => { const y = (n: string) => Number(new RegExp(`<text class="[^"]*"[^>]*\\by="([\\d.]+)"[^>]*>(?:<[^>]+>)*${n}`).exec(html(g))?.[1] ?? NaN); return y("Mothers") < y("Helpers"); })(), html(g).match(/<text[^>]*>(?:<[^>]+>)*(?:Mothers|Helpers)/g));
}
/* ---------------- no difference is drawn as no difference ---------------- */
{
  const g = await dots("Mean rating, 1 to 7 scale", [["Light board", ["4.97"]], ["Heavy board", ["5.09"]]], { strong: ["Heavy board"], title: "A heavy clipboard made no difference to ratings" }, "The mean rating on a 1 to 7 scale was 4.97 with the light board and 5.09 with the heavy board, no difference."), t = texts(g).filter((q) => /^[45]\.\d\d$/.test(q.says));
  is("both numbers are the same size", t.length === 2 && t[0]!.is === t[1]!.is, t);
}
/* ---------------- numbers under nothing go up when the title says more ---------------- */
{
  const across = ["1", "2", "3", "4", "5"], rows: [string, string[]][] = [["Measured", ["\u2212412", "\u2212739", "\u22121,021", "\u22121,279", "\u22121,511"]], ["Data book", ["\u2212726", "\u22121,367", "\u22122,021", "\u22122,676", "\u22123,329"]]], up = await lines("Carbon atoms", across, rows, { measure: "Heat given out, kJ/mol", strong: ["Measured"], title: "Each extra carbon atom gave out more heat" }), down = await lines("Carbon atoms", across, rows, { measure: "Enthalpy change, kJ/mol", strong: ["Measured"], title: "Enthalpy fell with each extra carbon atom" });
  const y = (g: G | undefined | null, n: string) => Number(new RegExp(`<text class="[^"]*"[^>]*\\by="([\\d.]+)"[^>]*>(?:<[^>]+>)*${n}`).exec(html(g))?.[1] ?? NaN);
  is("more is up", y(up, "Data book") < y(up, "Measured"), [y(up, "Data book"), y(up, "Measured")]); is("a fall is down", y(down, "Data book") > y(down, "Measured"), [y(down, "Data book"), y(down, "Measured")]); is("both ends are numbered", says(up).filter((q) => /^\u2212(?:1,511|3,329)/.test(q)).length === 2, says(up));
}
/* ---------------- a length of time is said, not shown as a clock ---------------- */
{
  const g = await dots("Time for water to soak in", [["Path", ["13:08"]], ["Grass", ["2:24"]], ["Bracken", ["1:32"]]], { strong: ["Path"], title: "The path soaked up water slowest, 13:08 against 1:32 under bracken" }, "Times are in minutes and seconds. The path soaked up water slowest: 13:08 against 1:32 under bracken."), t = words(g);
  is("the title says the length out", /13 min 8 s/.test(t) && /1 min 32 s/.test(t), t.slice(0, 260)); is("no clock is left in the title", !/<h3[^>]*>[^<]*13:08/.test(html(g)));
}
/* ---------------- the rows the title gives are the ones picked out ---------------- */
{
  const g = await dots("Falls for 1,000 bed days", [["Before", ["9.2"]], ["After", ["5.5"]]], { title: "Falls fell from 9.2 to 5.5 once checks began" }), t = texts(g).filter((q) => /^(?:9\.2|5\.5)$/.test(q.says)); is("both numbers in the title are large", t.length === 2 && t[0]!.is === t[1]!.is, t);
  const h = await dots("Eggs, a day", [["Barn one", ["9.2"]], ["Barn two", ["5.5"]], ["Barn three", ["7.1"]], ["Barn four", ["6.4"]]], { title: "Barn one laid 9.2 eggs a day" }), u = texts(h).filter((q) => /^\d\.\d$/.test(q.says)), big = u.find((q) => q.says === "9.2")?.is; is("and only those", !!big && u.filter((q) => q.is === big).length === 1, u);
}
/* ---------------- a loss in brackets, a number that is no limit, and a step named in words ---------------- */
{
  const across = ["Start", "1", "2", "3", "4", "5"], rows: [string, string[]][] = [["Running total", ["(\u00a32,150)", "(\u00a31,701)", "(\u00a3843)", "(\u00a3300)", "\u00a3389", "\u00a3950"]]], more = { measure: "Running total after costs, \u00a3", title: "The stall broke even in week four", limit: { value: "(\u00a32,150)", name: "Money spent before trading", on: "values" } };
  const g = await lines("Week", across, rows, more, "The stall broke even in week four. Before trading we had spent \u00a32,150."), t = texts(g).map((q) => q.says);
  is("a number of the graph's own that nothing calls a limit is no line", !t.some((q) => /Money spent/.test(q)), t); is("week four has its number", t.some((q) => /389/.test(q)), t);
  const h = await lines("Week", across, rows, { ...more, limit: { value: "(\u00a31,000)", name: "Overdraft limit", on: "values" } }, "The stall broke even in week four. The bank set an overdraft limit of (\u00a31,000)."), u = html(h), y = (n: string) => Number(new RegExp(`<text class="[^"]*"[^>]*\\by="([\\d.]+)"[^>]*>(?:<[^>]+>)*${n}`).exec(u)?.[1] ?? NaN);
  is("a limit in brackets stands below nothing, as the rows' losses do", y("Overdraft") > y("\u2212\u00a3300"), [y("Overdraft"), y("\u2212\u00a3300")]); is("and is printed as they are", texts(h).some((q) => /^Overdraft limit,? \u2212\u00a31,000$/.test(q.says)), texts(h).map((q) => q.says));
}
/* ---------------- a note that says what stands beside it is said once ---------------- */
{
  const g = await dots("Mean weight, g", [["Head one", ["605.2"]], ["Head three", ["587.2"]]], { strong: ["Head three"], title: "Head three filled its pots too lightly", note: { text: "Down to 587.2 g by the end", on: "Head three", at: "" } }); is("no second 587.2", (html(g).match(/<text[^>]*>[^<]*587\.2/g) ?? []).length === 1, texts(g).map((q) => q.says));
}
console.log(`round5-judged: ${ok} passed, ${bad} failed`); if (bad) process.exit(1);
