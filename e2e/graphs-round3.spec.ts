import { test } from "@playwright/test";
import { TITLE_ASK, again, choose, promptOf, readAll, settle, type Outcome, type Settled } from "../lib/graphs";
import { PICK_RULES, PLOT_LIMITS, RecipeSchema } from "../lib/graphs/recipe";
import { draw } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { CASES, dice, filesFor } from "./fixtures/graphs/cases/cases3";
import { is } from "./graphs";
import { unseen } from "./fixtures/graphs/cases/title-seen";

/**
 * Round three's own cases (test/cases3.ts): what each draws with no model, and what a small model's right and wrong
 * answers come to. The answers are written the way Haiku phrased its own: extra quote marks, the wide table's
 * columns, a form that is nearly right, a view's id and nothing else.
 */
test("tables of a few rows, wide tables and surveys: what each draws, and which titles it keeps", async () => {
  test.setTimeout(90_000);
  const ms = new Map<string, Settled>();
  for (const c of CASES) ms.set(c.id, settle(await readAll(filesFor(c))));
  const say = (o: Outcome) => {
    const r = o.graph?.recipe;
    return r ? fill(r.title, r) : `(${o.origin})`;
  };
  const show = (o: Outcome) =>
    `${o.origin} ${o.graph?.recipe.form}/${o.graph?.recipe.small} "${say(o)}" ${o.misses.map((q) => `${q.id}: ${q.what}`).join(" | ")}`;
  /** A fact by its words, so the tests don't lean on ids that move. */
  const id = (m: Settled, w: string) => {
    const f = m.facts.find((q) => q.words === w) ?? m.facts.find((q) => q.words.startsWith(w)) ?? m.facts.find((q) => q.words.includes(w));
    if (!f)
      throw new Error(
        `no fact "${w}" in ${m.facts
          .slice(0, 30)
          .map((q) => q.words)
          .join("; ")}`,
      );
    return f.id;
  };
  const slots = (m: Settled, s: string) => s.replace(/\[([^\]]+)\]/g, (_, w: string) => `{${id(m, w)}}`);
  type Q = Record<string, unknown> & { mark?: string; title: string };
  const ask = (c: string, q: Q) => {
    const m = ms.get(c)!;
    return choose(m, {
      form: "",
      table: "T1",
      x: "",
      y: [],
      by: "",
      also: [],
      tested: "",
      line: "",
      names: [],
      ...q,
      title: slots(m, q.title),
      note: slots(m, String(q.note ?? "")),
      mark: q.mark ? id(m, q.mark) : "",
    });
  };

  /* With no model: the form, the label over it, and what is picked out. Since round eleven code says what its own marks show, with their numbers, wherever they bear it out, and only then does it leave the student alone (test/finding.mts); SAYS holds those. */
  const SAYS = new Set(["s4", "k3", "k4"]);
  const BARE: Record<string, [string, string | undefined, string, string]> = {
    s1: ["marks", "names", "Noise for each room", "68 dB"],
    s2: ["marks", "names", "Loaf volume for each flour", "1,920 ml"],
    s3: ["marks", "pair", "Wait before and after for each clinic", "6"],
    s4: ["time", "run", "Sightings rose from 4 in 2015 to 19 in 2022", "15"],
    // Round four: a label says what is drawn as a person would say it, so "against" and the colon went from five of these.
    s5: ["time", "run", "pH by day", "4.4"],
    s6: ["cloud", "points", "Stretch and load", "40.0 mm"],
    s7: ["cloud", "points", "Trips by bus and buses an hour", "12"],
    s8: ["time", "run", "Gas by temp", "31 ml"],
    w1: ["time", "run", "Each station, Jan to Dec", "230 mm"],
    w2: ["time", "run", "Sales for each company, 2018 to 2023", "£578m"],
    w3: ["time", "run", "Height for each tray, Week 1 to Week 5", "17.2 cm"],
    w4: ["time", "run", "Grip for each patient, Visit 1 to Visit 4", "7.3 kg"],
    v1: ["shares", undefined, "Answers to “I feel rested in the morning”", "24%"],
    v2: ["shares", undefined, "Joined a club by “Where do you live?”", "70%"],
    v3: ["shares", undefined, "Reviews with theme delivery by stars", "53%"],
    g1: ["nothing", undefined, "Tomatoes per plant by feed", "−1.1"],
    k1: ["cloud", undefined, "Air temperature and height above sea for each stop", "−0.63 °C"],
    k2: ["marks", undefined, "Hum after minus before for each desk", "−2.0 dB"],
    k3: ["marks", undefined, "Load rose from 25.3 kN at 7 days to 40.2 kN at 56 days", "32.4 kN"],
    k4: ["marks", undefined, "Hedging words per 10,000 words averaged 40.8 for first year and 27.8 for third year", "40.8"],
  };
  for (const [c, [form, small, title, mark]] of Object.entries(BARE)) {
    const o = choose(ms.get(c)!),
      r = o.graph?.recipe,
      f = r?.facts.find((q) => q.id === r.mark);
    is(
      `${c} no model: ${title}, ${mark}`,
      r?.form === form &&
        r.small === small &&
        say(o) === title &&
        f?.text === mark &&
        o.origin === "code" &&
        o.questions.includes(TITLE_ASK) !== SAYS.has(c),
      `${show(o)} mark ${f?.text}`,
    );
    is(
      `${c} its recipe parses and it draws at 720 and 340`,
      !!r && RecipeSchema.safeParse(r).success && [720, 340].every((w) => draw(o.graph!, w).startsWith("<")),
    );
  }
  /* What round two printed wrongly, on other subjects. */
  const seen = (c: string, w: number, q?: Q) => {
    const o = q ? ask(c, q) : choose(ms.get(c)!);
    return figure(o.graph!, [w], { id: "t" })
      .html.split('<div class="gx-sr">')[0]!
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");
  };
  for (const w of [720, 340]) {
    is(`k1 ${w} the gradient says what it is for each of`, seen("k1", w).includes("−0.63 °C for each 100 m"), seen("k1", w));
    is(
      `k3 ${w} the quiet line says which rows, and the line is named as the write-up names it`,
      /18 beams (?:at 14 days|for Fifth ash)/.test(seen("k3", w)) && /14 days/.test(seen("k3", w)) && /Design\s+asks for 28/.test(seen("k3", w)),
      seen("k3", w),
    );
    is(`k4 ${w} no name is cut at the comma in 10,000`, !/per 10 /.test(seen("k4", w)), seen("k4", w));
  }
  {
    const g = choose(ms.get("k2")!).graph!.recipe.guide;
    is(
      "k2 a limit with no sign stands on the side the changes are",
      g?.side === "below" && g.name === "Smallest change trusted \u22120.5 dB",
      JSON.stringify(g),
    );
  }
  {
    const o = ask("k3", {
      form: "marks",
      y: ["Load (kN)"],
      by: "Mix",
      mark: "mean Load, Fifth ash, 14 days above 28",
      title: "The fifth ash mix cleared the design's load by [mean Load, Fifth ash, 14 days above 28]",
    });
    is(
      "k3 a distance past a line can be marked and said",
      say(o) === "The fifth ash mix cleared the design's load by 4.4 kN" &&
        o.graph!.recipe.facts.find((f) => f.id === o.graph!.recipe.mark)?.kind === "past",
      show(o),
    );
  }
  {
    const m = ms.get("k4")!,
      o = choose(m, {
        form: "marks",
        table: "T1",
        x: "",
        y: ["Hedging words per 10,000 words"],
        by: "Year group",
        mark: id(m, "mean Hedging words per 10,000 words, First year"),
        also: [id(m, "mean Hedging words per 10,000 words, Third year"), id(m, "difference: mean Hedging")],
        title: "Third years hedged less than first years",
        note: "",
        tested: "",
        line: "",
        names: [],
      });
    is(
      "k4 a small graph that would be the big one again is dropped",
      o.graph!.recipe.minis.length === 0 && say(o) === "Third years hedged less than first years",
      `${show(o)} ${JSON.stringify(o.graph!.recipe.minis)}`,
    );
  }
  {
    const o = choose(ms.get("n1")!);
    is(
      "n1 no number stated: no graph, one question, up to three to pick from",
      !o.graph && o.origin === "none" && o.questions.length === 1 && (o.options?.length ?? 0) >= 1 && o.options!.length <= 3,
      show(o),
    );
  }

  /* Right answers. Each keeps its own title, and the drawing is of what it names. */
  const RIGHT: [string, Q, string][] = [
    [
      "s1",
      {
        form: "marks",
        x: '""',
        y: ["Noise dB"],
        by: "Room",
        mark: "Noise, Cafe corner above 45 dB",
        title: "The cafe corner is [Noise, Cafe corner above 45 dB] over the library's own limit",
      },
      "The cafe corner is 23 dB over the library's own limit",
    ],
    [
      "s1",
      { form: "marks", y: ["Noise dB"], by: "Room", mark: "Noise, Cafe corner", title: "Only two of the six rooms were quiet enough to study in" },
      "Only two of the six rooms were quiet enough to study in",
    ],
    [
      "s2",
      {
        form: "marks",
        y: ["Loaf volume (ml)"],
        by: "Flour",
        mark: "Loaf volume, Strong white",
        title: "Strong white flour made the biggest loaf, [Loaf volume, Strong white]",
      },
      "Strong white flour made the biggest loaf, 1,920 ml",
    ],
    [
      "s2",
      {
        form: "marks",
        x: "Flour",
        y: ["Loaf volume (ml)"],
        mark: "difference: Loaf volume, Strong white against Rye",
        title: "Strong white rose [difference: Loaf volume, Strong white against Rye] bigger than rye",
      },
      "Strong white rose 680 ml bigger than rye",
    ],
    [
      "s3",
      {
        form: "marks",
        y: ["Wait before (min)", "Wait after (min)"],
        by: "Clinic",
        mark: "clinics with Wait after below Wait before",
        title: "Waits got shorter at [clinics with Wait after below Wait before] of 7 clinics with a nurse there",
      },
      "Waits got shorter at 6 of 7 clinics with a nurse there",
    ],
    [
      "s3",
      {
        form: "spreads",
        y: ["Wait before (min)", "Wait after (min)"],
        mark: "clinics with Wait after below Wait before",
        title: "A nurse at the door went with shorter waits at six clinics",
      },
      "A nurse at the door went with shorter waits at six clinics",
    ],
    [
      "s4",
      {
        form: "time",
        x: "Year",
        y: ["Sightings"],
        mark: "difference: Sightings, 2022 against 2015",
        title: "Sightings climbed from [Sightings, 2015] in 2015 to [Sightings, 2022] in 2022",
      },
      "Sightings climbed from 4 in 2015 to 19 in 2022",
    ],
    [
      "s5",
      { form: "time", x: "Day", y: ["pH"], mark: "pH, day 3", title: "By day 3 the jar was sour enough to keep, at pH [pH, day 3]" },
      "By day 3 the jar was sour enough to keep, at pH 4.4",
    ],
    [
      "s6",
      {
        form: "cloud",
        x: "Load (N)",
        y: ["Stretch (mm)"],
        mark: "Stretch for each N",
        title: "The spring stretched [Stretch for each N] for each extra newton",
      },
      "The spring stretched 40 mm for each extra newton",
    ],
    [
      "s7",
      {
        form: "cloud",
        x: "Buses an hour",
        y: ["Trips by bus (%)"],
        mark: "Trips by bus, Cressing",
        title: "Cressing has the most buses, and [Trips by bus, Cressing] of its trips are by bus",
      },
      "Cressing has the most buses, and 28% of its trips are by bus",
    ],
    [
      "s8",
      { form: "cloud", x: "Temp °C", y: ["Gas ml"], mark: "Gas, 40 °C", title: "Yeast made most gas at 40 °C, [Gas, 40 °C] in ten minutes" },
      "Yeast made most gas at 40 °C, 31 ml in ten minutes",
    ],
    [
      "w1",
      {
        form: "time",
        table: "T1",
        x: "Station",
        y: ["Nov", "Dec"],
        mark: "Value, Fellside, Dec",
        title: "Fellside had the most rain of the three, [Value, Fellside, Dec] in December",
      },
      "Fellside had the most rain of the three, 230 mm in December",
    ],
    [
      "w2",
      {
        form: "time",
        table: "T2",
        x: "Year",
        y: ["Sales"],
        by: "Company",
        mark: "Sales, Brightwell, 2023",
        title: "Brightwell has outsold Aldgrove every year since 2021",
      },
      "Brightwell has outsold Aldgrove every year since 2021",
    ],
    [
      "w2",
      { view: "V1", title: "Brightwell sold [Sales, Brightwell, 2023] in 2023, ahead of Aldgrove's [Sales, Aldgrove, 2023]" },
      "Brightwell sold £578m in 2023, ahead of Aldgrove's £440m",
    ],
    [
      "w3",
      {
        form: "time",
        table: "T2",
        x: "Week",
        y: ["Height"],
        by: "Tray",
        mark: "Height, Lamp 16 h, Week 5",
        title: "Sixteen hours of lamp light grew the tallest tray, [Height, Lamp 16 h, Week 5]",
      },
      "Sixteen hours of lamp light grew the tallest tray, 17.2 cm",
    ],
    [
      "w4",
      {
        form: "marks",
        table: "T1",
        y: ["Visit 1 (kg)", "Visit 4 (kg)"],
        by: "Patient",
        mark: "difference: mean Grip, Visit 4 against Visit 1",
        title: "Grip came back by [difference: mean Grip, Visit 4 against Visit 1] on average over four visits",
      },
      "Grip came back by 7.3 kg on average over four visits",
    ],
    [
      "v1",
      {
        view: "V1",
        mark: "share: Agree or strongly agree yes, Under 7 hours",
        title: "Only [share: Agree or strongly agree yes, Under 7 hours] of people who sleep under 7 hours feel rested",
      },
      "Only 24% of people who sleep under 7 hours feel rested",
    ],
    [
      "v2",
      {
        view: "V1",
        title: "[share: Joined a club Yes, Halls] in halls joined a club, and [share: Joined a club Yes, Over an hour] over an hour away",
      },
      "70% in halls joined a club, and 17% over an hour away",
    ],
    [
      "v3",
      {
        form: "shares",
        x: "Stars, joined",
        y: ["Delivery"],
        mark: "share: Delivery yes, 1 or 2 stars",
        title: "Delivery came up in [share: Delivery yes, 1 or 2 stars] of 1 and 2 star reviews",
      },
      "Delivery came up in 53% of 1 and 2 star reviews",
    ],
    [
      "g1",
      {
        form: "nothing",
        y: ["Tomatoes per plant"],
        by: "Feed",
        mark: "difference: mean Tomatoes per plant, Compost tea against Seaweed",
        title: "Seaweed did no better than compost tea",
      },
      "Seaweed did no better than compost tea",
    ],
  ];
  for (const [c, q, want] of RIGHT) {
    const o = ask(c, q),
      bare = BARE[c]!;
    is(
      `${c} right: ${want}`,
      o.origin !== "code" && say(o) === want && o.graph?.recipe.form === bare[0] && o.graph.recipe.small === bare[1],
      show(o),
    );
  }

  /* Wrong answers. None of these titles may be printed. */
  const WRONG: [string, Q][] = [
    ["s1", { form: "marks", y: ["Noise dB"], by: "Room", mark: "Noise, Atrium", title: "The atrium was the loudest room, at [Noise, Atrium]" }],
    [
      "s1",
      {
        form: "marks",
        y: ["Noise dB"],
        by: "Room",
        mark: "Noise, Cafe corner",
        title: "The main hall measured [Noise, Cafe corner], far over the limit",
      },
    ],
    ["s2", { form: "marks", y: ["Loaf volume (ml)"], by: "Flour", mark: "Loaf volume, Rye", title: "Rye made the biggest loaf, [Loaf volume, Rye]" }],
    [
      "s3",
      {
        form: "marks",
        y: ["Wait before (min)", "Wait after (min)"],
        by: "Clinic",
        mark: "clinics with Wait after below Wait before",
        title: "All seven clinics had shorter waits after the nurse began",
      },
    ],
    [
      "s4",
      {
        form: "time",
        x: "Year",
        y: ["Sightings"],
        mark: "difference: Sightings, 2022 against 2015",
        title: "Sightings fell from [Sightings, 2015] in 2015 to [Sightings, 2022] in 2022",
      },
    ],
    [
      "s6",
      {
        form: "cloud",
        x: "Load (N)",
        y: ["Stretch (mm)"],
        mark: "Stretch for each N",
        title: "The spring stretched [Stretch for each N] for each 10 newtons",
      },
    ],
    [
      "s7",
      {
        form: "cloud",
        x: "Buses an hour",
        y: ["Trips by bus (%)"],
        mark: "Trips by bus, Cressing",
        title: "In Wexley [Trips by bus, Cressing] of trips are by bus",
      },
    ],
    ["s8", { form: "time", x: "Temp °C", y: ["Gas ml"], mark: "Gas, 40 °C", title: "Yeast made most gas at 60 °C, [Gas, 40 °C] in ten minutes" }],
    [
      "w1",
      {
        form: "time",
        table: "T2",
        x: "Month",
        y: ["Value"],
        by: "Station",
        mark: "Value, Harbour, Dec",
        title: "Harbour had the most rain of the three, [Value, Harbour, Dec] in December",
      },
    ],
    [
      "w2",
      {
        form: "time",
        table: "T2",
        x: "Year",
        y: ["Sales"],
        by: "Company",
        mark: "Sales, Brightwell, 2023",
        title: "Brightwell has outsold Aldgrove every year since 2019",
      },
    ],
    [
      "w3",
      {
        form: "time",
        table: "T2",
        x: "Week",
        y: ["Height"],
        by: "Tray",
        mark: "Height, Cupboard, Week 5",
        title: "The cupboard tray ended up the tallest, [Height, Cupboard, Week 5]",
      },
    ],
    [
      "w4",
      {
        form: "time",
        table: "T2",
        x: "Visit",
        y: ["Grip"],
        by: "Patient",
        mark: "difference: mean Grip, Visit 4 against Visit 1",
        title: "Grip fell by [difference: mean Grip, Visit 4 against Visit 1] over the four visits",
      },
    ],
    ["v1", { view: "V1", title: "[share: Agree or strongly agree yes, 7 hours or more] of people who sleep under 7 hours feel rested" }],
    ["v2", { view: "V1", title: "Only [share: Joined a club Yes, Over an hour] of students in halls joined a club" }],
    [
      "g1",
      {
        form: "nothing",
        y: ["Tomatoes per plant"],
        by: "Feed",
        mark: "difference: mean Tomatoes per plant, Compost tea against Seaweed",
        title: "Seaweed grew more tomatoes than compost tea",
      },
    ],
    [
      "s6",
      {
        form: "cloud",
        x: "Load (N)",
        y: ["Stretch (mm)"],
        mark: "Stretch for each N",
        title: "Stretch and load have a correlation of [rank correlation of Stretch]",
      },
    ],
    ["s2", { form: "marks", y: ["Loaf volume (ml)"], by: "Flour", mark: "Loaf volume, Rye", title: "The median loaf was wholemeal" }],
  ];
  for (const [c, q] of WRONG) {
    const o = ask(c, q),
      t = fill(slots(ms.get(c)!, q.title), { facts: ms.get(c)!.facts, stated: [] } as never);
    is(`${c} refused: ${t}`, say(o) !== t && !!o.graph, show(o));
    if (say(o) !== t) {
      const a = again(
        ms.get(c)!,
        { form: "", table: "T1", x: "", y: [], ...q, title: slots(ms.get(c)!, q.title), mark: q.mark ? id(ms.get(c)!, q.mark) : "" },
        o,
      );
      is(`  asked again in ${a?.split(/\s+/).length} words`, !!a && a.split(/\s+/).length <= PLOT_LIMITS.againWords, a ?? "null");
    }
  }
  for (const [c, q] of RIGHT) {
    const o = ask(c, q),
      gone = o.graph ? unseen(o.graph) : [];
    is(`${c} the title's numbers are in the picture`, !gone.length, `${o.graph?.recipe.title}: ${gone.join(" // ")}`);
  }
  for (const [c, q] of RIGHT) {
    const o = ask(c, q),
      m = ms.get(c)!;
    is(
      `${c} nothing to ask again`,
      again(m, { form: "", table: "T1", x: "", y: [], ...q, title: slots(m, q.title), mark: q.mark ? id(m, q.mark) : "" }, o) === null,
      again(m, { form: "", table: "T1", x: "", y: [], ...q, title: slots(m, q.title), mark: q.mark ? id(m, q.mark) : "" }, o) ?? "",
    );
  }

  /* A long form: five answers to join, five ages left as they are, and a share about one of them. */
  {
    const d = dice(7),
      age = ["16 to 24", "25 to 34", "35 to 49", "50 to 64", "65 and over"],
      q = ["Strongly agree", "Agree", "Neither", "Disagree", "Strongly disagree"],
      rows = ["Id,Age group,Region,I trust the news,Minutes a day,Sources used"];
    let yes = 0,
      all = 0;
    for (let i = 0; i < 5000; i++) {
      const a = Math.floor(d() * 5),
        t = Math.min(4, Math.floor(d() * (3 + a * 0.5)));
      if (!a) {
        all++;
        if (t < 2) yes++;
      }
      rows.push(
        [
          i + 1,
          age[a],
          ["North", "South", "East", "West"][Math.floor(d() * 4)],
          q[t],
          Math.round(20 + a * 9 + d() * 60),
          1 + Math.floor(d() * 9),
        ].join(","),
      );
    }
    const share = `${Math.round((100 * yes) / all)}%`,
      enc = (t: string) => new TextEncoder().encode(t),
      u = process.cpuUsage(),
      o = choose(
        settle(
          await readAll([
            { name: "form.csv", bytes: enc(rows.join("\n")) },
            {
              name: "report.md",
              bytes: enc(
                `# Who trusts the news?\n\n## Summary\n\n${share} of people aged 16 to 24 agree or strongly agree that they trust the news.\n\n## Method\n\nAn online form.\n`,
              ),
            },
          ]),
        ),
      ),
      w = process.cpuUsage(u),
      ms5 = (w.user + w.system) / 1000;
    is(
      "5,000 answers: the write-up's own cut is found",
      o.graph?.recipe.form === "shares" && o.graph.recipe.facts.find((f) => f.id === o.graph!.recipe.mark)?.text === share,
      show(o),
    );
    is("5,000 answers take under two seconds of this machine, busy as it is", ms5 < 2000, `${Math.round(ms5)} ms`);
  }

  /* The prompt. */
  is(
    "PICK_RULES is at most 648 words",
    PICK_RULES.split(/\s+/).filter(Boolean).length <= 648,
    String(PICK_RULES.split(/\s+/).filter(Boolean).length),
  );
  for (const [c, m] of ms)
    is(`${c} the card is under its cap`, promptOf(m, "").user.length < PLOT_LIMITS.cardChars + 200, String(promptOf(m, "").user.length));
});
