import { test } from "@playwright/test";
import { apart, asks, behind, hunt } from "../lib/graphs/behind";
import { deep } from "../lib/graphs/every";
import { readAll, type Material } from "../lib/graphs/read-all";
import { type Copied, type Kind } from "../lib/graphs/plan";
import { type InFile } from "../lib/graphs/read";
import { clocked, type Clock } from "../lib/graphs/written";
import { book, serial, type Put } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { rng, type Rng } from "./fixtures/graphs/cases/round5-random";

test("lengths of time, times of day, dates and bands", async () => {
  test.setTimeout(240_000);
  /** Times: lengths of time typed as "13:08", readings put into hours, days, weeks and months, and shares by band. Each file is made up here, laid out one of the ways students lay theirs out. ROUNDS=2000 runs the long version. */
  const ROUNDS = Number(process.env.ROUNDS ?? 150),
    enc = new TextEncoder(),
    T = (name: string, text: string): InFile => ({ name, bytes: enc.encode(text) }),
    gauss = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()),
    mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
    two = (n: number) => String(n).padStart(2, "0"),
    int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  /** Seconds as "13:08" and "1:02:10", minutes as "7:42". */
  const ms = (s: number, lead = true) => {
      const q = Math.round(s);
      return `${lead ? two(Math.floor(q / 60)) : Math.floor(q / 60)}:${two(q % 60)}`;
    },
    hms = (s: number) => {
      const q = Math.round(s);
      return `${Math.floor(q / 3600)}:${two(Math.floor(q / 60) % 60)}:${two(q % 60)}`;
    },
    tenths = (s: number) => {
      const q = Math.round(s * 10);
      return `${Math.floor(q / 600)}:${two(Math.floor((q % 600) / 10))}.${q % 10}`;
    };
  type Give = {
    kind: Exclude<Kind, "none" | "cloud" | "dates">;
    measure: string;
    rows: [string, string[]][];
    across?: string[];
    acrossName?: string;
    rowIs?: string;
    as?: Clock;
    unit?: string;
    title?: string;
    strong?: string[];
    at?: number[];
  };
  const given = (g: Give): Copied => ({
    kind: g.kind,
    measure: g.measure,
    ...(g.as ? { tail: g.as === "h" ? "hours" : "minutes" } : g.unit ? { unit: g.unit } : {}),
    across: (g.across ?? []).map((name, j) => ({ name, ...(g.at ? { at: g.at[j]! } : {}) })),
    ...(g.acrossName ? { acrossName: g.acrossName } : {}),
    rows: g.rows.map(([name, v]) => ({
      name,
      cells: v.map((t) => {
        if (g.as) {
          const q = clocked(t, g.as)!;
          return { v: q.v, dp: 2, text: t };
        }
        const n = t.replace(/[%£,]/g, "");
        return { v: Number(n), dp: n.split(".")[1]?.length ?? 0, text: t };
      }),
    })),
    rowIs: g.rowIs ?? "group",
    rowsAre: `${g.rowIs ?? "group"}s`,
    strong: g.strong ?? [],
    title: g.title ?? "What I found",
    from: { kind: "typed", file: "report.md" },
    leftOut: [],
  });
  const said = (b: ReturnType<typeof behind>) =>
      b ? JSON.stringify({ ...b, made: b.made && `${b.made.id}, ${b.made.n} rows` }).slice(0, 420) : "nothing",
    report = (words: string): InFile => T("report.md", `# Report\n\n${words}\n`);
  /** The match, the picture of every reading, and what the picture says it left out. */
  async function look(
    name: string,
    files: InFile[],
    c: Copied,
    want: { n: number; stat?: string; notes?: RegExp; none?: RegExp; form?: string; plain?: true },
  ) {
    const m = await readAll(files),
      b = behind(c, m);
    is(`${name}: found`, !!b && b.hit === b.of && b.stat === (want.stat ?? "mean"), said(b));
    if (!b) return m;
    is(`${name}: ${want.n} readings`, b.n === want.n, `${b.n}`);
    const d = deep(c, b, m),
      r = d.every?.recipe,
      notes = (r?.notes ?? []).join(" ");
    is(`${name}: ${want.plain ? "left as the write-up's rows" : "drawn"}`, !!d.every === !want.plain, d.why);
    if (want.form) is(`${name}: as ${want.form}`, r?.form === want.form, r?.form);
    if (want.notes) is(`${name}: says what isn't drawn`, want.notes.test(notes), notes || "nothing");
    if (want.none) is(`${name}: says nothing untrue`, !want.none.test(notes), notes);
    return m;
  }
  const moved = (c: Copied, as: Clock, r: Rng, least: number, most: number, write: (s: number) => string): Copied => ({
    ...c,
    rows: c.rows.map((q) => ({
      ...q,
      cells: q.cells.map((x) => {
        const s = Math.max(1, Math.round(x!.v * (as === "h" ? 3600 : 60)) + (r() < 0.5 ? -1 : 1) * int(r, least, most)),
          t = write(s),
          z = clocked(t, as)!;
        return { v: z.v, dp: 2, text: t };
      }),
    })),
  });

  /* ---------------- lengths of time ---------------- */
  const decoys: { name: string; m: Material; c: Copied; as: Clock; write: (s: number) => string; step: number }[] = [];
  {
    // Swimming times to a tenth, a title and a blank line over the table, a swimmer who didn't finish.
    const r = rng(1),
      S = ["Breaststroke", "Front crawl", "Backstroke"],
      at = [94, 71, 83],
      rows = Array.from({ length: 24 }, (_, i) => ({ k: i % 3, s: Math.round((at[i % 3]! + 6 * gauss(r)) * 10) / 10 })),
      text = `Club night 14 May,,\n,,\nSwimmer,Stroke,100 m time\n${rows.map((q, i) => `S${i + 1},${S[q.k]},${i === 7 ? "DNF" : tenths(q.s)}`).join("\n")}\n`,
      c = given({
        kind: "dots",
        as: "min",
        measure: "Mean time for 100 m",
        rows: S.map((n, k) => [n, [tenths(mean(rows.filter((q, i) => q.k === k && i !== 7).map((q) => q.s)))]]),
        rowIs: "stroke",
      });
    const m = await look("swimming to a tenth", [T("club night.csv", text), report("Front crawl was the quickest of the three strokes.")], c, {
      n: 23,
      notes: /DNF/,
    });
    decoys.push({ name: "swimming", m, c, as: "min", write: tenths, step: 1 });
  }
  {
    // A spreadsheet that took minutes and seconds for hours and minutes, one heading joined over three tries, one try void.
    const r = rng(2),
      G = ["Rope A", "Rope B", "Rope C", "Rope D"],
      v = G.map((_, k) => Array.from({ length: 3 }, () => Math.round(200 + 95 * k + 25 * gauss(r)))),
      cell = (s: number): Put => ({ v: s / 60 / 24, f: "h:mm" }),
      rows: Put[][] = [
        ["Knot", "Time to untie", null, null],
        [null, "Try 1", "Try 2", "Try 3"],
        ...G.map((g, k): Put[] => [g, ...v[k]!.map((s, j): Put => (k === 2 && j === 1 ? "void" : cell(s)))]),
      ];
    const c = given({
        kind: "dots",
        as: "min",
        measure: "Average time to untie",
        rows: G.map((g, k) => [g, [ms(mean(v[k]!.filter((_, j) => !(k === 2 && j === 1))), false)]]),
        rowIs: "rope",
      }),
      m = await look(
        "a spreadsheet's own times, typed as mm:ss",
        [
          await book("knots.xlsx", [{ name: "Sheet1", rows, merged: ["B1:D1", "A1:A2"] }]),
          report("Rope D took the longest to untie. One try on rope C is void because the rope slipped off the hook."),
        ],
        c,
        { n: 11, notes: /1 .*marked "void" isn't drawn/ },
      );
    decoys.push({ name: "knots", m, c, as: "min", write: (s) => ms(s, false), step: 1 });
  }
  {
    // The same kept as true times, 0:03:27, with a row of averages under them and a mean beside them.
    const r = rng(3),
      G = ["Steel pan", "Glass dish", "Clay pot"],
      v = G.map((_, k) => Array.from({ length: 5 }, () => Math.round(260 + 60 * k + 22 * gauss(r)))),
      cell = (s: number): Put => ({ v: s / 86400, f: "[h]:mm:ss" }),
      rows: Put[][] = [
        ["Container", "1st boil", "2nd boil", "3rd boil", "4th boil", "5th boil", "Mean"],
        ...G.map((g, k): Put[] => [g, ...v[k]!.map(cell), cell(mean(v[k]!))]),
        ["Average", ...Array.from({ length: 5 }, (_, j) => cell(mean(v.map((q) => q[j]!)))), cell(mean(v.flat()))],
      ];
    const c = given({
        kind: "dots",
        as: "min",
        measure: "Mean time to boil (mm:ss)",
        rows: G.map((g, k) => [g, [ms(mean(v[k]!))]]),
        rowIs: "container",
      }),
      m = await look(
        "a spreadsheet's true times, with its own averages",
        [await book("boiling.xlsx", [{ name: "Data", rows }]), report("The clay pot was slowest to boil in all of my tests.")],
        c,
        { n: 15, none: /marked|with no/ },
      );
    decoys.push({ name: "boiling", m, c, as: "min", write: ms, step: 1 });
  }
  {
    // "2m 14s" and "58s" in the cells, blank rows between the days, before and after across.
    const r = rng(4),
      say = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`),
      rows = Array.from({ length: 44 }, (_, i) => ({
        w: i < 22 ? "Before" : "After",
        d: ["Till 1", "Till 2"][i % 2]!,
        s: Math.max(9, Math.round((i < 22 ? 190 : 96) + (i % 2 ? 20 : 0) + 42 * gauss(r))),
      })),
      text = `When,Where,Wait\n${rows.map((q, i) => `${q.w},${q.d},${say(q.s)}${i % 11 === 10 ? "\n,," : ""}`).join("\n")}\n`,
      of = (w: string, d: string) => say(Math.round(mean(rows.filter((q) => q.w === w && q.d === d).map((q) => q.s))));
    const c = given({
        kind: "pairs",
        as: "min",
        measure: "Mean wait at the till",
        rows: ["Till 1", "Till 2"].map((d) => [d, [of("Before", d), of("After", d)]]),
        across: ["Before", "After"],
        rowIs: "till",
      }),
      m = await look("minutes and seconds in letters", [T("waits.csv", text), report("Waits halved once the second queue opened.")], c, { n: 44 });
    decoys.push({ name: "waits", m, c, as: "min", write: (s) => say(s), step: 1 });
  }
  {
    // Hours and minutes of sleep, "7:42", with "n/a" for a night away.
    const r = rng(5),
      rows = Array.from({ length: 28 }, (_, i) => ({ k: i % 7 > 4 ? 1 : 0, v: Math.round(438 + (i % 7 > 4 ? 55 : 0) + 34 * gauss(r)) })),
      hm = (q: number) => `${Math.floor(Math.round(q) / 60)}:${two(Math.round(q) % 60)}`,
      text = `night,kind of night,slept (h:mm),coffees\n${rows.map((q, i) => `${i + 1},${q.k ? "weekend" : "school night"},${i === 9 ? "n/a" : hm(q.v)},${int(r, 0, 3)}`).join("\n")}\n`,
      of = (k: number) => hm(mean(rows.filter((q, i) => q.k === k && i !== 9).map((q) => q.v)));
    const c = given({
        kind: "dots",
        as: "h",
        measure: "Average sleep, hours",
        rows: [
          ["School nights", [of(0)]],
          ["Weekends", [of(1)]],
        ],
        rowIs: "kind of night",
      }),
      m = await look("hours of sleep", [T("sleep diary.csv", text), report("I slept longer at the weekend. I was away for one night.")], c, {
        n: 27,
      });
    decoys.push({ name: "sleep", m, c, as: "h", write: (s) => hm(s / 60), step: 60 });
  }
  {
    // The same in words, "7 h 42", in the file and in the write-up.
    const r = rng(6),
      P = ["Phone in the room", "Phone downstairs"],
      w = (q: number) => `${Math.floor(Math.round(q) / 60)} h ${two(Math.round(q) % 60)}`,
      rows = Array.from({ length: 26 }, (_, i) => ({ k: i % 2, v: Math.round(402 + 41 * (i % 2) + 30 * gauss(r)) })),
      text = `Night;Where the phone was;Sleep\n${rows.map((q, i) => `${i + 1};${P[q.k]};${w(q.v)}`).join("\n")}\n`;
    const c = given({
        kind: "dots",
        as: "h",
        measure: "Mean sleep",
        rows: P.map((p, k) => [p, [w(mean(rows.filter((q) => q.k === k).map((q) => q.v)))]]),
        rowIs: "place",
      }),
      m = await look("7 h 42 in words", [T("phone.csv", text), report("Leaving the phone downstairs gave me more sleep.")], c, { n: 26 });
    decoys.push({ name: "phone", m, c, as: "h", write: (s) => w(s / 60), step: 60 });
  }
  {
    // A half marathon to the second, over an hour and a half, with medians and people who didn't start.
    const r = rng(7),
      G = ["Under 30", "30 to 44", "45 and over"],
      rows = Array.from({ length: 63 }, (_, i) => ({ k: i % 3, s: Math.round(6400 + 420 * (i % 3) + 610 * gauss(r)) })),
      text = `bib,age group,finish time\n${rows.map((q, i) => `${100 + i},${G[q.k]},${i % 21 === 4 ? "DNS" : hms(q.s)}`).join("\n")}\n`,
      med = (v: number[]) => {
        const s = [...v].sort((a, b) => a - b);
        return (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2;
      };
    const c = given({
        kind: "dots",
        as: "h",
        measure: "Median finish time",
        rows: G.map((g, k) => [g, [hms(med(rows.filter((q, i) => q.k === k && i % 21 !== 4).map((q) => q.s)))]]),
        rowIs: "age group",
      }),
      m = await look("a race over an hour", [T("race.csv", text), report("Younger runners finished sooner.")], c, {
        n: 60,
        stat: "median",
        notes: /3 .*marked "DNS" aren't drawn/,
      });
    decoys.push({ name: "race", m, c, as: "h", write: hms, step: 1 });
  }
  {
    // The file is in seconds and the write-up in minutes and seconds.
    const r = rng(8),
      G = ["Paper map", "Phone map"],
      rows = Array.from({ length: 40 }, (_, i) => ({ k: i % 2, s: Math.round((i % 2 ? 171 : 226) + 31 * gauss(r)) })),
      text = `walker,map,secs_to_find,wrong turns\n${rows.map((q, i) => `W${i + 1},${G[q.k]},${q.s},${int(r, 0, 4)}`).join("\n")}\n`;
    const c = given({
        kind: "dots",
        as: "min",
        measure: "Mean time to find the hall",
        rows: G.map((g, k) => [g, [ms(mean(rows.filter((q) => q.k === k).map((q) => q.s)), false)]]),
        rowIs: "map",
      }),
      m = await look("seconds in the file", [T("walkers.csv", text), report("The phone map was quicker.")], c, { n: 40 });
    decoys.push({ name: "walkers", m, c, as: "min", write: (s) => ms(s, false), step: 1 });
  }
  {
    // Nothing in the file but names and times, a column for each day, and a row that says how they are typed.
    const r = rng(9),
      G = ["Canal path", "Ring road", "Back lanes", "Park"],
      D = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      v = G.map((_, k) => D.map(() => Math.round(1020 + 130 * k + 50 * gauss(r)))),
      text = `Route,${D.join(",")}\n,${D.map(() => "mm:ss").join(",")}\n${G.map((g, k) => `${g},${v[k]!.map((s) => ms(s)).join(",")}`).join("\n")}\n`;
    const c = given({ kind: "dots", as: "min", measure: "Mean journey, mm:ss", rows: G.map((g, k) => [g, [ms(mean(v[k]!))]]), rowIs: "route" }),
      m = await look(
        "a file of nothing but names and times",
        [T("routes.csv", text), report("I rode each route once a day for a week. The canal path was quickest.")],
        c,
        { n: 20, none: /mm:ss/ },
      );
    decoys.push({ name: "routes", m, c, as: "min", write: ms, step: 1 });
  }
  {
    // First half and second half in two columns, a row for each person, times cut to the second as Excel shows them.
    const r = rng(10),
      rows = Array.from({ length: 18 }, (_, i) => {
        const a = 410 + 40 * gauss(r);
        return {
          who: `R${i + 1}`,
          team: ["Juniors", "Seniors"][i % 2]!,
          a: Math.round(a + (i % 2 ? -30 : 0)),
          b: Math.round(a + 25 + 18 * gauss(r)),
        };
      }),
      cut = (s: number) => ms(Math.floor(s)),
      text = `runner,team,first half,second half\n${rows.map((q) => `${q.who},${q.team},${ms(q.a)},${ms(q.b)}`).join("\n")}\n`,
      of = (t: string, k: "a" | "b") => cut(mean(rows.filter((q) => q.team === t).map((q) => q[k])));
    const c = given({
        kind: "pairs",
        as: "min",
        measure: "Average split",
        rows: ["Juniors", "Seniors"].map((t) => [t, [of(t, "a"), of(t, "b")]]),
        across: ["First half", "Second half"],
        rowIs: "team",
      }),
      m = await look("two halves, cut to the second", [T("splits.csv", text), report("Both teams slowed in the second half.")], c, { n: 36 });
    decoys.push({ name: "splits", m, c, as: "min", write: ms, step: 1 });
  }
  {
    // Marks for minutes and seconds, 4'07", and a class to a sheet.
    const r = rng(11),
      mark = (s: number) => `${Math.floor(Math.round(s) / 60)}'${two(Math.round(s) % 60)}"`,
      one = (up: number) => Array.from({ length: 15 }, () => Math.round(300 + up + 33 * gauss(r))),
      a = one(0),
      b1 = one(44),
      sheet = (v: number[]): Put[][] => [["Pupil", "Plank hold"], ...v.map((s, i): Put[] => [`P${i + 1}`, mark(s)])];
    const c = given({
        kind: "dots",
        as: "min",
        measure: "Mean plank hold",
        rows: [
          ["9A", [ms(mean(a), false)]],
          ["9B", [ms(mean(b1), false)]],
        ],
        rowIs: "class",
      }),
      m = await look(
        "a sheet for each class",
        [
          await book("plank.xlsx", [
            { name: "9A", rows: sheet(a) },
            { name: "9B", rows: sheet(b1) },
          ]),
          report("9B held on for longer."),
        ],
        c,
        { n: 30 },
      );
    decoys.push({ name: "plank", m, c, as: "min", write: (s) => ms(s, false), step: 1 });
  }
  /* Times that miss by a few seconds, and the right times under each other's names. */
  {
    const r = rng(500);
    let tried = 0,
      through = 0,
      first = "";
    for (const d of decoys)
      for (let k = 0; k < Math.ceil(ROUNDS / 8); k++) {
        const c = moved(d.c, d.as, r, 2 * d.step, 9 * d.step, d.write);
        tried++;
        const b = behind(c, d.m);
        if (b && !b.miss) {
          through++;
          first ||= `${d.name}: ${said(b)} for ${JSON.stringify(c.rows.map((q) => q.cells.map((x) => x!.text)))}`;
        }
      }

    is(`${tried} sets of times a few seconds out: ${through} got through`, through <= Math.max(1, tried * 0.005), first);
  }
  {
    let tried = 0,
      through = 0,
      first = "";
    for (const d of decoys) {
      const n = d.c.rows.length;
      for (let k = 1; k < n; k++) {
        const c = { ...d.c, rows: d.c.rows.map((q, i) => ({ ...q, cells: d.c.rows[(i + k) % n]!.cells })) };
        tried++;
        const b = behind(c, d.m);
        if (b && !b.miss) {
          through++;
          first ||= `${d.name}: ${said(b)}`;
        }
      }
    }
    is(`${tried} sets of right times under each other's names: ${through} got through`, through === 0, first);
  }
  /* Made-up files of times, long and side by side, and times that have nothing to do with them: from nowhere, from the column's own range, and the right sums after the rows were dealt out again. */
  {
    const got: Record<string, [number, number]> = { nowhere: [0, 0], range: [0, 0], dealt: [0, 0] };
    let first = "";
    for (let k = 0; k < ROUNDS; k++) {
      const r = rng(9000 + k),
        L = int(r, 2, 6),
        wide = r() < 0.4,
        reps = wide ? int(r, 3, 6) : 1,
        n = wide ? L * int(r, 1, 3) : Math.max(10, Math.round(12 * 10 ** (1.2 * r()))),
        base = 40 + 900 * r(),
        G = Array.from({ length: L }, (_, i) => `${["Site", "Kit", "Team", "Road"][k % 4]} ${"ABCDEF"[i]}`),
        long = r() < 0.3,
        w = (s: number) => (long ? hms(s * 12) : ms(s)),
        rows = Array.from({ length: n }, (_, i) => ({
          g: i % L,
          v: Array.from({ length: reps }, () => Math.max(5, Math.round(base * (1 + 0.12 * (i % L)) + base * 0.2 * gauss(r)))),
          x: int(r, 1, 90),
        }));
      const text = `no,group,${wide ? rows[0]!.v.map((_, j) => `Go ${j + 1}`).join(",") : "time taken,start count"}\n${rows.map((q, i) => `${i + 1},${G[q.g]},${q.v.map((s) => w(s)).join(",")}${wide ? "" : `,${q.x}`}`).join("\n")}\n`,
        m = await readAll([T("timings.csv", text), report("I timed each of them and compared the groups.")]),
        all = rows.flatMap((q) => q.v),
        sizes = G.map((_, g) => rows.filter((q) => q.g === g).length * reps),
        mid = mean(all),
        sd = Math.sqrt(mean(all.map((s) => (s - mid) ** 2)));
      for (const how of ["nowhere", "range", "dealt"] as const) {
        const pool = [...all];
        for (let i = pool.length - 1; i > 0; i--) {
          const j = int(r, 0, i);
          [pool[i], pool[j]] = [pool[j]!, pool[i]!];
        }
        let o = 0;
        const v = sizes.map((z) =>
            how === "nowhere" ? 20 + 1500 * r() : how === "range" ? mid + (1.2 * sd * gauss(r)) / Math.sqrt(z) : mean(pool.slice(o, (o += z))),
          ),
          c = given({
            kind: "dots",
            as: long ? "h" : "min",
            measure: "Mean time taken",
            rows: v.map((s, i) => [how === "nowhere" && k % 2 ? ["North", "South", "East", "West", "Up", "Down"][i]! : G[i]!, [w(Math.max(3, s))]]),
            rowIs: "group",
          }),
          b = behind(c, m);
        got[how]![1]++;
        if (b && !b.miss) {
          got[how]![0]++;
          first ||= `${how} ${said(b)} for ${JSON.stringify(c.rows.map((q) => q.cells[0]!.text))}`;
        }
      }
    }
    const say = Object.entries(got)
      .map(([h, [a, b]]) => `${h} ${a} of ${b}`)
      .join(", ");

    is(
      `times that have nothing to do with the file: ${say}`,
      Object.values(got).every(([a, b]) => a <= Math.max(2, b * 0.01)),
      first,
    );
  }

  /* A time of day is not a length of time, and a slip in one of five is asked about in the write-up's own way of writing. */
  {
    const r = rng(12),
      rows = Array.from(
        { length: 40 },
        (_, i) => `${two(9 + Math.floor(i / 8))}:${two((i * 7) % 60)},${["Cat", "Dog"][i % 2]},${(4 + (i % 2) + 0.4 * gauss(r)).toFixed(2)}`,
      ),
      m = await readAll([T("vet.csv", `time,animal,weight kg\n${rows.join("\n")}\n`), report("I weighed cats and dogs.")]);
    is(
      "a column of times of day is no number",
      !m.tables[0]!.cols[0]!.num || m.tables[0]!.cols[0]!.type === "date",
      `${m.tables[0]!.cols[0]!.type} ${m.tables[0]!.cols[0]!.grain}`,
    );
    const c = given({
      kind: "dots",
      as: "min",
      measure: "Mean time",
      rows: [
        ["Cat", ["11:20"]],
        ["Dog", ["11:42"]],
      ],
      rowIs: "animal",
    });
    is("no match in times of day for lengths of time from nowhere", !behind(c, m), said(behind(c, m)));
  }
  {
    const r = rng(13),
      G = ["One", "Two", "Three", "Four", "Five", "Six"],
      v = G.map((_, k) => Array.from({ length: 6 }, () => Math.round(150 + 37 * k + 14 * gauss(r)))),
      m = await readAll([
        T("lifts.csv", `lift,time taken\n${v.flatMap((q, k) => q.map((s) => `Lift ${G[k]},${ms(s)}`)).join("\n")}\n`),
        report("Lift six was slowest."),
      ]),
      good = v.map((q) => ms(mean(q))),
      slip = ms(mean(v[2]!) + 40),
      c = given({
        kind: "dots",
        as: "min",
        measure: "Mean time to the top",
        rows: G.map((g, k) => [`Lift ${g}`, [k === 2 ? slip : good[k]!]]),
        rowIs: "lift",
      }),
      b = behind(c, m);
    is("one time of six is a slip", b?.hit === 5 && b.miss?.row === 2, said(b));
    const q = b && asks(b, c, m);
    is(
      "asked in minutes and seconds",
      q === `Your write-up gives ${slip} for Lift Three, but lifts.csv works out at ${good[2]}. Which is right?`,
      q ?? "no question",
    );
  }
  /* ---------------- dates and times of day ---------------- */
  const MON = Date.UTC(2025, 2, 3) / 864e5,
    iso = (d: number) => new Date(Math.floor(d) * 864e5).toISOString().slice(0, 10),
    uk = (d: number) => iso(d).split("-").reverse().join("/"),
    MO = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    WD = ["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"],
    wd = (d: number) => WD[((Math.floor(d) % 7) + 7) % 7]!,
    mth = (d: number) => Number(iso(d).slice(5, 7)) - 1,
    yr = (d: number) => Number(iso(d).slice(0, 4)),
    dm = (d: number, long = true) => `${Number(iso(d).slice(8))} ${long ? MO[mth(d)] : MO[mth(d)]!.slice(0, 3)}`,
    hm2 = (h: number) => {
      const q = Math.round(h * 60);
      return `${two(Math.floor(q / 60) % 24)}:${two(q % 60)}`;
    },
    median = (v: number[]) => {
      const s = [...v].sort((a, b) => a - b);
      return (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2;
    },
    fix = (v: number, dp: number) => (Math.round(v * 10 ** dp * (1 + 1e-12)) / 10 ** dp).toFixed(dp);
  type Dated = { name: string; m: Material; c: Copied; dp: number };
  const calendar: Dated[] = [];
  type Row = { d: number; h: number; g: number; v: number };
  /** A number for every name and line from the rows that fall there. */
  const sums = (rows: Row[], names: string[], lines: number, at: (q: Row) => number, dp: number, how = mean) =>
    Array.from({ length: lines }, (_, i) =>
      names.map((_, j) => fix(how(rows.filter((q) => at(q) === j && (lines < 2 || q.g === i)).map((q) => q.v)), dp)),
    );
  const flat = (names: string[], v: string[][]): [string, string[]][] => names.map((n, j) => [n, [v[0]![j]!]]),
    keep = (name: string, m: Material, c: Copied, dp: number) => void calendar.push({ name, m, c, dp });
  {
    // A gym's door log, day and time in one cell, medians by the hour as a person says it.
    const r = rng(21),
      rows: Row[] = Array.from({ length: 84 }, (_, i) => ({ d: MON + Math.floor(i / 12), h: 6 + int(r, 0, 419) / 60, g: 0, v: int(r, 21, 95) })),
      names = ["6 to 7 am", "7 to 8 am", "8 to 9 am", "9 to 10 am", "10 to 11 am", "11 am to noon", "12 to 1 pm"],
      v = sums(rows, names, 1, (q) => Math.floor(q.h) - 6, 0, median),
      c = given({ kind: "dots", unit: "min", measure: "Median stay", rows: flat(names, v), rowIs: "hour of arrival" });
    const m = await look(
      "a door log by the hour",
      [
        T("door log.csv", `Arrived,Minutes stayed,Card\n${rows.map((q, i) => `${uk(q.d)} ${hm2(q.h)},${q.v},${4000 + i}`).join("\n")}\n`),
        report("People who came before eight stayed longest."),
      ],
      c,
      { n: 84, stat: "median" },
    );
    keep("door log", m, c, 0);
  }
  {
    // A spreadsheet of tips under a title, by weekday; closed on Sundays, one night blank.
    const r = rng(22),
      rows: Row[] = Array.from({ length: 48 }, (_, i) => ({
        d: MON + Math.floor(i / 8) * 7 + (i % 8 > 5 ? (i % 2) + 4 : i % 8),
        h: 0,
        g: 0,
        v: Math.round((14 + 5 * (i % 8) + 6 * gauss(r)) * 100) / 100,
      })),
      names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      on = rows.filter((_, i) => i !== 11),
      v = sums(on, names, 1, (q) => names.findIndex((n) => n.startsWith(wd(q.d))), 2),
      c = given({
        kind: "dots",
        unit: "£",
        measure: "Average tips a table",
        rows: flat(
          names,
          v.map((l) => l.map((t) => `£${t}`)),
        ),
        rowIs: "day",
      });
    const m = await look(
      "a spreadsheet by weekday",
      [
        await book("tips.xlsx", [
          {
            name: "Tips",
            rows: [
              ["Tips jar, spring", null, null],
              [],
              ["Date", "Table", "Tips (£)"],
              ...rows.map((q, i): Put[] => [{ v: serial(iso(q.d)), f: "dd/mm/yyyy" }, `T${1 + (i % 9)}`, i === 11 ? null : q.v]),
            ],
            merged: ["A1:C1"],
          },
        ]),
        report("Saturday tables tipped the most."),
      ],
      c,
      { n: 47 },
    );
    keep("tips", m, c, 2);
  }
  {
    // A logger every twenty minutes for three days, a column for inside and one for out, every third hour.
    const r = rng(23),
      t = Array.from({ length: 216 }, (_, i) => {
        const h = (i / 3) % 24;
        return { d: MON + Math.floor(i / 72), h, a: 17 + 6 * Math.sin((h - 9) / 3.8) + gauss(r), b: 9 + 5 * Math.sin((h - 9) / 3.8) + gauss(r) };
      }),
      names = Array.from({ length: 8 }, (_, j) => hm2(j * 3)),
      one = (k: "a" | "b") =>
        names.map((_, j) => fix(mean(t.filter((q) => Math.floor(q.h / 3 + 1e-9) === j).map((q) => Number(q[k].toFixed(1)))), 1)),
      c = given({
        kind: "lines",
        unit: "°C",
        measure: "Mean temperature",
        across: names,
        acrossName: "Three hours from",
        rows: [
          ["Inside", one("a")],
          ["Outside", one("b")],
        ],
        rowIs: "sensor",
      });
    const m = await look(
      "a logger by every third hour",
      [
        T(
          "greenhouse.csv",
          `Timestamp;Inside °C;Outside °C\n${t.map((q) => `${iso(q.d)} ${hm2(q.h)}:00;${q.a.toFixed(1)};${q.b.toFixed(1)}`).join("\n")}\n`,
        ),
        report("Inside stayed warmer than outside all day."),
      ],
      c,
      { n: 432 },
    );
    keep("greenhouse", m, c, 1);
  }
  {
    // Steps by the week, days in words with no year, two people, a gap between weeks. The weeks run from the first day, a Thursday.
    const r = rng(24),
      P = ["Asha", "Ben"],
      rows: Row[] = Array.from({ length: 84 }, (_, i) => ({
        d: MON + 3 + Math.floor(i / 2),
        h: 0,
        g: i % 2,
        v: Math.round(6200 + 1500 * (i % 2) + 24 * i + 1400 * gauss(r)),
      })),
      names = Array.from({ length: 6 }, (_, j) => `Week ${j + 1}`),
      v = sums(rows, names, 2, (q) => Math.floor((q.d - MON - 3) / 7), 0),
      c = given({
        kind: "lines",
        measure: "Mean steps a day",
        across: names,
        at: names.map((_, j) => j + 1),
        acrossName: "Week",
        rows: P.map((p, i) => [p, v[i]!]),
        rowIs: "person",
      });
    const m = await look(
      "weeks from the first day",
      [
        T(
          "steps.csv",
          `Day,Who,Steps\n${rows.map((q, i) => `${wd(q.d)} ${dm(q.d, false)},${P[q.g]},"${q.v.toLocaleString("en-GB")}"${i % 14 === 13 ? "\n,," : ""}`).join("\n")}\n`,
        ),
        report("Ben walked further than Asha every week."),
      ],
      c,
      { n: 84 },
    );
    keep("steps", m, c, 0);
    const from = sums(rows, names, 2, (q) => Math.floor((q.d - MON) / 7), 0),
      c2 = { ...c, rows: c.rows.map((q, i) => ({ ...q, cells: q.cells.map((x, j) => ({ ...x!, v: Number(from[i]![j]), text: from[i]![j]! })) })) };
    await look(
      "weeks from the Monday before",
      [
        T("steps.csv", `Day,Who,Steps\n${rows.map((q) => `${wd(q.d)} ${dm(q.d, false)},${P[q.g]},${q.v}`).join("\n")}\n`),
        report("Ben walked further than Asha every week."),
      ],
      c2,
      { n: 78 },
    );
  }
  {
    // River levels over three years with a row of units, months the years together.
    const r = rng(25),
      rows: Row[] = Array.from({ length: 190 }, (_, i) => ({ d: Date.UTC(2022, 0, 2) / 864e5 + i * 5, h: 0, g: 0, v: 0 })).map((q) => ({
        ...q,
        v: Number((1.4 + 0.5 * Math.cos((mth(q.d) / 12) * 6.28) + 0.14 * gauss(r)).toFixed(2)),
      })),
      names = MO.slice(0, 6),
      v = sums(rows, names, 1, (q) => mth(q.d), 2),
      c = given({ kind: "dots", unit: "m", measure: "Mean river level", rows: flat(names, v), rowIs: "month" });
    const m = await look(
      "months, three years together",
      [
        T(
          "river.csv",
          `date,level,read by\ndd/mm/yyyy,m,\n${rows.map((q, i) => `${uk(q.d)},${q.v.toFixed(2)},${["RT", "KL"][i % 2]}`).join("\n")}\n`,
        ),
        report("The river ran highest in January."),
      ],
      c,
      { n: rows.filter((q) => mth(q.d) < 6).length },
    );
    keep("river", m, c, 2);
  }
  {
    // Gifts by financial quarter, which starts in April, in a spreadsheet with a total under it.
    const r = rng(26),
      rows: Row[] = Array.from({ length: 96 }, (_, i) => ({
        d: Date.UTC(2023, 3, 1) / 864e5 + Math.floor((i * 364) / 96),
        h: 0,
        g: 0,
        v: 5 * int(r, 1, 30),
      })),
      names = ["Q1", "Q2", "Q3", "Q4"],
      v = sums(rows, names, 1, (q) => Math.floor(((mth(q.d) + 9) % 12) / 3), 2),
      c = given({
        kind: "dots",
        unit: "£",
        measure: "Average gift",
        rows: flat(
          names,
          v.map((l) => l.map((t) => `£${t}`)),
        ),
        rowIs: "quarter",
      });
    const m = await look(
      "financial quarters",
      [
        await book("gifts 2023-24.xlsx", [
          {
            name: "Gifts",
            rows: [
              ["Date", "Donor", "Gift"],
              ...rows.map((q, i): Put[] => [{ v: serial(iso(q.d)), f: "d mmm yyyy" }, `D${i + 1}`, { v: q.v, f: "£#,##0.00" }]),
              ["Total", null, { v: rows.reduce((a, q) => a + q.v, 0), f: "£#,##0.00" }],
            ],
          },
        ]),
        report("Our year starts in April, so Q1 is April to June."),
      ],
      c,
      { n: 96 },
    );
    keep("gifts", m, c, 2);
  }
  {
    // Attendance by school term. The spring term ran to 4 April, with a break of two weeks after it.
    const r = rng(27),
      Y = ["Year 7", "Year 8"],
      all = Array.from({ length: 330 }, (_, i) => Date.UTC(2024, 8, 3) / 864e5 + i).filter(
        (d) =>
          !["Sat", "Sun"].includes(wd(d)) &&
          !(d > Date.UTC(2024, 11, 20) / 864e5 && d < Date.UTC(2025, 0, 6) / 864e5) &&
          !(d > Date.UTC(2025, 3, 4) / 864e5 && d < Date.UTC(2025, 3, 22) / 864e5) &&
          d < Date.UTC(2025, 6, 22) / 864e5,
      ),
      rows: Row[] = all.flatMap((d) =>
        [0, 1].map((g) => ({ d, h: 0, g, v: Number(Math.min(100, 95 - 1.6 * g - (mth(d) < 3 ? 2 : 0) + 1.7 * gauss(r)).toFixed(1)) })),
      ),
      names = ["Autumn term", "Spring term", "Summer term"],
      at = (q: Row) => (mth(q.d) >= 8 ? 0 : q.d <= Date.UTC(2025, 3, 4) / 864e5 ? 1 : 2),
      v = sums(rows, names, 2, at, 1),
      c = given({ kind: "dots", unit: "%", measure: "Mean attendance", across: names, rows: Y.map((y, i) => [y, v[i]!]), rowIs: "year group" });
    const m = await look(
      "school terms",
      [
        T("attendance.csv", `Date,Year group,Present (%),Late\n${rows.map((q) => `${uk(q.d)},${Y[q.g]},${q.v},${int(r, 0, 9)}`).join("\n")}\n`),
        report("Attendance dipped in the spring term in both years."),
      ],
      c,
      { n: rows.length },
    );
    keep("terms", m, c, 1);
  }
  {
    // A dinner queue by the half hour, a spreadsheet's own times, headings on two rows and an average under them.
    const r = rng(28),
      rows: Row[] = Array.from({ length: 60 }, (_, i) => ({
        d: 0,
        h: 12 + Math.floor((i % 20) * 6) / 60,
        g: Math.floor(i / 20),
        v: Math.max(0, Math.round(11 + 7 * Math.sin((i % 20) / 4) + 2.4 * gauss(r))),
      })),
      names = ["12:00", "12:30", "13:00", "13:30"],
      v = sums(rows, names, 1, (q) => Math.floor((q.h - 12) * 2 + 1e-9), 1),
      c = given({
        kind: "lines",
        measure: "Mean people waiting",
        across: names,
        acrossName: "Half hour starting",
        rows: [["Canteen", v[0]!]],
        rowIs: "place",
      });
    const m = await look(
      "half hours in a spreadsheet",
      [
        await book("queue.xlsx", [
          {
            name: "Counts",
            rows: [
              ["When", "Queue", null],
              ["Time", "People", "Tills open"],
              ...rows.map((q, i): Put[] => [{ v: q.h / 24, f: "h:mm" }, q.v, 1 + (i % 3)]),
              ["Average", mean(rows.map((q) => q.v)), null],
            ],
            merged: ["B1:C1"],
          },
        ]),
        report("The queue peaked in the first half hour of lunch."),
      ],
      c,
      { n: 60 },
    );
    keep("queue", m, c, 1);
  }
  {
    // Seedlings measured each day, two trays, weeks named by the Monday they start on.
    const r = rng(29),
      rows: Row[] = Array.from({ length: 56 }, (_, i) => ({
        d: MON + Math.floor(i / 2),
        h: 0,
        g: i % 2,
        v: Number((8 + 0.7 * Math.floor(i / 2) + 4 * (i % 2) + 1.5 * gauss(r)).toFixed(1)),
      })),
      names = [0, 7, 14, 21].map((k) => dm(MON + k)),
      v = sums(rows, names, 2, (q) => Math.floor((q.d - MON) / 7), 1),
      c = given({
        kind: "lines",
        unit: "mm",
        measure: "Mean height",
        across: names,
        at: [0, 7, 14, 21].map((k) => MON + k),
        acrossName: "Week commencing",
        rows: [
          ["Tray A", v[0]!],
          ["Tray B", v[1]!],
        ],
        rowIs: "tray",
      });
    const m = await look(
      "weeks by the day they start on",
      [
        T("seedlings.csv", `date,tray,height (mm)\n${rows.map((q) => `${iso(q.d)},${"AB"[q.g]},${q.v}`).join("\n")}\n`),
        report("Tray B, under the lamp, grew taller."),
      ],
      c,
      { n: 56 },
    );
    keep("seedlings", m, c, 1);
  }
  {
    // Calls before nine, in office hours and after five, some at nine and at five exactly.
    const r = rng(30),
      rows: Row[] = Array.from({ length: 75 }, (_, i) => ({
        d: MON + Math.floor(i / 15),
        h: i % 15 === 4 ? 9 : i % 15 === 9 ? 17 : 7 + int(r, 0, 720) / 60,
        g: 0,
        v: 0,
      })).map((q) => ({ ...q, v: Number((4 + (q.h < 9 ? 3 : q.h >= 17 ? 6 : 0) + 1.4 * gauss(r)).toFixed(1)) })),
      names = ["Before 9am", "9am to 5pm", "After 5pm"],
      v = sums(rows, names, 1, (q) => (q.h < 9 - 1e-9 ? 0 : q.h < 17 - 1e-9 ? 1 : 2), 1),
      c = given({ kind: "dots", unit: "min", measure: "Mean length of a call", rows: flat(names, v), rowIs: "time of day" });
    const m = await look(
      "office hours",
      [
        T(
          "calls.csv",
          `Call log for the week,,\nday,time,length (min)\n${rows.map((q) => `${["Mon", "Tue", "Wed", "Thu", "Fri"][q.d - MON]},${hm2(q.h)},${q.v}`).join("\n")}\n`,
        ),
        report("Calls after five ran longest."),
      ],
      c,
      { n: 75 },
    );
    keep("calls", m, c, 1);
  }
  {
    // A night on a ward, on past midnight.
    const r = rng(31),
      rows: Row[] = Array.from({ length: 60 }, (_, i) => ({
        d: 0,
        h: (22 + i / 12) % 24,
        g: 0,
        v: Number((52 - 0.13 * i + 3 * gauss(r)).toFixed(1)),
      })),
      names = ["22:00", "23:00", "00:00", "01:00", "02:00"],
      v = sums(rows, names, 1, (q) => Math.floor((q.h + 2 + 1e-9) % 24), 1),
      c = given({ kind: "dots", unit: "dB", measure: "Mean noise", rows: flat(names, v), rowIs: "hour starting" });
    const m = await look(
      "on past midnight",
      [
        T("ward.csv", `time,dB,event\n${rows.map((q, i) => `${hm2(q.h)},${q.v},${i % 9 ? "" : "trolley"}`).join("\n")}\n`),
        report("The ward was quietest after two."),
      ],
      c,
      { n: 60 },
    );
    keep("ward", m, c, 1);
  }
  {
    // Books borrowed, by academic year.
    const r = rng(32),
      rows: Row[] = Array.from({ length: 108 }, (_, i) => ({
        d: Date.UTC(2022, 8, 5) / 864e5 + i * 10,
        h: 0,
        g: 0,
        v: int(r, 60, 160) + Math.floor(i / 36) * 25,
      })),
      names = ["2022/23", "2023/24", "2024/25"],
      v = sums(rows, names, 1, (q) => (mth(q.d) >= 8 ? yr(q.d) : yr(q.d) - 1) - 2022, 1),
      c = given({ kind: "dots", measure: "Mean loans a day", rows: flat(names, v), rowIs: "academic year" });
    const m = await look(
      "academic years",
      [
        T("loans.csv", `date,loans,notes\n${rows.map((q) => `${dm(q.d)} ${yr(q.d)},${q.v},`).join("\n")}\n`),
        report("Loans rose each academic year."),
      ],
      c,
      { n: 108 },
    );
    keep("loans", m, c, 1);
  }
  {
    // Five days of readings, several a day, the day and time in one cell.
    const r = rng(33),
      rows: Row[] = Array.from({ length: 55 }, (_, i) => ({
        d: MON + Math.floor(i / 11),
        h: 9 + (i % 11) * 0.7,
        g: 0,
        v: int(r, 210, 480) + 30 * Math.floor(i / 11),
      })),
      names = [0, 1, 2, 3, 4].map((k) => dm(MON + k)),
      v = sums(rows, names, 1, (q) => q.d - MON, 1),
      c = given({ kind: "dots", unit: "lux", measure: "Mean light", rows: flat(names, v), rowIs: "day" });
    const m = await look(
      "days",
      [T("light.csv", `when,lux\n${rows.map((q) => `${iso(q.d)}T${hm2(q.h)},${q.v}`).join("\n")}\n`), report("The room was lightest on the Friday.")],
      c,
      { n: 55 },
    );
    keep("light", m, c, 1);
  }
  {
    // Mornings and afternoons, from a time of day with "am" and "pm" on it.
    const r = rng(34),
      P = ["Year 9", "Year 10", "Year 11"],
      rows: Row[] = Array.from({ length: 66 }, (_, i) => ({ d: 0, h: 8.75 + int(r, 0, 380) / 60, g: i % 3, v: int(r, 11, 20) })),
      names = ["Morning", "Afternoon"],
      v = sums(rows, names, 3, (q) => (q.h < 12 - 1e-9 ? 0 : 1), 1),
      say = (h: number) => `${((Math.floor(h + 1e-9) + 11) % 12) + 1}.${two(Math.round((h % 1) * 60) % 60)}${h < 12 - 1e-9 ? "am" : "pm"}`,
      c = given({ kind: "pairs", measure: "Mean score out of 20", across: names, rows: P.map((p, i) => [p, v[i]!]), rowIs: "year group" });
    const m = await look(
      "mornings and afternoons",
      [
        T("tests.csv", `Sat at,Year,Score /20\n${rows.map((q) => `${say(Math.round(q.h * 60) / 60)},${P[q.g]!.slice(5)},${q.v}`).join("\n")}\n`),
        report("Scores were lower in the afternoon."),
      ],
      c,
      { n: 66 },
    );
    keep("mornings", m, c, 1);
  }

  /* Quarters moved round by one are the calendar's own quarters, which is another right answer, so they are no decoy. */
  /* The same tables with every number a few steps out; with the right numbers dealt to other names; counted from another day; and tables from nowhere. */
  const put2 = (c: Copied, v: (i: number, j: number) => number, dp: number): Copied => ({
    ...c,
    rows: c.rows.map((q, i) => ({
      ...q,
      cells: q.cells.map((x, j) => {
        const n = v(i, j),
          t = fix(n, dp);
        return { ...x!, v: Number(t), dp, text: `${/^£/.test(x!.text) ? "£" : ""}${t}` };
      }),
    })),
  });
  {
    const r = rng(700),
      got: Record<string, [number, number]> = {
        "a few steps out": [0, 0],
        "under other names": [0, 0],
        "from the same range": [0, 0],
        "from nowhere": [0, 0],
      };
    let first = "";
    for (const d of calendar)
      for (let k = 0; k < Math.ceil(ROUNDS / 6); k++) {
        const flat1 = d.c.rows.flatMap((q) => q.cells.map((x) => x!.v)),
          wide = d.c.across.length,
          lo = Math.min(...flat1),
          hi = Math.max(...flat1),
          step = 10 ** -d.dp,
          n = d.c.rows.length,
          turn = <T,>(v: T[]) => {
            const o = [...v];
            for (let i = o.length - 1; i > 0; i--) {
              const j = int(r, 0, i);
              [o[i], o[j]] = [o[j]!, o[i]!];
            }
            return o;
          },
          along = turn(Array.from({ length: wide || n }, (_, i) => i)),
          moves = along.filter((v, i) => v !== i).length,
          cell = (i: number, j: number) => d.c.rows[i]!.cells[j]!.v;
        const tries: [string, Copied | null][] = [
          ["a few steps out", put2(d.c, (i, j) => cell(i, j) + (r() < 0.5 ? -1 : 1) * step * int(r, 3, 12), d.dp)],
          [
            "under other names",
            moves > 1 && new Set(flat1).size === flat1.length && !(d.name === "gifts" && along.every((v, i) => (v - along[0]! + 4) % 4 === i))
              ? put2(d.c, (i, j) => (wide ? cell(i, along[j]!) : cell(along[i]!, j)), d.dp)
              : null,
          ],
          ["from the same range", put2(d.c, () => lo + (hi - lo) * r(), d.dp)],
          ["from nowhere", put2(d.c, () => hi * 3 * r(), d.dp)],
        ];
        for (const [how, c] of tries) {
          if (!c) continue;
          const b = behind(c, d.m);
          got[how]![1]++;
          if (b && !b.miss) {
            got[how]![0]++;
            first ||= `${how}, ${d.name}: ${said(b)} for ${JSON.stringify(c.rows.map((q) => q.cells.map((x) => x!.text)))}`;
          }
        }
      }
    const say = Object.entries(got)
      .map(([h, [a, b]]) => `${h} ${a} of ${b}`)
      .join(", ");

    is(
      `tables that aren't the file's: ${say}`,
      Object.values(got).every(([a, b]) => a <= Math.max(1, b * 0.005)),
      first,
    );
  }
  {
    // Weeks counted from a day nobody says: no match. The same weeks once the write-up says the day.
    const r = rng(35),
      rows: Row[] = Array.from({ length: 70 }, (_, i) => ({ d: MON + 1 + i, h: 0, g: 0, v: int(r, 100, 900) })),
      names = Array.from({ length: 8 }, (_, j) => `Week ${j + 1}`),
      v = sums(rows, names, 1, (q) => Math.floor((q.d - MON - 5) / 7), 1),
      c = given({
        kind: "lines",
        measure: "Mean visits",
        across: names,
        at: names.map((_, j) => j + 1),
        acrossName: "Week",
        rows: [["Visits", v[0]!]],
        rowIs: "site",
      }),
      text = `date,visits\n${rows.map((q) => `${uk(q.d)},${q.v}`).join("\n")}\n`;
    const no = await readAll([T("visits.csv", text), report("Visits by week.")]);
    is("weeks from a day nobody names aren't matched", !behind(c, no), said(behind(c, no)));
    await look(
      "weeks from a day the write-up names",
      [T("visits.csv", text), report(`Visits by week, counted from ${dm(MON + 5)}, when the new page opened.`)],
      c,
      { n: 56 },
    );
  }
  /* ---------------- shares by band ---------------- */
  type Part = { g: number; v: number | string | null };
  const parted: {
    name: string;
    m: Material;
    c: Copied;
    dp: number;
    rows: Part[];
    at: (v: number | string) => number;
    k: number;
    groups: number;
    turned?: true;
  }[] = [];
  /** How much of each group falls in each band, as a percentage with so many places. */
  const shared = (rows: Part[], k: number, groups: number, at: (v: number | string) => number, dp: number) =>
      Array.from({ length: k }, (_, i) =>
        Array.from({ length: groups }, (_, g) => {
          const own = rows.filter((q) => q.g === g && q.v !== null);
          return fix((100 * own.filter((q) => at(q.v!) === i).length) / own.length, dp);
        }),
      ),
    pc = (v: string[][]) => v.map((r) => r.map((t) => `${t}%`)),
    turn90 = <T,>(v: T[][]) => v[0]!.map((_, j) => v.map((r) => r[j]!));
  {
    // Late trains by route, notes over the table, lengths in whole minutes with bands that don't touch.
    const r = rng(41),
      L = ["Leeds", "York", "Hull"],
      rows: Part[] = Array.from({ length: 156 }, (_, i) => ({ g: i % 3, v: Math.max(0, Math.round(4 + 2 * (i % 3) + 5 * gauss(r))) })),
      B = ["0 to 2 minutes", "3 to 5 minutes", "6 to 10 minutes", "Over 10 minutes"],
      at = (v: number | string) => (Number(v) <= 2 ? 0 : Number(v) <= 5 ? 1 : Number(v) <= 10 ? 2 : 3),
      c = given({
        kind: "dots",
        unit: "%",
        measure: "Share of trains",
        across: L,
        rows: pc(shared(rows, 4, 3, at, 0)).map((v, i) => [B[i]!, v]),
        rowIs: "minutes late",
      });
    const m = await look(
      "trains by how late they were",
      [
        T(
          "trains.csv",
          `Taken from the departure boards,,\nWeek of 3 March,,\n,,\nTo,Minutes late,Platform\n${rows.map((q, i) => `${L[q.g]},${q.v},${1 + (i % 6)}`).join("\n")}\n`,
        ),
        report("Hull trains ran latest."),
      ],
      c,
      { n: 156, stat: "share", plain: true },
    );
    parted.push({ name: "trains", m, c, dp: 0, rows, at, k: 4, groups: 3 });
  }
  {
    // Visitors by age, no groups, a spreadsheet with a joined heading and a blank.
    const r = rng(42),
      rows: Part[] = Array.from({ length: 143 }, (_, i) => ({ g: 0, v: i === 20 ? null : int(r, 4, 82) })),
      B = ["Under 18", "18 to 34", "35 to 54", "55 and over"],
      at = (v: number | string) => (Number(v) < 18 ? 0 : Number(v) < 35 ? 1 : Number(v) < 55 ? 2 : 3),
      c = given({
        kind: "dots",
        unit: "%",
        measure: "Share of visitors",
        rows: pc(shared(rows, 4, 1, at, 1)).map((v, i) => [B[i]!, v]),
        rowIs: "age",
      });
    const m = await look(
      "visitors by age",
      [
        await book("visitors.xlsx", [
          {
            name: "Door count",
            rows: [
              ["Visitor", null, "Visit"],
              ["No.", "Age", "Minutes"],
              ...rows.map((q, i): Put[] => [i + 1, q.v as number | null, int(r, 10, 95)]),
            ],
            merged: ["A1:B1"],
          },
        ]),
        report("Most visitors were over 34."),
      ],
      c,
      { n: 142, stat: "share", plain: true },
    );
    parted.push({ name: "visitors", m, c, dp: 1, rows, at, k: 4, groups: 1 });
  }
  {
    // Answers in words, by year group, each year adding up to 100%.
    const r = rng(43),
      A = ["Never", "Sometimes", "Often", "Always"],
      Y = ["Year 7", "Year 11"],
      rows: Part[] = Array.from({ length: 118 }, (_, i) => ({
        g: i % 2,
        v: A[Math.min(3, Math.max(0, Math.round(1.6 - 0.7 * (i % 2) + 1.1 * gauss(r))))]!,
      })),
      at = (v: number | string) => A.indexOf(String(v)),
      c = given({
        kind: "pairs",
        unit: "%",
        measure: "Share of pupils",
        across: Y,
        rows: pc(shared(rows, 4, 2, at, 1)).map((v, i) => [A[i]!, v]),
        rowIs: "answer",
      }),
      text = `Pupil,Year group,Do you eat breakfast?\n${rows.map((q, i) => `${i + 1},${Y[q.g]},${q.v}`).join("\n")}\n`;
    const m = await look("answers by year group", [T("breakfast.csv", text), report("Older pupils skip breakfast more often.")], c, {
      n: 118,
      stat: "share",
      plain: true,
    });
    parted.push({ name: "answers", m, c, dp: 1, rows, at, k: 4, groups: 2 });
    const c2 = given({
        kind: "dots",
        unit: "%",
        measure: "Share of pupils",
        across: A,
        rows: turn90(pc(shared(rows, 4, 2, at, 1))).map((v, i) => [Y[i]!, v]),
        rowIs: "year group",
      }),
      m2 = await look("the same table on its side", [T("breakfast.csv", text), report("Older pupils skip breakfast more often.")], c2, {
        n: 118,
        stat: "share",
        plain: true,
      });
    parted.push({ name: "on its side", m: m2, c: c2, dp: 1, rows, at, k: 4, groups: 2, turned: true });
  }
  {
    // House prices on a sheet for each year.
    const r = rng(44),
      one = (n: number, up: number): Part[] =>
        Array.from({ length: n }, () => ({ g: up, v: Math.round((210 + 38 * up + 85 * gauss(r)) * 4) * 250 })).map((q) => ({
          ...q,
          v: Math.max(60000, Number(q.v)),
        })),
      a = one(74, 0),
      b = one(69, 1),
      rows = [...a, ...b],
      B = ["Under £150,000", "£150,000 to £249,999", "£250,000 to £349,999", "£350,000 and over"],
      at = (v: number | string) => (Number(v) < 150000 ? 0 : Number(v) < 250000 ? 1 : Number(v) < 350000 ? 2 : 3),
      sheet = (v: Part[]): Put[][] => [
        ["Street", "Sold for"],
        ...v.map((q, i): Put[] => [`${int(r, 1, 90)} ${["Elm Rd", "Park Ln", "Mill St"][i % 3]}`, { v: Number(q.v), f: "£#,##0" }]),
      ],
      c = given({
        kind: "pairs",
        unit: "%",
        measure: "Percentage of sales",
        across: ["2019", "2024"],
        rows: pc(shared(rows, 4, 2, at, 1)).map((v, i) => [B[i]!, v]),
        rowIs: "price",
      });
    const m = await look(
      "a sheet for each year",
      [
        await book("sales.xlsx", [
          { name: "2019", rows: sheet(a) },
          { name: "2024", rows: sheet(b) },
        ]),
        report("Fewer homes sold for under £150,000 in 2024."),
      ],
      c,
      { n: 143, stat: "share", plain: true },
    );
    parted.push({ name: "sales", m, c, dp: 1, rows, at, k: 4, groups: 2 });
  }
  {
    // Marks by grade, blank rows between modules, a row of units and an average under it.
    const r = rng(45),
      M = ["Ecology", "Genetics"],
      rows: Part[] = Array.from({ length: 96 }, (_, i) => ({
        g: i < 48 ? 0 : 1,
        v: Math.max(12, Math.min(98, Math.round(58 + 5 * (i < 48 ? 0 : 1) + 13 * gauss(r)))),
      })),
      B = ["0 to 39", "40 to 49", "50 to 59", "60 to 69", "70 and over"],
      at = (v: number | string) => Math.max(0, Math.min(4, Math.floor(Number(v) / 10) - 3)),
      c = given({
        kind: "pairs",
        unit: "%",
        measure: "Percentage of students",
        across: M,
        rows: pc(shared(rows, 5, 2, at, 0)).map((v, i) => [B[i]!, v]),
        rowIs: "mark",
      });
    const m = await look(
      "marks by grade",
      [
        T(
          "marks.csv",
          `Module,Student,Mark\n,,/100\n${rows
            .slice(0, 48)
            .map((q, i) => `${M[0]},S${i + 1},${q.v}`)
            .join("\n")}\n,,\n${rows
            .slice(48)
            .map((q, i) => `${M[1]},S${i + 1},${q.v}`)
            .join("\n")}\nAverage,,${mean(rows.map((q) => Number(q.v))).toFixed(1)}\n`,
        ),
        report("Genetics had more first-class marks."),
      ],
      c,
      { n: 96, stat: "share", plain: true },
    );
    parted.push({ name: "marks", m, c, dp: 0, rows, at, k: 5, groups: 2 });
  }
  {
    // Sleep, with readings that stand right on six and on eight hours, as parts of one.
    const r = rng(46),
      rows: Part[] = Array.from({ length: 90 }, (_, i) => ({ g: i % 2, v: Math.round(2 * (7 + 0.4 * (i % 2) + 1.2 * gauss(r))) / 2 })),
      G = ["Weekday", "Weekend"],
      B = ["Less than 6 hours", "6 to 8 hours", "More than 8 hours"],
      at = (v: number | string) => (Number(v) < 6 ? 0 : Number(v) <= 8 ? 1 : 2),
      v = shared(rows, 3, 2, at, 6).map((l) => l.map((t) => fix(Number(t) / 100, 3))),
      c = given({ kind: "pairs", measure: "Proportion of nights", across: G, rows: v.map((l, i) => [B[i]!, l]), rowIs: "sleep" });
    const m = await look(
      "parts of one, with readings on the line",
      [
        T("nights.csv", `night,kind,hours slept\n${rows.map((q, i) => `${i + 1},${G[q.g]},${q.v}`).join("\n")}\n`),
        report("I slept longer at weekends."),
      ],
      c,
      { n: 90, stat: "share", plain: true },
    );
    parted.push({ name: "nights", m, c: { ...c }, dp: 3, rows, at, k: 3, groups: 2 });
  }
  {
    // Orders before and after a price change, codes for the two halves, some cancelled, and one left out by its value two sentences on.
    const r = rng(47),
      rows: Part[] = Array.from({ length: 210 }, (_, i) => ({
        g: i < 100 ? 0 : 1,
        v: i % 53 === 9 ? null : i === 150 ? 950 : Math.max(3, Math.round((21 + 5 * (i < 100 ? 0 : 1) + 9 * gauss(r)) * 100) / 100),
      })),
      use = rows.filter((q) => q.v !== 950),
      B = ["Under £10", "£10 to £19.99", "£20 to £29.99", "£30 and over"],
      at = (v: number | string) => Math.min(3, Math.floor(Number(v) / 10)),
      c = given({
        kind: "pairs",
        unit: "%",
        measure: "Share of orders",
        across: ["Before", "After"],
        rows: pc(shared(use, 4, 2, at, 1)).map((v, i) => [B[i]!, v]),
        rowIs: "basket",
      });
    const m = await look(
      "one order left out by its value",
      [
        T(
          "shop.csv",
          `order,half,basket (£)\n${rows.map((q, i) => `${1000 + i},${q.g + 1},${q.v === null ? "cancelled" : Number(q.v).toFixed(2)}`).join("\n")}\n`,
        ),
        report("I left out five orders. Four were cancelled. The other was a bulk order for a school, £950.00, which would have swamped the rest."),
      ],
      c,
      { n: use.filter((q) => q.v !== null).length, stat: "share", plain: true },
    );
    parted.push({ name: "shop", m, c, dp: 1, rows: use, at, k: 4, groups: 2 });
  }
  {
    // Bands that leave some out: only the two ends are given, so they don't add up to 100%.
    const r = rng(48),
      rows: Part[] = Array.from({ length: 160 }, (_, i) => ({ g: i % 4, v: Number((6.8 + 0.12 * (i % 4) + 0.5 * gauss(r)).toFixed(2)) })),
      G = ["Beck", "Weir", "Ford", "Mouth"],
      B = ["Below 6.5", "Above 7.5"],
      v = G.map((_, g) => {
        const own = rows.filter((q) => q.g === g);
        return [
          fix((100 * own.filter((q) => Number(q.v) < 6.5).length) / own.length, 1),
          fix((100 * own.filter((q) => Number(q.v) > 7.5).length) / own.length, 1),
        ];
      }),
      c = given({ kind: "dots", unit: "%", measure: "Share of samples by pH", across: B, rows: pc(v).map((l, i) => [G[i]!, l]), rowIs: "site" });
    await look(
      "only the two ends of the scale",
      [
        T("ph.csv", `site,sample,pH\n${rows.map((q, i) => `${G[q.g]},${i + 1},${q.v}`).join("\n")}\n`),
        report("The mouth of the river had the most alkaline samples."),
      ],
      c,
      { n: rows.filter((q) => Number(q.v) < 6.5 || Number(q.v) > 7.5).length, stat: "share", plain: true },
    );
  }

  /* Shares a point or two out, under each other's names, of all the rows and not of the group, from half of the rows, dealt out again, and made up to add to 100. */
  {
    const r = rng(900),
      got: Record<string, [number, number]> = {
        "a few steps out": [0, 0],
        "under other names": [0, 0],
        "of all the rows": [0, 0],
        "from half the rows": [0, 0],
        "dealt out again": [0, 0],
        "made up": [0, 0],
      };
    let first = "";
    for (const d of parted)
      for (let k = 0; k < Math.ceil(ROUNDS / 6); k++) {
        const unit = /%/.test(d.c.rows[0]!.cells[0]!.text) ? 1 : 0.01,
          dp = unit === 1 ? d.dp : 3,
          write = (v: number[][]): Copied => {
            const w = d.turned ? turn90(v) : v;
            return {
              ...d.c,
              rows: d.c.rows.map((q, i) => ({
                ...q,
                cells: q.cells.map((x, j) => {
                  const t = fix(w[i]![j]! * unit, dp);
                  return { ...x!, v: Number(t), dp, text: unit === 1 ? `${t}%` : t };
                }),
              })),
            };
          },
          raw = (rows: Part[], over?: number) =>
            Array.from({ length: d.k }, (_, i) =>
              Array.from({ length: d.groups }, (_, g) => {
                const own = rows.filter((q) => q.g === g && q.v !== null);
                return (100 * own.filter((q) => d.at(q.v!) === i).length) / (over ?? own.length);
              }),
            ),
          true1 = raw(d.rows),
          step = 10 ** -dp / unit;
        const mix = [...d.rows.keys()];
        for (let i = mix.length - 1; i > 0; i--) {
          const j = int(r, 0, i);
          [mix[i], mix[j]] = [mix[j]!, mix[i]!];
        }
        const order = Array.from({ length: d.k }, (_, i) => (i + 1 + (k % (d.k - 1))) % d.k),
          some = d.rows.filter((_, i) => mix[i]! % 2),
          wild = Array.from({ length: d.groups }, () => {
            const v = Array.from({ length: d.k }, () => 0.1 + r()),
              s = v.reduce((a, b) => a + b, 0);
            return v.map((x) => (100 * x) / s);
          });
        const tries: [string, number[][] | null][] = [
          ["a few steps out", true1.map((l) => l.map((v) => Math.max(0, v + (r() < 0.5 ? -1 : 1) * step * int(r, 3, 12))))],
          ["under other names", order.map((i) => true1[i]!)],
          ["of all the rows", d.groups > 1 ? raw(d.rows, d.rows.length) : null],
          ["from half the rows", raw(some)],
          ["dealt out again", d.groups > 1 ? raw(d.rows.map((q, i) => ({ ...q, v: d.rows[mix[i]!]!.v }))) : null],
          ["made up", turn90(wild)],
        ];
        for (const [how, v] of tries) {
          if (!v || v.some((l) => l.some((x) => !Number.isFinite(x)))) continue;
          const c = write(v);
          if (JSON.stringify(c.rows.map((q) => q.cells.map((x) => x!.v))) === JSON.stringify(d.c.rows.map((q) => q.cells.map((x) => x!.v)))) continue;
          const b = behind(c, d.m);
          got[how]![1]++;
          if (b && !b.miss) {
            got[how]![0]++;
            first ||= `${how}, ${d.name}: ${said(b)} for ${JSON.stringify(c.rows.map((q) => q.cells.map((x) => x!.text)))}`;
          }
        }
      }
    const say = Object.entries(got)
      .map(([h, [a, b]]) => `${h} ${a} of ${b}`)
      .join(", ");

    is(
      `shares that aren't the file's: ${say}`,
      Object.values(got).every(([a, b]) => a <= Math.max(1, b * 0.01)),
      first,
    );
  }
  {
    // Averages that add up to 100% because they are what each food is made of: they are averages, and nobody's share of the rows.
    const r = rng(51),
      F = ["Hummus", "Pesto"],
      P = ["Protein", "Fat", "Carbohydrate"],
      at = [
        [24, 48],
        [9, 71],
      ],
      tins = Array.from({ length: 16 }, (_, i) => {
        const g = i % 2,
          a = Math.round(10 * (at[g]![0]! + 2 * gauss(r))) / 10,
          b = Math.round(10 * (at[g]![1]! + 3 * gauss(r))) / 10;
        return { g, v: [a, b, Math.round(10 * (100 - a - b)) / 10] };
      }),
      cell = (g: number, k: number) => fix(mean(tins.filter((q) => q.g === g).map((q) => q.v[k]!)), 1),
      c = given({
        kind: "pairs",
        unit: "%",
        measure: "Share of dry weight",
        across: F,
        rows: P.map((n, k) => [n, [`${cell(0, k)}%`, `${cell(1, k)}%`]]),
        rowIs: "nutrient",
      }),
      words = report("Pesto is mostly fat.");
    await look(
      "made of three things, a row for each",
      [
        T(
          "tins.csv",
          `tin,food,nutrient,percent of dry weight\n${tins.map((q, i) => P.map((n, k) => `${i + 1},${F[q.g]},${n},${q.v[k]}`).join("\n")).join("\n")}\n`,
        ),
        words,
      ],
      c,
      { n: 48 },
    );
    await look(
      "made of three things, a column for each",
      [
        T("tins.csv", `tin,food,${P.map((n) => `${n} (%)`).join(",")}\n${tins.map((q, i) => `${i + 1},${F[q.g]},${q.v.join(",")}`).join("\n")}\n`),
        words,
      ],
      c,
      { n: 48 },
    );
  }
  /* One share copied wrongly: the match holds, that number is the one asked about, and the file's own is given beside it. */
  {
    const r = rng(901);
    let right = 0,
      none = 0,
      wrong = 0,
      first = "";
    for (const d of parted)
      for (let k = 0; k < 6; k++) {
        const i = int(r, 0, d.c.rows.length - 1),
          j = int(r, 0, d.c.rows[0]!.cells.length - 1),
          was = d.c.rows[i]!.cells[j]!,
          v = Number(fix(was.v + (r() < 0.5 && was.v > 12 ? -1 : 1) * 10 ** -was.dp * int(r, 9, 40), was.dp)),
          text = was.text.replace(/[\d.]+/, fix(v, was.dp)),
          c: Copied = {
            ...d.c,
            rows: d.c.rows.map((q, a) => ({ ...q, cells: q.cells.map((x, b) => (a === i && b === j ? { ...x!, v, text } : x)) })),
          },
          b = behind(c, d.m);
        if (!b) {
          none++;
          continue;
        }
        const says = b.miss ? (asks(b, c, d.m) ?? "") : "";
        if (b.miss?.row === i && b.miss.col === j && says.includes(was.text.replace(/%/, "")) && says.includes(c.rows[i]!.name)) right++;
        else {
          wrong++;
          first ||= `${d.name} ${text} for ${was.text}: ${said(b)} ${says}`;
        }
      }

    is("a share copied wrongly is asked about, or left alone", wrong === 0 && right > none, first);
  }
  {
    // Hours named by when they end, as a weather station gives them: 07:00 is what fell from six to seven.
    const r = rng(49),
      rows = Array.from({ length: 4 * 8 * 6 }, (_, i) => {
        const d = Math.floor(i / 48),
          k = Math.floor((i % 48) / 6),
          t = 6 * 60 + (i % 48) * 10 + 7;
        return { d, k, t, v: Number(Math.max(0, 11 + 1.6 * k - 0.21 * k * k + 1.5 * gauss(r)).toFixed(1)) };
      }),
      H = Array.from({ length: 8 }, (_, k) => `${two(7 + k)}:00`),
      text = `Date,Time,Wind speed (mph),Direction\n${rows.map((q) => `${two(3 + q.d)}/03/2025,${two(Math.floor(q.t / 60))}:${two(q.t % 60)},${q.v},${["W", "SW", "NW"][(q.t + q.d) % 3]}`).join("\n")}\n`;
    const c = given({
      kind: "lines",
      unit: "mph",
      measure: "Mean wind speed",
      across: H,
      acrossName: "Hour ending",
      rows: [["Roof", H.map((_, k) => mean(rows.filter((q) => q.k === k).map((q) => q.v)).toFixed(2))]],
      rowIs: "place",
    });
    await look("hours named by when they end", [T("wind.csv", text), report("The wind picked up through the morning on the roof.")], c, {
      n: 192,
      form: "cloud",
      notes: /Each time covers the readings up to it\./,
    });
  }

  /* ---------------- how long the search takes ---------------- */
  {
    const r = rng(50),
      G = ["North", "South", "East", "West"],
      N = 5000,
      rows = Array.from({ length: N }, (_, i) => ({
        g: int(r, 0, 3),
        t: Math.floor((i / N) * 90 * 1440),
        a: 20 + 6 * gauss(r),
        b: Math.max(1, 34 + 14 * gauss(r)),
        s: Math.max(20, Math.round(400 + 90 * gauss(r))),
        d: int(r, 1, 5),
      })),
      day = (t: number) => {
        const q = new Date(Date.UTC(2025, 0, 6) + Math.floor(t / 1440) * 864e5);
        return `${two(q.getUTCDate())}/${two(q.getUTCMonth() + 1)}/${q.getUTCFullYear()}`;
      },
      clock = (t: number) => `${two(Math.floor((t % 1440) / 60))}:${two(t % 60)}`;
    const text = `id,site,started,date,clock time,pressure,spend (£),time taken,shift,score,note,checked by\n${rows.map((q, i) => `${i + 1},${G[q.g]},${day(q.t)} ${clock(q.t)},${day(q.t)},${clock(q.t)},${q.a.toFixed(1)},${q.b.toFixed(2)},${ms(q.s)},${["Early", "Late", "Night"][i % 3]},${q.d},${["ok", "recheck", ""][i % 3]},${["AB", "CD", "EF", "GH"][i % 4]}`).join("\n")}\n`,
      m = await readAll([T("big.csv", text), report("I logged 5,000 jobs across four sites.")]);
    is(
      "the big file: 5,000 rows and 12 columns",
      m.tables[0]?.n === N && m.tables[0].cols.length >= 11,
      JSON.stringify(m.tables.map((t) => [t.n, t.cols.length])),
    );
    const H = Array.from({ length: 24 }, (_, k) => `${two(k)}:00`),
      by = (of: (q: (typeof rows)[number]) => number, v: (q: (typeof rows)[number]) => number, k: number) =>
        mean(rows.filter((q) => of(q) === k).map(v)),
      near = (n: number, dp: number) => Number(n.toFixed(dp)),
      B = ["Under £20", "£20 to £29.99", "£30 to £39.99", "£40 and over"],
      band = (q: (typeof rows)[number]) => {
        const v = near(q.b, 2);
        return v < 20 ? 0 : v < 30 ? 1 : v < 40 ? 2 : 3;
      };
    const hours = given({
        kind: "lines",
        measure: "Mean pressure",
        across: H,
        acrossName: "Hour",
        rows: G.map((g, k) => [
          g,
          H.map((_, h) => fix(mean(rows.filter((q) => q.g === k && Math.floor((q.t % 1440) / 60) === h).map((q) => near(q.a, 1))), 2)),
        ]),
        rowIs: "site",
      }),
      lengths = given({
        kind: "dots",
        as: "min",
        measure: "Mean time taken",
        rows: G.map((g, k) => [
          g,
          [
            ms(
              by(
                (q) => q.g,
                (q) => q.s,
                k,
              ),
            ),
          ],
        ]),
        rowIs: "site",
      }),
      weekdays = given({
        kind: "dots",
        unit: "£",
        measure: "Mean spend",
        rows: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((n, k) => [
          n,
          [
            `£${fix(
              by(
                (q) => Math.floor(q.t / 1440) % 7,
                (q) => near(q.b, 2),
                k,
              ),
              2,
            )}`,
          ],
        ]),
        rowIs: "day",
      }),
      bands = given({
        kind: "pairs",
        unit: "%",
        measure: "Share of jobs",
        across: G,
        rows: B.map((b, i) => [
          b,
          G.map((_, g) => {
            const own = rows.filter((q) => q.g === g);
            return `${fix((100 * own.filter((q) => band(q) === i).length) / own.length, 1)}%`;
          }),
        ]),
        rowIs: "spend",
      });
    const off = (c: Copied, as?: Clock): Copied => ({
      ...c,
      rows: c.rows.map((q) => ({
        ...q,
        cells: q.cells.map((x) => {
          const v = as ? ms(Math.round(x!.v * 60) + int(r, 15, 60)) : fix(x!.v * (1.07 + 0.1 * r()), x!.dp),
            t = as ? v : x!.text.replace(/[\d.]+/, v);
          return { ...x!, v: as ? clocked(t, as)!.v : Number(v), text: t };
        }),
      })),
    });
    const took: [string, number, number][] = [];
    for (const [name, c, as] of [
      ["96 averages by the hour", hours],
      ["lengths of time", lengths, "min"],
      ["by weekday", weekdays],
      ["shares by band", bands],
    ] as [string, Copied, Clock?][])
      for (const [how, q] of [
        ["", c],
        [", numbers that aren't the file's", off(c, as)],
      ] as [string, Copied][]) {
        const ts = Array.from({ length: 5 }, () => {
          const u = process.cpuUsage(),
            b = behind(q, m),
            z = process.cpuUsage(u);
          if (!how) is(`the big file, ${name}: found`, !!b && b.hit === b.of, said(b));
          else is(`the big file, ${name}${how}: nothing`, !b || !!b.miss, said(b));
          return (z.user + z.system) / 1000;
        }).sort((x, y) => x - y);
        took.push([name + how, ts[2]!, hunt(q, m, Infinity).work / 1e6]);
      }
    // Counted in rows looked at, which is the same on every machine: a clock reads more on a busy one.
    const worst = [...took].sort((x, y) => y[2] - x[2])[0]!;

    is(`the longest search looks at ${worst[2].toFixed(2)} million rows, no more than 20`, worst[2] <= 20, worst.join(": "));
  }
  void apart;
  void serial;
});
