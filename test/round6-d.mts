/**
 * What fresh readers still found after round six, each as a rule held to what a reader sees at both sizes.
 * Every project here is made up for this file. Each rule has cases that must change and cases that must not.
 */
import { end, is as check } from "./ok";
import { graphOf, planOf } from "../graph5";
import type { Checked } from "../draw";
import { countWords, figure } from "../draw/figure";
import { counted } from "../draw/counted";
import { fill } from "../draw/text";
import { made } from "./made";
import { KINDS, roll } from "./random";

const is = (what: string, good: boolean, got?: unknown) => check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 900));
const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
const answer = (a: any) => ({ kind: "dots", rowIs: "", rowsAre: "", across: [], acrossName: "", strong: [], limit: { value: "", name: "", on: "" }, note: { text: "", on: "", at: "" }, tested: "", file: none, ...a });
const graph = async (files: any[], a: any) => { const { paper } = await planOf(files); return graphOf(paper.m, paper, answer(a)); };
type Drawn = Awaited<ReturnType<typeof graph>>;

/* ---- what a reader sees: the page at one size, never the drawing alone ---- */
const SIZES = [340, 720] as const;
const clean = (t: string) => t.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;|&rsquo;/g, "\u2019").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const part = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => clean(m[1]!)).filter(Boolean);
/** The title, the line over the picture, every word on it, the two lines under it, and what waits behind the press. */
function page(g: Checked, w: number) {
  const { html, drawings } = figure(g, [w]), on = [...drawings.map((d) => d.svg).join(" ").matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].filter((m) => !/gx-tk/.test(m[1]!)).map((m) => clean(m[2]!)).filter(Boolean);
  const head = part(html, /(<h3[\s\S]*?<\/h3>)/g).join(" "), over = part(html, /<p class="gx-each">([\s\S]*?)<\/p>/g).join(" "), tested = part(html, /<p data-tested>([\s\S]*?)<\/p>/g).join(" "), told = part(html, /<p class="gx-told">([\s\S]*?)<\/p>/g).join(" "), press = part(html, /<li>([\s\S]*?)<\/li>/g), shown = [head, over, on.join(" "), tested, told].filter(Boolean).join(" | ");
  return { head, over, on: on.join(" | "), tested, told, press, shown, count: countWords([head, over, tested, told, "How the data was read"].join(" ") + drawings.map((d) => d.svg).join(" ")), drawings, html };
}
const both = (what: string, good: (w: number) => boolean, got: (w: number) => unknown) => { for (const w of SIZES) is(`${what}, ${w} wide`, good(w), got(w)); };
const title = (g?: Checked) => (g ? fill(g.recipe.title, g.recipe) : "");
const why = (d: Drawn) => ({ show: d.show, plain: d.plain && page(d.plain, 720).shown, every: d.every && page(d.every, 720).shown, misses: d.misses, questions: d.questions });

/** Basil under two lamps, `n` pots under each, a centimetre taller under the red one. */
const pots = (over: any, n = 20): Checked => ({ recipe: { v: 1, table: "T1", form: "marks", y: ["Height"], by: "Lamp", centre: "mean", unclear: true, minis: [], facts: [], stated: [], from: { kind: "csv", file: "made.csv" }, origin: "ai", misses: [], title: "Basil grew taller under red light", ...over, names: { row: "pot", Height: "Height", Lamp: "Lamp", ...over.names } }, data: { rows: 2 * n, cols: [{ name: "Lamp", type: "group", levels: ["White", "Red"], v: Array.from({ length: 2 * n }, (_, i) => (i < n ? 0 : 1)) }, { name: "Height", type: "number", dp: 0, unit: "cm", v: Array.from({ length: 2 * n }, (_, i) => 20 + ((i * 7) % 11) + (i < n ? 0 : 1)) }] } }) as any;

