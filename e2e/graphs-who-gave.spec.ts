import { test } from "@playwright/test";
import { Graph } from "../components/graphs/draw/scene";
import { figure } from "../components/graphs/draw/figure";
import { LIST } from "../lib/graphs/forms/all";
import { drawn, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** One list on both sides of a table: who asked whom is a count of what passed between them, and only a table of right and wrong answers is a mix-up. All made up. */
test("one list on both sides of a table", async () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1)),
    grid = LIST.find((f) => f.id === "grid")!;
  /** Each name with `k` others and never with itself; one of them is given more than the rest. */
  const passed = (names: string[], k: number, most: string): [string, string, number][] =>
      names.flatMap((a, i) =>
        Array.from({ length: k }, (_, q) => names[(i + 1 + q * (names.length > 6 ? 2 : 1)) % names.length]!)
          .filter((b, q, l) => b !== a && l.indexOf(b) === q)
          .map((b): [string, string, number] => [a, b, int(1, 5) + (b === most ? 6 : 0)]),
      ),
    /** Right most of the time, with one mistake made more than any other. */
    sorted = (names: string[], a: string, b: string): [string, string, number][] =>
      names.flatMap((x) => names.map((y): [string, string, number] => [x, y, x === y ? int(40, 52) : x === a && y === b ? 19 : int(0, 3)])),
    to = (r: [string, string, number][], b: string) => r.filter((q) => q[1] === b).reduce((s, q) => s + q[2], 0);

  /* ---------------- four that passed something on ---------------- */

  for (const [what, heads, names, most, says, title] of [
    [
      "who asked whom",
      ["Asker", "Asked", "Questions"],
      ["Cai", "Gus", "Meg", "Ola", "Pip", "Rhys", "Tess"],
      "Meg",
      (n: number) => `Meg was asked ${n} times, more than anyone else.`,
      (n: number) => `Meg was asked ${n} times`,
    ],
    [
      "who passed to whom",
      ["Passer", "Receiver", "Passes"],
      ["Keeper", "Back", "Centre", "Wing", "Striker", "Sweeper"],
      "Centre",
      (n: number) => `The centre received ${n} passes.`,
      (n: number) => `The centre received ${n} passes`,
    ],
    [
      "which team rang which",
      ["Caller team", "Team called", "Calls"],
      ["Accounts", "Design", "Legal", "Sales", "Support", "Stores"],
      "Support",
      (n: number) => `Support took ${n} of the calls.`,
      (n: number) => `Support took ${n} of the calls`,
    ],
    [
      "who lent to whom",
      ["lender", "borrower", "n"],
      ["Ash Road", "Bell Lane", "Cole Street", "Dene", "Elm Park", "Ford", "Gale"],
      "Dene",
      (n: number) => `Dene borrowed ${n} books from the other branches.`,
      (n: number) => `Dene borrowed ${n} books`,
    ],
  ] as const) {
    const rows = passed([...names], 4, most),
      n = to(rows, most),
      m = await material("log.csv", [[...heads], ...rows], `# A log\n\nI kept a tally for a month. ${says(n)}\n`),
      o = grid.offers(m.tables[0]! as never, m as never),
      g = drawn("grid", m, { title: title(n), strong: [most], measure: heads[2] });
    is(`${what}: a count for each pair`, o.length === 1 && o[0]!.set?.kind === "count" && !o[0]!.set?.same, JSON.stringify(o));
    is(
      `${what}: nobody was taken for anybody`,
      !/taken for|right/i.test(o.map((q) => q.says).join()) && !!g && !/taken for|diagonal|\bright\b/i.test(seen(g)),
      g ? seen(g) : "",
    );
    if (!g) continue;
    const html = figure(g, [720], { id: "w" }).html,
      G = new Graph(g.recipe, g.data!),
      by = new Map(grid.facts(G).map((v) => [v.key, v.value]));
    is(
      `${what}: ${most} has ${n} at the foot of their own column`,
      by.get(`col:${most}`) === n || [...by.values()].includes(n),
      [...by.keys()].slice(0, 9).join(),
    );
    is(`${what}: the title stands`, g.recipe.title.includes(most) || /centre/i.test(g.recipe.title), g.recipe.title);
    is(`${what}: no empty square is picked out`, !/>0<\/text>/.test(html), "");
    keeps(what, g, {});
  }

  /* ---------------- four that are right or wrong ---------------- */

  const BIRDS = ["Wren", "Robin", "Dunnock", "Finch", "Tit"],
    DIGITS = ["0", "1", "2", "3", "4", "5"];
  for (const [what, heads, names, a, b, words] of [
    ["birds heard", ["Bird played", "Bird answered", "Count"], BIRDS, "Dunnock", "Wren", "People heard a song and named the bird."],
    ["digits read", ["Shown", "Read as", "Count"], DIGITS, "4", "1", "My program was shown handwriting. A 4 was read as a 1 more than any other."],
    [
      "the class a model gave",
      ["actual", "predicted", "n"],
      ["Oak", "Ash", "Beech", "Elm"],
      "Ash",
      "Elm",
      "Ash was mistaken for elm more than for any other.",
    ],
    [
      "faces",
      ["Emotion shown", "Emotion chosen", "Answers"],
      ["Anger", "Fear", "Joy", "Sadness", "Surprise"],
      "Fear",
      "Surprise",
      "Fear was taken for surprise more than for any other.",
    ],
  ] as const) {
    const rows = sorted([...names], a, b),
      all = rows.filter((q) => q[0] === a).reduce((s, q) => s + q[2], 0),
      pc = Math.round((100 * 19) / all),
      m = await material("answers.csv", [[...heads], ...rows], `# Which are mixed up\n\n${words} It happened ${pc}% of the time.\n`),
      o = grid.offers(m.tables[0]! as never, m as never),
      g = drawn("grid", m, {
        title: `${/^\d/.test(a) ? "A " : ""}${a} was taken for ${/^\d/.test(b) ? "a " : ""}${b} ${pc}% of the time`,
        strong: [a],
        measure: "Answers",
      });
    is(
      `${what}: a mix-up, and the count in the file is what is counted`,
      o.length === 1 && o[0]!.set?.same === true && o[0]!.set?.kind === "count" && !!o[0]!.parts.v,
      JSON.stringify(o),
    );
    if (!g) {
      is(`${what} is drawn`, false);
      continue;
    }
    is(`${what}: every answer is a dot`, new RegExp(`\\b${rows.reduce((s, q) => s + q[2], 0)}\\b`).test(seen(g)), seen(g).slice(0, 200));
    is(
      `${what}: ${pc}% stands in one square and no other is picked out`,
      (
        figure(g, [720], { id: "w" })
          .html.match(/data-layer="finding"[\s\S]*?<\/g>/)?.[0]
          .match(/%<\/text>/g) ?? []
      ).length <= 1 && seen(g).includes(`${pc}%`),
      seen(g).slice(0, 300),
    );
  }

  /* ---------------- the same names twice, a row where they are the same, and nobody taken for anybody ---------------- */

  const WAYS = ["Car", "Bus", "Bike", "Walk"];
  for (const [what, heads, words] of [
    [
      "before and after",
      ["Before", "After"],
      "I asked staff how they got to work before and after the new tram. Many who had driven moved to the bus.",
    ],
    [
      "two years",
      ["Travel 2019", "Travel 2024"],
      "The same people were asked in 2019 and again in 2024. Many who had driven went by bus five years later.",
    ],
    ["two coders", ["Coder A", "Coder B"], "Two of us coded each interview for how the person travelled, car or bus, and agreed on most."],
    ["parents and children", ["Parent travelled by", "Child travels by"], "Children mostly travel as their parents did, by car or by bus."],
    [
      "two choices",
      ["Chosen in year 2", "Chosen in year 3"],
      "What a person chose in year 2 predicted what they chose in year 3. The question about cost was confusing.",
    ],
  ] as const) {
    const each = WAYS.flatMap((a, i) => WAYS.map((b, j): [string, string, number] => [a, b, i === j ? 9 : ((i * 3 + j) % 4) + 1])),
      many = each.flatMap(([a, b, n]) => Array.from({ length: n }, (): [string, string] => [a, b]));
    for (const [how, rows, cols] of [
      ["a line for each person", many, [...heads]],
      ["a line for each pair", each, [...heads, "People"]],
    ] as const) {
      const m = await material("ways.csv", [[...cols], ...rows.map((r) => [...r])], `# How people travel\n\n${words}\n`),
        o = grid.offers(m.tables[0]! as never, m as never);
      is(
        `${what}, ${how}: no mix-up`,
        o.every((q) => !q.set?.same && !/taken for/.test(q.says)),
        JSON.stringify(o),
      );
      const g = o.length ? drawn("grid", m, { title: "Many who had driven went by bus", strong: ["Car", "Bus"], measure: "People" }) : null;
      is(`${what}, ${how}: nothing on the picture says who was right`, !g || !/taken for|diagonal|\bright\b/i.test(seen(g)), g ? seen(g) : "");
    }
  }

  /* ---------------- answers to a survey, all with one list ---------------- */
  {
    const SAID = ["Never", "Rarely", "Sometimes", "Often"],
      m = await material(
        "sleep.csv",
        [
          ["ID", "Tired", "Late", "Naps"],
          ...Array.from({ length: 60 }, (_, i) => [`S${i + 1}`, SAID[i % 4]!, SAID[(i * 3 + 1) % 4]!, SAID[(i * 5 + 2) % 4]!]),
        ],
        "# Sleep\n\nSixty students said how often they were tired, went to bed late and took naps, from never to often.\n",
      ),
      o = grid.offers(m.tables[0]! as never, m as never);
    is("two questions of one survey aren't crossed with each other", !o.length, JSON.stringify(o));
    const codes = await material(
        "codes.csv",
        [
          ["ID", "Q1 gender", "Q2", "Q3"],
          ...Array.from({ length: 60 }, (_, i) => [`S${i + 1}`, 1 + (i % 4), 1 + ((i * 3) % 4), 1 + ((i * 5 + 2) % 4)]),
        ],
        "# Codes\n\nAnswers are coded 1 to 4. Two answers to Q2 were mixed up when they were typed in. Q2 predicted Q3.\n",
      ),
      c = grid.offers(codes.tables[0]! as never, codes as never);
    is(
      "codes for answers are never one digit taken for another",
      c.every((q) => !q.set?.same),
      JSON.stringify(c),
    );
  }

  /* ---------------- two people read each row and then settled it ---------------- */
  {
    const R = ["expert", "user", "host"],
      K = ["phone", "food", "car", "bank"],
      m = await material(
        "coding.csv",
        [
          ["ad", "role_A", "role_B", "role_agreed", "product"],
          ...Array.from({ length: 72 }, (_, i) => [`ad${i + 1}`, R[i % 3]!, R[(i % 7 ? i : i + 1) % 3]!, R[i % 3]!, K[(i * 5 + (i % 3)) % 4]!]),
        ],
        "# Voices in adverts\n\nTwo of us coded each advert and then agreed. Food adverts used a host, and bank adverts an expert.\n",
      ),
      o = grid.offers(m.tables[0]! as never, m as never);
    is(
      "what the two agreed is counted, and neither one's own reading",
      o.length > 0 && o.every((q) => ![q.parts.name, q.parts.across].some((c) => c === "role_A" || c === "role_B") && !q.set?.same),
      JSON.stringify(o),
    );
  }

  /* ---------------- a whole number for each pair that is no count ---------------- */
  {
    const m = await material(
        "marks.csv",
        [
          ["School", "Subject", "Mark"],
          ...["Ash", "Beck", "Cove", "Dale", "Elm", "Firth"].flatMap((a, i) =>
            ["Maths", "Art", "Latin", "Music", "French"].map((b, j) => [a, b, 50 + ((i * 7 + j * 11) % 30)]),
          ),
        ],
        "# Marks\n\nAsh did best in Maths and Beck in Art. Each number is the average mark of one school in one subject.\n",
      ),
      o = grid.offers(m.tables[0]! as never, m as never);
    is(
      "an average mark is never drawn as so many dots",
      o.every((q) => q.set?.kind !== "count"),
      JSON.stringify(o),
    );
  }

  /* ---------------- one line for each answer, as before ---------------- */
  {
    const rows = sorted(BIRDS, "Dunnock", "Wren").flatMap(([x, y, n]) => Array.from({ length: Math.round(n / 4) }, (): [string, string] => [x, y])),
      m = await material(
        "each.csv",
        [["Bird played", "Bird answered"], ...rows],
        "# Songs\n\nEach row is one answer. Dunnock was taken for wren more than for any other.\n",
      ),
      o = grid.offers(m.tables[0]! as never, m as never);
    is(
      "a line for each answer is still counted by its lines",
      o[0]?.set?.shape === "pair" && o[0]?.set?.same === true && !o[0]?.parts.v,
      JSON.stringify(o),
    );
  }
});
