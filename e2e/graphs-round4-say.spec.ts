import { test } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { choose, readAll, settle, type Settled } from "../lib/graphs";
import { PICK_RULES, RecipeSchema, type Pick } from "../lib/graphs/recipe";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { sentenceWords, shareNames } from "../lib/graphs/halves";
import { leans, unseen } from "../lib/graphs/named";
import { labelOf } from "../lib/graphs/choose";
import { TITLES4 } from "./fixtures/graphs/cases/titles4";
import { is } from "./graphs";
import { TEN } from "./fixtures/graphs/cases/where";

/** Round four, what is said and what is picked out: names, marks, notes, both halves, limits, true and false titles, labels, and the ten projects that failed before. */
test("what is said and what is picked out: names, marks, notes, limits and labels", async () => {
  test.setTimeout(120_000);
  const enc = (t: string) => new TextEncoder().encode(t);
  const read = async (report: string, csv?: string): Promise<Settled> =>
    settle(await readAll([...(csv ? [{ name: "data.csv", bytes: enc(csv) }] : []), { name: "report.md", bytes: enc(report) }]));
  const EMPTY: Pick = { form: "marks", table: "T1", x: "", y: [], by: "", mark: "", also: [], title: "", note: "", tested: "", line: "", names: [] };
  /** An answer, and what the page then says and draws. */
  function ask(m: Settled, p: Partial<Pick>) {
    const o = choose(m, { ...EMPTY, ...p }),
      r = o.graph?.recipe,
      title = r ? fill(r.title, r) : "",
      kept = !!p.title && !!r && r.title === p.title && !o.misses.some((q) => q.id === "claim");
    const html = o.graph ? [720, 340].map((w) => figure(o.graph!, [w], { id: `t${w}` }).html) : [],
      mark = r?.mark ? (m.facts.find((f) => f.id === r.mark)?.words ?? m.sid(r.mark)?.text ?? "") : "";
    if (r) is(`stored as it stands: ${title}`, RecipeSchema.safeParse(r).success);
    return { o, r, title, kept, html, mark, why: `${title} | ${mark} | ${o.misses.map((q) => q.what).join(" / ")}` };
  }

  /* ---------------- names in order ---------------- */
  {
    const m = await read(
      "# Does a lid keep tea hot?\n\nI poured tea into two matching mugs and read a thermometer.\n\n## Result\n\nAfter twenty minutes the open mug was at 48.5 °C and the covered mug at 61.2 °C.\n",
    );
    const id = (t: string) => m.ids(m.said.find((s) => s.text.startsWith(t))!),
      ys = [id("48.5"), id("61.2")];
    const a = ask(m, {
      form: "few",
      table: "S",
      y: ys,
      mark: ys[1]!,
      title: "A lid keeps tea hotter",
      names: ["Open mug, °C", "Covered mug, °C", "Tea after 20 minutes, °C"],
    });
    is(
      "three names for two numbers: each number has its own, and the third is what is measured",
      a.r?.names[ys[0]!] === "Open mug" && a.r.names[ys[1]!] === "Covered mug" && a.r.names.scale === "Tea after 20 minutes, °C",
      JSON.stringify(a.r?.names),
    );
    is("two things are not joined by an arrow", !a.html[0]!.includes("gx-arrow"));
    const b = ask(m, { form: "few", table: "S", y: ys, mark: ys[1]!, title: "A lid keeps tea hotter", names: [] });
    is(
      "no names: the sentence's words, and never Figure 1",
      !Object.values(b.r?.names ?? {}).some((n) => /figure \d/i.test(n)) && b.html.every((h) => !/Figure 1/.test(h)),
      JSON.stringify(b.r?.names),
    );
    is(
      "those words are six at most",
      m.said.every((s) => sentenceWords(s).split(" ").length <= 6),
    );
    const c = ask(m, { form: "few", table: "S", y: [ys[1]!], mark: ys[1]!, title: "A lid keeps tea hotter", names: ["Covered mug, °C"] });
    is("one number of a comparison brings the other", c.r?.y.length === 2, JSON.stringify(c.r?.y));
    const turned = shareNames(
      m,
      ys.map((q) => m.sid(q)!),
      ["Covered mug, °C", "Open mug, °C"],
    );
    is("names sent the wrong way round are turned", turned?.each[0] === "Open mug", JSON.stringify(turned));
  }
  {
    const m = await read(
      "# Practice and swimming\n\n## Result\n\nThe club's average length took 41.0 s before the six weeks and 32.8 s after them, which is 20% quicker.\n",
    );
    const id = (t: string) => m.ids(m.said.find((s) => s.text.startsWith(t))!),
      a = ask(m, {
        form: "few",
        table: "S",
        y: [id("20")],
        mark: id("20"),
        title: "Six weeks of practice took 20% off a length",
        names: ["Before, s", "After, s", "Time for a length, s"],
      });
    is("a percentage between two numbers draws the two numbers", a.r?.y.join() === [id("41.0"), id("32.8")].join(), JSON.stringify(a.r?.y));
    is("one thing at two times has its arrow", a.html[0]!.includes("gx-arrow"), JSON.stringify(a.r?.names));
  }

  /* ---------------- rows before two big numbers ---------------- */
  {
    const rows = [
        "Tray,Water,Shoots",
        ...Array.from({ length: 24 }, (_, i) => `${i + 1},${i % 2 ? "Daily" : "Weekly"},${(i % 2 ? 24 : 13) + ((i * 7) % 11)}`),
      ],
      mean = (w: string) => {
        const v = rows
          .slice(1)
          .map((r) => r.split(","))
          .filter((r) => r[1] === w)
          .map((r) => Number(r[2]));
        return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1);
      };
    const m = await read(
        `# Watering cress\n\n## Result\n\nTrays watered daily grew ${mean("Daily")} shoots on average and trays watered weekly grew ${mean("Weekly")} shoots.\n`,
        rows.join("\n"),
      ),
      id = (t: string) => m.ids(m.said.find((s) => s.text === t)!);
    const a = ask(m, {
      form: "few",
      table: "S",
      y: [id(mean("Daily")), id(mean("Weekly"))],
      mark: id(mean("Daily")),
      title: "Trays watered daily grew more shoots",
      names: ["Daily", "Weekly", "Shoots"],
    });
    is("a table holds the rows, so the rows are drawn", a.r?.form !== "few" && a.r?.table === "T1", `${a.r?.form} ${a.why}`);
    is("with the numbers marked on them", a.html[0]!.includes(mean("Daily")) && a.html[0]!.includes(mean("Weekly")));

    /* what is picked out */
    const base = { form: "marks" as const, table: "T1", y: ["Shoots"], by: "Water", names: ["Shoots", "Water", "tray"] },
      wk = m.facts.find((f) => f.kind === "mean" && f.words.includes("Weekly"))!,
      dy = m.facts.find((f) => f.kind === "mean" && f.words.includes("Daily"))!;
    is(
      "the group the title names is the dark one, whatever was marked",
      ask(m, { ...base, mark: wk.id, title: "Trays watered daily grew more shoots" }).r?.strong === "Daily",
    );
    is("and with nothing marked", ask(m, { ...base, title: "Watering weekly gave fewer shoots" }).r?.strong === "Weekly");
    const none = ask(m, { ...base, mark: dy.id, title: "How often a tray is watered matters to its shoots" });
    is("a title that names no group darkens none", none.r?.strong === "", none.why);
    is("a false title is refused beside it", !ask(m, { ...base, mark: dy.id, title: "Trays watered weekly grew more shoots" }).kept);

    /* notes */
    const note = (n: string, title = "Trays watered daily grew more shoots", mark = dy.id) => ask(m, { ...base, mark, title, note: n }).r?.note ?? "";
    is("a note leaning on a missing number goes", note("shoots apart, a clear difference") === "");
    is("a note comparing with what isn't there goes", note("than trays kept in the dark") === "");
    is("a note that repeats a label goes", note("Daily") === "");
    is("a note about another mark goes", note(`{${wk.id}} shoots with a weekly watering`) === "", note(`{${wk.id}} shoots with a weekly watering`));
    is("a note with the marked number stays", note(`{${dy.id}} shoots on average`) !== "");
  }
  is(
    "half a sentence is known by its missing number",
    leans("points higher than in spring", []) &&
      leans("minutes apart", []) &&
      !leans("{F1} minutes apart", []) &&
      !leans("the only one over the line", []),
  );
  is(
    "a comparison with a place on the axis can be seen",
    !unseen("than the shady side", ["Shady side", "Sunny side"], false, false) &&
      unseen("than cars on the ring road", ["Shady side", "Sunny side"], false, false),
  );

  /* ---------------- limits ---------------- */
  {
    const m = await read(
      "# Braking on wet roads\n\nI rode seven bikes past a cone and measured how far each took to stop. The club's limit is 6 m.\n\n## Result\n\nOnly the cargo bike took longer than the limit, at 9.4 m.\n",
      "Bike,Stopping distance (m)\nCargo,9.4\nTandem,5.8\nFolding,5.6\nRoad,5.1\nTouring,4.9\nMountain,4.4\nTrack,3.9\n",
    );
    const a = ask(m, {
      y: ["Stopping distance (m)"],
      by: "Bike",
      title: "Only the cargo bike takes longer than the limit to stop",
      line: "The club's limit",
      names: ["Stopping distance, m", "Bike", "bike"],
    });
    is("the limit is drawn and the one past it is picked out", !!a.r?.guide && /Cargo/.test(a.mark), a.why);
    is("true: only the cargo bike", a.kept, a.why);
    // No number may stand across the limit line, at either width.
    a.html.forEach((h, k) => {
      const lines = [...h.matchAll(/class="[^"]*gx-guide[^"]*"[^>]*d="M([\d.]+) |d="M([\d.]+) [^"]*"[^>]*class="[^"]*gx-guide/g)].map((q) =>
          Number(q[1] ?? q[2]),
        ),
        at = lines[0]!;
      const nums = [...h.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)]
        .map((q) => ({ a: q[1]!, t: q[2]!.replace(/<[^>]+>/g, "") }))
        .filter((q) => /^\d\.\d( m)?$/.test(q.t))
        .map((q) => {
          const x = Number(/\bx="([\d.]+)"/.exec(q.a)?.[1]),
            z = Number(/font-size="([\d.]+)"/.exec(q.a)?.[1] ?? 14),
            w = q.t.length * z * 0.52,
            e = /text-anchor="end"/.test(q.a),
            c = /text-anchor="middle"/.test(q.a);
          return { t: q.t, l: e ? x - w : c ? x - w / 2 : x, r: e ? x : c ? x + w / 2 : x + w };
        });
      is(
        `no number is printed across the limit line at ${[720, 340][k]} px`,
        Number.isFinite(at) && nums.length >= 7 && nums.every((n) => !(n.l < at - 1 && n.r > at + 1)),
        `${at} ${JSON.stringify(nums)}`,
      );
    });
    for (const t of [
      "Only the tandem takes longer than the limit to stop",
      "Every bike stops inside the limit",
      "Four of seven bikes take longer than the limit",
    ])
      is(`refused: ${t}`, !ask(m, { y: ["Stopping distance (m)"], by: "Bike", title: t }).kept);
    for (const t of ["Six of seven bikes stop inside the limit", "Every bike but one stops inside the limit"]) {
      const q = ask(m, { y: ["Stopping distance (m)"], by: "Bike", title: t });
      is(`kept: ${t}`, q.kept, q.why);
    }
    is(
      "the smallest is picked out when the title names it",
      /Track/.test(ask(m, { y: ["Stopping distance (m)"], by: "Bike", title: "The track bike stops soonest" }).mark),
    );
  }
  {
    const m = await read(
        "# Buses on time\n\nThe council sets a target of 90% on time.\n\n## Result\n\nOnly route 4 met the target.\n",
        "Route,On time (%)\nRoute 1,71\nRoute 2,84\nRoute 3,66\nRoute 4,93\nRoute 5,79\nRoute 6,88\n",
      ),
      a = ask(m, { y: ["On time (%)"], by: "Route", title: "Only route 4 met the target", names: ["On time, %", "Route", "route"] });
    is(
      "a target that is a percentage is drawn",
      a.r?.guide?.kind === "level" && a.html[0]!.includes("90%") && !a.html[0]!.includes("%%"),
      JSON.stringify(a.r?.guide),
    );
    is("and the title that rests on it is kept", a.kept, a.why);
  }

  /* ---------------- true titles kept, false ones refused ---------------- */
  {
    const m = await read(
        "# The choir and the town\n\n## Result\n\nThe choir grew only from 22 to 27 singers between 1950 and 2000, while the town's population doubled.\n",
        "Year,Singers,Population\n1950,22,4100\n1960,23,4900\n1970,25,5800\n1980,28,6700\n1990,26,7500\n2000,27,8200\n",
      ),
      base = { form: "time" as const, x: "Year", y: ["Singers"], names: ["Year", "Singers", "year"] };
    for (const t of ["The choir grew only from 22 to 27 while the town doubled", "The choir barely grew while the population doubled"]) {
      const q = ask(m, { ...base, title: t });
      is(`kept, words about another column: ${t}`, q.kept, q.why);
    }
    for (const t of [
      "The choir grew from 22 to 27 while the town tripled",
      "The choir doubled while the town stood still",
      "The choir shrank from 27 to 22 while the town doubled",
    ]) {
      const q = ask(m, { ...base, title: t });
      is(`refused: ${t}`, !q.kept, q.why);
    }
  }
  {
    const m = await read(
        "# Ice on the pond\n\n## Result\n\nThicker ice took longer to melt.\n",
        [
          "Thickness (mm),Melting time (min)",
          ...Array.from({ length: 20 }, (_, i) => `${10 + 5 * Math.floor(i / 5)},${20 + 14 * Math.floor(i / 5) + ((i * 7) % 5)}`),
        ].join("\n"),
      ),
      base = { form: "cloud" as const, x: "Thickness (mm)", y: ["Melting time (min)"], names: ["Thickness, mm", "Melting time, min", "block"] };
    for (const t of ["Thinner ice melts faster", "Thicker ice is slower to melt", "The thicker the ice, the longer it takes to melt"]) {
      const q = ask(m, { ...base, title: t });
      is(`kept, an everyday direction: ${t}`, q.kept, q.why);
    }
    for (const t of ["Thicker ice melts faster", "Thinner ice is slower to melt"]) {
      const q = ask(m, { ...base, title: t });
      is(`refused: ${t}`, !q.kept, q.why);
    }
  }
  {
    const of = async (a: number, b: number) =>
        read(
          "# Milk prices\n\nI wrote down the price of a pint in two shops.\n",
          `Shop,Price (p)\nCorner shop,${a}\nMarket,${b}\nGarage,95\nDairy,70\n`,
        ),
      base = { y: ["Price (p)"], by: "Shop", names: ["Price, p", "Shop", "shop"] };
    const twice = await of(118, 60),
      exact = await of(120, 60);
    for (const [m, t, ok] of [
      [twice, "The corner shop charges nearly twice what the market does", true],
      [exact, "The corner shop charges exactly twice what the market does", true],
      [twice, "The corner shop charges exactly twice what the market does", false],
      [twice, "The corner shop charges three times what the market does", false],
      [twice, "The market is dearer than the corner shop", false],
      [twice, "The market is cheaper than the corner shop", true],
    ] as const) {
      const q = ask(m, { ...base, title: t });
      is(`${ok ? "kept" : "refused"}: ${t}`, q.kept === ok, q.why);
    }
  }
  {
    const m = await read(
        "# Lunch queues\n\nI timed the queue at five halls before and after a second till opened.\n\n## Result\n\nThe queue got shorter at four of the five halls.\n",
        "Hall,Before (min),After (min)\nNorth,12,7\nSouth,9,6\nEast,14,10\nWest,8,9\nPark,11,8\n",
      ),
      base = { y: ["Before (min)", "After (min)"], by: "Hall", names: ["Before, min", "After, min", "Hall", "hall"] };
    for (const t of ["A second till shortened the queue at four of five halls", "Every hall but one had a shorter queue"]) {
      const q = ask(m, { ...base, title: t });
      is(`kept, a count of things: ${t}`, q.kept, q.why);
    }
    for (const t of [
      "The queue got shorter at all five halls",
      "The queue got longer at four of five halls",
      "The queue got shorter at three of five halls",
    ]) {
      const q = ask(m, { ...base, title: t });
      is(`refused: ${t}`, !q.kept, q.why);
    }
  }

  for (const [id, report, csv, base, yes, no] of TITLES4) {
    const m = await read(report, csv);
    for (const t of yes) {
      const q = ask(m, { ...base, title: t });
      is(`${id}, kept: ${t}`, q.kept, q.why);
    }
    for (const t of no) {
      const q = ask(m, { ...base, title: t });
      is(`${id}, refused: ${t}`, !q.kept, q.why);
    }
  }

  /* What those same titles pick out, whatever wasn't marked. */
  {
    const PICKS: [string, string, RegExp | null, string?][] = [
      ["libraries", "Dropping fines brought more books back at five of six libraries", /With fines below Without fines/],
      ["libraries", "Eddy library improved the most", /Eddy/],
      ["noise", "Tower and desk fans break the limit", null],
      ["noise", "The clip fan is the quietest", /Clip/],
      ["rent", "Rent rose from £420 to £870", /2023 against 2003/],
      ["trains", "Delays on the coast line halved in six months", /Coast/],
      ["trains", "The coast line overtook the valley line for punctuality", null, ""],
      ["glue", "Wood glue held firmer than superglue", /Wood glue/, "Wood glue"],
    ];
    for (const [id, title, mark, strong] of PICKS) {
      const [, report, csv, base] = TITLES4.find((q) => q[0] === id)!,
        q = ask(await read(report, csv), { ...base, title });
      is(`${id}: "${title}" picks out ${mark ?? "nothing"}`, mark ? mark.test(q.mark) : !q.r?.mark, q.why);
      if (strong !== undefined) is(`${id}: and the strong one is "${strong}"`, q.r?.strong === strong, String(q.r?.strong));
    }
  }

  /* ---------------- labels ---------------- */
  {
    const label = async (report: string, csv: string) => {
        const m = await read(report, csv);
        is("a graph can be made of it", m.views.length > 0, report);
        return m.views[0] ? labelOf(m, m.views[0]) : "";
      },
      aloud = (s: string) =>
        s.split(/\s+/).length <= 9 && !/:|\babout\b|\bagainst\b/i.test(s) && (s.match(/\bof\b/gi) ?? []).length < 2 && /^[A-Z“]/.test(s);
    const a = await label(
      "# Footfall\n\nI counted visits at four sites. The mill had 640 visits in 2023 and 712 visits in 2024.\n",
      "Site,2023,2024\nMill,640,712\nFort,411,398\nAbbey,820,905\nCave,233,301\n",
    );
    is("two years for each site: what was counted, where, when", a === "Visits at each site, 2023 and 2024", a);
    for (const [r, c] of [
      [
        "# Shade\n\n## Result\n\nA taller tree threw a longer shadow, up to 15.7 m.\n",
        [
          "Height of the tree (m),Length of the shadow of it at noon (m)",
          ...Array.from({ length: 20 }, (_, i) => `${3 + i * 0.4},${(2 + i * 0.7 + (i % 3) * 0.2).toFixed(1)}`),
        ].join("\n"),
      ],
      [
        "# Canteen scores\n\n## Result\n\nYear 12 gave the canteen the lowest score.\n",
        [
          "Year group,Score for the canteen: value for money out of ten",
          ...Array.from({ length: 30 }, (_, i) => `Year ${10 + (i % 3)},${(4 + (i % 3) + ((i * 7) % 11) / 4).toFixed(1)}`),
        ].join("\n"),
      ],
    ] as const) {
      const s = await label(r, c);
      is(`a label reads aloud: ${s}`, aloud(s), s);
    }
  }
  is(
    "PICK_RULES says the order of the names, in 648 words or fewer",
    /For "few"[^.]*then what is measured, then what one row is/.test(PICK_RULES) && PICK_RULES.split(/\s+/).filter(Boolean).length <= 648,
  );

  /* ---------------- the ten projects ---------------- */
  {
    const HERE = `${TEN}/`,
      answers = JSON.parse(readFileSync(`${HERE}answers.json`, "utf8")) as Record<string, Pick>;
    const WANT: Record<string, { title: string; mark?: RegExp | null; strong?: string; sees?: RegExp[]; never?: RegExp[] }> = {
      "before-and-after": { title: "Panels quietened all four rooms; the workshop still misses the limit", mark: /After, Workshop/, sees: [/55 dB/] },
      "key-in-the-heading": { title: "Reading on paper or on a screen made no clear difference to recall", strong: "", never: [/words apart/] },
      "loss-in-brackets": { title: "The north gate stall lost money when the road was dug up", mark: /North gate, Q3/ },
      "one-row-a-place": { title: "Only the pond beside the farm is over the limit", mark: /Farm/, sees: [/Healthy limit 0\.1/, /0\.31 mg\/l/] },
      "said-of-something-else": { title: "Bakeries rose only from 11 to 14 while the town nearly tripled" },
      "short-heading": { title: "Evening hours lifted loans at four of five branches", mark: /branches with 2024 above 2023/, sees: [/Park Road/] },
      "split-by-itself": { title: "The fund refused 31 of 44 applications", mark: /Refused/, sees: [/31/] },
      "three-names-for-two-numbers": {
        title: "Wax takes 40% off the pull on a wooden drawer",
        mark: /8\.5/,
        sees: [/Bare runners/, /Waxed runners/, /14\.2/, /Pull, N/],
        never: [/Figure \d/, /gx-arrow/],
      },
      "unit-in-a-sentence": { title: "Kitchen waste fell from 9.6% to 4.2%", mark: /Main kitchen, Jun against Jan/ },
      "what-is-counted": { title: "Paint dries faster in warmer air", mark: null },
    };
    is("all ten are here", readdirSync(HERE).filter((d) => !d.includes(".")).length === 10 && Object.keys(WANT).length === 10);
    for (const [id, w] of Object.entries(WANT)) {
      const m = settle(
          await readAll(readdirSync(`${HERE}${id}`).map((f) => ({ name: f, bytes: new Uint8Array(readFileSync(`${HERE}${id}/${f}`)) }))),
        ),
        q = ask(m, answers[id]!);
      is(`${id}: keeps its title`, q.title === w.title, q.why);
      if (w.mark !== undefined) is(`${id}: picks out what the title is about`, w.mark ? w.mark.test(q.mark) : !q.r?.mark, q.why);
      if (w.strong !== undefined) is(`${id}: no group is dark without a reason`, q.r?.strong === w.strong);
      for (const s of w.sees ?? [])
        is(
          `${id}: a reader sees ${s}`,
          q.html.every((h) => s.test(h.replace(/<\/?tspan[^>]*>/g, ""))),
        );
      for (const s of w.never ?? [])
        is(
          `${id}: a reader never sees ${s}`,
          q.html.every((h) => !s.test(h)),
        );
    }
  }
});
