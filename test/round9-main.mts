/** Round nine, the shared rules: a year inside a block of years, and who answered a set of statements. Every project here is made up for this file. */
import { end, is as check } from "./ok";
import { graphOf, planOf } from "../graph5";
import type { Checked } from "../draw";
import { fill } from "../draw/text";
import { formOf, read } from "../forms/all";

const is = (what: string, good: boolean, got?: unknown) => check(what, good, got === undefined ? "" : typeof got === "string" ? got : JSON.stringify(got));
const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any, none = { table: "", form: "", x: "", y: [], by: "" };
const answer = (a: object) => ({ kind: "lines", rowIs: "", rowsAre: "", across: [], acrossName: "", strong: [], limit: { value: "", name: "", on: "" }, note: { text: "", on: "", at: "" }, tested: "", file: none, ...a });
const title = (g?: Checked | null) => (g ? fill(g.recipe.title, g.recipe) : "");

/* ---- blocks of years ---- */
const BLOCKS = ["1800-04", "1805-09", "1810-14", "1815-19", "1820-24", "1825-29"], MADE = [40, 52, 47, 66, 71, 90], SOLD = [45, 41, 58, 50, 55, 61];
const pots = `# Pots\n\nI counted the pots a village made and sold in each five-year block. Pots made stayed ahead of pots sold from 1815.\n\n| | ${BLOCKS.join(" | ")} |\n|${"---|".repeat(7)}\n| Made | ${MADE.join(" | ")} |\n| Sold | ${SOLD.join(" | ")} |\n`;
const draw = async (t: string) => { const { paper } = await planOf([file("report.md", pots)]); return graphOf(paper.m, paper, answer({ finding: t, title: t, measure: "Pots", across: BLOCKS, acrossName: "Years", rows: [["Made", MADE], ["Sold", SOLD]].map(([name, v]) => ({ name, values: (v as number[]).map(String) })), rowIs: "count", rowsAre: "counts", strong: ["Made"] })).plain; };
const TRUE = "Made stayed ahead of sold in every block from 1815", FALSE = "Made stayed ahead of sold in every block from 1805";
is("a year names the block it falls in, so a title that's true from there on stands", title(await draw(TRUE)) === TRUE, title(await draw(TRUE)));
is("and one that isn't gives way", title(await draw(FALSE)) !== FALSE, title(await draw(FALSE)));
is("a year inside a block counts as that block", title(await draw("Made stayed ahead of sold in every block from 1817")) !== "" && title(await draw("Made stayed ahead of sold in every block from 1812")) !== "Made stayed ahead of sold in every block from 1812");

/* ---- who answered ---- */
const SAID = ["Strongly disagree", "Disagree", "Neither agree nor disagree", "Agree", "Strongly agree"];
const S = ["The room was warm enough", "I could hear the speaker", "I would come again"], csv = [["Person", ...S], ...Array.from({ length: 30 }, (_, i) => [`P${i + 1}`, ...S.map((_, j) => SAID[Math.max(0, Math.min(4, 4 - j - ((i * (j + 3)) % 3)))]!)])].map((r) => r.join(",")).join("\n");
const { paper } = await planOf([file("report.md", "# Talks\n\nI asked 30 visitors how far they agreed with three statements after a talk."), file("answers.csv", csv)]), offer = paper.offers?.find((o) => o.form === "scale");
is("three statements rated by thirty people are offered on their scale", !!offer, paper.offers?.map((o) => o.says).join(" | "));
for (const rowsAre of ["statements", "survey questions", "", "visitors"]) { const g = graphOf(paper.m, paper, answer({ kind: "picture", title: "Fewest agreed that they would come again", finding: "Fewest agreed that they would come again", measure: "Agreement", rowIs: rowsAre.replace(/s$/, ""), rowsAre, rows: [], strong: ["I would come again"], file: { ...none, form: offer?.id ?? "" } })).every, says = g ? formOf("scale")!.count(read(g), false) : ""; is(`the line under the title counts people and not ${rowsAre || "rows"}`, /30 visitors/.test(says) && !/30 (?:statement|survey|question)/.test(says), says); }
end();
