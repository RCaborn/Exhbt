/** What the site found once people typed in its rows: how many answered, a number typed into a note, and values the rules let through. */
import { readFileSync } from "node:fs";
import { cant } from "../cant";
import type { Checked } from "../draw";
import { formOf, read } from "../forms/all";
import type { PlotData } from "../recipe";
import { editedAgain } from "../recount";
import { edited } from "./forms-kit";
import { end, is } from "./ok";
import { OWN } from "./where";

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
  is("a link of nought is no link", /remove its row/.test(why(link([3, 0, 2])).join()) && !why(link([3, 1, 2])).length, why(link([3, 0, 2])).join());
  const share3 = (a: number) =>
    make("thirds", {}, [num("a", [a, 40]), num("b", [20, 30]), num("c", [100 - 20 - a, 30])], { a: "Sand", b: "Silt", c: "Clay" });
  is("a share over the whole", /can't be over 100%/.test(why(share3(120)).join()) && !why(share3(70)).length, why(share3(120)).join());
  // A column nobody named is never called by the letter code knows it by.
  is("no reason names a column by its code", !why(link([3, -2, 2])).some((w) => /\b[nv] (?:has|can't)/.test(w)), why(link([3, -2, 2])).join());
  for (const g of own) if (g.data) is(`${g.id}: nothing in it is called impossible`, !cant(read(g), T).some((c) => !c.gone), why(g).join());
}
end();
