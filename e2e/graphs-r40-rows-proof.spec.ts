import { test } from "@playwright/test";
import { is } from "./graphs";
import { ask, type Out, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40, numbers of the wrong rows: where the plan counts every row, the write-up has other numbers, and leaving out one value of one column gives them all, those
 * rows are left out as the person left them out. Every project here is made up.
 */
test("round 40, numbers of the wrong rows", async () => {
  const notes = (o: Out): string => o.g?.recipe.notes?.join(" ") ?? "",
    file = (o: Partial<Record<string, unknown>>) =>
      ({
        table: "T1",
        y: [],
        over: "",
        times: "",
        x: "",
        by: "",
        how: "count",
        values: [],
        step: "",
        called: [],
        leaveOut: [],
        rowIs: "",
        ...o,
      }) as never;

  /* Broken boxes that nobody counted. */
  {
    const row = (n: number, side: string, bird: string, remark = "") => Array.from({ length: n }, () => [side, bird, remark]),
      boxes = [
        ...row(31, "wood edge", "yes"),
        ...row(23, "wood edge", "no"),
        ...row(6, "wood edge", "no", "fell down"),
        ...row(9, "open field", "yes"),
        ...row(38, "open field", "no"),
        ...row(7, "open field", "no", "fell down"),
      ].map((r, i) => [i + 1, ...r]),
      rows = [["box", "place", "bird", "remark"], ...boxes],
      text =
        "I looked into 101 nest boxes in June. Those that fell down were not counted. Birds had used 57% of the boxes at the wood edge and 19% of those in the open field.",
      p = {
        kind: "shares" as const,
        title: "More boxes were used at the wood edge than in the open field",
        measure: "Boxes with a bird in them",
        file: file({ y: ["bird"], by: "place", how: "share", values: ["yes"] }),
      },
      good = ask(await withFile("boxes.csv", rows, text), p);
    is(
      "the boxes that fell down are left out",
      good.v.join() === "31,9" && good.told[0] !== null && good.words.includes("57%") && good.words.includes("19%"),
      good.cant || good.words,
    );
    is(
      "and the note says so",
      /Left out: 13 rows where remark is .fell down.\. That gives the write-up.s own numbers\./.test(notes(good)),
      notes(good),
    );
    const silent = ask(
      await withFile(
        "boxes.csv",
        rows,
        "I looked into the nest boxes in June. Birds had used 57% of the boxes at the wood edge and 19% of those in the open field.",
      ),
      p,
    );
    is(
      "two numbers of two figures are too few where the write-up says nothing",
      !!silent.g && !/Left out/.test(notes(silent)),
      silent.cant || notes(silent),
    );
    const every = ask(
      await withFile(
        "boxes.csv",
        rows,
        "I looked into 114 nest boxes in June. Birds had used 52% of the boxes at the wood edge and 17% of those in the open field.",
      ),
      p,
    );
    is("they stay where the write-up counts them", every.words.includes("52%") && !/Left out/.test(notes(every)), every.cant || every.words);
    const none = ask(
      await withFile(
        "boxes.csv",
        rows,
        "I looked into the nest boxes in June. Birds had used 61% of the boxes at the wood edge and 22% of those in the open field.",
      ),
      p,
    );
    is("nothing is left out where nothing gives the numbers", none.words.includes("52%") && !/Left out/.test(notes(none)), none.cant || none.words);
    const half = ask(
      await withFile(
        "boxes.csv",
        rows,
        "I looked into the nest boxes in June. Birds had used 57% of the boxes at the wood edge and 22% of those in the open field.",
      ),
      p,
    );
    is("nor where only one of the two comes right", half.words.includes("52%") && !/Left out/.test(notes(half)), half.cant || half.words);
    // Another 13 rows that would do the same.
    const twice = rows.map((r, i) => [
        ...r,
        i === 0
          ? "seen by"
          : boxes[i - 1]![2] === "no" && boxes[i - 1]![3] === "" && (i <= 37 || (i > 74 && i <= 81))
            ? "Ann"
            : ["Ben", "Cat"][i % 2]!,
      ]),
      two = ask(await withFile("boxes.csv", twice, text), p);
    is("nor where two ways give them", two.words.includes("52%") && !/Left out/.test(notes(two)), two.cant || notes(two));
  }

  /* Counts, with the total that the write-up gives. */
  {
    const row = (n: number, what: string, note = "") => Array.from({ length: n }, () => [what, note]),
      rows = [
        ["item", "note"],
        ...row(84, "umbrella"),
        ...row(6, "umbrella", "same one again"),
        ...row(52, "glove"),
        ...row(4, "glove", "same one again"),
        ...row(33, "bottle"),
        ...row(17, "phone"),
        ...row(2, "phone", "same one again"),
        ...row(9, "book"),
      ],
      p = { kind: "dots" as const, title: "Umbrellas were lost most often", measure: "Things handed in", file: file({ x: "item" }) },
      good = ask(
        await withFile("lost.csv", rows, "The lost property office took in 195 things. There were 84 umbrellas, 52 gloves and 33 bottles."),
        p,
      );
    is(
      "counts and their total come right together",
      [84, 52, 33, 17, 9].every((q) => good.v.includes(q)),
      good.cant || good.v.join(),
    );
    const one = ask(await withFile("lost.csv", rows, "The lost property office took in many things. There were 84 umbrellas, the most of all."), p);
    is("one number alone is no proof", one.v.includes(90), one.cant || one.v.join());
    const said = ask(
      await withFile(
        "lost.csv",
        rows,
        "The lost property office took in many things. There were 84 umbrellas, the most of all. The same one again was not counted.",
      ),
      p,
    );
    is("but it is with the write-up's own word for it", said.v.includes(84), said.cant || said.v.join());
  }

  /* The rows with nothing in a column. */
  {
    const seeds = [
        ["Moss", 41, 9],
        ["Sand", 27, 14],
        ["Peat", 63, 6],
      ].flatMap(([soil, up, blank]) => [
        ...Array.from({ length: up as number }, (_, i) => [soil!, i % 3 ? "Ann" : "Ben"]),
        ...Array.from({ length: blank as number }, () => [soil!, ""]),
      ]),
      p = { kind: "dots" as const, title: "Most seeds came up in peat", measure: "Seeds that came up", file: file({ x: "soil" }) },
      good = ask(
        await withFile(
          "seeds.csv",
          [["soil", "checked by"], ...seeds],
          "I sowed seeds in three soils and 131 were checked. In peat 63 came up, in moss 41 and in sand 27. The 29 that nobody checked were left out.",
        ),
        p,
      );
    is(
      "rows with nothing in one column",
      [63, 41, 27].every((q) => good.v.includes(q)) && /29 rows with nothing under/.test(notes(good)),
      good.cant || notes(good) || good.v.join(),
    );
  }

  /* Averages. */
  {
    const rows = [
        ["plot", "yield", "check"],
        ...[
          ["clover", 5.2],
          ["clover", 5.6],
          ["clover", 4.9],
          ["clover", 1.1, "slugs"],
          ["bare", 3.1],
          ["bare", 3.4],
          ["bare", 2.8],
          ["bare", 0.4, "slugs"],
        ].map(([a, b, c]) => [a!, b!, c ?? ""]),
      ],
      p = {
        kind: "dots" as const,
        title: "Clover plots gave more beans",
        measure: "Average beans, kg",
        file: file({ y: ["yield"], by: "plot", how: "average" }),
      },
      good = ask(
        await withFile(
          "beans.csv",
          rows,
          "I grew beans on eight plots. The clover plots gave 5.23 kg on average and the bare plots 3.10 kg. Slugs ate two of the plots.",
        ),
        p,
      );
    is("an average without the two plots that slugs ate", !good.v.includes(1.1) && good.g?.data?.rows === 6, good.cant || good.v.join());
    const kept = ask(
      await withFile(
        "beans.csv",
        rows,
        "I grew beans on eight plots. The clover plots gave 4.20 kg on average and the bare plots 2.43 kg. Slugs ate two of the plots.",
      ),
      p,
    );
    is("and with them where the write-up has them in", kept.g?.data?.rows === 8, kept.cant || kept.v.join());
  }
});
