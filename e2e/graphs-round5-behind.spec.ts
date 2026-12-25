import { test } from "@playwright/test";
import { WORK, above, apart, asks, behind, hunt } from "../lib/graphs/behind";
import { deep } from "../lib/graphs/every";
import { readAll, type Material } from "../lib/graphs/read-all";
import { type Copied } from "../lib/graphs/plan";
import { is } from "./graphs";
import { DRESS, dressed } from "./fixtures/graphs/cases/round5-dressed";
import { rubbish } from "./fixtures/graphs/cases/round5-rubbish";
import { randomCopied, randomFile, rng, type Null } from "./fixtures/graphs/cases/round5-random";
import { WAYS, copy, csv, file, mean, type Row } from "./fixtures/graphs/cases/round5-ways";

test("the search for the readings behind the copied numbers, and what it must not find", async () => {
  test.setTimeout(240_000);
  /** The hunt for the readings behind a write-up's numbers: it finds the right ones in every way a file may be split, and luck doesn't pass for a match. FILES=200 runs the long version. */
  const text = (s: string) => new TextEncoder().encode(s),
    files = Number(process.env.FILES ?? 45);

  /* Each way of splitting a file, with numbers worked out from it the plain way. */
  for (const [name, make] of Object.entries(WAYS))
    for (const seed of [101, 404]) {
      const w = make(rng(seed)),
        b = behind(w.copied, await readAll(w.files));
      is(
        `${name} (${seed}): found`,
        !!b && b.hit === b.of && b.stat === w.stat && b.y.some((y) => y.toLowerCase().includes(w.y.toLowerCase())),
        JSON.stringify(b && { ...b, made: undefined })?.slice(0, 300) ?? "nothing",
      );
    }

  /* The same projects as people really have them: headings joined up or numbered, rows in another order, a unit in every cell. The same rows have to come back. */
  {
    const rows = (c: Copied, m: Material) => {
      const b = behind(c, m),
        a = b && !b.miss && apart(b, c, m),
        up = (b?.scale ?? 1) < 0 ? -1 : 1;
      return a
        ? JSON.stringify([
            b.stat,
            a.cells.map((x) => [
              x.i,
              x.j,
              x.rows.length,
              x.y?.num ? Number((up * x.rows.reduce((q, i) => q + (x.y!.num![i] || 0), 0)).toPrecision(9)) : 0,
            ]),
          ])
        : "nothing";
    };
    const all = Object.entries(DRESS);
    let k = 0;
    for (const [name, make] of Object.entries(WAYS)) {
      const w = make(rng(911)),
        was = rows(w.copied, await readAll(w.files));
      for (let q = 0; q < 3; q++) {
        const [style, d] = all[k++ % all.length]!,
          z = dressed(w, d, 5 + k),
          now = rows(z.copied, await readAll(z.files));
        is(`${name}, ${style}: the same rows`, was !== "nothing" && now === was, `${now.slice(0, 200)} was ${was.slice(0, 200)}`);
      }
    }
  }
  /* "a day before" and "a day after" are two columns of one thing, whatever short words stand in both. */
  {
    const r = rng(77),
      late = Array.from({ length: 16 }, (_, i) => i % 2 === 1),
      rows: Row[] = late.map(
        (l, i): Row => ({
          shop: `Shop ${i + 1}`,
          "opens late": l ? "yes" : "no",
          "baskets a day before": (40 + 6 * r()).toFixed(1),
          "baskets a day after": (40 + (l ? 8 : 0) + 6 * r()).toFixed(1),
        }),
      ),
      of = (l: string, k: string) => mean(rows.filter((q) => q["opens late"] === l).map((q) => Number(q[k])));
    const b = behind(
      copy({
        kind: "pairs",
        measure: "Baskets sold a day",
        rows: [
          ["Late shops", [of("yes", "baskets a day before"), of("yes", "baskets a day after")]],
          ["Other shops", [of("no", "baskets a day before"), of("no", "baskets a day after")]],
        ],
        across: ["Before 1 July", "From 1 July"],
        rowIs: "shop group",
        dp: 2,
      }),
      await readAll([file("shops.csv", csv(rows))]),
    );
    is("before and after a day", b?.across?.kind === "columns" && b.hit === 4, JSON.stringify(b && { ...b, made: undefined }));
  }
  /* "List n = 16" and "List n = 64" are told apart by that number and nothing else, so it stays in the name. "Members (n = 23)" is Members. */
  {
    const r = rng(640),
      N = [16, 64, 256],
      rows: Row[] = Array.from(
        { length: 60 },
        (_, i): Row => ({
          run: i + 1,
          n: N[i % 3]!,
          sorter: ["Merge", "Insertion"][Math.floor(i / 3) % 2]!,
          "time ms": (0.04 * N[i % 3]! + 1.2 * r()).toFixed(2),
        }),
      ),
      of = (n: number) => mean(rows.filter((q) => q.n === n).map((q) => Number(q["time ms"])));
    const b = behind(
      copy({ kind: "dots", measure: "Mean time", unit: "ms", rows: N.map((n) => [`List n = ${n}`, [of(n)]]), rowIs: "length of list", dp: 2 }),
      await readAll([file("sorts.csv", csv(rows))]),
    );
    is(
      "List n = 16, n = 64, n = 256: three rows, each its own",
      !!b && b.hit === 3 && !!b.rows && "col" in b.rows && b.rows.col === "n",
      JSON.stringify(b && { ...b, made: undefined }),
    );
    const w = WAYS["groups by columns"]!(rng(101)),
      c: Copied = { ...w.copied, rows: w.copied.rows.map((q, i) => ({ ...q, name: `${q.name} (n = ${20 + i})` })) },
      z = behind(c, await readAll(w.files));
    is("a name with its count is the name", !!z && z.hit === z.of, JSON.stringify(z && { ...z, made: undefined }));
  }
  /* A unit nobody listed, typed in every cell, is still a unit. A few numbers of days are names of sets. */
  {
    const r = rng(12),
      rows: Row[] = Array.from(
        { length: 48 },
        (_, i): Row => ({
          tyre: i + 1,
          valve: ["Presta", "Schrader"][i % 2]!,
          pressure: `${(61 + 9 * (i % 2) + 5 * r()).toFixed(1)} psi`,
          stored: `${[7, 14, 28][i % 3]} d`,
        }),
      ),
      m = await readAll([file("tyres.csv", csv(rows))]),
      of = (v: string) => mean(rows.filter((q) => q.valve === v).map((q) => parseFloat(String(q.pressure)))),
      at = (n: string) => m.tables[0]!.cols.find((c) => c.name === n)!;
    is(
      "34 psi in every cell: a number and its unit",
      at("pressure").type === "number" && at("pressure").unit === "psi",
      `${at("pressure").type} ${at("pressure").unit}`,
    );
    is("7 d, 14 d and 28 d: names", !!at("stored").levels && at("stored").levels!.length === 3, `${at("stored").type} ${at("stored").levels}`);
    const b = behind(
      copy({
        kind: "dots",
        measure: "Mean pressure",
        unit: "psi",
        rows: [
          ["Presta", [of("Presta")]],
          ["Schrader", [of("Schrader")]],
        ],
        rowIs: "valve",
        dp: 1,
      }),
      m,
    );
    is("and its averages are found", b?.y[0] === "pressure" && b.hit === 2, JSON.stringify(b));
  }

  /* A racing team is a constructor, and a plain object answers to that word too. A heading may be a sign. */
  {
    const r = rng(5),
      T = ["Red", "Blue", "Constructor"],
      lap = Array.from({ length: 45 }, (_, i) => ({ t: T[i % 3]!, s: (80 + 3 * (i % 3) + 2 * r()).toFixed(2) })),
      rows = T.map((t): [string, number[]] => [t, [mean(lap.filter((q) => q.t === t).map((q) => Number(q.s)))]]);
    for (const [h1, h2] of [
      ["Constructor", "lap s"],
      ["team", "constructor"],
      ["toString", "valueOf"],
      ["__proto__", "lap s"],
      ["team", "__proto__"],
      ["*", "[a"],
      ["(", "\\"],
    ]) {
      const m = await readAll([
          { name: "laps.csv", bytes: text(`lap,${h1},${h2}\n${lap.map((q, i) => `${i + 1},${q.t},${q.s}`).join("\n")}\n`) },
          { name: "report.md", bytes: text("# Laps\n\nI timed 45 laps for three teams. The constructor mattered most.\n") },
        ]),
        c = copy({ kind: "dots", measure: h2 === "lap s" ? "Mean lap time" : `Mean ${h2}`, rows, rowIs: h1!, dp: 2 }),
        b = behind(c, m);
      is(`"${h1}" and "${h2}" as headings: found and drawn`, b?.hit === 3 && !!deep(c, b, m).every, JSON.stringify(b && { ...b, made: undefined }));
    }
  }
  /* Whatever a folder or an answer holds, nothing throws: this runs in the person's own browser. */
  {
    const R = rubbish(rng(31)),
      ways = Object.values(WAYS);
    let n = 0,
      drew = 0,
      threw = "";
    for (let k = 0; k < 240; k++) {
      const w = k % 2 ? R.pick(ways)(rng(k + 1)) : null,
        lot = w ? (k % 5 ? w.files : [...w.files, R.file()]) : Array.from({ length: 1 + (k % 3) }, R.file);
      let c: Copied | undefined;
      try {
        const m = await readAll(lot);
        for (let j = 0; j < 3; j++) {
          c = R.answer(w?.copied);
          n++;
          const b = behind(c, m);
          if (!b) continue;
          asks(b, c, m);
          if (deep(c, b, m).every) drew++;
        }
      } catch (e) {
        threw ||= `${(e as Error).message} on ${JSON.stringify(c ?? lot.map((f) => new TextDecoder().decode(f.bytes).slice(0, 120))).slice(0, 300)}`;
      }
    }
    is(`${n} odd answers, ${drew} of them drawn: nothing throws`, !threw && drew > 20, threw || `${drew}`);
    const w = WAYS["groups by columns"]!(rng(101)),
      m = await readAll(w.files),
      put = (f: (c: Copied) => void) => {
        const c = structuredClone(w.copied);
        f(c);
        return behind(c, m);
      };
    is(
      "a number that isn't one: no match",
      !put((c) => {
        c.rows[0]!.cells[0]!.v = Infinity;
      }) &&
        !put((c) => {
          c.rows[0]!.cells[0]!.v = NaN;
        }),
    );
    is(
      "more numbers than names over them: no match",
      !put((c) => {
        c.rows[0]!.cells.push({ v: 1, dp: 0, text: "1" });
      }),
    );
    is(
      "a row cut short is a row with a gap",
      put((c) => {
        c.rows[0]!.cells.pop();
      })?.of ===
        w.copied.rows.length * 2 - 1,
    );
    is(
      "shares with no names over them: no match",
      !put((c) => {
        c.kind = "shares";
        c.across = [];
        for (const q of c.rows) q.cells.length = 1;
      }),
    );
  }

  /* One number of six is a slip: found, not called a match, and asked about in plain words. */
  {
    const w = WAYS["groups by columns"]!(rng(101)),
      m = await readAll(w.files),
      right = w.copied.rows[1]!.cells[0]!,
      slip: Copied = {
        ...w.copied,
        rows: w.copied.rows.map((r, i) =>
          i !== 1 ? r : { ...r, cells: [{ ...right, v: Number((right.v + 9).toFixed(1)), text: (right.v + 9).toFixed(1) }, r.cells[1]!] },
        ),
      },
      b = behind(slip, m);
    is("a slip: five of six come back", b?.hit === 5 && b.of === 6, JSON.stringify(b));
    is(
      "a slip: which one, and what the file gives",
      b?.miss?.row === 1 && b.miss.col === 0 && Math.abs(b.miss.v - right.v) < 0.051,
      JSON.stringify(b?.miss),
    );
    const q = b && asks(b, slip, m);
    is(
      "a slip: asked in plain words",
      q === `Your write-up gives ${(right.v + 9).toFixed(1)} cm for Sand, Week 2, but pots.csv works out at ${right.text} cm. Which is right?`,
      q ?? "no question",
    );
    const two: Copied = { ...slip, rows: slip.rows.map((r, i) => (i ? r : { ...r, cells: [{ ...r.cells[0]!, v: 3.3, text: "3.3" }, r.cells[1]!] })) };
    is("two slips: nothing is said", !behind(two, m));
  }
  /* A number in brackets: a loss in a set of accounts, an aside in a sentence. The file says which, and nobody is asked. */
  {
    const w = WAYS["groups by columns"]!(rng(101)),
      m = await readAll(w.files),
      aside: Copied = {
        ...w.copied,
        rows: w.copied.rows.map((r, i) =>
          i !== 1 ? r : { ...r, cells: [{ ...r.cells[0]!, v: -r.cells[0]!.v, text: `(${r.cells[0]!.text})` }, r.cells[1]!] },
        ),
      },
      b = behind(aside, m);
    is("brackets: an aside is put right", !!b && b.hit === b.of && !b.miss && b.above === true, JSON.stringify(b));
    is(
      "brackets: the number without them",
      !!b &&
        above(aside).rows[1]!.cells[0]!.v === w.copied.rows[1]!.cells[0]!.v &&
        !/\(/.test(above(aside).rows[1]!.cells[0]!.text) &&
        deep(aside, b, m).every !== null,
    );
    const r = rng(6),
      sites = ["Hove", "Lancing", "Shoreham"],
      lines = Array.from({ length: 48 }, (_, i) => `${i + 1},${sites[i % 3]},${((i % 3) * 4 - 6 + 2 * (r() - 0.5)).toFixed(2)}`),
      v = sites.map((s) => {
        const q = lines.filter((l) => l.includes(s)).map((l) => Number(l.split(",")[2]));
        return q.reduce((a, x) => a + x, 0) / q.length;
      }),
      c: Copied = {
        kind: "dots",
        measure: "Mean weekly profit",
        unit: "\u00a3",
        across: [],
        rows: sites.map((name, i) => ({
          name,
          cells: [{ v: Number(v[i]!.toFixed(2)), dp: 2, text: v[i]! < 0 ? `(${(-v[i]!).toFixed(2)})` : v[i]!.toFixed(2) }],
        })),
        rowIs: "shop",
        rowsAre: "shops",
        strong: [],
        title: "Only Shoreham made money",
        from: { kind: "typed", file: "report.md" },
        leftOut: [],
      },
      z = behind(c, await readAll([{ name: "weeks.csv", bytes: text(`week,shop,profit (\u00a3)\n${lines.join("\n")}\n`) }]));
    is("brackets: a loss stays a loss", !!z && z.hit === 3 && !z.above, JSON.stringify(z));
  }
  /* A seedling of 0.3 mm on day 0 is that small. A reaction of 0.412 among hundreds of ms was typed in seconds. */
  {
    const r = rng(52),
      G = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()),
      D = [0, 7, 14, 21, 28],
      S = ["Oats", "Rye", "Maize"],
      rows: Row[] = S.flatMap((s, k) =>
        D.flatMap((d) =>
          Array.from(
            { length: 5 },
            (_, i): Row => ({
              tray: `${s[0]}${d}-${i}`,
              seed: s,
              day: d,
              "height mm": Math.max(0.1, 0.8 + d * (4 + k) + (d ? 4 : 0.4) * G()).toFixed(1),
            }),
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
      }),
      m = await readAll([file("trays.csv", csv(rows))]),
      b = behind(c, m);
    is(
      "small first readings stay as they were typed",
      !!b && !b.miss && b.hit === 15 && !m.tables[0]!.notes.some((n) => /metres/.test(n)),
      `${JSON.stringify(b?.miss)} ${m.tables[0]!.notes.join(" ")}`,
    );
    const taps: Row[] = Array.from(
        { length: 60 },
        (_, i): Row => ({
          person: `P${i + 1}`,
          hand: ["Left", "Right"][i % 2]!,
          "reaction ms": i === 20 || i === 41 ? (0.3 + 0.1 * r()).toFixed(3) : Math.round(370 + (i % 2 ? 0 : 25) + 40 * G()),
        }),
      ),
      z = await readAll([file("taps.csv", csv(taps))]);
    is(
      "a time typed in seconds is still read as one",
      z.tables[0]!.notes.some((n) => /^2 values in "reaction ms" are read as seconds/.test(n)),
      z.tables[0]!.notes.join(" "),
    );
  }
  /* The same numbers over again are no readings. */
  {
    const rows = [
        ["Oak", "31.4"],
        ["Ash", "28.9"],
        ["Elm", "35.2"],
        ["Yew", "22.7"],
      ],
      c: Copied = {
        kind: "dots",
        measure: "Mean girth",
        unit: "cm",
        across: [],
        rows: rows.map(([name, v]) => ({ name: name!, cells: [{ v: Number(v), dp: 1, text: v! }] })),
        rowIs: "tree",
        rowsAre: "trees",
        strong: [],
        title: "Elm grew widest",
        from: { kind: "typed", file: "report.md" },
        leftOut: [],
      };
    is(
      "one row a number is no match",
      !behind(c, await readAll([{ name: "means.csv", bytes: text(`tree,mean girth (cm)\n${rows.map((q) => q.join(",")).join("\n")}\n`) }])),
    );
    is(
      "the average written on every row is no match",
      !behind(
        c,
        await readAll([
          {
            name: "all.csv",
            bytes: text(`tree,leaf,group mean girth (cm)\n${rows.flatMap(([n, v]) => [1, 2, 3, 4, 5].map((i) => `${n},${i},${v}`)).join("\n")}\n`),
          },
        ]),
      ),
    );
  }
  /* Files made up at random against numbers made up at random, in three ways each harder than the last. */
  {
    const r = rng(2026),
      n: Record<Null, [number, number]> = { any: [0, 0], range: [0, 0], shuffled: [0, 0] };
    let ms = 0;
    for (let f = 0; f < files; f++) {
      const m = await randomFile(r);
      for (const how of ["any", "range", "shuffled"] as Null[])
        for (let k = 0; k < 16; k++) {
          const c = randomCopied(r, m.tables[0]!, how);
          if (!c) continue;
          const h = hunt(c, m);
          ms += h.ms;
          n[how][0]++;
          if (h.best) n[how][1]++;
        }
    }
    const say = (q: [number, number]) => `${q[1]} of ${q[0]} (${((1000 * q[1]) / q[0]).toFixed(1)} in 1,000)`;

    is("numbers from nowhere: at most 1 in 1,000", n.any[1] <= Math.max(0, n.any[0] / 1000), say(n.any));
    is("numbers from the column's own range: at most 1 in 1,000, or one", n.range[1] <= Math.max(1, n.range[0] / 1000), say(n.range));
    is("the rows dealt out again: under 1 in 100", n.shuffled[1] <= n.shuffled[0] / 100, say(n.shuffled));
  }
  /* 5,000 rows and 12 columns, counted in rows looked at: the same on every machine. The time is only printed. */
  {
    const r = rng(77),
      m = await randomFile(r, 5000, 12),
      t = m.tables[0]!,
      all: number[] = [],
      looked: number[] = [];
    for (const how of ["any", "range", "shuffled"] as Null[])
      for (let k = 0; k < 5; k++) {
        const c = randomCopied(r, t, how);
        if (!c) continue;
        looked.push(hunt(c, m, Infinity).work / 1e6);
        const u = process.cpuUsage();
        hunt(c, m);
        const v = process.cpuUsage(u);
        all.push((v.user + v.system) / 1000);
      }
    all.sort((a, b) => a - b);

    is("a search of 5,000 rows looks at no more than 10 million", Math.max(...looked) <= 10, looked.map((q) => q.toFixed(2)).join(", "));
    // A search with much to look at: the clock ends it once the least is done, and the work itself ends it where the clock stands still.
    let c = randomCopied(r, t, "range");
    for (let k = 0; k < 60 && !(c && hunt(c, m, 1e9).work > 1.4 * WORK.least); k++) c = randomCopied(r, t, "range");
    const job = 40 * t.n,
      was = WORK.most,
      h = hunt(c!, m, 0);
    is("no time left: it does the least and stops", h.stopped && h.work > WORK.least && h.work < WORK.least + job, `${h.work}`);
    WORK.most = 5e6;
    const z = hunt(c!, m, Infinity);
    WORK.most = was;
    is("a clock that stands still: it stops at the most", z.stopped && z.work > 5e6 && z.work < 5e6 + job, `${z.work}`);
  }
  /* A busy moment can't lose a match: with no time at all, each way is found just as it is with all the time there is. */
  for (const [name, make] of Object.entries(WAYS)) {
    const w = make(rng(911)),
      m = await readAll(w.files),
      say = (most: number) => {
        const { best, stopped } = hunt(w.copied, m, most);
        return JSON.stringify(best && { ...best, made: 0 }) + (stopped ? " stopped" : "");
      };
    is(`${name}: found with no time left`, say(0) === say(1e9) && say(0).length > 40, say(0).slice(0, 200));
  }
});
