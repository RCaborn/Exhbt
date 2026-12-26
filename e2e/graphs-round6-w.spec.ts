import { test } from "@playwright/test";
import { is as check } from "./graphs";
import { askAgain, graphOf, lookAt, planOf } from "../lib/graphs/graph5";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { sureOf } from "../lib/graphs/headline";
import { claimsGap } from "../lib/graphs/sure";

/**
 * Doubts, in words: which words say that a gap could be chance, whose gap they are about, and what the title, the line
 * about the test and the person then get. Every line and every project here is made up.
 */
test("doubts, in words", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
      check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 700)),
    MAYBE = ", maybe by chance";
  /** What a title and a line about the test come to: "doubted", "asked", or "left". */
  const T = "Bread rose higher with warm water",
    at = (tested: string, title = T, p: Record<string, unknown> = {}): string => {
      const q = (sureOf as (t: string, l: string, m?: number, p?: unknown) => ReturnType<typeof sureOf>)(title, tested, 16, p);
      return !q ? "left" : q.asks ? "asked" : q.title;
    };

  /* ================ 1 and 3: the words for a doubt, and their opposites ================ */
  for (const s of [
    "not significant, so it may be chance",
    "not statistically significant and could be luck",
    "the t test didn't rule out chance",
    "the rise isn't big enough to rule out chance",
    "we can't rule out luck",
    "chance can't be ruled out",
    "chance was not ruled out",
    "the gap was too small to rule out chance",
    "within the margin of error",
    "the gap is smaller than the margin of error",
    "the error bars overlap",
    "error bars for the two loaves overlap",
    "overlapping confidence intervals",
    "the result was inconclusive",
    "no more than you'd expect by chance",
    "no bigger than chance would give",
    "about what you would get by luck",
    "p = 0.31",
    "p=.4",
    "p-value of 0.12",
    "p > 0.05",
    "it did not reach significance",
    "no statistically significant difference",
    "a non-significant gap",
    "could be random",
    "might just be noise",
    "it may be natural variation",
    "too few to be sure",
    "too few to tell if it is real",
    "we can't say it isn't chance",
    "we can't tell if it was luck",
    "the gap could be chance",
    "not significant at 5%",
    "no clear gap",
    "the difference was not large enough to be significant",
    "almost significant",
    "chance could explain it",
    "hard to say if it was chance",
    "nothing significant",
    "no evidence of a difference",
  ])
    is(`1, 3: a doubt: "${s}"`, at(`12 loaves; ${s}`) === `${T}${MAYBE}`, at(`12 loaves; ${s}`));
  for (const s of [
    "chance can't explain it",
    "it's probably not chance",
    "it might not be chance",
    "unlikely to be chance",
    "very unlikely to be just luck",
    "error bars don't overlap",
    "the error bars did not overlap",
    "the error bars hardly overlap",
    "p = 0.049",
    "p < 0.05",
    "p = 0.003, too big a gap for chance",
    "p < 0.001",
    "significant at 5%",
    "a significant gap (p = 0.02)",
    "more than you'd expect by chance",
    "chance was ruled out",
    "this rules out luck",
    "outside the margin of error",
    "not down to luck",
    "no fluke",
    "chance is very unlikely",
    "it can't be chance",
    "no test for chance",
    "we didn't test for significance",
    "p < 0.1",
    "the cut-off was p = 0.1",
    "not significant at 1% but significant at 5%",
    // A cause, and not chance.
    "can't rule out the weather",
    "too few to say why",
    "too few to know which flour did it",
    "could be the oven",
    "it may be the yeast",
    "not clear why",
    "can't tell what caused it",
    "might be noise from the fan",
    "the loaves were put in tins at random",
    "there was a chance of draughts",
  ])
    is(`1, 3: no doubt about chance: "${s}"`, at(`12 loaves; ${s}`) === "left", at(`12 loaves; ${s}`));

  /* ================ 1: whose gap ================ */
  const teas = {
      kind: "dots",
      measure: "Cups sold",
      rowIs: "tea",
      rowsAre: "teas",
      strong: ["Mint"],
      rows: [{ name: "Mint" }, { name: "Ginger" }, { name: "Lemon" }],
    },
    kids = {
      kind: "pairs",
      measure: "Words read in a minute",
      rowIs: "class",
      rowsAre: "classes",
      strong: ["Class 4"],
      rows: [{ name: "Class 4" }, { name: "Class 5" }],
    };
  for (const [s, t, p] of [
    ["ginger against lemon could be chance", "Mint tea sold the most cups", teas],
    ["the gap between ginger and lemon could be chance", "Mint tea sold the most cups", teas],
    ["not significant for Class 5", "Class 4 read faster after the term", kids],
    ["p = 0.01 for Class 4 and p = 0.4 for Class 5", "Class 4 read faster after the term", kids],
    ["Class 5's change is small and could be luck", "Class 4 read faster after the term", kids],
    ["no significant difference in spelling", "Class 4 read faster after the term", kids],
    ["not significant for left-handers", "Adults caught more balls in daylight", {}],
    ["the crust gap could be chance", T, {}],
    ["for boys, the gap could be chance", "Girls threw further after practice", {}],
    ["the others could be chance", "Mint tea sold the most cups", teas],
  ] as const)
    is(`1: another gap: "${s}" under "${t}"`, at(`Ten days; ${s}`, t, p) === "left", at(`Ten days; ${s}`, t, p));
  for (const [s, t, p] of [
    ["the gap between mint and ginger could be chance", "Mint tea sold the most cups", teas],
    ["mint against ginger could be chance", "Mint tea sold the most cups", teas],
    ["not significant for Class 4", "Class 4 read faster after the term", kids],
    ["the ginger gap is unlikely to be chance; the mint gap could be chance", "Mint tea sold the most cups", teas],
    ["the difference between the two teas could be chance", "Mint tea sold more cups than ginger", { ...teas, rows: teas.rows.slice(0, 2) }],
    ["the ginger difference could be chance", "Mint tea sold more cups", { ...teas, rows: teas.rows.slice(0, 2) }],
    ["not significant with so few days", "Mint tea sold the most cups", teas],
    ["not significant for a sample this size", "Mint tea sold the most cups", teas],
  ] as const)
    is(`1: the title's own gap: "${s}" under "${t}"`, at(`Ten days; ${s}`, t, p) === `${t}${MAYBE}`, at(`Ten days; ${s}`, t, p));

  /* ================ 4: a gap by the name of what was measured ================ */
  for (const [s, t, p] of [
    ["the weight difference could be chance", "Pumpkins came out heavier on compost", { measure: "Average weight", unit: "kg" }],
    ["the price gap could be luck", "Oranges were cheaper at the market", { measure: "Pence each" }],
    ["the time gap may be chance", "Swimmers finished sooner after a rest", { measure: "Length swum", unit: "s" }],
    ["the recall difference could be chance", "Pupils remembered more after a walk", { measure: "Mean recall score" }],
    ["the temperature difference could be chance", "The south room stayed warmer", { measure: "Average", unit: "\u00b0C" }],
    ["the average difference could be chance", T, {}],
    ["the group difference could be chance", T, {}],
    ["the noise gap could be chance", "The canteen was louder at noon", { measure: "Loudness", unit: "dB" }],
  ] as const)
    is(`4: "${s}" is the title's gap`, at(`Eight of each; ${s}`, t, p) === `${t}${MAYBE}`, at(`Eight of each; ${s}`, t, p));
  for (const [s, t, p] of [
    ["the price gap could be luck", "Pumpkins came out heavier on compost", { measure: "Average weight", unit: "kg" }],
    ["the weight difference could be chance", "Swimmers finished sooner after a rest", { measure: "Time", unit: "s" }],
    ["the time gap could be chance", "The south room stayed warmer", { measure: "Average", unit: "\u00b0C" }],
    ["the age difference could be chance", "Oranges were cheaper at the market", { measure: "Price", unit: "p" }],
  ] as const)
    is(`4: "${s}" is another gap`, at(`Eight of each; ${s}`, t, p) === "left", at(`Eight of each; ${s}`, t, p));

  /* ================ 2: a title that finds no difference ================ */
  for (const t of [
    "Rents went up as much in the village without a school",
    "Cold brew hardly differed from hot",
    "Homework barely changed the marks",
    "Loaves rose just as fast in the cold oven",
    "The two glues held about equally",
    "Both routes were level by June",
    "Sales stayed flat after the leaflet",
    "Seedlings scarcely grew after the move",
    "Boys and girls scored much alike",
    "A new coach made no difference to the team",
  ])
    is(
      `2: nothing is added to "${t}"`,
      at("Six of each; the gap could be chance", t) === "left" && !claimsGap(t),
      at("Six of each; the gap could be chance", t),
    );
  for (const t of [
    "Rents went up twice as much in the village with a school",
    "Cold brew sold more than hot",
    "Homework raised the marks",
    "Homework raised marks, and attendance as well",
    "Sales rose from 40 to 66 after the leaflet",
    "Barely half the class walked, but more did in June",
  ])
    is(`2: a claim is still one: "${t}"`, at("Six of each; the gap could be chance", t) !== "left", at("Six of each; the gap could be chance", t));

  /* ================ 5: a title that doubts itself, and where a doubt stands ================ */
  for (const t of [
    "Warm water made taller bread, but it could be random",
    "Mint sold best, though that might be noise",
    "Swimmers got faster, but only five took part",
    "Bread rose higher with warm water, but it was a small sample",
    "Mint sold best, but the result was inconclusive",
    "Swimmers got faster, but only four were timed",
    "The gap in sales could just be noise, but mint sold best",
  ])
    is(`5: "${t}" has its doubt`, at("Five of each; the gap could be chance", t) === "left", at("Five of each; the gap could be chance", t));
  for (const [t, want] of [
    ["Swimmers got faster, but only five swam in June", "Swimmers got faster, maybe by chance, but only five swam in June"],
    ["Warm loaves rose higher, though the crust was pale", "Warm loaves rose higher, maybe by chance, though the crust was pale"],
    ["Mint sold more cups than ginger while the shop was busy", "Mint sold more cups than ginger, maybe by chance, while the shop was busy"],
    ["The shop was shut on Sunday, but mint tea sold more", "The shop was shut on Sunday, but mint tea sold more, maybe by chance"],
    ["Mint sold more but lemon sold less", "Mint sold more but lemon sold less, maybe by chance"],
    ["Mint sold 40 more cups, with 90 against 50", "Mint sold 40 more cups, with 90 against 50, maybe by chance"],
    ["Swimmers got faster by only three seconds in a month", "Swimmers got faster by only three seconds in a month, maybe by chance"],
  ] as const)
    is(
      `5: the doubt stands after its own claim in "${t}"`,
      at("Five of each; the gap could be chance", t) === want,
      at("Five of each; the gap could be chance", t),
    );

  /* ================ 6: everyday claims and links ================ */
  for (const t of [
    "Mint outsold ginger all week",
    "Class 4 outscored Class 5",
    "The old battery outperformed the new one",
    "The grey mare outran the bay",
    "The cheap tent came out on top",
    "A nap gave a boost to test marks",
    "New tyres knocked 4 seconds off a lap",
    "The canteen was the noisiest",
    "Traffic eased after the bypass opened",
    "Sleep and mood went together",
    "Ice cream sales tracked the heat closely",
    "Screen time was linked to later bedtimes",
  ])
    is(`6: a claim: "${t}"`, claimsGap(t));
  for (const t of [
    "We tracked parcels for a week",
    "Forty of the forest plots were in the west",
    "The outside tables seat twelve",
    "The kettle sits on top of the stove",
    "The guest rooms are the rest of the house",
    "Pupils went by bus to the pool",
    "Nobody outscored the teacher",
    "The two teams were linked by one coach",
  ])
    is(`6: no claim: "${t}"`, !claimsGap(t));

  /* ================ 7 and 8: whole projects ================ */
  const file = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) }),
    base = {
      finding: "",
      acrossName: "",
      rowIs: "",
      rowsAre: "",
      across: [] as string[],
      strong: [] as string[],
      limit: { value: "", name: "", on: "" },
      note: { text: "", on: "", at: "" },
      tested: "",
      file: { table: "", form: "", x: "", y: [], by: "" },
    };
  const undone = (s: string) =>
    s
      .replace(/<[^>]+>/g, " ")
      .replace(/&#39;|\u2019/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\s+/g, " ")
      .replace(/ ([.,;])/g, "$1")
      .trim();
  type D = ReturnType<typeof graphOf>;
  type G = NonNullable<D["plain"]>;
  /** The title, with the doubt that stands in a line of its own under it. */ const title = (g?: G) =>
      g ? `${fill(g.recipe.title, g.recipe)}${g.recipe.chance ? MAYBE : ""}` : "",
    under = (g?: G) => (g ? undone(/<figcaption[^>]*>([\s\S]*?)<details/.exec(figure(g, [720]).html)?.[1] ?? "") : "");
  async function draw(files: [string, string][], answer: Record<string, unknown>, looks = true): Promise<{ d: D; again: string }> {
    const { paper } = await planOf(files.map(([n, s]) => file(n, s))),
      a = { ...base, ...answer };
    paper.looks = looks;
    const again = askAgain(a, paper) ?? "",
      ask = looks ? lookAt(paper, a) : null;
    return {
      d: graphOf(
        paper.m,
        paper,
        a,
        undefined,
        ask ? { lines: ask.lines.map((_, i) => ({ line: i + 1, check: "", answer: "true", wrong: "", better: "" })) } : undefined,
      ),
      again,
    };
  }
  {
    // Two brands of battery, twenty of each, and a file that holds every one.
    let k = 11;
    const rnd = () => {
        k = (k * 16807) % 2147483647;
        return k / 2147483647;
      },
      A = Array.from({ length: 20 }, () => (31 + 8 * (rnd() - 0.5)).toFixed(1)),
      B = Array.from({ length: 20 }, () => (29.6 + 8 * (rnd() - 0.5)).toFixed(1)),
      mean = (l: string[]) => (l.reduce((a, b) => a + Number(b), 0) / l.length).toFixed(1);
    const csv = `Brand,Hours lasted\n${[...A.map((v) => `Volta,${v}`), ...B.map((v) => `Zinc,${v}`)].join("\n")}\n`,
      md = (end1: string) =>
        `# Which battery lasts longer?\n\n| Brand | Mean hours lasted |\n|---|---|\n| Volta | ${mean(A)} |\n| Zinc | ${mean(B)} |\n\n${end1}`,
      Q = "Volta batteries lasted longer than Zinc";
    const go = (tested: string, end1 = "Volta lasted longer, t(38) = 1.6, p = 0.12.", more: Record<string, unknown> = {}) =>
      draw(
        [
          ["README.md", md(end1)],
          ["hours.csv", csv],
        ],
        {
          kind: "dots",
          measure: "Mean hours lasted",
          rows: [
            { name: "Volta", values: [mean(A)] },
            { name: "Zinc", values: [mean(B)] },
          ],
          rowIs: "brand",
          rowsAre: "brands",
          strong: ["Volta"],
          title: Q,
          tested,
          ...more,
        },
      );
    const one = await go("20 of each brand, p = 0.12");
    is("7: a group's size and the p-value stay on every reading", one.d.show === "every" && /20 of each brand, p = 0\.12/.test(under(one.d.every)), [
      one.d.show,
      under(one.d.every),
      one.d.misses.map((m) => m.what),
    ]);
    is("7: and the title says so on both", title(one.d.every) === `${Q}${MAYBE}` && title(one.d.plain) === `${Q}${MAYBE}`, [
      title(one.d.every),
      title(one.d.plain),
    ]);
    const all = await go("40 batteries, p = 0.12");
    is("7: how many there were in all counts too", /40 batteries, p = 0\.12/.test(under(all.d.every)), [
      under(all.d.every),
      all.d.misses.map((m) => m.what),
    ]);
    const words = await go("Twenty of each; unlikely to be chance", "Volta lasted longer, p = 0.01.");
    is("7: a size in words, and what the test found", /Twenty of each; unlikely to be chance/.test(under(words.d.every)), under(words.d.every));
    const part = await go("33 of each brand, p = 0.12");
    is("7: a size nobody gave goes, and the p-value stays", /^p = 0\.12\./.test(under(part.d.every)) && !/33/.test(under(part.d.every)), [
      under(part.d.every),
      part.d.misses.map((m) => m.what),
    ]);
    const made = await go("20 of each brand, p = 0.31");
    is("7: a p-value nobody wrote isn't printed", !/0\.31/.test(under(made.d.every)) && !/0\.31/.test(under(made.d.plain)), [
      under(made.d.every),
      under(made.d.plain),
    ]);
    const bare = await go("33 of each brand");
    is("7: a wrong size with nothing on chance goes as it did", !/33/.test(under(bare.d.every)), under(bare.d.every));

    // The line says nothing of chance, and the write-up does.
    const ASK = /^Your write-up says the gap could be chance\. Is \u201cVolta/,
      asks = async (end1: string, tested = "20 of each brand", more = {}) => {
        const r = await go(tested, end1, more);
        return { n: r.d.questions.filter((q) => ASK.test(q)).length, t: title(r.d.every ?? r.d.plain), q: r.d.questions, again: r.again };
      };
    for (const s of [
      "Volta lasted longer than Zinc, but the difference wasn't significant (p = 0.31).",
      "Volta lasted longer than Zinc. The gap could be chance.",
      "Volta batteries lasted longer. With twenty of each we can't rule out luck.",
    ]) {
      const r = await asks(s);
      is(`8: the person is asked: "${s}"`, r.n === 1 && r.t === `${Q}${MAYBE}`, r);
      is(`8: and the model isn't: "${s}"`, !/could be chance/.test(r.again), r.again);
      is(`8: nor is our own doubt asked beside it: "${s}"`, !r.q.some((q) => /^Your numbers say/.test(q)), r.q);
    }
    for (const s of [
      "Volta lasted longer than Zinc, a significant difference (p = 0.01).",
      "Volta lasted longer than Zinc. I can't say why.",
      // Round fifteen: what the bars do is said, and nothing of chance.
      "Volta came out ahead of Zinc, though the error bars overlap.",
      "Volta lasted longer than Zinc. The difference in price could be chance.",
      "Volta lasted longer than Zinc. The two boxes were bought in the same shop, and the weights were not significantly different.",
      "Volta lasted longer than Zinc. A future study could rule out chance.",
    ]) {
      const r = await asks(s);
      is(`8: nothing is asked of it: "${s}"`, r.n === 0, r);
    }
    const said = await asks("Volta lasted longer than Zinc, but the gap could be chance.", "20 of each brand; the gap could be chance");
    is("8: nothing is asked where the line says it, and the title does", said.n === 0 && said.t === `${Q}${MAYBE}`, said);
    const own = await asks("Volta lasted longer than Zinc, but the gap could be chance.", "20 of each brand", { title: `${Q}${MAYBE}` });
    is("8: nor where the title says it", own.n === 0, own);
  }
  {
    // The model isn't sent back for a doubt about something else, and since round fifteen a doubt that only the model has isn't printed: the write-up has none.
    const md =
        "# Does a rota cut washing up?\n\n| Week | Plates left out |\n|---|---|\n| Before the rota | 64 |\n| With the rota | 23 |\n\nPlates left out fell from 64 to 23. Two people were away, so I can't rule out the holidays.",
      a = {
        kind: "dots",
        measure: "Plates left out",
        rows: [
          { name: "Before the rota", values: ["64"] },
          { name: "With the rota", values: ["23"] },
        ],
        rowIs: "week",
        rowsAre: "weeks",
        strong: ["With the rota"],
        title: "Fewer plates were left out with the rota",
      };
    for (const tested of [
      "One week each; can't rule out the holidays",
      "One week each; too few to say why",
      "One week each; the gap could be chance",
    ]) {
      const r = await draw([["README.md", md]], { ...a, tested });
      is(`1: not sent back for "${tested}": code prints the doubt itself`, !/could be chance/.test(r.again), r.again);
      is(`1: the title for "${tested}"`, title(r.d.plain) === a.title, title(r.d.plain));
    }
  }
  {
    // Four shelves in a food bank, before and after a new sign: one shelf's fall could be chance, and the title is about most of them.
    const R = [
        ["Tins on show", "40", "61"],
        ["Bread wrapped", "52", "70"],
        ["Dates checked", "35", "58"],
        ["Labels facing out", "66", "49"],
      ],
      md = (s: string) =>
        `# A sign for the food bank\n\n| Check | Before, % | After, % |\n|---|---|---|\n${R.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n\n${s}`,
      a = {
        kind: "pairs",
        measure: "Shelves that passed, %",
        across: ["Before", "After"],
        rowIs: "check",
        rowsAre: "checks",
        rows: R.map((r) => ({ name: r[0]!, values: r.slice(1) })),
        strong: ["Tins on show"],
        title: "Most checks improved after the new sign",
        tested: "20 shelves before and after",
      },
      go = async (s: string) => (await draw([["README.md", md(s)]], a)).d.questions.filter((q) => /^Your write-up says/.test(q)).length;
    const s = "Most checks improved after the sign went up, on the same 20 shelves before and after.";
    is(
      "8: a doubt about one row is none about most of them",
      (await go(`${s} The labels got worse. It could be chance, with only 20 shelves.`)) === 0,
    );
    is("8: a doubt about all of them is", (await go(`${s} The improvement could be chance, with only 20 shelves.`)) === 1);
  }
});
