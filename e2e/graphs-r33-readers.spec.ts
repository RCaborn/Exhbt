import { test } from "@playwright/test";
import { unshared } from "../lib/graphs/asked-axes";
import { first } from "../lib/graphs/asked-draw";
import { layout } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { chosen, partsPair } from "../lib/graphs/eye";
import { ofLots } from "../lib/graphs/forms/cases";
import { spelt } from "../lib/graphs/forms/grid";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** Round 33: what readers who didn't know our rules found wrong in finished graphs, each with its opposite. Every project here is made up. */
test("round 33: what readers who didn't know our rules found wrong in finished graphs, each with its opposite", async () => {
  const texts = (svg: string): string[] =>
      [...svg.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, "").replace(/\u00a0/g, " ")),
    written = (g: Parameters<typeof figure>[0] | undefined, w = 720): string[] => (g ? texts(figure(g, [w], { id: "t" }).drawings[0]!.svg) : []),
    /** Where each of these words stands on the picture, from its top; NaN for one that isn't there. */
    high = (svg: string, words: readonly RegExp[]): number[] => {
      const all = [...svg.matchAll(/<text[^>]*?\by="([-\d.]+)"[^>]*>([\s\S]*?)<\/text>/g)].map((q) => ({
        y: Number(q[1]),
        t: q[2]!.replace(/<[^>]+>/g, "").replace(/\u00a0/g, " "),
      }));
      return words.map((re) => all.find((q) => re.test(q.t))?.y ?? NaN);
    },
    rising = (v: readonly number[]): boolean => v.every((y, i) => y > (v[i - 1] ?? -Infinity)),
    svgOf = (g: Parameters<typeof layout>[0] | undefined | null, w = 720): string => (g ? layout(g, w, { id: "t" }).svg : "");

  /* 1. Rows that are steps in time go from the first to the last, whatever their sizes are. */
  {
    const m = await wrote(
        "# Ships at the quay\n\nThe 1700s had 12 ships a year, the 1660s 3 and the 1680s 7.\n\n| Decade | Ships a year |\n| --- | --- |\n| 1700s | 12 |\n| 1660s | 3 |\n| 1680s | 7 |\n",
      ),
      rows: [string, string][] = [
        ["1700s", "12"],
        ["1660s", "3"],
        ["1680s", "7"],
      ],
      r = ask(m, {
        kind: "dots",
        measure: "Ships a year at the quay",
        rows,
        title: "Ships a year at the quay rose from 3 to 12",
        finding: "Ships rose from 3 to 12.",
      }),
      at = high(svgOf(r.g), [/^1660s$/, /^1680s$/, /^1700s$/]);
    is("decades stand in order", rising(at), r.cant, at.join());
  }
  {
    const m = await wrote(
        "# Ships\n\nLeith had 12 ships a year, Wick 3 and Oban 7.\n\n| Port | Ships a year |\n| --- | --- |\n| Wick | 3 |\n| Leith | 12 |\n| Oban | 7 |\n",
      ),
      r = ask(m, {
        kind: "dots",
        measure: "Ships a year at the quay",
        rows: [
          ["Wick", "3"],
          ["Leith", "12"],
          ["Oban", "7"],
        ],
        title: "Leith had the most ships, 12 a year",
        finding: "Leith had the most.",
        strong: ["Leith"],
      }),
      at = high(svgOf(r.g), [/^Leith$/, /^Oban$/, /^Wick$/]);
    is("ports, which have no order, stand by size", rising(at), r.cant, at.join());
  }
  {
    const m = await wrote(
        "# Charts filled in\n\nIn the first audit 17 of 40 charts had a balance, and in the second 22 of 40.\n\n| Item | Audit 2 (Nov) | Audit 1 (Sept) |\n| --- | --- | --- |\n| Balance | 22 | 17 |\n| Totals | 24 | 19 |\n| Target | 19 | 11 |\n",
      ),
      r = ask(m, {
        kind: "pairs",
        measure: "Charts with each item, number out of 40",
        across: ["Audit 2 (Nov)", "Audit 1 (Sept)"],
        rows: [
          ["Balance", "22", "17"],
          ["Totals", "24", "19"],
          ["Target", "19", "11"],
        ],
        title: "Balances rose from 17 to 22 charts of 40",
        finding: "Balances rose.",
        strong: ["Balance"],
      }),
      l = written(r.g),
      [a, b] = [l.findIndex((t) => t.startsWith("Audit 1")), l.findIndex((t) => t.startsWith("Audit 2"))];
    is("of two audits the first is named first", !!r.g && a! >= 0 && b! > a!, r.cant, l.join(" | ").slice(0, 300));
  }

  /* 2. Of two, the later is the dark one where the title says how it went from the one to the other. */
  const two = (names: string[], strong: number[], title: string): string =>
    first(names, strong, title)
      .map((k) => names[k])
      .join();
  is("from one audit to the next", two(["Audit 1", "Audit 2"], [0], "Balances rose from 17 to 22 of 40") === "Audit 2");
  is("a title about the first alone keeps it", two(["Audit 1", "Audit 2"], [0], "Only 17 of 40 charts had a balance in September") === "Audit 1");
  is("a second audit by another name", two(["Baseline audit", "Re-audit"], [0, 1], "Checks on time rose from 59% to 82%") === "Re-audit");
  is("two centuries", two(["1600-1669", "1670-1799"], [0], "Lent weddings rose from 1% to 6%") === "1670-1799");
  is(
    "two shops are no before and after",
    two(["Leith", "Portobello"], [0], "Bread fell from \u00a32.10 to \u00a31.80 between the two shops") === "Leith",
  );

  /* 3. Names that the plan gives to columns, and words that tell none of them apart. */
  {
    const rows: (string | number)[][] = [["Participant", "Pain neutral /10", "Pain swear /10"]];
    for (let i = 1; i <= 12; i++) rows.push([i, 4 + (i % 4), 5 + ((i * 3) % 4)]);
    const m = await withFile("pain.csv", rows, "# Cold hands\n\nTwelve people rated their pain out of 10 after each word."),
      of = (called: { value: string; name: string }[]) =>
        ask(m, {
          kind: "pairs",
          measure: "Pain rating out of 10, each person",
          title: "Pain ratings hardly moved between the two words",
          finding: "Pain hardly moved.",
          file: { table: "pain.csv", y: ["Pain neutral /10", "Pain swear /10"], x: "Participant", how: "each", called },
        }),
      named = of([
        { value: "Pain neutral /10", name: "Neutral word" },
        { value: "Pain swear /10", name: "Swear word" },
      ]),
      bare = of([]);
    is(
      "a name may leave out where the scale ends",
      /Neutral word/.test(named.words) && /Swear word/.test(named.words) && !/Pain neutral/.test(named.words),
      named.cant,
      named.words.slice(0, 300),
    );
    is(
      "without a name, the words that tell them apart stay",
      /Neutral/.test(bare.words) && /Swear/.test(bare.words) && !/Pain neutral|neutral 10/i.test(bare.words),
      bare.cant,
      bare.words.slice(0, 300),
    );
  }
  {
    const rows: (string | number)[][] = [["Plant", "Dose 10 mg", "Dose 20 mg"]];
    for (let i = 1; i <= 8; i++) rows.push([`P${i}`, 11 + (i % 3), 14 + (i % 4)]);
    const m = await withFile("beans.csv", rows, "# Feeding beans\n\nEight plants had both doses."),
      r = ask(m, {
        kind: "pairs",
        measure: "Growth in a week, mm",
        title: "Beans grew more on the larger dose",
        finding: "The larger dose helped.",
        file: {
          table: "beans.csv",
          y: ["Dose 10 mg", "Dose 20 mg"],
          x: "Plant",
          how: "each",
          called: [
            { value: "Dose 10 mg", name: "Low dose" },
            { value: "Dose 20 mg", name: "High dose" },
          ],
        },
      });
    is("a number that tells two doses apart stays in the name", !r.g || (/10/.test(r.words) && /20/.test(r.words)), r.cant, r.words.slice(0, 300));
  }
  const less = (names: string[], measure: string): string => unshared(names, measure)?.join(" | ") ?? "stays";
  is("a word they share and the measure says", less(["Pain neutral 10", "Pain swear 10"], "Pain rating out of 10") === "neutral | swear");
  is("a unit stays with its number", less(["Fridge, about 4 \u00b0C", "Worktop, about 20 \u00b0C"], "Vitamin C at each \u00b0C") === "stays");
  is("nothing that ends in a small word", less(["Soil on path", "Soil off path"], "Hardness of the path") === "stays");
  is("a bracket goes with its word", less(["Score (before)", "Score (after)"], "Score out of 20") === "before | after");
  is("a word that the measure doesn't say stays", less(["Spring term 2024", "Autumn term 2024"], "Absences a week") === "stays");
  is("a letter by itself is no name", less(["Group A", "Group B"], "Time of each group") === "stays");

  /* 4. How far a line fell stands by its own name, and not beside another line's number. */
  {
    const m = await wrote(
        "# Juice\n\nOn the worktop the juice went from 50.0 to 40.0 mg, a fall of 20%. In the fridge it went from 50.0 to 46.0 mg.\n\n| Day | Worktop | Fridge |\n| --- | --- | --- |\n| 0 | 50.0 | 50.0 |\n| 2 | 47.1 | 48.7 |\n| 4 | 43.2 | 47.3 |\n| 7 | 40.0 | 46.0 |\n",
      ),
      r = ask(m, {
        kind: "lines",
        measure: "Vitamin C, mg",
        across: ["0", "2", "4", "7"],
        acrossName: "Day",
        rows: [
          ["Worktop", "50.0", "47.1", "43.2", "40.0"],
          ["Fridge", "50.0", "48.7", "47.3", "46.0"],
        ],
        title: "Worktop juice lost 20% of its vitamin C in a week",
        finding: "The worktop juice lost 20%.",
        strong: ["Worktop"],
      });
    for (const w of [720, 360]) {
      const l = written(r.g, w),
        k = l.findIndex((t) => /^fell 20%$/.test(t));
      is(`the fall stands under its line's name, ${w} wide`, k > 0 && l[k - 1] === "Worktop" && /^40/.test(l[k + 1] ?? ""), r.cant, l.join(" | "));
    }
  }

  /* 5. On a phone the number of an average stands clear of what the two shades are. */
  {
    const rows: (string | number)[][] = [["Site", "Compaction on path", "Compaction off path"]];
    for (let i = 1; i <= 9; i++) rows.push([`Site ${i}`, (3.2 + (i % 4) * 0.15).toFixed(2), (1.2 + (i % 3) * 0.12).toFixed(2)]);
    const m = await withFile("soil.csv", rows, "# Trodden soil\n\nSoil on the path averaged 3.42 kg/cm\u00b2, and beside it 1.32."),
      r = ask(m, {
        kind: "pairs",
        measure: "Hardness of the soil, kg/cm\u00b2",
        title: "Trodden soil is harder: 3.42 kg/cm\u00b2 on average against 1.32 beside it",
        finding: "Trodden soil is harder, 3.42 on average against 1.32.",
        file: { table: "soil.csv", y: ["Compaction on path", "Compaction off path"], x: "Site", how: "each" },
      }),
      [name, mean] = high(svgOf(r.g, 340), [/off path/, /^3\.42$/]);
    is(
      "the average's number is lower than the names of the shades",
      mean! > name! + 14,
      r.cant,
      `${mean} against ${name}`,
      texts(svgOf(r.g, 340)).slice(0, 12).join(" | "),
    );
  }

  /* 5b. Two rises are told at one size, whichever of them has the longer words. */
  {
    const weeks = [1, 2, 3, 4, 5, 6, 7, 8],
      slow = [60, 64, 68, 73, 77, 80, 84, 84],
      loose = [60, 63, 63, 68, 72, 70, 73, 76],
      m = await material(
        "practice.csv",
        [["Week", "Scales with metronome", "Scales by ear"], ...weeks.map((w, i) => [w, slow[i]!, loose[i]!])],
        "# Practising scales\n\nI practised two scales for eight weeks and wrote down the fastest clean tempo of each week. The metronome one gained 24 bpm and the one by ear gained 16.\n",
      ),
      r = ask(m, {
        kind: "lines",
        measure: "Fastest clean tempo, bpm",
        file: { table: "practice.csv", x: "Week", y: ["Scales with metronome", "Scales by ear"] },
        title: "Scales with a metronome gained 24 bpm; scales by ear gained 16",
        finding: "Scales with a metronome gained 24 bpm and scales by ear gained 16.",
      });
    is("both rises are told", !!r.g && ["24", "16"].every((n) => new RegExp(`>rose ${n}[^<]*<`).test(svgOf(r.g))), r.cant);
    for (const w of [720, 500, 340]) {
      const sizes = [...svgOf(r.g, w).matchAll(/<text([^>]*)>([\s\S]*?)<\/text>/g)]
        .filter((q) => /rose/.test(q[2]!.replace(/<[^>]+>/g, " ")))
        .map((q) => /font-size="?([\d.]+)/.exec(q[1]!)?.[1] ?? /class="([^"]*)"/.exec(q[1]!)?.[1]);
      is(`the two rises have one size at ${w}`, sizes.length > 1 && new Set(sizes).size === 1, JSON.stringify(sizes));
    }
  }

  /* 6. A scatter stays where the finding is what goes with what. */
  const cloud = { recipe: { form: "asked", set: { shape: "cloud" } } },
    lines = { recipe: { form: "asked", set: { shape: "lines" } } },
    of = (form: string, set: Record<string, string> = {}) => ({ recipe: { form, set } }),
    parts = (a: unknown, b: unknown): boolean => partsPair(a as never, b as never);
  is("five small charts one under another set nothing against anything", parts(of("tracks"), cloud));
  is("a curve through the same two measures does", !parts(of("curve"), cloud) && !parts(of("funnel"), cloud));
  is("beside lines, small charts are as good as any", !parts(of("tracks"), lines));
  is(
    "one small cloud for each group still sets the two measures against each other",
    !parts(of("panels", { as: "cloud" }), cloud) && parts(of("panels", { as: "run" }), cloud),
  );
  {
    // The choice itself, on a scatter that was asked for and the same sites as small charts one under another.
    const m = await material(
        "path.csv",
        [
          ["Site", "Slope (degrees)", "Depth (cm)"],
          ...[4, 7, 12, 5, 15, 6, 3, 14, 8, 10].map((s, i) => [`S${i + 1}`, s, [5, 6.1, 8.4, 3.1, 11.6, 3, 4.1, 10.8, 5.7, 8.3][i]!]),
        ],
        "# Paths\n\nThe steeper the path, the deeper it is cut, at the ten sites I measured.\n",
      ),
      r = ask(m, {
        kind: "cloud",
        measure: "Slope of the path, degrees; depth of the cut, cm",
        file: { table: "path.csv", y: ["Depth (cm)"], x: "Slope (degrees)" },
        title: "The steeper the path, the deeper it is cut",
        finding: "The steeper the path, the deeper it is cut.",
      }),
      g = r.g!,
      small = { ...g, recipe: { ...g.recipe, form: "tracks", set: {} } } as typeof g,
      list = [
        { letter: "A", from: "asked", g },
        { letter: "B", from: "special", g: small },
      ] as unknown as Parameters<typeof chosen>[0],
      said = (a: string, b: string, best: string, untrue: { said: string; source: string }[] = []): string => {
        const c = chosen(list, {
          pictures: [
            { letter: "A", told: "dots", shows: a, untrue },
            { letter: "B", told: "strips", shows: b, untrue: [] },
          ],
          best,
          why: "",
        } as Parameters<typeof chosen>[1]);
        return "g" in c ? c.letter : "none";
      };
    is("the scatter is one", g?.recipe.set?.shape === "cloud", r.cant);
    is("both show it and the small charts are best: the scatter opens", said("yes", "yes", "B") === "A");
    is("the scatter shows a piece of it: it still opens", said("partly", "yes", "B") === "A");
    is("the scatter shows none of it: the small charts open", said("no", "yes", "B") === "B");
    is(
      "the scatter shows a piece and has a scale that isn't true: the small charts open",
      said("partly", "yes", "B", [{ said: "degrees", source: "per cent" }]) === "B",
    );
    is("neither shows all of it: neither opens", said("partly", "partly", "A") === "none");
    // The last word, when no better plan is to come: a picture that lacks something never opens, whatever stands beside it.
    const both = {
        pictures: ["A", "B"].map((l) => ({ letter: l, told: "dots", shows: "yes", untrue: [] })),
        best: "B",
        why: "",
      } as Parameters<typeof chosen>[1],
      pieces = {
        asked: "",
        result: "The steeper the path, the deeper it is cut.",
        needs: [],
        pictures: [
          { letter: "A", holds: [], lacks: ["the depths"], shows: "piece" },
          { letter: "B", holds: [], lacks: [], shows: "piece" },
        ],
        better: "",
      } as unknown as Parameters<typeof chosen>[2],
      at = (last: boolean): string => {
        const c = chosen(list, both, pieces, last);
        return "g" in c ? c.letter : "none";
      };
    is("two pieces wait while another plan can come", at(false) === "none");
    is("and at the end the one that lacks nothing opens, not the scatter that lacks the depths", at(true) === "B", at(true));
  }

  /* 7. A thing is said once: "runs with a failed test", never "runs runs with a failed test". */
  is("the noun in front goes", ofLots("runs with a failed test", "run", "runs", "fail") === "with a failed test");
  is("the noun at the end goes", ofLots("failed runs", "run", "runs", "fail") === "failed");
  is("only the noun: the answer says it", ofLots("runs", "run", "runs", "fail") === "with \u201cfail\u201d");
  is("another word stays as it is", ofLots("rundown houses", "run", "runs", "fail") === "rundown houses");

  /* 8. A grid reads "March" for "Mar" and "the 1660s" for "1660–69", keeps its decades in order, and frames the square that its title names. */
  is("months by their whole names", spelt(["Mar", "May", "Sept"]).join() === "March,May,September");
  is("Mars is no month", spelt(["Mar", "Venus"]).join() === "Mar,Venus");
  is("decades by their short names", spelt(["1660-69", "1660\u20131669", "1640\u201343"]).join() === "1660s,1660s,1640\u201343");
  {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      n: Record<string, number[]> = {
        "1690-99": [9, 12, 7, 11, 8, 6, 7, 5, 4, 13, 12, 3],
        "1660-69": [8, 7, 1, 6, 9, 12, 8, 4, 5, 14, 11, 2],
        "1680-89": [11, 9, 3, 12, 7, 5, 6, 3, 8, 12, 9, 4],
        "1670-79": [7, 8, 6, 9, 5, 11, 4, 6, 7, 11, 8, 5],
      },
      m = await material(
        "weddings.csv",
        [["Decade", ...months, "Total"], ...Object.entries(n).map(([k, v]) => [k, ...v, v.reduce((a, b) => a + b, 0)])],
        "# Weddings in Lent\n\nI counted the weddings in each month of each decade. March had one in the 1660s, and after that at least three a decade.\n",
      ),
      g = drawn("grid", m, { title: "One March wedding in the 1660s, then at least three a decade" }),
      svg = svgOf(g),
      l = texts(svg),
      at = high(svg, [/^1660/, /^1670/, /^1680/, /^1690/]);
    is("its decades are in order", rising(at), at.join());
    // A frame is drawn twice, its light edge under its line.
    const frames = [
      ...new Set(
        [...svg.matchAll(/<rect[^>]*\bx="([\d.-]+)"[^>]*\by="([\d.-]+)"[^>]*>/g)]
          .filter((q) => /gx-(?:ring|box|frame|s-ink|line)/.test(q[0]))
          .map((q) => `${q[1]} ${q[2]}`),
      ),
    ].map((t) => t.split(" ").map(Number));
    is(
      "two squares are framed, one over the other in one month",
      frames.length === 2 && frames[0]![0] === frames[1]![0],
      JSON.stringify(frames),
      l.slice(0, 20).join(" | "),
    );
  }
});
