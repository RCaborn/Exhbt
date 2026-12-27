import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { cant, newly } from "../lib/graphs/cant";
import { table, type Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { read } from "../lib/graphs/forms/all";
import { columnName, nameOfFact, namedFacts } from "../lib/graphs/forms/names";
import { lineAgain } from "../lib/graphs/lines-again";
import { type PlotData } from "../lib/graphs/recipe";
import { editedAgain, recounted } from "../lib/graphs/recount";
import { edited } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { OWN } from "./fixtures/graphs/cases/where";

/** What an edit leaves behind: totals that were a sum, the lines under a graph, a title that no longer holds, and values that can't be. Nobody may be left with a number that isn't so. */
test("what an edit leaves behind", async () => {
  const own = JSON.parse(readFileSync(OWN, "utf8")) as (Checked & { id: string })[],
    T = Date.UTC(2026, 11, 25),
    get = (id: string) => own.find((g) => g.id === id)!,
    go = (g: Checked, part: string, row: number, to: number) => editedAgain(g, edited(g, { part, row, to }), T),
    col = (g: Checked, c: string) => g.data!.cols.find((q) => q.name === c)!,
    says = (told: string[], ...bits: string[]) => told.some((t) => bits.every((b) => t.includes(b))),
    title = (g: Checked) => fill(g.recipe.title, g.recipe),
    bare = (form: string, set: Record<string, unknown>, cols: PlotData["cols"], names: Record<string, string> = {}): Checked =>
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
    num = (name: string, v: (number | null)[], more: object = {}): PlotData["cols"][number] =>
      ({ name, type: "number", v, dp: 0, ...more }) as PlotData["cols"][number],
    words = (name: string, l: (string | null)[]): PlotData["cols"][number] => {
      const levels = [...new Set(l.filter((x): x is string => x !== null))];
      return { name, type: "category", levels, v: l.map((x) => (x === null ? null : levels.indexOf(x))) } as unknown as PlotData["cols"][number];
    };

  /* the steps between two totals */
  {
    const g = get("226"),
      q = go(g, "after", 0, 160_000);
    is(
      "a total that was the sum of the lines is worked out again",
      col(q.g, "after").v!.at(-1) === 16150 - 11400 && says(q.told, "Actual profit", "£16,150 is now £4,750"),
      q.told.join(" | "),
    );
    is("the total the edit didn't reach stays", col(q.g, "before").v!.at(-1) === 44000 && q.told.length === 1);
    const typed = go(g, "after", 9, 20_000);
    is(
      "a total typed over is left as it is, and the person hears that it no longer adds up",
      col(typed.g, "after").v!.at(-1) === 20_000 && says(typed.told, "but the last total is"),
      typed.told.join(" | "),
    );
    const off = {
        ...g,
        data: { ...g.data!, cols: g.data!.cols.map((c) => (c.name === "after" ? { ...c, v: c.v!.map((v, i) => (i === 9 ? 15_000 : v)) } : c)) },
      } as Checked,
      left = go(off, "after", 0, 160_000);
    is(
      "a total that wasn't the sum is never made one",
      col(left.g, "after").v!.at(-1) === 15_000 && says(left.told, "but the last total is"),
      left.told.join(" | "),
    );
    const lost = go(g, "after", 0, 230_000);
    is(
      "a title the numbers no longer bear out is asked about, with both of its readings",
      title(lost.g) !== title(g) && says(lost.told, "The title said", title(g), "It now reads", title(lost.g)),
      lost.told.join(" | "),
    );
    const H = table(g),
      heads = [...H.matchAll(/<th scope="col">([^<]*)</g)].map((m) => m[1]);
    is(
      "over sales and wages the columns are Budgeted and Actual",
      heads.join("|") === "Budget line|Budgeted|Actual|Added or taken away" && !/Budgeted profit/.test(H),
      heads.join("|"),
    );
    is("the grid's columns too, in a graph made before", columnName(read(g), "before") === "Budgeted" && columnName(read(g), "after") === "Actual");
  }
  {
    // Steps in one column, with a total on the way.
    const g = bare(
        "build",
        { view: "way", from: "Sales", to: "Net profit", thing: "", own: true },
        [
          words("name", [null, "Stock", null, "Rent", null]),
          words("total", ["Sales", null, "Gross profit", null, "Net profit"]),
          num("v", [900, -300, 600, -200, 400], { unit: "£" }),
          num("stop", [0, 0, 1, 0, 0]),
        ],
        { v: "£", row: "item", rows: "items" },
      ),
      q = go(g, "v", 1, -350);
    is(
      "a total on the way and the last one move together",
      col(q.g, "v").v!.join() === "900,-350,550,-200,350" &&
        says(q.told, "Gross profit", "£600 is now £550") &&
        says(q.told, "Net profit", "£400 is now £350"),
      col(q.g, "v").v!.join(),
    );
    is("a step after the total on the way moves only the last", col(go(g, "v", 3, -150).g, "v").v!.join() === "900,-300,600,-150,450");
  }
  {
    const g = bare("places", { map: "squares", per: 1000 }, [
      words("name", ["Ash", "Beck"]),
      num("n", [20, 30]),
      num("people", [4000, 5000]),
      num("v", [50, 60], { dp: 1 }),
    ]);
    is(
      "a rate that was one column over the next is worked out again",
      col(go(g, "n", 0, 40).g, "v").v!.join() === "100,60",
      col(go(g, "n", 0, 40).g, "v").v!.join(),
    );
  }

  /* the lines under a graph */
  {
    const q = go(get("211"), "high", 0, 9.1);
    is(
      "a number that changed is changed in the line under the graph, and asked about",
      q.g.recipe.tested === "211 students in a survey; the range runs from 2.4 to 9.1" &&
        says(q.told, "gave 8.2 and now gives 9.1", "Is that right?"),
    );
    is("the numbers that didn't change stay as they were typed", go(get("211"), "est", 1, 1.8).g.recipe.tested === get("211").recipe.tested);
    is("a p value that came with the old numbers is asked about", says(q.told, "p value", "before you changed them"));
    is("a count of everything follows its cells", go(get("214"), "n", 0, 30).g.recipe.tested === "667 answers from 22 learners on eight words");
  }
  {
    const g = get("235"),
      q = go(g, "est", 3, -0.25),
      W = col(q.g, "words");
    is(
      "a sentence of the write-up that gives the old number isn't shown",
      W.v![3] === null && W.v![2] !== null && says(q.told, "A sentence from your write-up", "−0.20"),
      q.told.join(" | "),
    );
  }
  {
    const f = (key: string, value: number, says0: string) => ({ key, value, dp: 0, says: says0 }),
      was = [f("a", 22, "cars in Ash"), f("b", 640, "buses in all")];
    const x = lineAgain("22 learners, 640 buses", was, [f("a", 30, "cars in Ash"), f("b", 700, "buses in all")]);
    is(
      "a number anybody could have is left and asked about, one that is spoken of is changed",
      x.line === "22 learners, 700 buses" && x.doubt.join() === "22",
      JSON.stringify(x),
    );
    const two = lineAgain(
      "640 cars went by",
      [f("a", 640, "cars in Ash"), f("b", 640, "cars in Beck")],
      [f("a", 600, "cars in Ash"), f("b", 640, "cars in Beck")],
    );
    is("a line that could mean either of two numbers is let go", two.line === null, JSON.stringify(two));
    is(
      "with no graph from before, the numbers the words used are still known",
      typeof recounted(edited(get("211"), { part: "high", row: 0, to: 9.1 })).recipe.tested === "string",
    );
  }

  /* values that can't be */
  const why = (g: Checked) =>
      cant(read(g), T)
        .map((c) => c.why)
        .join(" | "),
    can = (what: string, g: Checked, said: string | RegExp) => is(what, typeof said === "string" ? why(g) === said : said.test(why(g)), why(g));
  for (const g of own) {
    const odd = cant(read(g), T).filter((c) => !c.why.startsWith("There is no number under"));
    is(`${g.id} as it stands has nothing impossible in it`, !odd.length, odd[0]?.why);
  }
  const range = (est: number, low: number, high: number, set = {}) =>
    bare("ranges", set, [words("name", ["A", "B"]), num("est", [est, 5]), num("low", [low, 4]), num("high", [high, 6])]);
  can("a range the wrong way round", range(5, 7, 3), "The low end is above the high end.");
  can("an estimate outside its range", range(9, 4, 6), "The estimate is above its own range.");
  can("a ratio of nought", range(0, 0, 3, { ratio: true }), /A ratio has to be above nought\./);
  const soil = (a: number, b: number, c: number) =>
    bare("thirds", {}, [
      words("name", ["A", "B", "C"]),
      num("a", [a, 20, 30], { unit: "%" }),
      num("b", [b, 40, 30], { unit: "%" }),
      num("c", [c, 40, 40], { unit: "%" }),
    ]);
  can("three parts that aren't a whole", soil(20, 50, 90), "The three parts come to 160%, and they have to come to 100%, so this row isn't drawn.");
  can("rounding is let be", soil(20, 50, 31), "");
  can(
    "an end before its start",
    bare("spans", { kind: "year" }, [words("name", ["A", "B"]), num("a0", [1990, 2001]), num("a1", [1980, 2005])]),
    "The end is before the start.",
  );
  can(
    "time below nought",
    bare("stay", { unit: "month" }, [words("name", ["A", "A", "A"]), num("time", [-4, 5, 9]), words("gone", ["Yes", "Yes", "No"])], {
      time: "Months",
    }),
    "A time can't be below nought.",
  );
  can(
    "an angle past the circle",
    bare("clock", { kind: "compass" }, [num("at", [30, 400, 90], { unit: "°" })]),
    "A direction has to be from 0 to 360°.",
  );
  can(
    "a year still to come",
    bare("events", {}, [words("name", ["A", "B", "C"]), num("t", [1990, 2031, 2001])]),
    "This year is still to come, and the graph shows what has happened.",
  );
  can("a list that looks ahead is let be", bare("events", {}, [words("name", ["A", "B", "C"]), num("t", [2030, 2031, 2024])]), "");
  can(
    "a middle above its box",
    bare("boxes", {}, [words("name", ["A", "B"]), num("mid", [50, 20]), num("q1", [10, 12]), num("q3", [30, 31])]),
    "The middle is above the upper edge of the box.",
  );
  can(
    "a day's lowest price above its highest",
    bare("prices", {}, [num("d", [1, 2]), num("o", [5, 5]), num("h", [6, 6]), num("l", [9, 4]), num("c", [5, 5])]),
    /The low is above the high\./,
  );
  {
    const g = range(5, 4, 6),
      q = editedAgain(g, edited(g, { part: "low", row: 0, to: 8 }), T);
    is(
      "the edit hands the cell back with its reason",
      q.cant.length === 1 && q.cant[0]!.row === 0 && q.cant[0]!.name === "A" && says(q.told, "A: The low end is above the high end."),
      JSON.stringify(q),
    );
    const empty = { ...g, data: { ...g.data!, cols: g.data!.cols.map((c) => (c.name === "est" ? { ...c, v: [null, c.v![1]!] } : c)) } } as Checked;
    is(
      "no row leaves the picture without a word",
      newly(read(g), read(empty), T).some((c) => c.gone && /isn't drawn/.test(c.why)),
    );
  }

  /* what a number is called where a person reads it */
  for (const g of own) {
    const F = namedFacts(read(g)),
      used = g.recipe.facts.map((x) => F.find((v) => v.key === x.key));
    is(
      `${g.id}: every number of its words has a name to go by`,
      used.every((v) => v && v.name && v.name !== v.says),
      JSON.stringify(used.find((v) => !v?.name)),
    );
  }
  {
    const G = read(get("226")),
      v = namedFacts(G).find((f) => f.key === "step:Food sales")!;
    is(
      "a step is called what it is, and never by the words a search looks for",
      v.name === "Food sales, what it took away" && v.says.startsWith("took away cost") && nameOfFact(G, v) === v.name,
      v.name,
    );
  }
});