/* ================ 1. a title that claims a gap which could be chance never stands without those words ================ */
{
  const DOUBT = "A gap this size could be chance", WIDE = [340, 520, 720], times = (g: Checked, w: number, words = DOUBT) => page(g, w).shown.replace(/ \| /g, " ").toLowerCase().split(words.toLowerCase()).length - 1;
  /** In view once at every size, on each picture the project has. */
  const seen = (what: string, d: Drawn, words = DOUBT) => { is(`1: ${what}: there is a picture`, !!(d.plain || d.every), why(d)); for (const k of ["plain", "every"] as const) { const g = d[k]; if (g) is(`1 must: ${what}: in view once at every size, ${k}`, WIDE.every((w) => times(g, w, words) === 1), WIDE.map((w) => page(g, w).shown)); } };
  /** Tips in a caf\u00e9, before and after a thank-you is written on the bill: 18p more on average, among tips that differ by pounds. */
  const tips = (o: { title: string; tested: string; more?: string; file?: boolean; note?: string }) => {
    const wave = (i: number) => ((i * 37) % 40) / 10, bill = (i: number) => (i < 120 ? 0.3 : 0.48) + wave(i), rows = Array.from({ length: 240 }, (_, i) => `${i + 1},${i < 120 ? "Plain bill" : "Thank-you written"},${bill(i).toFixed(2)}`);
    return graph([file("report.md", `# Thank-yous on the bill\n\n${o.more ?? "Every table paid once."} The average tip was 8% higher with a thank-you on the bill.\n\n| Bill | Average tip, \u00a3 |\n|---|---|\n| Plain bill | 2.25 |\n| Thank-you written | 2.43 |\n\n${o.title}. ${o.tested}.${o.note ? ` ${o.note}.` : ""}\n`), ...(o.file === false ? [] : [file("tips.csv", `Table,Bill,Tip (\u00a3)\n${rows.join("\n")}\n`)])],
      { measure: "Average tip, \u00a3", rows: [{ name: "Plain bill", values: ["2.25"] }, { name: "Thank-you written", values: ["2.43"] }], rowIs: "bill", rowsAre: "bills", strong: ["Thank-you written"], title: o.title, tested: o.tested, ...(o.note ? { note: { text: o.note, on: "Thank-you written", at: "" } } : {}) });
  };
  const rose = "Thank-yous on the bill lifted the average tip by 8%", long = "240 bills in one caf\u00e9 over three weeks in spring, half of them before the change; no second caf\u00e9 to compare it with";
  const full = "A thank-you on the bill put tips up by 8% in our own caf\u00e9";
  // Our own sum says so, and the line about the test takes nine words the page hasn't got.
  { const d = await tips({ title: rose, tested: long }); seen("our own sum doubts it", d); is("1: both pictures are there", !!d.plain && !!d.every && title(d.every) === rose && title(d.plain) === rose, why(d));
    for (const g of [d.plain!, d.every!]) both("1 must: the line about the test is the one to wait, and the page keeps to forty words", (w) => { const p = page(g, w); return p.press.some((t) => t.startsWith("240 bills in one caf\u00e9")) && p.count <= 40; }, (w) => page(g, w));
    is("1 must: the person is still asked, first", /^Your numbers say this gap could be chance\./.test(d.first ?? "") && d.questions[0] === d.first, d.questions); }
  // A note of theirs gives way to it, never the other way about.
  { const note = "Two parties that week tipped us very well", d = await tips({ title: full, tested: "", note }); seen("a page too full for their note as well", d);
    const held = (g: Checked, w: number) => { const p = page(g, w); return p.press.some((t) => t.includes("wo parties that week tipped us")) && !p.press.some((t) => t.includes(DOUBT)); }, stands = (g: Checked, w: number) => page(g, w).shown.replace(/ \| /g, " ").includes("Two parties that week tipped us");
    is("1: the note is on both", !!d.plain?.recipe.note && !!d.every?.recipe.note, why(d)); both("1 must: beside the rows the note waits behind the press, and the caution doesn\u2019t go there with it", (w) => !stands(d.plain!, w) && held(d.plain!, w), (w) => page(d.plain!, w));
    both("1 must: with every reading there is room for both, in forty words", (w) => stands(d.every!, w) && page(d.every!, w).count <= 40, (w) => page(d.every!, w)); }
  // The student's own words, in the line about the test: at its end or before something else, those words stay however full the page is. The title has no room for them.
  for (const [what, tested] of [["at the end of the line", "240 bills in one caf\u00e9, half before the change; the gap could be chance"], ["in the middle of the line", "240 bills in one caf\u00e9; the gap could be chance. Half came before the change"]] as const) {
    const d = await tips({ title: full, tested, file: false }); seen(`their own doubt, ${what}`, d, "the gap could be chance"); is(`1 must: their own doubt, ${what}: the picture doesn\u2019t say it again`, !!d.plain && WIDE.every((w) => !page(d.plain!, w).shown.replace(/ \| /g, " ").includes(DOUBT)), d.plain && page(d.plain, 720).shown);
    is(`1 must: their own doubt, ${what}: the rest of the line waits, and reads as it was typed`, page(d.plain!, 340).press.includes(what.startsWith("at") ? "240 bills in one caf\u00e9, half before the change." : "240 bills in one caf\u00e9. Half came before the change."), page(d.plain!, 340).press); }
  // Said with a number most people can't read, or only in a sentence of the write-up: the picture says it in plain words.
  seen("p = 0.31 in the line about the test", await tips({ title: full, tested: "240 bills, p = 0.31", file: false }));
  seen("only a sentence of the write-up says it", await tips({ title: rose, tested: "", more: "Every table paid once. The rise in tips after the thank-you was not significant.", file: false }));
  // Nothing to warn of.
  { const d = await tips({ title: rose, tested: "240 bills; the gap is unlikely to be chance" }); is("1 must not: their own test found that it is hardly chance", !!d.every && [d.plain, d.every].every((g) => !g || WIDE.every((w) => !times(g, w))), why(d)); }
  { const d = await tips({ title: "Tips were about the same with a thank-you on the bill", tested: "240 bills, half of them after the change" }); is("1 must not: a title that claims no gap leaves the rows\u2019 picture as it was", !!d.plain && WIDE.every((w) => !times(d.plain!, w)), why(d)); }
  { const d = await tips({ title: "A thank-you on the bill made no clear difference to tips", tested: "240 bills, half of them after the change" }); is("1 must not: the title says there is nothing in it", !!d.every && [d.plain, d.every].every((g) => !g || WIDE.every((w) => !times(g, w))), why(d)); }

  // Every form there is, at every size, with a note of its own or none and a long line about the test.
  const bad: string[] = [], recipes: [string, Checked][] = [...Object.entries(made()), ...KINDS.flatMap((k) => [1, 2, 3].flatMap((n): [string, Checked][] => { const g = roll(k, n); return g ? [[`${k} ${n}`, g]] : []; }))], up = "The new way lifted the average by 8% in the end";
  for (const [name, g] of recipes) for (const over of [{ note: undefined, noteOn: undefined }, {}, { tested: "120 of them, picked at random from three places over six weeks last spring, each one counted twice" }]) for (const w of WIDE) { const n = times({ ...g, recipe: { ...g.recipe, title: up, unclear: true, ...over } } as Checked, w); if (n !== 1) bad.push(`${name} at ${w}, ${JSON.stringify(over).slice(0, 30)}: ${n} times`); }
  is(`1 must: ${recipes.length} drawings of every form say it once at each size`, recipes.length > 100 && !bad.length, bad.slice(0, 12));
  { const none1 = recipes.filter(([, g]) => { const { html, drawings } = figure({ ...g, recipe: { ...g.recipe, title: up, unclear: true } } as Checked, WIDE), foot = clean(/<figcaption[\s\S]*?(?=<details)/.exec(html)?.[0] ?? ""); return !foot.includes(DOUBT) && drawings.slice(0, 3).some((d) => !clean(d.svg).includes(DOUBT)); }).map(([k]) => k); is("1 must: a page of three sizes that no script will touch says it at each of them", !none1.length, none1); }

  // Only words that do say it take the caution's place.
  for (const t of ["Zero-waste pots grew taller under red light", "Red light gave basil a better chance of a tall start", "The lucky dip pots grew taller under red light", "Scatter-sown basil grew taller under red light", "Red light grew basil taller in pots too small to hold", "Basil grew taller under red light, but the leaves showed no clear change", "Pots with no clear label grew taller under red light", "Red light beat white by more than chance", "Basil grew taller under red light, not by luck alone"])
    both(`1 must: \u201c${t}\u201d doesn\u2019t say it, so the picture does`, (w) => times(pots({ title: t }), w) === 1, (w) => page(pots({ title: t }), w).shown);
  for (const t of ["Basil grew taller under red light, maybe by chance", "No clear gain from red light", "Basil grew taller under red light, but not significantly", "Basil grew taller under red light, but the gap was too small to tell", "Red light made no real difference to basil", "Red light did no better than chance"])
    both(`1 must not: \u201c${t}\u201d has said it`, (w) => !times(pots({ title: t }), w), (w) => page(pots({ title: t }), w).shown);
  const grew = "Basil grew taller under red light";
  for (const n of ["This dip could be chance", "Too close to the heater", "No clear label on this pot", "The lucky one by the window"]) both(`1 must: the note \u201c${n}\u201d is about something else`, (w) => times(pots({ title: grew, note: n }), w) === 1, (w) => page(pots({ title: grew, note: n }), w).shown);
  for (const n of ["The gap could be chance", "Too close to call", "The lamps can\u2019t be told apart", "Within the usual scatter"]) both(`1 must not: the note \u201c${n}\u201d has said it`, (w) => !times(pots({ title: grew, note: n }), w), (w) => page(pots({ title: grew, note: n }), w).shown);
  // A doubt about another gap in the line about the test leaves this one unsaid.
  both("1 must: the line about the test doubts another gap", (w) => times(pots({ title: grew, tested: "40 pots; the watering gap could be chance" }), w) === 1, (w) => page(pots({ title: grew, tested: "40 pots; the watering gap could be chance" }), w).shown);
  both("1 must not: it doubts this one", (w) => !times(pots({ title: grew, tested: "40 pots; the gap could be chance. Each was watered by hand" }), w) && /the gap could be chance/i.test(page(pots({ title: grew, tested: "40 pots; the gap could be chance. Each was watered by hand" }), w).tested), (w) => page(pots({ title: grew, tested: "40 pots; the gap could be chance. Each was watered by hand" }), w).shown);
}

