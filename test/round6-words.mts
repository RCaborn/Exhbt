/**
 * Words that stay true: how sure a title is, what a share is called, how a unit is written, and the lines code puts under
 * a graph. Every project here is made up. Each case reads what a reader sees: the title, the words on the drawing and the lines under it.
 */
import { end, is as check } from "./ok";
import { askAgain, graphOf, lookAt, planOf } from "../graph5";
import { countWords, figure } from "../draw/figure";
import { fill } from "../draw/text";
import { speak } from "../draw";

const is = (what: string, good: boolean, got?: unknown) => check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 700));
const file = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) });
const base = { finding: "", acrossName: "", rowIs: "", rowsAre: "", across: [] as string[], strong: [] as string[], limit: { value: "", name: "", on: "" }, note: { text: "", on: "", at: "" }, tested: "", file: { table: "", form: "", x: "", y: [], by: "" } };
type D = ReturnType<typeof graphOf>; type G = NonNullable<D["plain"]>; type A = { answer?: string; wrong?: string; better?: string }; type P = Awaited<ReturnType<typeof planOf>>["paper"];
const undone = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|\u2019/g, "'").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const html = (g: G | undefined | null, w = 720) => (g ? figure(g, [w]).html : ""), part = (s: string, re: RegExp) => [...s.matchAll(re)].map((m) => undone(m[1]!)).filter(Boolean);
/** The words on the drawing, the lines in view under it, and those behind the press. */
const texts = (g: G | undefined | null, w = 720) => part(html(g, w), /<text[^>]*>([\s\S]*?)<\/text>/g), under = (g: G | undefined | null, w = 720) => part(html(g, w), /<figcaption[^>]*>([\s\S]*?)<details/g).join(" "), press = (g: G | undefined | null, w = 720) => part(html(g, w), /<li>([\s\S]*?)<\/li>/g), above = (g: G | undefined | null, w = 720) => part(html(g, w), /<p class="gx-each">([\s\S]*?)<\/p>/g).join(" ");
/** How many words are in view: all but the table and what waits behind the press. */
const inView = (g: G | undefined | null, w = 720) => countWords(html(g, w).replace(/<ul>[\s\S]*?<\/ul>/g, " ").replace(/<div class="gx-sr">[\s\S]*$/, " "));
const heads = (g: G | undefined | null, w = 720) => part(html(g, w), /<h3[^>]*>([\s\S]*?)<\/h3>/g).join(" ");
/** Everything a reader can come to, the table and the words read aloud among it. */
const whole = (g: G | undefined | null, w = 720) => (g ? `${undone(html(g, w))} ${undone(speak(g))}` : "");
/** The finished title, the same on a phone and a laptop. */
const title = (g: G | undefined | null): string => { if (!g) return ""; const t = undone(fill(g.recipe.title, g.recipe)); return heads(g) === heads(g, 340) && heads(g).replace(/\s/g, "") === t.replace(/\s/g, "") ? t : `[${heads(g)}] is not [${t}]`; };
/** The graph after a second look that found every line true but those in `over`, by part. */
function looked(paper: P, answer: unknown, over: Record<string, A> = {}): D {
  paper.looks = true; const ask = lookAt(paper, answer); return graphOf(paper.m, paper, answer, undefined, ask ? { lines: ask.lines.map((l, i) => ({ line: i + 1, check: "", answer: "true", wrong: "", better: "", ...(over[l.part] ?? {}) })) } : undefined);
}
const table = (head: string[], rows: string[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
const paperOf = async (head: string[], rows: string[][], prose: string): Promise<P> => (await planOf([file("report.md", `${prose}\n\n${table(head, rows)}`)])).paper;
/** False for "Seen in the graph alone", with the title cut where the look cuts it. */
const cutTo = (better: string): Record<string, A> => ({ shown: { answer: "false", wrong: "the second half isn't in the graph", better } });

/* ================ how sure a title is ================ */
/* ---- seven runners, with music and without ---- */
const RH = ["Runner", "Without music, s", "With music, s"], RR = [["Asha", "81", "77"], ["Bilal", "74", "75"], ["Cerys", "90", "84"], ["Dev", "79", "78"], ["Erin", "86", "80"], ["Femi", "77", "79"], ["Greta", "83", "80"]];
const RP = "Seven runners ran 400 m twice, once with music and once without. They were quicker with music, by 2.4 s on average. With seven runners we can't say music did it: the gap could be chance. Asha gained 4 s and Erin 6 s. They also drank less water, 210 ml against 260 ml.";
const run = (title: string, more: Record<string, unknown> = {}) => ({ ...base, kind: "pairs", measure: "Time for 400 m, s", across: ["Without music", "With music"], rowIs: "runner", rowsAre: "runners", rows: RR.map((r) => ({ name: r[0]!, values: r.slice(1) })), tested: "7 runners, with music and without", title, ...more });
const runs = await paperOf(RH, RR, RP);
{
  const cut = (t: string, better: string, more = {}) => title(looked(runs, run(t, more), cutTo(better)).plain), Q = "Runners were quicker with music";
  // The look cuts the half a graph can't show, and that half is the student's own doubt.
  for (const end of [", maybe only by chance", ", but it could be luck", ", though seven is too few to tell", ", perhaps because they had warmed up", ", but that is not proven", ", so nobody can say why", ", but it might be the weather", ", and it may be chance", " but the gap is not clear"])
    is(`a doubt stays: "${end.trim()}"`, cut(`${Q}${end}`, Q) === `${Q}${end}`, cut(`${Q}${end}`, Q));
  is("the half with no doubt in it goes, and the doubt stays", cut(`${Q} and drank less, maybe by chance`, Q) === `${Q}, maybe by chance`, cut(`${Q} and drank less, maybe by chance`, Q));
  // Halves that hold no doubt are cut as they were.
  for (const end of [" and drank less water", ", and could carry a bottle", ", and in May they drank less", ", and beat chance", ", which is unlikely to be chance", ", while they drank less"])
    is(`a half with no doubt goes: "${end.trim()}"`, cut(`${Q}${end}`, Q) === Q, cut(`${Q}${end}`, Q));
  // The look puts another title in its place.
  const put = (t: string, better: string, more = {}) => title(looked(runs, run(t, more), { title: { answer: "false", wrong: "a number", better } }).plain);
  is("a better title takes the doubt over", put("Asha was 5 s quicker with music, maybe by chance", "Asha was 4 s quicker with music") === "Asha was 4 s quicker with music, maybe by chance", put("Asha was 5 s quicker with music, maybe by chance", "Asha was 4 s quicker with music"));
  is("a title whose doubt alone was taken out stands", put("Music may have made runners quicker", "Music made runners quicker") === "Music may have made runners quicker", put("Music may have made runners quicker", "Music made runners quicker"));
  is("a doubt inside the verb isn't lost with it", /^Asha was 4 s quicker with music, (?:perhaps|maybe)/.test(put("Music may have made Asha 5 s quicker", "Asha was 4 s quicker with music")), put("Music may have made Asha 5 s quicker", "Asha was 4 s quicker with music"));
  is("the half two titles share keeps the doubt that closed it", put("Asha gained 4 s with music and Erin 6 s, maybe by chance", "Asha gained 4 s with music and Erin 6.3 s, maybe by chance") === "Asha gained 4 s with music, maybe by chance", put("Asha gained 4 s with music and Erin 6 s, maybe by chance", "Asha gained 4 s with music and Erin 6.3 s, maybe by chance"));
  is("a better title for one with no doubt stands as the look gave it", put("Asha was 5 s quicker with music", "Asha was 4 s quicker with music") === "Asha was 4 s quicker with music", put("Asha was 5 s quicker with music", "Asha was 4 s quicker with music"));
  is("a doubt the write-up goes against gives way", put(`${Q}, maybe by chance`, Q, { tested: "7 runners; unlikely to be chance" }) === Q, put(`${Q}, maybe by chance`, Q, { tested: "7 runners; unlikely to be chance" }));
  is("a true title is left as it is", title(looked(runs, run(Q)).plain) === Q);
}
/* ---- with no second look: a cause turned into "after", and a wrong number taken out ---- */
{
  const alone = await paperOf(RH, RR, `${RP} There was no control group.`), t = title(graphOf(alone.m, alone, run("Music made runners quicker, maybe by chance")).plain); is("a doubt stays at the end when a cause becomes a time", t === "Runners were quicker after music, maybe by chance", t);
  const plain1 = title(graphOf(alone.m, alone, run("Music made runners quicker")).plain); is("a cause with no doubt becomes a time as it did", plain1 === "Runners were quicker after music", plain1);
  const bare = await paperOf(RH, RR, RP), n = title(graphOf(bare.m, bare, run("Runners were quicker with music, by 9.7 s, maybe by chance")).plain); is("a wrong number goes and the doubt stays", !/9\.7/.test(n) && (/maybe by chance$/.test(n) || !/quicker/.test(n)), n);
}

/* ---- a title is as sure as the line about the test ---- */
const DOUBT = "7 runners, with music and without; the gap could be chance";
{
  const t = (over: Record<string, unknown>, title1: string, p = runs, a: any = run) => title(looked(p, a(title1, over)).plain), Q = "Runners were quicker with music";
  for (const tested of [DOUBT, "7 runners; may be luck", "Seven runners is too few to tell", "7 runners; the difference might be down to chance", "7 runners; the gap is not significant", "7 runners; it could easily have happened by chance"])
    is(`the title says so too: "${tested}"`, t({ tested }, Q) === `${Q}, maybe by chance`, t({ tested }, Q));
  for (const tested of ["7 runners; unlikely to be chance", "7 runners; only just unlikely to be chance", "7 runners, with music and without", "7 runners; no test for chance", "7 runners; the gap is too big to be chance", "7 runners; the other gaps could be chance", "7 runners; the water gap could be chance"])
    is(`the title stands: "${tested}"`, t({ tested }, Q) === Q, t({ tested }, Q));
  for (const same of ["Runners were as quick with music as without", "Music made no difference to runners' times", "Music did not clearly make runners quicker", "Music did not slow the runners", "Runners were quicker with music, perhaps by luck", "Every runner finished in under 91 s", "The gain shrank to 1 s once Cerys was left out"])
    is(`no doubt is added to "${same}"`, t({ tested: DOUBT }, same) === same, t({ tested: DOUBT }, same));
  // The other drawings: dots, lines and shares.
  const beds = await paperOf(["Bed", "Lettuce weight, g"], [["Full sun", "212"], ["Half shade", "241"], ["Full shade", "188"]], "I grew lettuce in three beds. Half shade gave the heaviest heads, 241 g on average. With four heads in a bed the gap could be luck."), bed = { ...base, kind: "dots", measure: "Lettuce weight, g", rowIs: "bed", rowsAre: "beds", rows: [["Full sun", "212"], ["Half shade", "241"], ["Full shade", "188"]].map(([name, v]) => ({ name: name!, values: [v!] })), strong: ["Half shade"], title: "Half shade gave the heaviest lettuces", tested: "Three beds of four heads; the gap could be luck" };
  is("dots: the title says so", title(looked(beds, bed).plain) === "Half shade gave the heaviest lettuces, maybe by chance", title(looked(beds, bed).plain));
  const jars = await paperOf(["Jar", "Day 1", "Day 3", "Day 5", "Day 7"], [["Salt water", "0.4", "1.1", "1.9", "2.6"], ["Tap water", "0.3", "0.8", "1.2", "1.5"]], "Nails rusted faster in salt water, 2.6 g against 1.5 g by day 7. I had one jar of each, so the difference could be chance."), jar = { ...base, kind: "lines", measure: "Rust, g", across: ["1", "3", "5", "7"], acrossName: "Day", rowIs: "jar", rowsAre: "jars", rows: [{ name: "Salt water", values: ["0.4", "1.1", "1.9", "2.6"] }, { name: "Tap water", values: ["0.3", "0.8", "1.2", "1.5"] }], strong: ["Salt water"], title: "Nails rusted faster in salt water than in tap water", tested: "One jar of each; the difference could be chance" };
  is("lines: the title says so", title(looked(jars, jar).plain) === "Nails rusted faster in salt water than in tap water, maybe by chance", title(looked(jars, jar).plain));
  const signs = await paperOf(["Sign", "Picked it up", "People"], [["Words only", "9", "60"], ["Picture", "16", "60"]], "More people picked up a leaflet by the picture sign, 16 of 60 against 9 of 60. A difference that size could be chance."), sign = { ...base, kind: "shares", measure: "People who picked up a leaflet, out of 60", across: ["Picked it up", "People"], rowIs: "sign", rowsAre: "signs", rows: [{ name: "Words only", values: ["9", "60"] }, { name: "Picture", values: ["16", "60"] }], title: "More people took a leaflet by the picture sign", tested: "60 people at each sign; the gap could be chance" };
  is("shares: the title says so", title(looked(signs, sign).plain) === "More people took a leaflet by the picture sign, maybe by chance", title(looked(signs, sign).plain));
  for (const [p, a, n] of [[beds, bed, "dots"], [jars, jar, "lines"], [signs, sign, "shares"], [runs, run(`Runners were quicker with music`, { tested: DOUBT }), "pairs"]] as const) for (const w of [340, 720]) { const g = looked(p, a).plain!; is(`${n}: forty words at most, ${w}`, inView(g, w) > 5 && inView(g, w) <= 40, String(inView(g, w))); is(`${n}: the doubt is said once in the title`, (heads(g, w).match(/chance/g) ?? []).length === 1, heads(g, w)); }
  // Too long to take three more words: the person is asked, and the title stands meanwhile.
  const long = "Five of the seven runners were quicker over 400 m with music on than without it", d = looked(runs, run(long, { tested: DOUBT })); is("a title with no room for it stands, and the person is asked", title(d.plain) === long && d.questions.some((q) => /could be chance/.test(q) && q.includes("Five of the seven")), [title(d.plain), d.questions]);
  is("one with room isn't asked about", !looked(runs, run(Q, { tested: DOUBT })).questions.length, looked(runs, run(Q, { tested: DOUBT })).questions);
  // The test line the look throws out proves nothing about the title.
  const out = looked(runs, run(Q, { tested: DOUBT }), { tested: { answer: "unsure", wrong: "the write-up never says so" } }); is("a line the look couldn't bear out adds no doubt", title(out.plain) === Q, title(out.plain));
  const mended = looked(runs, run(Q, { tested: "7 runners; unlikely to be chance" }), { tested: { answer: "false", wrong: "it could be chance", better: "7 runners; the gap could be chance" } }); is("a line the look put right counts as it now stands", title(mended.plain) === `${Q}, maybe by chance`, title(mended.plain));
}
/* ---- Haiku is asked once ---- */
{
  const ask = "Your write-up says the gap could be chance. Say so in the title.", asked = (p: P, looks: boolean, a: unknown) => { p.looks = looks; return askAgain(a, p) ?? ""; }, Q = "Runners were quicker with music";
  for (const looks of [true, false]) { is(`the follow-up asks for it, look ${looks}`, asked(runs, looks, run(Q, { tested: DOUBT })).includes(ask), asked(runs, looks, run(Q, { tested: DOUBT }))); is(`and not where the title says it, look ${looks}`, !asked(runs, looks, run(`${Q}, maybe by chance`, { tested: DOUBT })).includes(ask), asked(runs, looks, run(`${Q}, maybe by chance`, { tested: DOUBT }))); is(`nor where chance is unlikely, look ${looks}`, !asked(runs, looks, run(Q, { tested: "7 runners; unlikely to be chance" })).includes("could be chance")); }
  runs.looks = false; const d = graphOf(runs.m, runs, run(Q, { tested: DOUBT })); is("without a second look the title says so too", title(d.plain) === `${Q}, maybe by chance`, title(d.plain));
}

/* ---- the other roads to a title: a second answer, every reading, a file's own view, dates, and a long line about the test ---- */
{
  const Q = "Runners were quicker with music", two = (a: string, b: string, more: Record<string, unknown> = {}) => { runs.looks = false; return title(graphOf(runs.m, runs, run(a, { rows: RR.map((r) => ({ name: r[0]!, values: [r[1]!, "99.9"] })) }), run(b, more)).plain); };
  is("a second answer keeps the first one's doubt", two("Most of the seven runners who ran with the music on were quicker, maybe only by chance", "Most runners were quicker with the music on") === "Most runners were quicker with the music on, maybe only by chance", two("Most of the seven runners who ran with the music on were quicker, maybe only by chance", "Most runners were quicker with the music on"));
  is("a second answer that drops nothing but the doubt gives it back", two(`${Q}, though seven is too few to tell`, Q) === `${Q}, though seven is too few to tell`, two(`${Q}, though seven is too few to tell`, Q));
  is("a second answer about something else is left alone", two("Swimmers may have tired sooner", Q) === Q, two("Swimmers may have tired sooner", Q)); is("a second answer to a title with no doubt is left alone", two("Runners drank less", Q) === Q); is("a doubt the write-up settles isn't carried over", two(`${Q}, maybe by chance`, Q, { tested: "7 runners; unlikely to be chance" }) === Q, two(`${Q}, maybe by chance`, Q, { tested: "7 runners; unlikely to be chance" }));
  // The line about the test, cut to its sixteen words.
  const foot = (tested: string) => { const d = looked(runs, run(Q, { tested })); return `${under(d.plain)} ${press(d.plain).join(" ")}`; };
  is("a long line about the test keeps the clause on chance", /could be chance/.test(foot("7 runners, each of them timed twice over 400 m on the same track on two dry days in May, and the gap could be chance")), foot("7 runners, each of them timed twice over 400 m on the same track on two dry days in May, and the gap could be chance"));
  is("a long line with no doubt is cut as it was", /7 runners, each of them timed twice over 400 m on the same track/.test(foot("7 runners, each of them timed twice over 400 m on the same track, on two dry days in May, in the same shoes")), foot("7 runners, each of them timed twice over 400 m on the same track, on two dry days in May, in the same shoes"));
}
{
  let q = 7; const rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }, bikes = ["Pedal", "Electric", "Folding"], rows = Array.from({ length: 90 }, (_, i) => `${i + 1},${bikes[i % 3]},${([24, 20, 26][i % 3]! + 5 * (rnd() - 0.5)).toFixed(1)}`), mean = (k: number) => { const l = rows.filter((_, i) => i % 3 === k).map((r) => Number(r.split(",")[2])); return (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1); };
  const { paper } = await planOf([file("trips.csv", `trip,bike,minutes\n${rows.join("\n")}\n`), file("report.md", `I timed 90 trips to school on three bikes. The electric bike was quicker, ${mean(1)} minutes on average against ${mean(0)} minutes for the pedal bike. With one rider the gap could be chance.`)]);
  const Q = "The electric bike was quicker than the pedal bike", trip = (tested: string, title = Q) => ({ ...base, finding: Q, kind: "dots", measure: "Average trip time, minutes", rowIs: "bike", rowsAre: "bikes", rows: bikes.map((name, k) => ({ name, values: [mean(k)] })), strong: ["Electric"], title, tested });
  const sure = looked(paper, trip("90 trips on three bikes")), unsure = looked(paper, trip("90 trips on three bikes; the gap could be chance")), marks = (g?: G) => (figure(g!, [720]).html.match(/<(?:circle|path|use)\b/g) ?? []).length;
  is("every reading: both pictures carry the doubt", !!unsure.every && title(unsure.every) === `${Q}, maybe by chance` && title(unsure.plain) === `${Q}, maybe by chance`, [unsure.show, title(unsure.every), title(unsure.plain), unsure.misses.map((m) => m.what)]); is("every reading: the same picture otherwise", unsure.show === sure.show && marks(unsure.every) === marks(sure.every) && marks(sure.every) > 0, [sure.show, unsure.show]); is("every reading: a sure one is left alone", title(sure.every) === Q, title(sure.every));
  const own = (tested: string, title = Q) => { paper.looks = false; return graphOf(paper.m, paper, { ...trip(tested, title), rows: [], file: { table: "T1", form: "marks", x: "", y: ["minutes"], by: "bike" } }); };
  is("a file's own view says it too", title(own("90 trips; the gap could be chance").every) === `${Q}, maybe by chance`, title(own("90 trips; the gap could be chance").every)); is("a file's own view stands where chance is unlikely", title(own("90 trips; unlikely to be chance").every) === Q);
}
{
  const { paper } = await planOf([file("notes.csv", "date,sender\n2 March 1931,Ada\n19 April 1931,Tom\n7 June 1931,Ada\n7 June 1931,Will\n7 June 1931,Nora\n21 June 1931,Tom\n4 July 1931,Ada\n"), file("report.md", "I read seven notes about the lock closure. The lock was closed on 7 June 1931. Five of the seven notes date from that day on.")]), t = (title1: string) => { paper.looks = false; return title(graphOf(paper.m, paper, { ...base, finding: title1, kind: "dates", measure: "Date sent", rowIs: "note", rowsAre: "notes", rows: [], title: title1, file: { table: "T1", form: "dated", x: "date", y: [], by: "" } }).every); };
  is("dates put right keep the doubt", t("Most notes came after the 7 June closure, maybe by chance") === "Most notes date from 7 Jun 1931 on, maybe by chance", t("Most notes came after the 7 June closure, maybe by chance")); is("dates put right, with no doubt", t("Most notes came after the 7 June closure") === "Most notes date from 7 Jun 1931 on", t("Most notes came after the 7 June closure"));
}

end();
