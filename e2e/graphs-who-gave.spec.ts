import { test } from "@playwright/test";
import { Graph } from "../components/graphs/draw/scene";
import { figure } from "../components/graphs/draw/figure";
import { LIST } from "../lib/graphs/forms/all";
import { drawn, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** One list on both sides of a table: who asked whom is a count of what passed between them, and only a table of right and wrong answers is a mix-up. All made up. */
test("who-gave", async () => {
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