/* ================ 2. a count said once in view isn't said again ================ */
{
  const words = (g: Checked, w: number) => page(g, w).shown.replace(/ \| /g, " "), of = (tested: string, over: any = {}, n = 20) => pots({ unclear: undefined, tested, ...over }, n), DOTS = "40 pots, one dot each.";
  /** What stands over the picture and what stands under it, at both sizes. */
  const two = (what: string, g: Checked, over: string, under: string) => both(`2 ${what}`, (w) => { const p = page(g, w); return p.over === over && p.tested === under; }, (w) => { const p = page(g, w); return [p.over, p.on, p.tested, p.press]; });
  { const g = of("40 pots, 20 under each lamp; the gap could be chance"); two("must: the pots are counted over the picture, so the line under it says only the rest", g, DOTS, "20 under each lamp; the gap could be chance.");
    both("2 must: the count stands once in view, and isn\u2019t said again behind the press", (w) => words(g, w).match(/\b40\b/g)?.length === 1 && !page(g, w).press.some((t) => /\b40\b/.test(t)), (w) => [words(g, w), page(g, w).press]); }
  two("must: a count in words is the same count", of("Forty pots; twenty under each lamp. Measured at day 21"), DOTS, "Twenty under each lamp. Measured at day 21.");
  two("must: and so is a small one", of("Ten pots, five under each lamp. Measured at day 21", {}, 5), "10 pots, one dot each.", "Five under each lamp. Measured at day 21.");
  two("must: what followed the count can open the line", of("40 pots on two shelves, turned every day"), DOTS, "On two shelves, turned every day.");
  two("must: so can how they were treated", of("40 pots measured at noon for a week, turned every day"), DOTS, "Measured at noon for a week, turned every day.");
  two("must: the count was all it said, so nothing stands under the picture", of("40 pots"), DOTS, "");
  // The line under the picture can't always lose its count. Then the line over it says what a dot is.
  two("must: a sentence that is about them keeps its count", of("40 pots stood on one shelf, turned every day"), "One dot per pot.", "40 pots stood on one shelf, turned every day.");
  two("must: so does one that speaks of them again", of("40 pots, half of them turned every day"), "One dot per pot.", "40 pots, half of them turned every day.");
  two("must: and one that says more than the count", of("40 pots of Genovese basil, 20 under each lamp"), "One dot per pot.", "40 pots of Genovese basil, 20 under each lamp.");
  two("must: the title has the count", of("40 pots, turned every day", { title: "All 40 pots of basil lived, and red light gave the taller ones" }), "One dot per pot.", "Turned every day.");
  // Nothing that is said once is lost.
  two("must not: another count of another thing", of("Two seed trays, 15 weeks from sowing"), DOTS, "Two seed trays, 15 weeks from sowing.");
  two("must not: the same number of something else", of("40 days in one greenhouse, turned every day"), DOTS, "40 days in one greenhouse, turned every day.");
  two("must not: some of them", of("12 pots lost their label, and were sown again"), DOTS, "12 pots lost their label, and were sown again.");
  two("must not: a height isn\u2019t a count", of("Sown together, against the 24 cm shops want", { title: "Red light took basil past the 24 cm shops want" }), DOTS, "Sown together, against the 24 cm shops want.");
  { const f = (over: string, test: string, row = "reading", names: string[] = [], view: string[] = []) => counted(over, test, [row, `${row}s`], names, view);
    const cases: [string, ReturnType<typeof f>, string, string][] = [
      ["must: which readings they are stays over the picture", f("301 readings without thin cloud.", "301 readings on 43 nights, folded onto one cycle"), "301 readings without thin cloud.", "on 43 nights, folded onto one cycle"],
      ["must: a line that is only the count gives way to the one that has it", f("301 readings.", "301 readings on 43 nights, folded onto one cycle"), "", "301 readings on 43 nights, folded onto one cycle"],
      ["must: and so does one that says they are shown", f("62 students shown.", "62 students, desk against another room", "student"), "", "62 students, desk against another room"],
      ["must: wherever in the line that stands", f("19 sites.", "190 pebbles at 19 sites, compared along the beach", "site"), "", "190 pebbles at 19 sites, compared along the beach"],
      ["must: the line on what the marks are has it", f("", "45 cubes, nine for each mix, crushed at 28 days", "cube", [], ["Small dots are the 45 cubes, bars their averages."]), "", "nine for each mix, crushed at 28 days"],
      ["must: each thing measured more than once", f("70 readings from 14 swatches.", "70 readings from 14 swatches, two weeks in a south window"), "70 readings from 14 swatches.", "two weeks in a south window"],
      ["must: a line for each of the bands", f("54 swimmers in 3 age bands, one line for each age band.", "54 swimmers swam twice, with and without a pull buoy", "age band"), "One line per age band.", "54 swimmers swam twice, with and without a pull buoy"],
      ["must not: the sizes of two groups aren\u2019t the count of them all", f("159 calls, one dot each.", "79 personal and 80 service calls, compared on speech rate", "call", ["Personal", "Service"]), "159 calls, one dot each.", "79 personal and 80 service calls, compared on speech rate"],
      ["must not: a line about a part of them", f("24 areas, one dot each.", "10 rise areas against 14 others; the gap could be chance", "area"), "24 areas, one dot each.", "10 rise areas against 14 others; the gap could be chance"],
      ["must not: what is left would lean on what went", f("30 bridges, one dot each.", "30 bridges; the others had no record", "bridge"), "One dot per bridge.", "30 bridges; the others had no record"],
    ];
    for (const [what, got, over, test] of cases) is(`2 ${what}`, got.over === over && got.test === test, got); }
  // Through the whole engine, from a file to the page.
  { const rows = Array.from({ length: 64 }, (_, i) => `S${i + 1},${i % 2 ? "Heavy tray" : "Light tray"},${1 + ((i * 5 + (i % 2)) % 7)}`), d = await graph([file("report.md", "# A heavier tray\n\nEach student held a tray and rated one sentence.\n\n| Tray | Average rating |\n|---|---|\n| Light tray | 3.97 |\n| Heavy tray | 4.06 |\n\nA heavier tray made no clear difference to the rating. 64 students, 32 per group.\n"), file("ratings.csv", `Student,Tray,Rating\n${rows.join("\n")}\n`)],
      { measure: "Average rating", rows: [{ name: "Light tray", values: ["3.97"] }, { name: "Heavy tray", values: ["4.06"] }], rowIs: "tray", rowsAre: "trays", title: "A heavier tray made no clear difference to the rating", tested: "64 students, 32 per group; the gap could be chance" });
    is("2: every rating is drawn", d.every?.recipe.form === "marks" && page(d.every, 720).over === "64 students, one dot each.", why(d)); if (d.every) both("2 must: the engine\u2019s own page says 64 once", (w) => words(d.every!, w).match(/\b64\b/g)?.length === 1 && page(d.every!, w).tested === "32 per group; the gap could be chance.", (w) => words(d.every!, w));
    if (d.plain) both("2 must not: the picture of the two averages has the line whole", (w) => page(d.plain!, w).tested === "64 students, 32 per group; the gap could be chance.", (w) => words(d.plain!, w)); }
}

