import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { choose, readAll, settle, type Outcome } from "../lib/graphs";
import { FIXTURES, is } from "./graphs";
import { join } from "node:path";

/** Eleven small made-up projects and a few lines of prose. Each was got wrong once. */
test("small projects that were each got wrong once", async () => {
  const at = (f: string) => new Uint8Array(readFileSync(join(FIXTURES, "small", f)));
  const say = (o: Outcome) => {
    const r = o.graph?.recipe;
    return r ? r.title.replace(/\{([FS]\d+)\}/g, (_, i) => [...r.facts, ...r.stated].find((q) => q.id === i)?.text ?? "??") : "";
  };
  const WANT: Record<string, [string, string]> = {
    a: ["marks", "Time averaged 184 s at temp 20, 15 s at 60"], // four trial columns are one spread
    b: ["shares", "9 of 40 for First year, 27 of 36 for Final year"], // respondent numbers aren't measured
    c: ["marks", "16 of 18 had VO2 post above VO2 pre"], // each runner's own change
    d: ["marks", "Electricity averaged 211 kWh before Jan 2024, 165 kWh from Jan 2024"],
    e: ["marks", "Height gain averaged 13.5 cm for None, 18.8 cm for Liquid feed"], // "None" is the control, not a gap
    f: ["cloud", "Sleep and evening screen have a correlation of −0.77"], // what was set goes across
    g: ["time", "Gate count averaged 605 from 12 to 25 May, 341 otherwise"], // a stretch, never "then"
    i: ["time", "Hove sold £3,343 a month on average and Lewes sold £3,771"], // two columns, a line each
    j: ["nothing", "No clear difference in words recalled between Baseline and Music"], // the write-up says so, and the rows agree
    k: ["marks", "Spend averaged £509.01 for Rent, £88.47 for Going out"], // gbp in a heading is pounds
    h: ["marks", "Answers averaged 3.4 for Weekly, 2.6 for Less often"], // marks out of five are measured
  };
  for (const [k, [form, title]] of Object.entries(WANT)) {
    const o = choose(settle(await readAll([`${k}.csv`, `${k}.md`].map((name) => ({ name, bytes: at(name) })))));
    is(`${k}: ${title}`, o.graph?.recipe.form === form && say(o) === title && !o.unsure, `${o.graph?.recipe.form} "${say(o)}"`);
  }
  const prose = async (s: string) => choose(settle(await readAll([{ name: "r.md", bytes: new TextEncoder().encode(s) }])));
  let o = await prose("In our survey, 91% of members were happy with the sessions, up from 64% the year before.\n");
  is(
    "up from: before comes first, and the label is sure",
    o.graph?.recipe.y.map((i) => o.graph!.recipe.names[i]).join() === "Before,After" && o.graph.recipe.stated.map((s) => s.value).join() === "64,91",
    JSON.stringify(o.graph?.recipe),
  );
  o = await prose("The mean distance was 18.4 km, km and the median 12.7 km, across all 312 areas we had.\n");
  is("two numbers with no sure label: no graph, only questions", o.graph === null && o.questions.length > 0, say(o));
  o = await prose(
    `Results:\n\n${["A: 4.5 hours, 312 ms", "B: 5.0 hours, 298 ms", "C: 6.0 hours, 281 ms", "D: 7.5 hours, 259 ms"].map((l) => `Volunteer ${l}`).join("\n")}\n`,
  );
  is("names with two units on a line are a table", o.graph?.recipe.stated.map((s) => s.value).join() === "312,298,281,259", say(o));
});
