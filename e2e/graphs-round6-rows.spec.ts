import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { unseen } from "../lib/graphs/every";
import { layout, type Checked } from "../components/graphs/draw";
import { countWords, figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";

/**
 * Rows and every reading, held to what a reader sees: who is dark, which numbers are printed, what stands beside what.
 * Every project here is made up for this file. Each rule has cases that must change and cases that must not.
 */
test("rows and every reading, held to what a reader sees", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 700));
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
  const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
  const answer = (a: any) => ({
    kind: "dots",
    rowIs: "",
    rowsAre: "",
    across: [],
    acrossName: "",
    strong: [],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: none,
    ...a,
  });
  const graph = async (files: any[], a: any) => {
    const { paper } = await planOf(files);
    return graphOf(paper.m, paper, answer(a));
  };

  /* ---- what is on a picture ---- */
  const SIZES = [340, 720] as const;
  const drawn = (g: Checked, w: number) => layout(g, w);
  const clean = (t: string) =>
    t
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&#39;|&rsquo;/g, "\u2019")
      .replace(/\s+/g, " ")
      .trim();
  /** The words drawn, each with its size, without the numbers of a scale. */
  const words = (g: Checked, w: number) =>
    [...drawn(g, w).svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)]
      .filter((m) => !/gx-tk/.test(m[1]!))
      .map((m) => ({ text: clean(m[2]!), size: Math.max(0, ...[...m[0].matchAll(/font-size[:=]"?\s*([\d.]+)/g)].map((q) => Number(q[1]))) }));
  const seen = (g: Checked, w: number) =>
    words(g, w)
      .map((q) => q.text)
      .join(" | ");
  const title = (g?: Checked) => (g ? fill(g.recipe.title, g.recipe) : "");
  /** The names a press gives the dark marks, and the light ones. */
  const who = (g: Checked, w: number, shade: "strong" | "soft") => {
    const h = drawn(g, w).hits;
    return [
      ...new Set(
        h.shade.flatMap((s, k) =>
          s === shade
            ? [
                h
                  .read(k)
                  .rows.map((r) => r.text)
                  .join(", ") || h.read(k).title,
              ]
            : [],
        ),
      ),
    ];
  };
  const dark = (g: Checked, w: number) => who(g, w, "strong"),
    light = (g: Checked, w: number) => who(g, w, "soft");
  const both = (what: string, good: (w: number) => boolean, got: (w: number) => unknown) => {
    for (const w of SIZES) is(`${what}, ${w} wide`, good(w), got(w));
  };

  /** The table a screen reader gets, one line a row. */
  const hidden = (g: Checked) =>
    (/<table[\s\S]*?<\/table>/.exec(figure(g, [720]).html)?.[0] ?? "")
      .replace(/<\/t[hd]>\s*(?=<t[hd])/g, " | ")
      .replace(/<\/tr>/g, "\n")
      .replace(/<[^>]+>/g, "");

  /* ---- a recipe by hand, for a drawing on its own ---- */
  const rec = (over: any) => ({
    v: 1,
    table: "T1",
    names: { row: "thing" },
    title: "",
    minis: [],
    facts: [],
    stated: [],
    from: { kind: "csv", file: "made.csv" },
    origin: "ai",
    misses: [],
    ...over,
  });
  const lev = (name: string, levels: string[], v: number[] = levels.map((_, i) => i)) => ({ name, type: "group", levels, v });
  const num = (name: string, v: number[], more: any = {}) => ({ name, type: "number", dp: 0, v, ...more });
  const made = (recipe: any, ...cols: any[]): Checked =>
    ({
      recipe: rec({ ...recipe, names: { row: "thing", ...Object.fromEntries(cols.map((c) => [c.name, c.name])), ...recipe.names } }),
      data: { rows: cols[0].v.length, cols },
    }) as any;

  /* ================ 1. nothing is picked out unless the finding is about it ================ */
  {
    const parks = lev("Park", ["Beeches", "Cooper Field", "Dell", "Eastgate", "Fen Side"]),
      bins = [num("Overflowing", [40, 71, 55, 38, 62]), num("Bins checked", [120, 130, 110, 140, 125])],
      shares = (over: any) =>
        made(
          { form: "shares", x: "Park", y: ["Overflowing", "Bins checked"], title: "Overflowing bins are common in every park", ...over },
          parks,
          ...bins,
        );
    both(
      "five parks and nobody named: none of them is dark",
      (w) => !dark(shares({}), w).length,
      (w) => dark(shares({}), w),
    );
    both(
      "the title calls one park by its name: that one is dark",
      (w) => dark(shares({ title: "Bins overflowed most often in Cooper Field" }), w).join() === "Cooper Field",
      (w) => dark(shares({ title: "Bins overflowed most often in Cooper Field" }), w),
    );
    both(
      "the plan's own row stays dark",
      (w) => dark(shares({ strong: "Dell" }), w).join() === "Dell",
      (w) => dark(shares({ strong: "Dell" }), w),
    );
    both(
      "the plan's two rows stay dark",
      (w) =>
        dark(shares({ strongs: ["Dell", "Eastgate"] }), w)
          .sort()
          .join() === "Dell,Eastgate",
      (w) => dark(shares({ strongs: ["Dell", "Eastgate"] }), w),
    );
    both(
      "the marked share's row stays dark",
      (w) =>
        dark(
          shares({
            mark: "F1",
            facts: [
              {
                id: "F1",
                kind: "share",
                table: "T1",
                cols: ["Overflowing", "Park"],
                where: "Park = Beeches",
                value: 33.3,
                text: "33%",
                of: 120,
                from: "all",
              },
            ],
          }),
          w,
        ).join() === "Beeches",
      (w) =>
        dark(
          shares({
            mark: "F1",
            facts: [
              {
                id: "F1",
                kind: "share",
                table: "T1",
                cols: ["Overflowing", "Park"],
                where: "Park = Beeches",
                value: 33.3,
                text: "33%",
                of: 120,
                from: "all",
              },
            ],
          }),
          w,
        ),
    );
    both(
      "nobody is dark where the plan says nobody is",
      (w) => !dark(shares({ strong: "" }), w).length,
      (w) => dark(shares({ strong: "" }), w),
    );

    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"],
      late = made(
        { form: "shares", x: "Month", y: ["Late", "Parcels"], title: "One parcel in six arrived late" },
        lev("Month", months),
        num("Late", [21, 19, 24, 17, 20, 22, 18, 23, 19, 25]),
        num("Parcels", [130, 122, 141, 118, 127, 133, 121, 138, 119, 144]),
      );
    both(
      "ten months: the last of them isn't dark for being last",
      (w) => !dark(late, w).length,
      (w) => dark(late, w),
    );

    const fed = made(
      { form: "shares", x: "Feeder", y: ["Emptied"], title: "Birds emptied most feeders by noon" },
      lev("Feeder", ["Seed", "Suet", "Nut"], [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2]),
      lev("Emptied", ["No", "Yes"], [1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 0]),
    );
    const full = (g: Checked, w: number) => {
      const h = drawn(g, w).hits;
      return h.shade.filter((s) => s === "strong").length;
    };
    both(
      "three feeders drawn dot by dot: no dot is dark",
      (w) => full(fed, w) === 0,
      (w) => full(fed, w),
    );

    const few = (over: any) =>
        made(
          {
            form: "few",
            y: ["S1", "S2", "S3"],
            title: "Three stalls sold cakes",
            stated: [
              ["S1", 12],
              ["S2", 19],
              ["S3", 15],
            ].map(([id, v]) => ({ id, text: String(v), value: v, quote: "" })),
            names: { S1: "Top stall", S2: "Gate stall", S3: "Hall stall", what: "Cakes sold" },
            ...over,
          },
          num("n", [0]),
        ),
      hotFew = (g: Checked, w: number) => {
        const h = drawn(g, w).hits;
        return h.shade.flatMap((s, k) => (s === "strong" ? [h.read(k).rows[0]!.text] : []));
      };
    both(
      "three stated numbers and nobody named: none of them is dark",
      (w) => !hotFew(few({}), w).length,
      (w) => hotFew(few({}), w),
    );
    both(
      "the stated number the title is about is dark",
      (w) => hotFew(few({ title: "The gate stall sold the most cakes" }), w).join() === "Gate stall",
      (w) => hotFew(few({ title: "The gate stall sold the most cakes" }), w),
    );
    both(
      "the marked number stays dark",
      (w) => hotFew(few({ mark: "S1" }), w).join() === "Top stall",
      (w) => hotFew(few({ mark: "S1" }), w),
    );

    const some = (n: number, at: number, k: number) =>
        Array.from({ length: n }, (_, i) => Math.round(at + 14 * Math.sin(i * 1.7 + k) + 9 * Math.cos(i * 0.6 * (k + 1)))),
      kinds = (n: number, sets: number) => Array.from({ length: n * sets }, (_, i) => Math.floor(i / n));
    const spread = (names: string[], over: any = {}) =>
        made(
          { form: "spreads", y: ["Wait"], by: "Clinic", title: "Waits differ between the clinics", ...over },
          lev("Clinic", names, kinds(60, names.length)),
          num(
            "Wait",
            names.flatMap((_, k) => some(60, 60 + 25 * k, k)),
            { unit: "min" },
          ),
        ),
      darkSets = (g: Checked, w: number) => {
        const h = drawn(g, w).hits;
        return [...new Set(h.shade.flatMap((s, k) => (s === "strong" ? [h.read(k).rows.at(-1)!.text] : [])))];
      };
    both(
      "three spreads and nobody named: none is dark",
      (w) => !darkSets(spread(["Ash", "Birch", "Cedar"]), w).length,
      (w) => darkSets(spread(["Ash", "Birch", "Cedar"]), w),
    );
    both(
      "three spreads: the one the title names is dark",
      (w) => darkSets(spread(["Ash", "Birch", "Cedar"], { title: "Birch keeps people waiting longer" }), w).join() === "Birch",
      (w) => darkSets(spread(["Ash", "Birch", "Cedar"], { title: "Birch keeps people waiting longer" }), w),
    );
    both(
      "two spreads keep their two shades, the later one dark",
      (w) => darkSets(spread(["Old booking", "New booking"]), w).join() === "New booking",
      (w) => darkSets(spread(["Old booking", "New booking"]), w),
    );

    const dots = (names: string[], over: any = {}) =>
      made(
        { form: "cloud", x: "Depth", y: ["Light"], by: "Lake", title: "Light falls with depth", ...over },
        lev("Lake", names, kinds(14, names.length)),
        num(
          "Depth",
          names.flatMap(() => Array.from({ length: 14 }, (_, i) => i + 1)),
        ),
        num(
          "Light",
          names.flatMap((_, k) => Array.from({ length: 14 }, (_, i) => 90 - 5 * i - 6 * k + (i % 3))),
        ),
      );
    const darkCloud = (g: Checked, w: number) => {
      const h = drawn(g, w).hits;
      return [...new Set(h.shade.flatMap((s, k) => (s === "strong" ? h.read(k).rows.flatMap((r) => (r.shade ? [r.text] : [])) : [])))];
    };
    both(
      "three lakes in one cloud and nobody named: none is dark",
      (w) => !darkCloud(dots(["Upper", "Middle", "Lower"]), w).length,
      (w) => darkCloud(dots(["Upper", "Middle", "Lower"]), w),
    );
    both(
      "two lakes keep their two shades, the later one dark",
      (w) => darkCloud(dots(["Upper", "Lower"]), w).join() === "Lower",
      (w) => darkCloud(dots(["Upper", "Lower"]), w),
    );

    const year = made(
      { form: "shares", x: "School", y: ["Walk", "Pupils"], by: "Year", title: "More pupils walk to school than a year ago" },
      lev("School", ["Hilltop", "Marsh Lane", "St Bride"], [0, 0, 1, 1, 2, 2]),
      lev("Year", ["2023", "2024"], [0, 1, 0, 1, 0, 1]),
      num("Walk", [80, 110, 64, 90, 71, 98]),
      num("Pupils", [240, 246, 210, 214, 230, 228]),
    );
    both(
      "two years in each row keep their two shades with a key",
      (w) => {
        const h = drawn(year, w).hits;
        return h.shade.filter((s) => s === "strong").length === 3 && /2023/.test(seen(year, w)) && /2024/.test(seen(year, w));
      },
      (w) => seen(year, w),
    );
  }
  {
    // Three printers, forty jobs each, and the finding is about the first of them.
    const jobs = (k: number) => Array.from({ length: 40 }, (_, i) => 20 + 7 * k + ((i * 13 + 5 * k) % 29) + (i % 9 === 0 ? 25 + 6 * k : 0)),
      sets = ["Foyer", "Library", "Studio"],
      at = sets.map((_, k) => jobs(k)),
      sorted = at.map((v) => [...v].sort((a, b) => a - b)),
      pc = (v: number[], p: number) => {
        const z = (v.length - 1) * p,
          l = Math.floor(z);
        return l + 1 < v.length ? v[l]! + (z - l) * (v[l + 1]! - v[l]!) : v[l]!;
      },
      say = (v: number) => v.toFixed(1);
    const csv = file("print_jobs.csv", ["printer,wait_s", ...sets.flatMap((n, k) => at[k]!.map((v) => `${n},${v}`))].join("\n")),
      report = file(
        "report.md",
        `# Which printer keeps people waiting?\n\nI timed forty jobs on each of three printers, in seconds.\n\n| Printer | Median wait (s) | 95th percentile wait (s) |\n|---|---|---|\n${sets.map((n, k) => `| ${n} | ${say(pc(sorted[k]!, 0.5))} | ${say(pc(sorted[k]!, 0.95))} |`).join("\n")}\n\nThe foyer printer kept people waiting least.\n`,
      );
    const ask = (strong: string[], t: string) => ({
      rowIs: "printer",
      rowsAre: "printers",
      measure: "Wait, s",
      across: ["Median", "95th percentile"],
      rows: sets.map((n, k) => ({ name: n, values: [say(pc(sorted[k]!, 0.5)), say(pc(sorted[k]!, 0.95))] })),
      strong,
      title: t,
    });
    const darkSets = (g: Checked, w: number) => {
      const h = drawn(g, w).hits;
      return [...new Set(h.shade.flatMap((s, k) => (s === "strong" ? [h.read(k).rows.at(-1)!.text] : [])))];
    };
    const a = await graph([report, csv], ask(["Foyer"], "The foyer printer kept people waiting least")),
      b = await graph([report, csv], ask([], "Jobs waited longer on some printers than on others"));
    is("three printers: the spreads are drawn", a.every?.recipe.form === "spreads" && b.every?.recipe.form === "spreads", [
      a.every?.recipe.form,
      b.every?.recipe.form,
      a.misses,
    ]);
    if (a.every && b.every) {
      both(
        "the printer the plan picks out is the dark one",
        (w) => darkSets(a.every!, w).join() === "Foyer",
        (w) => darkSets(a.every!, w),
      );
      both(
        "and with none picked out none is dark",
        (w) => !darkSets(b.every!, w).length,
        (w) => darkSets(b.every!, w),
      );
    }
  }
  {
    // Rows that are each a part of the file: one of them holds every visit. With none picked out, that is the one drawn.
    const n = 60,
      visits = Array.from({ length: n }, (_, i) => ({
        form: i % 2 ? "new" : "old",
        child: i % 5 === 0 ? "yes" : "no",
        min: 18 + ((i * 7) % 11) + (i % 2 ? 0 : 4) + (i % 5 === 0 ? 9 : 0),
      })),
      mean = (f: string, all: boolean) => {
        const v = visits.filter((q) => q.form === f && (all || q.child === "no")).map((q) => q.min);
        return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2);
      };
    const csv = file("visits.csv", ["visit,form,with_child,minutes", ...visits.map((q, i) => `${i + 1},${q.form},${q.child},${q.min}`)].join("\n")),
      report = file(
        "report.md",
        `# Does the new form make visits shorter?\n\nI timed ${n} visits to the desk, in minutes.\n\n| Visits counted | Old form | New form |\n|---|---|---|\n| All visits | ${mean("old", true)} | ${mean("new", true)} |\n| Without a child | ${mean("old", false)} | ${mean("new", false)} |\n\nVisits were shorter on the new form either way.\n`,
      );
    const ask = (strong: string[]) => ({
      kind: "pairs",
      rowIs: "visits counted",
      rowsAre: "visits counted",
      measure: "Mean minutes",
      across: ["Old form", "New form"],
      rows: [
        { name: "All visits", values: [mean("old", true), mean("new", true)] },
        { name: "Without a child", values: [mean("old", false), mean("new", false)] },
      ],
      strong,
      title: "Visits were shorter on the new form either way",
    });
    const a = await graph([report, csv], ask([])),
      b = await graph([report, csv], ask(["Without a child"])),
      rows = (g?: Checked) => g?.data?.rows;
    is("nobody picked out: all sixty visits are drawn, and not the last row's own", rows(a.every) === n, [rows(a.every), a.misses]);
    is("the row the plan picks out is still the one drawn", rows(b.every) === visits.filter((q) => q.child === "no").length, [
      rows(b.every),
      b.misses,
    ]);
  }

  /* ================ 2. the numbers in the title are on the picture under it ================ */
  {
    const two = (t: string, rows: [string, number, number][], over: any = {}) =>
      made(
        { form: "shares", x: "Half", y: ["Late", "Parcels"], strong: "", title: t, ...over },
        lev(
          "Half",
          rows.map((r) => r[0]),
        ),
        num(
          "Late",
          rows.map((r) => r[1]),
        ),
        num(
          "Parcels",
          rows.map((r) => r[2]),
        ),
      );
    const stated = (...l: [string, string][]) => ({
        stated: l.map(([id, text]) => ({ id, text, value: Number(text.replace(/[^\d.]/g, "")), quote: "" })),
      }),
      months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"];
    const late = (t: string, a: number[], b: number[], over: any = {}) =>
      made(
        { form: "shares", x: "Month", y: ["Late", "Parcels"], strong: "", title: t, ...over },
        lev("Month", months),
        num("Late", a),
        num("Parcels", b),
      );
    const A = [21, 19, 24, 17, 20, 9, 7, 11, 8, 12],
      B = [130, 122, 141, 118, 127, 133, 121, 138, 119, 144],
      sum = (v: number[], i: number, j: number) => v.slice(i, j).reduce((p, q) => p + q, 0),
      t = "Late parcels fell from {S1} to {S2}",
      given = stated(["S1", "15.8%"], ["S2", "7.2%"]),
      flat = two(
        t,
        [
          ["January to May", sum(A, 0, 5), sum(B, 0, 5)],
          ["June to October", sum(A, 5, 10), sum(B, 5, 10)],
        ],
        given,
      );
    is(
      "ten months, none of them 15.8% or 7.2%: a number is missed",
      unseen(late(t, A, B, given), flat) === "15.8",
      unseen(late(t, A, B, given), flat),
    );
    is(
      "one of the two happens to be a month's own: the other is missed",
      unseen(late(t, [79, ...A.slice(1)], [500, ...B.slice(1)], given), flat) === "7.2",
      unseen(late(t, [79, ...A.slice(1)], [500, ...B.slice(1)], given), flat),
    );
    const marks = (names: string[], at: number[][], over: any = {}) =>
        made(
          { form: "marks", y: ["Time"], by: "Route", strong: "", centre: "mean", ...over },
          lev(
            "Route",
            names,
            at.flatMap((v, k) => v.map(() => k)),
          ),
          num("Time", at.flat(), { unit: "min" }),
        ),
      rows = (names: string[], v: number[], dp: number, over: any = {}) =>
        made(
          { form: "marks", small: "names", y: ["Mean time"], by: "Route", strong: "", ...over },
          lev("Route", names),
          num(
            "Mean time",
            v.map((q) => Math.round(q * 10 ** dp)),
            { dp, unit: "min" },
          ),
        );
    const hill = [31, 33, 36, 30, 34, 35],
      flatRoad = [24, 26, 23, 27, 25, 26],
      mean = (v: number[]) => v.reduce((p, q) => p + q, 0) / v.length,
      fact = (id: string, v: number, text: string, name: string) => ({
        id,
        kind: "mean",
        table: "T1",
        cols: ["Time", "Route"],
        where: `Route = ${name}`,
        value: v,
        text,
        from: "all",
      });
    const names = ["Hill road", "Canal path"],
      said = "The canal path took {S1} minutes and the hill road {S2}",
      n2 = stated(["S1", "25.2"], ["S2", "33.2"]),
      plainRows = rows(names, [mean(hill), mean(flatRoad)], 1, { title: said, ...n2 });
    is(
      "only one of two averages stands on the picture: the other is missed",
      unseen(marks(["Hill road"], [hill], { title: said, ...n2, facts: [fact("F1", mean(hill), "33.2 min", "Hill road")] }), plainRows) === "25.2",
      unseen(marks(["Hill road"], [hill], { title: said, ...n2 }), plainRows),
    );
    const thirty = { title: "Rides took {S1} minutes", ...stated(["S1", "30"]) },
      loose = marks(["Canal path"], [[20, 30, 40, 20, 30, 40, 31, 33]], thirty);
    is(
      "a number that is only on the scale is missed",
      unseen(loose, rows(names, [30, 25], 0, thirty)) === "30" && /gx-tk[^>]*>30</.test(drawn(loose, 720).svg),
      unseen(loose, rows(names, [30, 25], 0, thirty)),
    );
    // What must stay as it is.
    is(
      "both averages are printed: nothing is missed",
      unseen(
        marks(names, [hill, flatRoad], {
          title: said,
          ...n2,
          facts: [fact("F1", mean(hill), "33.2 min", "Hill road"), fact("F2", mean(flatRoad), "25.2 min", "Canal path")],
        }),
        plainRows,
      ) === null,
      unseen(marks(names, [hill, flatRoad], { title: said, ...n2 }), plainRows),
    );
    is(
      "a title with no number in it misses nothing",
      unseen(
        late("Fewer parcels came late after May", A, B),
        two("Fewer parcels came late after May", [
          ["January to May", 101, 638],
          ["June to October", 45, 655],
        ]),
      ) === null,
    );
    is(
      "a price that neither picture prints decides nothing",
      unseen(
        late("The {S1} locker came in June", A, B, stated(["S1", "£40"])),
        two(
          "The {S1} locker came in June",
          [
            ["January to May", 101, 638],
            ["June to October", 45, 655],
          ],
          stated(["S1", "£40"]),
        ),
      ) === null,
    );
    is(
      "a title may round what the picture prints",
      unseen(
        marks(names, [hill, flatRoad], {
          title: "The hill road took {S1} minutes",
          ...stated(["S1", "33"]),
          facts: [fact("F1", mean(hill), "33.2 min", "Hill road")],
        }),
        rows(names, [33.2, 25.2], 1, { title: "The hill road took {S1} minutes", ...stated(["S1", "33"]) }),
      ) === null,
    );
    is(
      "counts of a whole are read as they are printed",
      unseen(
        two(
          "Late parcels fell from {S1} to {S2}",
          [
            ["Old round", 37, 50],
            ["New round", 11, 50],
          ],
          stated(["S1", "37"], ["S2", "11"]),
        ),
        two(
          "Late parcels fell from {S1} to {S2}",
          [
            ["Old round", 37, 50],
            ["New round", 11, 50],
          ],
          stated(["S1", "37"], ["S2", "11"]),
        ),
      ) === null,
    );
    is(
      "a comma in a thousand makes no other number",
      unseen(
        marks(names, [hill.map((v) => v * 40), flatRoad.map((v) => v * 40)], {
          title: "The hill road took {S1} minutes",
          ...stated(["S1", "1327"]),
          facts: [fact("F1", 40 * mean(hill), "1,327 min", "Hill road")],
        }),
        rows(names, [1327, 1007], 0, { title: "The hill road took {S1} minutes", ...stated(["S1", "1327"]) }),
      ) === null,
    );
  }
  {
    // The same from a file: each row is a part of it, and the title gives the numbers of the row that isn't drawn.
    const n = 60,
      visits = Array.from({ length: n }, (_, i) => ({
        form: i % 2 ? "new" : "old",
        child: i % 5 === 0 ? "yes" : "no",
        min: 18 + ((i * 7) % 11) + (i % 2 ? 0 : 4) + (i % 5 === 0 ? 9 : 0),
      })),
      mean = (f: string, all: boolean) => {
        const v = visits.filter((q) => q.form === f && (all || q.child === "no")).map((q) => q.min);
        return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1);
      };
    const csv = file("visits.csv", ["visit,form,with_child,minutes", ...visits.map((q, i) => `${i + 1},${q.form},${q.child},${q.min}`)].join("\n")),
      report = file(
        "report.md",
        `# Does the new form make visits shorter?\n\nI timed ${n} visits to the desk, in minutes.\n\n| Visits counted | Old form | New form |\n|---|---|---|\n| All visits | ${mean("old", true)} | ${mean("new", true)} |\n| Without a child | ${mean("old", false)} | ${mean("new", false)} |\n\nWithout a child, visits fell from ${mean("old", false)} to ${mean("new", false)} minutes.\n`,
      );
    const ask = (t: string, strong: string[] = []) => ({
      kind: "pairs",
      rowIs: "visits counted",
      rowsAre: "visits counted",
      measure: "Mean minutes",
      across: ["Old form", "New form"],
      rows: [
        { name: "All visits", values: [mean("old", true), mean("new", true)] },
        { name: "Without a child", values: [mean("old", false), mean("new", false)] },
      ],
      strong,
      title: t,
    });
    const a = await graph([report, csv], ask(`Visits fell from ${mean("old", false)} to ${mean("new", false)} minutes`, ["All visits"])),
      b = await graph([report, csv], ask(`Visits fell from ${mean("old", true)} to ${mean("new", true)} minutes`, ["All visits"])),
      c = await graph([report, csv], ask("Visits got shorter with the new form", ["All visits"]));
    is("the title gives the numbers of the row that isn't drawn: the rows come first", a.show === "plain" && !!a.every, [
      a.show,
      title(a.every ?? a.plain),
      a.misses,
    ]);
    is("the title gives the numbers that are drawn: every reading comes first", b.show === "every", [b.show, b.misses]);
    is("a title without numbers: every reading comes first", c.show === "every", [c.show, c.misses]);
  }

  /* ================ 3. the rows behind two or more groups, drawn so that both are there ================ */
  {
    /** Where a drawing's upright lines stand, and from where to where; and each word with its place. */
    const lines = (g: Checked, w: number, cls: string) =>
        [...drawn(g, w).svg.matchAll(new RegExp(`<path class="gx-l ${cls}" d="M([\\d.]+) ([\\d.]+)V([\\d.]+)"`, "g"))].map(
          (m) => [Number(m[1]), Number(m[2]), Number(m[3])] as const,
        ),
      spots = (g: Checked, w: number) => {
        const h = drawn(g, w).hits;
        return h.y.map((y, k) => ({ x: h.x[k]!, y, shade: h.shade[k]!, what: h.read(k) }));
      };
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      A = [14, 11, 15, 13, 16, 12, 6, 5, 7, 4, 6, 5],
      B = [120, 104, 131, 118, 127, 109, 125, 119, 138, 111, 129, 122],
      sum = (v: number[], i: number, j: number) => v.slice(i, j).reduce((p, q) => p + q, 0),
      pc = (a: number, b: number) => (100 * a) / b;
    const step = (id: string, x: string, from: string, to: string, v: number, kind = "share", dp = 1, y = ["Late", "Parcels"]) => ({
      id,
      kind,
      table: "T1",
      cols: y,
      where: `${x} >= ${from} and ${x} <= ${to}`,
      value: v,
      text: `${v.toFixed(dp)}${kind === "share" ? "%" : ""}`,
      from: "all",
    });
    const F1 = step("F1", "Month", "Jan", "Jun", pc(sum(A, 0, 6), sum(B, 0, 6))),
      F2 = step("F2", "Month", "Jul", "Dec", pc(sum(A, 6, 12), sum(B, 6, 12))),
      year = (over: any = {}) =>
        made(
          {
            form: "shares",
            x: "Month",
            y: ["Late", "Parcels"],
            title: "Late parcels fell from {F1} to {F2}",
            steps: ["F1", "F2"],
            facts: [F1, F2],
            ...over,
            names: { F1: "Before the new van", F2: "With the new van", ...over.names },
          },
          lev("Month", months),
          num("Late", A),
          num("Parcels", B),
        );
    both(
      "twelve months in two halves: the first light and the second dark",
      (w) => light(year(), w).length === 6 && dark(year(), w).length === 6 && /Jan/.test(light(year(), w)[0]!) && /Jul/.test(dark(year(), w)[0]!),
      (w) => [light(year(), w), dark(year(), w)],
    );
    both(
      "both halves' own shares and names are on the picture, and every month's",
      (w) =>
        [F1.text, F2.text, "Before the new van", "With the new van", ...months, "11.7%", "4.1%"].every((t) =>
          words(year(), w).some((q) => q.text === t),
        ),
      (w) => seen(year(), w),
    );
    both(
      "each share is an upright line through its own months and no others",
      (w) => {
        const l = lines(year(), w, "gx-mean"),
          p = spots(year(), w);
        return (
          l.length === 2 &&
          l.every(([, a, b], k) => p.every((q) => (q.y > a && q.y < b) === (q.shade === (k ? "strong" : "soft")))) &&
          l[0]![0] > l[1]![0]
        );
      },
      (w) => lines(year(), w, "gx-mean"),
    );
    both(
      "there is more room between the halves than between the months",
      (w) => {
        const y = spots(year(), w)
            .map((q) => q.y)
            .sort((a, b) => a - b),
          d = y.slice(1).map((v, i) => v - y[i]!);
        return d[5]! > 1.5 * Math.max(...d.filter((_, i) => i !== 5));
      },
      (w) => spots(year(), w).map((q) => q.y),
    );
    both(
      "the two shares are the largest numbers on it",
      (w) => {
        const l = words(year(), w)
          .filter((q) => /\d/.test(q.text))
          .sort((a, b) => b.size - a.size);
        return [F1.text, F2.text].every((t) => l.slice(0, 2).some((q) => q.text === t)) && l[2]!.size < l[0]!.size - 3;
      },
      (w) =>
        words(year(), w)
          .filter((q) => /\d/.test(q.text))
          .slice(0, 5),
    );
    {
      // The same months read from a file: 14 late of 120 parcels is one month's reading, not two, so the graph is of 12 months and says no other count.
      const csv = file("parcels.csv", ["month,late,parcels", ...months.map((m, i) => `${m},${A[i]},${B[i]}`)].join("\n")),
        at = [
          [0, 6],
          [6, 12],
        ].map(([i, j]) => [sum(A, i!, j!), sum(B, i!, j!)] as const),
        said = at.map(([p, q]) => `${pc(p, q).toFixed(1)}%`);
      const names2 = ["January to June", "July to December"],
        g = await graph(
          [
            file(
              "report.md",
              `# Did the new van help?\n\nWe counted late parcels each month for a year. The new van came in July.\n\n| Period | Late | Parcels |\n|---|---|---|\n${names2.map((n, k) => `| ${n} | ${at[k]![0]} | ${at[k]![1]} |`).join("\n")}\n\nFrom January to June ${said[0]} of parcels were late. From July to December it was ${said[1]}.\n`,
            ),
            csv,
          ],
          {
            kind: "shares",
            rowIs: "period",
            rowsAre: "periods",
            measure: "Late parcels",
            across: ["Late", "Parcels"],
            rows: names2.map((name, k) => ({ name, values: at[k]!.map(String) })),
            title: `Late parcels fell from ${said[0]} to ${said[1]} with the new van`,
          },
        );
      is(
        "twelve months from a file are drawn, each as one reading",
        !!g.every &&
          g.every.data!.rows === 12 &&
          g.every.recipe.form === "shares" &&
          g.every.recipe.names.row === "month" &&
          g.every.recipe.holds === undefined,
        [g.show, g.every?.recipe.form, g.every?.recipe.names, g.every?.recipe.holds, g.misses],
      );
    }
    is(
      "the hidden table gives each half's share under its own name",
      hidden(year()).includes(`Before the new van | ${F1.text}`) &&
        hidden(year()).includes(`With the new van | ${F2.text}`) &&
        !/ or more/.test(hidden(year())),
      hidden(year()),
    );
    both(
      "the finding is about the first half, and the plan says so: that one is dark",
      (w) => dark(year({ strong: "Before the new van" }), w).length === 6 && /Jan/.test(dark(year({ strong: "Before the new van" }), w)[0]!),
      (w) => dark(year({ strong: "Before the new van" }), w),
    );
    const three = (t: string) => {
      const q = [
          [0, 4],
          [4, 8],
          [8, 12],
        ] as const,
        f = q.map(([i, j], k) => step(`F${k + 1}`, "Month", months[i]!, months[j - 1]!, pc(sum(A, i, j), sum(B, i, j))));
      return made(
        {
          form: "shares",
          x: "Month",
          y: ["Late", "Parcels"],
          title: t,
          steps: ["F1", "F2", "F3"],
          facts: f,
          names: { F1: "Old van", F2: "Hired van", F3: "New van" },
        },
        lev("Month", months),
        num("Late", A),
        num("Parcels", B),
      );
    };
    both(
      "three groups and nobody named: none is dark",
      (w) =>
        !dark(three("Late parcels fell with every change"), w).length &&
        lines(three("Late parcels fell with every change"), w, "gx-mean").length === 3,
      (w) => dark(three("Late parcels fell with every change"), w),
    );
    both(
      "three groups and the title names one: that one is dark",
      (w) =>
        dark(three("Fewest parcels came late with the hired van"), w).length === 4 &&
        /May/.test(dark(three("Fewest parcels came late with the hired van"), w)[0]!),
      (w) => dark(three("Fewest parcels came late with the hired van"), w),
    );
    const cafes = ["Alder Lane", "Bridge End", "Canal Side", "Dene Street", "Elm Row", "Ferry Road", "Glebe", "High Cross"],
      takings = [410, 388, 432, 401, 520, 498, 541, 507],
      mean = (v: number[]) => v.reduce((p, q) => p + q, 0) / v.length,
      M1 = step("F1", "Café", "Alder Lane", "Dene Street", mean(takings.slice(0, 4)), "mean", 0, ["Takings"]),
      M2 = step("F2", "Café", "Elm Row", "High Cross", mean(takings.slice(4)), "mean", 0, ["Takings"]);
    const shop = (over: any = {}) =>
      made(
        {
          form: "marks",
          small: "names",
          by: "Café",
          y: ["Takings"],
          title: "Cafés with outdoor seats took more",
          steps: ["F1", "F2"],
          facts: [
            { ...M1, text: `£${Math.round(M1.value)}` },
            { ...M2, text: `£${Math.round(M2.value)}` },
          ],
          ...over,
          names: { F1: "No outdoor seats", F2: "Outdoor seats", ...over.names },
        },
        lev("Café", cafes),
        num("Takings", takings, { unit: "£" }),
      );
    both(
      "one number a row, in groups with an average each: the averages, their names and every row",
      (w) =>
        [`£${Math.round(M1.value)}`, `£${Math.round(M2.value)}`, "No outdoor seats", "Outdoor seats", "average", ...cafes, "£541"].every((t) =>
          words(shop(), w).some((q) => q.text === t),
        ) &&
        lines(shop(), w, "gx-mean").length === 2 &&
        dark(shop(), w).length === 4,
      (w) => seen(shop(), w),
    );
    const many = (n: number) => {
      const v = Array.from({ length: n }, (_, i) => 40 + ((i * 7) % 13) + (i < n / 2 ? 0 : 20)),
        l = v.map(
          (_, i) =>
            `${["Ash", "Birch", "Cedar", "Dogwood", "Elder"][i % 5]!} ${["North", "East", "South", "West", "Mid", "Low", "High"][Math.floor(i / 5)]!}`,
        ),
        h = Math.ceil(n / 2),
        f = [
          step("F1", "Plot", l[0]!, l[h - 1]!, mean(v.slice(0, h)), "mean", 1, ["Height"]),
          step("F2", "Plot", l[h]!, l[n - 1]!, mean(v.slice(h)), "mean", 1, ["Height"]),
        ];
      return made(
        {
          form: "marks",
          small: "names",
          by: "Plot",
          y: ["Height"],
          title: "Fed plots grew taller",
          steps: ["F1", "F2"],
          facts: f,
          names: { F1: "Not fed", F2: "Fed" },
        },
        lev("Plot", l),
        num("Height", v, { unit: "cm" }),
      );
    };
    both(
      "thirty rows still stand clear of each other",
      (w) => {
        const y = spots(many(30), w)
          .map((q) => q.y)
          .sort((a, b) => a - b);
        return lines(many(30), w, "gx-mean").length === 2 && y.length === 30 && Math.min(...y.slice(1).map((v, i) => v - y[i]!)) >= 20;
      },
      (w) => spots(many(30), w).length,
    );
    both(
      "no word lies over another",
      (w) =>
        [year(), shop(), three("Late parcels fell with every change"), many(30)].every((g) => {
          const b = drawn(g, w).scene.room.held.filter((q) => q.kind === "label");
          return b.every((p, i) =>
            b.every((q, j) => j <= i || p.x + p.w <= q.x + 1 || q.x + q.w <= p.x + 1 || p.y + p.h <= q.y + 3 || q.y + q.h <= p.y + 3),
          );
        }),
      () => "",
    );
    // What must stay as it is.
    const flat = (g: Checked, w: number) => !lines(g, w, "gx-mean").length;
    both(
      "thirty-two rows are too many: no groups",
      (w) => flat(many(32), w),
      (w) => lines(many(32), w, "gx-mean"),
    );
    both(
      "one number only: no groups",
      (w) => flat(year({ steps: ["F1"] }), w),
      (w) => lines(year({ steps: ["F1"] }), w, "gx-mean"),
    );
    both(
      "no numbers for the groups: the months as they were, and none dark",
      (w) => flat(year({ steps: undefined }), w) && !dark(year({ steps: undefined }), w).length,
      (w) => dark(year({ steps: undefined }), w),
    );
    both(
      "groups that share a month: no groups",
      (w) => flat(year({ facts: [step("F1", "Month", "Jan", "Jul", 10), F2] }), w),
      (w) => lines(year({ facts: [step("F1", "Month", "Jan", "Jul", 10), F2] }), w, "gx-mean"),
    );
    both(
      "a month in no group: no groups",
      (w) => flat(year({ facts: [step("F1", "Month", "Jan", "May", 10), F2] }), w),
      () => "",
    );
    both(
      "a group of one: no groups",
      (w) => flat(year({ facts: [step("F1", "Month", "Jan", "Jan", 10), step("F2", "Month", "Feb", "Dec", 7)] }), w),
      () => "",
    );
    const weeks = made(
      {
        form: "shares",
        x: "Week",
        y: ["Late", "Parcels"],
        title: "Late parcels fell from {F1} to {F2}",
        steps: ["F1", "F2"],
        facts: [step("F1", "Week", "1", "6", F1.value), step("F2", "Week", "7", "12", F2.value)],
      },
      { name: "Week", type: "order", dp: 0, v: months.map((_, i) => i + 1) },
      num("Late", A),
      num("Parcels", B),
    );
    both(
      "twelve numbered weeks still run across",
      (w) => {
        const p = spots(weeks, w);
        return flat(weeks, w) && new Set(p.map((q) => Math.round(q.x))).size === 12;
      },
      (w) => spots(weeks, w).map((q) => Math.round(q.x)),
    );
  }
  {
    // The same from files: the write-up has two rows, and its spreadsheet a row for each thing.
    const m = (l: number[], d = 1) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(d),
      schools = ["Ashby", "Birchwood", "Colne Park", "Dunmore", "Eastgate", "Fernley", "Greyfriars", "Hollin", "Ivybank", "Kingsmead"],
      v = [61.2, 58.4, 64.9, 60.1, 63.3, 71.8, 69.4, 74.2, 70.6, 73.1],
      a = m(v.slice(0, 5)),
      b = m(v.slice(5));
    const report = (what: string) =>
        file(
          "report.md",
          `# Do breakfast clubs help attendance?\n\nI compared ten ${what} by their attendance score.\n\n| Schools | Mean attendance score |\n|---|---|\n| Without a breakfast club | ${a} |\n| With a breakfast club | ${b} |\n\nThose with a breakfast club scored ${b} on average and those without scored ${a}.\n`,
        ),
      csv = (head: string, names: string[]) =>
        file("scores.csv", [`${head},breakfast_club,attendance_score`, ...names.map((s, i) => `${s},${i < 5 ? "no" : "yes"},${v[i]}`)].join("\n"));
    const ask = {
      rowIs: "schools",
      rowsAre: "schools",
      measure: "Mean attendance score",
      rows: [
        { name: "Without a breakfast club", values: [a] },
        { name: "With a breakfast club", values: [b] },
      ],
      title: `Schools with a breakfast club scored ${b}, and ${a} without one`,
    };
    const named = await graph([report("schools"), csv("school", schools)], ask),
      coded = await graph(
        [
          report("schools"),
          csv(
            "school",
            schools.map((_, i) => `S${String(i + 1).padStart(2, "0")}`),
          ),
        ],
        ask,
      ),
      numbered = await graph(
        [
          report("schools"),
          csv(
            "school",
            schools.map((_, i) => `School ${i + 1}`),
          ),
        ],
        ask,
      );
    both(
      "ten schools by name, each group's average a line: every reading comes first",
      (w) => named.show === "every" && [a, b, ...schools, "With a breakfast club"].every((t) => words(named.every!, w).some((q) => q.text === t)),
      (w) => [named.show, named.every && seen(named.every, w), named.misses],
    );
    is(
      "and at most forty words are in view",
      !!named.every && SIZES.every((w) => countWords(figure(named.every!, [w]).html.replace(/<details[\s\S]*$/, "")) <= 40),
      named.every && SIZES.map((w) => countWords(figure(named.every!, [w]).html.replace(/<details[\s\S]*$/, ""))),
    );
    is("codes for names tell a reader nothing: the readings stay dots", coded.every?.recipe.small === undefined && !!coded.every, [
      coded.every?.recipe.small,
      coded.misses,
    ]);
    is("and so do numbered names", numbered.every?.recipe.small === undefined && !!numbered.every, [numbered.every?.recipe.small, numbered.misses]);
    const depots = ["Northgate", "Millbrook", "Harbour", "Station Road", "Airport", "Castle Hill", "Dockside", "Parkway"],
      late = [31, 28, 40, 35, 12, 9, 15, 11],
      all = [210, 190, 260, 240, 205, 180, 250, 230],
      t = (l: number[], i: number, j: number) => l.slice(i, j).reduce((p, q) => p + q, 0),
      A = [t(late, 0, 4), t(all, 0, 4)],
      B = [t(late, 4, 8), t(all, 4, 8)],
      pc = (q: number[]) => ((100 * q[0]!) / q[1]!).toFixed(1);
    const g = await graph(
      [
        file(
          "report.md",
          `# Late parcels\n\nI counted late parcels at eight depots for a week.\n\n| Scanner | Late | Parcels |\n|---|---|---|\n| Old scanner | ${A[0]} | ${A[1]} |\n| New scanner | ${B[0]} | ${B[1]} |\n\nLate parcels were ${pc(A)}% with the old scanner and ${pc(B)}% with the new one.\n`,
        ),
        file("depots.csv", ["depot,scanner,late,parcels", ...depots.map((s, i) => `${s},${i < 4 ? "old" : "new"},${late[i]},${all[i]}`)].join("\n")),
      ],
      {
        kind: "shares",
        rowIs: "scanner",
        rowsAre: "depots",
        measure: "Late parcels",
        across: ["Late", "Parcels"],
        rows: [
          { name: "Old scanner", values: [`${A[0]}`, `${A[1]}`] },
          { name: "New scanner", values: [`${B[0]}`, `${B[1]}`] },
        ],
        title: `Late parcels fell from ${pc(A)}% to ${pc(B)}% with the new scanner`,
      },
    );
    both(
      "eight depots behind two shares: both shares and every depot",
      (w) =>
        g.show === "every" &&
        [`${pc(A)}%`, `${pc(B)}%`, "Old scanner", "New scanner", ...depots].every((q) => words(g.every!, w).some((x) => x.text === q)) &&
        dark(g.every!, w).length === 4,
      (w) => [g.show, g.every && seen(g.every, w), g.misses],
    );
  }

  {
    // Totals of groups of rows: a total has no place on its rows' scale, so it stands beside the group's name and has no line.
    const stalls = ["Bread", "Cheese", "Flowers", "Honey", "Candles", "Soap"],
      day = [212, 184, 96, 143, 77, 58],
      fair = [198, 260, 141, 205, 133, 119],
      add = (l: number[]) => l.reduce((a, b) => a + b, 0),
      all = [...day, ...fair],
      own = [...stalls, "Fudge", "Olives", "Plants", "Prints", "Scarves", "Tea"],
      gbp = (v: number) => `\u00a3${v.toLocaleString("en-GB")}`;
    const csv = file("takings.csv", ["stall,market,takings", ...own.map((n, i) => `${n},${i < 6 ? "Weekday" : "Saturday"},${all[i]}`)].join("\n")),
      ask = (t: string) => ({
        kind: "dots",
        rowIs: "market",
        rowsAre: "markets",
        measure: "Total takings, \u00a3",
        rows: [
          { name: "Weekday market", values: [gbp(add(day))] },
          { name: "Saturday market", values: [gbp(add(fair))] },
        ],
        title: t,
      });
    const g = await graph(
      [
        file(
          "report.md",
          `# Is the Saturday market worth it?\n\nI wrote down what twelve stalls took at two markets, in pounds.\n\n| Market | Total takings |\n|---|---|\n| Weekday market | ${gbp(add(day))} |\n| Saturday market | ${gbp(add(fair))} |\n\nThe Saturday market took ${gbp(add(fair))} in total and the weekday market ${gbp(add(day))}.\n`,
        ),
        csv,
      ],
      ask(`The Saturday market took ${gbp(add(fair))}, and the weekday one ${gbp(add(day))}`),
    );
    both(
      "two totals from a file: every stall by name, each market's total beside its name",
      (w) =>
        !!g.every &&
        own.every((n) => seen(g.every!, w).includes(n)) &&
        [gbp(add(day)), gbp(add(fair))].every((t) => words(g.every!, w).some((q) => q.text === t)) &&
        /in all/.test(seen(g.every!, w)),
      (w) => [g.show, g.every && seen(g.every, w), g.misses],
    );
    both(
      "a total has no line through its rows, and the later group is dark",
      (w) =>
        !!g.every &&
        !/gx-mean"/.test(drawn(g.every!, w).svg) &&
        drawn(g.every!, w).hits.shade.join() === [...Array(6).fill("soft"), ...Array(6).fill("strong")].join(),
      (w) => g.every && drawn(g.every, w).hits.shade.join(),
    );
    both(
      "the scale is the stalls' own: it ends near the largest of them",
      (w) => {
        if (!g.every) return false;
        const t = [...drawn(g.every, w).svg.matchAll(/<text[^>]*gx-tk[^>]*>([\s\S]*?)<\/text>/g)].map((m) =>
          Number(clean(m[1]!).replace(/[^\d.]/g, "")),
        );
        return t.length > 1 && Math.max(...t) >= 260 && Math.max(...t) <= 400;
      },
      (w) => g.every && [...drawn(g.every, w).svg.matchAll(/<text[^>]*gx-tk[^>]*>([\s\S]*?)<\/text>/g)].map((m) => clean(m[1]!)),
    );
    is(
      "the hidden table says which market each stall is at, and what each market took",
      !!g.every &&
        [
          /Bread \| .212 \| Weekday market/,
          /Tea \| .119 \| Saturday market/,
          /Weekday market, in all \| .770/,
          /Saturday market, in all \| .1,056/,
        ].every((q) => q.test(hidden(g.every!))),
      g.every && hidden(g.every),
    );
    both(
      "and the picture has the title's numbers, so it comes first",
      () => g.show === "every" && !!g.every && !unseen(g.every, g.plain!),
      () => [g.show, g.misses],
    );
  }

  /* ================ 4. pairs stay pairs ================ */
  {
    const mean = (v: number[]) => v.reduce((p, q) => p + q, 0) / v.length,
      spread = (m: number, k: number) => [-9, -5, -2, 0, 2, 5, 9].map((d) => m + d * k);
    /** Groups under their names, each of seven readings round its own average, which the write-up prints. */
    const sales = (
      names: string[],
      at: number[],
      over: any = {},
      o: { unit?: string; dp?: number; k?: number; text?: (v: number) => string } = {},
    ) => {
      const dp = o.dp ?? 0,
        f = 10 ** dp,
        v = at.map((m) => spread(Math.round(m * f), o.k ?? 1));
      return made(
        {
          form: "marks",
          y: ["Price"],
          by: "Town",
          strong: "",
          centre: "mean",
          facts: names.map((n, k) => ({
            id: `F${k + 1}`,
            kind: "mean",
            table: "T1",
            cols: ["Price", "Town"],
            where: `Town = ${n}`,
            value: at[k]!,
            text: (o.text ?? ((q: number) => (o.unit === "£" ? `£${q.toLocaleString("en-GB")}` : `${q.toFixed(dp)}${o.unit ?? ""}`)))(at[k]!),
            from: "all",
          })),
          ...over,
        },
        lev(
          "Town",
          names,
          v.flatMap((l, k) => l.map(() => k)),
        ),
        num("Price", v.flat(), { dp, ...(o.unit ? { unit: o.unit.trim() } : {}) }),
      );
    };
    /** The groups from the top down, as a press names them, each with its shade. */
    const down = (g: Checked, w: number) => {
      const h = drawn(g, w).hits,
        at = new Map<string, { y: number[]; s: string }>();
      h.y.forEach((y, k) => {
        const n =
          h
            .read(k)
            .rows.map((r) => r.text)
            .filter((t) => /,/.test(t))
            .at(-1) ?? h.read(k).rows.at(-1)!.text;
        const q = at.get(n) ?? at.set(n, { y: [], s: h.shade[k]! }).get(n)!;
        q.y.push(y);
      });
      return [...at].map(([n, q]) => ({ n, y: mean(q.y), s: q.s })).sort((a, b) => a.y - b.y);
    };
    const order1 = (g: Checked, w: number) =>
        down(g, w)
          .map((q) => q.n)
          .join(" | "),
      joined = (g: Checked, w: number) => (drawn(g, w).svg.match(/<path class="gx-l gx-run[^"]*" d="M[\d.]+ [\d.]+V[\d.]+H/g) ?? []).length;
    const four = ["Leith, before the bridge", "Leith, after the bridge", "Crail, before the bridge", "Crail, after the bridge"],
      A = [412, 466, 380, 431],
      rose = sales(four, A, { title: "Leith's rents rose about as much as Crail's" }, { unit: "£" });
    both(
      "two towns, each before and after, in the plan's order",
      (w) => order1(rose, w) === four.join(" | "),
      (w) => order1(rose, w),
    );
    both(
      "before is light and after dark, in both",
      (w) =>
        down(rose, w)
          .map((q) => q.s)
          .join() === "soft,strong,soft,strong",
      (w) => down(rose, w),
    );
    both(
      "the title says they rose: each rise is printed, larger than any other number",
      (w) => {
        const l = words(rose, w)
          .filter((q) => /\d/.test(q.text))
          .sort((a, b) => b.size - a.size);
        return (
          l
            .slice(0, 2)
            .map((q) => q.text)
            .sort()
            .join() === "+£51,+£54" && l[2]!.size < l[1]!.size - 3
        );
      },
      (w) => words(rose, w),
    );
    both(
      "and a line joins the two averages of each",
      (w) => joined(rose, w) === 2,
      (w) => joined(rose, w),
    );
    both(
      "each town is named once, with its two times under it",
      (w) => {
        const t = words(rose, w).map((q) => q.text);
        return (
          ["Leith", "Crail"].every((n) => t.filter((q) => q === n).length === 1) &&
          t.filter((q) => q === "Before the bridge").length === 2 &&
          t.filter((q) => q === "After the bridge").length === 2
        );
      },
      (w) => seen(rose, w),
    );
    const mixed1 = [four[3]!, four[1]!, four[2]!, four[0]!],
      swapped = sales([four[1]!, four[0]!, four[3]!, four[2]!], [466, 412, 431, 380], { title: "Rents rose in both towns" }, { unit: "£" });
    void mixed1;
    both(
      "a plan that gives after first is still read before, then after",
      (w) => order1(swapped, w) === four.join(" | ") && /\+£54/.test(seen(swapped, w)),
      (w) => [order1(swapped, w), seen(swapped, w)],
    );
    const turned1 = sales(
      ["Before, Leith", "Before, Crail", "After, Leith", "After, Crail"],
      [412, 380, 466, 431],
      { title: "Rents rose in both towns" },
      { unit: "£" },
    );
    both(
      "the times down the side and the towns across: each town still has its two together",
      (w) =>
        order1(turned1, w) === "Before, Leith | After, Leith | Before, Crail | After, Crail" &&
        /\+£54/.test(seen(turned1, w)) &&
        /\+£51/.test(seen(turned1, w)),
      (w) => [order1(turned1, w), seen(turned1, w)],
    );
    const school = sales(["Year 7, girls", "Year 7, boys", "Year 8, girls", "Year 8, boys"], [52, 47, 58, 55], {
      title: "Scores rose from Year 7 to Year 8",
    });
    both(
      "two school years down the side are two groups of children and no two times: each year keeps its girls and boys together",
      (w) =>
        order1(school, w) === "Year 7, girls | Year 7, boys | Year 8, girls | Year 8, boys" &&
        ["Girls", "Boys"].every((t) => words(school, w).some((q) => q.text === t)) &&
        !/\+[68]/.test(seen(school, w)),
      (w) => [order1(school, w), seen(school, w)],
    );
    const waits = sales(
      ["Desk, 2022", "Desk, 2024", "Phone, 2022", "Phone, 2024"],
      [14.2, 9.8, 11.5, 11.9],
      { title: "Waits fell at the desk and not on the phone" },
      { unit: " min", dp: 1 },
    );
    both(
      "a fall has a minus, and years say which came first",
      (w) => /\u22124\.4 min/.test(seen(waits, w)) && /\+0\.4 min/.test(seen(waits, w)),
      (w) => seen(waits, w),
    );
    const rates = sales(
      ["Club, before", "Club, after", "No club, before", "No club, after"],
      [61.5, 70.25, 60, 61],
      { title: "Attendance rose most with a club" },
      { unit: "%", dp: 2, k: 40, text: (v) => `${v}%` },
    );
    both(
      "two percentages differ by points",
      (w) => /\+8\.75 points/.test(seen(rates, w)) && /\+1(?:\.00)? points/.test(seen(rates, w)),
      (w) => seen(rates, w),
    );
    const led = sales(four, A, { title: "Leith's rents rose most", strong: four[1] }, { unit: "£" });
    both(
      "the plan's own pair has the larger number",
      (w) => {
        const l = words(led, w),
          a = l.find((q) => q.text === "+£54"),
          b = l.find((q) => q.text === "+£51");
        return !!a && !!b && a.size > b.size + 3;
      },
      (w) => words(led, w),
    );
    const six = ["Ayr", "Bute", "Cumnock"].flatMap((t) => [`${t}, first visit`, `${t}, second visit`]),
      three = sales(six, [30, 41, 52, 50, 28, 44], { title: "Scores changed at each clinic" });
    both(
      "three clinics, two visits each",
      (w) => order1(three, w) === six.join(" | ") && ["+11", "\u22122", "+16"].every((t) => words(three, w).some((q) => q.text === t)),
      (w) => [order1(three, w), seen(three, w)],
    );
    both(
      "no word lies over another, and at most forty are in view",
      (w) =>
        [rose, waits, rates, three].every((g) => {
          const b = drawn(g, w).scene.room.held.filter((q) => q.kind === "label");
          return (
            b.every((p, i) =>
              b.every((q, j) => j <= i || p.x + p.w <= q.x + 1 || q.x + q.w <= p.x + 1 || p.y + p.h <= q.y + 3 || q.y + q.h <= p.y + 3),
            ) && countWords(figure(g, [w]).html.replace(/<details[\s\S]*$/, "")) <= 40
          );
        }),
      (w) => [rose, waits, rates, three].map((g) => countWords(figure(g, [w]).html.replace(/<details[\s\S]*$/, ""))),
    );
    const far = sales(four, [400, 4600, 4500, 500], { title: "Rents rose in Leith and fell in Crail" }, { unit: "£", k: 6 }),
      longer = sales(
        [
          "Leith, before the new timetable came in",
          "Leith, after the new timetable came in",
          "Crail, before the new timetable came in",
          "Crail, after the new timetable came in",
        ],
        [41.5, 66.2, 38.1, 40.3],
        { title: "Punctual buses rose in both towns" },
        { unit: "%", dp: 1 },
      );
    both(
      "a change as wide as the page still has its number on it, whole and over nothing else",
      (w) =>
        ["+£4,200", "\u2212£4,000"].every((t) => words(far, w).some((q) => q.text === t)) &&
        [far, longer].every((g) => {
          const b = drawn(g, w).scene.room.held.filter((q) => q.kind === "label");
          return b.every(
            (p, i) =>
              p.x >= -1 &&
              p.x + p.w <= w + 1 &&
              b.every((q, j) => j <= i || p.x + p.w <= q.x + 1 || q.x + q.w <= p.x + 1 || p.y + p.h <= q.y + 3 || q.y + q.h <= p.y + 3),
          );
        }),
      (w) => [seen(far, w), seen(longer, w)],
    );
    // What must stay as it is.
    const apart = sales(["Leith", "Crail", "Ayr", "Bute"], A, { title: "Rents rose in every town" }, { unit: "£" });
    both(
      "four towns and no pairs: by their averages, and no change printed",
      (w) =>
        down(apart, w).map((q) => q.y).length === 4 &&
        words(apart, w)
          .filter((q) => /£\d/.test(q.text))
          .map((q) => q.text)
          .join() === "£466,£431,£412,£380" &&
        !joined(apart, w),
      (w) => seen(apart, w),
    );
    const uneven = sales(["Leith, north", "Leith, south", "Crail, north", "Ayr, south"], A, { title: "Rents rose in every town" }, { unit: "£" });
    both(
      "names that make no full set of pairs: by their averages",
      (w) =>
        words(uneven, w)
          .filter((q) => /£\d/.test(q.text))
          .map((q) => q.text)
          .join() === "£466,£431,£412,£380" && !joined(uneven, w),
      (w) => seen(uneven, w),
    );
    const steady = sales(four, A, { title: "Leith is dearer than Crail" }, { unit: "£" });
    both(
      "the title isn't about a change: the pairs stay together, and no change is printed",
      (w) => order1(steady, w) === four.join(" | ") && !joined(steady, w) && !/\+/.test(seen(steady, w)),
      (w) => seen(steady, w),
    );
    both(
      "and there is more room between the towns than inside each",
      (w) => {
        const y = down(steady, w).map((q) => q.y);
        return y[2]! - y[1]! > y[1]! - y[0]! + 8 && Math.abs(y[1]! - y[0]! - (y[3]! - y[2]!)) < 6;
      },
      (w) => down(steady, w),
    );
    const who1 = sales(["Oak class, girls", "Oak class, boys", "Elm class, girls", "Elm class, boys"], [52, 47, 58, 55], {
      title: "Girls' scores rose more than boys' in both classes",
    });
    both(
      "girls and boys are no earlier and later: side by side, and no change printed",
      (w) =>
        order1(who1, w) === "Oak class, girls | Oak class, boys | Elm class, girls | Elm class, boys" &&
        !joined(who1, w) &&
        !/[+\u2212]\d/.test(seen(who1, w)),
      (w) => [order1(who1, w), seen(who1, w)],
    );
    const one = sales(["Leith, before", "Leith, after"], [412, 466], { title: "Leith's rents rose" }, { unit: "£" });
    both(
      "one town alone is no set of pairs",
      (w) => !joined(one, w) && /Leith, before/.test(seen(one, w)),
      (w) => seen(one, w),
    );
    const clock = sales(
      four,
      [784, 612, 701, 690],
      { title: "Trips fell in both towns" },
      { text: (v) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}` },
    );
    both(
      "times on a clock: no sum of their digits is printed",
      (w) => !/[+\u2212]\d/.test(seen(clock, w)) && !joined(clock, w),
      (w) => seen(clock, w),
    );
    const tens = sales(four, [412, 4660, 380, 43100], { title: "Rents rose in both towns", log: ["x"] }, { unit: "£" });
    both(
      "a scale that goes up in tens: no lengths to compare",
      (w) => !joined(tens, w),
      (w) => seen(tens, w),
    );
  }
  {
    // The same from files: two clinics, each before and after a change of rota, and the write-up's own table of averages.
    const rows = Array.from({ length: 96 }, (_, i) => ({
        c: i % 2 ? "Fenwick" : "Marsh Lane",
        w: i % 4 < 2 ? "before" : "after",
        m: 20 + ((i * 11) % 17) + (i % 2 ? 6 : 0) - (i % 4 < 2 ? 0 : i % 2 ? 5 : 1),
      })),
      of = (c: string, w: string) => {
        const l = rows.filter((q) => q.c === c && q.w === w).map((q) => q.m);
        return (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
      },
      F = [of("Fenwick", "before"), of("Fenwick", "after")],
      M = [of("Marsh Lane", "before"), of("Marsh Lane", "after")],
      raw1 = (c: string, w: string) => {
        const l = rows.filter((q) => q.c === c && q.w === w).map((q) => q.m);
        return l.reduce((a, b) => a + b, 0) / l.length;
      },
      /* From the readings, rounded once: 33.71 less 29.46 is 4.3. */ fell = (q: string[]) => {
        const c = q === F ? "Fenwick" : "Marsh Lane";
        return (raw1(c, "before") - raw1(c, "after") + 1e-9).toFixed(1);
      };
    const g = await graph(
      [
        file(
          "report.md",
          `# Did the new rota cut waits?\n\nI timed 96 visits at two clinics, in minutes.\n\n| Clinic | Before the rota | After the rota |\n|---|---|---|\n| Fenwick | ${F[0]} | ${F[1]} |\n| Marsh Lane | ${M[0]} | ${M[1]} |\n\nWaits fell more at Fenwick than at Marsh Lane.\n`,
        ),
        file("visits.csv", ["visit,clinic,period,wait_minutes", ...rows.map((q, i) => `${i + 1},${q.c},${q.w},${q.m}`)].join("\n")),
      ],
      {
        kind: "pairs",
        rowIs: "clinic",
        rowsAre: "clinics",
        measure: "Mean wait, minutes",
        across: ["Before the rota", "After the rota"],
        rows: [
          { name: "Fenwick", values: F },
          { name: "Marsh Lane", values: M },
        ],
        title: "Waits fell more at Fenwick than at Marsh Lane",
      },
    );
    both(
      "two clinics from a file: every visit, the pairs together and how far each fell",
      (w) =>
        g.show === "every" &&
        [`\u2212${fell(F)}`, `\u2212${fell(M)}`].every((t) => words(g.every!, w).some((q) => q.text.replace(/\smin$/, "") === t)) &&
        seen(g.every!, w).indexOf("Fenwick") < seen(g.every!, w).indexOf("Marsh Lane"),
      (w) => [g.show, g.every && seen(g.every, w), fell(F), fell(M), g.misses],
    );
  }

  /* ================ 5. fifty runs are fifty circles ================ */
  {
    /** Every circle drawn: where it is, how wide, and whether it is filled. */
    const rounds = (g: Checked, w: number) =>
      [...drawn(g, w).svg.matchAll(/<circle([^>]*)>/g)].map((m) => {
        const q = (k: string) => Number(new RegExp(`\\b${k}="([\\d.]+)"`).exec(m[1]!)?.[1] ?? 0);
        return { x: q("cx"), y: q("cy"), open: /gx-open/.test(m[1]!), d: 2 * (q("r") + (/gx-open/.test(m[1]!) ? 0.8 : 0)) };
      });
    const marks = (g: Checked, w: number) => {
        const h = drawn(g, w).hits;
        return h.x.map((x, k) => ({ x, y: h.y[k]!, full: h.shade[k] !== "quiet", s: h.shade[k]! }));
      },
      lines = (g: Checked, w: number) => [...new Set(marks(g, w).map((q) => q.y))].map((y) => marks(g, w).filter((q) => q.y === y));
    const part = (t: string, rows: [string, number, number][], over: any = {}) =>
      made(
        { form: "shares", x: "Kiln", y: ["Cracked", "Pots"], strong: "", title: t, ...over },
        lev(
          "Kiln",
          rows.map((r) => r[0]),
        ),
        num(
          "Cracked",
          rows.map((r) => r[1]),
        ),
        num(
          "Pots",
          rows.map((r) => r[2]),
        ),
      );
    const pots = part("Fewer pots cracked once the kiln cooled slowly: 29 to 8", [
        ["Opened at once", 29, 48],
        ["Left overnight", 8, 48],
      ]),
      each = (g: Checked, w: number, n: number, k: number) => marks(g, w).length === n && marks(g, w).filter((q) => q.full).length === k;
    both(
      "two rows of 48: a mark for each pot, filled for each that cracked",
      (w) => each(pots, w, 96, 37),
      (w) => [marks(pots, w).length, marks(pots, w).filter((q) => q.full).length],
    );
    both(
      "the counts of the title are the largest numbers, each with its whole beside it",
      (w) => {
        const l = words(pots, w),
          big = Math.max(...l.map((q) => q.size));
        return (
          l
            .filter((q) => q.size === big)
            .map((q) => q.text)
            .join() === "29,8" && l.filter((q) => q.text === "of 48").length === 2
        );
      },
      (w) => words(pots, w),
    );
    is("on a laptop each row is one line, so that the filled parts compare as lengths do", lines(pots, 720).length === 2, lines(pots, 720).length);
    is(
      "on a phone each line holds twenty-five",
      lines(pots, 340)
        .map((l) => l.length)
        .join() === "25,23,25,23",
      lines(pots, 340).map((l) => l.length),
    );
    both(
      "there is a little more room after every fifth",
      (w) => lines(pots, w).every((l) => l.slice(1).every((q, i) => q.x - l[i]!.x > 1.2 * (l[1]!.x - l[0]!.x) === ((i + 1) % 5 === 0))),
      (w) => lines(pots, w)[0]!.map((q) => Math.round(q.x)),
    );
    const sixty = part("Most seeds came up in all three trays", [
      ["Compost from last year's leaves", 51, 60],
      ["Peat", 44, 60],
      ["Sand and grit", 37, 60],
    ]);
    both(
      "three rows of up to sixty",
      (w) => each(sixty, w, 180, 132),
      (w) => marks(sixty, w).length,
    );
    both(
      "no circle is under seven pixels across, and none leaves the page",
      (w) =>
        [pots, sixty].every((g) => rounds(g, w).length > 0 && rounds(g, w).every((q) => q.d >= 6.95 && q.x - q.d / 2 >= 0 && q.x + q.d / 2 <= w)),
      (w) => [pots, sixty].map((g) => [Math.min(...rounds(g, w).map((q) => q.d)), Math.max(...rounds(g, w).map((q) => q.x))]),
    );
    both(
      "no word lies over a circle or another word",
      (w) =>
        [pots, sixty].every((g) => {
          const h = drawn(g, w).scene.room.held,
            t = h.filter((q) => q.kind === "label"),
            over = (p: any, q: any) => p.x + p.w > q.x + 1 && q.x + q.w > p.x + 1 && p.y + p.h > q.y + 3 && q.y + q.h > p.y + 3;
          return t.every((p, i) => h.every((q) => q === p || (q.kind === "label" && t.indexOf(q) < i) || !over(p, q)));
        }),
      (w) => seen(sixty, w),
    );
    const named = part(
      "Pots left overnight cracked least",
      [
        ["Opened at once", 29, 48],
        ["Left overnight", 8, 48],
      ],
      { strong: "Left overnight" },
    );
    both(
      "the plan's own row is the dark one",
      (w) => marks(named, w).filter((q) => q.s === "strong").length === 8 && marks(named, w).filter((q) => q.s === "soft").length === 29,
      (w) => dark(named, w),
    );
    const rates = part(
      "Cracked pots fell from {S1} to {S2}",
      [
        ["Opened at once", 29, 48],
        ["Left overnight", 8, 48],
      ],
      {
        stated: [
          { id: "S1", text: "60%", value: 60, unit: "%", quote: "" },
          { id: "S2", text: "17%", value: 17, unit: "%", quote: "" },
        ],
      },
    );
    both(
      "a title of percentages: these are the large ones, with their counts",
      (w) => {
        const l = words(rates, w),
          big = Math.max(...l.map((q) => q.size));
        return (
          l
            .filter((q) => q.size === big)
            .map((q) => q.text)
            .join() === "60%,17%" &&
          /29 of 48/.test(seen(rates, w)) &&
          each(rates, w, 96, 37)
        );
      },
      (w) => words(rates, w),
    );
    // What must stay as it is.
    const many = part("Fewer pots cracked once the kiln cooled slowly", [
      ["Opened at once", 41, 61],
      ["Left overnight", 12, 61],
    ]);
    both(
      "sixty-one in a row: one dot for the share",
      (w) => marks(many, w).length === 2,
      (w) => marks(many, w).length,
    );
    const four = part("Cracks differ between the four glazes", [
      ["Ash", 21, 50],
      ["Tin", 17, 50],
      ["Iron", 9, 50],
      ["Salt", 13, 50],
    ]);
    both(
      "four rows of fifty: one dot for each share",
      (w) => marks(four, w).length === 4,
      (w) => marks(four, w).length,
    );
    const uneven = part("Fewer pots cracked once the kiln cooled slowly", [
      ["Opened at once", 29, 48],
      ["Left overnight", 80, 480],
    ]);
    both(
      "one row of 48 and one of 480: one dot for each share",
      (w) => marks(uneven, w).length === 2,
      (w) => marks(uneven, w).length,
    );
    const small = part("Fewer pots cracked once the kiln cooled slowly", [
      ["Opened at once", 14, 20],
      ["Left overnight", 3, 20],
    ]);
    both(
      "twenty in a row: evenly spaced, as they were",
      (w) => each(small, w, 40, 17) && lines(small, w).every((l) => l.slice(2).every((q, i) => Math.abs(q.x - 2 * l[i + 1]!.x + l[i]!.x) < 0.3)),
      (w) => lines(small, w)[0]!.map((q) => Math.round(q.x)),
    );
    const thirty = part("Fewer pots cracked once the kiln cooled slowly", [
      ["Opened at once", 19, 30],
      ["Left overnight", 6, 30],
    ]);
    is(
      "thirty in a row on a laptop: still one line, evenly spaced",
      lines(thirty, 720).length === 2 && lines(thirty, 720)[0]!.length === 30,
      lines(thirty, 720).map((l) => l.length),
    );
    is(
      "and on a phone still two lines at the most",
      lines(thirty, 340).length <= 4,
      lines(thirty, 340).map((l) => l.length),
    );
    const big = part(
      "Cracks fell from {S1} to {S2}",
      [
        ["Opened at once", 580, 960],
        ["Left overnight", 160, 960],
      ],
      {
        stated: [
          { id: "S1", text: "60%", value: 60, unit: "%", quote: "" },
          { id: "S2", text: "17%", value: 17, unit: "%", quote: "" },
        ],
      },
    );
    both(
      "960 in a row: one dot for each share, with a scale",
      (w) => marks(big, w).length === 2 && /gx-tk/.test(drawn(big, w).svg),
      (w) => marks(big, w).length,
    );
  }
  void figure;
  void countWords;
  void graph;
  void title;
  void light;
});
