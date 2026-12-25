import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf, read } from "../lib/graphs/forms/all";
import { askOdd, isOdd, proseOf } from "../lib/graphs/forms/sifted";
import { recounted } from "../lib/graphs/recount";
import { drawn, edited, got, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { type Checked } from "../components/graphs/draw";

/** How many were left after each step: from a log with a row for each, a table of stages, and sentences alone. */
test("the sift form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const out: Record<string, Checked> = {};
  const T = (g: Checked | null): string => (g ? fill(g.recipe.title, g.recipe) : ""),
    f = formOf("sift")!,
    keep = (n: string, g: Checked | null, o?: Parameters<typeof keeps>[2]) => {
      if (g) out[n] = g;
      keeps(n, g, o);
    };

  /* 1. a log of people, each column a gate, with the reason in words */
  const calls: (string | number)[][] = [["ref", "shop", "answered", "agreed_to_talk", "finished_survey", "why_not"]],
    why = ["rang off", "too busy", "not a shopper", "no English"];
  for (let i = 0; i < 164; i++) {
    const a = i % 5 !== 0,
      b = a && i % 3 !== 0,
      c = b && i % 7 !== 0;
    calls.push([
      `C${String(i + 1).padStart(3, "0")}`,
      ["Mill Lane", "Station Road"][i % 2]!,
      a ? "yes" : "no",
      a ? (b ? "yes" : "no") : "",
      b ? (c ? "yes" : "no") : "",
      a && !b ? why[(i * i) % 4]! : "",
    ]);
  }
  const n = [
      calls.length - 1,
      calls.filter((r) => r[2] === "yes").length,
      calls.filter((r) => r[3] === "yes").length,
      calls.filter((r) => r[4] === "yes").length,
    ],
    phone = await material("call_log.csv", calls, `# Ringing round\n\nI rang ${n[0]} numbers for my dissertation. ${n[3]} finished the survey.`);
  const g1 = drawn("sift", phone, { title: `Of ${n[0]} people rung, ${n[3]} finished the survey`, strong: [], rowIs: "call", rowsAre: "calls" });
  keep("calls", g1, { edit: { part: "n", row: n[0]! - 1, to: 0 } });
  is("a log keeps a row for each record, and its code to press on", g1?.data?.rows === n[0] && !!g1?.data?.cols.find((c) => c.name === "id"));
  if (g1)
    is(
      "the counts are the log's own",
      n.every((v) => seen(g1).includes(String(v))),
      seen(g1),
    );

  /* 2. a funnel with no word on why */
  const shop = await material(
    "funnel.csv",
    [
      ["Stage", "People"],
      ["Opened the page", 5230],
      ["Put a ticket in the basket", 1410],
      ["Started to pay", 640],
      ["Paid", 388],
    ],
    "# Tickets\n\n5,230 people opened the page and 388 paid.",
  );
  const g2 = drawn("sift", shop, { title: "Only 388 of 5,230 visitors bought a ticket", strong: [], rowIs: "visitor", rowsAre: "visitors" });
  keep("funnel", g2);
  is(
    "past 600 a line stands for several, and says so",
    !!g2 && /every 20 visitors/.test(f.count(read(g2), false)),
    g2 ? f.count(read(g2), false) : "",
  );

  /* 3. those who stayed and those who went, one under another, with the reasons under their total */
  const bats = await material(
    "nests.csv",
    [
      ["", "Number"],
      ["Boxes put up", 120],
      ["Fell down", 9],
      ["Boxes checked", 111],
      ["Not used", 63],
      ["empty", 41],
      ["wasps, not birds", 22],
      ["Boxes with eggs", 48],
      ["Eggs lost to cats", 17],
      ["Boxes that fledged", 31],
    ],
    "# Nest boxes\n\nOf 120 boxes, 31 fledged.",
  );
  const g3 = drawn("sift", bats, { title: "31 of 120 nest boxes sent chicks out", strong: [], rowIs: "box", rowsAre: "boxes" });
  keep("boxes", g3);

  /* 4. a column of losses beside the counts, with the reason in a third */
  const field = await material(
    "cohort.csv",
    [
      ["Point", "Pupils", "Left", "Reason"],
      ["September", 84, 11, "moved school"],
      ["January", 73, 6, "stopped coming"],
      ["Easter", 67, 15, "missed the last test"],
      ["July", 52, "", ""],
    ],
    "# Reading club\n\nWe started with 84 pupils and 52 took both tests.",
  );
  const g4 = drawn("sift", field, { title: "52 of 84 pupils stayed all year", strong: [], rowIs: "pupil", rowsAre: "pupils" });
  keep("pupils", g4);
  /* the title is about one way out */
  const g4b = drawn("sift", field, {
    title: "Missing the last test lost us 15 pupils",
    strong: ["missed the last test"],
    rowIs: "pupil",
    rowsAre: "pupils",
  });
  keep("pupils, one way out", g4b);
  is("a way out that the title names is dark", g4b?.recipe.strongs?.[0] === "missed the last test");

  /* 5. nothing but sentences */
  const trial =
      "# Balance classes for over-70s\n\nWe wrote to 212 people on the surgery's list. 61 never replied and 24 said no. Of the 127 who came to the first class, 19 withdrew because of illness and 8 moved away. That left 100 people, and 6 of them missed the last visit. 94 finished the study.",
    p5 = proseOf(trial);
  is(
    "a chain is read out of sentences",
    !!p5 && !isOdd(p5) && p5.ways.at(-1)!.n === 94 && p5.ways.reduce((a, w) => a + w.n, 0) === 212,
    JSON.stringify(p5),
  );
  const cell = (v: number) => ({ v, dp: 0, text: String(v) }) as never,
    copied = (rows: [string, number][], title: string) =>
      ({
        kind: "dots",
        measure: "People",
        across: [],
        rows: rows.map(([name, v]) => ({ name, cells: [cell(v)] })),
        rowIs: "person",
        rowsAre: "people",
        strong: [],
        title,
        from: { kind: "typed", file: "" },
        leftOut: [],
      }) as never,
    bare = await material(
      "spare.csv",
      [
        ["Item", "Cost"],
        ["Pens", 4],
        ["Paper", 9],
        ["Mats", 30],
      ],
      trial,
    );
  const g5 = got(
    f.fromCopied!(
      copied(
        [
          ["Asked", 212],
          ["Came to the first class", 127],
          ["Finished", 94],
        ],
        "94 of the 212 people we asked finished the study",
      ),
      { text: trial, m: bare } as never,
    ),
  );
  keep("trial", g5);
  is("the names are those that were copied", !!g5 && /came to the first class|finished/.test(seen(g5)), g5 ? seen(g5) : "");
  is(
    "numbers that are no part of the chain leave it alone",
    f.fromCopied!(
      copied(
        [
          ["Pens", 4],
          ["Paper", 9],
          ["Mats", 30],
        ],
        "Mats cost most",
      ),
      { text: trial, m: bare } as never,
    ) === null,
  );

  /* 6. steps that don't add up are asked about, and never drawn */
  const wrong = trial.replace("Of the 127 who", "Of the 137 who"),
    odd = proseOf(wrong);
  is("one that doesn't add up isn't drawn", !odd || isOdd(odd) || odd.ways.reduce((a, w) => a + w.n, 0) !== 212, JSON.stringify(odd));
  const wrong2 = proseOf(trial.replace("94 finished", "93 finished"));
  is("and says which", isOdd(wrong2), JSON.stringify(wrong2));
  if (isOdd(wrong2))
    is("in one question", /100/.test(askOdd(wrong2)) && /\b94\b/.test(askOdd(wrong2)) && /\b93\b/.test(askOdd(wrong2)), askOdd(wrong2));
  const table = await material(
    "steps.csv",
    [
      ["Step", "Number"],
      ["Adverts sent", 400],
      ["Not opened", 150],
      ["Opened", 250],
      ["Did not reply", 190],
      ["Replied", 66],
    ],
    "# Adverts\n\n400 were sent.",
  );
  const o6 = f.offers(table.tables[0]!, table)[0],
    m6 = o6 ? f.fromFile(o6, { title: "x", strong: [] }, table) : null;
  is("a table that doesn't add up asks its question", !!m6 && "miss" in m6 && /60/.test(m6.ask ?? "") && /66/.test(m6.ask ?? ""), JSON.stringify(m6));

  /* 7. an edit is worked through */
  if (g3) {
    const e = recounted(edited(g3, { part: "n", row: 0, to: 20 }));
    is("an edited way out changes the start", T(e).includes("131") || T(e).includes("142") || T(e) !== T(g3), T(e));
  }
  /* the title has the largest reason wrong */
  const g8 = drawn("sift", field, {
    title: "Most of those we lost had stopped coming",
    strong: ["stopped coming"],
    rowIs: "pupil",
    rowsAre: "pupils",
  });
  is("a title is drawn that nothing here denies", !!g8);

  /* what is nothing of the kind */
  for (const [name, rows] of Object.entries({
    fruit: [
      ["Fruit", "Votes"],
      ["Apple", 40],
      ["Pear", 31],
      ["Plum", 22],
      ["Fig", 9],
    ],
    marks: [
      ["Pupil", "Mark", "Passed", "Boarder"],
      ...Array.from({ length: 24 }, (_, i) => [`P${i}`, 30 + ((i * 17) % 60), i % 3 ? "yes" : "no", i % 2 ? "yes" : "no"]),
    ],
    spend: [
      ["Month", "Spent"],
      ["May", 90],
      ["June", 70],
      ["July", 40],
    ],
    survey: [
      ["id", "has a car", "has a bike", "walks"],
      ...Array.from({ length: 60 }, (_, i) => [i, i % 2 ? "yes" : "no", i % 3 ? "yes" : "no", i % 5 ? "yes" : "no"]),
    ],
  } as Record<string, (string | number)[][]>))
    is(
      `${name}: no sift is offered`,
      (await material(`${name}.csv`, rows, "# A\n\nWords.")).tables.every((t) => !f.offers(t, { tables: [], wrote: "Words." } as never).length),
    );
  /* what looks like a sift and is none */
  const none: Record<string, (string | number)[][]> = {
    agree: [
      ["id", "q1", "q2", "q3"],
      ...Array.from({ length: 60 }, (_, i) => [i + 1, 1 + (i % 5), i % 5 ? 1 + ((i * 3) % 4) : "", i % 5 ? "" : 1 + (i % 3)]),
    ],
    nothing: [
      ["Reading", "Start", "After"],
      ["Lamp", 0, 0],
      ["Shade", 0, 3],
      ["Window", 0, 5],
      ["Shelf", 0, 0],
    ],
  };
  for (const [n, rows] of Object.entries(none)) {
    const m = await material(`${n}.csv`, rows, "# A\n\nWords.");
    is(`${n}: no sift is offered`, m.tables.length > 0 && m.tables.every((t) => !formOf("sift")!.offers(t, m).length));
  }
  /* a long, wide table of ticks is looked through at once: the seconds are ours, whatever else the machine is doing */
  let seed = 7;
  const dice = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
    wide = await material(
      "ticks.csv",
      [
        ["id", ...Array.from({ length: 22 }, (_, i) => `task ${i + 1}`)],
        ...Array.from({ length: 5000 }, (_, i) => [i, ...Array.from({ length: 22 }, () => (dice() < 0.6 ? 1 : 0))]),
      ],
      "# A\n\nWords.",
    ),
    t0 = process.cpuUsage(),
    offers = wide.tables.flatMap((t) => formOf("sift")!.offers(t, wide));
  is(
    "a wide table of ticks is no sift, and is soon told",
    !offers.length && process.cpuUsage(t0).user < 3e6,
    `${process.cpuUsage(t0).user / 1000} ms`,
  );
});
