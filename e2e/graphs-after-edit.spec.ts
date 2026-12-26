import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { cant } from "../lib/graphs/cant";
import { type Checked } from "../components/graphs/draw";
import { formOf, read } from "../lib/graphs/forms/all";
import { columnName, namedFacts } from "../lib/graphs/forms/names";
import { quoted } from "../lib/graphs/still-chance";
import { type PlotData } from "../lib/graphs/recipe";
import { editedAgain } from "../lib/graphs/recount";
import { edited } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { OWN } from "./fixtures/graphs/cases/where";

/** What the site found once people typed in its rows: how many answered, a number typed into a note, and values the rules let through. */
test("what the site found once people typed in its rows", async () => {
  const own = JSON.parse(readFileSync(OWN, "utf8")) as (Checked & { id: string })[],
    T = Date.UTC(2026, 11, 25),
    get = (id: string) => own.find((g) => g.id === id)!,
    over = (g: Checked, brief = false) => formOf(g.recipe.form)!.count(read(g), brief),
    num = (name: string, v: (number | null)[], more: object = {}): PlotData["cols"][number] =>
      ({ name, type: "number", v, dp: 0, ...more }) as PlotData["cols"][number],
    make = (form: string, set: Record<string, unknown>, cols: PlotData["cols"], names: Record<string, string> = {}): Checked =>
      ({
        recipe: {
          v: 1,
          form,
          set,
          table: "t",
          y: [cols.find((c) => !c.levels)!.name],
          names,
          title: "A title",
          minis: [],
          facts: [],
          stated: [],
          from: { file: "a.csv", kind: "csv" },
          origin: "ai",
          misses: [],
        },
        data: { rows: cols[0]!.v!.length, cols },
      }) as unknown as Checked,
    why = (g: Checked) => cant(read(g), T).map((c) => `${c.row} ${c.part} ${c.why}`);

  /* how many answered */
  {
    const steps = ["Disagree", "Neither", "Agree"],
      survey = (rows: number[][], more: Record<string, unknown> = {}) =>
        make(
          "scale",
          { steps, mid: 1, left: "disagreed", right: "agreed", middle: "neither", people: 80, ones: "students", ...more },
          [
            {
              name: "name",
              type: "category",
              levels: rows.map((_, i) => `Statement ${i + 1}`),
              v: rows.map((_, i) => i),
            } as unknown as PlotData["cols"][number],
            ...steps.map((_, k) =>
              num(
                `s${k + 1}`,
                rows.map((r) => r[k]!),
                more.share ? { unit: "%" } : {},
              ),
            ),
          ],
          { name: "Statement" },
        ),
      all = survey([
        [10, 20, 50],
        [30, 20, 30],
      ]),
      some = edited(all, { part: "s3", row: 0, to: 46 });
    is(
      "everybody answered every statement, so the line gives one number",
      over(all) === "80 students, one dash for each answer. The taller the dash, the stronger the answer.",
      over(all),
    );
    is(
      "a statement with 76 answers is never under a line that says 80",
      /^Between 76 and 80 students, one dash/.test(over(some)) && /^Between 76 and 80 students/.test(over(some, true)),
      over(some),
    );
    is(
      "all of them changed the same way read as one number again",
      /^76 students,/.test(over(edited(some, { part: "s1", row: 1, to: 26 }))),
      over(edited(some, { part: "s1", row: 1, to: 26 })),
    );
    const more = edited(all, { part: "s3", row: 0, to: 60 }),
      F = formOf("scale")!.facts(read(more));
    is(
      "no more answers than the people there were",
      F.find((f) => f.key === "people")!.value === 90,
      JSON.stringify(F.find((f) => f.key === "people")),
    );
    is(
      "shares hold no numbers of people, so there the write-up's stands",
      /^80 students,/.test(
        over(
          survey(
            [
              [12, 25, 63],
              [37, 25, 38],
            ],
            { share: true },
          ),
        ),
      ),
    );
    is(
      "nobody said who, so nobody is counted",
      /^One dash/.test(
        over(
          survey(
            [
              [1, 2, 3],
              [2, 2, 1],
            ],
            { people: 0 },
          ),
        ),
      ),
    );
    is("project 209, whose statements were answered by 116 to 118", /^Between 116 and 118 answered,/.test(over(get("209"))), over(get("209")));
  }

  /* a number typed into the note */
  {
    const g = get("211"),
      noted = (note: string): Checked => ({ ...g, recipe: { ...g.recipe, note } }) as Checked,
      go = (note: string, to: number) => editedAgain(noted(note), edited(noted(note), { part: "high", row: 0, to }), T);
    const a = go("it could be as high as 8.176", 9.1);
    is(
      "a note goes along with its number",
      a.g.recipe.note !== undefined && /9\.1/.test(a.g.recipe.note) && a.told.some((t) => /^The note gave 8\.176/.test(t)),
      `${a.g.recipe.note} | ${a.told.join(" | ")}`,
    );
    const b = go("asked in week 6 of term", 9.1);
    is(
      "a note of something else stays as it was",
      b.g.recipe.note === "asked in week 6 of term" && !b.told.some((t) => /^The note/.test(t)),
      b.told.join(" | "),
    );
  }

  /* the line that says a gap could be chance */
  {
    const L = "p = 0.31: a gap this size could be chance",
      g = get("211"),
      sure = { ...g, recipe: { ...g.recipe, chance: L, unclear: true } } as Checked,
      go = (now: Checked) => editedAgain(sure, now, T),
      a = go(edited(sure, { part: "est", row: 0, to: 4.5 }));
    is(
      "it goes with the numbers it was worked out from, and the person is told",
      !a.g.recipe.chance && !a.g.recipe.unclear && a.told.some((t) => t.includes(L)),
      a.told.join(" | "),
    );
    const cols = sure.data!.cols,
      named = {
        ...sure,
        data: { ...sure.data!, cols: cols.map((c) => (c.name === "name" ? { ...c, levels: c.levels!.map((l, i) => (i ? l : "In a club")) } : c)) },
      } as Checked,
      longer = { ...sure, data: { rows: sure.data!.rows + 1, cols: cols.map((c) => ({ ...c, v: [...c.v!, null] })) } } as Checked,
      fewer = { ...sure, data: { rows: sure.data!.rows - 1, cols: cols.map((c) => ({ ...c, v: c.v!.slice(0, -1) })) } } as Checked;
    is(
      "their words and ours are two sentences",
      a.told.some((t) => t.includes(`${L}”. If you`)) && quoted("It rose.") === "“It rose.”",
      a.told.join(" | "),
    );
    is("a column headed p is called a p value", columnName(read(sure), "p") === "p value", columnName(read(sure), "p"));
    is("a row called something else leaves it", go(named).g.recipe.chance === L);
    is("an empty row leaves it", go(longer).g.recipe.chance === L);
    is("a row taken out doesn't", !go(fewer).g.recipe.chance);
    is("nothing changed, nothing said", go(sure).g.recipe.chance === L && !go(sure).told.length, go(sure).told.join(" | "));
    // One of the older forms, whose words are worked out another way.
    const old = make("marks", {}, [num("v", [3, 5, 9])]),
      marked = { ...old, recipe: { ...old.recipe, chance: L, tested: "Two-sample t-test, p = 0.31" } } as Checked,
      b = editedAgain(marked, edited(marked, { part: "v", row: 1, to: 6 }), T);
    is("the older forms too", !b.g.recipe.chance && b.told.length === 2 && b.told[1]!.includes("p = 0.31"), b.told.join(" | "));
    const plain = { ...old, recipe: { ...old.recipe, tested: "Three runs of 6 hours" } } as Checked;
    is("a line with no p value in it is nobody's business", !editedAgain(plain, edited(plain, { part: "v", row: 1, to: 6 }), T).told.length);
  }

  /* what no row can hold */
  {
    const names = (n: number) =>
        ({
          name: "row",
          type: "category",
          levels: Array.from({ length: n }, (_, i) => `R${i}`),
          v: Array.from({ length: n }, (_, i) => i),
        }) as unknown as PlotData["cols"][number],
      grid = (kind: string, v: number[], more: Record<string, unknown> = {}, n: Record<string, string> = {}) =>
        make(
          "grid",
          { shape: "wide", kind, ...more },
          [
            names(v.length),
            num(
              "n",
              v.map((x) => Math.round(x * 100)),
              { dp: 2 },
            ),
          ],
          n,
        );
    is(
      "a correlation past 1",
      why(grid("link", [0.2, 1.4, -0.3])).length === 1 && !why(grid("link", [0.2, 1, -1])).length,
      why(grid("link", [0.2, 1.4, -0.3])).join(),
    );
    is("how often two came together is a count, and any number will do", !why(grid("link", [3, 14, 7], { both: true })).length);
    is(
      "one count in a grid with a part of a thing in it",
      why(grid("count", [3, 4.5, 7])).length === 1 && !why(grid("count", [3.5, 4.5, 7])).length,
      why(grid("count", [3, 4.5, 7])).join(),
    );
    is(
      "a grid of changes can go below nought",
      !why(grid("value", [-3, 4.5, 7], {}, { n: "Change in rent" })).length,
      why(grid("value", [-3, 4.5, 7], {}, { n: "Change in rent" })).join(),
    );
    const link = (v: number[]) => make("net", {}, [names(v.length), num("n", v)]);
    is(
      "a link of nought is no link",
      /remove its row/.test(why(link([3, 0, 2])).join()) && !why(link([3, 1, 2])).length,
      why(link([3, 0, 2])).join(),
    );
    const share3 = (a: number) =>
      make("thirds", {}, [num("a", [a, 40]), num("b", [20, 30]), num("c", [100 - 20 - a, 30])], { a: "Sand", b: "Silt", c: "Clay" });
    is("a share over the whole", /can't be over 100%/.test(why(share3(120)).join()) && !why(share3(70)).length, why(share3(120)).join());
    const worded = make("grid", { shape: "wide", kind: "count" }, [names(3), num("n", [3, -4, 7])], { n: "How often each word was heard" });
    is(
      "a column named by a whole question isn't put into a sentence",
      why(worded).join().endsWith("This number can't be below nought."),
      why(worded).join(),
    );
    // A column nobody named is never called by the letter code knows it by.
    is("no reason names a column by its code", !why(link([3, -2, 2])).some((w) => /\b[nv] (?:has|can't)/.test(w)), why(link([3, -2, 2])).join());
    for (const id of ["221", "228"]) {
      const bad = namedFacts(read(get(id))).filter((f) => /\((?:[^)]*\b)?(?:[abxyv]|min|max)\b/.test(f.name!));
      is(
        `${id}: two numbers of one name aren't told apart by a letter of the code's`,
        !bad.length,
        bad
          .slice(0, 3)
          .map((f) => f.name)
          .join(" | "),
      );
    }
    // What nearly every such column holds, and a file's own numbers may break and be right.
    const cands = make("prices", {}, [names(3), num("o", [20, 5, 9]), num("h", [22, 8, 11]), num("l", [18, -40, 8]), num("c", [19, -37, 10])]),
      odd = (g: Checked) => cant(read(g), T).map((c) => !!c.odd);
    is("oil was sold for less than nothing once", odd(cands).length > 0 && odd(cands).every(Boolean), why(cands).join());
    const plans = make("events", {}, [names(3), num("t", [2008, 2019, 2050])]);
    is("a target dated ahead can be in a file", odd(plans).join() === "true", why(plans).join());
    is(
      "a low end above its high end never can",
      !odd(make("ranges", {}, [names(2), num("est", [5, 5]), num("low", [9, 4]), num("high", [6, 6])])).some(Boolean),
    );
    const said = make("scale", { steps: ["No", "Yes"], people: 9 }, [
      names(3),
      num("s1", [40, 15, 20], { dp: 1 }),
      num("s2", [50, 75, 70], { dp: 1 }),
    ]);
    is("part of a person can't answer", /has to be a whole number/.test(why(said).join()), why(said).join());
    const way = (k: number) => edited(get("226"), { part: "way", row: 0, to: k });
    is(
      "a line adds or takes away, and never twice",
      /has to be 1 for a line that adds/.test(why(way(2)).join()) && !why(way(-1)).length,
      why(way(2)).join(),
    );
    // Several rows of one name: the name says nothing about which of them is meant.
    const two = cant(read(edited(get("212"), { part: "time", row: 0, to: -4 })), T);
    is("a row is named only by a name no other row has", two.length > 0 && two.every((c) => c.name === ""), two.map((c) => c.name).join());
    {
      const parts: Checked = { ...get("211"), recipe: { ...get("211").recipe, tested: "Five factors in one model" } } as Checked,
        cut = (n: number): Checked =>
          ({ ...parts, data: { rows: n, cols: parts.data!.cols.map((c) => ({ ...c, v: c.v!.slice(0, n) })) } }) as Checked,
        four = editedAgain(parts, cut(4), T),
        one = editedAgain(parts, cut(1), T);
      is("five factors can be four", four.g.recipe.tested === "Four factors in one model", `${four.g.recipe.tested}`);
      is(
        "and never one factors",
        one.g.recipe.tested === undefined && one.told.some((t) => /has been taken off/.test(t)),
        `${one.g.recipe.tested} | ${one.told.join(" ")}`,
      );
    }
    const year = editedAgain(get("225"), edited(get("225"), { part: "t", row: 11, to: 1994 }), T)
      .g.recipe.facts.map((f) => f.text)
      .join();
    is("a year worked out again has no comma in it", /1994/.test(year), year);
    for (const g of own) if (g.data) is(`${g.id}: nothing in it is called impossible`, !cant(read(g), T).some((c) => !c.gone), why(g).join());
  }
});
