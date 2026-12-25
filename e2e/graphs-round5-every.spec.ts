import { test } from "@playwright/test";
import { asks, behind } from "../lib/graphs/behind";
import { counts, drawn, layout, type Checked } from "../components/graphs/draw";
import { countWords, figure } from "../components/graphs/draw/figure";
import { CAN, MOST, beyond, deep, every, fromFile, turned, type Deep } from "../lib/graphs/every";
import { type Copied } from "../lib/graphs/plan";
import { type InFile } from "../lib/graphs/read";
import { readAll } from "../lib/graphs/read-all";
import { RecipeSchema } from "../lib/graphs/recipe";
import { is } from "./graphs";
import { rng, type Rng } from "./fixtures/graphs/cases/round5-random";
import { WAYS, copy, csv, file, mean, type Row } from "./fixtures/graphs/cases/round5-ways";

test("the graph of every reading agrees with the numbers the student wrote", async () => {
  test.setTimeout(240_000);
  /** The deep picture: every reading drawn under the write-up's names, with the copied numbers marked and printed on it, and nothing lost without a word. None of these files is one of the sample projects. */

  const text = (g: Checked, w = 720) => figure(g, [w]).html,
    seen = (g: Checked) =>
      countWords(
        text(g)
          .replace(/<details[\s\S]*?<\/details>/g, " ")
          .replace(/<div class="gx-sr">[\s\S]*$/, ""),
      ),
    plain = (s: string) =>
      s
        .replace(/<[^>]+>/g, " ")
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&#x27;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+/g, " ");
  const say = (o: Deep) =>
    JSON.stringify(
      o.every
        ? {
            form: o.every.recipe.form,
            show: o.show,
            why: o.why,
            title: o.every.recipe.title,
            notes: o.every.recipe.notes,
            only: o.every.recipe.only,
            names: o.every.recipe.names,
          }
        : { none: o.why },
    ).slice(0, 500);
  const normal = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()),
    report = (words = "This is what I measured and what came of it.") => file("report.md", `# Report\n\n${words}\n`);
  /** A picture from a file and the numbers copied from the write-up. */
  async function picture(files: InFile[], c: Copied): Promise<Deep & { b: ReturnType<typeof behind> }> {
    const m = await readAll(files),
      b = behind(c, m);
    return b ? { ...deep(c, b, m), b } : { every: null, show: "plain", why: "not found", misses: [], b };
  }
  /** The average or the middle of the rows drawn for one group at one place along the scale, worked out here from the stored rows alone. */
  function drawnAt(g: Checked, stat: string, level?: string, at?: number): number {
    const r = g.recipe,
      col = (n?: string) => g.data!.cols.find((c) => c.name === n),
      y = col(r.y[0])!,
      by = col(r.by),
      x = col(r.x),
      v = y
        .v!.flatMap((q, i) =>
          q !== null && (level === undefined || by!.levels![by!.v![i]!] === level) && (at === undefined || x!.v![i]! / 10 ** (x!.dp ?? 0) === at)
            ? [q / 10 ** (y.dp ?? 0)]
            : [],
        )
        .sort((a, b) => a - b),
      h = (v.length - 1) / 2;
    return stat === "median" ? (v[Math.floor(h)]! + v[Math.ceil(h)]!) / 2 : mean(v);
  }

  /** Where the tall tick in one named row stands, on the scale as it is printed: a rate is no average of the marks, so its tick is read off the picture. */
  function tickIn(svg: string, name: string): number {
    const at = [...svg.matchAll(/gx-tk" x="([\d.]+)"[^>]*>([\d.,]+)</g)].map((q) => [Number(q[1]), Number(q[2]!.replace(/,/g, ""))]),
      a = at[0]!,
      b = at.at(-1)!,
      rows = [...svg.matchAll(/class="gx-t gx-b" x="0" [^>]*>([^<]+)</g)].map((q) => q[1]!),
      ticks = [...svg.matchAll(/class="gx-l gx-mean" d="M([\d.]+) /g)].map((q) => Number(q[1]));
    return rows.length === ticks.length && rows.includes(name)
      ? a[1]! + ((ticks[rows.indexOf(name)]! - a[0]!) * (b[1]! - a[1]!)) / (b[0]! - a[0]!)
      : NaN;
  }

  /* Each way of splitting a file: the picture it should get, drawn at both widths, with every copied number in it. */
  const FORM: Record<string, string | null> = {
    "groups in other words": "marks",
    "stretches of a number": "time",
    "each name a column": "marks",
    "each row a statistic": "spreads",
    "groups by columns": "marks",
    "one part of the file": "marks",
    "a part for each row": "marks",
    "a row left out": "marks",
    "a file for each class": "time",
    "the class is the file": "marks",
    "seconds told in minutes": "marks",
    "yes or no as a share": "shares",
    "part and whole counted": "shares",
    "a share of all the yeses": null,
    "the upper bands": "shares",
    "after less before": "marks",
    "first to last in each run": "marks",
    "two rows a person": "marks",
    "codes with no key": "marks",
    "months of a date": null,
    "weekdays and weekends": "marks",
    "everything else together": "marks",
    "so many for every thousand": "marks",
    "lettered samples": "marks",
    "medians by group and size": "cloud",
    "a column for each date": CAN.days ? "cloud" : "marks",
    "months of a daily reading": "marks",
    "years of a survey": CAN.days ? "cloud" : null,
  };
  is(
    "every way has its picture written down",
    Object.keys(WAYS).every((n) => n in FORM),
    Object.keys(WAYS)
      .filter((n) => !(n in FORM))
      .join(", "),
  );
  for (const [name, make] of Object.entries(WAYS)) {
    const w = make(rng(500)),
      o = await picture(w.files, w.copied),
      g = o.every,
      want = FORM[name];
    is(`${name}: ${want ?? "none"}`, (g?.recipe.form ?? null) === want, say(o));
    if (!g) continue;
    const r = g.recipe;
    is(`${name}: draws, in 40 words or fewer`, [720, 340].every((px) => layout(g, px).svg.includes("<svg")) && seen(g) <= 40, `${seen(g)} words`);
    is(`${name}: stores and reads back`, JSON.stringify(RecipeSchema.parse(JSON.parse(JSON.stringify(r)))) === JSON.stringify(r));
    is(
      `${name}: every reading is there`,
      g.data!.rows === (r.form === "shares" || o.b!.each ? g.data!.rows : o.b!.n),
      `${g.data!.rows} drawn, ${o.b!.n} used`,
    );
    /* Nobody is picked out, so the row that holds every visit is the one drawn (round six). */ const rows = o.b!.each
        ? w.copied.rows.slice(0, 1)
        : w.copied.rows,
      cells = rows.flatMap((q) => q.cells.filter(Boolean).map((c, j) => ({ row: q.name, over: w.copied.across[j], c: c! }))),
      html = plain(text(g)).replace(/,/g, "");
    if (r.form !== "shares" && name !== "each row a statistic")
      is(
        `${name}: every copied number is marked`,
        cells.every(({ c }) => r.facts.some((f) => f.value === c.v && f.text.replace(/,/g, "").includes(c.text))),
        r.facts.map((f) => f.text).join(" | "),
      );
    if (r.form === "marks" || r.form === "time")
      is(
        `${name}: and printed`,
        cells.every(({ c }) => html.includes(c.text)),
        cells
          .map(({ c }) => c.text)
          .filter((t) => !html.includes(t))
          .join(", "),
      );
    if (r.form === "marks") {
      const levels = g.data!.cols.find((c) => c.name === r.by)!.levels!;
      is(
        `${name}: under the write-up's names, and right`,
        cells.every(({ row, over, c }) =>
          levels.some(
            (l) =>
              (l.toLowerCase().includes(row.toLowerCase()) || (!!over && l.toLowerCase().includes(over.name.toLowerCase()))) &&
              Math.abs((o.b!.stat === "rate" ? tickIn(layout(g, 720).svg, l) : drawnAt(g, o.b!.stat, l)) - c.v) <= 0.5 * 10 ** -c.dp + 0.006,
          ),
        ),
        levels.join(" | "),
      );
    }
  }

  /* Lines along a scale: each reading at its place, each line under its own name, the scale going up as the sizes do. */
  {
    const w = WAYS["medians by group and size"]!(rng(500)),
      g = (await picture(w.files, w.copied)).every!,
      x = [100, 1000, 10000];
    is(
      "lines: each middle comes back at its place",
      w.copied.rows.every((q) => q.cells.every((c, j) => Math.abs(drawnAt(g, "median", q.name, x[j]) - c!.v) <= 0.06)),
      JSON.stringify(w.copied.rows),
    );
    is("lines: a scale that multiplies is drawn as one", !!g.recipe.log?.includes("x"), JSON.stringify(g.recipe.log));
    is("lines: middles, not averages", g.recipe.centre === "median");
  }

  /* What isn't drawn is said, in the file's words. */
  {
    const r = rng(12),
      kinds = ["Wool", "Hemp", "Cork"],
      rows: Row[] = Array.from(
        { length: 36 },
        (_, i): Row => ({ sample: `K${i + 1}`, padding: kinds[i % 3]!, "rebound mm": (30 + 6 * (i % 3) + 2 * normal(r)).toFixed(1), remark: "" }),
      );
    rows[4]!["rebound mm"] = "cracked";
    rows[7]!["rebound mm"] = "";
    rows[7]!.remark = "machine jammed";
    rows[13]!["rebound mm"] = "";
    rows[16]!["rebound mm"] = "";
    for (let i = 0; i < 5; i++) rows.push({ sample: `F${i + 1}`, padding: "Felt", "rebound mm": (44 + normal(r)).toFixed(1), remark: "" });
    const of = (k: string) => mean(rows.filter((q) => q.padding === k && /^\d/.test(String(q["rebound mm"]))).map((q) => Number(q["rebound mm"]))),
      sums = kinds.map((k): Row => ({ sample: "Mean", padding: k, "rebound mm": of(k).toFixed(1), remark: "" }));
    const c = copy({
        kind: "dots",
        measure: "Mean rebound",
        unit: "mm",
        rows: kinds.map((k) => [k, [of(k)]]),
        rowIs: "padding",
        dp: 1,
        title: "Cork rebounds furthest",
      }),
      o = await picture([file("pads.csv", csv([...rows, ...sums])), report("I dropped a weight on wool, hemp and cork pads.")], c),
      notes = o.every?.recipe.notes ?? [];
    for (const want of [
      /^1 \w+ marked "cracked" isn't drawn\.$/,
      /^1 \w+ marked "machine jammed" isn't drawn\.$/,
      /^2 \w+ with no rebound aren't drawn\.$/,
      /^Not shown: "Felt"\.$/,
      /^The file's own "Mean" rows aren't drawn\.$/,
    ])
      is(
        `left out: ${want.source}`,
        notes.some((n) => want.test(n)),
        JSON.stringify(notes),
      );
    is("left out: and nothing else is said", notes.length === 5, JSON.stringify(notes));
    is("left out: none of them drawn", o.every?.data?.rows === 32, `${o.every?.data?.rows}`);
  }

  /* A mark that isn't a reading of the file says what it is: an average for each shop, the mean the file gives each site, one mark less another, several answers under one name. */
  {
    const r = rng(77),
      shops = Array.from({ length: 16 }, (_, i) => ({ n: `Shop ${"ABCDEFGHJKLMNPQR"[i]}`, late: i % 2 ? "yes" : "no", base: 40 + 6 * normal(r) })),
      rows: Row[] = Array.from({ length: 12 }, (_, m) =>
        shops.map(
          (s): Row => ({
            shop: s.n,
            month: `2023-${String(m + 1).padStart(2, "0")}`,
            "opens late": s.late,
            "baskets a day": (m * 7 + s.base * 13) % 11 < 1 ? "" : (s.base + (m > 5 && s.late === "yes" ? 7 : 0) + 3 * normal(r)).toFixed(1),
          }),
        ),
      ).flat();
    const of = (late: string, after: boolean) =>
      mean(
        shops
          .filter((s) => s.late === late)
          .map((s) =>
            mean(
              rows
                .filter((q) => q.shop === s.n && q["baskets a day"] !== "" && Number(String(q.month).slice(5)) > 6 === after)
                .map((q) => Number(q["baskets a day"])),
            ),
          ),
      );
    const o = await picture(
        [
          file("shops.csv", csv(rows)),
          report("Eight of the 16 shops began to open late on 1 July 2023. I took each shop's average before 1 July and its average from then on."),
        ],
        copy({
          kind: "pairs",
          measure: "Baskets sold a day",
          rows: [
            ["Late shops", [of("yes", false), of("yes", true)]],
            ["Other shops", [of("no", false), of("no", true)]],
          ],
          across: ["Before 1 July", "From 1 July"],
          rowIs: "shop group",
          dp: 2,
          title: "Shops that opened late sold more baskets",
        }),
      ),
      g = o.every;
    is(
      "an average for each: the marks are called averages",
      !!g && /^32 averages from 16 shops\b/.test(counts(g, drawn(g))),
      g ? counts(g, drawn(g)) : say(o),
    );
    is(
      "an average for each: and of what",
      (g?.recipe.notes ?? [])[0] === 'Each mark is one shop\'s average "baskets a day", before Jul 2023 or from Jul 2023.',
      JSON.stringify(g?.recipe.notes),
    );
    const sites: Row[] = Array.from(
        { length: 24 },
        (_, i): Row => ({ site: i + 1, "metres from the pier": i * 40, "mean_length (mm)": (52 - 0.6 * i + 2 * normal(r)).toFixed(1) }),
      ),
      at = (a: number, b: number) => mean(sites.slice(a, b).map((q) => Number(q["mean_length (mm)"]))),
      z = await picture(
        [file("shells.csv", csv(sites)), report()],
        copy({
          kind: "dots",
          measure: "Shell length",
          unit: "mm",
          rows: [
            ["0 to 280 m", [at(0, 8)]],
            ["320 to 600 m", [at(8, 16)]],
            ["640 to 920 m", [at(16, 24)]],
          ],
          rowIs: "stretch of beach",
          dp: 1,
        }),
      );
    is("a mean for each site: the scale says mean", z.every?.recipe.names[z.every.recipe.y[0]!] === "Mean shell length", say(z));
    const w = WAYS["after less before"]!(rng(500)),
      gain = await picture(w.files, w.copied),
      turn = (s: string) =>
        new TextEncoder().encode(
          new TextDecoder()
            .decode(w.files[0]!.bytes)
            .split("\n")
            .map((l) => {
              const [a, b, c, d] = l.split(",");
              return s === "swap" ? [a, b, d, c].join(",") : l;
            })
            .join("\n"),
        ),
      back = await picture([{ ...w.files[0]!, bytes: turn("swap") }, ...w.files.slice(1)], w.copied);
    for (const [k, x] of [
      ["as typed", gain],
      ["with the columns the other way round", back],
    ] as const)
      is(
        `a change for each, ${k}: later less earlier`,
        (x.every?.recipe.notes ?? [])[0] === 'Gain is "post" minus "pre", for each student.',
        JSON.stringify(x.every?.recipe.notes) + say(x),
      );
    const p = WAYS["two rows a person"]!(rng(500)),
      L = new TextDecoder().decode(p.files[0]!.bytes).split("\n"),
      other = [
        L[0]!,
        ...L.slice(1)
          .reduce<string[][]>((a, l, i) => (i % 2 ? (a.at(-1)!.unshift(l), a) : [...a, [l]]), [])
          .flat(),
      ].join("\n");
    for (const [k, t] of [
      ["as typed", L.join("\n")],
      ["music first", other],
    ] as const) {
      const x = await picture([{ name: "pulse.csv", bytes: new TextEncoder().encode(t) }, ...p.files.slice(1)], p.copied);
      is(
        `two rows a person, ${k}: the note goes the way the numbers go`,
        (x.every?.recipe.notes ?? [])[0] === 'Rise in pulse is "pulse bpm" at music less rest, for each person.',
        JSON.stringify(x.every?.recipe.notes) + say(x),
      );
    }
    const u = WAYS["the upper bands"]!(rng(500)),
      bands = await picture(u.files, u.copied);
    is(
      "several answers under one name: which",
      (bands.every?.recipe.notes ?? [])[0] === '"3 or more times" counts "3 to 4 times" and "5 or more times".',
      JSON.stringify(bands.every?.recipe.notes),
    );
    const f = WAYS["the class is the file"]!(rng(500)),
      two = await picture(f.files, f.copied);
    is(
      "two files read as one: both are named",
      two.every?.recipe.from.file === "class 9X.csv and class 9Y.csv",
      JSON.stringify(two.every?.recipe.from),
    );
  }

  /* A limit this picture has no scale for: the plain picture comes first, and a line says what isn't drawn. */
  {
    const at = async (way: string, limit: Copied["limit"]) => {
        const w = WAYS[way]!(rng(911));
        return picture(w.files, { ...w.copied, limit });
      },
      note = (o: Deep) => (o.every?.recipe.notes ?? [])[0] ?? "";
    const a = await at("part and whole counted", { v: 80, text: "80%", name: "Target", on: "values" });
    is(
      "a target over counted shares: said, and the plain picture first",
      !!a.every && a.show === "plain" && /limit/.test(a.why) && note(a) === 'Not drawn: the line for "Target", 80%.' && !a.every.recipe.guide,
      `${note(a)} | ${say(a)}`,
    );
    const u = process.cpuUsage(),
      z = await at("medians by group and size", { v: 0, text: "0", name: "No time at all", on: "values" }),
      t = process.cpuUsage(u);
    if (z.every) for (const q of [720, 340]) layout(z.every, q);
    is(
      "0 on a scale that goes up in tens: left off, and said",
      z.show === "plain" &&
        note(z) === 'Not drawn: the line for "No time at all", 0 \u00b5s. Each step up this scale is ten times the last, so it never reaches 0.',
      note(z),
    );
    is("and it takes no time", (t.user + t.system) / 1000 < 1500, `${(t.user + t.system) / 1000}`);
    const y = await at("groups by columns", { v: 14, text: "14 cm", name: "Pot rim", on: "values" });
    is(
      "a limit on the scale of the values: drawn",
      y.show === "every" && y.every?.recipe.guide?.kind === "level" && !note(y).startsWith("Not drawn"),
      `${y.show} ${note(y)}`,
    );
    const x = await at("groups by columns", { v: 5, text: "5", name: "Half term", on: "across" });
    is(
      "a limit on names along the bottom of dots: said",
      x.show === "plain" && note(x).startsWith('Not drawn: the line for "Half term", 5'),
      note(x),
    );
  }
  /* A number the write-up leaves blank: its readings are drawn where the picture has a place for them, and spoken of where it hasn't. */
  {
    const w = WAYS["groups by columns"]!(rng(911)),
      gap = w.copied.rows.findIndex((q) => q.name === "Clay"),
      o = await picture(w.files, { ...w.copied, rows: w.copied.rows.map((q, i) => (i === gap ? { ...q, cells: [q.cells[0]!, null] } : q)) });
    is(
      "a blank among groups: said",
      (o.every?.recipe.notes ?? []).includes('Not shown: "Clay, week 5", as the write-up gives no number for it.'),
      JSON.stringify(o.every?.recipe.notes) + say(o),
    );
    const r = rng(14),
      rows: Row[] = Array.from(
        { length: 56 },
        (_, i): Row => ({ night: i + 1, "hours slept": (6.1 + [0, 0.8, 0.3, 1.2][Math.floor(i / 14)]! + 0.3 * normal(r)).toFixed(2) }),
      ),
      part = (k: number) => mean(rows.slice(14 * k, 14 * k + 14).map((q) => Number(q["hours slept"]))),
      c = copy({
        kind: "dots",
        measure: "Mean hours slept",
        rows: [0, 1, 2, 3].map((k) => [`Nights ${14 * k + 1} to ${14 * k + 14}`, [part(k)]]),
        rowIs: "part of the study",
        dp: 2,
      });
    const z = await picture([file("sleep.csv", csv(rows)), report()], { ...c, rows: c.rows.map((q, i) => (i === 2 ? { ...q, cells: [null] } : q)) });
    is(
      "a blank stretch: all its readings, and no level line",
      z.every?.recipe.form === "time" && z.every.data!.rows === 56 && z.every.recipe.steps?.length === 3,
      `${z.every?.data?.rows} ${z.every?.recipe.steps} ${say(z)}`,
    );
  }

  /* Two lines over their readings: one stands out, so each dot can be seen to be one line's or the other's. Three or more with nobody named stay alike. */
  {
    const w = WAYS["medians by group and size"]!(rng(911)),
      [A, B] = w.copied.rows.map((q) => q.name) as [string, string],
      at = w.copied.across[1]!.name,
      lead = async (more: Partial<Copied>) => {
        const r = (await picture(w.files, { ...w.copied, ...more })).every?.recipe;
        return r ? `${r.strong}|${(r.strongs ?? []).join("+")}` : "none";
      };
    /* Until round six the last row led. Nothing says that it is the story, so neither is (ROUND6C, mend 4). */ is(
      "nobody named: neither is the story, and the first copied is the dark one",
      (await lead({ strong: [] })) === `undefined|${A}+${B}`,
      await lead({ strong: [] }),
    );
    is("the note's own line", (await lead({ strong: [], note: { text: "The gap opens here", on: A, at } })) === `${A}|`);
    is("the one the title is about", (await lead({ strong: [A], title: `${A} took longer` })) === `${A}|`);
    is(
      "both named: the first in the title",
      (await lead({ strong: [A, B], title: `${B} beat ${A} at every size` })) === `${B}|` &&
        (await lead({ strong: [B, A], title: `${A} fell behind ${B}` })) === `${A}|`,
      await lead({ strong: [A, B], title: `${B} beat ${A} at every size` }),
    );
    const r = rng(52),
      D = [0, 7, 14, 21, 28],
      S = ["Oats", "Rye", "Maize"],
      rows: Row[] = S.flatMap((s, k) =>
        D.flatMap((d) =>
          Array.from(
            { length: 5 },
            (_, i): Row => ({ tray: `${s[0]}${d}-${i}`, seed: s, day: d, "height mm": (12 + d * (4 + k) + 4 * normal(r)).toFixed(1) }),
          ),
        ),
      ),
      of = (s: string, d: number) => mean(rows.filter((q) => q.seed === s && q.day === d).map((q) => Number(q["height mm"])));
    const c = copy({
        kind: "lines",
        measure: "Mean height",
        unit: "mm",
        rows: S.map((s) => [s, D.map((d) => of(s, d))]),
        across: D.map((d) => `Day ${d}`),
        at: D,
        acrossName: "Day",
        rowIs: "seed",
        dp: 1,
        title: "All three seeds grew every week",
      }),
      f = [file("trays.csv", csv(rows)), report()],
      z = (await picture(f, c)).every?.recipe,
      y = (await picture(f, { ...c, strong: ["Maize", "Rye"], title: "Maize and rye outgrew oats" })).every?.recipe;
    is(
      "three lines and nobody named: all alike",
      z?.form === "cloud" && z.strong === "" && !z.strongs,
      JSON.stringify([z?.form, z?.strong, z?.strongs]),
    );
    is("two of three named: both stand out", y?.strongs?.join("+") === "Maize+Rye", JSON.stringify([y?.strong, y?.strongs]));
  }

  /* A person's name in a remark stays in the file. */
  {
    const r = rng(5),
      rows: Row[] = Array.from(
        { length: 30 },
        (_, i): Row => ({ walker: i + 1, shoe: ["Boot", "Trainer"][i % 2]!, steps: Math.round(6000 + 900 * (i % 2) + 500 * normal(r)), remark: "" }),
      );
    rows[3]!.steps = "";
    rows[3]!.remark = "Priya was off sick";
    const of = (s: string) => mean(rows.filter((q) => q.shoe === s && q.steps !== "").map((q) => Number(q.steps)));
    const o = await picture(
        [file("steps.csv", csv(rows)), report()],
        copy({
          kind: "dots",
          measure: "Mean steps",
          rows: [
            ["Boots", [of("Boot")]],
            ["Trainers", [of("Trainer")]],
          ],
          rowIs: "shoe",
        }),
      ),
      notes = (o.every?.recipe.notes ?? []).join(" ");
    is(
      "a remark with somebody's name isn't repeated",
      !!o.every && !/Priya/.test(notes) && /^1 \w+ with no steps isn't drawn\.$/.test(notes),
      notes || say(o),
    );
  }

  /* One number of six is a slip in the write-up: no picture calls it a match, and the student is asked. */
  {
    const w = WAYS["groups by columns"]!(rng(101)),
      m = await readAll(w.files),
      c0 = w.copied.rows[1]!.cells[0]!,
      off = Number((c0.v + 9).toFixed(1)),
      slip: Copied = {
        ...w.copied,
        rows: w.copied.rows.map((q, i) => (i === 1 ? { ...q, cells: [{ ...c0, v: off, text: off.toFixed(1) }, q.cells[1]!] } : q)),
      },
      b = behind(slip, m)!;
    is("a slip: no deep picture", every(slip, b, m) === null && deep(slip, b, m).show === "plain");
    is("a slip: a question instead", /but pots\.csv works out at/.test(asks(b, slip, m) ?? ""), asks(b, slip, m) ?? "none");
  }

  /* Which picture comes first. */
  {
    const r = rng(31),
      rows: Row[] = Array.from(
        { length: 5000 },
        (_, i): Row => ({
          order: i + 1,
          checkout: ["Old", "New"][i % 2]!,
          "basket £": Math.max(1, 40 + (i % 2 ? 1.1 : 0) + 14 * normal(r)).toFixed(2),
        }),
      ),
      of = (s: string) => mean(rows.filter((q) => q.checkout === s).map((q) => Number(q["basket £"]))),
      put = (title: string) =>
        copy({
          kind: "dots",
          measure: "Average basket",
          unit: "£",
          rows: [
            ["Old checkout", [of("Old")]],
            ["New checkout", [of("New")]],
          ],
          rowIs: "checkout",
          dp: 2,
          title,
        }),
      files = [file("orders.csv", csv(rows)), report("I compared 5,000 orders.")];
    const u = process.cpuUsage(),
      a = await picture(files, put("The new checkout raised the average basket")),
      v = process.cpuUsage(u);
    is("a small gap among 5,000: drawn, and shown second", !!a.every && a.show === "plain", say(a));
    const z = await picture(files, put("The new checkout made no clear difference to the basket"));
    is("no gap is the finding: shown first", !!z.every && z.show === "every", say(z));

    const big = rows.map((q): Row => ({ ...q, "basket £": (Number(q["basket £"]) + (q.checkout === "New" ? 25 : 0)).toFixed(2) })),
      up = (s: string) => mean(big.filter((q) => q.checkout === s).map((q) => Number(q["basket £"]))),
      y = await picture(
        [file("orders.csv", csv(big)), report()],
        copy({
          kind: "dots",
          measure: "Average basket",
          unit: "£",
          rows: [
            ["Old checkout", [up("Old")]],
            ["New checkout", [up("New")]],
          ],
          rowIs: "checkout",
          dp: 2,
        }),
      );
    is("a wide gap among 5,000: shown first", !!y.every && y.show === "every", say(y));
  }
  /* A finding about the slowest tenth doesn't stand on a picture that marks only the middles. */
  {
    const w = WAYS["each row a statistic"]!(rng(500)),
      p90 = w.copied.rows.find((q) => /90/.test(q.name))!,
      o = await picture(w.files, { ...w.copied, strong: [p90.name] }),
      t = await picture(w.files, { ...w.copied, title: `The new queue cut the longest waits to ${p90.cells[1]!.text} s` });
    is("a statistic with no mark: plain first", o.show === "plain" && t.show === "plain" && !!o.every, `${say(o)} ${say(t)}`);
    is(
      "a statistic with no mark: said",
      (o.every?.recipe.notes ?? []).some((n) => /^Not marked: /.test(n)),
      JSON.stringify(o.every?.recipe.notes),
    );
  }

  /* Less is more: a star's magnitude and a finishing place, but not an earthquake or a position in metres. */
  {
    const as = (measure: string, title: string, unit?: string) =>
      turned({ ...copy({ kind: "lines", measure, rows: [["A", [1, 2, 3]]], title, ...(unit ? { unit } : {}) }) });
    is("turned over: magnitude", as("Mean magnitude", "The star fades over nine days"));
    is("turned over: a finishing place", as("Finishing place", "We climbed from last to third"));
    is("not turned over: earthquakes", !as("Magnitude", "Quakes near the fault were stronger"));
    is("not turned over: a position in metres", !as("Position", "The cart came first to rest", "m"));
    const r = rng(8),
      rows: Row[] = Array.from(
        { length: 240 },
        (_, i): Row => ({
          night: i + 1,
          phase: ((i * 0.137) % 1).toFixed(3),
          "mag V": (11 + 0.5 * Math.sin(2 * Math.PI * ((i * 0.137) % 1)) + 0.05 * normal(r)).toFixed(2),
        }),
      ),
      cut = [0, 0.2, 0.4, 0.6, 0.8],
      of = (a: number) => mean(rows.filter((q) => Number(q.phase) >= a && Number(q.phase) < a + 0.2).map((q) => Number(q["mag V"])));
    const o = await picture(
        [file("star.csv", csv(rows)), report("I folded 240 nights of a variable star.")],
        copy({
          kind: "lines",
          measure: "Mean magnitude",
          rows: [["Star", cut.map(of)]],
          across: cut.map((a) => `${a.toFixed(1)} to ${(a + 0.2).toFixed(1)}`),
          acrossName: "Part of the cycle",
          rowIs: "star",
          dp: 2,
          title: "The star is faintest a quarter of the way round",
        }),
      ),
      g = o.every;
    is("a magnitude is marked to be turned over", g?.recipe.flip === true && g.recipe.form === "cloud", say(o));
    if (g) {
      const can = /at the top/i.test(plain(text(g)));
      is(`the drawing ${can ? "turns" : "doesn't turn"} a scale over: CAN.turn has to say so`, CAN.turn === can);
      is("and the picture is shown first only if it does", o.show === (can ? "every" : "plain"), o.why);
    }
  }
  /* Whether the drawing leaves room beside the last column when the scale is of years. */
  {
    const n = 60,
      g: Checked = {
        recipe: RecipeSchema.parse({
          v: 1,
          form: "cloud",
          table: "T1",
          x: "Year",
          y: ["Height"],
          names: { row: "reading", Year: "Year", Height: "Height" },
          title: "Heights by year",
          facts: [],
          stated: [],
          minis: [],
          from: { kind: "csv", file: "a.csv" },
          origin: "code",
          misses: [],
          centre: "mean",
        }),
        data: {
          v: 1,
          id: "T1",
          rows: n,
          cols: [
            { name: "Year", type: "date", v: Array.from({ length: n }, (_, i) => Date.UTC(2019 + (i % 5), 0, 1) / 864e5) },
            { name: "Height", type: "number", dp: 0, v: Array.from({ length: n }, (_, i) => 10 + (i % 5) + (i % 3)) },
          ],
        } as unknown as Checked["data"],
      };
    let right = NaN,
      wide = 720;
    try {
      const s = layout(g, 720).svg;
      wide = Number(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+)/.exec(s)?.[1] ?? 720);
      right = Math.max(...[...s.matchAll(/M([\d.]+) [\d.]+h\.01/g)].map((m) => Number(m[1])));
    } catch {
      right = Infinity;
    }
    const room = right < wide - 8;
    is(`the drawing ${room ? "leaves" : "doesn't leave"} room beside the last year (${right} of ${wide}): CAN.days has to say so`, CAN.days === room);
  }

  /* Names that would break a slice: signs, " and ", more letters than a name may have, the measure's own name. */
  {
    const r = rng(77),
      codes = ["a", "b", "c", "d"],
      names = ["Salt and vinegar", "pH < 7 = acid", "The very longest name that anybody has ever given to a treatment in a school project", "Crunch"],
      rows: Row[] = Array.from(
        { length: 64 },
        (_, i): Row => ({ crisp: i + 1, type: codes[i % 4]!, crunch: (50 + 5 * (i % 4) + 2 * normal(r)).toFixed(1) }),
      ),
      of = (k: string) => mean(rows.filter((q) => q.type === k).map((q) => Number(q.crunch)));
    const o = await picture(
        [file("crisps.csv", csv(rows)), report()],
        copy({ kind: "dots", measure: "Crunch", rows: codes.map((k, i) => [names[i]!, [of(k)]]), rowIs: "flavour", dp: 1 }),
      ),
      g = o.every;
    is("awkward names: drawn", g?.recipe.form === "marks", say(o));
    if (g) {
      const levels = g.data!.cols.find((c) => c.name === g.recipe.by)!.levels!;
      is("awkward names: in the write-up's own words", levels.join("|") === names.join("|"), levels.join("|"));
      is("awkward names: the measure keeps its name on the page", Object.values(g.recipe.names).includes("Crunch"), JSON.stringify(g.recipe.names));
      is(
        "awkward names: every average is right",
        codes.every((k, i) => Math.abs(drawnAt(g, "mean", names[i]) - of(k)) < 0.01),
      );
    }
    const s = await picture([file("crisps.csv", csv(rows)), report()], {
      ...copy({ kind: "lines", measure: "Crunch and = snap", rows: [["All", codes.map(of)]], dp: 1 }),
      across: names.map((name) => ({ name })),
    });
    is("awkward names across: drawn", !!s.every, say(s));
  }

  /* A title the averages bear out is kept in the student's words, and one the readings deny isn't. */
  {
    const r = rng(9),
      rows: Row[] = Array.from(
        { length: 24 },
        (_, i): Row => ({ beam: `B${i + 1}`, glue: ["Hide", "Epoxy"][i % 2]!, "load kN": (22 + 5 * (i % 2) + 1.4 * normal(r)).toFixed(1) }),
      );
    rows[4]!["load kN"] = "17.2";
    const of = (g: string) => mean(rows.filter((q) => q.glue === g).map((q) => Number(q["load kN"]))),
      put = (title: string): Copied => ({
        ...copy({
          kind: "dots",
          measure: "Mean load",
          unit: "kN",
          rows: [
            ["Hide glue", [of("Hide")]],
            ["Epoxy", [of("Epoxy")]],
          ],
          rowIs: "glue",
          dp: 1,
          title,
        }),
        limit: { v: 20, text: "20", name: "Design load", on: "values" },
      }),
      files = [file("beams.csv", csv(rows)), report("I loaded 24 glued beams until they broke. The design load was 20 kN.")];
    const a = await picture(files, put("Epoxy joints outdid hide glue")),
      z = await picture(files, put("Every beam passed the design load of 20 kN"));
    is("a title in the student's words stands", a.every?.recipe.title === "Epoxy joints outdid hide glue", say(a));
    is("a title one beam denies doesn't", !!z.every && !/Every beam/.test(z.every.recipe.title), say(z));
    is(
      "the limit is drawn",
      a.every?.recipe.guide?.kind === "level" &&
        a.every.recipe.guide.name === "Design load 20 kN" &&
        /Design load 20\s?kN/.test(plain(text(a.every!))),
      JSON.stringify(a.every?.recipe.guide),
    );
  }

  /* Each of the yeses a dot: 9 of the 30 late buses, filled in their own row and open in the others'. */
  {
    const rows: Row[] = Array.from({ length: 150 }, (_, i): Row => ({ bus: i + 1, route: ["12", "31", "76"][i % 3]!, late: i % 5 ? "no" : "yes" })),
      late = rows.filter((q) => q.late === "yes"),
      R = ["12", "31", "76"],
      o = await picture(
        [file("buses.csv", csv(rows)), report("Thirty buses were late.")],
        copy({
          kind: "shares",
          measure: "Late buses",
          rows: R.map((k) => [`Route ${k}`, [late.filter((q) => q.route === k).length, late.length]]),
          across: ["Late on this route", "All late buses"],
          rowIs: "route",
        }),
      );
    is("a share of the yeses: a guess from three equal numbers isn't drawn unless it's sure", !o.every || o.every.data!.rows === 90, say(o));
    const w = WAYS["a share of all the yeses"]!(rng(9000 + 41 * 3));
    let drawn = 0;
    for (let k = 0; k < 20; k++) {
      const q = WAYS["a share of all the yeses"]!(rng(9000 + 41 * k)),
        p = await picture(q.files, q.copied);
      if (!p.every) continue;
      drawn++;
      const all = q.copied.rows[0]!.cells[1]!.v,
        d = p.every.data!,
        x = d.cols.find((c) => c.name === p.every!.recipe.x)!,
        y = d.cols.find((c) => c.name === p.every!.recipe.y[0])!;
      is(
        `a share of the yeses (${k}): each group's own are filled`,
        d.rows === all * 3 &&
          q.copied.rows.every((row, i) => x.v!.filter((l, z) => l === i && y.levels![y.v![z]!] === "Yes").length === row.cells[0]!.v),
        say(p),
      );
    }
    is("a share of the yeses: drawn where there are few enough", drawn > 0 && !!w, `${drawn}`);
  }

  /* Percentages of a yes-or-no column: each patient a dot, and the copied percentages printed beside their counts. */
  {
    const r = rng(4),
      S = ["Email", "Text", "Letter"],
      visits = (n: number) =>
        Array.from({ length: n }, (_, i): Row => {
          const s = S[i % 3]!;
          return { patient: i + 1, reminder: s, attended: r() < (s === "Text" ? 0.86 : 0.62) ? "yes" : "no" };
        }),
      share = (rows: Row[], s: string) => {
        const q = rows.filter((x) => x.reminder === s);
        return (100 * q.filter((x) => x.attended === "yes").length) / q.length;
      };
    const ask = (rows: Row[], note: string): Copied => ({
        ...copy({
          kind: "dots",
          measure: "Patients who came",
          unit: "%",
          rows: S.map((s) => [s, [share(rows, s)]]),
          rowIs: "reminder",
          dp: 1,
          title: `A text got ${share(rows, "Text").toFixed(1)}% of patients to come`,
        }),
        strong: ["Text"],
        note: { text: note, on: "Text", at: "" },
      }),
      few = visits(114),
      g = await picture([file("appointments.csv", csv(few)), report()], ask(few, "Best of the three")),
      e = g.every,
      html = e ? plain(text(e)) : "";
    is("percentages: each patient a dot", e?.recipe.form === "shares" && e.data!.rows === 114, say(g));
    is(
      "percentages: printed as the write-up has them, with their counts",
      S.every((s) => {
        const n = few.filter((x) => x.reminder === s);
        return html.includes(`${share(few, s).toFixed(1)}%`) && html.includes(`${n.filter((x) => x.attended === "yes").length} of ${n.length}`);
      }),
      html.slice(0, 400),
    );
    is(
      "percentages: the note stands by its own group",
      e?.recipe.note === "Best of the three" && e.recipe.noteOn === "Reminder = Text and Patients who came = Yes",
      `${e?.recipe.note} | ${e?.recipe.noteOn}`,
    );
    const z = await picture([file("appointments.csv", csv(few)), report()], ask(few, "Everybody came"));
    is("percentages: everybody didn't", !!z.every && !z.every.recipe.note && !z.every.recipe.noteOn, `${z.every?.recipe.note}`);
    const lots = visits(MOST.cases + 40),
      y = await picture([file("appointments.csv", csv(lots)), report()], ask(lots, ""));
    is("percentages: over 200, the share alone", y.b?.stat === "share" && !y.every, say(y));
  }

  /* Counts copied and percentages in the title: the picture prints both, so the title can be found in it. */
  {
    const F = ["Ground floor", "First floor", "Second floor"],
      early = [12, 18, 25],
      rows = F.flatMap((f, k) =>
        Array.from(
          { length: 31 },
          (_, i): Row => ({ parcel: `P${k * 31 + i + 1}`, floor: f, "arrived by noon": (i * 7) % 31 < early[k]! ? "Yes" : "No" }),
        ),
      ),
      ask = (title: string, n = early) =>
        copy({
          kind: "shares",
          measure: "Parcels that arrived by noon",
          rows: F.map((f, k) => [f, [n[k]!, 31]]),
          across: ["Arrived by noon", "Parcels"],
          rowIs: "floor",
          title,
        }),
      put = (title: string) => picture([file("parcels.csv", csv(rows)), report()], ask(title));
    const slots = (o: Deep) =>
        [...(o.every?.recipe.title ?? "").matchAll(/\{(F\d+)\}/g)]
          .map(([, id]) => o.every!.recipe.facts.find((f) => f.id === id)!)
          .map((f) => `${f.kind} ${f.text} ${f.where}`),
      a = await put("Early parcels rose by floor, from 39% to 81%"),
      html = a.every ? plain(text(a.every)).split("How the data was read")[0]! : "";
    is(
      "counts, percentages in the title: they are the rows' own",
      slots(a).join(" | ") === "share 39% Floor = Ground floor and Arrived by noon = Yes | share 81% Floor = Second floor and Arrived by noon = Yes",
      slots(a).join(" | ") || say(a),
    );
    is(
      "counts, percentages in the title: both are printed, to its places",
      ["39%", "58%", "81%"].every((t) => html.includes(t)) && !/38\.7|80\.6/.test(html) && /from 39% to 81%/.test(html),
      html.slice(0, 400),
    );
    const b = await put("Early parcels rose by floor, from 38.7% to 80.6%");
    is(
      "counts, a finer title: a finer picture",
      slots(b)
        .map((x) => x.split(" ")[1])
        .join() === "38.7%,80.6%" && plain(text(b.every!)).includes("58.1%"),
      slots(b).join(" | ") || say(b),
    );
    for (const t of ["Early parcels rose by floor, about 45% more upstairs", "Early parcels rose by floor, past the 50% we hoped for"]) {
      const o = await put(t);
      is(
        `"${t.slice(30)}" is no row's share, and isn't made one`,
        !!o.every && !slots(o).some((x) => x.startsWith("share")),
        slots(o).join(" | ") || say(o),
      );
    }
    const two = [12, 12, 25],
      same = rows.map((q, i): Row => ({ ...q, "arrived by noon": ((i % 31) * 7) % 31 < two[Math.floor(i / 31)]! ? "Yes" : "No" })),
      o = await picture([file("parcels.csv", csv(same)), report()], ask("Upstairs did best; the others stood at 39%", two));
    is("a percentage two rows share belongs to neither", !!o.every && !slots(o).some((x) => x.startsWith("share")), slots(o).join(" | ") || say(o));
  }
  /* Totals by stage through time, with a title that rounds: the level lines go by it. */
  {
    const r = rng(31),
      rows = Array.from({ length: 24 }, (_, i): Row => {
        const seen = 30 + Math.floor(r() * 20),
          p = i < 8 ? 0.57 : i < 16 ? 0.8 : 0.7;
        return { week: i + 1, "forms returned": Math.min(seen, Math.round(seen * (p + 0.05 * normal(r)))), "forms sent": seen };
      }),
      of = (a: number, b: number): [number, number] => {
        const q = rows.filter((x) => Number(x.week) >= a && Number(x.week) <= b),
          s = (k: string) => q.reduce((n, x) => n + Number(x[k]), 0);
        return [s("forms returned"), s("forms sent")];
      },
      P: [string, number, number][] = [
        ["Weeks 1 to 8", 1, 8],
        ["Weeks 9 to 16", 9, 16],
        ["Weeks 17 to 24", 17, 24],
      ],
      pc = (k: number, dp: number) => {
        const [a, b] = of(P[k]![1], P[k]![2]);
        return `${((100 * a) / b).toFixed(dp)}%`;
      };
    const put = (title: string) =>
        picture(
          [file("forms.csv", csv(rows)), report()],
          copy({
            kind: "shares",
            measure: "Forms returned",
            rows: P.map(([n, a, b]) => [n, of(a, b)]),
            across: ["Forms returned", "Forms sent"],
            rowIs: "stage",
            title,
          }),
        ),
      a = await put(`Returns rose from ${pc(0, 0)} to ${pc(1, 0)} with the reminder, then slipped`),
      b = await put("Returns rose with the reminder, then slipped"),
      svg = (o: Deep) => (o.every ? plain(layout(o.every, 720).svg) : say(o));
    is(
      "stages: as the title rounds them",
      a.every?.recipe.form === "shares" && [0, 1, 2].every((k) => svg(a).includes(pc(k, 0)) && !svg(a).includes(pc(k, 1))),
      svg(a).slice(0, 400),
    );
    is(
      "stages: to one place where it doesn't",
      [0, 1, 2].every((k) => svg(b).includes(pc(k, 1))),
      svg(b).slice(0, 400),
    );
  }

  /* A stretch is named where its line stands, when its name says what the scale can't. */
  {
    for (const [name, x, want] of [
      ["In the town (Chapters 1 to 7)", "Chapter", "In the town"],
      ["Before (wk 1-10)", "Wk no.", "Before"],
      ["Weeks 11-18", "Wk no.", ""],
      ["0-150 m", "Distance along the beach", ""],
      ["May to July", "Date", ""],
      ["Weeks 1\u201310: baseline", "Week", "Baseline"],
      ["Under 30 min", "Journey time", ""],
      ["Before the card", "Date", "Before the card"],
      ["26 or more", "Autumn score", ""],
      ["Term 1 (Sept-Dec)", "Date", "Term 1"],
    ] as const)
      is(`a stretch called "${name}" along ${x}: ${want || "the scale says it"}`, beyond(name, x) === want, beyond(name, x));
    const r = rng(21),
      rows = Array.from(
        { length: 36 },
        (_, i): Row => ({
          night: i + 1,
          "hours slept": (i < 14 ? 6.1 + 0.4 * normal(r) : i < 26 ? 7.2 + 0.4 * normal(r) : 6.8 + 0.4 * normal(r)).toFixed(1),
        }),
      ),
      of = (a: number, b: number) => mean(rows.filter((q) => Number(q.night) >= a && Number(q.night) <= b).map((q) => Number(q["hours slept"]))),
      parts: [string, number, number][] = [
        ["Usual routine (nights 1 to 14)", 1, 14],
        ["Phone in the kitchen (nights 15 to 26)", 15, 26],
        ["Nights 27 to 36", 27, 36],
      ];
    const o = await picture(
        [file("sleep.csv", csv(rows)), report()],
        copy({
          kind: "dots",
          measure: "Mean hours slept",
          rows: parts.map(([n, a, b]) => [n, [of(a, b)]]),
          rowIs: "part of the study",
          dp: 1,
          title: "Sleep rose with the phone in the kitchen, then slipped a little",
        }),
      ),
      g = o.every,
      svg = g ? plain(layout(g, 720).svg) : "";
    is("stretches: a line for each", g?.recipe.form === "time" && g.recipe.steps?.length === 3, say(o));
    is(
      "stretches: named in the picture",
      CAN.names
        ? /Usual routine/.test(svg) && /Phone in the kitchen/.test(svg)
        : svg.includes(`Usual routine ${of(1, 14).toFixed(1)}`) && svg.includes(`Phone in the kitchen ${of(15, 26).toFixed(1)}`),
      svg.slice(0, 500),
    );
    is("stretches: nothing said twice", !/Nights 27/.test(svg), svg.slice(0, 500));
    // Whether the drawing prints a name the recipe holds for a level line.
    if (g) {
      const id = g.recipe.steps![0]!.replace(/a$/, ""),
        svg2 = plain(layout({ ...g, recipe: { ...g.recipe, steps: [id], names: { ...g.recipe.names, [id]: "Zebra crossing" } } }, 720).svg),
        can = /Zebra crossing/.test(svg2);
      is(`the drawing ${can ? "prints" : "doesn't print"} a level line's own name: CAN.names has to say so`, CAN.names === can, svg2.slice(0, 300));
    }
  }

  /* Numbers print as the write-up has them, and rounded only where the title rounds them. */
  {
    const r = rng(14),
      rows = Array.from(
        { length: 60 },
        (_, i): Row => ({
          run: i + 1,
          engine: ["Old", "New"][i % 2]!,
          "burn time s": (i % 2 ? 287 + 30 * normal(r) : 402 + 30 * normal(r)).toFixed(1),
        }),
      ),
      of = (s: string) => mean(rows.filter((q) => q.engine === s).map((q) => Number(q["burn time s"]))),
      put = (title: string) =>
        copy({
          kind: "dots",
          measure: "Mean burn time",
          unit: "s",
          rows: [
            ["Old engine", [of("Old")]],
            ["New engine", [of("New")]],
          ],
          rowIs: "engine",
          dp: 2,
          title,
        }),
      files = [file("burns.csv", csv(rows)), report()];
    const a = await picture(files, put(`The new engine cut the burn from ${of("Old").toFixed(0)} s to ${of("New").toFixed(0)} s`)),
      b = await picture(files, put("The new engine burned for less time")),
      told = (o: Deep) =>
        (o.every?.recipe.facts ?? [])
          .filter((f) => f.kind === "mean")
          .map((f) => f.say ?? f.text)
          .sort()
          .join(" | ");
    is(
      "numbers: as the title rounds them",
      told(a) ===
        ["Old", "New"]
          .map((s) => `${of(s).toFixed(0)} s`)
          .sort()
          .join(" | "),
      told(a),
    );
    is(
      "numbers: as they were written where it doesn't",
      told(b) ===
        ["Old", "New"]
          .map((s) => `${of(s).toFixed(2)} s`)
          .sort()
          .join(" | "),
      told(b),
    );
    const c = await picture(files, put(`The new engine burned for ${of("New").toFixed(2)} s`));
    is("numbers: whole in the title, whole on the picture", told(c) === told(b), told(c));
  }

  /* Five lines of eight points are forty numbers, more than a recipe holds: the ones the words name are kept. */
  {
    const r = rng(52),
      D = [0, 5, 10, 15, 20, 25, 30, 35],
      S = ["Oats", "Rye", "Barley", "Maize", "Wheat"],
      rows: Row[] = S.flatMap((s, k) =>
        D.flatMap((d) =>
          Array.from(
            { length: 4 },
            (_, i): Row => ({ tray: `${s[0]}${d}-${i}`, seed: s, days: d, "height mm": (2 + d * (3 + k * 0.7) + 2.5 * normal(r)).toFixed(1) }),
          ),
        ),
      ),
      of = (s: string, d: number) => mean(rows.filter((q) => q.seed === s && q.days === d).map((q) => Number(q["height mm"]))),
      last = of("Wheat", 35).toFixed(1);
    const o = await picture(
        [file("trays.csv", csv(rows)), report()],
        copy({
          kind: "lines",
          measure: "Mean height",
          unit: "mm",
          rows: S.map((s) => [s, D.map((d) => of(s, d))]),
          across: D.map(String),
          at: D,
          acrossName: "Days",
          rowIs: "seed",
          dp: 1,
          title: `Wheat grew tallest, to ${last} mm by day 35`,
        }),
      ),
      g = o.every;
    is(
      "forty numbers: drawn, with the title's own number kept",
      g?.recipe.form === "cloud" && g.recipe.facts.length <= 24 && plain(text(g)).includes(`${last} mm`) && g.data!.rows === 160,
      say(o),
    );
  }

  /* The model named a view of a long file in place of rows: round four's checks hold it to the file. */
  {
    const r = rng(64),
      rows: Row[] = Array.from(
        { length: 90 },
        (_, i): Row => ({ trip: i + 1, bike: 1 + (i % 2), minutes: (24 - 3 * (i % 2) + 2.5 * normal(r)).toFixed(1) }),
      ),
      m = await readAll([file("trips.csv", csv(rows)), report("I timed 90 trips on two bikes. The electric bike was quicker.")]),
      t = m.tables[0]!,
      o = fromFile(
        {
          table: t.id,
          form: "marks",
          x: "",
          y: ["minutes"],
          by: "bike",
          groups: [
            { code: "1", name: "Pedal bike" },
            { code: "2", name: "Electric bike" },
          ],
        },
        { title: "The electric bike was quicker" },
        m,
      );
    is(
      "a view of a file: drawn as it was asked for",
      o.every?.recipe.form === "marks" && o.every.recipe.by === "bike" && o.every.data?.rows === 90,
      JSON.stringify({ q: o.questions, m: o.misses, f: o.every?.recipe.form, n: o.every?.data?.rows }),
    );
    is(
      "a view of a file: under the names given",
      !!o.every && /Electric bike/.test(plain(text(o.every)).replace("The electric bike was quicker", "")),
      JSON.stringify(o.every?.data?.cols.map((c) => c.levels)),
    );
    is("no file named: nothing", fromFile({ table: "", form: "", x: "", y: [], by: "", groups: [] }, { title: "" }, m).every === null);
  }

  /* The same twice over. */
  {
    const w = WAYS["groups by columns"]!(rng(3)),
      one = JSON.stringify((await picture(w.files, w.copied)).every),
      two = JSON.stringify((await picture(w.files, w.copied)).every);
    is("the same files give the same picture", one === two);
  }
});
