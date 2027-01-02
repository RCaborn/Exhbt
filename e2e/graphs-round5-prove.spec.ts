import { test } from "@playwright/test";
import { is as check } from "./graphs";
import { askAgain, graphOf, planOf } from "../lib/graphs/graph5";
import { fill } from "../components/graphs/draw/text";
import { type InFile } from "../lib/graphs/read";

/**
 * A title is borne out by the rows or by the write-up, or it isn't used without a word: what they go against goes back,
 * and what nobody says goes back once and then is asked about. Made-up work, none of it among the samples.
 */
test("a title's claim is worked out from the rows", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 600));
  const T = (name: string, text: string): InFile => ({ name, bytes: new TextEncoder().encode(text) }) as unknown as InFile;
  type Case = {
    name: string;
    text: string;
    a: Record<string, unknown>;
    /** Borne out: it stands and nothing is asked. */ yes: string[];
    /** The rows or the write-up go against it: code's own title stands. */ no: string[];
    /** Nobody says so: it stands with a question. */ ask: string[];
    tested?: [string, boolean][];
    notes?: [string, string, string | undefined, boolean][];
  };
  const base = { finding: "", strong: [], note: { text: "", on: "", at: "" }, tested: "", file: null, limit: null, leftOut: [] };
  const CASES: Case[] = [
    {
      name: "soup",
      text: "# Which lid keeps soup hot?\n\nI poured the same soup into three flasks and took its temperature after four hours. The cork lid kept it warmest, at 61 °C. The screw lid came next at 55 °C and the open flask fell to 38 °C. I can't say the cork caused it, because the cork flask was also the newest. Anything under 60 °C is too cool to serve.\n\n| Lid | Temperature after four hours (°C) |\n|---|---|\n| Cork | 61 |\n| Screw | 55 |\n| None | 38 |\n",
      a: {
        kind: "dots",
        measure: "Temperature after four hours, °C",
        across: [],
        rows: [
          ["Cork", "61"],
          ["Screw", "55"],
          ["None", "38"],
        ].map(([name, ...values]) => ({ name, values })),
        rowIs: "lid",
        rowsAre: "lids",
        limit: { value: "60", name: "Too cool to serve", on: "values" },
      },
      yes: ["The cork lid kept soup warmest after four hours", "Soup under a cork lid was warmer than under a screw lid"],
      no: [
        "The screw lid kept soup warmest after four hours",
        "Soup under a cork lid was colder than under a screw lid",
        "An outstanding piece of flask research",
        "Every lid kept soup over 60 °C",
      ],
      ask: ["The cork lid caused the soup to stay warm"],
      tested: [
        ["Three flasks, the same soup in each", true],
        ["Three flasks, picked at random", false],
        ["Nine flasks, the same soup in each", false],
      ],
    },
    {
      name: "runs",
      text: "# Running club times\n\nTen of us ran 5 km in March and again in June. The new shoes made no clear difference to anybody's time. The Tuesday group went from 27.4 to 25.1 minutes. The Saturday group went from 26.0 to 26.3 minutes.\n\n| Group | March (min) | June (min) |\n|---|---|---|\n| Tuesday | 27.4 | 25.1 |\n| Saturday | 26.0 | 26.3 |\n",
      a: {
        kind: "pairs",
        measure: "Mean 5 km time, min",
        across: ["March", "June"],
        rows: [
          ["Tuesday", "27.4", "25.1"],
          ["Saturday", "26.0", "26.3"],
        ].map(([name, ...values]) => ({ name, values })),
        rowIs: "group",
        rowsAre: "groups",
      },
      yes: ["The Tuesday group got faster and the Saturday group didn't"],
      no: ["Both groups fell between March and June", "The Tuesday group rose from 27.4 to 25.1 minutes"],
      ask: ["The new shoes made everybody quicker"],
    },
    {
      name: "ferry",
      text: "# Ferry passengers\n\nPassengers on the island ferry went up from 210 in April to 480 in July and came down to 300 by September.\n\n| Month | Passengers |\n|---|---|\n| April | 210 |\n| May | 260 |\n| June | 390 |\n| July | 480 |\n| August | 420 |\n| September | 300 |\n",
      a: {
        kind: "lines",
        measure: "Passengers a day",
        across: ["April", "May", "June", "July", "August", "September"],
        acrossName: "month",
        rows: [{ name: "Island ferry", values: ["210", "260", "390", "480", "420", "300"] }],
        rowIs: "route",
        rowsAre: "routes",
      },
      yes: ["Ferry passengers rose until July and then fell"],
      no: [
        "Ferry passengers fell until July and then rose",
        "Ferry passengers kept rising every month",
        "Ferry passengers rose by the same amount each month",
      ],
      ask: [],
      notes: [
        ["The busiest month", "Island ferry", "July", true],
        ["The quietest month", "Island ferry", "July", false],
        ["A storm stopped sailings", "Island ferry", "August", false],
      ],
    },
    {
      name: "votes",
      text: "# Should the library open on Sundays?\n\nI asked people in the queue. 34 of 40 students said yes, and 12 of 30 staff did.\n\n| Group | Yes | Asked |\n|---|---|---|\n| Students | 34 | 40 |\n| Staff | 12 | 30 |\n",
      a: {
        kind: "shares",
        measure: "People who said yes to Sunday opening",
        across: ["Yes", "Asked"],
        rows: [
          ["Students", "34", "40"],
          ["Staff", "12", "30"],
        ].map(([name, ...values]) => ({ name, values })),
        rowIs: "group",
        rowsAre: "groups",
      },
      yes: ["Most students said yes to Sundays and most staff did not"],
      no: ["Most people in every group said yes to Sundays", "Students and staff said yes in equal numbers"],
      ask: [],
    },
  ];
  for (const c of CASES) {
    const { paper } = await planOf([T("report.md", c.text)]),
      run = (more: Record<string, unknown>) => {
        const a = { ...base, ...c.a, title: c.yes[0], ...more };
        return { d: graphOf(paper.m, paper, a, a), again: askAgain(a, paper) };
      },
      say = (d: ReturnType<typeof graphOf>, k: "title" | "note" | "tested" = "title") => {
        const g = d.plain ?? d.every,
          r = g?.recipe as unknown as Record<string, string> | undefined;
        return r?.[k] ? fill(r[k]!, g!.recipe) : "";
      };
    for (const t of c.yes) {
      const { d } = run({ title: t });
      is(
        `${c.name}: "${t}" stands and nothing is asked`,
        say(d) === t && !d.questions.length && !d.first,
        JSON.stringify([say(d), d.questions, d.misses.map((m) => m.what)]),
      );
    }
    for (const t of c.no) {
      const { d, again } = run({ title: t });
      is(
        `${c.name}: "${t}" goes back, and code's own title takes its place`,
        say(d) !== t && !!again,
        JSON.stringify([say(d), d.misses.map((m) => m.what)]),
      );
    }
    for (const t of c.ask) {
      const { d, again } = run({ title: t });
      is(
        `${c.name}: "${t}" goes back once, then the person is asked before it is published`,
        say(d) !== t || (!!again && !!d.first && d.questions.includes(d.first)),
        JSON.stringify([say(d), d.questions, d.first]),
      );
    }
    for (const [t, keep] of c.tested ?? []) {
      const { d } = run({ tested: t });
      is(
        `${c.name}: the test line "${t}" is ${keep ? "kept" : "left off"}`,
        (say(d, "tested") === t) === keep,
        JSON.stringify([say(d, "tested"), d.misses.map((m) => m.what)]),
      );
    }
    for (const [text, on, at, keep] of c.notes ?? []) {
      const { d } = run({ note: { text, on, at: at ?? "" } });
      is(
        `${c.name}: the note "${text}" is ${keep ? "kept" : "left off"}`,
        (say(d, "note") === text) === keep,
        JSON.stringify([say(d, "note"), d.misses.map((m) => m.what)]),
      );
    }
  }
});
