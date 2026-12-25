import { test } from "@playwright/test";
import { again, choose, readAll, settle, type Settled } from "../lib/graphs";
import { figure } from "../components/graphs/draw/figure";
import { cellNumber } from "../lib/graphs/num";
import { keyIn } from "../lib/graphs/key";
import { RecipeSchema, type Pick } from "../lib/graphs/recipe";
import { captionUnit, unitWords } from "../lib/graphs/units";
import { timesIn } from "../lib/graphs/when";
import { is } from "./graphs";

/** Round four, first half: nothing a student wrote is lost without a word, what one row is, and the graphs that were there and weren't found. Made-up projects, one or more for each rule. */
test("nothing a student wrote is lost without a word, and each page says what one mark is", async () => {
  test.setTimeout(90_000);
  type Ask = Partial<Pick>;
  const P = (q: Ask): Pick => ({
    form: "marks",
    table: "T1",
    x: "",
    y: [],
    by: "",
    mark: "",
    also: [],
    title: "",
    note: "",
    line: "",
    tested: "",
    names: [],
    ...q,
  });
  const load = async (files: Record<string, string>) =>
    settle(await readAll(Object.entries(files).map(([name, s]) => ({ name, bytes: new TextEncoder().encode(s) }))));
  const draw = (m: Settled, q: Ask) => {
    const o = choose(m, P(q)),
      g = o.graph;
    again(m, P(q), o);
    if (g) RecipeSchema.parse(JSON.parse(JSON.stringify(g.recipe)));
    if (!g) return { o, r: undefined, page: "", wide: "", narrow: "", d: undefined };
    const one = (w: number) => figure(g, [w], { id: `t${w}` }).html;
    const wide = one(720),
      narrow = one(340);
    return { o, r: g.recipe, d: g.data, wide, narrow, page: wide.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") };
  };
  const words = (html: string) => [...html.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((q) => q[1]!.replace(/<[^>]+>/g, ""));
  const each = (page: string) => /(\d[\d,]* [^.]*?(?:each)\.)/.exec(page)?.[1] ?? "";
  /** Round 5: a count the page already makes plain isn't printed, so it is read from what a screen reader hears. */
  const heard = (wide: string) => each(/aria-label="([^"]*)"/.exec(wide)?.[1] ?? "");
  const T = (m: Settled, i = 0) => m.tables[i]!;

  /* ---------- a heading one name short ---------- */
  {
    const m = await load({
        "swim.md":
          "# Lengths at the pool\n\nI counted lengths swum in one hour at four sessions.\n\nTable 1. Lengths swum at each session\n               May     June    July\nDawn           310     344     402\nLunchtime      122     131     129\nAfter school   540     571     655\nEvening        268     250     241\n\nThe dawn swimmers went from 310 to 402 lengths.\n",
      }),
      t = T(m);
    is(
      "a heading one short goes over the numbers",
      ["May", "June", "July"].every((n) => t.cols.some((c) => c.name === n)) && t.cols[0]!.raw.join() === "Dawn,Lunchtime,After school,Evening",
      JSON.stringify(t.cols.map((c) => c.name)),
    );
    is("the names column is named from the words over the table", t.cols[0]!.name === "Session", t.cols[0]!.name);
    const q = draw(m, { form: "time", x: "", y: ["May", "June", "July"], title: "The dawn session grew most" });
    is("its page counts sessions", /^4 sessions, one line each/.test(heard(q.wide)), heard(q.wide));
    is(
      "and prints the months",
      ["May", "Jun", "Jul"].every((w) => words(q.wide).some((v) => v.startsWith(w))),
      words(q.wide).join("|"),
    );
  }
  {
    const m = await load({
      "report.md":
        "# Bus stops\n\nTable 1. Mean wait\n          2022   2023\nA         9      6\nB         7      7\nC         12     8\n\nWaits fell.\n",
    });
    is("with nothing to name it by, the names column is plain", /^(Name|Stop)$/i.test(T(m).cols[0]!.name), T(m).cols[0]!.name);
  }
  {
    const m = await load({
      "tyres.csv": ",2023,2024\nFront left,2.1,2.4\nFront right,2.0,2.4\nRear left,1.8,2.3\nRear right,1.9,2.2\n",
      "r.md": "# Tyre pressure\n\nEvery tyre was firmer in 2024.\n",
    });
    is(
      "a CSV with an empty first heading reads the same way",
      T(m).n === 4 && T(m).cols.some((c) => c.name === "2023" && !!c.num),
      JSON.stringify(T(m).cols.map((c) => c.name)),
    );
  }

  /* ---------- losses ---------- */
  is(
    "a bracketed number is below zero where a loss is spoken of",
    cellNumber("(1.3)", false, true)?.v === -1.3 &&
      cellNumber("(£1.3m)", false, true)?.v === -1.3 &&
      cellNumber("£(1.3)", false, true)?.v === -1.3 &&
      cellNumber("-£1.3")?.v === -1.3,
  );
  is("a value and its spread keeps its sign", cellNumber("12.4 (1.3)", false, true)?.v === 12.4);
  {
    const m = await load({
        "books.md":
          "# A term of school plays\n\nWe put on five shows. Two of them made a loss.\n\nTable 1. Profit for each show, £\nShow          Profit\nPanto         420\nMacbeth       (85)\nOliver        310\nOur Town      (140)\nGrease        655\n\nOur Town lost £140 and Macbeth lost £85.\n",
      }),
      t = T(m),
      c = t.cols[1]!;
    is("brackets are losses in a table of money", [...c.num!].join() === "420,-85,310,-140,655", [...(c.num ?? [])].join());
    is("and the caption gives the pounds", c.unit === "£", String(c.unit));
    const q = draw(m, { y: ["Profit"], by: "Show", title: "Two shows lost money" });
    is("the loss is printed with its sign", /[−-]£140/.test(q.page), q.page);
    is("it is drawn from a zero line", /gx-axis/.test(q.wide));
  }
  {
    const m = await load({
      "spread.md":
        "# Grip strength\n\nTable 1. Grip in kg, mean (SD)\nGroup       Grip\nClimbers    52.4 (6.1)\nRowers      49.8 (5.5)\nRunners     38.0 (4.9)\n\nClimbers had the strongest grip, 52.4 kg.\n",
    });
    is("a spread in brackets isn't a loss", [...T(m).cols[1]!.num!].join() === "52.4,49.8,38", [...(T(m).cols[1]!.num ?? [])].join());
  }
  {
    const m = await load({
        "shop.md":
          "# The tuck shop\n\nTable 1. Profit by term, £\nShop       Term 1   Term 2   Term 3\nUpper      120      (35)     90\nLower      60       75       82\nSixth      200      180      (12)\n\nThe upper shop lost £35 in the second term.\n",
      }),
      q = draw(m, { form: "time", y: ["Term 1", "Term 2", "Term 3"], title: "The upper shop lost money in the second term" });
    is("a run that goes below zero draws nothing as a line", /class="[^"]*gx-axis/.test(q.wide), q.o.origin);
    is("and its axis says term", /Term 1/.test(q.page), words(q.wide).join("|"));
  }

  /* ---------- one bad cell ---------- */
  {
    const m = await load({
      "sleep.md":
        "# Sleep on school nights\n\nTable 1. Hours of sleep\nPupil     Week 1   Week 2   Week 3   Week 4\nAda       7.1      7.4      7.9      8.0\nBen       6.2      n/a      6.8      7.1\nCleo      8.0      8.1      8.0      8.3\nDev       5.9      6.4      6.6      6.5\n\nDev slept least, 5.9 hours in the first week.\n",
    });
    const q = draw(m, { form: "time", y: ["Week 1", "Week 2", "Week 3", "Week 4"], title: "Dev slept least" });
    is("a missing cell keeps its row and its column", q.r?.form === "time" && /Ben/.test(q.page), JSON.stringify(q.o.misses));
    is("and the page says so in one line", /Week 2 is missing for one pupil\./.test(q.page), q.page);
    is("the axis prints the weeks", /Week|1\|2\|3\|4/.test(words(q.wide).join("|")), words(q.wide).join("|"));
  }
  {
    const m = await load({
        "rain.csv":
          "Day,Rain (mm)\n2024-03-01,4.1\n2024-03-02,0.0\n2024-03-03,2.2\nsometime,1.0\n2024-03-05,7.5\n2024-03-06,3.0\n2024-03-07,0.4\n2024-03-08,5.1\n2024-03-09,6.0\n2024-03-10,2.4\n",
        "r.md": "# Rain in March\n\nThe wettest day had 7.5 mm.\n",
      }),
      d = T(m).cols[0]!;
    is("one bad date doesn't cost the rest", d.type === "date" && d.gaps === 1, `${d.type} ${d.gaps}`);
    is(
      "and it is told",
      T(m).notes.some((n) => n.includes("sometime")),
      T(m).notes.join(" "),
    );
  }

  /* ---------- times in words ---------- */
  is(
    "quarters, terms, weeks and months without a year are times",
    [
      ["Q1", "Q2", "Q3"],
      ["Term 1", "Term 2", "Term 3"],
      ["Week 4", "Week 8", "Week 12"],
      ["Jan", "Feb", "Mar"],
      ["Baseline", "6 weeks", "6 months"],
    ].every((v) => !!timesIn(v, (c) => !c)),
  );
  is("ordinary words aren't", !timesIn(["Oak", "Ash", "Elm"], (c) => !c) && !timesIn(["Red", "Green", "Blue"], (c) => !c));
  {
    const m = await load({
        "knee.md":
          "# Knee bend after physio\n\nTable 1. Knee bend in degrees\nPatient    Baseline   6 weeks   6 months\nP1         62         88        118\nP2         70         92        121\nP3         55         71        102\n\nEvery patient could bend further at 6 months.\n",
      }),
      q = draw(m, { form: "time", y: ["Baseline", "6 weeks", "6 months"], title: "Every patient could bend further at 6 months" }),
      w = words(q.wide);
    is(
      "the axis prints the student's own words",
      ["Baseline", "6 weeks", "6 months"].every((v) => w.includes(v)),
      w.join("|"),
    );
    const x = (t: string) => Number(new RegExp(`<text[^>]*x="([\\d.]+)"[^>]*>${t}<`).exec(q.wide)?.[1] ?? NaN);
    is(
      "six weeks stands nearer the start than six months",
      x("6 weeks") > x("Baseline") && x("6 weeks") - x("Baseline") < x("6 months") - x("6 weeks"),
      `${x("Baseline")} ${x("6 weeks")} ${x("6 months")}`,
    );
  }
  {
    const m = await load({
        "visits.csv": "Quarter,Visitors\nQ1,310\nQ2,480\nQ3,655\nQ4,290\n",
        "r.md": "# Visitors to a small museum\n\nThe museum had 655 visitors in the third quarter.\n",
      }),
      q = draw(m, { form: "time", x: "Quarter", y: ["Visitors"], title: "The museum was busiest in the third quarter" }),
      w = words(q.wide);
    is(
      "a column of quarters is an axis of quarters",
      q.r?.form === "time" && ["Q1", "Q2", "Q3", "Q4"].every((v) => w.includes(v)),
      `${q.r?.form} ${w.join("|")}`,
    );
  }

  /* ---------- what one row is ---------- */
  {
    const rows = [5, 10, 20].flatMap((d, k) => [1, 2, 3, 4, 5, 6].map((i) => `${d},${i},${(12 + k * 7 + ((i * 5) % 4) / 2).toFixed(1)}`));
    const m = await load({
        "seeds.csv": `Depth (mm),Tray,Height (cm)\n${rows.join("\n")}\n`,
        "r.md":
          "# How deep to sow\n\nI sowed beans at three depths, six trays at each depth, and measured them after three weeks.\n\nBeans sown 20 mm deep grew tallest.\n",
      }),
      q = draw(m, {
        form: "cloud",
        x: "Depth (mm)",
        y: ["Height (cm)"],
        title: "Deeper beans grew taller",
        names: ["Depth, mm", "Height, cm", "depth"],
      });
    is("a column whose values repeat isn't what a row is", /(?:^| )18 trays, one dot each\.$/.test(each(q.page)), each(q.page));
  }
  {
    const rows = Array.from({ length: 16 }, (_, i) => `${["Glue", "Tape"][i % 2]},${(3 + (i % 5) * 0.4 + (i % 2)).toFixed(1)}`);
    const m = await load({ "hold.csv": `Fix,Load (kg)\n${rows.join("\n")}\n`, "r.md": "# Glue or tape\n\nTape held more than glue on average.\n" }),
      q = draw(m, { form: "spreads", y: ["Load (kg)"], by: "Fix", title: "Tape held more than glue", names: ["Load, kg", "Fix", "fix"] });
    is("with no word to go by, rows are readings", /^16 readings/.test(each(q.page)), each(q.page));
  }
  {
    const m = await load({
        "teams.md":
          "# Revision clubs\n\nFifty-four pupils joined one of three clubs: 54 pupils in all.\n\nTable 1. Average gain in marks\nClub       Pupils   Gain\nMaths      21       6.2\nFrench     15       4.1\nHistory    18       5.0\n\nThe maths club gained most, 6.2 marks.\n",
      }),
      q = draw(m, { y: ["Gain"], by: "Club", title: "The maths club gained most" });
    is("a table of groups is counted in groups and says what is in them", /54 pupils in 3 clubs/.test(q.page), each(q.page));
  }

  /* ---------- keys ---------- */
  is(
    "keys are read however they are written",
    [
      "fed (1=hay 2=straw)",
      "fed (1 = hay, 2 = straw)",
      "In the sheet 1 means hay and 2 means straw.",
      "hay = 1, straw = 2",
      "fed: 1: hay; 2: straw",
    ].every((s) => {
      const k = keyIn(s);
      return k?.to.get("1")?.toLowerCase() === "hay" && k.to.get("2")?.toLowerCase() === "straw";
    }),
    ["fed (1=hay 2=straw)", "fed (1 = hay, 2 = straw)", "In the sheet 1 means hay and 2 means straw.", "hay = 1, straw = 2", "fed: 1: hay; 2: straw"]
      .map((s) => JSON.stringify([...(keyIn(s)?.to ?? [])]))
      .join(" "),
  );
  const eggs = (head: string, code: (i: number) => string) =>
    `Hen,${head},Eggs\n${Array.from({ length: 20 }, (_, i) => `${i + 1},${code(i)},${18 + (i % 2) * 5 + ((i * 3) % 7)}`).join("\n")}\n`;
  {
    const m = await load({
        "hens.csv": eggs('"range (0 = no, 1 = yes)"', (i) => String(i % 2)),
        "r.md": "# Do free hens lay more?\n\nI counted eggs from 20 hens over a month.\n\nHens with a range laid more eggs.\n",
      }),
      c = T(m).cols[1]!;
    is("a key of yes and no in the heading is printed", c.levels?.join() === "No,Yes" && !/=/.test(c.say ?? ""), `${c.levels} ${c.say}`);
    const q = draw(m, { form: "spreads", y: ["Eggs"], by: "range (0 = no, 1 = yes)", title: "Hens with a range laid more eggs" });
    is("no code reaches the page", !/=|range 1|range 0/i.test(q.page.replace(/How the data was read.*/, "")), q.page);
  }
  {
    const m = await load({
      "hens.csv": eggs("pen", (i) => String(1 + (i % 2))),
      "r.md":
        "# Do free hens lay more?\n\nI counted eggs from 20 hens over a month. For pen, 1 means barn and 2 means orchard.\n\nOrchard hens laid more eggs.\n",
    });
    is("a key in a sentence is read", T(m).cols[1]!.levels?.join() === "Barn,Orchard", String(T(m).cols[1]!.levels));
    const n = await load({ "hens.csv": eggs("M/F", (i) => "MF"[i % 2]!), "r.md": "# Do free birds eat more?\n\nI weighed what 20 birds ate.\n" });
    is("M/F is male and female", [...(T(n).cols[1]!.levels ?? [])].sort().join() === "Female,Male", String(T(n).cols[1]!.levels));
    const s = await load({
      "hens.csv": eggs("pen", (i) => String(1 + (i % 2))),
      "r.md": "# Do free hens lay more?\n\nI counted eggs from 20 hens over a month.\n",
    });
    is("without a key the codes stay as they are", !/[a-z]/i.test((T(s).cols[1]!.levels ?? []).join("")));
  }

  /* ---------- units ---------- */
  is(
    "a caption's unit is found",
    captionUnit("Table 2. Milk poured away, % of milk delivered").unit === "%" &&
      captionUnit("Table 1. Takings by day, £000").unit === "£k" &&
      captionUnit("Table 3. Plank length (mm)").unit === "mm" &&
      captionUnit("Table 1. The five plays").unit === undefined,
    [unitWords("£000"), captionUnit("Table 3. Plank length (mm)").unit].join(),
  );
  {
    const m = await load({
        "milk.md":
          "# Milk poured away\n\nSummary. We poured away less milk: 8.4% in January and 3.1% in April. In money that is 3.1p of each £1.\n\nTable 1. Milk poured away, % of milk delivered\nMonth      Nursery   Juniors\nJanuary    8.4       4.0\nFebruary   6.9       4.2\nMarch      5.0       3.9\nApril      3.1       3.8\n\nThe nursery fell from 8.4% to 3.1%.\n",
      }),
      q = draw(m, { form: "time", x: "Month", y: ["Nursery", "Juniors"], title: "The nursery poured away less milk" });
    is("the unit over the table wins over one in a sentence", T(m).cols[1]!.unit === "%" && !/3\.1p/.test(q.page), String(T(m).cols[1]!.unit));
  }
  {
    const m = await load({
      "jars.csv": "Jar,Mass\nA,212\nB,340\nC,188\nD,275\n",
      "r.md": "# Jam jars\n\nJar B held most jam, 340 g. A spoon weighs 212 mg.\n",
    });
    is("a sentence gives the unit when it has the same number for the same thing", T(m).cols[1]!.unit === "g", String(T(m).cols[1]!.unit));
  }

  /* ---------- before and after ---------- */
  for (const [a, b] of [
    ["Before", "After"],
    ["2023", "2024"],
    ["First design", "Final design"],
    ["Pre", "Post"],
  ] as const) {
    const m = await load({
        "lunch.csv": `Table,${a},${b}\nWindow,14,9\nDoor,18,11\nCorner,12,10\nWall,21,13\nServing hatch,16,12\n`,
        "r.md": "# Queueing for lunch\n\nI timed five tables. Every table waited less time.\n",
      }),
      q = draw(m, { y: [a, b], title: "Every table waited less" });
    is(
      `${a} and ${b} are a line for each row`,
      q.r?.small === "pair" && /^5 tables, one line each/.test(heard(q.wide)),
      `${q.r?.form}/${q.r?.small} ${heard(q.wide)} ${JSON.stringify(q.o.misses)}`,
    );
  }
  {
    const rows = ["Library", "Canteen", "Gym"].flatMap((r, i) => ["9 am", "1 pm", "4 pm"].map((h, k) => `${r},${h},${16 + i + k},${19 + i * 2 + k}`)),
      m = await load({
        "warm.csv": `Room,Time,Before,After\n${rows.join("\n")}\n`,
        "r.md":
          "# Did the new boiler help?\n\nFigures are in °C. I took each room at three times of day.\n\nThe gym warmed from 19 °C to 24 °C on average.\n",
      }),
      q = draw(m, { y: ["Before", "After"], title: "The gym warmed most" });
    is(
      "several rows a place become the average the write-up quotes",
      q.r?.small === "pair" && /^3 rooms averaged over 3 times/.test(each(q.page)),
      each(q.page) + JSON.stringify(q.o.misses),
    );
    is("one line a place", (q.d?.rows ?? 0) === 3);
  }
  {
    const rows = ["Library", "Canteen", "Gym"].flatMap((r, i) =>
        ["morning", "midday", "evening"].map((h, k) => `${r},${h},${16 + i + k * 3},${19 + i * 2 + k * 4}`),
      ),
      m = await load({
        "warm.csv": `Room,Slot,Before,After\n${rows.join("\n")}\n`,
        "r.md": "# Did the new boiler help?\n\nFigures are in °C.\n\nIn the evening slot the gym went from 24 °C to 31 °C.\n",
      }),
      q = draw(m, { y: ["Before", "After"], title: "The gym warmed most" });
    is("or the one part of the day it quotes", /in the evening slot/.test(q.page), each(q.page));
    is("with those numbers", /24 °C/.test(q.page) && /31 °C/.test(q.page));
  }

  /* ---------- one row a thing, and a column split by itself ---------- */
  {
    const m = await load({
        "bridges.csv": "Bridge,Sag (mm)\nTruss,2.1\nArch,1.4\nBeam,9.8\nRope,14.2\nCantilever,6.0\n",
        "r.md":
          "# Which model bridge sags least?\n\nA bridge passes when it sags less than 10 mm.\n\nOnly the rope bridge sagged more than the limit of 10 mm.\n",
      }),
      q = draw(m, { form: "spreads", y: ["Sag (mm)"], by: "Bridge", title: "Only the rope bridge sagged past the limit", line: "The limit" });
    is("one row a thing is the form for names", q.r?.form === "marks" && q.r.small === "names", `${q.r?.form}/${q.r?.small}`);
    is("with its limit", /limit/i.test(words(q.wide).join(" ")), words(q.wide).join("|"));
    for (const [n, html] of [
      ["720", q.wide],
      ["340", q.narrow],
    ] as const) {
      const line = /gx-guide[^>]*d="M([\d.]+)|d="M([\d.]+)[^"]*"[^>]*gx-guide/.exec(html),
        x = Number(line?.[1] ?? line?.[2]),
        hit = [...html.matchAll(/<text([^>]*)>([\s\S]*?)<\/text>/g)]
          .filter((t) => /mm/.test(t[2]!) && /\d/.test(t[2]!) && !/limit/i.test(t[2]!))
          .filter((t) => {
            const a = Number(/ x="([\d.]+)"/.exec(t[1]!)?.[1]),
              z = Number(/font-size="([\d.]+)"/.exec(t[1]!)?.[1] ?? 14),
              w = t[2]!.replace(/<[^>]+>/g, "").length * z * 0.45,
              e = /text-anchor="end"/.test(t[1]!);
            return e ? a > x && a - w < x : a < x && a + w > x;
          });
      is(`no number lies across the limit at ${n}`, Number.isFinite(x) && !hit.length, `${x} ${hit.map((t) => t[2]).join()}`);
    }
  }
  {
    const rows = Array.from({ length: 30 }, (_, i) => `${i + 1},${["Oak", "Beech"][i % 2]},${i < 18 ? "Sprouted" : i < 26 ? "Rotted" : "Eaten"}`),
      m = await load({
        "acorns.csv": `Pot,Tree,Fate\n${rows.join("\n")}\n`,
        "r.md": "# What happened to the seeds\n\nI planted 30 seeds. 18 of 30 sprouted, 8 rotted and mice ate the rest.\n",
      }),
      q = draw(m, { form: "shares", y: ["Fate"], by: "Fate", title: "Most seeds sprouted" });
    is(
      "a column split by itself is counted",
      q.r?.form === "marks" && /Sprouted 18/.test(q.page) && /Eaten 4/.test(q.page),
      `${q.r?.form} ${q.page}`,
    );
    is("and the count is of seeds", /30 seeds in 3 groups/.test(q.page), each(q.page));
  }

  /* ---------- one panel, not two ---------- */
  {
    const rows = Array.from(
        { length: 40 },
        (_, i) => `${i + 1},${["Bus", "Bike"][i % 2]},${["Late", "On time"][i % 5 === 0 || i % 4 === 1 ? 0 : 1]},${10 + (i % 7) + (i % 2) * 4}`,
      ),
      m = await load({
        "trips.csv": `Trip,Way,Arrived,Minutes\n${rows.join("\n")}\n`,
        "r.md": "# Bus or bike\n\nI made 40 trips. The bike took longer on average.\n",
      }),
      ids = m.facts
        .filter((f) => f.cols.includes("Arrived") && f.cols.includes("Way"))
        .slice(0, 4)
        .map((f) => f.id),
      q = draw(m, { form: "spreads", y: ["Minutes"], by: "Way", title: "The bike took longer", also: ids.flatMap((z) => z ?? []) });
    is("the same rows make one small panel", ids.length > 1 && (q.r?.minis.length ?? 9) <= 1, `${ids.length} asked, ${q.r?.minis.length} drawn`);
  }
  /* ---------- found by trying the edges of the rules ---------- */
  {
    const m = await load({
        "fair.csv": `Quarter,Stand,Sales (£)\n${["Q1", "Q2", "Q3", "Q4"]
          .flatMap((q, i) =>
            ["Cakes", "Tea", "Books"].map(
              (s, k) =>
                `${q},${s},${
                  [
                    [120, 140, 160, 210],
                    [80, 85, 70, 95],
                    [60, 40, 35, 20],
                  ][k]![i]
                }`,
            ),
          )
          .join("\n")}\n`,
        "r.md": "# The church fair stands\n\nCakes rose from £120 to £210. Books fell to £20.\n",
      }),
      q = draw(m, { form: "time", x: "Quarter", y: ["Sales (£)"], by: "Stand", title: "Cakes sold most" });
    is(
      "a list with a row for each stand and quarter is a line for each stand",
      q.r?.small === "run" && /^3 stands, one line each/.test(heard(q.wide)),
      `${q.r?.form} ${heard(q.wide)}`,
    );
  }
  {
    const m = await load({
        "read.md":
          "# Reading at home\n\nTable 1. Minutes read each night\nClass    Autumn   Spring   Summer\n3A       12       15       19\n3B       -        11       14\n3C       9        -        13\n3D       -        -        -\n3E       14       16       22\n\n3E read most, 22 minutes a night by summer.\n",
      }),
      q = draw(m, { form: "time", y: ["Autumn", "Spring", "Summer"], title: "3E read most by summer" });
    is("a row with nothing in it isn't counted, and is named", /^4 classes/.test(each(q.page)) && /3D is missing/.test(q.page), q.page);
    is("each hole is told", /Autumn is missing for one class\. Spring is missing for one class\./.test(q.page), q.page);
  }
  {
    const m = await load({
        "bikes.csv": "Month,Hires\nJan,40\nFeb,52\nMar,\nApr,88\nMay,120\nJun,131\n",
        "r.md": "# Bike hires\n\nHires rose from 40 in January to 131 in June.\n",
      }),
      q = draw(m, { form: "time", x: "Month", y: ["Hires"], title: "Hires rose to 131 by June" }),
      at = (t: string) => Number(new RegExp(`<text[^>]*x="([\\d.]+)"[^>]*>${t}<`).exec(q.wide)?.[1] ?? NaN);
    is("a month with no number is told", /Hires is missing for Mar/.test(q.page), q.page);
    is("and leaves its place on the axis", at("Apr") - at("Feb") > 1.8 * (at("Feb") - at("Jan")), `${at("Jan")} ${at("Feb")} ${at("Apr")}`);
  }
  {
    const m = await load({
        "clubs.csv": 'Club,Before,After\nChess,(40),25\nDrama,"£(120)",-30\nChoir,60,95\nFilm,-£15,45\n',
        "r.md": "# Did a fee help?\n\nEach club's balance in pounds. Two clubs made a loss before.\n\nDrama still runs at a loss of £30.\n",
      }),
      q = draw(m, { y: ["Before", "After"], title: "Drama still runs at a loss" });
    is("losses written four ways are one column of pounds", /Chess −£40 £25 Drama −£120 −£30 Choir £60 £95 Film −£15 £45/.test(q.page), q.page);
  }
  {
    const m = await load({
        "ph.csv": `Tank,Day,Start,End\n${["A", "B", "C", "D"].flatMap((t, i) => [1, 2, 3].map((d) => `${t},${d},${(6 + i * 0.2 + d * 0.1).toFixed(1)},${(7 + i * 0.1 + d * 0.1).toFixed(1)}`)).join("\n")}\n`,
        "r.md": "# pH in the fish tanks\n\nEvery tank became less acid.\n",
      }),
      q = draw(m, { y: ["Start", "End"], title: "Every tank became less acid" });
    is("start and end are a before and an after", /^4 tanks averaged over 3 days, one line each/.test(each(q.page)), each(q.page));
    is("an average keeps the places the file has when it needs no more", /A 6\.2 7\.2/.test(q.page), q.page);
  }
  {
    const rows = Array.from({ length: 36 }, (_, i) => `${i + 1},${["Day", "Night"][i % 2]},${["Solved", "Passed on", "Dropped"][i % 3]}`),
      m = await load({ "calls.csv": `Call,Desk,Result\n${rows.join("\n")}\n`, "r.md": "# A helpdesk\n\nOf 36 calls, 12 were solved.\n" }),
      q = draw(m, { form: "shares", x: "Result", y: ["Result"], title: "Only 12 calls were solved" });
    is("a count is drawn from nought", !/starts/.test(q.page) && /gx-axis/.test(q.wide), q.page);
    is(
      "and the answer the title names is the one marked",
      q.r?.facts.find((f) => f.id === q.r!.mark)?.where?.includes("Solved") ?? false,
      JSON.stringify(q.r?.facts.map((f) => [f.id, f.where])),
    );
    const made = T(m).cols.find((c) => c.tests?.on === "Result");
    if (made) {
      const z = draw(m, { form: "shares", x: "Result", y: [made.name], title: "Only 12 calls were solved" });
      is("so is a yes or no made from the same column", z.r?.form === "marks" && /Solved 12/.test(z.page), `${z.r?.form} ${z.page}`);
    } else is("so is a yes or no made from the same column", false, "no such column");
  }
  {
    const rows = Array.from({ length: 40 }, (_, i) => `${i + 1},${["Bus", "Bike"][i % 2]},${10 + (i % 7) + (i % 2) * 4},${3 + (i % 5)}`),
      m = await load({
        "trips.csv": `Trip,Way,Minutes,Hills\n${rows.join("\n")}\n`,
        "r.md": "# Bus or bike\n\nI made 40 trips. The bike took longer on average.\n",
      }),
      of = (w: boolean) => m.facts.find((f) => f.cols[0] === "Hills" && f.kind === "mean" && f.cols.length === (w ? 2 : 1))?.id,
      ids = [of(false), of(true)].filter(Boolean);
    const q = draw(m, { form: "marks", y: ["Minutes"], by: "Way", title: "The bike took longer", also: ids.flatMap((z) => z ?? []) });
    is("rows drawn in their groups aren't drawn again without them", (q.r?.minis.length ?? 9) <= 1, `${ids} ${JSON.stringify(q.r?.minis)}`);
  }
});
