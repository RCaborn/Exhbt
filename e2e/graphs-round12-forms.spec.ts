import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { layout, speak, table, type Checked } from "../components/graphs/draw";
import { LIST, formOf, read } from "../lib/graphs/forms/all";
import { fetchForm } from "../lib/graphs/forms/one";
import { columnName, namedFacts } from "../lib/graphs/forms/names";
import { oneOf1 } from "../lib/graphs/forms/ones";
import { chance } from "../lib/graphs/forms/ranges-read";
import { type PlotData } from "../lib/graphs/recipe";
import { covered, faults } from "./fixtures/graphs/cases/clear";
import { is } from "./graphs";
import { LOOKS } from "./fixtures/graphs/cases/looks";
import { KEPT, OWN } from "./fixtures/graphs/cases/where";

/** The forms' own faults of round 12: a name on every dark line, no words over words, odds never read as chances, and words on every tile that has room for them. */
test("the forms' own faults of round 12", async () => {
  const own = JSON.parse(readFileSync(OWN, "utf8")) as (Checked & { id: string })[],
    get = (id: string) => own.find((g) => g.id === id)!,
    words = (svg: string) => [...svg.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, "")),
    num = (name: string, v: (number | null)[], more: object = {}) =>
      ({ name, type: "number", v, dp: 0, ...more }) as unknown as PlotData["cols"][number],
    cat = (name: string, l: (string | null)[]) => {
      const levels = [...new Set(l.filter((x): x is string => x !== null))];
      return { name, type: "category", levels, v: l.map((x) => (x === null ? null : levels.indexOf(x))) } as unknown as PlotData["cols"][number];
    },
    made = (form: string, set: Record<string, unknown>, cols: PlotData["cols"], names: Record<string, string>, more: object = {}): Checked =>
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
          ...more,
        },
        data: { rows: cols[0]!.v!.length, cols },
      }) as unknown as Checked;

  /* a line of people who stayed: the dark one is always named */
  for (const [n, crowd] of [
    ["two lines", 0],
    ["crossing lines", 1],
    ["ten lines", 3],
  ] as const)
    for (const name of ["Free induction", "Members given a free first month and a named coach", "Physics"]) {
      const groups = [name, "Free first month", ...["No offer", "Student rate", "Family plan"].slice(0, crowd)],
        cols = [
          cat(
            "name",
            groups.flatMap((q) => Array(24).fill(q)),
          ),
          num(
            "time",
            groups.flatMap((_, k) => Array.from({ length: 24 }, (__, i) => 2 + ((i * (7 + k)) % 24))),
          ),
          cat(
            "gone",
            groups.flatMap((_, k) => Array.from({ length: 24 }, (__, i) => (i % (3 + k) ? "Yes" : "No"))),
          ),
        ],
        g = made("stay", { unit: "week" }, cols, { time: "Weeks followed", row: "member", rows: "members" }, { strongs: [name] });
      for (const w of [300, 340, 360, 412])
        for (const brief of [false, true]) {
          const l = layout(g, w, { id: "a", brief }),
            seen = words(l.svg).join(" "),
            missing = l.said.concat(l.more).find((t) => /no name/.test(t)) ?? "";
          is(
            `${n}, “${name}” at ${w}${brief ? ", brief" : ""}: the dark line has its name on the picture`,
            seen.includes(name.split(" ")[0]!) && !missing.toLowerCase().includes(name.toLowerCase()),
            `${seen} / ${missing}`,
          );
        }
    }

  /* rows out of everybody asked, on a phone: nothing printed over a name */
  for (const lead of ["Not enough time with supervisor", "Too little time with a supervisor or a mentor in the first six weeks", "Pay"])
    for (const w of [300, 340, 360, 400]) {
      const g = get("232"),
        c = g.data!.cols.find((q) => q.name === "name" || q.levels)!,
        was = g.recipe.strongs![0]!,
        h = {
          recipe: { ...g.recipe, strongs: [lead] },
          data: { ...g.data!, cols: g.data!.cols.map((q) => (q === c ? { ...q, levels: q.levels!.map((x) => (x === was ? lead : x)) } : q)) },
        } as Checked;
      for (const { name, look } of LOOKS.slice(0, 4)) {
        const l = layout(h, w, { id: "a", look }),
          bad = [...faults(l, look.wide), ...covered(l, look.wide)];
        is(
          `“${lead.slice(0, 20)}” at ${w} in ${name}: nothing touches`,
          !bad.length && /51 of 112/.test(words(l.svg).join("|")),
          bad.slice(0, 3).join(" | "),
        );
      }
    }

  /* odds are odds in every look and at every size */
  {
    const g = get("211");
    for (const { name, look } of LOOKS)
      for (const o of [{}, { brief: true }, { brief: true, thrift: 3 }, { height: 190 }, { height: 260 }])
        for (const w of [300, 340, 520, 720]) {
          const l = layout(g, w, { id: "a", look, ...o }),
            said = `${words(l.svg).join(" ")} ${"height" in o ? "" : formOf("ranges")!.count(read(g), "brief" in o)}`;
          is(
            `odds are said as odds: ${name} at ${w} ${JSON.stringify(o)}`,
            /\bodds\b/i.test(said) && !/more likely|less likely/i.test(said),
            said.slice(0, 200),
          );
        }
    const l = layout(g, 720);
    is(
      "a press says odds",
      l.hits.x.every((_, i) => /odds/i.test(l.hits.read(i).rows[0]!.text)),
    );
    is("so do the table and the spoken line", /odds/i.test(table(g)) && /odds/i.test(speak(g)));
    const bare = { ...g, recipe: { ...g.recipe, names: { ...g.recipe.names, est: "Estimate" } } } as Checked,
      q = layout(bare, 720);
    is(
      "where its own heading doesn't say so, the press and the table still do",
      /times the odds/.test(q.hits.read(0).rows[0]!.text) && /times the odds/.test(table(bare)),
    );
    const f = formOf("ranges")!,
      G = read(g);
    is(
      "“4.4 times as likely” over odds is asked about",
      f.means(G, { title: "Society members were 4.4 times as likely to vote" } as never).some((x) => /odds/.test(x.ask ?? "")),
    );
    is(
      "“4.4 times the odds” is let be",
      !f.means(G, { title: "Society members had 4.4 times the odds of voting" } as never).some((x) => /odds/.test(x.ask ?? "")),
    );
    is("a p value is never nought", !/>0<|>0\.0+</.test(table(g)) && /under 0\.001/.test(table(g)), table(g).slice(0, 600));
  }
  is(
    "0.000 and .000 mean under the last decimal",
    chance("0.000") === "under 0.001" &&
      chance(".000") === "under 0.001" &&
      chance("0.0000") === "under 0.0001" &&
      chance("0", ["0", "0.0312"]) === "under 0.0001",
  );
  is(
    "every other p value stays as it was typed",
    ["0.03", "<0.001", "0.0005", "ns", "1", "0.10"].every((t) => chance(t) === t),
  );

  /* a tile with room for words has them, and they are its own */
  const W = [
    ["Wide", 470, 230],
    ["Wide, low", 620, 190],
    ["largest", 640, 330],
    ["largest, phone", 300, 270],
  ] as const;
  for (const g of own)
    for (const [n, w, height] of W) {
      const l = layout(g, w, { id: "t", height }),
        T = words(l.svg),
        bad = faults(l);
      is(
        `${g.id} (${g.recipe.form}) on a ${n} tile has words, none over another or past its edge`,
        T.join(" ").split(" ").length >= 3 && !bad.length && l.height <= height + 1,
        `${T.join("|")} ${bad.join(" ")}`,
      );
      is(
        `${g.id} on a ${n} tile answers a press inside it`,
        l.hits.x.length > 0 && l.hits.y.every((y) => y >= 0 && y <= height) && !!l.hits.read(0).title,
      );
      is(`${g.id} on a tile without words has none`, !words(layout(g, w, { id: "t", height, words: false }).svg).length);
    }
  for (const [, w, height] of W) {
    const T = words(layout(get("215"), w, { height }).svg).join(" ");
    is(
      `boroughs at ${w}: what a square is, what a dot is and both averages`,
      /borough/.test(T) && /fountain/.test(T) && /Inner/.test(T) && /13\.7/.test(T) && /Outer/.test(T) && /4\.8/.test(T),
      T,
    );
    const E = words(layout(get("225"), w, { height }).svg).join(" ");
    is(`Acts at ${w}: when they start and end, and which are dark`, /1915/.test(E) && /2025/.test(E) && /2004 to 2025/.test(E), E);
  }

  /* one of a thing */
  {
    const g = get("214"),
      L = layout(g, 720),
      said = L.hits.x.map((_, i) =>
        L.hits
          .read(i)
          .rows.map((r) => r.text)
          .join(" "),
      );
    is("one word heard", said.some((t) => /\b1 word heard\b/.test(t)) && !said.some((t) => /\b1 words\b/.test(t)));
    const G = read(
      made("pyramid", { left: "Women", right: "Men" }, [cat("name", ["Band 9", "Band 8"]), num("a", [1, 5]), num("b", [5, 1])], {
        a: "Women",
        b: "Men",
        rows: "goals conceded",
      }),
    );
    for (const [a, b] of [
      ["1 women", "1 woman"],
      ["5 men and 1 women", "5 men and 1 woman"],
      ["1 more men", "1 more man"],
      ["Under 5: 1 women were seen", "Under 5: 1 woman was seen"],
      ["1 goals conceded", "1 goal conceded"],
      ["21 women", "21 women"],
      ["1,001 women", "1,001 women"],
      ["0.1 women", "0.1 women"],
      ["1 million women", "1 million women"],
      ["set 1 goals", "set 1 goals"],
    ] as const)
      is(`“${a}” is “${b}”`, oneOf1(G, a) === b, oneOf1(G, a));
  }

  /* the forms no real project had used when the site was built: each has all the others have */
  const ten: Record<string, Checked | undefined> = Object.fromEntries(
    (JSON.parse(readFileSync(join(KEPT, "forms-ten.json"), "utf8")) as Checked[]).map((g) => [g.recipe.form, g]),
  );
  for (const form of ["volcano", "orbit", "pyramid", "boxes", "control", "prices", "classes", "band", "evens", "quarters"]) {
    const g = ten[form]!,
      f = formOf(form)!,
      G = read(g),
      L = layout(g, 720),
      P = layout(g, 340),
      t = f.table(G);
    is(
      `${form}: a press on every mark, laptop and phone`,
      [L, P].every(
        (q) =>
          q.hits.x.length > 0 &&
          q.hits.x.every((_, i) => {
            const r = q.hits.read(i);
            return !!r.title && r.rows.length > 0 && !/undefined|NaN|null/.test(JSON.stringify(r));
          }),
      ),
    );
    is(
      `${form}: a table with a heading over each column`,
      t.rows.length > 0 && t.heads.every((h) => h.trim()) && t.rows.every((r) => r.length === t.heads.length),
      JSON.stringify(t.heads),
    );
    is(`${form}: a spoken line and a line over it`, speak(g).length > 10 && f.count(G, false).length > 5);
    is(
      `${form}: a name for every column of its grid`,
      g.data!.cols.every((c) => columnName(G, c.name).trim() && columnName(G, c.name) !== c.name),
      g.data!.cols.map((c) => columnName(G, c.name)).join("|"),
    );
    is(
      `${form}: a name for every number it gives`,
      namedFacts(G).every((v) => !!v.name),
    );
    for (const [n, w, height] of W) {
      const q = layout(g, w, { height });
      is(`${form} on a ${n} tile: marks and words`, q.hits.x.length > 0 && words(q.svg).length > 0 && !faults(q).length, faults(q).join(" "));
    }
    is(`${form}: a page in a browser can fetch it`, fetchForm(form) === undefined && LIST.some((x) => x.id === form));
  }
});
