import { test } from "@playwright/test";
import { join } from "node:path";
import { WHOLES, graphOf, lookAt, planOf } from "../lib/graphs/graph5";
import { exceptNamed, exceptionIn, marksOf, means, onlyTitle, tallied } from "../lib/graphs/means";
import { type Checked } from "../components/graphs/draw";
import { type Copied } from "../lib/graphs/plan";
import { mend } from "../lib/graphs/mend";
import { twice } from "../lib/graphs/twice";
import { is as check } from "./graphs";

/** Round seven's gate: what a line may join, and what a finished picture has to say. */
test("what a line may join, and what a finished picture has to say", async () => {
  const is = (what: string, got: unknown, want: unknown) =>
    check(what, JSON.stringify(got) === JSON.stringify(want), `${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
  const cell = (v: number) => ({ v, dp: 0, text: String(v) });
  const pair = (a: string, b: string, rowIs = "thing", n = 6): Copied => ({
    kind: "pairs",
    measure: "Amount",
    across: [{ name: a }, { name: b }],
    rows: Array.from({ length: n }, (_, i) => ({ name: `R${i + 1}`, cells: [cell(3 + i), cell(5 + i)] })),
    rowIs,
    rowsAre: `${rowIs}s`,
    strong: [],
    title: "T",
    from: { kind: "typed", file: "" },
    leftOut: [],
  });

  /* ---------------- M1: a line joins one thing measured twice ---------------- */
  const YES: [string, string][] = [
    ["Before", "After"],
    ["Before the lids", "After the lids"],
    ["No radio", "Radio on"],
    ["Without mulch", "With mulch"],
    ["Kettle off", "Kettle on"],
    ["January", "March"],
    ["Cycle 1 (Jan)", "Cycle 2 (Mar)"],
    ["2019", "2024"],
    ["FY2020", "FY2024"],
    ["Model A", "Model B"],
    ["Version 1", "Version 2"],
    ["First draft", "Final draft"],
    ["First design", "Final design"],
    ["Week 1", "Week 12"],
    ["10 °C", "20 °C"],
    ["Baseline", "Follow-up"],
    ["Pre-test", "Post-test"],
    ["Audit 1 (Sept)", "Audit 2 (Nov)"],
    ["12 Jan", "16 March"],
    ["No cache", "Cache"],
    ["Standard mix", "Lime added"],
    ["Morning", "Evening"],
    ["Old timetable", "New timetable"].map((s) => s.replace("timetable", "version")) as [string, string],
    ["Start", "End"],
    ["09:00", "17:00"],
    ["Pupils before", "Pupils after"],
  ];
  for (const [a, b] of YES) is(`${a} / ${b}`, twice(pair(a, b)), true);
  const NO: [string, string][] = [
    ["Politics and world", "Crime and courts"],
    ["16 to 30 (44 people)", "55 and over (42 people)"],
    ["Men", "Women"],
    ["Whole contract", "Cancellation clause"],
    ["Work done, J", "Energy given back, J"],
    ["Share of children", "Share of yard"],
    ["School A", "School B"],
    ["Year 7", "Year 11"],
    ["Class 1", "Class 2"],
    ["Smokers", "Non-smokers"],
    ["Under 25s", "Over 65s"],
    ["Early risers", "Late risers"],
    ["Old houses", "New houses"],
    ["Rent", "Food"],
    ["Rain", "Wind"],
    ["Slow", "Fast"],
    ["London", "Leeds"],
    ["Students with a job", "Students without a job"],
    ["Group 1", "Group 2"],
    ["Hours asleep", "Hours at work"],
    ["Urban", "Rural"],
    ["1 bedroom", "3 bedrooms"],
    ["Hands up", "Name sticks"],
    ["Goniometer", "Phone app"],
    ["Protein", "Fat"],
  ];
  for (const [a, b] of NO) is(`${a} / ${b}`, twice(pair(a, b)), false);
  is("two groups' answers", twice(pair("With a degree (30 people)", "Without a degree (41 people)", "question")), false);
  /* What the write-up says was done to each row settles names that don't. */
  is("each rower did both", twice(pair("Fast start", "Even pace", "rower", 12), "Each rower did two tests, seven days apart."), true);
  is(
    "the same knee",
    twice(pair("Goniometer", "Phone app", "knee", 30), "What matters is how far apart the two readings are for the same knee."),
    true,
  );
  is(
    "twice, once and once",
    twice(pair("Neutral word", "Swear word", "participant", 16), "16 students put one hand in ice water twice, once while repeating a word."),
    true,
  );
  is("nobody said so", twice(pair("Fast start", "Even pace", "rower", 12), "Six rowers started fast and six kept an even pace."), false);
  is(
    "a contract and a clause of it",
    twice(pair("Whole contract", "Cancellation clause", "contract", 12), "For each contract I counted both and used a paired test."),
    false,
  );
  is("three columns aren't two", twice({ ...pair("Before", "After"), across: [{ name: "Before" }, { name: "During" }, { name: "After" }] }), false);

  /* ---------------- a plan, from the answer to the picture ---------------- */
  const JOINED = true,
    none = { text: "", on: "", at: "" };
  type Ans = Record<string, unknown>;
  const answer = (a: Ans): Ans => ({
    finding: a.title,
    kind: "dots",
    measure: "",
    across: [],
    acrossName: "",
    rows: [],
    rowIs: "",
    rowsAre: "",
    strong: [],
    limit: { value: "", name: "", on: "" },
    title: "",
    note: none,
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "" },
    ...a,
  });
  const table = (head: string[], rows: (string | number)[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
  const run = async (text: string, a: Ans, look?: unknown, csv?: string) => {
    const { paper } = await planOf([
      { name: "report.md", bytes: new TextEncoder().encode(text) },
      ...(csv ? [{ name: "log.csv", bytes: new TextEncoder().encode(csv) }] : []),
    ]);
    return { paper, d: graphOf(paper.m, paper, a, undefined, look), look: lookAt(paper, a) };
  };
  const shown = (d: { show: string } & Record<string, unknown>): Checked | undefined => (d.show === "none" ? undefined : (d[d.show] as Checked));
  const rules = (d: { misses: { id: string; what: string }[] }) =>
    d.misses.filter((m) => m.id === "means").map((m) => /M\d+/.exec(m.what)?.[0] ?? "");

  const LIDS = `# Lids\n\nI timed five mugs, each once without a lid and once with it.\n\n${table(
    ["Mug", "Before the lid", "After the lid"],
    [
      ["Tin", 20, 31],
      ["China", 24, 39],
      ["Glass", 18, 30],
      ["Steel", 41, 62],
      ["Clay", 26, 40],
    ],
  )}\n\nThe steel mug kept tea hot longest, for 62 minutes with a lid.\n`;
  const lids = answer({
    kind: "pairs",
    measure: "Time above 60 °C, minutes",
    across: ["Before the lid", "After the lid"],
    rows: [
      ["Tin", "20", "31"],
      ["China", "24", "39"],
      ["Glass", "18", "30"],
      ["Steel", "41", "62"],
      ["Clay", "26", "40"],
    ].map(([name, ...values]) => ({ name, values })),
    rowIs: "mug",
    rowsAre: "mugs",
    title: "Every mug kept tea hot for longer with a lid",
  });
  {
    const { d, look } = await run(LIDS, lids),
      g = shown(d);
    is("before and after keep their line", [g?.recipe.small, rules(d)], ["pair", []]);
    is(
      "the look is told what the line joins",
      /What the marks show: .*A line joins two numbers of that same one: Before the lid, and then After the lid\..* The title is: Every mug kept tea hot/.test(
        look?.user ?? JSON.stringify(look),
      ),
      true,
    );
    // An answer made before the line was there is read as before, and "unsure" is no reason to take a true picture down.
    const with0 = (meant?: string) => {
      const lines = (look!.user.match(/^\d+\. /gm) ?? []).length;
      return {
        lines: Array.from({ length: meant === undefined ? lines - 1 : lines }, (_, i) => ({
          line: i + 1,
          check: "",
          answer: i === lines - 1 ? meant : "true",
          wrong: i === lines - 1 && meant === "false" ? "the marks compare two other things" : "",
          better: "",
        })),
      };
    };
    const a = graphOf((await run(LIDS, lids)).paper.m, (await run(LIDS, lids)).paper, lids, undefined, with0()),
      b = graphOf((await run(LIDS, lids)).paper.m, (await run(LIDS, lids)).paper, lids, undefined, with0("unsure")),
      c = graphOf((await run(LIDS, lids)).paper.m, (await run(LIDS, lids)).paper, lids, undefined, with0("false"));
    is("an older look changes nothing", shown(a)?.recipe.small, "pair");
    is("nor does an unsure one", shown(b)?.recipe.small, "pair");
    is("marks that don't show it are never drawn so", [shown(c)?.recipe.small === "pair", rules(c)[0]], [false, "M11"]);
  }

  const TIME = `# Bulletins\n\nI timed what three radio stations gave to each subject over ten evenings.\n\n${table(
    ["Station", "Sport %", "Weather %"],
    [
      ["North", 58, 13],
      ["Coast", 31, 22],
      ["Moor", 23, 29],
    ],
  )}\n\nNorth gave sport 58% of its time.\n`;
  const time = answer({
    kind: "pairs",
    measure: "Share of bulletin time, %",
    across: ["Sport", "Weather"],
    rows: [
      ["North", "58", "13"],
      ["Coast", "31", "22"],
      ["Moor", "23", "29"],
    ].map(([name, ...values]) => ({ name, values })),
    rowIs: "station",
    rowsAre: "stations",
    strong: ["North"],
    title: "North gave most of its bulletin time to sport",
  });
  {
    const { d } = await run(TIME, time),
      g = shown(d);
    is("no line joins sport to weather", g?.recipe.small === "pair", false);
    if (JOINED) is("they stand as two sides", g?.recipe.small, "sides");
    else is("without the drawing of two sides, sport alone is drawn or nothing is", [undefined, "names"].includes(g?.recipe.small), true);
  }
  {
    const kinds = ["sides", "groups", "stacked bar", "whole"].map((kind) => mend({ ...time, kind })!.kind);
    is("the new kinds, and what else they are called", kinds, ["sides", "sides", "whole", "whole"]);
  }

  /* ---------------- M2: the whole, with a stand-in where it is looked for ---------------- */
  {
    const had = { ...WHOLES },
      first = shown(
        (
          await run(
            TIME,
            answer({
              ...time,
              kind: "dots",
              across: [],
              measure: "Share of bulletin time on sport, %",
              rows: (time.rows as { name: string; values: string[] }[]).map((r) => ({ name: r.name, values: r.values.slice(0, 1) })),
            }),
          )
        ).d,
      )!;
    let asked = 0;
    try {
      WHOLES.wholeOf = (p) => {
        asked++;
        is("the whole is looked for behind two sides", p.kind, "sides");
        return { table: "T1", by: "station", part: "topic", amount: "seconds", parts: [["Sport"], ["Weather"]], wholes: ["North", "Coast", "Moor"] };
      };
      WHOLES.asWhole = () => first;
      const { d } = await run(TIME, time);
      is(
        "the whole a file gives is what is shown, and the rows wait behind it",
        [d.show, d.every?.recipe.title === first.recipe.title, asked > 0],
        ["every", true, true],
      );
      WHOLES.asWhole = () => {
        throw new Error("broken");
      };
      const e = (await run(TIME, time)).d;
      is("a whole that breaks costs nothing", e.show !== "every", true);
      WHOLES.wholeOf = () => null;
      WHOLES.wholeIn = (p) => ({
        ...p,
        kind: "whole",
        across: ["Sport", "Weather", "News"].map((name) => ({ name })),
        rows: p.rows.map((r) => ({ name: r.name, cells: [...r.cells, cell(100 - r.cells.reduce((n, c) => n + c!.v, 0))] })),
        strong: [],
      });
      const w = (await run(TIME, time)).d;
      if (JOINED)
        is("the rest of the table fills the whole, and the title's part leads", [shown(w)?.recipe.form, shown(w)?.recipe.lead], ["whole", ["Sport"]]);
      else is("a whole that can't be drawn here falls to the next form", shown(w)?.recipe.form === "whole", false);
      Object.assign(WHOLES, had);
      let lidsAsked = 0;
      WHOLES.wholeOf = () => {
        lidsAsked++;
        return { table: "T1", by: "mug", part: "lid", amount: null, parts: [["Before the lid"], ["After the lid"]], wholes: [] };
      };
      WHOLES.asWhole = () => first;
      const { d: l } = await run(LIDS, lids);
      is("before and after keep their line where the whole has no other part", [shown(l)?.recipe.small, lidsAsked > 0], ["pair", true]);
      WHOLES.wholeFile = (f, words) => {
        is("a view of a file named whole goes to it", [f.form, f.x, words.strong], ["whole", "topic", ["Sport"]]);
        return first;
      };
      const { d: f } = await run(
        TIME,
        answer({
          ...time,
          kind: "whole",
          across: [],
          rows: [],
          strong: ["Sport"],
          file: { table: "T1", form: "whole", x: "topic", y: ["seconds"], by: "station" },
        }),
        undefined,
        `station,topic,seconds\n${Array.from({ length: 60 }, (_, i) => `${["North", "Coast", "Moor"][i % 3]},${["Sport", "Weather", "News"][(i % 7) % 3]},${20 + i}`).join("\n")}\n`,
      );
      is("and is shown", f.show, "every");
    } finally {
      Object.assign(WHOLES, had);
    }
  }

  /* ---------------- M5: the one the title sets apart ---------------- */
  is("an exception by its words", exceptionIn("Every bed cropped well except the flooded one"), { words: "flooded", whole: "the flooded one" });
  is("an exception by its name", exceptionIn("All the ferries ran on time but the Sprite")?.words, "Sprite");
  is("no exception where only a number is set apart", exceptionIn("All but two of the ferries ran on time"), null);
  is("nor where nobody is", exceptionIn("Tea stayed hot for longer with a lid, but only just"), null);
  const beds: Copied = {
    kind: "dots",
    measure: "Crop, kg",
    unit: "kg",
    across: [],
    rows: ["B1", "B2", "B3", "B4"].map((name, i) => ({ name, cells: [cell([9, 8, 2, 7][i]!)] })),
    rowIs: "bed",
    rowsAre: "beds",
    strong: ["B3"],
    title: "Every bed cropped well except the flooded one",
    from: { kind: "typed", file: "report.md" },
    leftOut: [],
  } as unknown as Copied;
  is("the dot gets the write-up's own words", exceptNamed(beds, "I weighed each bed. B3 was flooded for a week in June, and never recovered.").note, {
    text: "Flooded for a week in June",
    on: "B3",
  });
  is("or else the title's", exceptNamed(beds, "I weighed each bed. The flooded bed is B3 on the plan.").note, { text: "The flooded bed", on: "B3" });
  is("and nothing is guessed", exceptNamed({ ...beds, strong: [] }, "I weighed each bed. One flooded in June.").note, undefined);

  /* ---------------- M4, M5, M7, M8, M11 on a finished picture ---------------- */
  const recipe = (r: object, rows: { cols: object[]; rows: number }): Checked =>
    ({
      recipe: {
        v: 1,
        form: "marks",
        table: "T1",
        y: [],
        names: {},
        title: "",
        facts: [],
        stated: [],
        minis: [],
        misses: [],
        from: { kind: "typed", file: "report.md" },
        origin: "ai",
        ...r,
      },
      data: rows,
    }) as unknown as Checked;
  const count = recipe(
    {
      small: "names",
      y: ["Number of jars"],
      by: "shop",
      names: { row: "shop", "Number of jars": "Number of jars", shop: "Shop" },
      title: "Number of jars for each shop",
      origin: "code",
    },
    {
      rows: 3,
      cols: [
        { name: "Number of jars", type: "number", dp: 0, v: [34, 32, 30] },
        { name: "shop", type: "group", levels: ["Mill", "Dock", "Hill"], v: [0, 1, 2] },
      ],
    },
  );
  is(
    "how many were collected is no finding",
    means(count, { title: "Dock honey is darker than the rest" })
      .map((f) => f.rule)
      .includes("M7"),
    true,
  );
  is("unless the finding is how many", means({ ...count, recipe: { ...count.recipe, origin: "ai", title: "Mill sold the most jars" } }, {}), []);
  is(
    "a view of a file about something else",
    means(
      { ...count, recipe: { ...count.recipe, origin: "ai", title: "Bridges rust sooner near salt water" } },
      { title: "Bridges rust sooner near salt water", measure: "Rust, mm" },
    ).some((f) => f.rule === "M5"),
    true,
  );
  is(
    "another word for the same thing is told by the measure",
    means(
      { ...count, recipe: { ...count.recipe, origin: "ai", title: "Honey sold best at Mill" } },
      { title: "Honey sold best", measure: "Jars sold" },
    ),
    [],
  );
  is(
    "what was asked for has to be what is drawn",
    means(
      { ...count, recipe: { ...count.recipe, origin: "ai", title: "Mill sold the most jars" } },
      { file: { table: "T1", form: "cloud", x: "", y: ["Colour"], by: "" }, title: "Mill sold the most jars" },
    ).map((f) => f.rule),
    ["M5"],
  );
  is(
    "every fault with a question asks it in words",
    means(count, { title: "Dock honey is darker than the rest" }).every((f) => !f.ask || /\?/.test(f.ask)),
    true,
  );

  /* Lines: how many are named, and a title that counts the readings. */
  const WALL = Array.from({ length: 9 }, (_, i) => `Post ${String.fromCharCode(65 + i)}`),
    at = ["1", "2", "3", "4", "5"],
    hum = WALL.map((_, i) => at.map((_, j) => (i < 5 ? 30 + i + j * 2 : 62 + i + j)));
  const DAMP = `# Damp\n\nI read the damp at nine posts along a wall at five heights. 60% is the limit for paint.\n\n${table(
    ["Post", ...at.map((h) => `${h} m`)],
    WALL.map((n, i) => [n, ...hum[i]!]),
  )}\n\nAbout half the readings along the wall were over the paint limit of 60%.\n`;
  const damp = (title: string) =>
    answer({
      kind: "lines",
      measure: "Damp, %",
      across: at,
      acrossName: "Height, m",
      rows: WALL.map((name, i) => ({ name, values: hum[i]!.map(String) })),
      rowIs: "post",
      rowsAre: "posts",
      limit: { value: "60%", name: "Paint limit", on: "values" },
      title,
    });
  {
    const { d } = await run(DAMP, damp("Post I was damper than any other post")),
      g = shown(d);
    is("nine lines are drawn with few names", [g?.recipe.form, rules(d)], ["time", []]);
  }
  {
    const { d } = await run(DAMP, damp("About half the readings along the wall reached the 60% limit")),
      g = shown(d);
    is("a title that counts the readings isn't over the lines", rules(d)[0], "M11");
    if (JOINED) is("they are counted: one whole in two parts", [g?.recipe.form, g?.recipe.lead], ["whole", ["60% or more"]]);
    else
      is(
        "and where that can't be drawn, the person is asked",
        [d.show, /^How many of the readings along the wall are at or over 60%/.test(d.questions[0] ?? "")],
        ["none", true],
      );
  }
  {
    const p = {
      ...beds,
      kind: "lines",
      measure: "Damp, %",
      unit: "%",
      across: at.map((name) => ({ name })),
      rows: WALL.map((name, i) => ({ name, cells: hum[i]!.map(cell) })),
      strong: [],
      limit: { v: 60, text: "60", name: "Paint limit", on: "values" },
      title: "Hardly any of the readings along the wall reached the 60% limit",
    } as unknown as Copied;
    is("a count that isn't what the title says is never drawn", tallied(p), null);
    is("nor is one made for a title that counts nothing", tallied({ ...p, title: "Post I was the dampest" }), null);
  }

  /* Only the numbers the title is about. */
  {
    const p = {
        ...beds,
        kind: "sides",
        measure: "Share of bulletin time, %",
        unit: "%",
        across: [{ name: "Sport" }, { name: "Weather" }],
        rows: [
          ["North", 58, 13],
          ["Coast", 31, 22],
        ].map(([name, a, b]) => ({ name, cells: [cell(a as number), cell(b as number)] })),
        strong: [],
        title: "North gave most time to sport",
      } as unknown as Copied,
      o = onlyTitle(p);
    is("one column, and it is named", [o?.kind, o?.rows.map((r) => r.cells[0]!.v), /sport/i.test(o?.measure ?? "")], ["dots", [58, 31], true]);
    is("where the title names neither, nothing is picked", onlyTitle({ ...p, title: "The two stations differ" }), null);
  }

  /* What the marks stand for is said for every form there is, without the title. */
  {
    const forms = ["marks", "nothing", "tail", "spreads", "cloud", "time", "calendar", "dated", "few", "shares", "whole"],
      small = ["names", "pair", "sides", "run", "points"],
      base = { y: ["a", "b"], x: "a", by: "shop", names: { a: "Weight, g", b: "Height, mm", shop: "Shop" }, title: "SECRET" },
      data = {
        rows: 2,
        cols: [
          { name: "a", type: "number", v: [1, 2] },
          { name: "b", type: "number", v: [1, 2] },
          { name: "shop", type: "group", levels: ["Mill", "Dock"], v: [0, 1] },
        ],
      };
    const said = [
      ...forms.map((form) => marksOf(recipe({ ...base, form }, data))),
      ...small.map((s) => marksOf(recipe({ ...base, small: s }, data))),
    ];
    is(
      "an account of every form",
      said.every((t) => /^(?:One|Two|Each|For) /.test(t) && !/undefined|SECRET|\bnull\b/.test(t)),
      true,
    );
    is("and they differ", new Set(said).size >= said.length - 4, true);
  }
});
