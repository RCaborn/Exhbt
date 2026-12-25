import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { type Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { type Drawn } from "../lib/graphs/plan";
import { forReaders } from "../lib/graphs/luck";
import { luckAgain } from "../lib/graphs/luck-again";
import { saysOf } from "../lib/graphs/luck-says";
import { testsIn } from "../lib/graphs/luck-tests";
import { editedAgain } from "../lib/graphs/recount";
import { is } from "./graphs";
import "../lib/graphs/forms/all";

/**
 * When "Could it be luck?" may be asked. Four made-up files for each way of dealing are offered it, and then the same files with one thing wrong at a time are not. The words
 * are held to their rules on every one of them.
 */
test("When 'Could it be luck?' may be asked", async () => {
  test.setTimeout(120_000);
  /* ---------------- made-up readings, the same on every run ---------------- */
  let seed = 1;
  const next = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    bell = () => Array.from({ length: 12 }, next).reduce((a, b) => a + b, 0) - 6,
    near = (mid: number, wide: number, dp = 0) => (mid + wide * bell()).toFixed(dp),
    middle = (l: number[]) => {
      const s = [...l].sort((a, b) => a - b),
        h = s.length >> 1;
      return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
    },
    range = (n: number) => Array.from({ length: n }, (_, i) => i);

  type File = { head: string[]; rows: string[][] };
  type Ask = {
    file?: File;
    text: string;
    kind: string;
    title: string;
    measure: string;
    across?: string[];
    rows?: { name: string; values: string[] }[];
    strong?: string[];
    row: [string, string];
    tested?: string;
    of2?: { x: string; y: string };
  };
  const asked = async (o: Ask): Promise<Drawn> => {
      const enc = new TextEncoder(),
        { paper } = await planOf([
          ...(o.file ? [{ name: "readings.csv", bytes: enc.encode([o.file.head, ...o.file.rows].map((r) => r.join(",")).join("\n")) }] : []),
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
        tested: o.tested ?? "",
        strong: o.strong ?? [],
        title: o.title,
        file: o.of2 ? { table: "T1", form: "cloud", x: o.of2.x, y: [o.of2.y], by: "" } : { table: "", form: "", x: "", y: [], by: "" },
      } as Parameters<typeof graphOf>[2]);
    },
    shown = (d: Drawn): Checked | undefined => (d.show === "none" ? undefined : d[d.show]);

  /* ---------------- the words ---------------- */
  const NEVER =
    /\bp\s?[=<>]|\bp-value|\bsignifican|\bprov(?:e|es|ed|en)\b|\bstatistical|\breal effect\b|\bnull\b|\bpermut|\brandomi[sz]|\bhypothes|\u2014|\bnot luck\b|\bisn\u2019t luck\b/i;
  function wordsOf(name: string, g: Checked) {
    const s = saysOf(g);
    is(`${name}: it has its words`, !!s);
    if (!s) return;
    const all = [s.ask, s.found, s.scale, ...(s.sides ?? []), s.press(0), s.press(5), s.real];
    is(`${name}: at most 45 words to say what is done`, s.ask.split(/\s+/).length <= 45, s.ask);
    is(`${name}: none of the words it may never use`, !all.some((t) => NEVER.test(t)), ...all.filter((t) => NEVER.test(t)));
    is(`${name}: no hole where a name should be`, !all.some((t) => /undefined|NaN|null|\s{2}|\s[,.]|\{|\}/.test(t)), ...all);
    is(`${name}: a press says its deal`, /^Deal 1: \u2212?\u00a3?\d/.test(s.press(0)), s.press(0));
    is(`${name}: the count is in what came of it`, /\d|^None/.test(s.found), s.found);
    is(`${name}: switched off only where luck could do it`, !!g.recipe.luck!.shown === !/so luck alone could do this/.test(s.found), s.found);
  }
  /** Every made-up file that is offered it, by name: the refusals below start from one of these. */
  const yes = async (name: string, way: string, o: Ask, on = true): Promise<Checked | undefined> => {
    const d = await asked(o),
      g = shown(d);
    is(
      `${name}: offered, by ${way}`,
      g?.recipe.luck?.way === way,
      `${g?.recipe.form}/${g?.recipe.small} ${g && fill(g.recipe.title, g.recipe)}`,
      d.luck ?? "nothing told",
      JSON.stringify(g?.recipe.luck),
    );

    if (!g?.recipe.luck) return g;
    is(
      `${name}: ${on ? "on" : "off, and the student is told"}`,
      g.recipe.luck.shown === on && !!d.luck === !on,
      JSON.stringify(g.recipe.luck),
      d.luck,
    );

    wordsOf(name, g);
    return g;
  };
  let refused = 0;
  /** Not offered; `why` is a word of the sentence the student is told, or "" where nothing is told since nobody would look for it. */
  const no = async (name: string, o: Ask, why: RegExp | "") => {
    refused++;
    const d = await asked(o),
      g = shown(d);
    is(
      `not where ${name}`,
      !!g && [d.every, d.plain].every((q) => !q?.recipe.luck || fill(q.recipe.title, q.recipe) !== fill(g.recipe.title, g.recipe)) && !g.recipe.luck,
      g ? JSON.stringify([d.every, d.plain].map((q) => q && [fill(q.recipe.title, q.recipe), q.recipe.luck])) : "nothing was drawn",
    );
    is(`not where ${name}: ${why ? "the student is told why" : "nothing is said"}`, why ? why.test(d.luck ?? "") : !d.luck, d.luck ?? "nothing told");
    if (d.luck) is(`not where ${name}: in one or two plain sentences`, d.luck.split(/\s+/).length <= 60 && !/\u2014|undefined/.test(d.luck), d.luck);
  };

  const table = (head: string[], rows: { name: string; values: string[] }[]) =>
    [head, head.map(() => "---"), ...rows.map((r) => [r.name, ...r.values])].map((r) => `| ${r.join(" | ")} |`).join("\n");

  /* ---------------- the first way: two groups ---------------- */
  const groups = (o: {
      heads: [string, string, string];
      a: string;
      b: string;
      at: [number, number];
      wide: number;
      dp?: number;
      n?: [number, number];
      id: (k: number) => string;
    }) => {
      const [n1, n2] = o.n ?? [14, 14],
        rows = [...range(n1).map(() => [o.a, near(o.at[0], o.wide, o.dp)]), ...range(n2).map(() => [o.b, near(o.at[1], o.wide, o.dp)])];
      // In no order of theirs: one group done before the other is a rule of its own.
      rows.sort(() => next() - 0.5);
      const mid = (g: string) => middle(rows.filter((r) => r[0] === g).map((r) => Number(r[1]))).toFixed((o.dp ?? 0) + 1);
      return { file: { head: o.heads, rows: rows.map((r, i) => [o.id(i + 1), ...r]) }, mids: [mid(o.a), mid(o.b)] as [string, string] };
    },
    loaves = groups({ heads: ["Loaf", "Tin", "Height (mm)"], a: "Oiled tin", b: "Lined tin", at: [71, 83], wide: 6, id: (k) => `L${k}` }),
    loaf = (more = "", f: File = loaves.file, o: Partial<Ask> = {}): Ask => ({
      file: f,
      text: `# Do lined tins help a loaf to rise?\n\n## Method\n\nI baked 28 loaves from one recipe and drew lots for which tin each went in. Each loaf was cut in half once it was cold and its height was read off a ruler. ${more}\n\n## Results\n\nThe median height was ${loaves.mids[0]} mm in the oiled tins and ${loaves.mids[1]} mm in the lined tins.\n`,
      kind: "dots",
      title: "Loaves rose higher in lined tins",
      measure: "Median height, mm",
      rows: [
        { name: "Oiled tin", values: [loaves.mids[0]] },
        { name: "Lined tin", values: [loaves.mids[1]] },
      ],
      row: ["loaf", "loaves"],
      ...o,
    });
  const loafed = await yes("loaves in two tins", "labels", loaf());
  {
    const f = groups({
      heads: ["Kettle", "Lid", "Seconds to boil"],
      a: "Lid off",
      b: "Lid on",
      at: [240, 205],
      wide: 9,
      id: (k) => `K${k}`,
      n: [6, 6],
    });
    await yes("kettles, every deal in turn", "labels", {
      file: f.file,
      text: `# Lids\n\nTwelve kettles of one make were filled to the same line. Lots were drawn for which had their lids on.\n\n## Results\n\n${table(
        ["Lid", "Median, s"],
        [
          { name: "Lid off", values: [f.mids[0]] },
          { name: "Lid on", values: [f.mids[1]] },
        ],
      )}\n`,
      kind: "dots",
      title: "Kettles boiled sooner with the lid on",
      measure: "Median time to boil, s",
      rows: [
        { name: "Lid off", values: [f.mids[0]] },
        { name: "Lid on", values: [f.mids[1]] },
      ],
      row: ["kettle", "kettles"],
    });
  }
  {
    const f = groups({
      heads: ["Caller", "Music", "Time held (s)"],
      a: "Piano",
      b: "Drums",
      at: [150, 157],
      wide: 50,
      id: (k) => `C${k}`,
      n: [22, 25],
    });
    await yes(
      "callers on hold, where luck could do it",
      "labels",
      {
        file: f.file,
        text: `# On hold\n\n47 callers were put on hold and heard piano or drums, by the toss of a coin.\n\n## Results\n\n${table(
          ["Music", "Median, s"],
          [
            { name: "Piano", values: [f.mids[0]] },
            { name: "Drums", values: [f.mids[1]] },
          ],
        )}\n`,
        kind: "dots",
        title:
          Number(f.mids[0]) > Number(f.mids[1]) ? "Callers held on longer to piano than to drums" : "Callers held on longer to drums than to piano",
        measure: "Median time held, s",
        rows: [
          { name: "Piano", values: [f.mids[0]] },
          { name: "Drums", values: [f.mids[1]] },
        ],
        row: ["caller", "callers"],
      },
      false,
    );
  }

  /* ---------------- the second: the same things measured twice ---------------- */
  const twice = (n: number, was: number, by: number, wide: number, name: (k: number) => string, dp = 0) =>
      range(n).map((k) => {
        const a = Number(near(was, wide * 3, dp));
        return { name: name(k + 1), values: [a.toFixed(dp), (a + Number(near(by, wide, dp))).toFixed(dp)] };
      }),
    typists = twice(14, 61, 7, 4, (k) => `T${String(k).padStart(2, "0")}`),
    typing = (more = "", rows = typists, o: Partial<Ask> = {}): Ask => ({
      text: `# Two keyboards\n\n## Method\n\n14 typists copied one page on a flat keyboard and one on a split keyboard, in an order drawn by lot. ${more}\n\n## Results\n\n${table(["Typist", "Flat", "Split"], rows)}\n`,
      kind: "pairs",
      title: "Typists were faster on the split keyboard",
      measure: "Speed, words per minute",
      across: ["Flat", "Split"],
      rows,
      row: ["typist", "typists"],
      ...o,
    });
  await yes("typists on two keyboards", "signs", typing());
  const lamps = twice(11, 34, -8, 2.5, (k) => `Lamp ${k}`, 1),
    lamp = (rows = lamps): Ask => ({
      text: `# Lamps\n\n${rows.length} lamps were run with their shade on and with it off.\n\n${table(["Lamp", "Shade off", "Shade on"], rows)}\n`,
      kind: "pairs",
      title: "Lamps gave less light with the shade on",
      measure: "Light on the desk, lux",
      across: ["Shade off", "Shade on"],
      rows,
      row: ["lamp", "lamps"],
    });
  await yes("eleven lamps", "signs", lamp());
  {
    const rows = twice(12, 52, 1.2, 6, (k) => `Singer ${k}`);
    const up = middle(rows.map((r) => Number(r.values[1]) - Number(r.values[0]))) > 0;
    await yes(
      "singers, where luck could do it",
      "signs",
      {
        text: `# Warm-ups\n\n12 singers held one note cold and one note after warming up.\n\n${table(["Singer", "Cold", "Warm"], rows)}\n`,
        kind: "pairs",
        title: `Singers held a note ${up ? "longer" : "shorter"} once warm`.replace("once", "when"),
        measure: "Longest note, s",
        across: ["Cold", "Warm"],
        rows,
        row: ["singer", "singers"],
      },
      false,
    );
  }

  /* ---------------- the third: two measures of each thing ---------------- */
  const linked = (n: number, slope: number, wide: number) =>
      range(n).map((k) => {
        const x = 20 + 60 * next();
        return [`W${k + 1}`, x.toFixed(0), (30 + slope * x + wide * bell()).toFixed(0)];
      }),
    wicks = linked(26, 0.9, 9),
    wick = (more = "", f: File = { head: ["Candle", "Wax (g)", "Burn time (min)"], rows: wicks }, o: Partial<Ask> = {}): Ask => ({
      file: f,
      text: `# Candles\n\n## Method\n\nI weighed ${f.rows.length} candles and let every one of them burn out. ${more}\n\n## Results\n\nThe heavier the candle, the longer it burned.\n`,
      kind: "cloud",
      title: "Heavier candles burned for longer",
      measure: "Minutes burned against wax, g",
      across: ["Wax, g", "Burn time, min"],
      row: ["candle", "candles"],
      of2: { x: f.head[1]!, y: f.head[2]! },
      ...o,
    });
  await yes("candles, weighed and burned", "partners", wick());
  {
    const rows = linked(40, -0.35, 11).map((r, k) => [`Shop ${k + 1}`, r[1]!, String(60 + Number(r[2]))]);
    await yes(
      "shops, rent and hours",
      "partners",
      wick(
        "",
        { head: ["Shop", "Rent (£ per m)", "Hours open"], rows },
        {
          text: "# Shops\n\nI rang 40 shops on one road and asked their rent and their hours.\n\nShops with higher rents were open for fewer hours, r = -0.4.\n",
          title: "Shops with higher rents were open for less time",
          measure: "Hours open against rent",
          across: ["Rent, £ per m", "Hours open"],
          row: ["shop", "shops"],
        },
      ),
    );
  }
  {
    const rows = linked(12, 0.4, 19);
    await yes("a link that luck could make", "partners", wick("", { head: ["Candle", "Wax (g)", "Burn time (min)"], rows }), false);
  }

  /* ---------------- the fourth: yes or no in two groups ---------------- */
  const letters = (
      a: [number, number],
      b: [number, number],
      heads: [string, string, string] = ["Letter", "Envelope", "Came back"],
      names: [string, string] = ["Stamped", "Franked"],
    ) => {
      const rows = [
        ...range(a[1]).map((k) => [names[0], k < a[0] ? "Yes" : "No"]),
        ...range(b[1]).map((k) => [names[1], k < b[0] ? "Yes" : "No"]),
      ].sort(() => next() - 0.5);
      return { head: heads as string[], rows: rows.map((r, i) => [`N${i + 1}`, ...r]) };
    },
    post = (more = "", f: File = letters([31, 60], [15, 58]), o: Partial<Ask> = {}): Ask => ({
      file: f,
      text: `# Stamps\n\n## Method\n\nI sent 118 letters with a card to post back, and drew lots for a stamp or a franked envelope. ${more}\n\n## Results\n\nOf the 60 stamped letters 31 came back, and of the 58 franked letters 15 did.\n`,
      kind: "shares",
      title: "Stamped letters came back more often than franked ones",
      measure: "Letters that came back, out of letters sent",
      across: ["Came back", "Sent"],
      rows: [
        { name: "Stamped", values: ["31", "60"] },
        { name: "Franked", values: ["15", "58"] },
      ],
      row: ["envelope", "envelopes"],
      ...o,
    });
  await yes("letters that came back", "shares", post());
  {
    const f = letters([22, 25], [16, 30], ["Seed", "Soil", "Sprouted"], ["Damp soil", "Dry soil"]);
    await yes("seeds that sprouted", "shares", {
      file: f,
      text: "# Seeds\n\n55 seeds went one to a cup. In damp soil 22 of 25 sprouted, and in dry soil 16 of 30.\n",
      kind: "shares",
      title: "Seeds sprouted more often in damp soil than in dry soil",
      measure: "Seeds that sprouted, out of seeds sown",
      across: ["Sprouted", "Sown"],
      rows: [
        { name: "Damp soil", values: ["22", "25"] },
        { name: "Dry soil", values: ["16", "30"] },
      ],
      row: ["soil", "soils"],
    });
  }
  await yes(
    "a gap between shares that luck could make",
    "shares",
    post("", letters([24, 60], [19, 58]), {
      text: "# Stamps\n\nI sent 118 letters and drew lots for a stamp or a franked envelope. Of the 60 stamped letters 24 came back, and of the 58 franked letters 19 did.\n",
      rows: [
        { name: "Stamped", values: ["24", "60"] },
        { name: "Franked", values: ["19", "58"] },
      ],
    }),
    false,
  );

  /* ---------------- rule 1: every reading is there ---------------- */
  const with1 = (f: File, head: string, cell: (r: string[], i: number) => string): File => ({
    head: [...f.head, head],
    rows: f.rows.map((r, i) => [...r, cell(r, i)]),
  });
  await no(
    "the rows are averages typed with their spread",
    {
      ...typing(),
      text: `# Two keyboards\n\n14 typists tried both.\n\n${table(
        ["Typist", "Flat", "Split"],
        typists.map((r) => ({ ...r, values: r.values.map((v) => `${v} \u00b1 3`) })),
      )}\n`,
      rows: typists.map((r) => ({ ...r, values: r.values.map((v) => `${v} \u00b1 3`) })),
    },
    /several readings/,
  );
  await no("there is only a table of averages", { ...loaf(), file: undefined }, "");
  /* ---------------- rule 2: enough of them ---------------- */
  await no("the middle of nine changes can't show it", lamp(lamps.slice(0, 9)), /9 pairs of readings/);
  await no("there are five pairs", typing("", typists.slice(0, 5)), /5 pairs of readings here/);
  {
    const few = loaves.file.rows.filter((r, i, l) => r[1] === "Oiled tin" || l.slice(0, i).filter((q) => q[1] !== "Oiled tin").length < 4),
      m = ["Oiled tin", "Lined tin"].map((g) => ({ name: g, values: [middle(few.filter((r) => r[1] === g).map((r) => Number(r[2]))).toFixed(1)] }));
    await no(
      "one group has four",
      loaf(
        "",
        { head: loaves.file.head, rows: few },
        { text: `# Tins\n\nI baked loaves in oiled and lined tins.\n\n${table(["Tin", "Median, mm"], m)}\n`, rows: m },
      ),
      /only 4 readings/,
    );
  }
  await no("there are seven points", wick("", { head: ["Candle", "Wax (g)", "Burn time (min)"], rows: wicks.slice(0, 7) }), /7 points/);
  await no(
    "one share is of eight",
    post("", letters([7, 8], [15, 58]), {
      text: "# Stamps\n\nOf the 8 stamped letters 7 came back, and of the 58 franked letters 15 did.\n",
      rows: [
        { name: "Stamped", values: ["7", "8"] },
        { name: "Franked", values: ["15", "58"] },
      ],
    }),
    /only 8 in it/,
  );
  /* ---------------- rule 3: the title's claim is the one dealt ---------------- */
  await no("the title says that nothing changed", loaf("", undefined, { title: "The tin made no difference to how high loaves rose" }), "");
  await no("the title is about the tallest one", loaf("", undefined, { title: "The tallest loaf of all came from a lined tin" }), "");
  await no("the title is about a limit", loaf("", undefined, { title: "Loaves in lined tins cleared the 75 mm limit" }), "");
  await no("the title has a second claim on its back", loaf("", undefined, { title: "Loaves rose higher in lined tins, but browned less" }), "");
  await no(
    "the title counts fewer of them than are drawn",
    typing("", undefined, { title: "Nine of 11 typists were faster on the split keyboard" }),
    "",
  );
  await no("the title is about how far they spread", typing("", undefined, { title: "Typing speed varied more on the split keyboard" }), "");
  {
    const three = groups({ heads: ["Loaf", "Tin", "Height (mm)"], a: "Oiled tin", b: "Lined tin", at: [71, 83], wide: 6, id: (k) => `L${k}` }).file,
      f = { head: three.head, rows: [...three.rows, ...range(14).map((k) => [`M${k}`, "Clay pot", near(74, 6)])] },
      mid = (g: string) => middle(f.rows.filter((r) => r[1] === g).map((r) => Number(r[2]))).toFixed(1),
      rows = ["Oiled tin", "Lined tin", "Clay pot"].map((name) => ({ name, values: [mid(name)] })),
      text = `# Tins\n\nI baked 42 loaves.\n\nThe median height was ${mid("Oiled tin")} mm in oiled tins, ${mid("Lined tin")} mm in lined tins and ${mid("Clay pot")} mm in clay pots.\n`;
    await no("the best of three was picked out", loaf("", f, { title: "Lined tins gave the highest loaves", text, rows }), "");
  }
  /* ---------------- time ---------------- */
  {
    const f: File = {
      head: loaves.file.head,
      rows: loaves.file.rows.map((r) => [r[0]!, r[1] === "Oiled tin" ? "Before the move" : "After the move", r[2]!]),
    };
    await no(
      "the groups are before and after",
      loaf("", f, {
        text: `# The new oven\n\nI measured 14 loaves before the move and 14 other loaves after the move. The median was ${loaves.mids[0]} mm before the move and ${loaves.mids[1]} mm after the move.\n`,
        title: "Loaves rose higher after the move",
        rows: [
          { name: "Before the move", values: [loaves.mids[0]] },
          { name: "After the move", values: [loaves.mids[1]] },
        ],
      }),
      /two times of year/,
    );
  }
  await no(
    "all of one tin was baked first",
    loaf("", {
      head: ["Loaf", "Tin", "Height (mm)", "Run"],
      rows: [...loaves.file.rows].sort((a, b) => a[1]!.localeCompare(b[1]!)).map((r, i) => [...r, String(i + 1)]),
    }),
    /before any of the other/,
  );
  await no(
    "the candles were cut to set weights, four of each",
    wick("", {
      head: ["Candle", "Wax (g)", "Burn time (min)"],
      rows: wicks.slice(0, 24).map((r, i) => [r[0]!, String(20 + 10 * (i % 6)), String(40 + 9 * (i % 6) + (i % 5))]),
    }),
    /set in steps/,
  );
  await no(
    "the readings were taken every five metres",
    wick(
      "",
      {
        head: ["Post", "Way in (m)", "Light (lux)"],
        rows: range(16).map((k) => [`P${k + 1}`, String(5 * k), String(400 - 20 * k + ((k * 7) % 11))]),
      },
      {
        text: "# A tunnel\n\nI read the light at 16 posts.\n\nPosts further in had less light.\n",
        title: "Posts further in had less light",
        measure: "Light against way in",
        across: ["Way in, m", "Light, lux"],
        row: ["post", "posts"],
      },
    ),
    /set in steps/,
  );
  /* ---------------- rule 4: who is behind the rows, by the file ---------------- */
  await no(
    "the file has the same baker again",
    loaf(
      "",
      with1(loaves.file, "Baker", (_, i) => ["Ash", "Bea", "Cal", "Dee", "Eli", "Fay", "Gus"][i % 7]!),
    ),
    /same baker/,
  );
  await no(
    "the file has a batch of dough for every four",
    loaf(
      "",
      with1(loaves.file, "Dough batch", (_, i) => `D${(i >> 2) + 1}`),
    ),
    /same dough batch/,
  );
  await no(
    "each candle's mould comes back",
    wick(
      "",
      with1({ head: ["Candle", "Wax (g)", "Burn time (min)"], rows: wicks }, "Mould", (_, i) => `M${(i % 6) + 1}`),
    ),
    /same mould/,
  );
  await no(
    "the letters went to a few streets",
    post(
      "",
      with1(letters([31, 60], [15, 58]), "Street", (_, i) => ["Elm Row", "Mill Lane", "Station Road", "High Street", "Park View"][i % 5]!),
    ),
    /same street/,
  );
  /* ---------------- and by the words ---------------- */
  await no("each was measured three times", loaf("Every loaf was measured three times."), /more than once/);
  await no(
    "there were four loaves a batch",
    loaf("I got four loaves from each batch of dough.", { head: ["Tin", "Height (mm)"], rows: loaves.file.rows.map((r) => r.slice(1)) }),
    /more than once|may have given/,
  );
  await no("somebody did several goes", wick("We made several readings per candle."), /more than once/);
  await yes("the best of three goes is one go", "partners", wick("Each candle was lit three times and the longest time was kept."));
  await yes("a pair is one person's own two, however many pages went into each", "signs", typing("Each typist copied three pages on both."));
  await no("it was done in duplicate", loaf("Heights were taken in duplicate."), /independent/);
  await no("the write-up says they lean on each other", post("Letters to the same house are not really independent."), /independent/);
  await no(
    "fewer people than rows",
    loaf("The loaves were made by nine volunteers.", { head: ["Tin", "Height (mm)"], rows: loaves.file.rows.map((r) => r.slice(1)) }),
    /nine volunteers/,
  );
  /* ---------------- rule 5: designs that a plain deal gets wrong ---------------- */
  for (const [how, line, why] of [
    ["blocks", "The oven shelves were used as blocks, with each block holding both tins.", /blocks/],
    ["a split plot", "This was a split-plot layout with ovens as the main plots.", /nested/],
    ["matched loaves", "Loaves were matched on weight before the tins were drawn.", /matching/],
    ["a mixed model", "I fitted a mixed-effects model with the oven in it.", /mixed model/],
    ["something held steady by sums", "The gap was worked out controlling for room temperature.", /controlling/],
    ["an adjusted average", "The heights are adjusted for the weight of flour.", /adjustment/],
    ["strata", "The sample was stratified by oven.", /stratified/],
    ["weights", "Results were weighted by the size of the bakery.", /weights/],
    ["clusters", "Bakeries were picked by cluster sampling.", /clusters/],
  ] as const)
    await no(`the write-up speaks of ${how}`, loaf(line), why);
  await no("the two goes were a crossover", typing("It was a crossover with a week between."), /crossover/);
  /* ---------------- rule 6: the student's own test ---------------- */
  await no(
    "the student's test found nothing",
    loaf("", undefined, { text: `${loaf().text}\nThe gap in height between the lined tins and the oiled tins could be chance (p = 0.21).\n` }),
    /p = 0\.21/,
  );
  await no(
    "the student's test is far stronger",
    post("", letters([26, 60], [15, 58]), {
      text: "# Stamps\n\nOf the 60 stamped letters 26 came back, and of the 58 franked letters 15 did. Stamped letters came back more often than franked ones (p = 0.0004).\n",
      rows: [
        { name: "Stamped", values: ["26", "60"] },
        { name: "Franked", values: ["15", "58"] },
      ],
    }),
    /p = 0\.0004/,
  );
  await yes(
    "the student's test agrees",
    "labels",
    loaf("", undefined, { text: `${loaf().text}\nLoaves rose higher in lined tins than in oiled tins (Mann-Whitney U, p < 0.001).\n` }),
  );
  is(`at least 24 files are refused (${refused})`, refused >= 24);

  /* ---------------- the same few faults as other people write them ---------------- */
  for (const line of [
    "Everyone baked it three times.",
    "All measurements were made in triplicate.",
    "Three reps were done.",
    "There were two readings a loaf.",
    "I took five height readings per loaf.",
    "Six loaves per tray were used.",
    "The same person was measured again the next day.",
    "Each baker made four of them.",
    "Some bakers sent in more than one loaf.",
    "Loaves from one oven are likely to be alike.",
    "Every loaf had its height taken at three points and they were averaged.",
    "Bakers contributed several loaves each.",
    "Measurements were repeated three times for each loaf.",
    "Loaves were nested within ovens.",
    "A paired design was used, with one loaf of each kind from every batch.",
    "Oven was entered as a random effect.",
    "The model had flour weight as a covariate.",
    "We used a Latin square.",
    "Standard errors were clustered by baker.",
    "A two-way ANOVA with oven as the second factor was run.",
  ])
    await no(`the write-up says \u201c${line}\u201d`, loaf(line), /write-up/);
  for (const line of [
    "I read the height twice as fast by the end.",
    "The oven was opened three times a day.",
    "Three people helped me to carry the trays.",
    "Two loaves were left out because they burned.",
    "I went back to the bakery several times.",
    "It took four hours for each group.",
    "The kitchen has two ovens and I used one.",
    "The loaves were independent of each other.",
    "The flour was weighed to 0.1 g.",
    "I block booked the kitchen for a week.",
    "Each group had 14 loaves.",
    "Every extra minute in the oven goes with a loaf about two points darker.",
  ])
    await yes(`with \u201c${line}\u201d in it`, "labels", loaf(line));

  /* ---------------- everyday words that are no design ---------------- */
  await yes(
    "a block of training and a weighted bag are no design",
    "labels",
    loaf("I had a block of time in May, and held the paper down with a weighted bag."),
  );
  await yes(
    "things weighed once each",
    "labels",
    loaf(
      "Each loaf had two slices cut from it to see the crumb, and each was weighed once.",
      with1(loaves.file, "Shelf", (_, i) => (i % 2 ? "Upper" : "Lower")),
    ),
  );

  /* ---------------- what a student's test says ---------------- */
  for (const [t, says] of [
    ["t(18) = 2.6, p = 0.018", "hardly"],
    ["the gap was small (p > .05)", "could"],
    ["P-value of 0.4", "could"],
    ["p < 0.001", "hardly"],
    ["The mean difference was 3 mm, 95% CI \u22121 to 7", "could"],
    ["The mean difference was 3 mm, 95% CI [1, 5]", "hardly"],
    ["The significance level was set at p < 0.05", undefined],
    ["We boiled 4 cups in 0.05 of an hour", undefined],
  ] as const)
    is(`\u201c${t}\u201d is read as ${says ?? "no test"}`, testsIn(t)[0]?.says === says, JSON.stringify(testsIn(t)));

  /* ---------------- after an edit ---------------- */
  if (loafed?.recipe.luck && loafed.data) {
    const put = (f: (v: number | null, i: number) => number | null, title?: string): Checked => {
      const y = loafed.recipe.y[0]!;
      return {
        ...loafed,
        recipe: { ...loafed.recipe, ...(title ? { title } : {}) },
        data: { ...loafed.data!, cols: loafed.data!.cols.map((c) => (c.name === y ? { ...c, v: c.v!.map(f) } : c)) },
      } as Checked;
    };
    const by = loafed.data.cols.find((c) => c.name === loafed.recipe.by)!,
      a = editedAgain(
        loafed,
        put((v, i) => (i === 0 ? v! + 1 : v)),
      );
    is(
      "one height mended by a millimetre leaves it on",
      a.g.recipe.luck?.shown === true && !a.told.some((t) => /luck/.test(t)),
      JSON.stringify(a.g.recipe.luck),
      ...a.told,
    );
    const b = editedAgain(
      loafed,
      put((v, i) => (by.levels![by.v![i]!] === "Lined tin" ? v! - 11 : v)),
    );
    is(
      "the gap edited away switches it off, and says so",
      b.g.recipe.luck?.shown === false && b.told.some((t) => /luck/.test(t)),
      JSON.stringify(b.g.recipe.luck),
      ...b.told,
    );
    const c = luckAgain(
      loafed,
      put((v) => v, "The tin made no difference to the height"),
    );
    is("a title that claims nothing switches it off", c.g.recipe.luck?.shown === false && /no longer claims/.test(c.told ?? ""), c.told);
    const d = luckAgain(
      loafed,
      put((v, i) => (by.levels![by.v![i]!] === "Lined tin" && by.v!.slice(0, i).filter((k) => k === by.v![i]).length > 2 ? null : v)),
    );
    is("readings taken out until three are left switch it off", d.g.recipe.luck?.shown === false && /only 3 readings/.test(d.told ?? ""), d.told);
    const off = { ...loafed, recipe: { ...loafed.recipe, luck: { ...loafed.recipe.luck, shown: false } } } as Checked;
    is(
      "one the student has switched off stays off, and nothing is said again",
      luckAgain(loafed, off).g.recipe.luck?.shown === false && !luckAgain(loafed, off).told,
    );
    const none = { ...loafed, recipe: { ...loafed.recipe } } as Checked;
    delete none.recipe.luck;
    is("a graph without it is handed back as it was", luckAgain(loafed, none).g === none);
    /* The student's own yes. */
    is(
      "no reader is offered it before the student has said that every row stands by itself",
      !forReaders(loafed.recipe.luck) && loafed.recipe.luck.apart === undefined,
    );
    const said = (g: Checked): Checked => ({ ...g, recipe: { ...g.recipe, luck: { ...g.recipe.luck!, apart: true } } }) as Checked,
      yes = said(loafed);
    is("with that yes they are, and never where it is switched off", forReaders(yes.recipe.luck) && !forReaders({ shown: false, apart: true }));
    const e = editedAgain(yes, said(put((v, i) => (i === 0 ? v! + 1 : v))));
    is("a number put right keeps the yes", forReaders(e.g.recipe.luck), JSON.stringify(e.g.recipe.luck));
    const one = said(loafed),
      data = one.data!,
      longer = {
        ...one,
        data: {
          ...data,
          rows: data.rows + 1,
          cols: data.cols.map((q) => ({ ...q, ...(q.v ? { v: [...q.v, q.v[0]!] } : {}), ...(q.say ? { say: [...q.say, q.say[0]!] } : {}) })),
        },
      } as Checked,
      h = luckAgain(yes, longer);
    is(
      "a row more asks for the yes again",
      h.g.recipe.luck?.shown === true && !forReaders(h.g.recipe.luck) && /Say so again/.test(h.told ?? ""),
      h.told,
    );
  }
});
