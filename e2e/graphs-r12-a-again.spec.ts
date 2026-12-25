import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { gainsaid, wayOf } from "../lib/graphs/gainsaid";
import { pooledName } from "../lib/graphs/forms/ranges-read";
import { moves } from "../lib/graphs/claims";
import { lessMost } from "../lib/graphs/entire";
import { namesIn } from "../lib/graphs/forms/kit";
import { stepsSaid } from "../lib/graphs/steps-said";
import { momentsIn } from "../lib/graphs/forms/along";
import { is } from "./graphs";
import { go } from "./fixtures/graphs/cases/r12-a-kit";

/** The second pair of eyes on part a: other names for the same rows, and titles that say the plain opposite of the finished picture. */
test("the second pair of eyes on part a", async () => {
  type Row = (string | number)[];
  const off = (i: number) => [0.4, -0.7, 0.2, 0.9, -0.5, -0.3, 0.6, -0.6][i % 8]!;

  /* 1. A review's answer for all its studies goes by many names. */
  const HEAD: Row = ["Study", "People", "Risk ratio", "Lower 95%", "Upper 95%"],
    FIVE: Row[] = [
      ["Abbot 2008", 210, 0.9, 0.62, 1.31],
      ["Birch 2010", 95, 0.7, 0.4, 1.23],
      ["Coates 2014", 640, 0.78, 0.63, 0.97],
      ["Dunn 2017", 155, 0.95, 0.6, 1.5],
      ["Ekwall 2020", 1210, 0.82, 0.7, 0.96],
    ];
  for (const name of ["Random-effects summary", "Pooled (fixed effect)", "Meta-analysis", "Overall estimate"]) {
    const a = await go(
      [[HEAD, ...FIVE, [name, 2310, 0.81, 0.73, 0.9]]],
      `# Do reminder texts cut missed dentist visits?\n\nFive studies compared reminder texts with none. A risk ratio below 1 means fewer missed visits. Put together the risk ratio was 0.81 (95% CI 0.73 to 0.90).`,
      { title: "Reminder texts cut missed dentist visits by about a fifth", kind: "picture", take: "ranges" },
    );
    is(`${name}: the title stands`, a.stands, a.why);
    is(
      `${name}: the row is all of them, at the foot`,
      a.g?.recipe.set?.all === true && a.g.data!.cols.find((c) => c.name === "est")!.v!.at(-1) === 81,
      a.why,
    );
    is(`${name}: nobody is asked whether it could be chance`, !a.asks.length && !a.g?.recipe.unclear, a.asks.join(" / "));
  }
  for (const n of ["Overall comfort", "Total cholesterol", "Combined heat and power", "Average rainfall", "Model A", "Trial 4", "Summary writing"])
    is(`${n} is a thing of its own`, !pooledName(n));
  const two = await go(
    [[HEAD, ...FIVE, ["Fixed effect summary", 2310, 0.82, 0.75, 0.9], ["Random effects summary", 2310, 0.81, 0.73, 0.9]]],
    "# Reminder texts\n\nFive studies compared reminder texts with none, by two models.",
    { title: "Reminder texts cut missed dentist visits by about a fifth", kind: "picture", take: "ranges" },
  );
  is("two answers for all of them: neither is moved to the foot as the one", !two.g?.recipe.set?.all, two.why);

  /* 2. All of them together could still be no difference. */
  const KNIT: Row[] = [
      ["Trial", "People", "Difference in score", "Lower 95%", "Upper 95%"],
      ["Trial 1", 44, 1.2, -2.0, 4.4],
      ["Trial 2", 61, 2.8, 0.3, 5.3],
      ["Trial 3", 38, -1.1, -4.6, 2.4],
      ["Trial 4", 120, 0.9, -0.8, 2.6],
      ["All trials", 263, 1.0, -0.2, 2.2],
    ],
    knit = (title: string) =>
      go(
        [KNIT],
        "# Does knitting help sleep?\n\nFour trials measured a sleep score. Pooled, knitting went with 1.0 more points (95% range -0.2 to 2.2).",
        {
          title,
          kind: "picture",
          take: "ranges",
          measure: "Difference in sleep score, points",
        },
      );
  const k1 = await knit("Knitting raised sleep scores slightly across four trials");
  is("the title about all of them stands", k1.stands, k1.why);
  is("and the doubt is said under it", k1.g?.recipe.unclear === true, k1.why);
  is(
    "a total that is drawn isn't said to be left out",
    !(k1.g?.recipe.notes ?? []).some((n) => /left out/.test(n)),
    (k1.g?.recipe.notes ?? []).join(" / "),
  );
  const k2 = await knit("Trial 3 raised sleep scores");
  is("a trial that takes in no difference still can't be said to have made one", !k2.stands, k2.why);
  is(
    "and code's own title doesn't pick out the one clear trial",
    /^Together the 4|^Together the four/.test(k2.title) && /no clear difference/.test(k2.title),
    k2.title,
  );
  const k3 = await knit("Trial 2 raised sleep scores");
  is("the one clear trial may be named by the student", k3.stands, k3.why);

  /* 3. Two groups that only a "no" tells apart. */
  const stay = (a: string, b: string, head: string): Row[] => {
    const out: Row[] = [["Member", head, "Weeks stayed", "Left"]];
    let i = 0;
    for (const [g, n, every] of [
      [a, 24, 5],
      [b, 60, 2],
    ] as const)
      for (let k = 0; k < n; k++) out.push([`P${++i}`, g, k % every ? 20 : 2 + ((k * 7) % 17), k % every ? "No" : "Yes"]);
    return out;
  };
  const said = "# Who stays in the choir?\n\nWe followed 84 singers for 20 weeks and noted the week each one left.";
  for (const [a, b, head, title] of [
    ["Buddy", "No buddy", "Support", "Singers with a buddy stayed longer than those without one"],
    ["Yes", "No", "Sheet music given", "Singers given sheet music outlasted those without it"],
    ["Paid", "Not paid", "Pay", "Paid singers stayed on while the rest drifted off"],
    ["Lift home", "Without lift home", "Travel", "Singers with a lift home stayed longer than the others"],
  ] as const) {
    const r = await go([stay(a, b, head)], said, { title, kind: "picture", take: "stay", which: 1 });
    is(`${a} and ${b}: the offer that splits is drawn`, r.g?.data?.cols.find((c) => c.name === "name")?.levels?.length === 2 && r.stands, r.why);
  }
  for (const title of [
    "Most singers who left had gone by week ten",
    "Singers left without giving a reason",
    "A third of singers left before the concert",
  ]) {
    const r = await go([stay("Buddy", "No buddy", "Support")], said, { title, kind: "picture", take: "stay", which: 1 });
    is(`"${title}" keeps one line`, !r.g?.data?.cols.some((c) => c.name === "name"), r.why);
  }

  const pair2 = ["Mulch", "No mulch"];
  for (const [t, l] of [
    ["Beds without mulch dried out faster", "No mulch"],
    ["Mulch kept beds damp", "Mulch"],
    ["Mulched beds stayed damp", ""],
    ["Beds with mulch stayed damper than those without it", "Mulch,No mulch"],
    ["Beds dried out by June", ""],
  ] as const)
    is(t, namesIn(pair2, t).join() === l, namesIn(pair2, t).join());
  const beds = ["Bed 1", "Bed 2", "Bed 3", "Bed 12"];
  for (const [t, l] of [
    ["Bed 3 gave the most beans", "Bed 3"],
    ["Bed 12 beat bed 1", "Bed 1,Bed 12"],
    ["Three beds gave 1.2 kg each", ""],
  ] as const)
    is(t, namesIn(beds, t).join() === l, namesIn(beds, t).join());
  is("week 4 says when", !namesIn(["Week 1", "Week 4"], "Half had gone by week 4").length);

  /* 4. A moment in words. */
  is("month four", momentsIn("Most had gone by month four", "month").join() === "4");
  is("four months", momentsIn("Most had gone in four months", "month").join() === "4");
  is("week 6", momentsIn("Half had left by week 6", "week").join() === "6");
  is("in the first weeks two shops", !momentsIn("In the first weeks two shops closed", "week").includes(2));

  /* 5. A visit made to every place is no name for a reading, and a gap is filled as finely as the numbers beside it. */
  const PLACES = [0, 10, 25, 60, 90],
    noise: Row[] = [["Metres from road", "Noise (dB)", "Visit"]];
  let j = 0;
  for (const [k, d] of PLACES.entries()) for (let v = 1; v <= 14; v++) noise.push([d, (74.33 - k * 5.21 + off(j++) * 1.7).toFixed(1), v]);
  const of = (d: number) => {
      const l = noise.slice(1).filter((r) => r[0] === d);
      return (l.reduce((n, r) => n + Number(r[1]), 0) / l.length).toFixed(1);
    },
    loud = await go(
      [noise],
      `# Road noise\n\nThe meter was read on 14 visits. Noise averaged ${PLACES.filter((d) => d !== 25)
        .map((d) => `${of(d)} dB at ${d} m`)
        .join(", ")}.`,
      {
        title: "Noise fell with every step back from the road",
        kind: "lines",
        measure: "Noise, dB",
        across: PLACES.map(String),
        acrossName: "Metres from road",
        rows: [["Noise", PLACES.map((d) => (d === 25 ? "" : of(d)))]],
      },
    );
  is(
    "the dots are readings, not visits",
    loud.g?.recipe.names.row === "reading" && !/visit/i.test(loud.g.recipe.names.rows ?? ""),
    JSON.stringify(loud.g?.recipe.names),
  );
  const plain =
    loud.d.plain?.data?.cols.flatMap((c) => (c.type === "number" ? c.v!.map((v) => (v === null ? "" : (v / 10 ** (c.dp ?? 0)).toFixed(1))) : [])) ??
    [];
  is("the step left blank is not filled", plain.length > 0 && !plain.includes(of(25)), `${of(25)}: ${plain.join(" ")}`);

  const quiet = await go([noise], "# Road noise\n\nWe stood at five distances from the road and made 14 visits to each.", {
    title: "Noise fell with every step back from the road",
    kind: "lines",
    measure: "Noise, dB",
    across: PLACES.map(String),
    acrossName: "Metres from road",
    rows: [["Noise", PLACES.map(of)]],
  });
  is(
    "fourteen visits to each place are seventy visits, and nothing is renamed",
    !/reading/i.test(quiet.g?.recipe.names.rows ?? ""),
    JSON.stringify(quiet.g?.recipe.names),
  );

  /* 6. Which way a title says a measure went. */
  for (const [t, m, way] of [
    ["Spelling scores fell after half term", "Score out of 25", -1],
    ["Compressions got deeper over six minutes", "Mean compression depth", 1],
    ["The pond turned colder over the week", "Water temperature, °C", -1],
    ["Path width grew after the event", "Path width, cm", 1],
    ["Pupils in the lowest group fell behind", "Score out of 25", null],
    ["Heavier loads bent the beam more", "Weight, kg", null],
    ["Confidence rose while scores fell", "Score out of 25", null],
    ["Absences fell after the breakfast club opened", "Attendance, %", null],
    ["Scores fell", "Drop in score", null],
    ["The deeper pond held more newts", "Depth, cm", null],
  ] as const)
    is(`${t} / ${m}`, wayOf(t, m) === way, String(wayOf(t, m)));

  /* 7. Pairs and lines, over the picture they come to. */
  const pairs = (up: number): Row[] => [
    ["Runner", "Before (score)", "After (score)"],
    ...Array.from({ length: 12 }, (_, i): Row => [`Runner ${i + 1}`, 20 + i, 20 + i + (i < up ? 5 : -3)]),
  ];
  const pair = (up: number, title: string) =>
    go([pairs(up)], "# Balance scores\n\nTwelve runners were scored out of 50 before and after six weeks of balance practice.", {
      title,
      kind: "pairs",
      measure: "Balance score out of 50",
      across: ["Before", "After"],
      rows: pairs(up)
        .slice(1)
        .map((r): [string, string[]] => [String(r[0]), [String(r[1]), String(r[2])]]),
    });
  is("eleven of twelve rose: scores didn't fall", !(await pair(11, "Balance scores fell after six weeks of practice")).stands);
  is("and they rose", (await pair(11, "Balance scores rose after six weeks of practice")).stands);
  is("seven of twelve rose: the picture doesn't settle it", (await pair(7, "Balance scores rose after six weeks of practice")).stands);

  const made = (form: string, cols: unknown[], more: object = {}): Checked =>
    ({ recipe: { form, y: ["n"], by: "name", names: {}, ...more }, data: { rows: 0, cols } }) as unknown as Checked;
  /* 8. One held up and the other didn't. */
  const loads = made(
    "curve",
    [
      { name: "x", v: [0, 0, 1, 1, 2, 2] },
      { name: "y", v: [900, 910, 860, 500, 830, 90] },
      { name: "name", levels: ["Oak", "Pine"], v: [0, 1, 0, 1, 0, 1] },
    ],
    { y: ["y"], names: { y: "Stiffness" } },
  );
  is("Pine kept, oak did not: the other way round", !!gainsaid(loads, "Under damp air, pine kept its stiffness and oak did not"));
  is("Oak kept, pine did not", !gainsaid(loads, "Under damp air, oak kept its stiffness and pine did not"));
  is("Oak lost, pine did not: the other way round", !!gainsaid(loads, "Oak lost its stiffness and pine didn't"));
  is("one not named: can't be told", !gainsaid(loads, "Ash kept its stiffness and oak did not"));
  is("two claims that aren't of this kind", !gainsaid(loads, "Oak and pine were tested and larch did not arrive"));

  /* 8b. Held steady, and kept on. */
  const depth = (y: number[]) =>
    made(
      "curve",
      [
        { name: "x", v: y.map((_, i) => i) },
        { name: "y", v: y.map((v) => v * 10) },
      ],
      { y: ["y"], names: { y: "Water depth" } },
    );
  const slid = depth([58, 56, 55, 53, 50, 48]),
    level = depth([58, 56, 59, 57, 58, 57]),
    turned = depth([20, 31, 42, 48, 46, 41]),
    grew = depth([20, 31, 42, 48, 47, 51]);
  is("a sixth lost is not steady", !!gainsaid(slid, "Water depth held steady over the week"));
  is("level is steady", !gainsaid(level, "Water depth held steady over the week"));
  is("steady for a part of it", !gainsaid(slid, "Water depth held steady after the third day"));
  is("another thing held steady", !gainsaid(slid, "Pump speed held steady over the week"));
  is("not steady", !gainsaid(slid, "Water depth never held steady over the week"));
  is("it kept rising, and it turned back", !!gainsaid(turned, "Water depth kept rising all week"));
  is("a small dip on the way is still rising", !gainsaid(grew, "Water depth kept rising all week"));
  is("it kept rising until the fourth day", !gainsaid(turned, "Water depth kept rising until the fourth day"));

  /* 9. How much the few come to. */
  const kinds = made("ranked", [{ name: "name", levels: ["a", "b", "c", "d", "e"], v: [0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 3, 4] }], {
    y: [],
    set: { few: 2 },
  });
  is("two make up 75%: not under half", !!gainsaid(kinds, "Two kinds of fault made up under half of the calls"));
  is("two make up more than two thirds", !gainsaid(kinds, "Two kinds of fault made up over two thirds of the calls"));
  is("nor over three quarters", !!gainsaid(kinds, "Two kinds of fault made up more than three quarters of the calls"));
  is("the two smallest are another matter", !gainsaid(kinds, "Two smallest kinds made up under half of the calls"));
  is("another number of kinds", !gainsaid(kinds, "Three kinds of fault made up under half of the calls"));

  /* 10. What came through. */
  const sift = made(
    "sift",
    [
      { name: "name", levels: ["twice", "off the subject", "kept"], v: [0, 1, 1, 2] },
      { name: "n", v: [30, 100, 50, 20] },
    ],
    { set: { steps: ["found", "read", "kept"], at: [0, 1, 2] } },
  );
  is("most met every rule: twenty of two hundred did", !!gainsaid(sift, "Most of the 200 papers met every rule"));
  is("few met every rule", !gainsaid(sift, "Few of the 200 papers met every rule"));
  is("most were off the subject", !gainsaid(sift, "Most of the 200 papers were off the subject"));

  /* 11. What was taken for what. */
  const heard = made(
    "grid",
    [
      { name: "name", levels: ["wren", "robin", "dunnock"], v: [0, 0, 0, 1, 1, 1, 2, 2, 2] },
      { name: "across", levels: ["wren", "robin", "dunnock"], v: [0, 1, 2, 0, 1, 2, 0, 1, 2] },
      { name: "n", v: [30, 2, 18, 3, 44, 3, 6, 1, 43] },
    ],
    { set: { same: true } },
  );
  is("the pair the right way round", !gainsaid(heard, "People most often heard wren and answered dunnock"));
  is("the pair turned round", !!gainsaid(heard, "People most often heard dunnock and answered wren"));
  is("rarely mixed up, and it is the commonest", !!gainsaid(heard, "People rarely mixed up the wren and the dunnock"));
  is("rarely mixed up, and they weren't", !gainsaid(heard, "People rarely mixed up the wren and the robin"));
  is("no word on how often", !gainsaid(heard, "Some people heard dunnock and answered wren"));

  /* 12. What goes through the middle. */
  const way = (lo: number, hi: number, est: number) =>
    made("path", [
      { name: "role", levels: ["link", "through", "total"], v: [0, 1, 2] },
      { name: "via", levels: ["Trust"], v: [null, 0, null] },
      { name: "est", v: [40, est, 30] },
      { name: "low", v: [null, lo, null] },
      { name: "high", v: [null, hi, null] },
    ]);
  is("none of it, and its range leaves nothing out", !!gainsaid(way(10, 30, 20), "Trust explained none of the link between hours and pay"));
  is("none of it, and its range takes nothing in", !gainsaid(way(-5, 30, 12), "Trust explained none of the link between hours and pay"));
  is("most of it", !gainsaid(way(10, 30, 20), "Trust explained most of the link between hours and pay"));
  is("most of it, and it is a third", !!gainsaid(way(2, 18, 10), "Trust explained most of the link between hours and pay"));

  /* 13. Words. */
  is("done worst, softened", lessMost("Tills and queues counted but were done worst") === "Tills and queues counted but were done badly");
  is("the worst done is left alone", lessMost("The worst queue was at the tills") === null);
  const ways = (s: string) =>
    moves(s)
      .map((m) => m.word)
      .join();
  is(
    "more than South did, after a comma, says how far",
    ways("Litter fell after the bins came, more than South's did") === "fell",
    ways("Litter fell after the bins came, more than South's did"),
  );
  is("and sold more than South did is a direction still", ways("North sold more than South did") === "more", ways("North sold more than South did"));

  /* 14. Done worst, whole table. */
  const SHOP: Row[] = [
      ["Feature", "Importance", "Performance"],
      ["Queue length", 4.4, 2.9],
      ["Till speed", 4.2, 2.4],
      ["Opening hours", 3.1, 4.1],
      ["Bag choice", 2.2, 2.7],
      ["Music", 1.9, 3.8],
      ["Friendly staff", 4.1, 4.4],
    ],
    shop = (title: string, strong: string[]) =>
      go(
        [SHOP],
        "# What shoppers want\n\nSixty shoppers rated six features from 1 to 5 for importance and for performance. Till speed mattered (4.2) and scored 2.4. Queue length mattered (4.4) and scored 2.9.",
        {
          title,
          kind: "sides",
          measure: "Mean rating, 1 to 5",
          across: ["Importance", "Performance"],
          rows: SHOP.slice(1, 3).map((r): [string, string[]] => [String(r[0]), [String(r[1]), String(r[2])]]),
          strong,
        },
      );
  const s1 = await shop("Queue length and till speed mattered but were done worst", ["Queue length", "Till speed"]);
  is("bag choice came between them: done badly", s1.title === "Queue length and till speed mattered but were done badly", s1.why);
  const s2 = await shop("Till speed mattered but was done worst", ["Till speed"]);
  is("the one at the foot was done worst", s2.stands, s2.why);

  /* 15. A start is no week, and a week nobody measured isn't one of those that were. */
  const foot = (tested: string, levels: string[], v: (number | null)[]) =>
    stepsSaid({
      recipe: { x: "Week", y: ["v"], names: {}, tested },
      data: {
        rows: v.length,
        cols: [
          { name: "Week", levels, v: levels.map((_, i) => i) },
          { name: "v", v },
        ],
      },
    } as never).recipe.tested ?? "";
  const W = ["Start", "1", "2", "3", "4", "5", "6"],
    all = [1, 2, 3, 4, 5, 6, 7],
    hole = [1, 2, null, 4, 5, 6, 7];
  is("six weeks and the start", foot("Six weeks of readings, one shed", W, all) === "Six weeks of readings, one shed");
  is("all seven places", foot("Seven weeks of readings, one shed", W, all) === "Seven weeks of readings, one shed");
  is("one week unmeasured, and the start: five", foot("Five weeks of readings, one shed", W, hole) === "Five weeks of readings, one shed");
  is("four weeks of six go", foot("Four weeks of readings, one cold shed", W, all) === "One cold shed");
  is("and five, where all six were measured", foot("Five weeks of readings, one cold shed", W, all) === "One cold shed");
});
