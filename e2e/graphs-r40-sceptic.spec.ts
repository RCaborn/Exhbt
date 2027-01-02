import { test } from "@playwright/test";
import { is } from "./graphs";
import { ask, type Out, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40, a second pair of eyes on asked-proof.ts: numbers that fit a file and still aren't what the plan calls them. Each case stands beside one that looks like it and
 * has to be drawn. Every project here is made up.
 */
test("round 40, a second pair of eyes on asked-proof.ts", async () => {
  const notes = (o: Out): string => o.g?.recipe.notes?.join(" ") ?? "",
    title = (o: Out): string => o.g?.recipe.title ?? "",
    file = (o: Partial<Record<string, unknown>>) =>
      ({ table: "T1", y: [], over: "", times: "", x: "", by: "", how: "", values: [], step: "", called: [], leaveOut: [], rowIs: "", ...o }) as never,
    mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length,
    refused = (o: Out): boolean => /is nowhere in the source/.test(o.cant),
    /** The same wobble every time. */
    wobble = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  type Row = (string | number)[];
  const of = (rows: Row[], col: number, keep: (r: Row) => boolean): number => mean(rows.filter(keep).map((r) => r[col] as number));

  /* Another column than the measure names, another unit, a total and a rate that nobody calls one. */
  {
    const r = wobble(7),
      clays = ["Stoneware", "Porcelain", "Earthenware", "Raku", "Terracotta"],
      cups: Row[] = clays.flatMap((c, k) =>
        Array.from({ length: 5 }, () => [c, +(20 + k * 3.1 + r() * 6).toFixed(1), +(9 + ((k * 7) % 5) * 1.7 + r() * 3).toFixed(1)]),
      ),
      m = await withFile(
        "cups.csv",
        [["clay", "height_mm", "width_mm"], ...cups],
        "I fired twenty-five cups in five clays and measured the height and the width of each.",
      ),
      by = (f: (l: Row[]) => number, dp = 2) => clays.map((c): [string, string] => [c, f(cups.filter((q) => q[0] === c)).toFixed(dp)]),
      p = (measure: string, rows: [string, string][]) => ask(m, { title: "Cups differed from clay to clay", measure, rows }),
      heights = by((l) => of(l, 1, () => true)),
      sums = by((l) => l.reduce((a, q) => a + (q[1] as number), 0), 1),
      rates = by((l) => mean(l.map((q) => (q[1] as number) / (q[2] as number))), 3);
    is("heights are drawn as heights", !p("Average height, mm", heights).cant);
    is(
      "widths are no heights",
      refused(
        p(
          "Average height, mm",
          by((l) => of(l, 2, () => true)),
        ),
      ),
    );
    is("nor are millimetres centimetres", refused(p("Average height, cm", heights)));
    is("a total has to be called one", /total of the file's rows.*Call it a total/.test(p("Height, mm", sums).cant), p("Height, mm", sums).cant);
    is("and is drawn where it is", !p("Total height of five cups, mm", sums).cant);
    is("height over width is no size", refused(p("Cup size", rates)));
    const rate = p("Height for each millimetre of width", rates);
    is(
      "and is drawn as a rate, with both columns in the note",
      /height mm. in the file, each divided by .width mm./.test(notes(rate)),
      rate.cant || notes(rate),
    );
  }

  /* Columns that differ by a year or a letter only. */
  {
    const r = wobble(19),
      sheds = ["Mill shed", "Long shed", "Tin shed", "Brick shed", "Boat shed"],
      rows: Row[] = sheds.flatMap((s, k) =>
        Array.from({ length: 3 }, (): Row => [s, +(40 + k * 7 + r() * 5).toFixed(1), +(31 + ((k * 2) % 5) * 8 + r() * 5).toFixed(1)]),
      ),
      of1 = async (heads: [string, string], measure: string, col: number) =>
        ask(await withFile("sheds.csv", [["shed", ...heads], ...rows], "I read the meters of five sheds in both cases, three times each."), {
          title: "Sheds differed",
          measure,
          rows: sheds.map((s): [string, string] => [s, of(rows, col, (q) => q[0] === s).toFixed(2)]),
        });
    is("2023 is drawn from 2023", !(await of1(["use 2021", "use 2023"], "Average use in 2023", 2)).cant);
    is("and not from 2021", refused(await of1(["use 2021", "use 2023"], "Average use in 2023", 1)));
    is("meter A is drawn from meter A", !(await of1(["meter A", "meter B"], "Average of meter A", 1)).cant);
    is("and not from meter B", refused(await of1(["meter A", "meter B"], "Average of meter A", 2)));
    const minute = await of1(["y m", "minute"], "Average minute of the reading", 1);
    is("and metres are no minutes", refused(minute), notes(minute));
  }

  /* One name alone, and names that say which rows. */
  {
    const r = wobble(11),
      weeks = ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"],
      run: Row[] = ["Ada", "Bo", "Cy", "Di", "Ed", "Flo"].map((n, k) => [
        n,
        k % 2 ? "novice" : "veteran",
        ...weeks.map((_, w) => +(31.4 - w * 1.13 - (k % 2 ? 0 : 4.2) + r() * 1.7).toFixed(1)),
      ]),
      m = await withFile(
        "climb.csv",
        [["runner", "level", ...weeks], ...run],
        "Six fell runners timed the same climb each week for five weeks, three novices and three veterans.",
      ),
      p = (name: string, keep: (q: Row) => boolean) =>
        ask(m, {
          kind: "lines",
          title: "The climb took less time each week",
          measure: "Average time, minutes",
          acrossName: "Week",
          across: weeks,
          rows: [[name, ...weeks.map((_, w) => of(run, w + 2, keep).toFixed(2))]],
        }),
      all = p("All runners", () => true),
      novices = p("Novices", (q) => q[1] === "novice");
    is("everybody's average under everybody's name", !all.cant && all.g?.data?.rows === 30, all.cant);
    is("and refused under the novices'", refused(p("Novices", () => true)));
    is(
      "the novices' own is drawn",
      /.Novices. is the rows where level is .novice./.test(notes(novices)) && novices.g?.data?.rows === 15,
      novices.cant || notes(novices),
    );
    is("the veterans' under the novices' name isn't", refused(p("Novices", (q) => q[1] === "veteran")));
  }
  {
    const r = wobble(41),
      kites = ["Delta", "Box", "Diamond", "Sled"],
      flew: Row[] = kites.flatMap((k, q) =>
        Array.from({ length: 6 }, (_, i): Row => [k, i < 3 ? "light" : "strong", +(21 + q * 8.3 + (i < 3 ? 0 : 13) + r() * 5).toFixed(1)]),
      ),
      m = await withFile(
        "kites.csv",
        [["kite", "wind", "height_m"], ...flew],
        "I flew four kites, three times in light wind and three times in strong wind.",
      ),
      p = (measure: string, keep: (q: Row) => boolean, title = "The sled kite flew highest", name = (k: string) => k) =>
        ask(m, { title, measure, rows: kites.map((k): [string, string] => [name(k), of(flew, 2, (q) => q[0] === k && keep(q)).toFixed(2)]) }),
      strong = p("Average height in strong wind, m", (q) => q[1] === "strong");
    is(
      "strong wind in the measure is the rows with strong wind",
      /Only the rows where .wind. is .strong. count/.test(notes(strong)),
      strong.cant || notes(strong),
    );
    is("and not every flight", refused(p("Average height in strong wind, m", () => true)));
    is(
      "nor under names that say it",
      refused(
        p(
          "Average height, m",
          () => true,
          undefined,
          (k) => `${k} in strong wind`,
        ),
      ),
    );
    is("nor under a title that does", refused(p("Average height, m", () => true, "The sled kite flew highest in strong wind")));
    is("every flight is drawn where nothing says strong", !p("Average height, m", () => true).cant);
    is("and strong wind alone isn't there", refused(p("Average height, m", (q) => q[1] === "strong")));
  }

  /* "Day 1" where the file has a day and an oven, both numbered. */
  {
    const r = wobble(5),
      loaves: Row[] = Array.from({ length: 40 }, (_, i) => [1 + (i % 5), 1 + ((i * 3 + (i >> 2)) % 5), Math.round(300 + (i % 5) * 61 + r() * 90)]),
      m = await withFile(
        "loaves.csv",
        [["oven", "day", "volume"], ...loaves],
        "I baked forty loaves in five ovens over five days and measured how large each one was.",
      ),
      p = (word: string) =>
        ask(m, {
          title: "Some loaves came out larger",
          measure: "Average volume, ml",
          rows: [1, 2, 3, 4, 5].map((k): [string, string] => [`${word} ${k}`, of(loaves, 2, (q) => q[0] === k).toFixed(2)]),
        });
    is("ovens are drawn as ovens", /for each .oven./.test(notes(p("Oven"))), p("Oven").cant);
    is("and not as days", refused(p("Day")));
  }

  /* Two columns added up under the name of one of them. */
  {
    const r = wobble(3),
      caves = Array.from(
        { length: 11 },
        (_, i): Row => [`Cave ${String.fromCharCode(65 + i)}`, Math.round(20 + r() * 90), Math.round(12 + r() * 70), +(9.2 + r() * 3).toFixed(1)],
      ),
      m = await withFile(
        "bats.csv",
        [["cave", "bats_north", "bats_south", "temp_C"], ...caves],
        "I counted the bats in the north and south chambers of eleven caves and took the temperature of each.",
      ),
      p = (name: string) =>
        ask(m, {
          kind: "cloud",
          title: "Bats and the warmth of a cave",
          measure: name,
          across: ["Temperature, °C", name],
          rows: caves.map((c): [string, ...string[]] => [c[0] as string, String(c[3]), String((c[1] as number) + (c[2] as number))]),
        });
    is("both chambers are both chambers", !p("Bats in both chambers").cant, p("Bats in both chambers").cant);
    is("and not the north one", !!p("Bats in the north chamber").cant);
  }

  /* Shares with those who gave no answer in the whole, or out of it. */
  {
    const who = (n: number, town: string, age: string): Row[] => Array.from({ length: n }, () => [town, age]),
      singers = [
        ...[who(37, "Leith", "18-29"), who(52, "Leith", "30-44"), who(61, "Leith", "45-59"), who(44, "Leith", "60+"), who(9, "Leith", "")],
        ...[
          who(83, "Portobello", "18-29"),
          who(49, "Portobello", "30-44"),
          who(28, "Portobello", "45-59"),
          who(17, "Portobello", "60+"),
          who(5, "Portobello", ""),
        ],
        ...[who(21, "Granton", "18-29"), who(33, "Granton", "30-44"), who(46, "Granton", "45-59"), who(74, "Granton", "60+"), who(3, "Granton", "")],
      ].flat(),
      m = await withFile("singers.csv", [["town", "age group"], ...singers], "Three choirs told me the age group of each singer."),
      p = (rows: [string, ...string[]][]) =>
        ask(m, {
          kind: "shares",
          title: "How old three choirs are",
          measure: "Singers aged 45 or over",
          across: ["Aged 45 or over", "Singers"],
          rows,
        }),
      asked = p([
        ["Leith", "105", "194"],
        ["Portobello", "45", "177"],
        ["Granton", "120", "174"],
      ]),
      every = p([
        ["Leith", "105", "203"],
        ["Portobello", "45", "182"],
        ["Granton", "120", "177"],
      ]);
    is(
      "the note says that those with no age are out of the whole",
      /Left out of the whole: rows with nothing under/.test(notes(asked)),
      asked.cant || notes(asked),
    );
    is("and says nothing where they are in it", !every.cant && !/Left out/.test(notes(every)), every.cant || notes(every));
  }

  /* Averages of every row, where the write-up has its own without the spoilt ones. */
  {
    const r = wobble(1234),
      dyes = ["Madder", "Woad", "Weld", "Onion"],
      wool: Row[] = dyes.flatMap((d, k) =>
        Array.from({ length: 7 }, (_, i): Row => [d, +(14 + k * 9 + r() * 4 - (i === 6 ? 9 : 0)).toFixed(1), i === 6 ? "boiled over" : ""]),
      ),
      depth = (d: string, good: boolean) => of(wool, 1, (q) => q[0] === d && (!good || !q[2])),
      said = (n: (d: string) => number, more = "") =>
        `I dyed 28 swatches of wool. On average ${dyes.map((d) => `${d.toLowerCase()} gave ${n(d).toFixed(1)}`).join(", ")}.${more}`,
      p = async (text: string, good: boolean) =>
        ask(await withFile("wool.csv", [["dye", "depth", "remark"], ...wool], text), {
          title: "Onion skins dyed deepest",
          measure: "Average depth of colour",
          rows: dyes.map((d): [string, string] => [d, depth(d, good).toFixed(2)]),
        }),
      out = " The four that boiled over were left out.",
      wrong = await p(
        said((d) => depth(d, true), out),
        false,
      ),
      right = await p(
        said((d) => depth(d, true), out),
        true,
      ),
      odd = await p(
        said((d) => depth(d, false) * 1.08),
        false,
      ),
      every = await p(
        said((d) => depth(d, false)),
        false,
      );
    is("the write-up's rows and no others", /without the 4 rows where .remark. is .boiled over./.test(wrong.cant), wrong.cant || notes(wrong));
    is("are drawn", /Left out: 4 rows/.test(notes(right)), right.cant);
    is("other numbers in the write-up refuse a sum of the plan's own", /other numbers for these/.test(odd.cant), odd.cant || notes(odd));
    is("the same numbers don't", !every.cant && !/Left out/.test(notes(every)), every.cant);
  }

  /* A number for a part of the rows, which leaves nothing out of the picture of all of them. */
  {
    const grew = (n: number, bed: string, light: string, v: string): Row[] => Array.from({ length: n }, () => [bed, light, v]),
      orchids = [
        ...[grew(18, "chalk", "open", "yes"), grew(7, "chalk", "open", "no"), grew(3, "chalk", "shaded", "yes"), grew(9, "chalk", "shaded", "no")],
        ...[grew(6, "clay", "open", "yes"), grew(21, "clay", "open", "no"), grew(2, "clay", "shaded", "yes"), grew(8, "clay", "shaded", "no")],
      ].flat(),
      p = async (text: string, more = {}) =>
        ask(await withFile("orchids.csv", [["bed", "light", "flowered"], ...orchids], text), {
          kind: "shares",
          title: "More orchids flowered on chalk than on clay",
          measure: "Orchids that flowered",
          file: file({ y: ["flowered"], by: "bed", how: "share", values: ["yes"] }),
          ...more,
        }),
      part = await p(
        "I followed 74 orchids on two beds. In the open, 72% of the orchids on chalk flowered and 22% of those on clay. Leaf litter was removed from the shaded plants.",
      ),
      out = "I followed 74 orchids on two beds. 72% of the orchids on chalk flowered and 22% of those on clay. The shaded plants were left out.",
      whole = await p(out),
      count = await p(out, { title: "Of 74 orchids, more flowered on chalk" });
    is("72% in the open is no number for them all", part.words.includes("57%") && !/Left out/.test(notes(part)), part.cant || part.words);
    is(
      "but it is where the shaded ones were left out",
      whole.words.includes("72%") && /Left out: 22 rows/.test(notes(whole)),
      whole.cant || whole.words,
    );
    is("and then 74 is no longer how many there are", /says 74.*Without them there are 52\./.test(count.cant), count.cant || title(count));
  }

  /* "Up to". */
  {
    const rows: Row[] = [
        ...[4.1, 6.3, 5.2, 4.8].map((v): Row => ["Route 7", v]),
        ...[2.2, 3.1, 2.5, 2.6].map((v): Row => ["Route 12", v]),
        ...[1.4, 1.1, 1.9, 1.6].map((v): Row => ["Route 30", v]),
      ],
      m = await withFile(
        "buses.csv",
        [["route", "late"], ...rows],
        "I timed twelve buses on three routes and noted how many minutes late each one came.",
      ),
      p = (title: string) => ask(m, { title, measure: "Average delay, minutes", file: file({ y: ["late"], by: "route", how: "average" }) });
    is(
      "came late by up to",
      /came an average of/.test(title(p("Buses on Route 7 came up to 5.1 minutes late"))),
      p("Buses on Route 7 came up to 5.1 minutes late").cant,
    );
    is(
      "delays up to are refused, for they are no average of minutes",
      /single readings go to 6\.3 minutes/.test(p("Route 7 had delays up to 5.1 minutes").cant),
    );
    is(
      "the readings are the route's own",
      /single readings go to 3\.1 minutes/.test(p("Route 12 was never more than 2.6 minutes late").cant),
      p("Route 12 was never more than 2.6 minutes late").cant,
    );
    is("a maximum is one as well", /single readings go to 6\.3/.test(p("Route 7 was a maximum of 5.1 minutes late").cant));
    const naps: Row[] = [
        ...[7.2, 8.4, 8.9, 7.6].map((v): Row => ["Eight hours or more", v]),
        ...[5.2, 6.1, 5.5, 5.6].map((v): Row => ["Less than eight hours", v]),
      ],
      slept = ask(
        await withFile(
          "naps.csv",
          [["sleep", "score"], ...naps],
          "I asked eight friends how long they sleep and gave each a quiz. Those with at least 8 hours did better.",
        ),
        {
          title: "Friends who slept at least 8 hours scored higher",
          measure: "Average quiz score out of 10",
          file: file({ y: ["score"], by: "sleep", how: "average" }),
        },
      ),
      queues: Row[] = [...[39, 41, 43, 37].map((v): Row => ["Pies", v]), ...[12, 15, 11, 14].map((v): Row => ["Tea", v])],
      waited = ask(await withFile("queues.csv", [["stall", "wait"], ...queues], "I timed queues at two stalls. The tent holds 40 people."), {
        title: "Pies kept up to 40 people waiting longest",
        measure: "Average wait, minutes",
        file: file({ y: ["wait"], by: "stall", how: "average" }),
      });
    is("8 hours of sleep are no score of 8", !slept.cant, slept.cant);
    is("and 40 people no wait of 40", !waited.cant, waited.cant);
  }

  /* Bearings under the short names that weather files have. */
  {
    const wind = (head: string, text: string, measure: string) =>
        withFile(
          "wind.csv",
          [["month", head], ...[350, 10, 20, 340, 5].map((v): Row => ["January", v]), ...[220, 240, 230, 210, 250].map((v): Row => ["July", v])],
          text,
        ).then((m) => ask(m, { title: "January and July differ", measure, file: file({ y: [head], by: "month", how: "average" }) })),
      text = "I read the wind vane at the harbour in January and July, in degrees from north.";
    for (const head of ["WindDir", "winddirection_10m", "wind_deg", "drct"]) {
      const o = await wind(head, text, "Average wind direction, degrees");
      is(`${head} goes round the circle`, o.v.join() === "1,230", o.cant || o.v.join());
    }
    const turn = await wind("heading_change", "I flew a drone and measured how far it turned, in degrees.", "Average turn, degrees");
    is("how far something turned doesn't", turn.g?.data?.rows === 10 && !/circle/.test(notes(turn)), turn.cant || notes(turn));
  }
});
