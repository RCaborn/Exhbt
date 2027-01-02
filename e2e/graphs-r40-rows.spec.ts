import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { exact, leadOf, marksOf, said, steps } from "../components/graphs/draw/asked/marks";
import { read } from "../lib/graphs/forms/all";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40, lists of rows as they are drawn: every number of a picture has the same decimals where that costs nothing, a number stands clear of the line of nought and of the
 * limit's, a gap's number stands between its own two marks, the side the title speaks of is the dark one, and layers keep the order they lie in. Every project here is made up.
 */
test("round 40, lists of rows as they are drawn", async () => {
  type Got = ReturnType<typeof ask>;
  const G = (r: Got) => read(r.g!),
    printed = (r: Got): string =>
      r.g
        ? marksOf(G(r))
            .map((m) => said(G(r), m, true))
            .join(" ")
        : r.cant,
    seen = (r: Got, w: number) => {
      const l = layout(r.g!, w, { id: "t" });
      return {
        marks: l.hits.x.map((x, i) => ({ x, y: l.hits.y[i]!, is: l.hits.read(i).title })),
        texts: [...l.svg.matchAll(/<text[^>]* x="([-\d.]+)" y="([-\d.]+)"([^>]*)>(.*?)<\/text>/g)].map((m) => {
          const text = m[4]!
              .replace(/<[^>]+>/g, "")
              .replace(/\u00a0/g, " ")
              .trim(),
            wide = text.length * 7.6,
            x = Number(m[1]);
          return { text, y: Number(m[2]), x0: m[3]!.includes('"end"') ? x - wide : x, x1: m[3]!.includes('"end"') ? x : x + wide };
        }),
        /** The upright lines of nought and of the limit. */
        up: [...l.svg.matchAll(/<path[^>]*class="gx-l gx-(?:axis|guide)[^"]*"[^>]* d="([^"]*)"/g)].flatMap((m) =>
          [...m[1]!.matchAll(/M([\d.]+) ([\d.]+)V([\d.]+)/g)].map((q) => ({ x: Number(q[1]), from: Number(q[2]), to: Number(q[3]) })),
        ),
      };
    };

  /* One measure, one number of decimals. */
  const sums = await wrote(
      "# What moves a stall's takings?\n\nI fitted a regression to 60 market days. A dry day went with 14.2 more sales, a pitch by the gate with 6.1, a second table with 3.8 and each other stall like ours with 2.4 fewer.\n\nThe printout gives 14.215, 6.083, 3.794 and -2.419.",
    ),
    FACTORS = (v: string[]) => ({
      kind: "dots" as const,
      title: "A dry day went with 14.2 more sales",
      measure: "Change in sales from a regression on 60 market days",
      rows: ["Dry day", "Pitch by the gate", "Second table", "Each other stall"].map((n, i): [string, string] => [n, v[i]!]),
      strong: ["Dry day"],
    });
  const even = ask(sums, FACTORS(["14.215", "6.083", "3.794", "-2.419"]));
  is("a printout's 6.083 stands beside 14.2 with the write-up's one decimal", printed(even) === "14.2 6.1 3.8 \u22122.4", printed(even));
  is(
    "and the table behind it keeps what the printout says",
    !!even.g && marksOf(G(even)).some((m) => exact(G(even), m, true) === "6.083"),
    even.cant,
  );
  {
    const metals = await wrote(
        "# Which clasp gives off nickel?\n\nI soaked three clasps for a week. The brass one gave off 18.4 mg/L, the plated one 3.27 mg/L and the steel one 0.36 mg/L.",
      ),
      own = ask(metals, {
        kind: "dots",
        title: "The brass clasp gave off the most nickel",
        measure: "Nickel in the water after a week, mg/L",
        rows: [
          ["Brass", "18.4"],
          ["Plated", "3.27"],
          ["Steel", "0.36"],
        ],
      });
    is(
      "numbers of three sizes keep the figures the source has: 18.4 is never 18.40, nor 0.36 a rounder 0.4",
      printed(own) === "18.4 3.27 0.36",
      printed(own),
    );
    const close = ask(
      await wrote("# Which jar holds more?\n\nThe tall jar held 4.2 litres, the round one 4.18 litres and the square one 3.6 litres."),
      {
        kind: "dots",
        title: "The tall jar held the most",
        measure: "What each jar held, litres",
        rows: [
          ["Tall", "4.2"],
          ["Round", "4.18"],
          ["Square", "3.6"],
        ],
      },
    );
    is("two readings that differ never print alike", new Set(printed(close).split(" ")).size === 3, printed(close));
  }

  /* Two numbers for each row. */
  const PATH = await wrote(
      "# What does a footpath do to the plants beside it?\n\nI put a square down 24 times. Bare soil covered 52% of the path and 7% of the verge. Clover covered 2% of the path and 31% of the verge, ryegrass 22% and 38%.",
    ),
    COVER = {
      kind: "sides" as const,
      measure: "Average cover, %",
      across: ["On the path", "On the verge"],
      rows: [
        ["Bare soil", "52", "7"],
        ["Clover", "2", "31"],
        ["Ryegrass", "22", "38"],
      ] as [string, ...string[]][],
      strong: ["Bare soil"],
    },
    path1 = ask(PATH, { ...COVER, title: "Bare soil covered 52% of the path, against 7% of the verge" }),
    path2 = ask(PATH, { ...COVER, title: "Against 7% of the verge, bare soil covered 52% of the path" });
  is(
    "the dark side is the one the title gives first and holds the other against",
    !!path1.g && steps(G(path1))[leadOf(G(path1))] === "On the path",
    path1.cant,
  );
  is(
    "and it is the same side where the title starts with the other one",
    !!path2.g && steps(G(path2))[leadOf(G(path2))] === "On the path",
    path2.cant,
  );
  for (const w of [720, 340]) {
    const { texts, up, marks } = seen(path1, w),
      crossed = texts.filter((t) => /^\d+%$/.test(t.text) && up.some((l) => l.x > t.x0 + 2 && l.x < t.x1 - 2 && t.y - 6 > l.from && t.y - 6 < l.to));
    is(`no number stands on the line of nought at ${w}`, up.length > 0 && !crossed.length, JSON.stringify(crossed));
    const two = texts.find((t) => t.text === "2%"),
      dot = marks.find((m) => m.is === "Clover, On the path");
    is(
      `and 2% still stands beside its own mark at ${w}`,
      !!two && !!dot && dot.x - two.x1 < 40 && Math.abs(two.y - dot.y) < 12,
      JSON.stringify([two, dot]),
    );
  }
  {
    const m = await wrote(
        "# Did the new layout make the shop quicker?\n\nI timed 40 visits. At the till people took 95 seconds before the change and 61 seconds after it. At the shelves they took 210 seconds before and 214 seconds after.",
      ),
      r = ask(m, {
        kind: "pairs",
        title: "At the till, a visit took 61 seconds against 95 before",
        measure: "Average time, seconds",
        across: ["Before", "After"],
        rows: [
          ["Till", "95", "61"],
          ["Shelves", "210", "214"],
        ],
        strong: ["Till"],
      });
    is("of a before and an after the dark one is what came of it", !!r.g && steps(G(r))[leadOf(G(r))] === "After", r.cant);
  }
  {
    const m = await wrote(
        "# Do pictures help people fold a paper boat?\n\n48 people tried. Beginners folded 21.4 of 30 steps right from pictures and 12.4 from words. Regular folders got 26.1 from pictures and 27.0 from words. So pictures helped beginners by 9 steps.",
      ),
      r = ask(m, {
        kind: "sides",
        title: "Pictures helped beginners by 9 steps",
        measure: "Average steps folded right, out of 30",
        across: ["Words", "Pictures"],
        rows: [
          ["Beginners", "12.4", "21.4"],
          ["Regular folders", "27.0", "26.1"],
        ],
        strong: ["Beginners"],
      });
    for (const w of [720, 340]) {
      if (!r.g) {
        is(`the gap is drawn at ${w}`, false, r.cant);
        continue;
      }
      const { texts, marks } = seen(r, w),
        gaps = texts.filter((t) => /apart|higher/.test(t.text)),
        two = marks.filter((q) => q.is.startsWith("Beginners")),
        [a, b] = [Math.min(...two.map((q) => q.x)), Math.max(...two.map((q) => q.x))],
        mid = (gaps[0]!.x0 + gaps[0]!.x1) / 2;
      is(
        `the 9 stands over the line between the two marks it is of at ${w}, and no other row has one`,
        gaps.length === 1 && mid > a && mid < b && two[0]!.y - gaps[0]!.y < 24 && two[0]!.y > gaps[0]!.y,
        JSON.stringify([gaps, two]),
      );
    }
  }

  /* The side the title is about, where it gives no number; two marks that all but hide each other; and the line of nought beside a number. */
  {
    const owls = await wrote(
        "# Who hears owls more, walkers or cyclists?\n\nOver 40 evenings walkers heard 31 owls in the wood and 12 in the lane. Cyclists heard 14 owls in the wood and 11 in the lane.",
      ),
      two = (title: string, dark?: string) =>
        ask(owls, {
          kind: "sides",
          title,
          measure: "Owls heard over 40 evenings",
          across: ["Walkers", "Cyclists"],
          rows: [
            ["Wood", "31", "14"],
            ["Lane", "12", "11"],
          ],
          strong: dark ? [dark] : ["Wood"],
        }),
      dark = (r: Got) => (r.g ? steps(G(r))[leadOf(G(r))] : r.cant);
    is(
      "the side the title is about is the dark one",
      dark(two("Walkers heard more owls than cyclists")) === "Walkers",
      dark(two("Walkers heard more owls than cyclists")),
    );
    is(
      "and so it is where the title starts with the other",
      dark(two("Cyclists heard fewer owls than walkers")) === "Cyclists",
      dark(two("Cyclists heard fewer owls than walkers")),
    );
    is(
      "a title that names neither leaves the last side dark",
      dark(two("The wood had more owls")) === "Cyclists",
      dark(two("The wood had more owls")),
    );
  }
  {
    const kiln = await wrote(
        "# Did the glaze firings run to time?\n\nOn the long clock, the first firing was planned for 402 minutes and took 404. The second was planned for 240 minutes and took 330.",
      ),
      firing = (row: [string, string, string]) =>
        ask(kiln, {
          kind: "sides",
          title: "How long each firing took",
          measure: "Length of each firing, minutes",
          across: ["Planned", "Actual"],
          rows: [row, ["Test tile", "240", "330"]],
          strong: [row[0]],
        }),
      /** The widest light mark of the picture, in px: a ring stands wider than a dot. */
      light = (r: Got) =>
        r.g ? Math.max(...[...layout(r.g, 340, { id: "t" }).svg.matchAll(/gx-dot gx-soft" style="--w:([\d.]+)px/g)].map((m) => Number(m[1]))) : NaN;
    is(
      "a light mark that stands all but under the dark one shows round it",
      light(firing(["First firing", "402", "404"])) > 12,
      String(light(firing(["First firing", "402", "404"]))),
    );
    is(
      "two marks that both show are two plain dots",
      light(firing(["First firing", "402", "330"])) < 10,
      String(light(firing(["First firing", "402", "330"]))),
    );
  }
  {
    const lime = await wrote("# What is the crust in the kettle?\n\nOne scan gave a chalk peak of 1,730 counts and a gypsum peak of 396 counts."),
      r = ask(lime, {
        kind: "sides",
        title: "The kettle's crust is mostly chalk",
        measure: "Height of each peak, counts",
        across: ["Chalk", "Gypsum"],
        rows: [["Crust", "1,730", "396"]],
        strong: ["Crust"],
      });
    for (const w of [720, 340])
      is(`a number beside the line of nought doesn't take the line away at ${w}`, !!r.g && seen(r, w).up.length > 0, r.cant);
  }

  /* The words for readings past the end of the scale, and the average's own number. */
  {
    const waits = async (last: number[]) => {
        const short = Array.from({ length: 30 }, (_, i) => 2 + ((i * 7) % 11) / 4);
        return ask(
          await withFile(
            "waits.csv",
            [
              ["counter", "minutes"],
              ...short.map((v): (string | number)[] => ["Stamps", v]),
              ...short.map((v): (string | number)[] => ["Parcels", v + 1]),
              ...last.map((v): (string | number)[] => ["Passports", v]),
            ],
            "# Which counter makes people wait?\n\nI timed people at three counters of a post office. Stamps had the shortest typical wait.",
          ),
          {
            kind: "dots",
            title: "Stamps had the shortest typical wait",
            measure: "Wait, minutes: median for each counter",
            strong: ["Stamps"],
            file: { table: "waits.csv", y: ["minutes"], x: "counter", how: "median", rowIs: "wait" },
          },
        );
      },
      over = (r: Got) => {
        const { texts } = seen(r, 340),
          words = texts.find((t) => /off the scale/.test(t.text));
        return {
          words,
          met: words ? texts.filter((t) => t !== words && Math.abs(t.y - words.y) < 10 && t.x1 > words.x0 + 2 && t.x0 < words.x1 - 2) : [],
          above: words ? seen(r, 340).marks.some((q) => Math.abs(q.y - words.y) < 40 && words.y < q.y) : false,
        };
      },
      far = await waits([4, 6, 8, 11, 12, 38, 41]),
      near = await waits([1, 1, 2, 2, 3, 3, 41]);
    is(
      "words for readings off the scale stand clear of the average's number",
      !!far.g && !!over(far).words && !over(far).met.length,
      far.cant || JSON.stringify(over(far)),
    );
    is(
      "and stand over the arrow where that number is far from them",
      !!near.g && over(near).above && !over(near).met.length,
      near.cant || JSON.stringify(over(near)),
    );
  }

  /* Order. */
  const PIT = await wrote(
      "# What lies under the old playground?\n\nI dug one pit. The rubble was 12 cm thick, the clay under it 31 cm and the peat under that 22 cm, so the old surface lay 65 cm down.",
    ),
    BEDS = (oneIs: string) => ({
      kind: "dots" as const,
      title: "The clay was 31 cm thick",
      measure: "Thickness, cm",
      rows: [
        ["Rubble", "12"],
        ["Clay", "31"],
        ["Peat", "22"],
      ] as [string, string][],
      strong: ["Clay"],
      oneIs,
    }),
    down = (r: Got) =>
      seen(r, 720)
        .marks.sort((a, b) => a.y - b.y)
        .map((q) => q.is)
        .join(" ");
  is("layers stand from the top down, as the student has them", down(ask(PIT, BEDS("layer"))) === "Rubble Clay Peat", down(ask(PIT, BEDS("layer"))));
  is("other things stand by size", down(ask(PIT, BEDS("material"))) === "Clay Peat Rubble", down(ask(PIT, BEDS("material"))));
});
