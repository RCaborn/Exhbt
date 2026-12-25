import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { find, numberOf, t975, tidy } from "../lib/graphs/forms/ranges-read";
import { formOf } from "../lib/graphs/forms/all";
import { recounted } from "../lib/graphs/recount";
import { drawn, edited, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { NOT, TABLES } from "./fixtures/graphs/cases/ranges/tables";
import { is } from "./graphs";
import "./fixtures/graphs/cases/book";
import "../lib/graphs/graph5";

/** Estimates with their ranges: read however a table writes them, and each picture through everything a form keeps. */
test("the ranges form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const make = async (k: string) => {
      const v = TABLES[k]!,
        m = await material(`${k}.csv`, v.rows, v.report);
      return { m, v, found: m.tables.flatMap((t) => find(t, m))[0], g: drawn("ranges", m, { strong: [], ...v }) };
    },
    title = (g: NonNullable<Awaited<ReturnType<typeof make>>["g"]>) => fill(g.recipe.title, g.recipe),
    near = (a: number, b: number, by = 0.006) => Math.abs(a - b) <= by;
  const all = Object.fromEntries(await Promise.all(Object.keys(TABLES).map(async (k) => [k, await make(k)] as const)));

  /* what is read out of each */
  const row = (k: string, name: string) => all[k]!.found?.rows.find((r) => r.name === name);
  is(
    "R's own headings, and the intercept is no effect",
    all.broom!.found?.rows.length === 4 && all.broom!.found.line === 0 && all.broom!.found.start === "(Intercept)",
  );
  is(
    "software's names are put into words",
    !!row("broom", "Long runs") && tidy("C(year)[T.2]") === "Year 2" && tidy("Wifi_faults(1)") === "Wifi faults",
  );
  is(
    "three numbers out of one cell, and the answer for all the studies",
    near(row("review", "Overall")!.lo, 0.65) && row("review", "Overall")!.all === true && all.review!.found!.of === "risk",
  );
  is("each study is as large as its people", row("review", "Pavlis 2018")!.n === 1204);
  is(
    "SPSS without its limits: worked out from the standard errors, as SPSS does it",
    near(row("spss", "Breakfast")!.lo, Math.exp(1.046 - 1.96 * 0.262)) &&
      near(row("spss", "Breakfast")!.hi, Math.exp(1.046 + 1.96 * 0.262)) &&
      all.spss!.found!.line === 1,
  );
  is(
    "and the page says so",
    all.spss!.g!.recipe.notes!.some((n) => /standard error/.test(n)),
  );
  is("a Cox model's exp(coef)", all.cox!.found!.ratio && all.cox!.found!.parts.est === "exp(coef)" && all.cox!.found!.of === "rate");
  is("a plus or minus in a column of its own", near(row("plus", "Garden warbler")!.lo, 77.3) && all.plus!.found!.line === null);
  is(
    "a range typed as words, and what the others are set against",
    near(row("groups", "55 and over")!.hi, 5.08) && all.groups!.found!.base.join() === "18 to 34,Has a garden",
  );
  is("Stata's split heading", near(row("stata", "Flood zone")!.lo, -49.1) && all.stata!.found!.sure === 95);
  is(
    "a review's authors and years make a name together",
    !!row("long", "Birch 1999") && !!row("long", "Birch 2000") && all.long!.found!.rows.at(-1)!.all === true,
  );
  is(
    "a plus or minus inside the cell, in per cent, for two groups",
    near(row("poll", "Car-free street, Shoppers")!.lo, 67) && all.poll!.found!.unit === "%",
  );
  is("numbers as people type them", numberOf("\u22121,204.5") === -1204.5 && numberOf(".72") === 0.72 && numberOf("\u00a31,250") === 1250);
  is("Student's t", near(t975(10), 2.228, 0.002) && near(t975(4), 2.776, 0.01) && near(t975(200), 1.972, 0.001));
  for (const [k, rows] of Object.entries(NOT)) {
    const m = await material(`${k}.csv`, rows, "# A\n\nWords.");
    is(
      `${k}: no ranges are offered`,
      m.tables.every((t) => !formOf("ranges")!.offers(t, m).length),
    );
  }
  for (const [k, v] of Object.entries(all))
    is(
      `${k}: one offer of 14 words at most`,
      v.m.tables.flatMap((t) => formOf("ranges")!.offers(t, v.m)).every((o) => o.says.split(/\s+/).length <= 14),
      v.m.tables
        .flatMap((t) => formOf("ranges")!.offers(t, v.m))
        .map((o) => o.says)
        .join(),
    );

  /* each picture */
  for (const [k, v] of Object.entries(all)) {
    keeps(k, v.g, k === "long" ? { edit: { part: "high", row: 24, to: 0.1 } } : {});
    is(`${k}: the title given stands`, !!v.g && title(v.g) === v.v.title, v.g ? title(v.g) : "");
  }
  is("a title about them all is the last row's", all.review!.g!.recipe.strongs?.join() === "All 6 trials", all.review!.g!.recipe.strongs?.join());
  is(
    "26% is worked out from 0.74",
    all.review!.g!.recipe.facts.some((f) => f.key === "pct:All 6 trials"),
  );
  is(
    "which way is more is on the picture",
    /lower odds/.test(seen(all.groups!.g!)) && !/likely/.test(seen(all.groups!.g!)) && /higher/.test(seen(all.stata!.g!)),
  );

  /* words a picture can't bear */
  const say = (k: string, t: string, strong: string[] = []) => {
    const g = drawn("ranges", all[k]!.m, { ...all[k]!.v, title: t, strong });
    return g ? title(g) : "";
  };
  is("a row whose range takes in no difference made none", !/Strength/.test(say("broom", "Strength classes cut 4 minutes off", ["strength_class"])));
  is("a row clear of it made one", !/no difference/.test(say("broom", "A hot day made no difference", ["hot_day"])));
  is("the highest is the highest", !/Blackcap/.test(say("plus", "Blackcaps had the longest wings", ["Blackcap"])));
  is("lower isn't higher", !/raised/.test(say("cox", "Monthly grease raised the rate", ["Greased monthly"])));
  is(
    "no difference may be said of one that has none",
    say("broom", "New shoes made no difference", ["new_shoes"]) === "New shoes made no difference",
  );
  /* two of many, close together, each led back to its own row */
  keeps(
    "two of many",
    drawn("ranges", all.long!.m, { ...all.long!.v, title: "Lunt 2010 and Mori 2011 came out much alike", strong: ["Lunt 2010", "Mori 2011"] }),
    { /* its title gives no number for an edit to change */ spare: ["edit"] },
  );
  /* an edit */
  {
    const g = all.review!.g!,
      next = recounted(edited(g, { part: "est", row: 6, to: 0.8 }));
    is("an edited estimate changes the percentage in the title", /20%/.test(title(next)), title(next));
    const none = recounted(edited(g, { part: "high", row: 6, to: 1.2 }));
    is("a range that comes to take in no difference takes the title down", !/cut the risk/.test(title(none)), title(none));
  }

  /* from an answer that names the offer, through graphOf, as a real one arrives */
  {
    const { file } = await import("./fixtures/graphs/cases/book"),
      { graphOf, planOf } = await import("../lib/graphs/graph5"),
      cell = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""));
    for (const [k, v] of Object.entries(TABLES)) {
      const { paper } = await planOf([file(`${k}.csv`, v.rows.map((r) => r.map(cell).join(",")).join("\n")), file("report.md", v.report ?? "")]),
        offer = (paper.offers ?? []).find((o) => o.form === "ranges");
      const d = graphOf(paper.m, paper, {
          finding: v.title,
          kind: "dots",
          measure: v.measure ?? "",
          across: [],
          acrossName: "",
          rows: [],
          rowIs: v.rowIs ?? "",
          rowsAre: v.rowsAre ?? "",
          strong: v.strong ?? [],
          limit: { value: "", name: "", on: "" },
          title: v.title,
          note: { text: "", on: "", at: "" },
          tested: "",
          file: { table: "", form: offer?.id ?? "", x: "", y: [], by: "" },
        }),
        g = d.show === "none" ? null : d[d.show];
      is(
        `${k}: offered, picked and drawn under its own title`,
        !!offer && g?.recipe.form === "ranges" && g.recipe.origin !== "code" && title(g) === v.title,
        `${offer?.says} | ${d.show} ${g?.recipe.form} | ${g ? title(g) : JSON.stringify(d.misses)}`,
      );
    }
  }
});
