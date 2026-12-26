import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { type Checked } from "../components/graphs/draw";
import { countWords, figure } from "../components/graphs/draw/figure";
import { counted } from "../components/graphs/draw/counted";
import { fewer, fill, guess, middleIn } from "../components/graphs/draw/text";
import { linesOf, type Word, wordsOf } from "./fixtures/graphs/cases/clear";
import { dice, fact, made, num, order, recipe, rows, says } from "./fixtures/graphs/cases/made";
import { KINDS, roll } from "./fixtures/graphs/cases/random";

/**
 * What fresh readers still found after round six, each as a rule held to what a reader sees at both sizes.
 * Every project here is made up for this file. Each rule has cases that must change and cases that must not.
 */
test("what fresh readers still found after round six, each as a rule held to what a reader sees at both sizes", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 900));
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
  const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
  const answer = (a: any) => ({
    kind: "dots",
    rowIs: "",
    rowsAre: "",
    across: [],
    acrossName: "",
    strong: [],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: none,
    ...a,
  });
  const graph = async (files: any[], a: any) => {
    const { paper } = await planOf(files);
    return graphOf(paper.m, paper, answer(a));
  };
  type Drawn = Awaited<ReturnType<typeof graph>>;

  /* ---- what a reader sees: the page at one size, never the drawing alone ---- */
  const SIZES = [340, 720] as const;
  const clean = (t: string) =>
    t
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&rsquo;/g, "\u2019")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const part = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => clean(m[1]!)).filter(Boolean);
  /** The title, the line over the picture, every word on it, the two lines under it, and what waits behind the press. */
  function page(g: Checked, w: number) {
    const { html, drawings } = figure(g, [w]),
      on = [
        ...drawings
          .map((d) => d.svg)
          .join(" ")
          .matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g),
      ]
        .filter((m) => !/gx-tk/.test(m[1]!))
        .map((m) => clean(m[2]!))
        .filter(Boolean);
    const head = part(html, /(<h3[\s\S]*?<\/h3>)/g).join(" "),
      over = part(html, /<p class="gx-each"[^>]*>([\s\S]*?)<\/p>/g).join(" "),
      tested = part(html, /<p data-tested>([\s\S]*?)<\/p>/g).join(" "),
      told = part(html, /<p class="gx-told">([\s\S]*?)<\/p>/g).join(" "),
      press = part(html, /<li>([\s\S]*?)<\/li>/g),
      shown = [head, over, on.join(" "), tested, told].filter(Boolean).join(" | ");
    return {
      head,
      over,
      on: on.join(" | "),
      tested,
      told,
      press,
      shown,
      count: countWords([head, over, tested, told, "How the data was read"].join(" ") + drawings.map((d) => d.svg).join(" ")),
      drawings,
      html,
    };
  }
  const both = (what: string, good: (w: number) => boolean, got: (w: number) => unknown) => {
    for (const w of SIZES) is(`${what}, ${w} wide`, good(w), got(w));
  };
  const title = (g?: Checked) => (g ? fill(g.recipe.title, g.recipe) : "");
  const why = (d: Drawn) => ({
    show: d.show,
    plain: d.plain && page(d.plain, 720).shown,
    every: d.every && page(d.every, 720).shown,
    misses: d.misses,
    questions: d.questions,
  });

  /** Basil under two lamps, `n` pots under each, a centimetre taller under the red one. */
  const pots = (over: any, n = 20): Checked =>
    ({
      recipe: {
        v: 1,
        table: "T1",
        form: "marks",
        y: ["Height"],
        by: "Lamp",
        centre: "mean",
        unclear: true,
        minis: [],
        facts: [],
        stated: [],
        from: { kind: "csv", file: "made.csv" },
        origin: "ai",
        misses: [],
        title: "Basil grew taller under red light",
        ...over,
        names: { row: "pot", Height: "Height", Lamp: "Lamp", ...over.names },
      },
      data: {
        rows: 2 * n,
        cols: [
          { name: "Lamp", type: "group", levels: ["White", "Red"], v: Array.from({ length: 2 * n }, (_, i) => (i < n ? 0 : 1)) },
          { name: "Height", type: "number", dp: 0, unit: "cm", v: Array.from({ length: 2 * n }, (_, i) => 20 + ((i * 7) % 11) + (i < n ? 0 : 1)) },
        ],
      },
    }) as any;

  /* ================ 1. a title that claims a gap which could be chance never stands without those words ================ */
  {
    const DOUBT = "A gap this size could be chance",
      WIDE = [340, 520, 720],
      times = (g: Checked, w: number, words = DOUBT) => page(g, w).shown.replace(/ \| /g, " ").toLowerCase().split(words.toLowerCase()).length - 1;
    /** In view once at every size, on each picture the project has. */
    const seen = (what: string, d: Drawn, words = DOUBT) => {
      is(`1: ${what}: there is a picture`, !!(d.plain || d.every), why(d));
      for (const k of ["plain", "every"] as const) {
        const g = d[k];
        if (g)
          is(
            `1 must: ${what}: in view once at every size, ${k}`,
            WIDE.every((w) => times(g, w, words) === 1),
            WIDE.map((w) => page(g, w).shown),
          );
      }
    };
    /** Tips in a caf\u00e9, before and after a thank-you is written on the bill: 18p more on average, among tips that differ by pounds. */
    const tips = (o: { title: string; tested: string; more?: string; file?: boolean; note?: string }) => {
      const wave = (i: number) => ((i * 37) % 40) / 10,
        bill = (i: number) => (i < 120 ? 0.3 : 0.48) + wave(i),
        rows = Array.from({ length: 240 }, (_, i) => `${i + 1},${i < 120 ? "Plain bill" : "Thank-you written"},${bill(i).toFixed(2)}`);
      return graph(
        [
          file(
            "report.md",
            `# Thank-yous on the bill\n\n${o.more ?? "Every table paid once. A gap this size could be chance."} The average tip was 8% higher with a thank-you on the bill.\n\n| Bill | Average tip, \u00a3 |\n|---|---|\n| Plain bill | 2.25 |\n| Thank-you written | 2.43 |\n\n${o.title}. ${o.tested}.${o.note ? ` ${o.note}.` : ""}\n`,
          ),
          ...(o.file === false ? [] : [file("tips.csv", `Table,Bill,Tip (\u00a3)\n${rows.join("\n")}\n`)]),
        ],
        {
          measure: "Average tip, \u00a3",
          rows: [
            { name: "Plain bill", values: ["2.25"] },
            { name: "Thank-you written", values: ["2.43"] },
          ],
          rowIs: "bill",
          rowsAre: "bills",
          strong: ["Thank-you written"],
          title: o.title,
          tested: o.tested,
          ...(o.note ? { note: { text: o.note, on: "Thank-you written", at: "" } } : {}),
        },
      );
    };
    const rose = "Thank-yous on the bill lifted the average tip by 8%",
      long = "240 bills in one caf\u00e9 over three weeks in spring, half of them before the change; no second caf\u00e9 to compare it with";
    const full = "A thank-you on the bill put tips up by 8% in our own caf\u00e9";
    // Our own sum says so, and the line about the test takes nine words the page hasn't got. Its count is what the gap rests on, so that stays in view.
    {
      const d = await tips({ title: rose, tested: long });
      seen("our own sum doubts it", d);
      is("1: both pictures are there", !!d.plain && !!d.every && title(d.every) === rose && title(d.plain) === rose, why(d));
      for (const g of [d.plain!, d.every!])
        both(
          "1 must: the line about the test is the one to wait, all but its count, and the page keeps to forty words",
          (w) => {
            const p = page(g, w);
            return (
              p.press.some((t) => /^(?:240 bills i|I)n one caf\u00e9 over three weeks in spring, half of them before the change\.$/.test(t)) &&
              `${p.over} ${p.tested}`.split("240 bills").length === 2 &&
              p.count <= 40
            );
          },
          (w) => page(g, w),
        );
      is(
        "1 must: the person is still asked, first",
        /^Your numbers say this gap could be chance\./.test(d.first ?? "") && d.questions[0] === d.first,
        d.questions,
      );
    }
    // A note of theirs gives way to it, never the other way about.
    {
      const note = "Two parties that week tipped us very well",
        d = await tips({ title: full, tested: "", note });
      seen("a page too full for their note as well", d);
      const held = (g: Checked, w: number) => {
          const p = page(g, w);
          return p.press.some((t) => t.includes("wo parties that week tipped us")) && !p.press.some((t) => t.includes(DOUBT));
        },
        stands = (g: Checked, w: number) => page(g, w).shown.replace(/ \| /g, " ").includes("Two parties that week tipped us");
      is("1: the note is on both", !!d.plain?.recipe.note && !!d.every?.recipe.note, why(d));
      both(
        "1 must: beside the rows, whose scale prints its own numbers, both have room, and the caution never waits",
        (w) => stands(d.plain!, w) && !held(d.plain!, w) && !page(d.plain!, w).press.some((t) => t.includes(DOUBT)) && page(d.plain!, w).count <= 40,
        (w) => page(d.plain!, w),
      );
      both(
        "1 must: with every reading there is room for both, in forty words",
        (w) => stands(d.every!, w) && page(d.every!, w).count <= 40,
        (w) => page(d.every!, w),
      );
    }
    // The student's own words, in the line about the test: at its end or before something else, those words stay however full the page is. The title has no room for them.
    for (const [what, tested] of [
      ["at the end of the line", "240 bills in one caf\u00e9, half before the change; the gap could be chance"],
      ["in the middle of the line", "240 bills in one caf\u00e9; the gap could be chance. Half came before the change"],
    ] as const) {
      const d = await tips({ title: full, tested, file: false });
      /* It stands under the title now, in code's words, and nowhere else. */ seen(`their own doubt, ${what}`, d);
      is(
        `1 must: their own doubt, ${what}: neither the picture nor the line under it says it again`,
        !!d.plain &&
          WIDE.every((w) => {
            const p = page(d.plain!, w);
            return p.over.includes(DOUBT) && !/could be chance/i.test(`${p.on.replace(/ \| /g, " ")} ${p.tested} ${p.told} ${p.press.join(" ")}`);
          }),
        d.plain && page(d.plain, 720).shown,
      );
      is(
        `1 must: their own doubt, ${what}: it follows the count, and the rest of the line waits and reads as it was typed`,
        page(d.plain!, 340).tested === "240 bills." &&
          page(d.plain!, 340).press.includes(
            what.startsWith("at") ? "In one caf\u00e9, half before the change." : "In one caf\u00e9. Half came before the change.",
          ),
        page(d.plain!, 340),
      );
    }
    // Said with a number most people can't read, or only in a sentence of the write-up: the picture says it in plain words.
    seen("p = 0.31 in the line about the test", await tips({ title: full, tested: "240 bills, p = 0.31", file: false }));
    seen(
      "only a sentence of the write-up says it",
      await tips({ title: rose, tested: "", more: "Every table paid once. The rise in tips after the thank-you was not significant.", file: false }),
    );
    // Nothing to warn of.
    {
      const d = await tips({ title: rose, tested: "240 bills; the gap is unlikely to be chance" });
      is(
        "1 must not: their own test found that it is hardly chance",
        !!d.every && [d.plain, d.every].every((g) => !g || WIDE.every((w) => !times(g, w))),
        why(d),
      );
    }
    {
      const d = await tips({ title: "Tips were about the same with a thank-you on the bill", tested: "240 bills, half of them after the change" });
      is(
        "1 must not: a title that claims no gap leaves the rows\u2019 picture as it was",
        !!d.plain && WIDE.every((w) => !times(d.plain!, w)),
        why(d),
      );
    }
    {
      const d = await tips({ title: "A thank-you on the bill made no clear difference to tips", tested: "240 bills, half of them after the change" });
      is(
        "1 must not: the title says there is nothing in it",
        !!d.every && [d.plain, d.every].every((g) => !g || WIDE.every((w) => !times(g, w))),
        why(d),
      );
    }

    // Every form there is, at every size, with a note of its own or none and a long line about the test.
    const bad: string[] = [],
      recipes: [string, Checked][] = [
        ...Object.entries(made()),
        ...KINDS.flatMap((k) =>
          [1, 2, 3].flatMap((n): [string, Checked][] => {
            const g = roll(k, n);
            return g ? [[`${k} ${n}`, g]] : [];
          }),
        ),
      ],
      up = "The new way lifted the average by 8% in the end";
    for (const [name, g] of recipes)
      for (const over of [
        { note: undefined, noteOn: undefined },
        {},
        { tested: "120 of them, picked at random from three places over six weeks last spring, each one counted twice" },
      ])
        for (const w of WIDE) {
          const n = times({ ...g, recipe: { ...g.recipe, title: up, unclear: true, ...over } } as Checked, w);
          if (n !== 1) bad.push(`${name} at ${w}, ${JSON.stringify(over).slice(0, 30)}: ${n} times`);
        }
    is(`1 must: ${recipes.length} drawings of every form say it once at each size`, recipes.length > 100 && !bad.length, bad.slice(0, 12));
    {
      const none1 = recipes
        .filter(([, g]) => {
          const { html, drawings } = figure({ ...g, recipe: { ...g.recipe, title: up, unclear: true } } as Checked, WIDE),
            foot = clean(/<figcaption[\s\S]*?(?=<details)/.exec(html)?.[0] ?? "");
          return !foot.includes(DOUBT) && drawings.slice(0, 3).some((d) => !clean(d.svg).includes(DOUBT));
        })
        .map(([k]) => k);
      is("1 must: a page of three sizes that no script will touch says it at each of them", !none1.length, none1);
    }

    // Only words that do say it take the caution's place.
    for (const t of [
      "Zero-waste pots grew taller under red light",
      "Red light gave basil a better chance of a tall start",
      "The lucky dip pots grew taller under red light",
      "Scatter-sown basil grew taller under red light",
      "Red light grew basil taller in pots too small to hold",
      "Basil grew taller under red light, but the leaves showed no clear change",
      "Pots with no clear label grew taller under red light",
      "Red light beat white by more than chance",
      "Basil grew taller under red light, not by luck alone",
    ])
      both(
        `1 must: \u201c${t}\u201d doesn\u2019t say it, so the picture does`,
        (w) => times(pots({ title: t }), w) === 1,
        (w) => page(pots({ title: t }), w).shown,
      );
    for (const t of [
      "Basil grew taller under red light, maybe by chance",
      "No clear gain from red light",
      "Basil grew taller under red light, but not significantly",
      "Basil grew taller under red light, but the gap was too small to tell",
      "Red light made no real difference to basil",
      "Red light did no better than chance",
    ])
      both(
        `1 must not: \u201c${t}\u201d has said it`,
        (w) => !times(pots({ title: t }), w),
        (w) => page(pots({ title: t }), w).shown,
      );
    const grew = "Basil grew taller under red light";
    for (const n of ["This dip could be chance", "Too close to the heater", "No clear label on this pot", "The lucky one by the window"])
      both(
        `1 must: the note \u201c${n}\u201d is about something else`,
        (w) => times(pots({ title: grew, note: n }), w) === 1,
        (w) => page(pots({ title: grew, note: n }), w).shown,
      );
    for (const n of ["The gap could be chance", "Too close to call", "The lamps can\u2019t be told apart", "Within the usual scatter"])
      both(
        `1 must not: the note \u201c${n}\u201d has said it`,
        (w) => !times(pots({ title: grew, note: n }), w),
        (w) => page(pots({ title: grew, note: n }), w).shown,
      );
    // A doubt about another gap in the line about the test leaves this one unsaid.
    both(
      "1 must: the line about the test doubts another gap",
      (w) => times(pots({ title: grew, tested: "40 pots; the watering gap could be chance" }), w) === 1,
      (w) => page(pots({ title: grew, tested: "40 pots; the watering gap could be chance" }), w).shown,
    );
    both(
      "1 must not: it doubts this one",
      (w) =>
        !times(pots({ title: grew, tested: "40 pots; the gap could be chance. Each was watered by hand" }), w) &&
        /the gap could be chance/i.test(page(pots({ title: grew, tested: "40 pots; the gap could be chance. Each was watered by hand" }), w).tested),
      (w) => page(pots({ title: grew, tested: "40 pots; the gap could be chance. Each was watered by hand" }), w).shown,
    );
  }

  /* ================ 2. a count said once in view isn't said again ================ */
  {
    const words = (g: Checked, w: number) => page(g, w).shown.replace(/ \| /g, " "),
      of = (tested: string, over: any = {}, n = 20) => pots({ unclear: undefined, tested, ...over }, n),
      DOTS = "40 pots, one dot each.";
    /** What stands over the picture and what stands under it, at both sizes. */
    const two = (what: string, g: Checked, over: string, under: string) =>
      both(
        `2 ${what}`,
        (w) => {
          const p = page(g, w);
          return p.over === over && p.tested === under;
        },
        (w) => {
          const p = page(g, w);
          return [p.over, p.on, p.tested, p.press];
        },
      );
    {
      const g = of("40 pots, 20 under each lamp; the gap could be chance");
      two(
        "must: the pots are counted over the picture, so the line under it says only the rest",
        g,
        DOTS,
        "20 under each lamp; the gap could be chance.",
      );
      both(
        "2 must: the count stands once in view, and isn\u2019t said again behind the press",
        (w) => words(g, w).match(/\b40\b/g)?.length === 1 && !page(g, w).press.some((t) => /\b40\b/.test(t)),
        (w) => [words(g, w), page(g, w).press],
      );
    }
    two(
      "must: a count in words is the same count",
      of("Forty pots; twenty under each lamp. Measured at day 21"),
      DOTS,
      "Twenty under each lamp. Measured at day 21.",
    );
    two(
      "must: and so is a small one",
      of("Ten pots, five under each lamp. Measured at day 21", {}, 5),
      "10 pots, one dot each.",
      "Five under each lamp. Measured at day 21.",
    );
    two("must: what followed the count can open the line", of("40 pots on two shelves, turned every day"), DOTS, "On two shelves, turned every day.");
    two(
      "must: so can how they were treated",
      of("40 pots measured at noon for a week, turned every day"),
      DOTS,
      "Measured at noon for a week, turned every day.",
    );
    two("must: the count was all it said, so nothing stands under the picture", of("40 pots"), DOTS, "");
    // The line under the picture can't always lose its count. Then the line over it says what a dot is.
    two(
      "must: a sentence that is about them keeps its count",
      of("40 pots stood on one shelf, turned every day"),
      "One dot per pot.",
      "40 pots stood on one shelf, turned every day.",
    );
    two(
      "must: so does one that speaks of them again",
      of("40 pots, half of them turned every day"),
      "One dot per pot.",
      "40 pots, half of them turned every day.",
    );
    two(
      "must: and one that says more than the count",
      of("40 pots of Genovese basil, 20 under each lamp"),
      "One dot per pot.",
      "40 pots of Genovese basil, 20 under each lamp.",
    );
    two(
      "must: the title has the count",
      of("40 pots, turned every day", { title: "All 40 pots of basil lived, and red light gave the taller ones" }),
      "One dot per pot.",
      "Turned every day.",
    );
    // Nothing that is said once is lost.
    two("must not: another count of another thing", of("Two seed trays, 15 weeks from sowing"), DOTS, "Two seed trays, 15 weeks from sowing.");
    two(
      "must not: the same number of something else",
      of("40 days in one greenhouse, turned every day"),
      DOTS,
      "40 days in one greenhouse, turned every day.",
    );
    two("must not: some of them", of("12 pots lost their label, and were sown again"), DOTS, "12 pots lost their label, and were sown again.");
    two(
      "must not: a height isn\u2019t a count",
      of("Sown together, against the 24 cm shops want", { title: "Red light took basil past the 24 cm shops want" }),
      DOTS,
      "Sown together, against the 24 cm shops want.",
    );
    {
      const f = (over: string, test: string, row = "reading", names: string[] = [], view: string[] = []) =>
        counted(over, test, [row, `${row}s`], names, view);
      const cases: [string, ReturnType<typeof f>, string, string][] = [
        [
          "must: which readings they are stays over the picture",
          f("301 readings without thin cloud.", "301 readings on 43 nights, folded onto one cycle"),
          "301 readings without thin cloud.",
          "on 43 nights, folded onto one cycle",
        ],
        [
          "must: a line that is only the count gives way to the one that has it",
          f("301 readings.", "301 readings on 43 nights, folded onto one cycle"),
          "",
          "301 readings on 43 nights, folded onto one cycle",
        ],
        [
          "must: and so does one that says they are shown",
          f("62 students shown.", "62 students, desk against another room", "student"),
          "",
          "62 students, desk against another room",
        ],
        [
          "must: wherever in the line that stands",
          f("19 sites.", "190 pebbles at 19 sites, compared along the beach", "site"),
          "",
          "190 pebbles at 19 sites, compared along the beach",
        ],
        [
          "must: the line on what the marks are has it",
          f("", "45 cubes, nine for each mix, crushed at 28 days", "cube", [], ["Small dots are the 45 cubes, bars their averages."]),
          "",
          "nine for each mix, crushed at 28 days",
        ],
        [
          "must: each thing measured more than once",
          f("70 readings from 14 swatches.", "70 readings from 14 swatches, two weeks in a south window"),
          "70 readings from 14 swatches.",
          "two weeks in a south window",
        ],
        [
          "must: a line for each of the bands",
          f("54 swimmers in 3 age bands, one line for each age band.", "54 swimmers swam twice, with and without a pull buoy", "age band"),
          "One line per age band.",
          "54 swimmers swam twice, with and without a pull buoy",
        ],
        [
          "must not: the sizes of two groups aren\u2019t the count of them all",
          f("159 calls, one dot each.", "79 personal and 80 service calls, compared on speech rate", "call", ["Personal", "Service"]),
          "159 calls, one dot each.",
          "79 personal and 80 service calls, compared on speech rate",
        ],
        [
          "must not: a line about a part of them",
          f("24 areas, one dot each.", "10 rise areas against 14 others; the gap could be chance", "area"),
          "24 areas, one dot each.",
          "10 rise areas against 14 others; the gap could be chance",
        ],
        [
          "must not: what is left would lean on what went",
          f("30 bridges, one dot each.", "30 bridges; the others had no record", "bridge"),
          "One dot per bridge.",
          "30 bridges; the others had no record",
        ],
      ];
      for (const [what, got, over, test] of cases) is(`2 ${what}`, got.over === over && got.test === test, got);
    }
    // Through the whole engine, from a file to the page.
    {
      const rows = Array.from({ length: 64 }, (_, i) => `S${i + 1},${i % 2 ? "Heavy tray" : "Light tray"},${1 + ((i * 5 + (i % 2)) % 7)}`),
        d = await graph(
          [
            file(
              "report.md",
              "# A heavier tray\n\nEach student held a tray and rated one sentence.\n\n| Tray | Average rating |\n|---|---|\n| Light tray | 3.97 |\n| Heavy tray | 4.06 |\n\nA heavier tray made no clear difference to the rating. 64 students, 32 per group.\n",
            ),
            file("ratings.csv", `Student,Tray,Rating\n${rows.join("\n")}\n`),
          ],
          {
            measure: "Average rating",
            rows: [
              { name: "Light tray", values: ["3.97"] },
              { name: "Heavy tray", values: ["4.06"] },
            ],
            rowIs: "tray",
            rowsAre: "trays",
            title: "A heavier tray made no clear difference to the rating",
            tested: "64 students, 32 per group; the gap could be chance",
          },
        );
      is(
        "2: every rating is drawn",
        d.every?.recipe.form === "piles" && page(d.every, 720).over === "64 students, one dot each, the shared ones strongest.",
        why(d),
      );
      if (d.every)
        both(
          "2 must: the engine\u2019s own page says 64 once",
          (w) =>
            words(d.every!, w).match(/\b64\b/g)?.length === 1 &&
            /^32 per group\.?$/.test(page(d.every!, w).tested ?? "") &&
            /The two groups can\u2019t be told apart/.test(words(d.every!, w)),
          (w) => words(d.every!, w),
        );
      if (d.plain)
        both(
          "2 must not: the picture of the two averages has the line whole",
          (w) => page(d.plain!, w).tested === "64 students, 32 per group; the gap could be chance.",
          (w) => words(d.plain!, w),
        );
    }
  }

  /* ================ 3. two pieces of writing that aren't one sentence have room between them ================ */
  {
    const ALL = [320, 340, 520, 680, 720],
      LABEL = /^\d[\d.,]*% (?:more|less|fewer|of [\d.,]+)$/,
      letters = (t: string) => /\p{L}{2}/u.test(t),
      bold = (q: Word) => /\bgx-[bf]\b/.test(q.cls);
    const all = (g: Checked, w: number) =>
      figure(g, [w])
        .drawings.flatMap((d) => wordsOf(d.svg, guess(1)))
        .filter((q) => !/\bgx-tk\b/.test(q.cls));
    /** The clear space from the foot of one piece of writing to the head of another straight under it, in heights of its letters. Two lines of one sentence have 0.3 between them. */
    const gap = (a: Word, b: Word) =>
      a !== b && b.y > a.y && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > Math.min(a.w, b.w) / 3 ? (b.y - a.y - a.h) / a.size : 99;
    const mine = (g: Checked, q: Word) => {
      const n = g.recipe.note ? fill(g.recipe.note, g.recipe).toLowerCase() : "";
      return !!n && /\s/.test(q.t) && !LABEL.test(q.t) && n.includes(q.t.toLowerCase());
    };
    /** The title's own share, printed in grey, and what stands too close to it: any words of its size but its own bold name, over it or under it. */
    const labels = (g: Checked, w: number) => all(g, w).filter((q) => LABEL.test(q.t));
    const close = (g: Checked, w: number) => {
      const T = all(g, w);
      return T.filter((q) => LABEL.test(q.t)).flatMap((q) =>
        T.filter((o) => letters(o.t) && o.size < q.size * 1.2 && (gap(q, o) < 0.8 || (gap(o, q) < 0.8 && !bold(o)))).map(
          (o) => `\u201c${q.t}\u201d by \u201c${o.t}\u201d`,
        ),
      );
    };
    const show = (g: Checked, w: number) =>
      all(g, w)
        .map((q) => `${q.t} @${Math.round(q.x)},${Math.round(q.y)}`)
        .join(" | ");

    type Way = {
      title: string;
      measure: string;
      rows: Record<string, string>;
      rowIs: string;
      across?: string;
      steps?: string[];
      strong?: string[];
      note?: [string, string, string];
    };
    /** A small table in a write-up and nothing else: one or more lines over some steps, two readings of each thing, or one. */
    const made3 = (o: Way) => {
      const rows = Object.entries(o.rows).map(([name, v]) => ({ name, values: v.split(" ") })),
        run = !!o.across,
        heads = o.steps ?? [],
        body = run
          ? [
              `| ${o.across} | ${rows.map((r) => (rows.length < 2 ? o.measure : r.name)).join(" | ")} |`,
              `|${"---|".repeat(rows.length + 1)}`,
              ...heads.map((h, j) => `| ${h} | ${rows.map((r) => r.values[j]).join(" | ")} |`),
            ]
          : [
              `| ${o.rowIs} | ${(heads.length ? heads : [o.measure]).join(" | ")} |`,
              `|${"---|".repeat((heads.length || 1) + 1)}`,
              ...rows.map((r) => `| ${r.name} | ${r.values.join(" | ")} |`),
            ];
      return graph(
        [
          file(
            "report.md",
            `# What I found\n\nI took every number myself and checked each one twice.\n\n${body.join("\n")}\n\nThe table gives ${o.measure}${run ? ` by ${o.across}` : ""}, for each ${o.rowIs}.\n\n${o.title}.${o.note ? ` ${o.note[0]}.` : ""}\n`,
          ),
        ],
        {
          kind: run ? "lines" : heads.length ? "pairs" : "dots",
          across: heads,
          acrossName: o.across ?? "",
          rows,
          rowIs: o.rowIs,
          rowsAre: `${o.rowIs}s`,
          measure: o.measure,
          title: o.title,
          strong: o.strong ?? [],
          ...(o.note ? { note: { text: o.note[0], on: o.note[1], at: o.note[2] } } : {}),
        },
      );
    };
    const DRAIN = "A drain ran under it",
      HEAPS = { Covered: "20.0 18.1 15.8 14.0", Open: "20.0 16.4 13.1 12.6" },
      heaps = (note?: [string, string, string], rows: Record<string, string> = HEAPS): Way => ({
        title: "The covered heap lost 30% of its weight",
        measure: "Weight of the heap, kg",
        across: "Week",
        steps: ["0", "2", "4", "6"],
        rowIs: "heap",
        strong: ["Covered"],
        rows,
        ...(note ? { note } : {}),
      });
    const wheels = (note: [string, string, string]): Way => ({
      title: "The heavy wheel handed on 82% of its spin",
      measure: "Spin energy, J",
      steps: ["Before the touch", "After the touch"],
      rowIs: "wheel",
      strong: ["Heavy wheel"],
      rows: { "Heavy wheel": "6.50 5.33", "Light wheel": "4.10 2.62" },
      note,
    });
    const butt = (at: string): Way => ({
      title: "The water butt lost 35% of its water in a dry week",
      measure: "Water in the butt, cm",
      across: "Day",
      steps: ["0", "1", "2", "4", "6", "7"],
      rowIs: "butt",
      rows: { Butt: "80 77 73 66 57 52" },
      note: [DRAIN, "Butt", at],
    });
    const CASES: [string, Way, string][] = [
      [
        "the label under a pair\u2019s second number, with the note under that",
        wheels(["A loose bolt took the rest", "Heavy wheel", "After the touch"]),
        "82% of 6.50",
      ],
      ["the same with the note on the first number", wheels(["A loose bolt took the rest", "Heavy wheel", "Before the touch"]), "82% of 6.50"],
      ["the last number of one line, its share and its note", butt("7"), "35% less"],
      ["a line with its note somewhere else", butt("2"), "35% less"],
      ["a line\u2019s name, its share and its own note", heaps([DRAIN, "Covered", "6"]), "30% less"],
      ["a line\u2019s share over the other line\u2019s name", heaps(), "30% less"],
      ["and with the note on that other line", heaps([DRAIN, "Open", "6"]), "30% less"],
      [
        "a share among five names",
        heaps(undefined, {
          ...HEAPS,
          "By the wall": "19.0 17.4 14.9 13.1",
          "In the tub": "18.0 16.9 15.0 14.4",
          "Turned weekly": "21.0 16.0 13.0 12.4",
        }),
        "30% less",
      ],
      [
        "two rows, on a phone the note under the share",
        {
          title: "Blunt blades wasted 24% more cloth",
          measure: "Cloth wasted, m",
          rowIs: "blade",
          strong: ["Blunt"],
          rows: { Sharp: "25.0", Blunt: "31.0" },
          note: ["The tap was left on one night", "Blunt", ""],
        },
        "24% more",
      ],
    ];
    for (const [what, o, label] of CASES) {
      const d = await made3(o),
        g = d.plain;
      is(
        `3: ${what}: drawn, with the title\u2019s own share on it at every size`,
        !!g && ALL.every((w) => labels(g, w).some((q) => q.t === label)),
        g ? ALL.map((w) => show(g, w)) : why(d),
      );
      if (!g) continue;
      for (const w of ALL)
        is(`3 must: ${what}: it stands clear of every other piece of writing, ${w} wide`, !close(g, w).length, [close(g, w), show(g, w)]);
      // It still goes with its own number or name: that stands straight over it, or beside it.
      for (const w of [340, 720]) {
        const T = all(g, w),
          q = T.find((x) => x.t === label)!;
        is(
          `3 must not: ${what}: it keeps close to its own, ${w} wide`,
          T.some(
            (o1) =>
              o1 !== q &&
              bold(o1) &&
              (gap(o1, q) < 0.5 || (Math.abs(o1.y + o1.h - q.y - q.h) < 6 && Math.min(Math.abs(o1.x + o1.w - q.x), Math.abs(q.x + q.w - o1.x)) < 14)),
          ),
          show(g, w),
        );
      }
    }
    // Two averages in a file of visits: the share under the later one, and its note under that.
    {
      const v = (mid: number, wide: number, n: number) =>
          Array.from({ length: n }, (_, i) => Math.round(mid + ((((i * 7) % n) - (n - 1) / 2) / ((n - 1) / 2)) * wide)),
        visits = [...v(50, 13, 27), ...v(70, 15, 31)],
        parts = ["Before the sign (days 1 to 27)", "With the sign (days 28 to 58)"] as const;
      const d = await graph(
          [
            file(
              "report.md",
              `# The new sign\n\nI counted visits to the stall on 58 days. The sign went up on day 28.\n\n| Part of the count | Mean visits a day |\n|---|---|\n| ${parts[0]} | 50.0 |\n| ${parts[1]} | 70.0 |\n\nVisits rose 40% once the sign went up. The road was shut.\n`,
            ),
            file("visits.csv", `day,visits\n${visits.map((q, i) => `${i + 1},${q}`).join("\n")}\n`),
          ],
          {
            title: "Visits rose 40% once the sign went up",
            measure: "Mean visits a day",
            rowIs: "part of the count",
            rowsAre: "parts of the count",
            rows: [
              { name: parts[0], values: ["50.0"] },
              { name: parts[1], values: ["70.0"] },
            ],
            note: { text: "The road was shut", on: parts[1], at: "" },
          },
        ),
        g = d.every;
      is(
        "3: two level lines: the share and the note are both on it",
        !!g && ALL.every((w) => labels(g, w).length === 1 && all(g, w).some((q) => mine(g, q))),
        g ? ALL.map((w) => show(g, w)) : why(d),
      );
      if (g)
        for (const w of ALL)
          is(`3 must: two level lines: the share under the later average stands clear of its note, ${w} wide`, !close(g, w).length, [
            close(g, w),
            show(g, w),
          ]);
    }
    // A grey name over a black note reads as its first words, as a grey share does. A bold one heads it.
    {
      const under = (g: Checked, w: number) => {
        const T = all(g, w),
          first = T.find((q) => mine(g, q));
        return (
          first &&
          T.filter((q) => letters(q.t) && !LABEL.test(q.t) && q.size < first.size * 1.2 && !mine(g, q) && gap(q, first) < 3)
            .map((q) => ({ t: q.t, bold: bold(q), gap: gap(q, first) }))
            .sort((a, b) => a.gap - b.gap)[0]
        );
      };
      const grey = (await made3(heaps([DRAIN, "Open", "6"]))).plain!,
        dark = (await made3({ ...heaps([DRAIN, "Covered", "6"]), title: "The covered heap kept more weight" })).plain!;
      for (const w of [520, 680, 720]) {
        const a = under(grey, w),
          b = under(dark, w);
        is(`3 must: a grey name stands clear of its line\u2019s note, ${w} wide`, !!a && a.t === "Open" && !a.bold && a.gap >= 0.8, [
          a,
          show(grey, w),
        ]);
        is(`3 must not: a bold name still heads its line\u2019s note, ${w} wide`, !!b && b.t === "Covered" && b.bold && b.gap < 0.45, [
          b,
          show(dark, w),
        ]);
      }
    }
    // The same in a spread, where "average" stands beside the number over the note.
    {
      const g = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
        .map((n) => roll("deep spreads", n))
        .filter(
          (q): q is Checked =>
            !!q &&
            ALL.every((w) => {
              const T = all(q, w),
                kind = T.find((x) => /^(?:average|median)$/.test(x.t)),
                first = T.find((x) => mine(q, x));
              return !!kind && !!first && first.y > kind.y && first.y - kind.y < 3 * kind.size;
            }),
        );
      is("3: spreads with a note under their average", g.length > 1, g.length);
      const bad = g.flatMap((q) =>
        ALL.flatMap((w) => {
          const T = all(q, w),
            kind = T.find((x) => /^(?:average|median)$/.test(x.t))!,
            first = T.find((x) => mine(q, x))!,
            n = (first.y - kind.y - kind.h) / kind.size;
          return n < 0.75 ? [`${kind.t} / ${first.t} ${n.toFixed(2)} at ${w}`] : [];
        }),
      );
      is("3 must: in a spread the note stands clear of the words beside the average", !bad.length, bad);
    }
    // Where there is no room for all of them the share goes, never the note and never a name.
    {
      const o = heaps(["The tap was left on one night", "Covered", "6"], {
          ...HEAPS,
          "By the wall": "19.0 17.4 14.9 13.1",
          "In the tub": "18.0 16.9 15.0 14.4",
          "Turned weekly": "21.0 16.0 13.0 12.4",
        }),
        g = (await made3(o)).plain!;
      for (const w of [520, 680, 720]) {
        const T = all(g, w),
          text = T.map((q) => q.t).join(" ");
        is(
          `3 must: no room for the share under its name and note, so it goes, ${w} wide`,
          !labels(g, w).length && text.includes("The tap was left on one night") && Object.keys(o.rows).every((n) => text.includes(n)),
          show(g, w),
        );
        const last = T.filter((q) => mine(g, q)).at(-1)!,
          next = T.filter((q) => letters(q.t) && !mine(g, q)).map((q) => gap(last, q));
        is(`3 must: and the next name stands clear of the note, ${w} wide`, Math.min(...next) >= 0.8, show(g, w));
      }
    }

    // Tables made by the hundred: one line or four, pairs, rows, a note on any point or none.
    {
      const NAMES = "Oak Ash Elm Birch Hazel Alder Willow Holly".split(" "),
        NOTES = ["Moved twice", "The tap was left on one night", "Measured again next day, with the same answer", "By the open window"],
        bad: string[] = [];
      let pages = 0,
        drawn = 0;
      for (let i = 1; i <= 90; i++) {
        const D = dice(i),
          pick = <T,>(l: readonly T[]) => l[Math.floor(D.next() * l.length)]!,
          way = pick(["line", "lines", "pairs", "rows"] as const),
          k = way === "line" ? 1 : 2 + Math.floor(D.next() * 4),
          names = NAMES.slice(0, k),
          n = way === "rows" ? 1 : way === "pairs" ? 2 : 3 + Math.floor(D.next() * 4),
          steps = way === "rows" ? undefined : way === "pairs" ? ["Wet", "Dry"] : Array.from({ length: n }, (_, j) => String(2 * j + 1));
        const rows = Object.fromEntries(
            names.map((q) => {
              let v = 20 + D.next() * 60;
              const by = (D.next() - 0.5) * 16;
              return [
                q,
                Array.from({ length: n }, () => {
                  const t = v.toFixed(1);
                  v = Math.max(4, v + by + (D.next() - 0.5) * 10);
                  return t;
                }).join(" "),
              ];
            }),
          ),
          nums = (q: string) => rows[q]!.split(" ").map(Number),
          a = way === "rows" ? nums("Ash")[0]! : nums("Oak")[0]!,
          b = nums("Oak").at(-1)!,
          ch = Math.round((b / a - 1) * 100);
        if (Math.abs(ch) < 5) continue;
        const g = (
          await made3({
            title:
              way === "rows"
                ? `Oak weighed ${Math.abs(ch)}% ${ch > 0 ? "more" : "less"} than ash`
                : `The oak block ${ch > 0 ? "gained" : "lost"} ${Math.abs(ch)}% ${ch > 0 ? "in weight" : "of its weight"}`,
            measure: "Weight of the block, g",
            rowIs: "block",
            strong: ["Oak"],
            rows,
            ...(steps ? { steps } : {}),
            ...(way === "line" || way === "lines" ? { across: "Week" } : {}),
            ...(D.next() < 0.8 ? { note: [pick(NOTES), pick(names), steps ? pick(steps) : ""] as [string, string, string] } : {}),
          })
        ).plain;
        if (!g) continue;
        for (const w of ALL) {
          pages++;
          if (labels(g, w).length) drawn++;
          for (const c of close(g, w)) bad.push(`${i} ${way} at ${w}: ${c}`);
        }
      }
      is(
        `3 must: on ${drawn} of ${pages} pages with a share, none of them stands within a line\u2019s space of other words`,
        pages > 250 && drawn > pages * 0.7 && !bad.length,
        [pages, drawn, bad.length, bad.slice(0, 10)],
      );
    }
  }

  /* ================ 4. a limit's name sits at its own line ================ */
  {
    type Seg = readonly [number, number, number, number];
    const WIDE = [320, 340, 520, 680, 720] as const,
      seconds = (g: Checked, w: number) => page(g, w).drawings[0]!;
    /** Level lines of one kind. A line drawn as a run of short pieces is one line. */
    const level = (svg: string, cls: RegExp): Seg[] =>
      linesOf(svg)
        .filter((q) => cls.test(q.cls))
        .flatMap((q): Seg[] => {
          const f = q.at.filter((s) => Math.abs(s[1] - s[3]) < 0.6);
          return f.length > 4 && f.every((s) => Math.abs(s[1] - f[0]![1]) < 0.6)
            ? [[Math.min(...f.map((s) => Math.min(s[0], s[2]))), f[0]![1], Math.max(...f.map((s) => Math.max(s[0], s[2]))), f[0]![1]]]
            : [...f];
        });
    /** Where a limit's name stands at one size: how far from its own line, on how many lines of words, across which other level lines, and its pointer with what else stands where that ends. */
    const named = (g: Checked, w: number) => {
      const d = seconds(g, w),
        r = g.recipe,
        name = r.guide!.name!,
        val = [...r.stated, ...r.facts].find((f) => f.id === r.guide!.at)!.text,
        own = level(d.svg, /gx-guide\b/)
          .filter((s) => s[2] - s[0] > 60)
          .at(-1),
        T = wordsOf(d.svg, guess(1)).filter((q) => !/gx-tk/.test(q.cls)),
        under = `${page(g, w).tested} ${page(g, w).told}`.toLowerCase().includes(name.toLowerCase());
      if (!own) return { at: "no line" as const, under };
      let mine: Word[] = [];
      T.forEach((_, i) => {
        for (let n = 1; n <= 5 && !mine.length; n++) {
          const t = T.slice(i, i + n)
            .map((q) => q.t)
            .join(" ")
            .toLowerCase();
          if (t.startsWith(name.toLowerCase()) && t.includes(val.toLowerCase())) mine = T.slice(i, i + n);
        }
      });
      if (!mine.length) return { at: under ? ("under" as const) : ("gone" as const), under };
      const x = Math.min(...mine.map((q) => q.x)),
        y = Math.min(...mine.map((q) => q.y)),
        b = { x, y, w: Math.max(...mine.map((q) => q.x + q.w)) - x, h: Math.max(...mine.map((q) => q.y + q.h)) - y },
        line = own[1],
        away = Math.max(line - b.y - b.h, b.y - line);
      const near = (px: number, py: number) => px > b.x - 9 && px < b.x + b.w + 9 && py > b.y - 9 && py < b.y + b.h + 9,
        lead = linesOf(d.svg)
          .filter((q) => /gx-lead\b/.test(q.cls))
          .flatMap((q) => q.at)
          .map((s): Seg => (near(s[0], s[1]) ? s : [s[2], s[3], s[0], s[1]]))
          .find((s) => near(s[0], s[1]) && Math.abs(s[3] - line) < 5);
      const others = [...level(d.svg, /gx-(?:grid|axis)\b/), ...level(d.svg, /gx-(?:mid|level)\b/)].filter((s) => Math.abs(s[1] - line) > 1),
        across = others.filter((s) => s[1] > b.y && s[1] < b.y + b.h && s[0] < b.x + b.w && s[2] > b.x).length,
        bars = level(d.svg, /gx-mid\b/),
        number = level(d.svg, /gx-(?:grid|axis)\b/).some(
          (s) => Math.abs(s[1] - line) > 1 && s[1] > b.y && s[1] < b.y + b.h && s[2] > b.x && b.x - s[0] < 28,
        );
      const alone = lead
        ? Math.min(
            ...d.hits.x.map((q, i) => Math.hypot(q - lead[2], d.hits.y[i]! - lead[3])),
            ...bars.map((s) => Math.hypot(Math.max(s[0] - lead[2], 0, lead[2] - s[2]), s[1] - lead[3])),
          )
        : Infinity;
      return {
        at: lead ? ("pointer" as const) : ("line" as const),
        under,
        away: Math.round(away),
        lines: mine.length,
        across,
        /** Over the start of another line, where that line's own number stands. */ number,
        alone: Math.round(alone),
        end: Math.round(own[2] - b.x - b.w),
        b,
        line,
        words: mine.map((q) => q.t).join(" / "),
      };
    };
    const at = (g: Checked, w: number) => {
        const q = named(g, w);
        return `${w}: ${q.at}${"words" in q ? ` ${q.words}, ${q.away} off${q.across ? `, across another line${q.number ? " by its number" : ""}` : ""}${q.at === "pointer" ? `, ${q.alone} from what else is there` : ""}` : ""}`;
      },
      all = (g: Checked) => WIDE.map((w) => at(g, w));
    /** Milk in a cool box: seven numbers of ice packs, each tried three times, and the warmth it must stay under. */
    const cool = (limit: string, warm = [19.2, 12.8, 8.7, 6.6, 6.2, 6.4, 6.9], value = "7.5") => {
      const title = `3 ice packs kept the milk under ${value} \u00b0C`,
        runs = warm.map((v, i) => [v - 0.3 - (i % 2) * 0.1, v + 0.1, v + 0.2 + (i % 2) * 0.1]);
      return graph(
        [
          file(
            "report.md",
            `# Keeping milk cold\n\n${title}. ${limit}: ${value} \u00b0C.\n\n| Ice packs | Mean warmth, \u00b0C |\n|---|---|\n${warm.map((v, i) => `| ${i} | ${v.toFixed(1)} |`).join("\n")}\n\nEach number of packs was tried 3 times.\n`,
          ),
          file("runs.csv", `Ice packs,Warmth (\u00b0C)\n${runs.flatMap((v, i) => v.map((q) => `${i},${q.toFixed(1)}`)).join("\n")}\n`),
        ],
        {
          kind: "lines",
          measure: "Mean warmth, \u00b0C",
          across: warm.map((_, i) => String(i)),
          acrossName: "Ice packs",
          rows: [{ name: "Mean warmth", values: warm.map((v) => v.toFixed(1)) }],
          rowIs: "measure",
          rowsAre: "measures",
          limit: { value, name: limit, on: "values" },
          title,
        },
      );
    };
    /** Twelve weeks of late buses, six before a new timetable and six after it, with the ceiling the council set between the two averages. */
    const buses = (limit: string, late = [14.6, 9.1, 6, 7.1, 9.3, 8.3, 8.2, 4.7, 2.5, 6, 8.8, 2.3]): Checked => {
      const D = rows(
          num("Late", late, 1),
          order(
            "Week",
            late.map((_, i) => i + 1),
          ),
        ),
        F = [fact(D, "F1", "mean", "Late", "Week <= 6", { dp: 1 }), fact(D, "F2", "mean", "Late", "Week >= 7", { dp: 1 })];
      return {
        recipe: recipe({
          form: "time",
          x: "Week",
          y: ["Late"],
          centre: "mean",
          title: "Fewer buses ran late under the new timetable",
          mark: "F2",
          steps: ["F1", "F2"],
          note: "The new timetable ran by day only",
          noteOn: "Week >= 7",
          guide: { kind: "level", at: "S1", axis: "y", name: limit },
          stated: [says("S1", "6.5", 6.5)],
          names: { Late: "Late buses in every 1,000", Week: "Week", row: "week", F1: "Old timetable", F2: "New timetable" },
          facts: F,
        }),
        data: D,
      };
    };
    // A name too long for one line of words on a phone. The bar of an average ends beside the only free part of its line.
    for (const n of ["Limit in the food rules", "Highest the shop allows"]) {
      const d = await cool(n);
      is(`4: ${n}: both pictures are there`, !!d.plain && !!d.every, why(d));
      for (const k of ["plain", "every"] as const)
        for (const w of WIDE) {
          const q = named(d[k]!, w);
          is(`4 must: ${n}, ${k}: straight over its own line or under it, with no pointer, ${w} wide`, q.at === "line" && q.away <= 8, at(d[k]!, w));
          if (w > 500)
            is(
              `4 must not: ${n}, ${k}: on one line of words where there is room, ${w} wide`,
              q.at === "line" && q.lines === 1 && q.across === 0,
              at(d[k]!, w),
            );
        }
    }
    // A short name has its place at the line's right-hand end, as it had.
    {
      const d = await cool("Safe limit");
      for (const k of ["plain", "every"] as const)
        both(
          `4 must not: a short name, ${k}: towards the right-hand end of its line, on one line of words`,
          (w) => {
            const q = named(d[k]!, w);
            return q.at === "line" && q.lines === 1 && q.away <= 8 && q.end < 60;
          },
          (w) => [at(d[k]!, w), named(d[k]!, w)],
        );
    }
    // Between two averages: the averages' own words have only their own stretch to stand at, so the limit's longer name goes round them.
    {
      const two = buses("Most the council allows 6.5"),
        far = buses("Council\u2019s late-bus ceiling 6.5"),
        short = buses("Ceiling 6.5"),
        said = (g: Checked, w: number) =>
          wordsOf(seconds(g, w).svg, guess(1))
            .filter((q) => /5\.4|9\.1|timetable|ran by day/.test(q.t))
            .map((q) => `${q.t} ${Math.round(q.x)},${Math.round(q.y)}`)
            .join(" | ");
      for (const w of [680, 720])
        is(`4 must: between two averages, on two lines at its own line, ${w} wide`, named(two, w).at === "line", at(two, w));
      for (const w of WIDE) {
        is(`4 must not: and the averages\u2019 own words don\u2019t move for it, ${w} wide`, said(two, w) === said(far, w), [
          said(two, w),
          said(far, w),
        ]);
        for (const g of [two, far, short]) {
          const q = named(g, w);
          if (q.at === "pointer")
            is(
              `4 must: with no room at the line, a pointer to a part of it where nothing else stands, and the words on no other line, ${w} wide`,
              q.alone >= 14 && !q.across,
              at(g, w),
            );
          else is(`4 must: at its own line, and not by the number of another, ${w} wide`, q.at === "line" && q.away <= 12 && !q.number, at(g, w));
        }
      }
    }

    // Made by the dozen: averages among their readings, falling, rising, humped and dipped, with a limit anywhere among them.
    {
      const LIMS = [
          "Limit in the rules",
          "Safe limit",
          "Target",
          "Level the club promised in 2019",
          "Lowest pass mark for the frame",
          "Mean for the whole league",
        ],
        pages: { id: string; q: ReturnType<typeof named> }[] = [];
      for (let i = 1; i <= 48; i++) {
        const D = dice(i * 6151 + 5),
          n = D.int(4, 9),
          step = D.pick([1, 5, 10, 60]),
          shape = D.pick(["fall", "rise", "hump", "dip", "line"]),
          top = D.pick([1, 8, 40, 900]),
          each = D.pick([2, 3, 3, 5, 8]),
          dp = top < 5 ? 2 : top < 100 ? 1 : 0;
        const mid = Array.from({ length: n }, (_, k) => {
            const t = k / (n - 1);
            return (
              top *
              (shape === "fall"
                ? 0.3 + 0.7 * Math.exp(-3.2 * t)
                : shape === "rise"
                  ? 1 - 0.7 * Math.exp(-3.2 * t)
                  : shape === "hump"
                    ? 0.35 + 0.6 * Math.sin(Math.PI * t)
                    : shape === "dip"
                      ? 0.95 - 0.6 * Math.sin(Math.PI * t)
                      : 0.3 + 0.6 * t)
            );
          }),
          sorted = [...mid].sort((a, b) => a - b),
          j = D.int(1, n - 1),
          lim = (sorted[j - 1]! + sorted[j]!) / 2,
          text = lim.toFixed(dp);
        const data = rows(
            num(
              "Hours",
              mid.flatMap((_, k) => Array.from({ length: each }, () => k * step)),
              0,
            ),
            num(
              "Bend",
              mid.flatMap((v) => Array.from({ length: each }, () => v + D.bell() * top * 0.02)),
              dp,
              "mm",
            ),
          ),
          best = Math.max(
            0,
            mid.findIndex((v) => (shape === "fall" || shape === "dip" ? v < lim : v > lim)),
          );
        const g: Checked = {
          recipe: recipe({
            form: "cloud",
            x: "Hours",
            y: ["Bend"],
            centre: "mean",
            title: "A longer soak brought the bend of the frame past the limit",
            mark: "F1",
            guide: { kind: "level", at: "S1", name: D.pick(LIMS) },
            stated: [says("S1", text, Number(text), "mm")],
            facts: [fact(data, "F1", "mean", "Bend", `Hours = ${best * step}`, { dp, extra: ["Hours"] })],
            names: { row: "frame", Hours: "Hours of soaking", Bend: "Bend of the frame" },
          }),
          data,
        };
        for (const w of WIDE) pages.push({ id: `${i} at ${w}: ${at(g, w)}`, q: named(g, w) });
      }
      const led = pages.filter(({ q }) => q.at === "pointer"),
        own = pages.filter(({ q }) => q.at === "line"),
        tell = (l: typeof pages) => [l.length, l.map((p) => p.id).slice(0, 8)];
      is(
        "4 must: every limit is named, on the picture or under it",
        !pages.some(({ q }) => q.at === "gone"),
        tell(pages.filter(({ q }) => q.at === "gone")),
      );
      is(
        `4 must: of ${pages.length} pages, fewer than one in ten need a pointer`,
        led.length * 10 < pages.length && own.length * 10 > pages.length * 8.5,
        tell(led),
      );
      is(
        "4 must: a pointer goes to a part of the line where nothing else stands",
        led.every(({ q }) => "alone" in q && q.alone! >= 12),
        tell(led.filter(({ q }) => "alone" in q && q.alone! < 12)),
      );
      is(
        "4 must: a name with no pointer stands at its own line",
        own.every(({ q }) => "away" in q && q.away! <= 16),
        tell(own.filter(({ q }) => "away" in q && q.away! > 16)),
      );
      // One line of words straight over its own line may still cross a pale one, as it did.
      const strays = pages.filter(({ q }) => "number" in q && q.number && !(q.at === "line" && q.lines === 1 && q.away! <= 8));
      is("4 must not: a name by the number of another line", !strays.length, tell(strays));
    }
  }

  /* ================ 5. "one dot each" is said where a dot is one reading, or one of the things named ================ */
  {
    /** "3 waxes, one dot each.", "one dot for each wax", "One dot per wax.": each of them calls a dot one of something. A line for each pond promises no reading. */
    const ONE = /\bone (?!line\b)[a-z]+ (?:each\b|for each\b|per\b)/i,
      MID = /\b(?:average|mean|median)s?\b/gi,
      hears = (p: ReturnType<typeof page>) => clean(/aria-label="([^"]*)"/.exec(p.drawings[0]!.svg)?.[1] ?? ""),
      heard = (g: Checked, w: number) => hears(page(g, w));
    /** "6 hives, one dot each." is true of a hive's own average too. A dot that is an average is never one reading. */
    const owned = (t: string) => t.replace(/\b[\d,]+ (?!readings?\b)[a-z][a-z -]*, one (?:dot|line|two-dot line) each\b/gi, "");
    const tell = (g: Checked, w: number) => {
        const p = page(g, w);
        return [p.over, p.on, p.tested, p.told, p.press, hears(p)];
      },
      mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    /** What stands over the picture, and that neither the page, the press nor a screen reader's words call one of its dots one reading. */
    const over = (what: string, g: Checked | null | undefined, line: string, listens?: string) => {
      is(`5: ${what}: there is a picture`, !!g);
      if (g)
        both(
          `5 must: ${what}`,
          (w) => {
            const p = page(g, w),
              h = hears(p);
            return (
              p.over === line &&
              !ONE.test(owned([p.shown, ...p.press, h].join(" | "))) &&
              p.count <= 40 &&
              (listens === undefined || h.endsWith(listens))
            );
          },
          (w) => tell(g, w),
        );
    };
    const still = (what: string, g: Checked | null | undefined, line: string) => {
      is(`5: ${what}: there is a picture`, !!g);
      if (g)
        both(
          `5 must not: ${what}`,
          (w) => page(g, w).over === line && heard(g, w).endsWith(line),
          (w) => tell(g, w),
        );
    };

    /** Three waxes, five candles of each, burned till they went out. */
    const WAX = ["Soy", "Beeswax", "Paraffin"],
      RUNS = [
        [7.8, 8.1, 8.3, 8.6, 8.2],
        [9.2, 9.5, 9.8, 9.9, 9.6],
        [6.6, 7.0, 7.3, 7.6, 7.0],
      ],
      AVG = ["8.2", "9.6", "7.1"],
      LONGEST = "Beeswax candles burned longest, at 9.6 hours";
    const candles = async (
      o: {
        runs?: number[][];
        vals?: string[];
        copied?: string[];
        head?: string;
        caption?: string;
        after?: string;
        foot?: string;
        measure?: string;
        title?: string;
        tested?: string;
        sheet?: boolean;
      } = {},
    ) => {
      const v = o.vals ?? AVG,
        title = o.title ?? LONGEST,
        head = o.head ?? "Burn time (hours)",
        files = [
          file(
            "report.md",
            `# How long candles burn\n\nI lit candles of three waxes and timed each one till it went out.\n\n${o.sheet ? "" : `${o.caption ? `${o.caption}\n\n` : ""}| Wax | ${head} |\n|---|---|\n${WAX.map((w, i) => `| ${w} | ${v[i]} |`).join("\n")}\n\n`}${o.after ? `${o.after}\n\n` : ""}${title}.${o.tested ? ` ${o.tested}.` : ""}\n`,
          ),
        ];
      if (o.runs)
        files.push(
          file("burns.csv", `Wax,Candle,Burn time (hours)\n${WAX.flatMap((w, i) => o.runs![i]!.map((r, k) => `${w},${k + 1},${r}`)).join("\n")}\n`),
        );
      if (o.sheet) files.push(file("table.csv", `Wax,${head}\n${WAX.map((w, i) => `${w},${v[i]}`).join("\n")}\n${o.foot ?? ""}\n`));
      return graph(files, {
        measure: o.measure ?? "Burn time, hours",
        rows: WAX.map((w, i) => ({ name: w, values: [(o.copied ?? v)[i]!] })),
        rowIs: "wax",
        rowsAre: "waxes",
        strong: ["Beeswax"],
        title,
        tested: o.tested ?? "",
      });
    };
    const PM = AVG.map((v, i) => `${v} \u00b1 0.${3 + i}`),
      EACH = "Each dot is an average.",
      HEARS = "3 waxes, each dot an average.";
    /* Where a table gives a spread with every average, a thin line shows it, and the same sentence says what it is. */
    const SD = "reaches one standard deviation either way, the usual spread of the readings.",
      PLUS = "is the \u00b1 the project gives.",
      withLine = (t: string, does: string) => `${t.slice(0, -1)}, and each thin line ${does}`;
    // Our own sums say what the numbers are, whatever the table calls them.
    {
      const d = await candles({ runs: RUNS });
      over("three numbers that our sums show to be averages", d.plain, EACH, HEARS);
      still("the picture of every candle, where a dot is one", d.every, "15 readings, one dot each.");
    }
    over(
      "three that our sums show to be medians",
      (await candles({ runs: RUNS, vals: ["8.2", "9.6", "7.0"] })).plain,
      "Each dot is a median.",
      "3 waxes, each dot a median.",
    );
    over("typed with a \u00b1 as well", (await candles({ runs: RUNS, vals: PM })).plain, withLine(EACH, PLUS), withLine(HEARS, PLUS));
    // With no readings to add up, the source's own words say it.
    for (const [what, o] of [
      ["the heading over them says mean", { head: "Mean burn time (hours)" }],
      ["the heading of a file does", { head: "mean_burn_time (hours)", sheet: true }],
      ["the caption over numbers typed with a \u00b1", { vals: PM, caption: "Table 1. Mean of five candles, \u00b1 one standard deviation" }],
      ["a line of its own on the sheet", { vals: PM, sheet: true, foot: "mean \u00b1 SD of five candles" }],
      ["the write-up, of every number typed so", { vals: PM, after: "Values are means \u00b1 one standard deviation." }],
      ["and with +/-", { vals: AVG.map((v) => `${v} +/- 0.3`), after: "Results are given as mean +/- SD." }],
      ["the caption over a spread in brackets", { vals: AVG.map((v) => `${v} (0.3)`), copied: AVG, caption: "Table 1. Means (SD in brackets)" }],
    ] as [string, Parameters<typeof candles>[0]][])
      over(`${what}`, (await candles(o)).plain, o?.vals ? withLine(EACH, SD) : EACH, o?.vals ? withLine(HEARS, SD) : HEARS);
    // Typed with a ± and nothing says what it is: a slope has one too. So the page calls it nothing.
    for (const [what, o] of [
      ["typed with a \u00b1, and no word says more", { vals: PM }],
      ["the same where the answer left the \u00b1 off", { vals: PM, copied: AVG }],
    ] as [string, Parameters<typeof candles>[0]][]) {
      const g = (await candles(o)).plain;
      over(what, g, `Each thin line ${PLUS}`, `3 waxes, one dot each. Each thin line ${PLUS}`);
      if (g)
        both(
          `5 must: ${what}: nor is it called an average`,
          (w) => ![page(g, w).shown, ...page(g, w).press, heard(g, w)].join(" ").match(MID),
          (w) => tell(g, w),
        );
    }
    // Said once: by the scale, by the title, or by the line about the test.
    {
      const once = (what: string, g: Checked | null | undefined) => {
        over(what, g, "");
        if (g)
          both(
            `5 must: ${what}: once in view, and not again behind the press`,
            (w) => page(g, w).shown.match(MID)?.length === 1 && !page(g, w).press.some((t) => /^Each dot/.test(t)),
            (w) => tell(g, w),
          );
      };
      once(
        "the scale\u2019s own name says it",
        (await candles({ runs: RUNS, head: "Mean burn time (hours)", measure: "Mean burn time, hours" })).plain,
      );
      once("the title says it", (await candles({ runs: RUNS, title: `${LONGEST} on average` })).plain);
      once("the line about the test says it", (await candles({ runs: RUNS, tested: "Averages of five candles of each wax in a still room" })).plain);
    }

    /** Six hives known by a code, so the page has to say what H1 to H6 are. Three combs from each. */
    const HIVES = ["H1", "H2", "H3", "H4", "H5", "H6"],
      COMBS = HIVES.map((_, i) => [1.1, 1.3, 1.5].map((v, k) => v + ((i * 7) % 5) * [0.22, 0.2, 0.24][k]!)),
      POOR = "The best comb weighed nearly twice the poorest";
    const hives = (o: { vals?: string[]; csv?: string; measure?: string; head?: string; title?: string; tested?: string } = {}) => {
      const v = o.vals ?? COMBS.map((c) => mean(c).toFixed(2)),
        title = o.title ?? POOR,
        m = o.measure ?? "Honey per comb, kg";
      return graph(
        [
          file(
            "report.md",
            `# Honey\n\nI weighed the honey from one orchard.\n\n| Hive | ${o.head ?? m} |\n|---|---|\n${HIVES.map((h, i) => `| ${h} | ${v[i]} |`).join("\n")}\n\n${title}.${o.tested ? ` ${o.tested}.` : ""}\n`,
          ),
          ...(o.csv ? [file("combs.csv", o.csv)] : []),
        ],
        { measure: m, rows: HIVES.map((h, i) => ({ name: h, values: [v[i]!] })), rowIs: "hive", rowsAre: "hives", title, tested: o.tested ?? "" },
      );
    };
    const combs = (list: (i: number) => (number | string)[], head = "Honey (kg)") =>
        `Hive,Comb,${head}\n${HIVES.flatMap((h, i) => list(i).map((c, k) => `${h},${k + 1},${c}`)).join("\n")}\n`,
      WEIGHED = combs((i) => COMBS[i]!.map((c) => c.toFixed(2)));
    over("the count is needed, and says it", (await hives({ csv: WEIGHED })).plain, "6 hives, each dot an average.", "6 hives, each dot an average.");
    over(
      "the count is needed, and nothing says what a \u00b1 is",
      (await hives({ vals: COMBS.map((c) => `${mean(c).toFixed(2)} \u00b1 0.2`) })).plain,
      `6 hives, one dot each. Each thin line ${PLUS}`,
      `6 hives, one dot each. Each thin line ${PLUS}`,
    );
    over(
      "the count is needed, and the scale has said it",
      (await hives({ csv: WEIGHED, measure: "Mean honey per comb, kg" })).plain,
      "6 hives, one dot each.",
      "6 hives, each dot an average.",
    );
    {
      const mixed = await hives({
        csv: combs((i) => COMBS[i]!.map((c) => c.toFixed(2)).slice(0, i === 2 ? 1 : 3)),
        vals: COMBS.map((c, i) => (i === 2 ? c[0]! : mean(c)).toFixed(2)),
      });
      over("one hive gave one comb: some are averages and one isn\u2019t", mixed.plain, "6 hives, one dot each.", "6 hives, one dot each.");
    }
    {
      const tested = "6 hives stood in one orchard all summer",
        g = (await hives({ csv: WEIGHED, tested })).plain;
      over("the line about the test has the count and can\u2019t lose it", g, EACH);
      if (g)
        both(
          "5 must not: and that line is whole",
          (w) => page(g, w).tested === `${tested}.`,
          (w) => tell(g, w),
        );
    }
    {
      const g = pots({ unclear: undefined, names: { row: "reading", rows: "readings" }, each: "average" });
      both(
        "5 must: averages that are called readings are never one dot each",
        (w) => !ONE.test([page(g, w).shown, heard(g, w)].join(" | ")),
        (w) => tell(g, w),
      );
    }
    // One number for each thing, however it was come by, is still one dot each.
    const SIX = "6 hives, one dot each.";
    still("one reading each", (await hives()).plain, SIX);
    {
      const sum = COMBS.map((c) => c.map((v) => Number(v.toFixed(2)))),
        all = sum.map((c) => c.reduce((a, b) => a + b, 0).toFixed(2));
      still("the total of three combs", (await hives({ csv: WEIGHED, vals: all, measure: "Honey from each, kg" })).plain, SIX);
    }
    still(
      "one number written on every row of its hive",
      (await hives({ csv: combs((i) => COMBS[i]!.map(() => mean(COMBS[i]!).toFixed(2))) })).plain,
      SIX,
    );
    {
      const capped = (i: number) => Array.from({ length: 20 }, (_, k) => (k < 6 + ((i * 7) % 11) ? 1 : 0)),
        share = (i: number) => mean(capped(i)).toFixed(2);
      still(
        "a share, which is the average of noughts and ones",
        (
          await hives({
            csv: combs(capped, "Capped"),
            vals: HIVES.map((_, i) => share(i)),
            measure: "Share of cells capped",
            title: "The best comb had most of its cells capped",
          })
        ).plain,
        SIX,
      );
    }
    still(
      "a scale that speaks of another average",
      (
        await hives({
          vals: ["12", "31", "22", "17", "25", "9"],
          measure: "Days above the county average",
          title: "The best comb had a month of warm days",
        })
      ).plain,
      SIX,
    );
    {
      const g = pots({ unclear: undefined, names: { row: "average", rows: "averages" }, holds: "20 pots" });
      both(
        "5 must not: averages that are called averages",
        (w) => page(g, w).over === "40 averages from 20 pots, one dot each.",
        (w) => tell(g, w),
      );
    }

    /** Five depths, three dips at each, in two ponds. */
    const DEEP = [0, 20, 40, 60, 80],
      COOLED = "The shaded pond cooled faster with depth",
      LONG = `${COOLED} than the open one did`;
    const ponds = (o: { title?: string; tested?: string; note?: string; limit?: string } = {}) => {
      const title = o.title ?? COOLED,
        two: [string, number[]][] = [
          ["Shaded pond", [19.4, 18.2, 16.1, 14.0, 12.6]],
          ["Open pond", [18.1, 17.6, 17.0, 16.4, 15.9]],
        ];
      return graph(
        [
          file(
            "report.md",
            `# Ponds\n\nI dipped a thermometer three times at each depth.\n\n| Depth (cm) | ${two.map((t) => t[0]).join(" | ")} |\n|---|---|---|\n${DEEP.map((q, i) => `| ${q} | ${two.map((t) => t[1][i]!.toFixed(1)).join(" | ")} |`).join("\n")}\n\n${title}.${o.tested ? ` ${o.tested}.` : ""}${o.note ? ` ${o.note}.` : ""}${o.limit ? ` ${o.limit}: 15 \u00b0C.` : ""}\n`,
          ),
          file(
            "dips.csv",
            `Pond,Depth (cm),Dip,Warmth (\u00b0C)\n${two.flatMap(([n, l]) => l.flatMap((v, i) => [v - 0.3, v - 0.1, v + 0.4].map((q, k) => `${n},${DEEP[i]},${k + 1},${q.toFixed(1)}`))).join("\n")}\n`,
          ),
        ],
        {
          kind: "lines",
          measure: "Warmth, \u00b0C",
          across: DEEP.map(String),
          acrossName: "Depth, cm",
          rows: two.map(([n, l]) => ({ name: n, values: l.map((v) => v.toFixed(1)) })),
          rowIs: "pond",
          rowsAre: "ponds",
          strong: ["Shaded pond"],
          title,
          tested: o.tested ?? "",
          ...(o.note ? { note: { text: o.note, on: "Shaded pond", at: "40" } } : {}),
          ...(o.limit ? { limit: { value: "15", name: o.limit, on: "values" } } : {}),
        },
      );
    };
    over("the points of two lines", (await ponds()).plain, "Each point is an average.", "2 ponds, one line each; each point is an average.");
    // It is the first to give way, never the line about the test. Then it waits behind the press.
    {
      const tested = "Three dips at each depth on one still morning",
        g = (await ponds({ tested })).plain;
      over("no room for it", g, "");
      if (g)
        both(
          "5 must: no room for it, so the line about the test stands and it waits behind the press",
          (w) => page(g, w).tested === `${tested}.` && page(g, w).press.includes("Each point is an average."),
          (w) => tell(g, w),
        );
    }

    // Small dots for the readings and large ones for their averages: the line under the graph says which is which, whole, or the line over it says it in half the words.
    {
      const SMALL = "Small dots are the 30 readings, large ones their averages.",
        BRIEF = "30 readings and their averages.",
        spring = "A spring comes in here",
        tested = "Three dips at each depth on one still morning";
      const roomy = (await ponds()).every,
        tight = (await ponds({ title: LONG, note: spring, limit: "Coolest for newts" })).every,
        asked = (await ponds({ title: LONG, note: spring, limit: "Coolest for newts", tested })).every,
        full = (await ponds({ title: LONG, note: spring, limit: "Coolest the newts will breed in" })).every,
        past = (await ponds({ title: LONG, note: "A spring comes in at the side here", limit: "Coolest the newts will breed in" })).every;
      is(
        "5: small dots among large ones: all five pages are drawn",
        [roomy, tight, asked, full, past].every((g) => g?.recipe.form === "cloud"),
      );
      both(
        "5 must not: with room the line under the graph says it, and nothing is said over it",
        (w) => page(roomy!, w).told.endsWith(SMALL) && page(roomy!, w).over === "" && !ONE.test(page(roomy!, w).shown + heard(roomy!, w)),
        (w) => tell(roomy!, w),
      );
      for (const [what, g, one] of [
        ["a page with room for half that line", tight, "readings"],
        // "Three dips at each depth" never says that there were thirty, so they are readings (ASKED.md, B2).
        ["a line about the test that wants the room", asked, "readings"],
        ["a page that is full with it", full, "readings"],
      ] as const) {
        const own = (t: string) => t.replace("readings", one);
        over(`small dots among large ones, ${what}`, g, own(BRIEF), own(BRIEF));
        both(
          `5 must: ${what}: never half of it, and the whole waits behind the press`,
          (w) => !page(g!, w).told.includes("Small dots") && page(g!, w).press.includes(own(SMALL)),
          (w) => tell(g!, w),
        );
      }
      const held = { ...tight!, recipe: { ...tight!.recipe, holds: "10 probes" } } as Checked;
      over(
        "small dots among large ones, each probe read three times: the averages are the readings', not the probes'",
        held,
        "30 readings from 10 probes, and their averages.",
        "30 readings from 10 probes, and their averages.",
      );
      both(
        "5 must: the line about the test waits, for without the other nobody knows what the large dots are",
        (w) => page(asked!, w).tested === "" && page(asked!, w).press.some((t) => t.startsWith(tested)),
        (w) => tell(asked!, w),
      );
      both(
        "5 must: no room even for that, so the count alone",
        (w) => page(past!, w).over === "30 readings." && page(past!, w).press.includes(SMALL),
        (w) => tell(past!, w),
      );
      const cut = (t: string, few: number) => fewer(["The scale starts at 5 s, not zero.", t], few).join(" ");
      is(
        "5 must: the script that redraws the page leaves the same line out",
        cut("Small dots are single runs, large ones their medians.", 1) === "The scale starts at 5 s." &&
          cut("Small dots are single runs, large ones their medians.", 0).endsWith("medians."),
        cut("Small dots are single runs, large ones their medians.", 1),
      );
      is(
        "5 must not: dots that are readings, with bars for their averages, are still said shortly",
        cut("Dots are the 45 cubes, bars their averages.", 1) === "The scale starts at 5 s. Dots are the 45 cubes.",
        cut("Dots are the 45 cubes, bars their averages.", 1),
      );
    }

    // The picture of every reading: each dot is one library's average of its months.
    {
      const n = 18,
        lib = (i: number) => `Library ${"ABCDEFGHJKLMNPQRST"[i]}`,
        all = Array.from({ length: n }, (_, i) =>
          Array.from({ length: 12 }, (_, k) => k + 1).flatMap((m) =>
            (i * 5 + m * 7) % 11
              ? [{ m, v: Number((60 + ((i * 37) % 23) + (m > 6 && i % 2 ? 9 : 0) + ((i * 13 + m * 29) % 9) - 4 + m * 1.3).toFixed(1)) }]
              : [],
          ),
        ),
        of = (k: number) => mean(all.filter((_, i) => i % 2 === k).map((l) => mean(l.filter((q) => q.m > 6).map((q) => q.v)))).toFixed(2),
        title = "Libraries open on Sundays lent more books from July";
      const d = await graph(
        [
          file(
            "libraries.csv",
            `library,month,opens Sundays,loans a day\n${all.flatMap((l, i) => l.map((q) => `${lib(i)},2023-${String(q.m).padStart(2, "0")},${i % 2 ? "yes" : "no"},${q.v}`)).join("\n")}\n`,
          ),
          file(
            "report.md",
            `# Sundays at the library\n\nNine of the 18 libraries began to open on Sundays on 1 July 2023. I took each library\u2019s average before 1 July and its average from then on.\n\n| Libraries | Loans a day from 1 July |\n|---|---|\n| Open on Sundays | ${of(1)} |\n| Closed on Sundays | ${of(0)} |\n\n${title}.\n`,
          ),
        ],
        {
          measure: "Loans a day from 1 July",
          rows: [
            { name: "Open on Sundays", values: [of(1)] },
            { name: "Closed on Sundays", values: [of(0)] },
          ],
          rowIs: "library group",
          rowsAre: "library groups",
          strong: ["Open on Sundays"],
          title,
        },
      );
      over("each dot is one library\u2019s average", d.every, "18 libraries, each dot an average.", "18 libraries, each dot an average.");
    }

    // What a heading, a caption or a title calls the numbers.
    for (const [t, want] of [
      ["Mean firmness, N", "average"],
      ["Median wait, days", "median"],
      ["averaged over six slices", "average"],
      ["7-day rolling average", "average"],
      ["Weekly means", "average"],
      ["Means of three dips", "average"],
      ["Slower by 14 ms on average", "average"],
      ["Days above average", undefined],
      ["Distance from the mean", undefined],
      ["Points against the league average", undefined],
      ["Change from the 2019 average", undefined],
      ["Root mean square error", undefined],
      ["Greenwich Mean Time", undefined],
      ["Means of transport", undefined],
      ["Meaning", undefined],
      ["Firmness, N", undefined],
    ] as const)
      is(
        `5 ${want ? "must" : "must not"}: \u201c${t}\u201d ${want ? `calls them ${want}s` : "calls them nothing"}`,
        middleIn(t) === want,
        middleIn(t),
      );

    // On frames of every kind: whatever a mark is known to be, nothing calls it one reading, nothing says twice that it is an average, and nothing else on the page gives way to that.
    {
      const frames: [string, Checked][] = [
          ...Object.entries(made()),
          ...KINDS.flatMap((k) =>
            [1, 2, 3, 4].flatMap((n): [string, Checked][] => {
              const g = roll(k, n);
              return g ? [[`${k} ${n}`, g]] : [];
            }),
          ),
        ],
        bad: string[] = [],
        line = (t: string) => t.replace(/^(?:Each|Large) .+ (?:is an average|is a median|are averages|are medians)\.$/, "");
      let pages = 0,
        told = 0;
      for (const [k, g] of frames) {
        if (/^(?:average|mean|median)s?$/i.test(g.recipe.names.row ?? "")) continue;
        for (const w of SIZES) {
          const a = page(g, w);
          for (const each of ["average", "median", "unsure"] as const) {
            const b = page({ ...g, recipe: { ...g.recipe, each } } as Checked, w),
              id = `${k}, ${each}, ${w}`,
              said = hears(b);
            pages++;
            if (ONE.test(owned([b.over, b.tested, b.told, ...b.press, said].join(" | ")))) bad.push(`${id}: one reading: ${b.over} / ${said}`);
            if (/\b(?:is|dot|point) an? (?:average|median)\b/.test(b.over)) told++;
            if (each !== "unsure" && /each .+ an? (?:average|median)/i.test(b.over) && middleIn(b.tested))
              bad.push(`${id}: said twice: ${b.over} / ${b.tested}`);
            if (/\bSmall [a-z, ]+ are [^,.]+\./.test(b.told)) bad.push(`${id}: half a line: ${b.told}`);
            if (
              a.head !== b.head ||
              a.on !== b.on ||
              /* A page two words shorter may say where its scale starts, or say it in full: that is more, and nothing gave way. */ !a.told
                .split(/(?<=\.) /)
                .every((t) => b.told.replace(/, not zero(?=\.)/, "").includes(t.replace(/, not zero(?=\.)/, ""))) ||
              b.count > Math.max(40, a.count)
            )
              bad.push(`${id}: something gave way: ${a.shown} -> ${b.shown}`);
            if (a.tested !== b.tested && !(line(b.over) === "" && b.over))
              bad.push(`${id}: the line under it: ${a.over} / ${a.tested} -> ${b.over} / ${b.tested}`);
          }
        }
      }
      is(`5 must: on ${pages} pages of every kind, ${told} of which say in view that a mark is an average`, pages > 500 && told > 60 && !bad.length, [
        pages,
        told,
        bad.length,
        bad.slice(0, 12),
      ]);
    }
  }

  /* ================ 6. the picture that prints the title's number comes first ================ */
  {
    const wave = [-80, 74, -152, 31, -188, 425, -110],
      day = (i: number) => new Date(Date.UTC(2025, 3, 1) + i * 864e5).toISOString().slice(0, 10);
    /** Seventy evenings at a chip van. The sign goes up on the 36th, and a fair fills seven of the evenings after it. Without the fair, an evening takes £18 more: 4.1%, a hair on a scale that goes to £900. */
    const van = (o: { title: string; note: string; tested: string }) => {
      const rows = Array.from(
        { length: 70 },
        (_, i) =>
          `${day(i)},${((i < 35 ? 440 : i >= 49 && i < 56 ? 640 : 458) + wave[i % 7]!).toFixed(2)},${i < 35 ? "Before the sign" : "With the sign"},${i >= 49 && i < 56 ? "yes" : "no"}`,
      );
      return graph(
        [
          file(
            "report.md",
            `# A sign for the chip van\n\nI wrote down the takings every evening for ten weeks. The sign went up on the 36th evening. The town fair was on for seven evenings after that. An evening took 4.1% more once the fair was left out.\n\n| Evenings | Before the sign | With the sign |\n|---|---|---|\n| Every evening | 440.00 | 494.40 |\n| Evenings without the fair | 440.00 | 458.00 |\n\nThe table gives average takings an evening in pounds. ${o.title}. ${o.tested}. ${o.note}.\n`,
          ),
          file("evenings.csv", `date,takings,period,fair\n${rows.join("\n")}\n`),
        ],
        {
          kind: "pairs",
          measure: "Average takings an evening, £",
          across: ["Before the sign", "With the sign"],
          rows: [
            { name: "Every evening", values: ["440.00", "494.40"] },
            { name: "Evenings without the fair", values: ["440.00", "458.00"] },
          ],
          rowIs: "group",
          rowsAre: "groups",
          strong: ["Evenings without the fair"],
          title: o.title,
          note: { text: o.note, on: "Every evening", at: "With the sign" },
          tested: o.tested,
        },
      );
    };
    const SAID = /4\.1% more/,
      hair = (d: Drawn) => d.misses.some((m) => /^the gap is [12]\.\d% of the scale's width/.test(m.what)),
      rise = "The sign\u2019s rise shrank to 4.1% without the fair";
    const full = await van({ title: rise, note: "The town fair pushed this up that week", tested: "35 evenings before, 28 after" });
    is(
      "6 must: the gap is a hair on the scale, and the rows' page has no word to spare",
      !!full.plain && !!full.every && hair(full) && page(full.plain, 720).count >= 40,
      why(full),
    );
    both(
      "6 must: only the picture of every reading prints the title's 4.1%",
      (w) => !!full.plain && !!full.every && SAID.test(page(full.every, w).on) && !SAID.test(page(full.plain, w).shown),
      () => why(full),
    );
    is("6 must: so it comes first", full.show === "every", why(full));
    is(
      "6 must: and the notes say why",
      full.misses.some((m) => m.id === "show" && m.what === "the title gives 4.1, and only the picture of every reading prints it"),
      full.misses,
    );
    // One word fewer in the note, and the rows have the room to print it too.
    const roomy = await van({ title: rise, note: "The fair pushed this up", tested: "35 evenings before, 28 after" });
    both(
      "6 must not: the rows print the 4.1% as well",
      (w) => !!roomy.plain && !!roomy.every && SAID.test(page(roomy.plain, w).on) && SAID.test(page(roomy.every, w).on),
      () => why(roomy),
    );
    is("6 must not: so nothing changes, and the rows stay first", hair(roomy) && roomy.show === "plain", why(roomy));
    for (const [what, t] of [
      ["a title with no number in it", "The sign\u2019s rise shrank without the fair"],
      ["a number that neither picture prints", "The sign cost \u00a390 and the fair did most"],
    ] as const) {
      const d = await van({ title: t, note: "The town fair pushed this up that week", tested: "35 evenings before, 28 after" });
      is(`6 must not: ${what} decides nothing`, !!d.plain && !!d.every && hair(d) && d.show === "plain", why(d));
    }
  }
});
