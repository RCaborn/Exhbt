import { test } from "@playwright/test";
import { CASES9, type Case9 } from "./fixtures/graphs/cases/cases9";
import { answerOf, draw9, load9 } from "./fixtures/graphs/cases/see9";
import { unseen } from "./fixtures/graphs/cases/title-seen";
import { choose } from "../lib/graphs";
import { softened, withoutNumber } from "../lib/graphs/soft";
import { is } from "./graphs";

/**
 * The judge's twenty-six rules of round four, each held by its own made-up project: what a reader must see on the page and
 * must not, at 720 and at 340 pixels. After them, titles and projects the rules' own cases don't try: false titles on the
 * same rows, and the same fault met in another subject. All of these were mended against, so they are no fair test.
 */
test("what the round-four judges found, held for good", async () => {
  test.setTimeout(120_000);
  type Want = { title: string; has?: RegExp[]; not?: RegExp[]; form?: string; marks?: number };
  const csv = (head: string, ...rows: string[]) => `${head}\n${rows.join("\n")}\n`;
  const WANT: Record<string, Want> = {
    starred: {
      title: "Seedlings in shade grew shortest",
      has: [/11 seedlings/, /12\.3/, /31 cm reading in Shade is left out/],
      not: [/\b17(?:\.0)?\b/, /12 seedlings/],
    },
    "cells-for-columns": { title: "The new box lifted honey at North from 14 kg to 22 kg", has: [/Old box/, /New box/, /14 kg/, /22 kg/, /31 kg/] },
    "missing-side": { title: "Feed mattered more than warmth did", has: [/0\.9/, /Warmth/, /2\.1/, /Feed/], not: [/5\.1|Barley/] },
    "fall-is-good": { title: "Most rowers had a lower pulse after eight weeks", has: [/Smallest trusted change \u22124 bpm/], not: [/change 4 bpm/] },
    "named-for-another": {
      title: "Breakdowns cost the bakery loaves every hour",
      has: [/2\.1/, /With breakdowns/, /2\.7/, /No breakdowns/],
      not: [/Measured/],
    },
    "after-itself": { title: "Most letters date from May 1912 on", has: [/4 of 7/, /from May 1912 on/], not: [/after the/] },
    "wrong-noun": {
      title: "Swimmers aged 20 to 40 went furthest",
      has: [/54 members in 3 age bands, one dot for each age band/],
      not: [/3 swimmers/],
    },
    "number-elsewhere": {
      title: "The pond was deepest at the fourth stake in March",
      has: [/, cm/, /\b71 cm\b/],
      not: [/(?:40|55|62) cm/, /\b18\b/, /August/],
    },
    "joined-groups": {
      title: "The bigger the garden, the fewer dogs were walked daily",
      has: [/None/, /Small/, /Medium/, /Large/, /Huge/, /26%, 13 of 50/],
    },
    "mend-the-number": { title: "Kiln B overtook Kiln A", has: [/Kiln A/, /Kiln B/], not: [/388/] },
    "key-goes-last": {
      title: "The new desk cut the longest queues",
      has: [/Each tall line has 95% of its \w+ to the left|95% are left of each tall line/, /Wait, minutes/],
      not: [/minutes, min/],
    },
    "same-names": { title: "Evening visitors to North Hall rose most", has: [/Evening/, /Morning/, /North/, /South/] },
    "nameless-line": { title: "Chess missed more sessions than Drama from 2022", has: [/Goal 8%/], not: [/change places/] },
    "missing-limit": { title: "Two stalls broke the noise rule", has: [/Rule 85 dB/], not: [/0\.36/] },
    "no-comparison": { title: "Our gardeners grew more after the course", has: [/Both in kg/], not: [/made our/] },
    "scrap-note": {
      title: "Every kite but the torn one flew higher in more wind",
      has: [/torn kite, left out of the line/, /3\.97 m/],
      not: [/without the torn/i, /3\.38/],
    },
    "bare-letter": { title: "Loam sprouted best", has: [/Seeds that sprouted, tray P\b/, /\b88%/, /\b62%/], not: [/tray P, %/, /88 P|62 P/] },
    // "Ten pupils timed" is the project's own line, and the write-up timed eight. The words about the blank used to push it off the page; now the look at the picture takes it off (r15-eye-choice).
    "rows-unsaid": {
      title: "Most pupils held a plank for longer in June",
      has: [/8 pupils/, /1 pupil left out/],
      not: [/missing/],
    },
    "months-across": { title: "Mill pond warmed most by July", has: [/Temperature, °C/, /Apr/, /Jul/, /\b9\b/] },
    "scale-start": { title: "Gamers pressed soonest after the flash", has: [/scale starts at 4\.2/, /4\.40/] },
    "cut-test": {
      title: "Undug beds gave more than dug ones",
      has: [/Randomly drawn plots, yield compared between dug and undug beds\./],
      not: [/by the same\.|on one\.|all weighed\./],
    },
    whiskers: { title: "Glazed pots held more than clay ones", has: [/The lines either side show one standard deviation/, /210 ± 12/] },
    "zero-through-names": { title: "Cycling to the library took longest", has: [/Minutes/, /\b30\b/, /Tram/] },
    "total-row": { title: "The lowest weir had the most eels", has: [/6 weirs/], not: [/\bALL\b/, /137/] },
    "unit-in-names": { title: "Bread rose highest in the hottest oven", has: [/160 °C/, /180 °C/, /200 °C/] },
    "said-twice": { title: "Most members want to move to Thursday", has: [/27 votes in 3 answers/, /Yes/, /No/, /Unsure/], not: [/19 of 27/] },
  };
  is("every rule has a case, and every case says what it wants", CASES9.length === 26 && CASES9.every((c) => !!WANT[c.id]));
  for (const c of CASES9) {
    const m = await load9(c),
      q = draw9(m, c.answer),
      w = WANT[c.id]!;
    is(`${c.id}: a graph is drawn`, !!q.o.graph, q.misses);
    if (!q.o.graph) continue;
    is(`${c.id}: its title`, q.title === w.title, q.title);
    is(`${c.id}: the title's numbers are in the picture`, !unseen(q.o.graph).length, unseen(q.o.graph).join("\n"));
    for (const [size, page] of [
      ["720", q.seen],
      ["340", q.seenPhone],
    ] as const) {
      for (const re of w.has ?? []) is(`${c.id} at ${size}: says ${re}`, re.test(page), page);
      for (const re of w.not ?? []) is(`${c.id} at ${size}: doesn't say ${re}`, !re.test(page), page);
    }
    is(`${c.id}: read aloud by the same title`, q.aria.startsWith(w.title.slice(0, 20)), q.aria);
  }
  const the = (id: string): Case9 => CASES9.find((c) => c.id === id)!;
  // What only the page as drawn can show: two names for two lines, and no upright through a name.
  {
    const q = draw9(await load9(the("same-names")), the("same-names").answer),
      names = [...q.narrow.matchAll(/<text class="gx-t gx-b[^>]*>([^<]*)<\/text>/g)].map((h) => h[1]!),
      pairs = names.flatMap((n, i) => (n.endsWith(",") ? [`${n} ${names[i + 1]}`] : [])).sort();
    is("same-names: four different names on a phone", new Set(pairs).size === 4 && pairs.length === 4, names.join(" | "));
    const z = draw9(await load9(the("zero-through-names")), the("zero-through-names").answer),
      axis = (z.narrow.match(/<path[^>]*gx-axis[^>]*>/g) ?? []).map((p) => / d="([^"]+)"/.exec(p)?.[1] ?? "").join("");
    is("zero-through-names: the line at zero stops for each name on a phone", (axis.match(/M/g) ?? []).length >= 3, axis);
    const k = draw9(await load9(the("key-goes-last")), the("key-goes-last").answer);
    for (const h of [k.wide, k.narrow]) {
      const near = ["Monday", "Tuesday"].map((d) => Number(new RegExp(`<text[^>]* x="([\\d.]+)"[^>]*>${d}<`).exec(h)?.[1])),
        lines = [...h.matchAll(/d="M([\d.]+) [\d.]+V[\d.]+" ?[^>]*gx-guide|gx-guide[^>]*d="M([\d.]+) /g)]
          .map((q) => Number(q[1] ?? q[2]))
          .sort((a, b) => a - b);
      is(
        "key-goes-last: each day's name starts beside its own median",
        lines.length === 2 && Math.abs(near[1]! - lines[0]!) < 30 && Math.abs(near[0]! - lines[1]!) < 30,
        `${near} against ${lines}`,
      );
    }
  }

  /** Another answer on a case's own rows: a true title stays word for word, and a false one never prints. */
  const TITLES: Record<string, { yes?: [string, Case9["answer"]?][]; no?: [string, Case9["answer"]?][] }> = {
    starred: { yes: [["Seedlings in full sun grew tallest", { mark: "" }]], no: [["Seedlings in full sun grew shortest", { mark: "" }]] },
    "missing-side": { no: [["Feed mattered less than warmth did"]] },
    "fall-is-good": { yes: [["Most rowers ended with a lower pulse"]], no: [["Most rowers had a higher pulse after eight weeks"]] },
    "after-itself": { no: [["Four of seven letters came after the strike notice"]] },
    "wrong-noun": {
      no: [
        ["Swimmers over 40 went furthest", { mark: "" }],
        ["Swimmers under 20 went further than those aged 20 to 40", { mark: "" }],
      ],
    },
    "number-elsewhere": {
      yes: [["The pond was shallowest at the first stake in March", { mark: "", note: "" }]],
      no: [
        ["The pond was deepest at the first stake in March", { mark: "", note: "" }],
        ["Three of four stakes stood in over 60 cm", { mark: "", note: "" }],
      ],
    },
    "mend-the-number": {
      yes: [["Kiln B overtook Kiln A in 2022"], ["Kiln B rose fastest"], ["Kiln B rose every year"], ["Kiln B rose from 60% to 84%"]],
      no: [
        ["Kiln A overtook Kiln B"],
        ["Kiln A stayed ahead throughout"],
        ["Kiln B fell every year"],
        ["Kiln A rose more than Kiln B"],
        ["Kiln B overtook Kiln A in 2020"],
        ["Kiln A rose every year"],
        ["Kiln B rose to 72%"],
        ["Kiln B overtook Kiln A, reaching 79%"],
      ],
    },
    "same-names": {
      no: [
        ["Evening visitors to South Hall rose most"],
        ["Evening visitors to North Hall fell"],
        ["Evening visitors overtook morning visitors at South Hall"],
      ],
    },
    "months-across": { no: [["Farm pond warmed most by July"], ["Mill pond cooled by July"]] },
    "nameless-line": { no: [["Drama missed more sessions than Chess from 2022"], ["Drama overtook Chess in 2022"]] },
    "no-comparison": {
      yes: [["Dot gained most after the course"]],
      no: [["Most gardeners grew less after the course"], ["Eve grew most after the course"], ["The course made our gardeners grow less"]],
    },
    "scrap-note": { no: [["Every kite flew higher in more wind"], ["Every kite but the owl flew higher in more wind"]] },
    "bare-letter": { no: [["Sand sprouted best", { mark: "" }]] },
  };
  for (const [id, t] of Object.entries(TITLES)) {
    const m = await load9(the(id));
    for (const [title, a] of t.yes ?? []) {
      const q = draw9(m, { ...the(id).answer, ...a, title });
      is(`${id}, true: ${title}`, q.title === title, `${q.title} / ${q.misses}`);
    }
    for (const [title, a] of t.no ?? []) {
      const q = draw9(m, { ...the(id).answer, ...a, title });
      is(`${id}, false: ${title}`, q.title !== title, q.title);
    }
  }

  /** The same faults in other projects. */
  const OTHER: { name: string; files: [string, string][]; answer: Case9["answer"]; has?: RegExp[]; not?: RegExp[] }[] = [
    {
      name: "a remark says ignore",
      files: [
        ["d.csv", csv("Bird,Weight (g),Remark", "A1,20,", "A2,22,", "A3,21,", "A4,45,ignore: two birds on the perch", "A5,23,", "A6,19,")],
        ["report.md", "# Garden birds\n\nThe birds weighed 21 g on average.\n"],
      ],
      answer: { y: ["Weight (g)"], by: "Bird", title: "Most birds weighed about 21 g", names: ["Weight, g", "Bird", "bird"] },
      has: [/5 birds/, /left out/],
      not: [/6 birds/],
    },
    {
      name: "a dagger under the table",
      files: [
        [
          "report.md",
          "# Bean heights\n\n| Pot | Height (cm) |\n|---|---|\n| P1 | 12 |\n| P2 | 14 |\n| P3 | 40\u2020 |\n| P4 | 13 |\n| P5 | 15 |\n\n\u2020 Knocked over and tied up, left out of the average.\n\nThe beans averaged 13.5 cm.\n",
        ],
      ],
      answer: { y: ["Height (cm)"], by: "Pot", title: "Pot P5 grew tallest", names: ["Height, cm", "Pot", "pot"] },
      has: [/Pot P5 grew tallest/, /4 pots/, /left out/],
    },
    {
      name: "a column that says used or not",
      files: [
        [
          "t.csv",
          csv(
            "Group,Time (s),Used?",
            "A,10,yes",
            "A,11,yes",
            "A,12,yes",
            "A,40,no",
            "A,11,yes",
            "B,20,yes",
            "B,21,yes",
            "B,22,yes",
            "B,23,yes",
            "B,3,no",
          ),
        ],
        ["report.md", "# Times\n\nGroup A took 11 s on average and group B 21.5 s.\n"],
      ],
      answer: { y: ["Time (s)"], by: "Group", title: "Group B took longer than group A", names: ["Time, s", "Group", "run"] },
      has: [/8 runs/, /11\.0/, /21\.5/],
      not: [/10 runs/],
    },
    {
      name: "two gains beside two totals",
      files: [
        [
          "report.md",
          "# Sleep\n\nPutting the phone away gained 34 minutes a night. An earlier dinner gained 12 minutes. In the first week I slept 402 minutes and in the last 436.\n",
        ],
      ],
      answer: {
        form: "few",
        table: "S",
        y: ["<402", "<436"],
        mark: "<436",
        title: "Putting the phone away helped more than an earlier dinner",
        names: ["First week", "Last week", "Sleep, minutes a night"],
      },
      has: [/34/, /12/],
      not: [/402/],
    },
    {
      name: "names the wrong way round",
      files: [["r.md", "# Fuel\n\nThe maker claims 52 miles a gallon. I measured 41 miles a gallon over a month.\n"]],
      answer: {
        form: "few",
        table: "S",
        y: ["<52", "<41"],
        mark: "<41",
        title: "The car fell well short of the maker's claim",
        names: ["Measured", "Claimed", "Miles a gallon"],
      },
      has: [/41 (?:Measured|I measured)|Measured[^\d]* 41/i, /52 Claimed|Claimed[^\d]* 52/i],
    },
    {
      name: "a letter told in words under the table",
      files: [
        [
          "report.md",
          "# Bikes\n\nTable 2. Grip by tyre\n\n| Tyre | A | B |\n|---|---|---|\n| Slick | 62 | 58 |\n| Knobbly | 41 | 39 |\n| Winter | 88 | 84 |\n| Old | 35 | 30 |\n\nA is the force needed to drag it, in newtons. The winter tyre gripped best.\n",
        ],
      ],
      answer: { y: ["A"], by: "Tyre", title: "The winter tyre gripped best", names: ["A", "Tyre", "tyre"] },
      has: [/Force needed to drag it, N/],
    },
    {
      name: "a rating's range",
      files: [
        [
          "report.md",
          "# Beds\n\nPupils rated each bed for comfort from 1 to 5.\n\n| Bed | Comfort |\n|---|---|\n| Slick | 2 |\n| Knobbly | 3 |\n| Winter | 5 |\n| Old | 1 |\n\nThe winter bed was the most comfortable, at 5.\n",
        ],
      ],
      answer: { y: ["Comfort"], by: "Bed", mark: "<5", title: "The winter bed was the most comfortable", names: ["Comfort", "Bed", "bed"] },
      has: [/Comfort, 1 to 5/],
    },
    {
      name: "a plus and minus nobody explains",
      files: [["report.md", "# Which pot holds more?\n\nClay pots held 210 ± 12 ml and glazed pots 260 ± 9 ml.\n"]],
      answer: {
        form: "few",
        table: "S",
        y: ["<210", "<260"],
        mark: "<260",
        title: "Glazed pots held more than clay ones",
        names: ["Clay pots", "Glazed pots", "Water held, ml"],
      },
      has: [/The write-up doesn’t say what the ± stands for/],
    },
    {
      name: "readings under what the kit can see",
      files: [
        ["data.csv", csv("Tap,Lead (µg/l)", "Hall,14", "Gym,<2", "Lab,6", "Yard,9", "Loft,<2", "Shed,5", "Attic,7", "Barn,8", "Kiln,4", "Mill,3")],
        ["report.md", "# Lead in tap water\n\nThe hall tap had the most lead, 14 µg/l.\n"],
      ],
      answer: { y: ["Lead (µg/l)"], by: "Tap", mark: "<14", title: "The hall tap had the most lead", names: ["Lead, µg/l", "Tap", "tap"] },
      has: [/8 taps/, /Gym and Loft read less than 2 µg\/l and are left out/],
    },
    {
      name: "a safe level in the write-up",
      files: [
        ["r.md", "# Pond\n\nThe council's safe level is 50 mg/l. Two ponds are over it.\n"],
        ["p.csv", csv("Pond,Nitrate (mg/l)", "A,20", "B,35", "C,58", "D,64", "E,41")],
      ],
      answer: { y: ["Nitrate (mg/l)"], by: "Pond", title: "Two ponds are over the safe level", names: ["Nitrate, mg/l", "Pond", "pond"] },
      has: [/safe level 50 mg\/l/i, /Two ponds are over the safe level/],
    },
    {
      name: "the other side is a column that isn't drawn",
      files: [
        [
          "report.md",
          "# Did the clubs keep up with the school?\n\nThere were 9 clubs in 2016 and 12 in 2022, while the school grew from 410 pupils to 1,190.\n\n| Year | Clubs | Pupils |\n|---|---|---|\n| 2016 | 9 | 410 |\n| 2018 | 10 | 640 |\n| 2020 | 11 | 900 |\n| 2022 | 12 | 1,190 |\n",
        ],
      ],
      answer: {
        form: "time",
        x: "Year",
        y: ["Clubs"],
        title: "Clubs rose only from 9 to 12 while the school nearly tripled",
        names: ["Year", "Clubs", "year"],
      },
      has: [/The school went from 410 to 1,190 pupils/],
    },
    {
      name: "pay that looks like years",
      files: [
        ["r.csv", csv("Year,Rent (£),Pay (£)", "2005,420,1400", "2010,560,1560", "2015,700,1750", "2020,820,1980", "2025,960,2100")],
        ["report.md", "# Rent and pay\n\nRent rose from £420 to £960 while pay rose from £1,400 to £2,100.\n"],
      ],
      answer: {
        form: "time",
        x: "Year",
        y: ["Rent (£)"],
        title: "Rent more than doubled while pay rose only by half",
        names: ["Year", "Rent, £", "year"],
      },
      has: [/Rent more than doubled while pay rose only by half/, /Pay went from £1,400 to £2,100/],
    },
    {
      name: "a number worked out from the slope",
      files: [
        [
          "d.csv",
          csv(
            "Load (N),Stretch (cm)",
            ...Array.from({ length: 12 }, (_, i) => `${i + 1},${((i + 1) * 0.52 + ((i * 7) % 5) * 0.01 - 0.02).toFixed(2)}`),
          ),
        ],
        ["report.md", "# How stiff is the spring?\n\nThe line has a gradient of 0.52 cm/N, which gives a stiffness of 192 N/m.\n"],
      ],
      answer: {
        form: "cloud",
        x: "Load (N)",
        y: ["Stretch (cm)"],
        mark: "f:for each",
        title: "The spring's stiffness came out at {<192}",
        names: ["Load, N", "Stretch, cm", "reading"],
      },
      has: [/192 N\/m/],
    },
    {
      name: "the averages at both ends",
      files: [
        [
          "d.csv",
          csv("Shade (%),Leaf (mm)", ...[0, 20, 40, 60, 80].flatMap((x, k) => [-3, -1, 0, 1, 3].map((d) => `${x},${(30 + k * 6 + d).toFixed(1)}`))),
        ],
        ["report.md", "# Leaves in shade\n\nLeaves averaged 30.0 mm in full sun and 54.0 mm in the deepest shade.\n"],
      ],
      answer: {
        form: "cloud",
        x: "Shade (%)",
        y: ["Leaf (mm)"],
        mark: "",
        title: "Leaves grew with shade, from {<30.0} to {<54.0}",
        names: ["Shade, %", "Leaf, mm", "leaf"],
      },
      has: [/from 30\.0 mm to 54\.0 mm.*30\.0 mm.*54\.0 mm/],
    },
  ];
  for (const c of OTHER) {
    const m = await load9({ id: c.name, rule: "", files: c.files, answer: c.answer }),
      q = draw9(m, c.answer);
    is(`${c.name}: a graph is drawn`, !!q.o.graph, q.misses);
    for (const [size, page] of [
      ["720", q.seen],
      ["340", q.seenPhone],
    ] as const) {
      for (const re of c.has ?? []) is(`${c.name} at ${size}: says ${re}`, re.test(page), `${page}\n     ${q.misses}`);
      for (const re of c.not ?? []) is(`${c.name} at ${size}: doesn't say ${re}`, !re.test(page), page);
    }
  }

  // The words by themselves.
  // The other side of a title is about no mark, so no line joins it to one.
  for (const c of OTHER.filter((q) => /while/.test(String(q.answer.title)))) {
    const q = draw9(await load9({ id: "o", rule: "", files: c.files, answer: c.answer }), c.answer);
    is(`${c.name}: no line joins the other side's numbers to a mark`, !/class="[^"]*gx-lead/.test(q.wide + q.narrow));
  }
  // The total of a group of people comes from a column that goes with the rows, or the server has nothing to add up.
  {
    const c = the("wrong-noun"),
      q = draw9(await load9(c), c.answer),
      d = q.o.graph?.data;
    is(
      "wrong-noun: the column its total comes from goes with the rows",
      q.r?.holds === "54 members" && !!d?.cols.some((k) => k.v?.reduce<number>((a, v) => a + (v ?? 0), 0) === 54),
      JSON.stringify(d),
    );
  }
  is(
    "a cause is softened to what came after",
    softened("The course made our gardeners grow more") === "Our gardeners grew more after the course",
    String(softened("The course made our gardeners grow more")),
  );
  is(
    "a number comes off the end of a title",
    withoutNumber("Kiln B overtook Kiln A, reaching {S1}") === "Kiln B overtook Kiln A",
    String(withoutNumber("Kiln B overtook Kiln A, reaching {S1}")),
  );
  is(
    "a title that is only its number isn't cut down",
    !withoutNumber("The kitchen used {S1} litres"),
    String(withoutNumber("The kitchen used {S1} litres")),
  );
  // The same answer gives the same graph twice.
  {
    const c = the("joined-groups"),
      m = await load9(c),
      a = answerOf(m, c.answer) as Parameters<typeof choose>[1];
    is("the same answer gives the same graph", JSON.stringify(choose(m, a).graph) === JSON.stringify(choose(m, a).graph));
  }
});
