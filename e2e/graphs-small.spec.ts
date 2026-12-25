import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TITLE_ASK, choose, readAll, settle, type Outcome } from "../lib/graphs";
import { is } from "./graphs";
import { SMALL } from "./fixtures/graphs/cases/where";

/** Eleven small made-up projects and a few lines of prose. Each was got wrong once. */
test("small projects that were each got wrong once", async () => {
  const at = (f: string) => new Uint8Array(readFileSync(join(SMALL, f)));
  const say = (o: Outcome) => {
    const r = o.graph?.recipe;
    return r ? r.title.replace(/\{([FS]\d+)\}/g, (_, i) => [...r.facts, ...r.stated].find((q) => q.id === i)?.text ?? "??") : "";
  };
  /* The form, the label over it, and the numbers it must still carry. Until round three code wrote these titles as claims
   ("Time averaged 184 s at temp 20, 15 s at 60"). Then it wrote a label and asked for the claim. Since round eleven
   it says what its own marks show, with their numbers, where the facts bear every word out, and asks only where it can't: SAYS holds the ones it says itself. */
  const SAYS = new Set(["a", "d", "e", "i", "j", "k"]);
  const WANT: Record<string, [string, string, string[]]> = {
    a: ["marks", "Time fell from 184 s at temperature 20 to 15 s at temperature 60", ["184 s", "15 s"]], // four trial columns are one spread
    b: ["shares", "Uses careers service by year of study", ["9 of 40", "27 of 36"]], // respondent numbers aren't measured
    c: ["marks", "VO2 post minus pre for each runner", ["16 of 18"]], // each runner's own change
    d: ["marks", "Electricity averaged 211 kWh before Jan 2024 and 165 kWh from Jan 2024", ["211 kWh", "165 kWh"]],
    e: ["marks", "Compost gave 19.2 cm and liquid feed 18.8 cm", ["13.5 cm", "18.8 cm"]], // "None" is the control, not a gap
    f: ["cloud", "Sleep and evening screen for each student", ["−0.77"]], // what was set goes across
    g: ["time", "Gate count by date", ["605", "341"]], // a stretch, never "then"
    i: ["time", "Hove sold £3,343 a month on average and Lewes sold £3,771", ["£3,343", "£3,771"]], // two columns, a line each
    j: ["nothing", "No clear difference in words recalled, 60.4% for baseline and 60.9% for music", ["60.4%", "60.9%"]], // the write-up says so, and the rows agree
    k: ["marks", "Spend was highest for Rent, £509.01, and lowest for Books, £24.49", ["£509.01", "£88.47"]], // gbp in a heading is pounds
    h: ["marks", "Answers by “How often do you use it?”", ["3.4", "2.6"]], // marks out of five are measured
  };
  for (const [k, [form, title, nums]] of Object.entries(WANT)) {
    const m = settle(await readAll([`${k}.csv`, `${k}.md`].map((name) => ({ name, bytes: at(name) })))),
      o = choose(m),
      r = o.graph?.recipe,
      table = r?.table;
    // The numbers are the drawn table's own, worked out from its rows, and in reach of the model by an id.
    const has = nums.filter((n) =>
      m.facts.some(
        (f) =>
          f.table === table &&
          (n.includes(" of ") ? `${f.value} of ${f.of}` === n : f.text === n) &&
          f.cols.some((c) => r!.y.concat(r!.x ?? []).includes(c)),
      ),
    );
    is(
      `${k}: ${title}`,
      r?.form === form && say(o) === title && !o.unsure && o.questions.includes(TITLE_ASK) !== SAYS.has(k),
      `${r?.form} "${say(o)}" ${JSON.stringify(o.questions)}`,
    );
    is(
      `${k}: ${nums.join(" and ")}`,
      has.length === nums.length,
      `${has} from ${m.facts
        .filter((f) => f.table === table)
        .slice(0, 40)
        .map((f) => f.text)}`,
    );
    if (k === "i")
      is(
        "i: the write-up's own sentence is offered as the title",
        o.suggest === "Hove sold £3,343 a month on average and Lewes sold £3,771",
        o.suggest,
      );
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
  {
    const d = o.graph?.data,
      r = o.graph?.recipe;
    is("names with two units on a line are a table", !!d && d.rows === 4 && r?.small !== undefined, `${say(o)} ${JSON.stringify(d)?.slice(0, 200)}`);
  }
});