/* ================ 6. the picture that prints the title's number comes first ================ */
{
  const wave = [-80, 74, -152, 31, -188, 425, -110], day = (i: number) => new Date(Date.UTC(2025, 3, 1) + i * 864e5).toISOString().slice(0, 10);
  /** Seventy evenings at a chip van. The sign goes up on the 36th, and a fair fills seven of the evenings after it. Without the fair, an evening takes £18 more: 4.1%, a hair on a scale that goes to £900. */
  const van = (o: { title: string; note: string; tested: string }) => {
    const rows = Array.from({ length: 70 }, (_, i) => `${day(i)},${((i < 35 ? 440 : i >= 49 && i < 56 ? 640 : 458) + wave[i % 7]!).toFixed(2)},${i < 35 ? "Before the sign" : "With the sign"},${i >= 49 && i < 56 ? "yes" : "no"}`);
    return graph([file("report.md", `# A sign for the chip van\n\nI wrote down the takings every evening for ten weeks. The sign went up on the 36th evening. The town fair was on for seven evenings after that. An evening took 4.1% more once the fair was left out.\n\n| Evenings | Before the sign | With the sign |\n|---|---|---|\n| Every evening | 440.00 | 494.40 |\n| Evenings without the fair | 440.00 | 458.00 |\n\nThe table gives average takings an evening in pounds. ${o.title}. ${o.tested}. ${o.note}.\n`), file("evenings.csv", `date,takings,period,fair\n${rows.join("\n")}\n`)],
      { kind: "pairs", measure: "Average takings an evening, £", across: ["Before the sign", "With the sign"], rows: [{ name: "Every evening", values: ["440.00", "494.40"] }, { name: "Evenings without the fair", values: ["440.00", "458.00"] }], rowIs: "group", rowsAre: "groups", strong: ["Evenings without the fair"], title: o.title, note: { text: o.note, on: "Every evening", at: "With the sign" }, tested: o.tested });
  };
  const SAID = /4\.1% more/, hair = (d: Drawn) => d.misses.some((m) => /^the gap is [12]\.\d% of the scale's width/.test(m.what)), rise = "The sign\u2019s rise shrank to 4.1% without the fair";
  const full = await van({ title: rise, note: "The town fair pushed this up that week", tested: "35 evenings before, 28 after" });
  is("6 must: the gap is a hair on the scale, and the rows' page has no word to spare", !!full.plain && !!full.every && hair(full) && page(full.plain, 720).count >= 40, why(full));
  both("6 must: only the picture of every reading prints the title's 4.1%", (w) => !!full.plain && !!full.every && SAID.test(page(full.every, w).on) && !SAID.test(page(full.plain, w).shown), () => why(full));
  is("6 must: so it comes first", full.show === "every", why(full));
  is("6 must: and the notes say why", full.misses.some((m) => m.id === "show" && m.what === "the title gives 4.1, and only the picture of every reading prints it"), full.misses);
  // One word fewer in the note, and the rows have the room to print it too.
  const roomy = await van({ title: rise, note: "The fair pushed this up", tested: "35 evenings before, 28 after" });
  both("6 must not: the rows print the 4.1% as well", (w) => !!roomy.plain && !!roomy.every && SAID.test(page(roomy.plain, w).on) && SAID.test(page(roomy.every, w).on), () => why(roomy));
  is("6 must not: so nothing changes, and the rows stay first", hair(roomy) && roomy.show === "plain", why(roomy));
  for (const [what, t] of [["a title with no number in it", "The sign\u2019s rise shrank without the fair"], ["a number that neither picture prints", "The sign cost \u00a390 and the fair did most"]] as const) { const d = await van({ title: t, note: "The town fair pushed this up that week", tested: "35 evenings before, 28 after" }); is(`6 must not: ${what} decides nothing`, !!d.plain && !!d.every && hair(d) && d.show === "plain", why(d)); }
}
end();
