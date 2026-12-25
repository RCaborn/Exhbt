import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { type Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { type Drawn } from "../lib/graphs/plan";
import { dealt, type Hand } from "../lib/graphs/luck";
import { saysOf } from "../lib/graphs/luck-says";
import { is } from "./graphs";
import "../lib/graphs/forms/all";

/**
 * "Could it be luck?", tried by a second pair of eyes: small projects as students write them. The first ten each hide one reason why the rows can't be dealt out
 * singly, in words or columns that the rules were not made from. The next six are plain, and must get it.
 */
test("'Could it be luck?', tried by a second pair of eyes", async () => {
  test.setTimeout(120_000);
  /* ---------------- made-up readings, the same on every run ---------------- */
  let seed = 77;
  const next = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    bell = () => Array.from({ length: 12 }, next).reduce((a, b) => a + b, 0) - 6,
    near = (mid: number, wide: number, dp = 0) => (mid + wide * bell()).toFixed(dp),
    range = (n: number) => Array.from({ length: n }, (_, i) => i),
    middle = (l: number[]) => {
      const s = [...l].sort((a, b) => a - b),
        h = s.length >> 1;
      return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
    },
    mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  type File = { head: string[]; rows: string[][] };
  type Ask = {
    file: File;
    text: string;
    kind: string;
    title: string;
    measure: string;
    across?: string[];
    rows?: { name: string; values: string[] }[];
    row: [string, string];
    of2?: { x: string; y: string };
  };
  const asked = async (o: Ask): Promise<Drawn> => {
      const enc = new TextEncoder(),
        { paper } = await planOf([
          { name: "data.csv", bytes: enc.encode([o.file.head, ...o.file.rows].map((r) => r.join(",")).join("\n")) },
          { name: "report.md", bytes: enc.encode(o.text) },
        ]);
      return graphOf(paper.m, paper, {
        finding: "",
        kind: o.kind,
        measure: o.measure,
        acrossName: "",
        across: o.across ?? [],
        rows: o.rows ?? [],
        rowIs: o.row[0],
        rowsAre: o.row[1],
        limit: { value: "", name: "", on: "" },
        note: { text: "", on: "", at: "" },
        tested: "",
        strong: [],
        title: o.title,
        file: o.of2 ? { table: "T1", form: "cloud", x: o.of2.x, y: [o.of2.y], by: "" } : { table: "", form: "", x: "", y: [], by: "" },
      } as Parameters<typeof graphOf>[2]);
    },
    shown = (d: Drawn): Checked | undefined => (d.show === "none" ? undefined : d[d.show]);
  const say = (name: string, d: Drawn, g?: Checked) => {
    if (!process.env.SHOW) return;
  };
  const yes = async (name: string, way: string, o: Ask): Promise<Checked | undefined> => {
      const d = await asked(o),
        g = shown(d);
      say(name, d, g);
      is(
        `${name}: offered, by ${way}`,
        g?.recipe.luck?.way === way && g.recipe.luck.shown,
        g ? fill(g.recipe.title, g.recipe) : "nothing drawn",
        d.luck ?? "nothing told",
        JSON.stringify(g?.recipe.luck),
      );
      return g;
    },
    no = async (name: string, o: Ask, why: RegExp | "") => {
      const d = await asked(o),
        g = shown(d);
      say(name, d, g);
      is(
        `not where ${name}`,
        !!g && !g.recipe.luck && !d.every?.recipe.luck && !d.plain?.recipe.luck,
        g ? fill(g.recipe.title, g.recipe) : "nothing drawn",
        JSON.stringify(g?.recipe.luck),
      );
      is(
        `not where ${name}: ${why ? "the student is told why" : "nothing is said"}`,
        why ? why.test(d.luck ?? "") : !d.luck,
        d.luck ?? "nothing told",
      );
    };
  /** Two groups of readings, in no order of theirs. */
  const two = (a: string, b: string, n: [number, number], at: [number, number], wide: number, dp = 0) => {
      const rows = [...range(n[0]).map(() => [a, near(at[0], wide, dp)]), ...range(n[1]).map(() => [b, near(at[1], wide, dp)])];
      return rows
        .map((r) => ({ r, k: next() }))
        .sort((p, q) => p.k - q.k)
        .map((q) => q.r);
    },
    of1 = (rows: string[][], g: string) => rows.filter((r) => r[0] === g).map((r) => Number(r[1])),
    mids = (rows: string[][], l: string[], by = middle, dp = 1) => l.map((name) => ({ name, values: [by(of1(rows, name)).toFixed(dp)] }));

  /* ================ ten with something hidden in them ================ */

  /* 1. One person behind several rows, said in passing. */
  {
    const rows = two("Budget brand", "Salon brand", [20, 20], [4.2, 6.1], 1.1, 1),
      m = mids(rows, ["Budget brand", "Salon brand"]);
    await no(
      "forty nails were on four housemates",
      {
        file: { head: ["Nail", "Varnish", "Days to first chip"], rows: rows.map((r, i) => [String(i + 1), ...r]) },
        text: `# Is salon nail varnish worth the money?\n\nBeauty Therapy, unit 4\n\n## What I did\n\nI bought one bottle of each and put two thin coats on 40 nails, half with the £3 bottle and half with the £14 bottle. My housemates lent me their hands for this, so thanks to Jo, Priya, Meg and Ana. They wore gloves for washing up and texted me when they saw a chip.\n\n## What I found\n\nThe middle nail lasted ${m[0]!.values[0]} days with the budget brand and ${m[1]!.values[0]} days with the salon brand.\n`,
        kind: "dots",
        title: "Salon varnish lasted longer before it chipped",
        measure: "Median days to first chip",
        rows: m,
        row: ["nail", "nails"],
      },
      /people who may each/,
    );
  }
  /* 2. Plots in blocks, with no such word. */
  {
    const strip = [0, 6, 12, 18, 24],
      rows = strip.flatMap((s, k) => range(4).map((i) => [String(k + 1), i % 2 ? "Clover mix" : "Ryegrass", near(i % 2 ? 58 + s : 47 + s, 3)])),
      m = ["Ryegrass", "Clover mix"].map((name) => ({
        name,
        values: [middle(rows.filter((r) => r[1] === name).map((r) => Number(r[2]))).toFixed(1)],
      }));
    await no(
      "the field was cut into strips and both seeds sown in every one",
      {
        file: { head: ["Strip", "Seed", "Cover (%)"], rows },
        text: `# Ground cover from two seed mixes\n\nMy uncle's field drops about three metres from the gate to the brook and the bottom is always wetter. To be fair to both mixes I marked out five strips across the slope and sowed two squares of ryegrass and two of the clover mix in all of them. After seven weeks I laid a frame on the squares and counted how many of the 100 cells had green in them.\n\nThe median cover was ${m[0]!.values[0]}% for ryegrass and ${m[1]!.values[0]}% for the clover mix.\n`,
        kind: "dots",
        title: "The clover mix covered more ground than ryegrass",
        measure: "Median ground cover, %",
        rows: m,
        row: ["square", "squares"],
      },
      /Strip/,
    );
  }
  /* 3. Days in order. */
  {
    let t = 14;
    const rows = range(36).map((k) => {
      t = 14 + 0.8 * (t - 14) + 1.4 * bell() + k * 0.05;
      return [String(k + 1), t.toFixed(1), String(Math.round(30 + 4 * t + 6 * bell()))];
    });
    await no(
      "each row is the next day",
      {
        file: { head: ["Day", "Noon temperature (C)", "Ice creams sold"], rows },
        text: `# Weather and the kiosk\n\nI work at the kiosk by the boating lake. From the May bank holiday I wrote down the temperature at noon and how many ice creams went through the till, right through to the week the schools broke up. That gave me 36 lines in the spreadsheet.\n\n## Findings\n\nWe sold more ice creams when it was warmer. The dots go up fairly steadily.\n`,
        kind: "cloud",
        title: "More ice creams sold when it was warmer",
        measure: "Ice creams sold against noon temperature",
        across: ["Noon temperature, C", "Ice creams sold"],
        row: ["day", "days"],
        of2: { x: "Noon temperature (C)", y: "Ice creams sold" },
      },
      "",
    );
  }
  /* 4. Pupils in classes. */
  {
    const rows = two("Flashcards", "App", [24, 26], [47, 36], 7, 2),
      m = mids(rows, ["Flashcards", "App"], middle, 2);
    await no(
      "one class had the cards and the other had the app",
      {
        file: { head: ["Pupil", "Method", "Seconds to finish"], rows: rows.map((r, i) => [`S${i + 1}`, ...r]) },
        text: `# Learning German nouns\n\nSchool Direct assignment 2\n\nI wanted to know if an app beats paper cards for learning thirty nouns. My own Year 8s used the app and Mrs Lund's Year 8s, who have German straight after me, used flashcards. Both had the same list and the same ten minutes at the start of four lessons. On the Friday I timed each of them matching ten nouns to pictures.\n\n| Method | Median, s |\n| --- | --- |\n| Flashcards | ${m[0]!.values[0]} |\n| App | ${m[1]!.values[0]} |\n\nI was pleased with that.\n`,
        kind: "dots",
        title: "Pupils finished sooner with the app than with flashcards",
        measure: "Median seconds to finish",
        rows: m,
        row: ["pupil", "pupils"],
      },
      /whole classes/,
    );
  }
  /* 5. Technical repeats. */
  {
    const rows: string[][] = [];
    for (const [g, at] of [
      ["Fresh", 0.61],
      ["Frozen", 0.47],
    ] as const)
      for (let e = 0; e < 4; e++) {
        const own = at + 0.05 * bell();
        for (let i = 0; i < 3; i++) rows.push([g, (own + 0.008 * bell()).toFixed(3)]);
      }
    const m = mids(rows, ["Fresh", "Frozen"], middle, 3),
      wells = "ABCDEFGH".split("").flatMap((r) => ["1", "2", "3"].map((c) => r + c));
    await no(
      "every extract went into three wells",
      {
        file: { head: ["Well", "Spinach", "Absorbance"], rows: rows.map((r, i) => [wells[i]!, ...r]) },
        text: `# Peroxidase in fresh and frozen spinach\n\nBiochemistry practical 5\n\nFour bags of fresh spinach and four of frozen were ground up with cold buffer, spun, and the liquid kept on ice. I pipetted 200 µl of every extract into three wells and read the plate at 470 nm after two minutes.\n\nMedian absorbance was ${m[0]!.values[0]} for fresh and ${m[1]!.values[0]} for frozen spinach.\n`,
        kind: "dots",
        title: "Fresh spinach gave higher absorbance than frozen",
        measure: "Median absorbance at 470 nm",
        rows: m,
        row: ["well", "wells"],
      },
      /more than one of the rows/,
    );
  }
  /* 6. The best of many, picked afterwards. */
  {
    const rows = two("Commuters", "Living in halls", [31, 34], [3.1, 4.0], 1.0).map((r) => [
        r[0]!,
        String(Math.min(7, Math.max(1, Math.round(Number(r[1]))))),
      ]),
      m = mids(rows, ["Commuters", "Living in halls"], mean, 2);
    await no(
      "it was the one of fourteen questions that stood out",
      {
        file: { head: ["Response", "Lives", "Belonging (1 to 7)"], rows: rows.map((r, i) => [String(i + 1), ...r]) },
        text: `# Do commuter students feel left out?\n\n65 people on my course filled in a form with fourteen statements about university life, each marked from 1 to 7. I didn't have one idea in mind to start with. I went down all fourteen comparing commuters with people in halls, and belonging was the one that stood out, so the rest of this report is about that.\n\nCommuters gave belonging ${m[0]!.values[0]} on average and people living in halls gave it ${m[1]!.values[0]}.\n`,
        kind: "dots",
        title: "Commuters felt they belonged less than students in halls",
        measure: "Mean belonging, 1 to 7",
        rows: m,
        row: ["student", "students"],
      },
      /picked/,
    );
  }
  /* 7. Something else allowed for. */
  {
    const rows = range(33).map((k) => {
      const miles = 15 + 90 * next();
      return [`Car ${k + 1}`, miles.toFixed(1), String(Math.round(11800 - 70 * miles + 700 * bell()))];
    });
    await no(
      "the age of the car was allowed for in the sums",
      {
        file: { head: ["Car", "Miles (thousand)", "Asking price (£)"], rows },
        text: `# What sets the price of a used Fiesta?\n\nI copied 33 adverts for petrol Fiestas off one website on one evening. The more miles a car had on it, the less was asked for it. High mileage cars are also older, so I put age in the regression as well, and once I had allowed for age the slope on miles was about half as steep.\n`,
        kind: "cloud",
        title: "Cars with more miles on them were priced lower",
        measure: "Asking price against miles",
        across: ["Miles, thousand", "Asking price, £"],
        row: ["car", "cars"],
        of2: { x: "Miles (thousand)", y: "Asking price (£)" },
      },
      /allows for something else/,
    );
  }
  /* 8. Both hands of the same people, as two columns with a hole in one, drawn as two groups. */
  {
    const rows = range(17).map((k) => {
        const base = 34 + 6 * bell();
        return [`V${k + 1}`, near(base, 1.5, 1), k === 5 ? "" : near(base + 3.4, 1.5, 1)];
      }),
      v = (c: number) =>
        rows
          .map((r) => r[c]!)
          .filter(Boolean)
          .map(Number),
      m = [
        { name: "Other hand", values: [middle(v(1)).toFixed(1)] },
        { name: "Writing hand", values: [middle(v(2)).toFixed(1)] },
      ];
    await no(
      "the two groups are two hands of the same people",
      {
        file: { head: ["Volunteer", "Other hand", "Writing hand"], rows },
        text: `# Grip strength\n\n17 volunteers squeezed a dynamometer with both hands. V6 had a sprained wrist, so there is no reading for their writing hand.\n\nThe median grip was ${m[1]!.values[0]} kg in the writing hand and ${m[0]!.values[0]} kg in the other hand.\n`,
        kind: "dots",
        title: "Grip was stronger in the writing hand",
        measure: "Median grip, kg",
        rows: m,
        row: ["hand", "hands"],
      },
      /reading of both/,
    );
  }
  /* 9. A sheet of averages, said only in the write-up. */
  {
    const rows = two("Netted", "Open", [11, 12], [6.4, 5.3], 0.7, 2),
      m = mids(rows, ["Netted", "Open"], middle, 2);
    await no(
      "what is in the sheet is already an average",
      {
        file: { head: ["Bush", "Netting", "Berry weight (g)"], rows: rows.map((r, i) => [`B${i + 1}`, ...r]) },
        text: `# Do nets make heavier blueberries?\n\nI picked off 23 bushes at the community garden, 11 under nets and 12 out in the open. I weighed a handful from a bush together and divided by how many berries there were, and that is the number in the sheet.\n\nThe median berry weighed ${m[0]!.values[0]} g on netted bushes and ${m[1]!.values[0]} g on open bushes.\n`,
        kind: "dots",
        title: "Berries were heavier on netted bushes than on open ones",
        measure: "Median berry weight, g",
        rows: m,
        row: ["bush", "bushes"],
      },
      /averages/,
    );
  }
  /* 10. The student's own test says otherwise, with no letter p. */
  {
    const rows = two("Subtitles off", "Subtitles on", [18, 18], [11.5, 14.1], 2.6),
      m = mids(rows, ["Subtitles off", "Subtitles on"], mean, 2);
    await no(
      "the student's t-test came out the other way",
      {
        file: { head: ["Viewer", "Subtitles", "Score out of 20"], rows: rows.map((r, i) => [`P${i + 1}`, ...r]) },
        text: `# Do subtitles help you remember a film scene?\n\nMedia Studies, year 1\n\n36 viewers watched a four minute scene in English, 18 with subtitles on and 18 with them off, and then did a quiz of 20 questions.\n\n## Results\n\nThe mean score was ${m[1]!.values[0]} with subtitles on and ${m[0]!.values[0]} with subtitles off. My t-test on the scores came to 0.31, which is well over the 0.05 line, so I have to be careful.\n`,
        kind: "dots",
        title: "Viewers scored higher with subtitles on",
        measure: "Mean score out of 20",
        rows: m,
        row: ["viewer", "viewers"],
      },
      /0\.31/,
    );
  }

  /* ================ six plain ones ================ */
  {
    const rows = two("Printer paper", "Card", [15, 15], [7.9, 5.6], 1.3, 1),
      m = mids(rows, ["Printer paper", "Card"]);
    await yes("paper planes", "labels", {
      file: { head: ["Plane", "Made of", "Flight (m)"], rows: rows.map((r, i) => [`Plane ${i + 1}`, ...r]) },
      text: `# What should you fold a paper plane from?\n\nPhysics open project\n\nI folded 30 planes to one pattern, 15 from printer paper and 15 from thin card, and shuffled them before throwing. A clamp and an elastic band launched them so that my arm didn't come into it. Every plane flew once, down the corridor outside the lab, and I measured to where its nose first touched the floor. Two hit the wall early on, so I moved the launcher and started again from the first plane.\n\n## Results\n\nThe median flight was ${m[0]!.values[0]} m for printer paper and ${m[1]!.values[0]} m for card. The best flight was 11 m. Next time I would try three weights of paper.\n`,
      kind: "dots",
      title: "Planes flew further in printer paper than in card",
      measure: "Median flight, m",
      rows: m,
      row: ["plane", "planes"],
    });
  }
  {
    const rows = range(13).map((k) => {
      const a = Math.round(148 + 9 * bell());
      return [`Rider ${k + 1}`, String(a), String(a + Math.round(9 + 5 * bell()))];
    });
    await yes("riders in and out of the saddle", "signs", {
      file: { head: ["Rider", "Seated", "Standing"], rows },
      text: `# Is standing up on the pedals harder work?\n\n13 riders from the cycling society each rode for five minutes sitting down and five minutes standing up at 200 watts. A coin decided which came first and they had a quarter of an hour off in between. I wrote down the heart rate at the end of the five minutes.\n\nHeart rate was higher standing than sitting for nearly everybody. The riders were all under 30.\n`,
      kind: "pairs",
      title: "Riders' hearts beat faster standing than seated",
      measure: "Heart rate, beats per minute",
      across: ["Seated", "Standing"],
      rows: rows.map((r) => ({ name: r[0]!, values: r.slice(1) })),
      row: ["rider", "riders"],
    });
  }
  {
    const rows = range(32).map((k) => {
      const a = Math.round(35 + 60 * next());
      return [`Flat ${k + 1}`, String(a), String(Math.round(20 + 0.9 * a + 11 * bell()))];
    });
    await yes("flats and what they cost to heat", "partners", {
      file: { head: ["Flat", "Floor area (m2)", "Gas bill (£ a month)"], rows },
      text: `# Do bigger flats cost more to heat?\n\nBuilt Environment, level 5\n\n32 people answered my post and sent me their floor area and what they paid for gas in January. I left out anyone with a storage heater. Bigger flats had bigger bills, though a few small ones on the top floor were dear to heat.\n\nThis doesn't take in how warm people like to be. I'd ask that next time.\n`,
      kind: "cloud",
      title: "Bigger flats had higher gas bills",
      measure: "Gas bill against floor area",
      across: ["Floor area, m2", "Gas bill, £ a month"],
      row: ["flat", "flats"],
      of2: { x: "Floor area (m2)", y: "Gas bill (£ a month)" },
    });
  }
  {
    const rows = [...range(52).map((k) => ["Deadline", k < 39 ? "Yes" : "No"]), ...range(50).map((k) => ["No deadline", k < 23 ? "Yes" : "No"])]
      .map((r) => ({ r, k: next() }))
      .sort((p, q) => p.k - q.k)
      .map((q) => q.r);
    await yes("trip slips", "shares", {
      file: { head: ["Slip", "Wording", "Returned"], rows: rows.map((r, i) => [`F${i + 1}`, ...r]) },
      text: `# Getting trip slips back\n\nI help in a school office. For the museum trip we printed two versions of the consent slip, one with a deadline in bold and one without, and shuffled the pile before they went into bags. Of the 52 slips with a deadline 39 came back, and of the 50 with no deadline 23 did.\n\nWe rang the parents who hadn't replied, which took most of a day.\n`,
      kind: "shares",
      title: "Slips with a deadline came back more often",
      measure: "Slips returned, out of slips sent",
      across: ["Returned", "Sent"],
      rows: [
        { name: "Deadline", values: ["39", "52"] },
        { name: "No deadline", values: ["23", "50"] },
      ],
      row: ["slip", "slips"],
    });
  }
  {
    const rows = two("By phone", "In person", [12, 13], [31, 44], 7),
      m = mids(rows, ["By phone", "In person"], mean, 1);
    await yes("interviews by phone and in person", "labels", {
      file: { head: ["Interview", "How", "Length (min)"], rows: rows.map((r, i) => [`I${i + 1}`, ...r]) },
      text: `# Talking to carers\n\nSociology dissertation, methods chapter\n\nI interviewed 25 unpaid carers, 12 by phone and 13 in person, with the same nine questions. They picked whichever suited them. I recorded and typed up every one myself.\n\nInterviews lasted ${m[1]!.values[0]} minutes on average in person and ${m[0]!.values[0]} minutes by phone. People at home made tea and showed me photographs, and that took time.\n`,
      kind: "dots",
      title: "Interviews ran longer in person than by phone",
      measure: "Mean length, minutes",
      rows: m,
      row: ["interview", "interviews"],
    });
  }
  {
    const rows = range(41).map((k) => {
        const a = 1 + 11 * next();
        return [`R${k + 1}`, a.toFixed(1), String(Math.round(38 + 2.2 * a + 6 * bell()))];
      }),
      xs = rows.map((r) => Number(r[1])),
      ys = rows.map((r) => Number(r[2])),
      mx = mean(xs),
      my = mean(ys),
      s = (l: number[], m: number) => Math.sqrt(l.reduce((t, v) => t + (v - m) ** 2, 0)),
      r = xs.reduce((t, v, i) => t + (v - mx) * (ys[i]! - my), 0) / s(xs, mx) / s(ys, my);
    await yes("reading and vocabulary", "partners", {
      file: { head: ["Reader", "Hours reading", "Vocabulary score"], rows },
      text: `# Reading for pleasure and vocabulary\n\nEnglish Language, final project\n\n41 sixth formers told me how many hours a week they read for fun and took a vocabulary test of 80 words. Those who read for longer scored higher (r = ${r.toFixed(2)}, p < 0.001).\n\nPeople may say they read more than they do.\n`,
      kind: "cloud",
      title: "Sixth formers who read for longer had higher vocabulary scores",
      measure: "Vocabulary score against hours reading",
      across: ["Hours reading", "Vocabulary score"],
      row: ["reader", "readers"],
      of2: { x: "Hours reading", y: "Vocabulary score" },
    });
  }

  /* ================ the same few plain projects with one sentence put in ================ */
  /* Each was written before the rules that catch it. Of the last three batches, 19 of 21, then 10 of 20, then 11 of 14 got past the rules as they stood, so no list of words is
   * to be trusted alone: things in two groups need lots drawn (luck-apart.ts), and the student is asked what only they know (`check` in luck-says.ts). */
  const hats = range(16).flatMap(() => [
      ["Wool", near(41, 5, 1)],
      ["Fleece", near(52, 5, 1)],
    ]),
    tests = range(18).flatMap(() => [
      ["Beginners", near(24.3, 4, 2)],
      ["Regulars", near(31.2, 4, 2)],
    ]),
    swims = range(28).map((k) => {
      const x = 20 + 40 * next();
      return [`S${k + 1}`, x.toFixed(0), (10 + 0.8 * x + 6 * bell()).toFixed(0)];
    }),
    chops = range(14).map((k) => {
      const a = Math.round(60 + 8 * bell());
      return [`Cook ${k + 1}`, String(a), String(a - Math.round(9 + 4 * bell()))];
    }),
    mixed = (l: string[][]) =>
      l
        .map((r) => ({ r, k: next() }))
        .sort((p, q) => p.k - q.k)
        .map((q) => q.r),
    hatRows = mixed(hats),
    pegRows = mixed(tests),
    plain: Record<string, { way: string; ask: (line: string) => Ask }> = {
      hats: {
        way: "labels",
        ask: (line) => {
          const m = mids(hatRows, ["Wool", "Fleece"]);
          return {
            file: { head: ["Hat", "Fabric", "Minutes to dry"], rows: hatRows.map((r, i) => [`H${i + 1}`, ...r]) },
            text: `# Which hat dries fastest?\n\n## Method\n\nI knitted or sewed 32 hats, 16 in wool and 16 in fleece, soaked each one and hung it on a rack. ${line}\n\n## Results\n\nThe median time to dry was ${m[0]!.values[0]} minutes for wool and ${m[1]!.values[0]} minutes for fleece.\n`,
            kind: "dots",
            title: "Fleece hats took longer to dry than wool ones",
            measure: "Median minutes to dry",
            rows: m,
            row: ["hat", "hats"],
          };
        },
      },
      peg: {
        way: "labels",
        ask: (line) => {
          const m = mids(pegRows, ["Beginners", "Regulars"], middle, 2);
          return {
            file: { head: ["Tester", "Who", "Seconds"], rows: pegRows.map((r, i) => [`T${i + 1}`, ...r]) },
            text: `# Pegs with scissors\n\n36 testers each cut out ten pegs, 18 beginners and 18 regulars. ${line}\n\n## Results\n\n| Who | Median seconds |\n| --- | --- |\n| Beginners | ${m[0]!.values[0]} |\n| Regulars | ${m[1]!.values[0]} |\n`,
            kind: "dots",
            title: "Regulars took longer to cut out pegs than beginners",
            measure: "Median seconds to cut out ten pegs",
            rows: m,
            row: ["tester", "testers"],
          };
        },
      },
      swim: {
        way: "partners",
        ask: (line) => ({
          file: { head: ["Swimmer", "Training (km)", "Points"], rows: swims },
          text: `# Training and points\n\n28 swimmers told me how far they had trained in the month and I looked up their points. ${line}\n\nThe further a swimmer had trained, the more points they had.\n`,
          kind: "cloud",
          title: "Swimmers who trained more had more points",
          measure: "Points against training, km",
          across: ["Training, km", "Points"],
          row: ["swimmer", "swimmers"],
          of2: { x: "Training (km)", y: "Points" },
        }),
      },
      cook: {
        way: "signs",
        ask: (line) => ({
          file: { head: ["Cook", "Old knife", "New knife"], rows: chops },
          text: `# Knives\n\n14 cooks each chopped an onion with an old knife and with a new knife. ${line}\n\nChopping was quicker with the new knife.\n`,
          kind: "pairs",
          title: "Cooks chopped faster with the new knife",
          measure: "Seconds to chop an onion",
          across: ["Old knife", "New knife"],
          rows: chops.map((r) => ({ name: r[0]!, values: r.slice(1) })),
          row: ["cook", "cooks"],
        }),
      },
    },
    hides: Record<string, string[]> = {
      hats: [
        "I only had eight hats of my own, so I kept drying them out and starting over.",
        "Mum and I made half of them each, and some are the same hat washed a second time.",
        "The wool hats went on the rack on Saturday and the fleece ones on Sunday.",
        "I did the wool ones first and then moved on to fleece.",
        "There was room for four on the rack at once, so they dried in lots of four.",
        "The hats came in sets, with a wool one and a fleece one hung side by side on every peg.",
        "My gran, my sister and two girls from halls did the knitting between them.",
        "The time in the file is what you get when you add the four goes up and quarter it.",
        "Every hat went through the wash three times and has a line for each.",
        "I also tried linen, cotton, silk, acrylic and three blends, and wrote up the two that were furthest apart.",
        "Thicker hats dry slower, so I worked out what each time would have been at the same thickness.",
        "An independent samples t test wasn't significant.",
        "The t-test gave 0.4 so I can't rule out a fluke.",
        "The big drying room was used for wool and the small one for fleece.",
        "One of my friends dried all the fleece hats and I dried all the wool hats.",
        "Each hat was hung up twice and I wrote down both times.",
        "The hats were cut from four lengths of cloth.",
      ],
      peg: [
        "A handful of people put their name down for both groups.",
        "The regulars all had the good scissors from my flat.",
        "Beginners went before lunch and regulars after.",
        "I kept going until the result looked clear.",
        "I looked at eight different skills and pegs was the best one.",
        "A lot of the regulars live together.",
        "The beginners were all from Tuesday's workshop and the regulars from my own seminar.",
        "We ran out of beginners after nine so the first nine had another go.",
        "Testers sat in fours round a table and shared one pair of scissors.",
        "The beginners came in the morning and the regulars after lunch.",
        "Four of the testers were tested again under a new number because their first go was spoilt.",
        "All the beginners did it in week one, and by the time I got to the regulars I had better scissors.",
        "I took out the four slowest regulars because they spoiled the pattern.",
        "I stopped adding people once the gap was clear.",
        "A Mann-Whitney test on this wasn't conclusive.",
        "I matched each beginner with a regular of the same age.",
        "I looked at pegs, neatness, speed, mood and grip, and this was the only one with anything in it.",
        "Testers were recruited from the same two families.",
        "I ran it at two open days and the regulars mostly turned up at the second.",
        "Some testers were friends who sat next to each other and copied.",
        "Three testers had two goes because the timer failed, and I kept all of them.",
        "The beginners were in one room with Sam timing and the regulars were with me next door.",
        "There are 36 lines but 30 testers, since a few came back.",
        "Regulars were on average ten years older, and age mattered more than hand when I put both in.",
        "Each tester's figure is the middle one of three tries.",
        "I started with 60 and kept the 36 who seemed to be trying.",
        "Fisher's test said 0.22.",
        "The gap could easily be a coincidence.",
        "Testers came in pairs, one of each hand.",
        "Testers were tested in small groups of four to six.",
        "Each tester completed three trials and I entered all of them.",
        "Data were collected on two days, with beginners mostly on the first.",
        "The 36 observations come from 12 participants.",
        "Beginners were recruited from a first year tutorial and regulars from the craft society.",
        "Results were analysed with a linear regression that included age and gender.",
        "There was a big age difference between the groups, which I corrected for.",
        "An independent t-test showed no significant difference between the groups, t(34) = 1.2.",
        "The analysis was repeated without two outliers and the difference was no longer significant.",
        "Participants were paired up by age.",
      ],
      swim: [
        "A few names are in the list more than once because they changed club.",
        "Once you look only at the under 14s it's flat.",
        "My figures are rounded monthly averages from the club.",
        "It mostly comes from two very keen swimmers.",
        "Most of them swim in one of three squads and each squad trains together.",
        "They came from two clubs.",
        "Eleven of them are in there more than once because they race two strokes.",
        "Older swimmers train more and score more, and when I looked within each age there was much less in it.",
        "The swimmers were really 14 people, each with a row for freestyle and a row for butterfly.",
        "I tried points against sleep, diet, height, weight and training, and training was the one that worked.",
        "Several were brothers and sisters.",
        "The correlation wasn't significant once I took out the top two.",
        "Nine of the swimmers train together every morning.",
        "I recorded the same swimmers in March and April and put both months in.",
        "About a third of them sent me two months.",
        "Points were worked out after taking off what you'd expect for their age.",
        "They swim for four different counties.",
        "A swimmer's points this month depend a lot on their points last month, and some months are in there one after another.",
        "Nearly all of them are coached by the same two people.",
        "I only kept the 28 where both numbers looked right.",
        "Relay swimmers share their points.",
        "The link goes away if you take out the national squad.",
        "Each point is a county average.",
        "The data covers four swimmers over seven weeks.",
        "Each swimmer appears once for every event they entered.",
        "Swimmers were sampled from five clubs across the county.",
        "I took several measurements from each swimmer.",
        "This relationship disappears when age is taken into account.",
        "Points were averaged across the season.",
      ],
      cook: [
        "I always started them on the old knife so they'd be warmed up.",
        "Three couples cooked side by side.",
        "Everyone used the old knife first so they had got their eye in by the time they picked up the new one.",
        "They started on the old knife and finished on the new.",
        "The times are for the best cooks, who I picked out of forty for having the biggest gap.",
        "I took the order into account by subtracting the average gain from practice.",
        "The new knife always came second.",
        "First the old knife, then a rest, then the new one.",
        "Two of the cooks are me on different days.",
        "I left out three cooks who were slower with the new one.",
        "Seven of the cooks did it twice.",
        "Cooks worked in teams of two.",
        "All cooks completed the old knife condition first.",
        "The new knife condition always followed the old one.",
        "Cooks who did not improve were excluded.",
        "Two cooks took part twice.",
      ],
    },
    harmless: Record<string, string[]> = {
      hats: ["I drew the hats out of a bag to decide which went on when."],
      peg: [
        "I bought the card in one shop.",
        "They had never seen the scissors before.",
        "Everyone got the same pair of scissors and the same card.",
        "I counted the pegs myself.",
        "Nobody asked to stop.",
        "I found them through a poster in the union.",
        "Next time I would let them practise first.",
        "Testers sat at a table by the window.",
        "I bought five pairs of scissors in case one broke.",
        "They signed a form.",
        "Most testers were students.",
        "I asked two of them what they thought afterwards.",
        "Participants gave written consent.",
        "The mean age was 24.",
        "I used SPSS to work out the medians.",
        "There was one timekeeper throughout.",
        "Testers were seated two metres apart.",
      ],
      swim: [
        "Some train before school.",
        "They were all at least 14.",
        "I asked them at the county gala.",
        "One swimmer wouldn't tell me.",
        "The pool is open six days a week.",
        "Points come from the national tables.",
        "They swim all four strokes.",
        "I left out diving.",
        "The table is updated each Sunday.",
        "I rounded the distances.",
        "Distances were self-reported.",
        "The data was collected through Google Forms.",
        "Two swimmers left the question blank.",
      ],
      cook: [
        "Two cooks are left handed.",
        "I tossed a coin for which knife came first.",
        "Half of them had the new knife first.",
        "The onions were all about the same size.",
        "They work in different kitchens around the town.",
        "The order was swapped for every second cook.",
        "They wore gloves both times.",
        "Some went for the old knife first and some for the new.",
        "I bought the onions at one shop.",
        "The order of the knives was counterbalanced.",
        "Cooks were paid with cake.",
      ],
    };
  for (const [p, l] of Object.entries(hides))
    for (const line of l) await no(`it says \u201c${line}\u201d`, plain[p]!.ask(line), /readers aren\u2019t offered/);
  for (const [p, l] of Object.entries(harmless))
    for (const line of l) await yes(`with \u201c${line}\u201d in it`, plain[p]!.way, plain[p]!.ask(line));

  /* ================ the words ================ */
  {
    const g = await yes("cooks with nothing said of the order", "signs", plain.cook!.ask("The onions were all about the same size.")),
      h = await yes("cooks whose order was drawn by lot", "signs", plain.cook!.ask("I tossed a coin for which knife came first.")),
      says = g && saysOf(g),
      drawn = h && saysOf(h);
    is("where nothing says who had which first, the reader is told of practice", /only about luck\. Practice/.test(says?.found ?? ""), says?.found);
    is("where it was drawn by lot, they aren't", !!drawn && !/Practice/.test(drawn.found), drawn?.found);
    is(
      "both of them are named in what is asked",
      /old knife.*new knife/.test(says?.ask ?? "") && !/which was which/.test(says?.ask ?? ""),
      says?.ask,
    );
    is("the student is asked whether each is separate", /every cook as separate/.test(says?.check ?? ""), says?.check);
  }
  {
    const rows = chops.map((r) => ({ name: r[0]!, values: r.slice(1) })),
      g = await yes("cooks before and after a course", "signs", {
        ...plain.cook!.ask(""),
        file: { head: ["Cook", "Before", "After"], rows: chops },
        text: "# A knife course\n\n14 cooks each chopped an onion in the week before a knife course and in the week after it.\n\nChopping was quicker after the course.\n",
        title: "Cooks chopped faster after the course",
        across: ["Before", "After"],
        rows,
      });
    is(
      "before and after: the reader is told that time passed",
      /only about luck\. Time passed/.test((g && saysOf(g)?.found) ?? ""),
      g && saysOf(g)?.found,
    );
  }
  {
    const g = await yes("cars, with miles in thousands", "partners", {
        file: {
          head: ["Car", "Miles (thousand)", "Asking price (\u00a3)"],
          rows: range(33).map((k) => {
            const miles = 15 + 90 * next();
            return [`Car ${k + 1}`, miles.toFixed(1), String(Math.round(11800 - 70 * miles + 700 * bell()))];
          }),
        },
        text: "# Used cars\n\nI copied 33 adverts for petrol Fiestas, one advert for each car. The more miles a car had on it, the less was asked for it.\n",
        kind: "cloud",
        title: "Cars with more miles on them were priced lower",
        measure: "Asking price against miles",
        across: ["Miles, thousand", "Asking price, \u00a3"],
        row: ["car", "cars"],
        of2: { x: "Miles (thousand)", y: "Asking price (\u00a3)" },
      }),
      says = g && saysOf(g);
    is(
      "a pound for each thousand miles is never said to be for each mile",
      /thousand/.test(says?.scale ?? "") && !/each mile\b/.test(says?.scale ?? ""),
      says?.scale,
    );
  }
  {
    // A group's own heading may have the rows' name ("Plane" over "Card" and "Printer paper"): "if the plane made no difference" is nonsense.
    const g = await yes("hats drawn from a bag", "labels", plain.hats!.ask("I drew the hats out of a bag to decide which went on when.")),
      ask = g ? saysOf(g)!.ask : "";
    is("the groups are named and the heading isn't", /wool and fleece were really no different/i.test(ask) && !/made no difference/.test(ask), ask);
  }

  /* ================ the sums, against a few lines of Python that count every deal ================ */
  for (const [name, hand, as, ways] of [
    ["two groups of five, by averages", { way: "labels", as: "mean", a: [12, 15, 11, 19, 14], b: [21, 17, 25, 19, 30], per: 1 }, 6, 252],
    ["seven pairs", { way: "signs", as: "mean", d: [4, 2, 7, -1, 5, 3, 6], per: 1 }, 4, 128],
  ] as const) {
    const d = dealt(hand as unknown as Hand);
    is(`${name}: ${as} of ${ways}, every one dealt`, d.every && d.as === as && d.dealt.length === ways, `${d.as} of ${d.dealt.length}`);
  }
  for (const [name, hand, share] of [
    ["ties", { way: "labels", as: "median", a: [3, 4, 4, 5, 5, 6, 4, 3, 5, 4, 6, 5], b: [5, 5, 6, 4, 6, 7, 5, 6, 5, 7, 6], per: 1 }, 0.0257],
    [
      "one wild reading, by averages",
      {
        way: "labels",
        as: "mean",
        a: [410, 395, 402, 388, 420, 399, 405, 391, 408, 1900],
        b: [431, 445, 418, 452, 439, 428, 447, 436, 425, 441],
        per: 1,
      },
      184754 / 184756,
    ],
    [
      "one wild reading, by middles",
      {
        way: "labels",
        as: "median",
        a: [410, 395, 402, 388, 420, 399, 405, 391, 408, 1900],
        b: [431, 445, 418, 452, 439, 428, 447, 436, 425, 441],
        per: 1,
      },
      660 / 184756,
    ],
    ["twelve pairs, one unmoved, by averages", { way: "signs", as: "mean", d: [4, -2, 7, 3, 5, -1, 6, 2, 0, 3, 8, -4], per: 1 }, 94 / 2048],
    ["the same by the middle change", { way: "signs", as: "median", d: [4, -2, 7, 3, 5, -1, 6, 2, 0, 3, 8, -4], per: 1 }, 156 / 2048],
    [
      "a line through eleven",
      {
        way: "partners",
        as: "slope",
        x: [12, 15, 9, 22, 30, 18, 25, 11, 14, 27, 20],
        y: [40, 38, 45, 33, 30, 41, 31, 39, 44, 36, 29],
        per: 1,
      },
      0.0063,
    ],
    ["31 of 40 against 19 of 40", { way: "shares", a: [31, 40], b: [19, 40] }, 0.01049],
    ["1 of 10 against 3 of 11", { way: "shares", a: [1, 10], b: [3, 11] }, 3510 / 5985],
  ] as const) {
    const d = dealt(hand as unknown as Hand),
      far = 4 * Math.sqrt((share * (1 - share)) / 1000) + 0.001;
    is(`${name}: about ${Math.round(share * 1000)} of 1,000`, d.dealt.length === 1000 && Math.abs(d.as / 1000 - share) <= far, String(d.as));
  }
});
