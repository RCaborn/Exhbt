/** Four small things put right before the engine went into the app a third time: the glass, the quicker placing of words, a title that says nothing changed, and one way to print a temperature. */
import { again, choose, readAll, settle, type Settled } from "../index";
import { figure } from "../draw/figure";
import { GRAPH_CSS } from "../draw/css";
import { cuts, type Box } from "../draw/place";
import { degrees, fill, unit } from "../draw/text";
import type { Checked } from "../draw/index";
import { filesFor } from "./cases3";
import { CASES4 } from "./cases4";
import { RIGHT4, answer } from "./picks4";
import { end, is } from "./ok";

/* The glass: the site's one recipe. */
{
  const css = GRAPH_CSS, blurs = [...css.matchAll(/(-webkit-)?backdrop-filter:([^;{}()]*(?:\([^)]*\)[^;{}()]*)*)(?=[;}])/g)].map((q) => `${q[1] ?? ""}${q[2]!.trim()}`), glass = css.indexOf("@supports"), solid = css.indexOf("@media (prefers-reduced-transparency:reduce)");
  is("the readout and the handle are the site's glass, -webkit- first, and none where it is asked for", blurs.join(" | ") === "-webkit-blur(9px) saturate(1.7) | blur(9px) saturate(1.7) | -webkit-none | none", blurs.join(" | "));
  is("the blur is only written where the browser has it", /@supports \(\(-webkit-backdrop-filter:blur\(1px\)\) or \(backdrop-filter:blur\(1px\)\)\)\{\.gx-tip,\.gx-grip\{/.test(css));
  is("both are solid before that", css.slice(0, glass).includes(".gx-grip{background:var(--g-ground") && /\.gx-tip\{[^}]*background:var\(--g-ground/.test(css.slice(0, glass)));
  is("both are solid again for less transparency, more contrast and forced colours", solid > glass && /^@media \(prefers-reduced-transparency:reduce\),\(prefers-contrast:more\),\(forced-colors:active\)\{\.gx-tip,\.gx-grip\{background:var\(--g-ground/.test(css.slice(solid)));
  is("neither is on paper", /@media print\{[^@]*\.gx-tip,\.gx-grip[^{}]*\{display:none\}/.test(css));
}

/* The early way out changes no answer: against a line walked in 4,000 steps. */
{
  let a = 7; const d = () => ((a = (a * 48271) % 2147483647) / 2147483647), at = () => Math.round(d() * 200); let wrong = 0, through = 0;
  for (let i = 0; i < 4000; i++) {
    const p = [at(), at(), at(), at()] as const, b: Box = { x: at(), y: at(), w: 4 + at() / 4, h: 4 + at() / 4 }, got = cuts(...p, b); let near = Infinity, inside = false;
    for (let k = 0; k <= 400; k++) { const x = p[0] + ((p[2] - p[0]) * k) / 400, y = p[1] + ((p[3] - p[1]) * k) / 400, off = Math.max(b.x - x, x - b.x - b.w, b.y - y, y - b.y - b.h); if (off <= 0) inside = true; near = Math.min(near, Math.abs(off)); }
    // A line that only grazes a corner can slip between two steps.
    if (got !== inside && near > 1) wrong++; if (got) through++;
  }
  is("4,000 lines and boxes: a line cuts a box where it passes through it", wrong === 0 && through > 400, `${wrong} wrong, ${through} cut`);
}

/* "Did not change", where the rows run from before to after beside the groups, or the file's own column is the change. */
{
  const enc = (t: string) => new TextEncoder().encode(t), jitter = (i: number) => (((i * 37) % 11) - 5) / 5;
  const grip = (gain: [number, number]) => ["Patient,Group,Change in grip (kg)", ...Array.from({ length: 32 }, (_, i) => `P${i + 1},${i % 2 ? "Exercise" : "Usual care"},${(gain[i % 2]! + jitter(i)).toFixed(1)}`)].join("\n");
  const of = async (gain: [number, number]): Promise<Settled> => settle(await readAll([{ name: "grip.csv", bytes: enc(grip(gain)) }, { name: "report.md", bytes: enc("# Do hand exercises help?\n\n## Results\n\nThere was no clear difference in the change in grip between the exercise group and usual care.\n\n## Method\n\nThirty-two patients, measured twice, eight weeks apart.\n") }]));
  const put = (m: Settled, title: string) => { const f = m.facts.find((q) => q.kind === "diff" && q.over === "Group" && q.parts?.[0].kind === "mean")!, p = { form: "nothing" as const, table: "T1", x: "", y: ["Change in grip (kg)"], by: "Group", mark: f.id, title, note: "", tested: "", line: "", names: [] }, o = choose(m, p); return { o, kept: !!o.graph && fill(o.graph.recipe.title, o.graph.recipe) === title, asks: again(m, p, o) }; };
  const up = await of([4, 4.1]), still = await of([0, 0.1]);
  for (const t of ["Grip did not clearly change after eight weeks", "Grip stayed the same in both groups", "Hand exercises left grip unchanged"]) { const q = put(up, t); is(`grip went up in both groups, so this is refused: ${t}`, !q.kept, q.o.misses.map((x) => x.what).join(" | ")); }
  for (const t of ["No clear difference in grip between the two groups", "Exercise made no clear difference to grip"]) { const q = put(up, t); is(`and this is kept: ${t}`, q.kept && q.asks === null, q.o.misses.map((x) => x.what).join(" | ")); }
  const q = put(still, "Grip did not clearly change after eight weeks"); is("grip that stayed put may say so", q.kept, q.o.misses.map((x) => x.what).join(" | "));
  const a = put(up, "Grip did not clearly change after eight weeks").asks ?? "";
  is("the one follow-up message says what was wrong, and what is unclear", a.includes("The rows show it went up. Only the gap between the groups is unclear") && a.split(/\s+/).length <= 90, a);
}

/* A temperature is printed one way. */
{
  is("a unit takes a space, and per cent and an angle don't", unit("60.6", "°C") === "60.6 °C" && unit("4", "°F") === "4 °F" && unit("45", "°") === "45°" && unit("60", "%") === "60%");
  is("a number and its °C are put one way", degrees("from 60.6°C to 58 °C and 4\u00a0°C") === "from 60.6 °C to 58 °C and 4 °C");
  is("a quote keeps the words as they were typed", degrees("“kept at 60°C” she wrote, at 60°C") === "“kept at 60°C” she wrote, at 60 °C" && degrees('"60°C"') === '"60°C"');
  const plain = (g: Checked) => figure(g, [720, 340], { id: "p" }).html.replace(/<[^>]+>/g, " ").replace(/\u00a0/g, " ");
  for (const id of ["a4", "d2"]) { const m = settle(await readAll(filesFor(CASES4.find((c) => c.id === id)!))), q = RIGHT4.find((c) => c[0] === id)!, o = answer(m, q[1]), seen = plain(o.graph!), all = seen.match(/\d[\s\u00a0]?°C/g) ?? []; is(`${id} every temperature on the page is printed one way`, all.length > 0 && all.every((t) => t.slice(1) === " °C"), all.join(" | ")); }
}
end();
