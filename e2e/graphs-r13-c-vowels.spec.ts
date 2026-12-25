import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { formOf, read } from "../lib/graphs/forms/all";
import { markIs, onlyNames } from "../lib/graphs/forms/one-mark";
import { dice, hold, type Case, type Miss, type Rows } from "./fixtures/graphs/cases/r13-c-kit";
import { drawn, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** The vowels of two sets of speakers side by side, and what one mark is. */
test("the vowels of two sets of speakers side by side, and what one mark is", async () => {
  const d = dice(61),
    AT: Record<string, [number, number]> = {
      sheep: [300, 2300],
      ship: [420, 2000],
      bed: [560, 1850],
      cot: [650, 1050],
      caught: [480, 850],
      goose: [330, 1100],
      nurse: [520, 1500],
    };
  /** `each` tokens of every word from every speaker; `shift` moves a word in one of the sets. */
  function said(
    sets: [string, number][],
    each: number,
    shift: (set: string, word: string) => [number, number],
    put: (who: string, set: string, word: string, f1: number, f2: number) => (string | number)[],
  ): Rows {
    return sets.flatMap(([set, people]) =>
      Array.from({ length: people }, (_, p) => {
        const k = d.n(1, 0.04);
        return Object.entries(AT).flatMap(([w, [a, b]]) =>
          Array.from({ length: each }, () => {
            const [u, v] = shift(set, w);
            return put(
              `${set.slice(0, 1).toUpperCase()}${p + 1}`,
              set,
              w,
              Math.round((a + u + d.n(0, 22)) * k),
              Math.round((b + v + d.n(0, 55)) * k),
            );
          }),
        );
      }).flat(),
    );
  }
  const merged =
    (s: string) =>
    (set: string, w: string): [number, number] =>
      set === s && w === "caught" ? [AT.cot![0] - AT.caught![0], AT.cot![1] - AT.caught![1]] : [0, 0];
  const C: Case[] = [
    {
      name: "north and south",
      file: "words.csv",
      rows: [
        ["speaker", "region", "word", "F1_Hz", "F2_Hz"],
        ...said(
          [
            ["north", 5],
            ["south", 6],
          ],
          3,
          merged("north"),
          (p, s, w, a, b) => [p, s, w, a, b],
        ),
      ],
      report:
        "# Do people in the north say cot and caught alike?\n\nEleven speakers read a list of seven words three times, 231 tokens in all. The north speakers said cot and caught the same. The south kept cot and caught apart.",
      told: { title: "The north said cot and caught alike; the south did not", measure: "F1 and F2, Hz", rowIs: "speaker", rowsAre: "speakers" },
      says: ["North", "South", "231 tokens", "Hz apart"],
      false: ["The south said cot and caught alike; the north did not"],
    },
    {
      name: "learners and native speakers",
      file: "learners.csv",
      rows: [
        ["participant", "group", "word", "F1", "F2"],
        ...said(
          [
            ["learners", 6],
            ["natives", 6],
          ],
          2,
          (s, w) => (s === "learners" && w === "ship" ? [-105, 260] : [0, 0]),
          (p, s, w, a, b) => [p, s, w, a, b],
        ),
      ],
      report:
        "# Do learners of English mix up ship and sheep?\n\nSix learners and six natives each read seven words twice. For learners the vowels in ship and sheep nearly overlapped. Natives kept them well apart.",
      told: { title: "Learners said ship and sheep almost the same", measure: "F1 and F2, Hz", rowIs: "participant", rowsAre: "participants" },
      says: ["Learners", "Natives", "ship", "sheep"],
      false: ["Natives said ship and sheep almost the same"],
    },
    {
      name: "two decades on tape",
      file: "tapes.csv",
      rows: [
        ["speaker", "decade", "vowel", "F1_Hz", "F2_Hz"],
        ...said(
          [
            ["1960s", 4],
            ["2010s", 5],
          ],
          3,
          (s, w) => (s === "2010s" && w === "goose" ? [0, 700] : [0, 0]),
          (p, s, w, a, b) => [`${p}${s}`, s, w, a, b],
        ),
      ],
      report:
        "# Has one vowel moved?\n\nI measured recordings from the 1960s and the 2010s. In the 1960s goose stood far from nurse at the back of the mouth. By the 2010s goose had moved forward.",
      told: { title: "The goose vowel had moved forward by the 2010s", measure: "F1 and F2, Hz", rowIs: "recording", rowsAre: "recordings" },
      says: ["1960s", "2010s", "goose"],
      false: [],
    },
    {
      name: "two schools, with a code for each",
      file: "schools.csv",
      rows: [
        ["child", "school", "word", "set", "F1_Hz", "F2_Hz"],
        ...said(
          [
            ["P", 5],
            ["Q", 5],
          ],
          3,
          (s, w) => (s === "Q" && w === "nurse" ? [40, 340] : [0, 0]),
          (p, s, w, a, b) => [p, s, w, w.toUpperCase().slice(0, 4), a, b],
        ),
      ],
      report:
        "# Do children at two schools speak alike?\n\nTen children, five from school P and five from school Q, read seven words three times. At school Q nurse stood close to bed. At school P nurse and bed were far apart.",
      told: { title: "School Q said nurse close to bed; school P did not", measure: "F1 and F2, Hz", rowIs: "child", rowsAre: "children" },
      says: ["School P", "School Q", "nurse", "bed"],
      false: ["School P said nurse like bed; school Q did not"],
    },
  ];
  const one = said(
      [["north", 6]],
      4,
      () => [0, 0],
      (p, _, w, a, b) => [p, w, a, b],
    ),
    N: Miss[] = [
      {
        name: "one set of speakers",
        file: "one.csv",
        rows: [["speaker", "word", "F1_Hz", "F2_Hz"], ...one],
        report: "# My town's vowels\n\nSix speakers read seven words four times, 168 tokens in all.",
      },
      {
        name: "the heights of two generations of peas",
        file: "peas.csv",
        rows: [
          ["plant", "cross", "plot", "F1", "F2"],
          ...Array.from({ length: 60 }, (_, i) => [i + 1, ["tall", "short", "mixed"][i % 3]!, ["east", "west"][i % 2]!, 90 + i, 80 + (i % 20)]).map(
            (r) => r.slice(0, 3).concat([""], r.slice(4)),
          ),
        ],
        report: "# Tall and short peas\n\nI measured the F2 plants of three crosses.",
      },
      {
        name: "three towns",
        file: "three.csv",
        rows: [
          ["speaker", "town", "word", "F1_Hz", "F2_Hz"],
          ...said(
            [
              ["Ely", 3],
              ["Hull", 3],
              ["Leeds", 3],
            ],
            3,
            () => [0, 0],
            (p, s, w, a, b) => [p, s, w, a, b],
          ),
        ],
        report: "# Three towns\n\nPeople from Ely, Hull and Leeds read the same words.",
      },
      {
        name: "a score for a model that sorts pictures",
        file: "scores.csv",
        rows: [
          ["model", "data", "class", "F1", "accuracy"],
          ...Array.from({ length: 48 }, (_, i) => [
            `m${i % 4}`,
            i % 2 ? "old" : "new",
            ["cat", "dog", "bird"][i % 3]!,
            (0.6 + d.u() * 0.3).toFixed(3),
            (0.7 + d.u() * 0.2).toFixed(3),
          ]),
        ],
        report: "# Which model sorts best?\n\nI trained four models on old and new pictures of a cat, a dog and a bird.",
      },
    ];
  for (const c of C) c.spare = ["words"]; // The quiet vowels' names stand on their own dots, as a list's names stand by its rows; the kit counts all the others.
  const G = await hold("vowels", C, N);
  {
    const g = G.get("north and south")!,
      V = formOf("vowels")!.facts(read(g)),
      gap = (k: string) => V.find((f) => f.key === `gap:${k}`)!.value,
      q = layout(g, 720).hits,
      col = (n: string) => g.data!.cols.find((c) => c.name === n)!.v as number[],
      A = col("set")
        .map((s, i) => ({ s, i }))
        .filter((r) => !r.s),
      by = (n: string) => [...A].sort((a, b) => col(n)[a.i]! - col(n)[b.i]!);
    is("the pair stand close in one set and far apart in the other", gap("north") < 60 && gap("south") > 180, `${gap("north")} and ${gap("south")}`);
    is("both scales run backwards", q.x[by("f2")[0]!.i]! > q.x[by("f2").at(-1)!.i]! && q.y[by("f1")[0]!.i]! < q.y[by("f1").at(-1)!.i]!);
  }

  /* what one mark is */
  const T = async (rows: Rows, text: string) => (await material("t.csv", rows, text)).tables[0]!;
  {
    const text = "Six speakers read seven words four times, 168 tokens in all.",
      t = await T([["speaker", "word", "F1_Hz", "F2_Hz"], ...one], text),
      g = drawn("placed", await material("t.csv", [["speaker", "word", "F1_Hz", "F2_Hz"], ...one], `# Six people's vowels\n\n${text}`), {
        title: "Sheep and ship stood well apart",
        rowIs: "speaker",
        rowsAre: "speakers",
      });
    is("168 rows of six speakers aren't a speaker each", markIs(t, text, "speaker", "speakers")?.row === "token");
    is("and the picture says so", !!g && /tokens?\b/.test(seen(g)) && !/dot for each speaker/i.test(seen(g)), g ? seen(g).slice(0, 200) : "");
    const wide: Rows = [["bird", "wing_mm"], ...Array.from({ length: 20 }, (_, i) => [`b${i}`, 100 + i])];
    is("a row for each bird is a bird", markIs(await T(wide, "Twenty birds."), "Twenty birds.", "bird", "birds")?.row === "bird");
    const slip: Rows = [["bird", "wing_mm"], ...Array.from({ length: 20 }, (_, i) => [`b${i === 7 ? 6 : i}`, 100 + i])];
    is("one bird entered twice is still a bird a row", markIs(await T(slip, "Twenty birds."), "Twenty birds.", "bird")?.row === "bird");
    const rings: Rows = [["tree", "ring", "width_mm"], ...Array.from({ length: 60 }, (_, i) => [`t${i % 4}`, i, 1 + (i % 7) / 10])];
    is(
      "sixty rings of four trees are rings",
      markIs(await T(rings, "I measured 60 rings from four trees."), "I measured 60 rings from four trees.", "tree", "trees")?.row === "ring",
    );
    is("and with no word for them they are readings", markIs(await T(rings, "Four trees."), "Four trees.", "tree", "trees")?.row === "reading");
    is("a word no column has is taken as it is said", markIs(await T(rings, "Four trees."), "Four trees.", "sample", "samples")?.row === "sample");
  }
  /* a number that only names something is no size */
  {
    const R: Rows = [
        ["fixture", "bib", "year_of_birth", "visit", "goals", "tide", "eggs", "age", "band_no"],
        ...Array.from({ length: 24 }, (_, i) => [
          1 + Math.floor(i / 5),
          1 + ((i * 7) % 19),
          1990 + ((i * 5) % 14),
          1 + Math.floor(i / 6),
          i % 4,
          3 + ((i * 11) % 9),
          1 + ((i * 5) % 6),
          20 + ((i * 3) % 17),
          4000 + i,
        ]),
      ],
      t = await T(R, "Notes."),
      c = (n: string) => onlyNames(t, t.cols.find((q) => q.name === n)!);
    for (const n of ["fixture", "year_of_birth", "visit", "band_no"]) is(`${n} only names something`, c(n));
    for (const n of ["goals", "tide", "eggs", "age"]) is(`${n} is an amount`, !c(n));
  }
});
