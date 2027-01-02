import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** Things that can be in several sets at once: counted into the one combination each is in. */
test("things that can be in several sets at once", async () => {
  type Row = (string | number)[];
  /** Rows that are yes in the sets of each key as many times as it says: { "110": 12 }. */
  const spreadOf = (C: Record<string, number>, name: (i: number) => string, yes = "yes", no = "no"): Row[] => {
    const keys = Object.entries(C).flatMap(([k, n]) => Array.from({ length: n }, () => k)),
      N = keys.length;
    return keys.map((_, i) => keys[(i * 7919) % N]!).map((k, i) => [name(i), ...[...k].map((c) => (c === "1" ? yes : no))]);
  };
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const CASES = [
    {
      name: "clubs",
      rows: [
        ["Member", "Gym", "Pool", "Classes"],
        ...spreadOf({ "100": 61, "010": 22, "001": 34, "110": 19, "101": 27, "011": 8, "111": 13, "000": 5 }, (i) => `M${i + 1}`),
      ],
      text: "# What members use\n\nOf 189 members, 120 used the gym and 62 the pool. Only 13 used all three services, and 61 used the gym and nothing else. Most were loyal to at least one.",
      title: "Few members used all three services",
      lie: "Most members used all three services",
      dark: 13,
    },
    {
      name: "apps",
      rows: [
        ["Person", "Photo app", "Chat app", "Video app", "News app"],
        ...spreadOf(
          { "1000": 9, "0100": 31, "0010": 14, "0001": 7, "1100": 26, "0110": 29, "1110": 41, "0111": 12, "1111": 23, "0011": 6 },
          (i) => `P${i + 1}`,
          "1",
          "0",
        ),
      ],
      text: "# Phones in one year group\n\nI asked 198 pupils which of four apps they had opened that day. 41 had opened photo, chat and video but not news, and 23 had opened all four apps. The commonest overlap was chat with video. 31 opened the chat app alone.",
      title: "Most pupils opened more than one app that day",
      lie: "Few pupils opened more than one app that day",
      dark: 137,
    },
    {
      name: "ponds",
      rows: [
        ["Species", "North pond", "Mill pond", "Lower pond"],
        ...spreadOf({ "100": 18, "010": 12, "001": 25, "110": 9, "011": 7, "111": 31 }, (i) => `Sp ${i + 1}`, "x", ""),
      ],
      text: "# Beetles in three ponds\n\nOf the 102 species, 31 were common to all three ponds and 55 were found in only one. The lower pond had 25 found nowhere else.",
      title: "31 of the 102 species lived in all three ponds",
      lie: "Most of the species lived in all three ponds",
      dark: 31,
    },
  ];
  for (const c of CASES) {
    is(`${c.name}: the made-up rows are spread`, gcd(7919, c.rows.length - 1) === 1);
    const m = await material(`${c.name}.csv`, c.rows as Row[], c.text),
      offers = m.tables.flatMap((t) => formOf("sets")!.offers(t, m));
    is(`${c.name}: is offered`, offers.length === 1, JSON.stringify(offers));
    const g = drawn("sets", m, { title: c.title, strong: [] });
    const all3 =
      g?.data?.cols
        .find((q) => q.name === "s1")!
        .v!.findIndex((v, i) => g.data!.cols.filter((q) => /^s\d/.test(q.name)).every((q) => q.v![i] === 1)) ?? 0;
    keeps(c.name, g, /\d/.test(c.title) ? { edit: { part: "s1", row: all3, to: 0 } } : { spare: ["edit"] }); // one cell of hundreds makes no "few" into "most"
    is(`${c.name}: the student's title stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
    const lie = drawn("sets", m, { title: c.lie, strong: [] });
    is(`${c.name}: a title that says the opposite gives way`, lie?.recipe.origin === "code", lie ? fill(lie.recipe.title, lie.recipe) : "");
  }

  /* an effect and a p value under each of several conditions, and the write-up's own rule */
  const heat: Row[] = [["protein", "heat_log2FC", "heat_padj", "cold_log2FC", "cold_padj", "drought_log2FC", "drought_padj"]],
    want: [string, number][] = [
      ["111", 24],
      ["110", 11],
      ["101", 17],
      ["011", 9],
      ["100", 52],
      ["010", 38],
      ["001", 44],
      ["000", 405],
    ],
    pat = want.flatMap(([k, n]) => Array.from({ length: n }, () => k));
  pat.forEach((_, i) => {
    const k = pat[(i * 7) % pat.length]!;
    heat.push([
      `pr${i}`,
      ...[...k].flatMap((c, j) =>
        c === "1"
          ? [((i + j) % 2 ? 1 : -1) * (1.1 + ((i * 13) % 20) / 10), 0.0004 * (1 + (i % 9))]
          : (i + j) % 5
            ? [0.3 - ((i * 3) % 7) / 10, 0.4 + (i % 5) / 10]
            : [0.6, 0.01],
      ),
    ]);
  });
  {
    const text =
        "# Which proteins answer to stress\n\nI called a protein changed if its adjusted p was below 0.05 and its |log2FC| was 1 or more. 104 changed with heat, 82 with cold and 94 with drought. 24 changed under all three stresses, and 52 with heat alone.",
      m = await material("proteins.csv", heat, text),
      g = drawn("sets", m, { title: "Only a small part of the proteins changed under all three stresses", strong: [] });
    keeps("proteins", g, { spare: ["edit"] });
    is(
      "proteins: the rule of the write-up gives its own counts",
      !!g &&
        formOf("sets")!
          .count((await import("../lib/graphs/forms/all")).read(g), false)
          .startsWith("195 proteins"),
      g && fill(g.recipe.title, g.recipe),
    );
    is("proteins: the student's title stands", g?.recipe.origin !== "code", g?.recipe.misses?.join("; "));
    const other = await material("proteins.csv", heat, text.replace(/104|82|94|24|52/g, "61"));
    is("proteins: with counts the rule doesn't give, there is no such offer", !other.tables.some((t) => formOf("sets")!.offers(t, other).length));
  }

  const NOT: [string, Row[], string][] = [
    [
      "three answers with no word of who gave more than one",
      CASES[0]!.rows as Row[],
      "# Members\n\n120 used the gym, 62 the pool and 82 the classes, of 189 in all.",
    ],
    ["two sets", (CASES[0]!.rows as Row[]).map((r) => r.slice(0, 3)), "# Members\n\n120 used the gym and 62 used the pool. 32 used both."],
    [
      "counts that aren't the file's",
      CASES[0]!.rows as Row[],
      "# Members\n\nAcross the whole country 4000 used the gym, 3100 the pool, and 900 used all three services.",
    ],
    [
      "answers on a scale",
      [
        ["Pupil", "Maths", "Art", "Music"],
        ...Array.from({ length: 60 }, (_, i) => [`P${i}`, 1 + (i % 5), 1 + ((i * 3) % 5), 1 + ((i * 7) % 5)] as Row),
      ],
      "# Subjects\n\nPupils scored how much they liked each. 12 gave all three the same score, and 24 shared a favourite.",
    ],
  ];
  for (const [name, rows, text] of NOT) {
    const m = await material("notes.csv", rows, text);
    is(`${name}: no such offer`, !m.tables.some((t) => formOf("sets")!.offers(t, m).length));
  }
  /* every combination alike says nothing */
  {
    const m = await material(
        "same.csv",
        [
          ["Shop", "Bread", "Milk", "Eggs"],
          ...spreadOf({ "100": 20, "010": 20, "001": 20, "110": 20, "101": 20, "011": 20, "111": 20 }, (i) => `S${i}`),
        ] as Row[],
        "# Shops\n\n80 shops sold bread and 20 sold all three goods. 20 sold only one.",
      ),
      g = drawn("sets", m, { title: "Few shops sold all three goods", strong: [] });
    is("seven rows that are all equal are no picture", !g);
  }
});
