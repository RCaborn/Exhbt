/**
 * What fresh readers still found after round six, each as a rule held to what a reader sees at both sizes.
 * Every project here is made up for this file. Each rule has cases that must change and cases that must not.
 */
import { end, is as check } from "./ok";
import { graphOf, planOf } from "../graph5";
import type { Checked } from "../draw";
import { countWords, figure } from "../draw/figure";
import { fill } from "../draw/text";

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
