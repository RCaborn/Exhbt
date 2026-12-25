import { test } from "@playwright/test";
import { FOUND_ASK, askAgain, faults, graphOf, planOf } from "../lib/graphs/graph5";
import { copied } from "../lib/graphs/copied";
import { figure } from "../components/graphs/draw/figure";
import { layout, type Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { PLOT_LIMITS, RecipeSchema } from "../lib/graphs/recipe";
import { type Drawn } from "../lib/graphs/plan";
import { is } from "./graphs";
import { rng } from "./fixtures/graphs/cases/round5-random";

/**
 * From files to a graph, whatever comes back from the model: a true answer, a bent one, rubbish, two answers, none.
 * Made-up projects, none of them among the 48.
 */
test("from the answer to the graph, whole", async () => {
  test.setTimeout(240_000);
  const T = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) }),
    BASE = {
      finding: "",
      kind: "dots",
      measure: "",
      across: [] as string[],
      acrossName: "",
      rows: [] as { name: string; values: string[] }[],
      rowIs: "",
      rowsAre: "",
      strong: [] as string[],
      limit: { value: "", name: "", on: "" },
      title: "",
      note: { text: "", on: "", at: "" },
      tested: "",
      file: { table: "", form: "", x: "", y: [] as string[], by: "" },
    };
  type Ans = Partial<typeof BASE>;
  const answer = (a: Ans) => ({ ...BASE, ...a }),
    words = (g?: Checked) => (g ? fill(g.recipe.title, g.recipe) : ""),
    printed = (g?: Checked) =>
      g
        ? figure(g, [720], {})
            .html.replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
        : "";
  /** What must hold of anything graphOf gives back. */
  function sound(name: string, d: Drawn): void {
    is(`${name}: shows what it has`, d.show === "none" ? !d.every && !d.plain : !!d[d.show], d.show);
    is(
      `${name}: at most three questions, none twice`,
      d.questions.length <= PLOT_LIMITS.questions &&
        new Set(d.questions).size === d.questions.length &&
        d.questions.every((q) => typeof q === "string" && q.trim().length > 5 && q.split(/\s+/).length <= 32),
      d.questions.join(" / "),
    );
    for (const g of [d.every, d.plain])
      if (g) {
        is(`${name}: a recipe that can be stored`, RecipeSchema.safeParse(JSON.parse(JSON.stringify(g.recipe))).success);
        for (const w of [340, 720]) is(`${name}: draws at ${w}`, layout(g, w).svg.length > 200);
        is(`${name}: no slot is left open`, !/\{[FS]\d+\}|undefined|NaN|\[object/.test(printed(g)), printed(g).slice(0, 300));
      }
  }

  /* ---------------- one small project, answered every way ---------------- */

  const kettle = [
    T(
      "report.md",
      "# Descaling\n\nI timed five kettles boiling one litre before and after descaling. The office kettle gained most, from 231 to 178 seconds. The new one hardly changed.\n\n| Kettle | Before (s) | After (s) |\n|---|---|---|\n| Office | 231 | 178 |\n| Kitchen | 204 | 181 |\n| Attic | 198 | 183 |\n| Workshop | 212 | 187 |\n| New one | 176 | 175 |\n",
    ),
  ];
  const right = answer({
    finding: "Descaling made the office kettle boil 53 seconds sooner.",
    kind: "pairs",
    measure: "Time to boil one litre, s",
    across: ["Before", "After"],
    rows: [
      ["Office", "231", "178"],
      ["Kitchen", "204", "181"],
      ["Attic", "198", "183"],
      ["Workshop", "212", "187"],
      ["New one", "176", "175"],
    ].map(([name, ...values]) => ({ name: name!, values })),
    rowIs: "kettle",
    rowsAre: "kettles",
    strong: ["Office"],
    title: "Descaling helped the office kettle most",
    note: { text: "Boiled soonest after descaling", on: "New one", at: "After" },
    tested: "five kettles, one litre each, before and after",
  });
  const put = (i: number, j: number, v: string, more: Ans = {}) => {
    const a = structuredClone({ ...right, ...more });
    a.rows[i]!.values[j] = v;
    return a;
  };
  {
    const { system, user, paper } = await planOf(kettle),
      go = (a: unknown, b?: unknown) => graphOf(paper.m, paper, a, b),
      d = go(right);
    is(
      "the message holds the rules, the write-up and its table",
      /Answer with one object/.test(system) && /five kettles/.test(user) && /Office/.test(user),
    );
    sound("kettles", d);
    is(
      "a true answer is drawn as given, and nothing is asked",
      d.show === "plain" &&
        words(d.plain) === right.title &&
        !d.questions.length &&
        d.misses.every((m) => m.id !== "broke") &&
        askAgain(right, paper) === null,
      JSON.stringify(d.misses),
    );
    is(
      "the same answer as text, and in a fence, is the same graph",
      ["", "```json\n"].every((f) => JSON.stringify(go(`${f}${JSON.stringify(right)}${f && "\n```"}`).plain) === JSON.stringify(d.plain)),
    );
    is("asked twice over, it gives the same", JSON.stringify(go(right)) === JSON.stringify(d));

    // A number that isn't there: sent back once, and the answer that comes right wins.
    const bad = put(1, 1, "118"),
      more = askAgain(bad, paper);
    is("a number that isn't there goes back, by name", /"118" for Kitchen, After isn't in the source/.test(more ?? ""), more ?? "null");
    is(
      "the second answer is taken when it is right",
      JSON.stringify(go(bad, right).plain) === JSON.stringify(d.plain) && !go(bad, right).questions.length,
    );
    is(
      "the first is kept when the second is worse",
      JSON.stringify(go(right, bad).plain) === JSON.stringify(d.plain) &&
        go(bad, "I can't do that").show === "plain" &&
        go(right, { kind: "none" }).show === "plain",
    );
    // Still wrong: nothing made up is drawn, and the person is asked.
    const still = go(bad, bad);
    sound("still wrong", still);
    is(
      "a number that never came right is a gap, and a question",
      still.show === "plain" &&
        !printed(still.plain).includes("118") &&
        /^Which number is right for Kitchen, After\? We read 118, which isn't in your files\.$/.test(still.questions[0] ?? ""),
      `${still.questions} ${printed(still.plain).slice(0, 200)}`,
    );
    is(
      "and code doesn't draw the number it thinks belongs there",
      !!still.plain?.data?.cols.some((c) => c.v?.[1] === null),
      JSON.stringify(still.plain?.data),
    );
    const moved = go(put(0, 1, "183"));
    is(
      "a number from another row is a gap, and says whose it is",
      !!moved.questions[0]?.includes("your files give for Attic"),
      moved.questions.join(),
    );
    const many = structuredClone(right);
    many.rows.forEach((r) => (r.values[1] = "9".repeat(3)));
    const lost = go(many);
    sound("most of it wrong", lost);
    is(
      "an answer with most of its numbers wrong isn't drawn from",
      !printed(lost.plain ?? lost.every).includes("999") && lost.misses.some((m) => m.id === "code" || m.id === "shape"),
      JSON.stringify(lost.misses),
    );
    is(
      "none is an answer",
      (() => {
        const n = go({ ...BASE, kind: "none" });
        return n.show === "none" && !n.questions.length;
      })(),
    );
    is(
      "faults count what is wrong",
      faults(copied(right, paper)) === 0 &&
        faults(copied(bad, paper)) > 0 &&
        faults(copied("?", paper)) > faults(copied(bad, paper)) &&
        faults(copied({ ...BASE, kind: "none" }, paper)) < faults(copied("?", paper)),
    );

    /* Anything at all may be handed to it. */
    const loop: Record<string, unknown> = { ...right };
    loop.rows = [loop];
    const thrower = new Proxy(
      {},
      {
        get() {
          throw new Error("no");
        },
        ownKeys() {
          throw new Error("no");
        },
      },
    );
    const junk: [string, unknown][] = [
      ["nothing", undefined],
      ["null", null],
      ["a number", 7],
      ["not a number", NaN],
      ["a word", "no"],
      ["an empty string", ""],
      ["half an object", '{"kind":"pairs","rows":[{"name":'],
      ["an empty object", {}],
      ["an empty list", []],
      ["a list of answers", [right, right]],
      ["a function", () => 1],
      ["a loop", loop],
      ["an object that throws", thrower],
      ["a symbol", Symbol("x")],
      ["a big number", BigInt(10) ** BigInt(40)],
      ["words for lists", { ...right, across: "Before and After", rows: "Office 231 178", strong: "Office", limit: "none", note: "x" }],
      ["maps for rows", { ...right, rows: { Office: { Before: "231", After: 178 }, Kitchen: ["204", "181"], constructor: ["212", "187"] } }],
      [
        "inherited names",
        { ...right, kind: "constructor", measure: "toString", rowIs: "__proto__", rowsAre: "constructor", across: ["constructor", "hasOwnProperty"] },
      ],
      ["ten thousand rows", { ...right, rows: Array.from({ length: 10_000 }, (_, i) => ({ name: `Row ${i}`, values: [String(i), String(i + 1)] })) }],
      [
        "a name of a million letters",
        { ...right, title: "a ".repeat(50_000), rows: [{ name: "x".repeat(200_000), values: ["231", "178"] }, ...right.rows.slice(1)] },
      ],
      ["nothing but signs", { ...right, title: "{F1}{S9}<b>=!&", measure: "((((", note: { text: "{F1}", on: "{F2}", at: "[" }, tested: "\\" }],
    ];
    for (const [n, a] of junk) {
      for (const pair of [[a], [a, a], [right, a], [a, right]]) {
        let g: Drawn | null = null,
          why = "";
        const t = performance.now();
        try {
          g = go(pair[0], pair[1]);
          askAgain(a, paper);
        } catch (e) {
          why = String(e);
        }
        is(`${n}: never throws`, !!g, why);
        is(`${n}: in good time`, performance.now() - t < 1500, String(performance.now() - t));
        if (g) sound(n, g);
      }
    }
    is(
      "with nothing to go on, code's own choice or one question",
      (() => {
        const g = go(undefined);
        return g.show !== "none" || g.questions.length === 1;
      })(),
    );
    for (const [n, m, p] of [
      ["no material", undefined, paper],
      ["no paper", paper.m, undefined],
      ["neither", null, null],
      ["an empty paper", {}, {}],
    ] as [string, never, never][]) {
      let g: Drawn | null = null;
      try {
        g = graphOf(m, p, right);
      } catch {
        /* it must not */
      }
      is(`${n}: never throws`, !!g);
      if (g) sound(n, g);
    }

    /* Every field, one at a time, swapped for something of the wrong kind. */
    const r = rng(515),
      odd: unknown[] = [
        null,
        undefined,
        0,
        -1,
        NaN,
        "",
        " ",
        "\u0000",
        "=",
        "constructor",
        "\ud800",
        [],
        {},
        [[]],
        [null],
        { name: null },
        true,
        "9".repeat(400),
        ["a", ["b", { c: 1 }]],
      ],
      paths: [string, (string | number)[]][] = Object.keys(right)
        .map((k) => [k, [k]] as [string, string[]])
        .concat([
          ["a row", ["rows", 1]],
          ["a name", ["rows", 1, "name"]],
          ["values", ["rows", 1, "values"]],
          ["a value", ["rows", 1, "values", 0]],
          ["a limit", ["limit", "value"]],
          ["a note", ["note", "text"]],
          ["its row", ["note", "on"]],
          ["its place", ["note", "at"]],
          ["a name across", ["across", 0]],
          ["a table", ["file", "table"]],
          ["y", ["file", "y"]],
        ] as never);
    let broke = 0,
      tried = 0;
    for (const [, path] of paths)
      for (const v of odd) {
        const a = structuredClone(right) as never as Record<string, never>;
        let at: Record<string, unknown> = a;
        for (const k of path.slice(0, -1)) at = at[k] as Record<string, unknown>;
        at[path.at(-1)!] = v;
        tried++;
        try {
          const g = go(a);
          if (g.show !== "none") for (const w of [340, 720]) layout(g[g.show]!, w);
        } catch {
          broke++;
        }
      }
    is(`${tried} answers with one field of the wrong kind: none throws`, broke === 0, String(broke));
    let threw = 0;
    for (let n = 0; n < 150; n++) {
      const s = JSON.stringify(right),
        a = Math.floor(r() * s.length),
        b = Math.floor(r() * 30);
      try {
        go(s.slice(0, a) + s.slice(a + b));
        go(s.slice(0, a) + String.fromCharCode(33 + Math.floor(r() * 90)) + s.slice(a));
      } catch {
        threw++;
      }
    }
    is("three hundred answers cut or scratched: none throws", threw === 0, String(threw));
  }

  /* ---------------- files that can't be read, and none at all ---------------- */
  for (const [n, files] of [
    ["no files", []],
    ["a file of nothing", [T("a.csv", "")]],
    ["noise", [{ name: "x.xlsx", bytes: new Uint8Array(400).map((_, i) => (i * 97) % 256) }]],
    ["a zip that isn't one", [{ name: "x.xlsx", bytes: new TextEncoder().encode("PK\u0003\u0004 and no more") }]],
    ["a broken notebook", [T("x.ipynb", '{"cells": [')]],
    ["a file with no name", [T("", "a,b\n1,2")]],
    ["not a file", [null]],
    ["not a list", null],
    ["good beside bad", [null, ...kettle]],
  ] as [string, never][]) {
    let ok = false,
      why = "";
    try {
      const { user, paper } = await planOf(files),
        d = graphOf(paper.m, paper, right);
      sound(n, d);
      ok = typeof user === "string";
      if (n === "good beside bad")
        is("the good file is still read", d.show === "plain" && paper.cut.some((c) => /can't be read/.test(c)), JSON.stringify(paper.cut));
    } catch (e) {
      why = String((e as Error).stack).slice(0, 300);
    }
    is(`${n}: never throws`, ok, why);
  }

  /* ---------------- when the answer can't be used, code's own choice, and never a guess ---------------- */
  {
    // Every number the write-up says it found comes back from the file, so code can draw it without the model.
    const r = rng(77),
      rows = Array.from({ length: 60 }, (_, i) => {
        const w = i % 2 ? "Rough" : "Smooth";
        return [i + 1, w, (w === "Rough" ? 31 : 22) + Math.round((r() - 0.5) * 80) / 10];
      }),
      avg = (w: string) => {
        const v = rows.filter((x) => x[1] === w).map((x) => Number(x[2]));
        return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1);
      };
    const slope = [
      T(
        "report.md",
        `# Does a rough board hold a block for longer?\n\nI tilted a board until a block slid, 30 times on rough wood and 30 on smooth.\n\n## Results\n\nThe block slid at a mean angle of ${avg("Rough")} degrees on rough wood and ${avg("Smooth")} degrees on smooth wood.\n`,
      ),
      T("angles.csv", `try,surface,angle (degrees)\n${rows.map((x) => x.join(",")).join("\n")}`),
    ];
    const { paper } = await planOf(slope),
      d = graphOf(paper.m, paper, "sorry");
    sound("code's own choice", d);
    is(
      "an answer nobody can use gives way to code's own choice",
      d.show !== "none" && d.misses.some((m) => m.id === "code") && printed(d[d.show as "every"]).includes(avg("Rough")),
      `${d.show} ${JSON.stringify(d.misses)}`,
    );
    const own = graphOf(
      paper.m,
      paper,
      answer({
        finding: "x",
        kind: "dots",
        measure: "Angle at which the block slid, degrees",
        rows: [
          { name: "Rough", values: [avg("Rough")] },
          { name: "Smooth", values: [avg("Smooth")] },
        ],
        rowIs: "surface",
        rowsAre: "surfaces",
        title: "Rough wood held the block to a steeper angle",
      }),
    );
    sound("every slide", own);
    is(
      "the two averages are drawn over all sixty slides",
      own.show === "every" && own.behind?.n === 60 && words(own.every) === "Rough wood held the block to a steeper angle" && !!own.plain,
      `${own.show} ${own.behind?.n} ${words(own.every)} ${JSON.stringify(own.misses)}`,
    );
    // The model names a view of the long file, and gives no rows.
    const view = graphOf(
      paper.m,
      paper,
      answer({
        kind: "dots",
        title: "Rough wood held the block to a steeper angle",
        file: { table: "T1", form: "marks", x: "", y: ["angle (degrees)"], by: "surface" },
      }),
    );
    sound("a view of the file", view);
    is(
      "a view of a file is drawn from the file",
      view.show === "every" && view.every?.data?.rows === 60,
      `${view.show} ${JSON.stringify(view.misses)}`,
    );
  }
  {
    const { paper } = await planOf([
      T(
        "essay.md",
        "# On keeping promises\n\nA promise binds because the other person has begun to rely on it. Hume thought so in 1739, and I agree with half of it.\n",
      ),
    ]);
    const none = graphOf(paper.m, paper, answer({ kind: "none" })),
      rubbish = graphOf(paper.m, paper, "{}");
    is("an essay with no result has no graph and no question", none.show === "none" && !none.questions.length);
    is(
      "rubbish over an essay is no graph and one question",
      rubbish.show === "none" && rubbish.questions.join() === FOUND_ASK,
      JSON.stringify(rubbish),
    );
  }
  {
    // The write-up and its table don't agree. Both are the person's own, so the person says.
    const { paper } = await planOf([
      T(
        "report.md",
        "# Seeds\n\nCress came up fastest on felt: 41 of the seeds on felt had sprouted by day four, against 27 on soil.\n\n| Bed | Sprouted by day 4 |\n|---|---|\n| Felt | 44 |\n| Soil | 27 |\n| Sand | 12 |\n",
      ),
    ]);
    const d = graphOf(
      paper.m,
      paper,
      answer({
        kind: "dots",
        measure: "Seeds sprouted by day 4",
        rows: [
          { name: "Felt", values: ["41"] },
          { name: "Soil", values: ["27"] },
          { name: "Sand", values: ["12"] },
        ],
        rowIs: "bed",
        rowsAre: "beds",
        strong: ["Felt"],
        title: "Cress came up fastest on felt",
      }),
    );
    sound("two numbers for one thing", d);
    is(
      "two numbers for one thing are asked about, once",
      d.questions.length === 1 && /41/.test(d.questions[0]!) && /44/.test(d.questions[0]!) && /Which is right\?$/.test(d.questions[0]!),
      JSON.stringify([d.questions, d.misses]),
    );
  }
});
