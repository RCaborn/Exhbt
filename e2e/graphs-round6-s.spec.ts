import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { layout, speak, type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { decadeTicks, logTicks } from "../components/graphs/draw/scale";

/**
 * Shares, rows and clouds (round six, part S), held to what a reader sees: what is drawn as a circle, which numbers stand together, what the large number is.
 * Every project here is made up for this file. Each rule has at least four cases that must change and four that must not.
 */
test("shares, rows and clouds (round six, part S), held to what a reader sees", async () => {
  const is = (what: string, good: () => boolean, got: () => unknown) => {
    let ok = false,
      say = "";
    try {
      ok = good();
      if (!ok) say = (JSON.stringify(got()) ?? "").slice(0, 500);
    } catch (e) {
      say = `throws: ${(e as Error).message}`;
    }
    check(what, ok, say);
  };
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
    finding: a.title,
    ...a,
  });
  const graph = async (files: any[], a: any) => {
    const { paper } = await planOf(files);
    return graphOf(paper.m, paper, answer(a));
  };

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
  const words = (g: Checked, w: number) =>
    [...drawn(g, w).svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].filter((m) => !/gx-tk/.test(m[1]!)).map((m) => clean(m[2]!));
  const seen = (g: Checked, w: number) => words(g, w).join(" | ");
  /** Everything in view, with the words over and under the picture. */
  const page = (g: Checked) =>
    clean(
      figure(g, [720])
        .html.replace(/<details[\s\S]*?<\/details>/g, " ")
        .replace(/<div class="gx-sr">[\s\S]*$/, " ")
        .replace(/<\/(?:text|p|span)>/g, " | "),
    );
  const dark = (g: Checked, w: number) => {
    const h = drawn(g, w).hits;
    return [
      ...new Set(
        h.shade.flatMap((s, k) =>
          s === "strong"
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
  const both = (what: string, good: (w: number) => boolean, got: (w: number) => unknown) => {
    for (const w of SIZES)
      is(
        `${what}, ${w} wide`,
        () => good(w),
        () => got(w),
      );
  };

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
  const num = (name: string, v: (number | null)[], more: any = {}) => ({ name, type: "number", dp: 0, v, ...more });
  const made = (recipe: any, ...cols: any[]): Checked =>
    ({
      recipe: rec({ ...recipe, names: { row: "thing", ...Object.fromEntries(cols.map((c) => [c.name, c.name])), ...recipe.names } }),
      data: { rows: cols[0].v.length, cols },
    }) as any;
  const mean = (v: number[]) => v.reduce((p, q) => p + q, 0) / v.length,
    marks = (g: Checked, w: number) => drawn(g, w).hits.x.length;

  /* ================ 1. a circle is one thing that can be counted ================ */
  const share = (by: string, rows: string[], part: string, a: number[], whole: string, b: number[], unit?: string, over: any = {}) =>
    made(
      { form: "shares", x: by, y: [part, whole], title: `${part} by ${by.toLowerCase()}`, ...over },
      lev(by, rows),
      num(part, a, unit ? { unit } : {}),
      num(whole, b, unit ? { unit } : {}),
    );
  {
    for (const [what, g, says] of [
      ["money out of the same purse is no row of circles", share("Week", ["First", "Next"], "Spent", [12, 21], "Given", [30, 30], "£"), "£12 of £30"],
      ["millilitres out of the same jug", share("Cloth", ["Cotton", "Wool"], "Soaked up", [9, 26], "Poured", [40, 40], "ml"), "9 of 40 ml"],
      ["grams out of the same portion", share("Fruit", ["Plum", "Pear"], "Stone", [6, 11], "Weight", [48, 48], "g"), "6 of 48 g"],
      ["hours out of the same shift", share("Rota", ["Old", "New"], "Hours idle", [3, 1], "Hours", [8, 8]), ""],
      ["marks out of the same paper", share("Paper", ["Reading", "Spelling"], "Marks won", [14, 17], "Marks", [20, 20]), ""],
    ] as const)
      both(
        `${what}: two marks and no more`,
        (w) => marks(g, w) === 2 && words(g, w).some((t) => t.includes(says)),
        (w) => [marks(g, w), seen(g, w)],
      );
    const walk = share("Path", ["Cliff", "Valley"], "Turned back", [9, 14], "Walkers", [15, 28]);
    both(
      "fifteen walkers and twenty-eight: the share is large, the count beside it",
      (w) => marks(walk, w) === 2 && ["60%", "50%", "9 of 15", "14 of 28"].every((t) => seen(walk, w).includes(t)),
      (w) => [marks(walk, w), seen(walk, w)],
    );
    // Must not change.
    const beans = share("Soil", ["Clay", "Loam"], "Sprouted", [9, 20], "Beans", [24, 24]),
      cars = share("Cold", ["Mild", "Frost"], "Stalled", [2, 7], "Cars", [18, 18]),
      yes = share("Answer", ["Yes", "No"], "Said it", [31, 19], "Asked", [50, 50]),
      sixty = share("Town", ["Ely", "Diss", "Wells"], "Had one", [0, 22, 51], "Homes", [60, 60, 60]),
      runs = share("Branch", ["Main", "Trial"], "Failed", [3, 11], "Runs", [36, 36]);
    for (const [what, g, n] of [
      ["twenty-four beans in each soil", beans, 48],
      ["eighteen cars on two mornings", cars, 36],
      ["the yes and the no of the same fifty people", yes, 100],
      ["sixty homes in three towns, none of them in one", sixty, 180],
      ["thirty-six runs of two branches", runs, 72],
    ] as const)
      both(
        `${what} are still a circle each`,
        (w) => marks(g, w) === n,
        (w) => [marks(g, w), n],
      );
  }

  /* ================ 2. only an earlier and a later time are turned round ================ */
  const groups = (names: string[], at: number[], over: any = {}, o: { dp?: number; unit?: string; raw?: number[] } = {}) => {
    const dp = o.dp ?? 0,
      f = 10 ** (dp + 1),
      v = (o.raw ?? at).map((m) => [-9, -5, -2, 0, 2, 5, 9].map((d) => Math.round(m * f) + d * 10));
    return made(
      {
        form: "marks",
        y: ["Height"],
        by: "Sort",
        strong: "",
        centre: "mean",
        facts: names.map((n, k) => ({
          id: `F${k + 1}`,
          kind: "mean",
          table: "T1",
          cols: ["Height", "Sort"],
          where: `Sort = ${n}`,
          value: at[k]!,
          text: `${at[k]!.toFixed(dp)}${o.unit ?? ""}`,
          from: "all",
        })),
        ...over,
      },
      lev(
        "Sort",
        names,
        v.flatMap((l, k) => l.map(() => k)),
      ),
      num("Height", v.flat(), { dp: dp + 1, ...(o.unit ? { unit: o.unit.trim() } : {}) }),
    );
  };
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
      (at.get(n) ?? at.set(n, { y: [], s: h.shade[k]! }).get(n)!).y.push(y);
    });
    return [...at].map(([n, q]) => ({ n, y: mean(q.y), s: q.s })).sort((a, b) => a.y - b.y);
  };
  {
    const line = (g: Checked, w: number) =>
      down(g, w)
        .map((q) => q.n)
        .join(" | ");
    for (const [what, names] of [
      ["novice and master potters, slow wheel and fast", ["Novice, slow wheel", "Novice, fast wheel", "Master, slow wheel", "Master, fast wheel"]],
      ["low and high shelves, damp and dry", ["Low, damp", "Low, dry", "High, damp", "High, dry"]],
      ["Year 8 and Year 11, quiet and music", ["Year 8, quiet", "Year 8, music", "Year 11, quiet", "Year 11, music"]],
      ["without salt and with salt stay under their dough", ["Rye, no salt", "Rye, salt", "Spelt, no salt", "Spelt, salt"]],
    ] as const) {
      const g = groups([...names], [42, 55, 61, 78], { title: "The second of each pair stood taller" });
      both(
        `${what}: rows stay rows`,
        (w) => line(g, w) === names.join(" | "),
        (w) => line(g, w),
      );
    }
    const said = groups(["Oak, short nail", "Oak, long nail", "Pine, short nail", "Pine, long nail"], [42, 55, 61, 78], {
      title: "Oak held a long nail best",
      strong: "Oak, long nail",
    });
    both(
      "the group the recipe names is the dark one, and the only one",
      (w) =>
        down(said, w)
          .filter((q) => q.s === "strong")
          .map((q) => q.n)
          .join() === "Oak, long nail",
      (w) => down(said, w),
    );
    const small = groups(["Oak, short nail", "Oak, long nail", "Pine, short nail", "Pine, long nail"], [42, 35, 61, 48], {
      title: "A short nail held best in both woods",
    });
    both(
      "nobody is named and the title says short nail: that one is dark in both",
      (w) =>
        down(small, w)
          .filter((q) => q.s === "strong")
          .map((q) => q.n)
          .join("; ") === "Oak, short nail; Pine, short nail",
      (w) => down(small, w),
    );
    // Must not change: a real before and after is still turned to stand together, whichever way the table was laid.
    for (const [what, names, want] of [
      [
        "before and after down the side",
        ["Before, attic", "Before, cellar", "After, attic", "After, cellar"],
        "Before, attic | After, attic | Before, cellar | After, cellar",
      ],
      [
        "two calendar years down the side",
        ["2021, attic", "2021, cellar", "2024, attic", "2024, cellar"],
        "2021, attic | 2024, attic | 2021, cellar | 2024, cellar",
      ],
      [
        "week 1 and week 6 down the side",
        ["Week 1, attic", "Week 1, cellar", "Week 6, attic", "Week 6, cellar"],
        "Week 1, attic | Week 6, attic | Week 1, cellar | Week 6, cellar",
      ],
      [
        "then and now down the side",
        ["Then, attic", "Then, cellar", "Now, attic", "Now, cellar"],
        "Then, attic | Now, attic | Then, cellar | Now, cellar",
      ],
    ] as const) {
      const g = groups([...names], [42, 55, 61, 78], { title: "Damp rose in both rooms" });
      both(
        `${what}: each room has its two times together, the later one dark`,
        (w) =>
          line(g, w) === want &&
          down(g, w)
            .map((q) => q.s)
            .join() === "soft,strong,soft,strong",
        (w) => down(g, w),
      );
    }
  }

  /* ================ 3. the change printed large is worked out from the readings, and rounded once ================ */
  {
    const names = ["Mint, before feeding", "Mint, after feeding", "Sage, before feeding", "Sage, after feeding"],
      large = (g: Checked, w: number) =>
        words(g, w)
          .filter((t) => /^[+\u2212]\d/.test(t))
          .join(" | ");
    // Printed 6.1 and 7.5 are 6.14 and 7.46: the change is 1.3, and 7.5 less 6.1 is 1.4.
    for (const [what, raw, title, want] of [
      ["6.14 to 7.46 is up 1.3", [6.14, 7.46, 5.0, 5.4], "Both herbs grew after feeding", "+1.3"],
      ["8.36 to 9.94 is up 1.6", [8.36, 9.94, 5.0, 5.4], "Both herbs grew after feeding", "+1.6"],
      ["12.24 to 10.16 is down 2.1", [12.24, 10.16, 5.4, 5.0], "Both herbs shrank after feeding", "\u22122.1"],
      ["the title's 1.3 is the one printed", [6.14, 7.46, 5.0, 5.4], "Mint grew by 1.3 cm after feeding", "+1.3"],
    ] as const) {
      const g = groups(
        names,
        raw.map((v) => Number(v.toFixed(1))),
        { title },
        { dp: 1, raw: [...raw] },
      );
      both(
        what,
        (w) => large(g, w).split(" | ")[0] === want,
        (w) => seen(g, w),
      );
    }
    const other = groups(names, [6.1, 7.5, 5.0, 5.4], { title: "Mint grew by 1.2 cm after feeding" }, { dp: 1, raw: [6.14, 7.46, 5.0, 5.4] });
    both(
      "the title gives a figure the readings don't: that change isn't printed beside it",
      (w) => !/[+\u2212]1\.\d/.test(large(other, w)),
      (w) => seen(other, w),
    );
    // Must not change.
    for (const [what, at, title, dp, want] of [
      ["whole numbers: 40 to 52", [40, 52, 31, 38], "Both herbs grew after feeding", 0, "+12 | +7"],
      ["exact tenths: 6.1 to 7.5", [6.1, 7.5, 5.0, 5.4], "Both herbs grew after feeding", 1, "+1.4 | +0.4"],
      ["the title gives the very change", [6.1, 7.5, 5.0, 5.4], "Mint grew by 1.4 cm after feeding", 1, "+1.4 | +0.4"],
      ["a fall keeps its sign", [52, 40, 38, 31], "Both herbs shrank after feeding", 0, "\u221212 | \u22127"],
    ] as const) {
      const g = groups(names, [...at], { title }, { dp });
      both(
        what,
        (w) => large(g, w) === want,
        (w) => seen(g, w),
      );
    }
  }

  /* ================ 4. a scale of shares has a name a person would say ================ */
  {
    const head = (part: string, whole: string, k = 1) => share("Street", ["Beech Row", "Dock Lane"], part, [9 * k, 14 * k], whole, [20 * k, 31 * k]);
    for (const [part, whole, no, want] of [
      ["Agreed", "Out of 20", /out of all out of|of out of/i, /total|asked|all/i],
      ["Agreed", "Total", /of total\b/i, /the total/i],
      ["Agreed", "Asked", /of asked\b|out of asked\b/i, /those asked/i],
      ["Agreed", "Total people", /total people/i, /people/i],
      ["Agreed", "Overall replies", /overall replies/i, /replies/i],
    ] as const) {
      const g = head(part, whole);
      is(
        `"${part}" out of "${whole}"`,
        () => !no.test(page(g)) && want.test(page(g)),
        () => page(g),
      );
    }
    const beans = share("Soil", ["Clay", "Loam"], "Agreed", [9, 20], "Asked", [24, 24]);
    is(
      "circles: out of all those asked",
      () => /out of all those asked/i.test(page(beans)) && !/all out of|all asked/i.test(page(beans)),
      () => page(beans),
    );
    for (const whole of ["Polish speakers", "Monday visits", "Dublin flights", "March orders", "Welsh farms"]) {
      const g = head("Lost", whole, 10);
      is(
        `"Lost" out of "${whole}" keeps its capital`,
        () => page(g).includes(whole) && !page(g).includes(whole.toLowerCase()),
        () => page(g),
      );
    }
    // Must not change: a plain noun is still a plain noun, small after the first word.
    for (const [part, whole, want] of [
      ["Late", "Parcels", /% of parcels/],
      ["Lost", "Letters", /% of letters/],
      ["Broken", "Eggs", /% of eggs/],
      ["Empty", "Desks", /% of desks/],
    ] as const) {
      const g = head(part, whole, 10);
      is(
        `"${part}" out of "${whole}"`,
        () => want.test(page(g)),
        () => page(g),
      );
    }
  }

  /* ================ 5. two dots at one place are both seen ================ */
  {
    const cloud = (x: number[], y: number[], over: any = {}) =>
      made({ form: "cloud", x: "Age", y: ["Jump"], title: "Older children jumped further", ...over }, num("Age", x), num("Jump", y, { unit: "cm" }));
    const places = (g: Checked, w: number, d = 2.5) => {
      const h = drawn(g, w).hits;
      const at: [number, number][] = h.x.map((x, k) => [x, h.y[k]!]);
      return at.filter((p, i) => !at.some((q, j) => j < i && Math.hypot(p[0] - q[0], p[1] - q[1]) < d)).length;
    };
    const spread = (n: number) => Array.from({ length: n }, (_, i) => i);
    // Thirteen or more different ages, so that this is a cloud and no set of columns.
    const X = spread(16).map((i) => 60 + i * 7),
      Y = spread(16).map((i) => 100 + i * 9 + (i % 3) * 6);
    for (const [what, x, y] of [
      ["two children with the same two numbers", [...X, X[4]!], [...Y, Y[4]!]],
      ["three at one place", [...X, X[7]!, X[7]!], [...Y, Y[7]!, Y[7]!]],
      ["two pairs", [...X, X[2]!, X[11]!], [...Y, Y[2]!, Y[11]!]],
      ["six at one place, in two lines", [...X, ...Array(5).fill(X[9]!)], [...Y, ...Array(5).fill(Y[9]!)]],
    ] as const)
      both(
        `${what}: every dot can be seen`,
        (w) => places(cloud([...x], [...y]), w) === x.length,
        (w) => [places(cloud([...x], [...y]), w), x.length],
      );
    // Must not change: a dot alone at its place stands on its two numbers.
    const alone = cloud(X, Y),
      paired = cloud([...X, X[4]!], [...Y, Y[4]!]);
    both(
      "nobody shares a place: the dots lie where their numbers are, evenly along",
      (w) => {
        const h = drawn(alone, w).hits,
          at = [...h.x].sort((a, b) => a - b),
          gaps = at.slice(1).map((v, i) => v - at[i]!);
        return Math.max(...gaps) - Math.min(...gaps) < 0.2;
      },
      (w) => drawn(alone, w).hits.x,
    );
    both(
      "a pair moves nobody else",
      (w) => {
        const a = drawn(alone, w).hits,
          b = drawn(paired, w).hits,
          set = new Set(b.x.map((x, k) => `${x.toFixed(1)},${b.y[k]!.toFixed(1)}`));
        return a.x.filter((x, k) => set.has(`${x.toFixed(1)},${a.y[k]!.toFixed(1)}`)).length === 15;
      },
      (w) => [drawn(alone, w).hits.x, drawn(paired, w).hits.x],
    );
    both(
      "the pair stands round its own place, one each side",
      (w) => {
        const a = drawn(alone, w).hits,
          b = drawn(paired, w).hits,
          p = a.x.map((x, k) => [x, a.y[k]!] as const),
          near = b.x.flatMap((x, k) => (p.some((q) => Math.hypot(q[0] - x, q[1] - b.y[k]!) < 0.1) ? [] : [[x, b.y[k]!]]));
        const alone1 = p.find((q) => !b.x.some((x, k) => Math.hypot(q[0] - x, q[1] - b.y[k]!) < 0.1))!;
        return (
          near.length === 2 && Math.abs((near[0]![0]! + near[1]![0]!) / 2 - alone1[0]) < 0.2 && near.every((q) => Math.abs(q[1]! - alone1[1]) < 0.2)
        );
      },
      (w) => drawn(paired, w).hits.x,
    );
    const crowd = cloud([...spread(200).map((i) => 60 + (i % 100)), 60], [...spread(200).map((i) => 100 + ((i * 7) % 90)), 100]);
    both(
      "two hundred and one dots stay where they are: nobody counts so many",
      (w) => {
        const h = drawn(crowd, w).hits;
        return new Set(h.x.map((x) => x.toFixed(1))).size === 100;
      },
      (w) => new Set(drawn(crowd, w).hits.x.map((x) => x.toFixed(1))).size,
    );
  }

  /* ================ 6. one far-off reading doesn't empty the picture that comes first ================ */
  const csv = (head: string, rows: (string | number)[][]) => [head, ...rows.map((r) => r.join(","))].join("\n");
  const two = async (o: { a: string; b: string; A: number[]; B: number[]; dp?: number; title: string; what: string; unit: string }) => {
    const dp = o.dp ?? 1,
      m = [mean(o.A).toFixed(dp), mean(o.B).toFixed(dp)];
    return graph(
      [
        file(
          "report.md",
          `# My project\n\nI measured ${o.what} in ${o.unit}.\n\n| Kind | Average ${o.what} (${o.unit}) |\n|---|---|\n| ${o.a} | ${m[0]} |\n| ${o.b} | ${m[1]} |\n\n${o.title}.\n`,
        ),
        file("data.csv", csv(`kind,${o.what.replace(/ /g, "_")}_${o.unit}`, [...o.A.map((v) => [o.a, v]), ...o.B.map((v) => [o.b, v])])),
      ],
      {
        measure: `Average ${o.what}, ${o.unit}`,
        rows: [
          { name: o.a, values: [m[0]] },
          { name: o.b, values: [m[1]] },
        ],
        rowIs: "kind",
        rowsAre: "kinds",
        strong: [o.b],
        title: o.title,
      },
    );
  };
  {
    const near = (m: number, n = 20, k = 1) => Array.from({ length: n }, (_, i) => Math.round((m + (((i * 7) % n) - (n - 1) / 2) * k) * 10) / 10);
    for (const o of [
      {
        a: "Ivy",
        b: "Fern",
        A: near(20),
        B: [...near(26, 19), 900],
        what: "leaf length",
        unit: "mm",
        title: "Fern leaves grew longer than ivy leaves",
      },
      {
        a: "Bus",
        b: "Tram",
        A: near(31),
        B: [...near(24, 19), 1400].map((v, i) => (i === 19 ? 760 : v)),
        what: "wait",
        unit: "min",
        title: "Trams kept people longer than buses",
      },
      {
        a: "Tin",
        b: "Zinc",
        A: [...near(50, 19), 2600],
        B: [...near(61, 19), 2900],
        what: "strain",
        unit: "mm",
        title: "Zinc stretched further than tin",
      },
      {
        a: "Hall",
        b: "Attic",
        A: near(12),
        B: [...near(14, 19, 0.5), 160],
        what: "dust",
        unit: "g",
        title: "The attic held more dust than the hall",
      },
    ]) {
      // The far one moves the average as well: it is set so that the averages stay under three hundredths of the scale apart.
      const top = Math.max(...o.A, ...o.B),
        low = o.B.filter((v) => v < top),
        fix = mean(o.A) + top * 0.012,
        B = [
          ...low.map(
            (v) =>
              Math.round((v + fix - (mean(low) * low.length + (o.B.includes(top) ? top : 0)) / (low.length + (o.B.includes(top) ? 1 : 0))) * 10) / 10,
          ),
          ...(o.B.includes(top) ? [top] : []),
        ],
        g = await two({ ...o, B });
      is(
        `${o.b} against ${o.a}, one of them at ${top} ${o.unit}: the copied rows come first`,
        () => !!g.every && !!g.plain && g.show === "plain",
        () => [g.show, !!g.every, mean(o.A), mean(B), g.misses],
      );
    }
    // Must not change.
    for (const o of [
      { a: "Ivy", b: "Fern", A: near(20), B: near(31), what: "leaf length", unit: "mm", title: "Fern leaves grew longer than ivy leaves" },
      { a: "Bus", b: "Tram", A: near(31), B: near(24), what: "wait", unit: "min", title: "Trams came sooner than buses" },
      { a: "Tin", b: "Zinc", A: near(50), B: near(58), what: "strain", unit: "mm", title: "Zinc stretched further than tin" },
      { a: "Hall", b: "Attic", A: near(22), B: near(22.3), what: "dust", unit: "g", title: "The attic did not hold more dust than the hall" },
      { a: "Pond", b: "Tank", A: near(40), B: near(40.6), what: "depth", unit: "cm", title: "The tank was only 0.6 cm deeper than the pond" },
    ]) {
      const g = await two(o);
      is(
        `${o.title}: every reading still comes first`,
        () => g.show === "every",
        () => [g.show, g.misses],
      );
    }
  }

  /* ================ 7. the number printed large on a view of a long file ================ */
  const view = (form: string, x: string, y: string[], by = "") => ({ ...none, table: "T1", form, x, y, by });
  {
    const nums = (w: string) => w.match(/\d[\d,.]*\d|\d/g) ?? [],
      waits = Array.from({ length: 200 }, (_, i) => Math.round((0.5 + 30 * (((i * 37) % 200) / 200) ** 4) * 10) / 10),
      depth = waits.map((v) => Math.round(v * 40) / 10),
      n = (v: number[], f: (x: number) => boolean) => v.filter(f).length;
    const tail = async (o: { col: string; v: number[]; line: string; name: string; finding: string; title: string; what: string }) =>
      graph(
        [
          file("report.md", `# My project\n\nI timed 200 ${o.what}. ${o.finding}. My line was ${o.line}.\n`),
          file(
            "log.csv",
            csv(
              `no,${o.col}`,
              o.v.map((v, i) => [i + 1, v]),
            ),
          ),
        ],
        {
          finding: o.finding,
          title: o.title,
          measure: "",
          rowIs: o.what.replace(/s$/, ""),
          rowsAre: o.what,
          limit: { value: o.line, name: o.name, on: "values" },
          file: view("tail", "", [o.col]),
          rows: [],
        },
      );
    for (const o of [
      {
        col: "wait_min",
        v: waits,
        line: "10",
        name: "Too long",
        what: "calls",
        title: "Some callers waited too long",
        finding: `${n(waits, (x) => x > 10)} of 200 calls waited more than 10 minutes`,
      },
      {
        col: "wait_min",
        v: waits,
        line: "5",
        name: "Our promise",
        what: "parcels",
        title: "Some parcels broke our promise",
        finding: `${n(waits, (x) => x > 5)} of 200 parcels took more than 5 minutes`,
      },
      {
        col: "depth_mm",
        v: depth,
        line: "50",
        name: "Flood mark",
        what: "days",
        title: "A few days passed the flood mark",
        finding: `${n(depth, (x) => x > 50)} of 200 days had more than 50 mm`,
      },
      {
        col: "depth_mm",
        v: depth,
        line: "20",
        name: "Wet day",
        what: "storms",
        title: "Few storms made a wet day",
        finding: `${n(depth, (x) => x > 20)} of 200 storms left more than 20 mm`,
      },
    ]) {
      const g = await tail(o),
        k = /^\d+/.exec(o.finding)![0];
      is(
        `${o.what}: ${k} of 200 past ${o.line}`,
        () =>
          !!g.every &&
          SIZES.every(
            (w) =>
              seen(g.every!, w).includes(`${k} of 200`) &&
              seen(g.every!, w)
                .replace(/ \| /g, " ")
                .includes(`${o.name} ${o.line} ${o.col.split("_")[1]}`),
          ),
        () => [g.every && seen(g.every, 720), g.misses],
      );
    }
    // A cloud nobody gave a number for: no bare one is printed.
    const plants = Array.from({ length: 140 }, (_, i) => {
      const h = 20 + ((i * 13) % 60) / 2;
      return [h, Math.round(30 + h * 1.4 + ((i * 29) % 23) - 11)];
    });
    const c = await graph(
      [
        file("report.md", "# Light and leaves\n\nI counted leaves on 140 plants. Plants with more light had more leaves, though they varied.\n"),
        file("plants.csv", csv("light_hours,leaves", plants)),
      ],
      {
        finding: "Plants with more light had more leaves",
        title: "Plants with more light grew more leaves",
        kind: "cloud",
        measure: "Leaves",
        rowIs: "plant",
        rowsAre: "plants",
        rows: [],
        file: view("cloud", "light_hours", ["leaves"]),
      },
    );
    is(
      "a cloud whose title and finding give no number prints none large",
      () => !!c.every && SIZES.every((w) => !words(c.every!, w).some((t) => /^[+\u2212]?\d[\d.,]*$/.test(t))),
      () => [c.every && seen(c.every, 720), c.misses],
    );
    // Must not change: a number the title or the finding does hold is printed as it was.
    const kinds = ["Red", "Blue", "Green"],
      paint = Array.from({ length: 150 }, (_, i) => [kinds[i % 3]!, 40 + (i % 3) * 12 + ((i * 7) % 9) - 4]),
      avg = kinds.map((k) => mean(paint.filter((r) => r[0] === k).map((r) => r[1] as number)).toFixed(1));
    const dry = async (title: string, finding: string) =>
      graph([file("report.md", `# Paint\n\nI timed 150 patches. ${finding}.\n`), file("paint.csv", csv("colour,dry_min", paint))], {
        finding,
        title,
        measure: "Drying time, minutes",
        rowIs: "patch",
        rowsAre: "patches",
        strong: ["Green"],
        rows: [],
        file: view("tail", "", ["dry_min"], "colour"),
      });
    for (const [title, finding] of [
      [`Green paint took ${avg[2]} minutes to dry`, `Green took ${avg[2]} minutes on average`],
      ["Green paint dried slowest", `Green took ${avg[2]} minutes on average and red ${avg[0]}`],
    ] as const) {
      const g = await dry(title, finding);
      is(
        `${title}: ${avg[2]} is still printed`,
        () => !!g.every && SIZES.every((w) => (nums(seen(g.every!, w)) as string[]).includes(avg[2]!)),
        () => [g.every && seen(g.every, 720), g.misses],
      );
    }
    const plainTail = await tail({
      col: "wait_min",
      v: waits,
      line: "10",
      name: "Too long",
      what: "calls",
      title: `${n(waits, (x) => x > 10)} calls waited more than 10 minutes`,
      finding: `${n(waits, (x) => x > 10)} of 200 calls waited more than 10 minutes`,
    });
    is(
      "the count in the title is the count on the picture",
      () =>
        !!plainTail.every &&
        nums(fill(plainTail.every.recipe.title, plainTail.every.recipe))[0] === nums(words(plainTail.every, 720).find((t) => / of 200/.test(t))!)[0],
      () => [plainTail.every && seen(plainTail.every, 720)],
    );
    const lost = await tail({
      col: "wait_min",
      v: waits,
      line: "77",
      name: "Too long",
      what: "calls",
      title: "A few callers waited far longer than the rest",
      finding: "Most calls were short",
    });
    is(
      "a limit nothing is past counts nobody",
      () => !!lost.every && !/ of 200/.test(seen(lost.every, 720)),
      () => [lost.every && seen(lost.every, 720)],
    );
  }

  /* ================ 8. a graph made by hand neither throws nor runs on ================ */
  {
    const N = Array.from({ length: 12 }, (_, i) => i + 1),
      two1 = (over: any, ...cols: any[]) => {
        const g = made(over, ...cols);
        (g.recipe as any).names = {};
        return g;
      },
      run = (g: Checked) => {
        const t = Date.now(),
          l = SIZES.map((w) => layout(g, w));
        speak(g);
        const html = figure(g, [340, 720]).html;
        return { ms: Date.now() - t, said: l[1]!.said.join(" "), svg: l.map((q) => q.svg).join("") + html, h: l[1]!.height };
      };
    for (const name of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
      const g = two1({ form: "cloud", x: "Age", y: [name], title: "Made by hand" }, num("Age", N), num(name, [...N].reverse()));
      is(
        `a column called ${name} is drawn under its own name`,
        () => run(g).svg.includes(`>${name}`) || run(g).svg.includes(name),
        () => run(g).svg.slice(0, 200),
      );
    }
    const bad = /NaN|undefined|Infinity/,
      logs1 = (v: number[], over: any = {}) =>
        two1({ form: "cloud", x: "Age", y: ["Count"], log: ["y"], title: "Made by hand", ...over }, num("Age", N), num("Count", v));
    for (const [what, g] of [
      ["a 0 on a scale that goes up in tens", logs1([0, ...N.slice(1)])],
      ["a number under 0", logs1([-4, ...N.slice(1)])],
      ["a 0 among strips", two1({ form: "marks", y: ["Count"], log: ["y"], title: "Made by hand" }, num("Count", [0, ...N.slice(1)]))],
      [
        "a day in the year 24 trillion",
        two1(
          { form: "time", x: "Day", y: ["Count"], title: "Made by hand" },
          { name: "Day", type: "date", v: N.map((d) => 9e15 + d) },
          num("Count", N),
        ),
      ],
      [
        "a day before the year 1",
        two1(
          { form: "time", x: "Day", y: ["Count"], title: "Made by hand" },
          { name: "Day", type: "date", v: N.map((d) => d - 9e5) },
          num("Count", N),
        ),
      ],
    ] as const)
      is(
        `${what} is refused at once, in words`,
        () => {
          const r = run(g);
          return r.ms < 500 && r.h < 10 && /can.t be drawn/.test(r.said) && !bad.test(r.svg);
        },
        () => {
          const r = run(g);
          return [r.ms, r.h, r.said];
        },
      );
    is(
      "no scale is given more than a hundred marks",
      () => logTicks(1e-300, 1e300, 2000).length <= 100 && decadeTicks(1e-300, 1e300).length <= 101 && logTicks(0, 10, 5).length === 0,
      () => [logTicks(1e-300, 1e300, 2000).length, decadeTicks(1e-300, 1e300).length],
    );
    // Must not change.
    const tens = logs1(N.map((v) => 10 ** (v / 3)));
    is(
      "a scale that goes up in tens and has a place for all of them",
      () => /logarithmic/.test(run(tens).said) && ["10", "100", "1,000"].every((t) => run(tens).svg.includes(`>${t}<`)),
      () => run(tens).said,
    );
    for (const [what, from, want] of [
      ["days in 2022", 19000, "2022"],
      ["days in 1911", -21500, "1911"],
      ["days in the year 3000", 376300, "3000"],
    ] as const) {
      const g = two1(
        { form: "time", x: "Day", y: ["Count"], title: "Made by hand" },
        { name: "Day", type: "date", v: N.map((d) => from + d) },
        num("Count", N),
      );
      is(
        `${what} are drawn and named`,
        () => run(g).h > 100 && run(g).svg.includes(want) && !bad.test(run(g).svg),
        () => [run(g).said, run(g).h],
      );
    }
    const zero = two1({ form: "cloud", x: "Age", y: ["Count"], title: "Made by hand" }, num("Age", N), num("Count", [0, -3, ...N.slice(2)]));
    is(
      "0 and less on an ordinary scale",
      () => run(zero).h > 100,
      () => run(zero).said,
    );
  }
});
