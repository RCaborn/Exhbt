import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { find, normalAt } from "../lib/graphs/forms/agree-read";
import { formOf } from "../lib/graphs/forms/all";
import { read } from "../lib/graphs/forms";
import { recounted } from "../lib/graphs/recount";
import { drawn, edited, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { NOT, TABLES } from "./fixtures/graphs/cases/agree/tables";
import { is } from "./graphs";
import "./fixtures/graphs/cases/book";
import "../lib/graphs/graph5";

/** Two ways of measuring one thing: found however a file holds them, never offered for before and after, and each picture through everything a form keeps. */
test("the agree form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const F = formOf("agree")!,
    title = (g: NonNullable<ReturnType<typeof drawn>>) => fill(g.recipe.title, g.recipe),
    near = (a: number, b: number, by = 0.06) => Math.abs(a - b) <= by;
  const all = Object.fromEntries(
    await Promise.all(
      Object.entries(TABLES).map(async ([k, v]) => {
        const m = await material(`${k}.csv`, v.rows, v.report);
        return [k, { v, m, g: drawn("agree", m, { strong: [], ...v }), p: m.tables.flatMap((t) => find(t, m))[0] }] as const;
      }),
    ),
  );
  const fact = (k: string, key: string) => F.facts(read(all[k]!.g!)).find((f) => f.key === key)!;

  /* what is found, and which is taken from which */
  is("the reference is taken from the watch", all.watch!.p?.theA === "the chest strap" && all.watch!.p.theB === "the wrist watch");
  is(
    "a watch that lost its reading has no line, and the page says so",
    all.watch!.g!.recipe.notes!.some((n) => /only one of the two/.test(n)) && fact("watch", "n").value === 35,
  );
  is("two markers need no more than their headings", all.markers!.p?.kind === "raters" && all.markers!.p.far === 5);
  is("a long table with a note on top", all.lidar!.p?.parts.by === "How" && fact("lidar", "n").value === 26 && fact("lidar", "mean").value > 0);
  is("a model is too high or too low, whichever column comes first", all.model!.p?.a === "Actual" && all.model!.p.theB === "the model");
  is("a file that gives only what was left over", all.resid!.p?.parts.left !== undefined && all.resid!.p.a === "Measured");
  is("a rent that isn't one thing measured twice is no pair", all.model!.p?.parts.was === "actual_rent_gbp");
  is("how far is too far, in the write-up's own number", all.observers!.p?.far === 2 && all.lidar!.p?.far === 2 && all.watch!.p?.far === undefined);
  {
    const D = [3, 5, 1, -2, 4, 6, 0, 3, 2, 4],
      rows = D.map((d, i) => [`K${i}`, 100 + i * 3, 100 + i * 3 + d]),
      m = await material(
        "a.csv",
        [["id", "tape cm", "laser cm"], ...rows],
        "# Two tools\n\nThe laser read higher than the tape. How far apart are the two methods?",
      ),
      g = drawn("agree", m, { title: "The laser read 2.6 cm higher than the tape", strong: [] })!,
      V = F.facts(read(g));
    is(
      "the average and the limits, by hand",
      near(V.find((f) => f.key === "mean")!.value, 2.6) &&
        near(V.find((f) => f.key === "low")!.value, 2.6 - 1.96 * 2.4129) &&
        near(V.find((f) => f.key === "high")!.value, 2.6 + 1.96 * 2.4129),
      JSON.stringify(V.slice(0, 3)),
    );
    is("and the title stands", /2\.6 cm/.test(title(g)));
    const back = await material(
      "b.csv",
      [["id", "tape cm", "laser cm"], ...rows],
      "# Two tools\n\nLimits of agreement ran from -7.3 cm to 2.1 cm, taking the laser from the tape.",
    );
    is("the write-up's own limits settle which is taken from which", find(back.tables[0]!, back)[0]?.b === "Tape");
  }
  is(
    "where a normal spread puts a share of the readings",
    [
      [0.5, 0],
      [0.975, 1.959964],
      [0.001, -3.090232],
      [0.84134, 0.99998],
    ].every(([p, z]) => near(normalAt(p!), z!, 1e-4)),
  );
  is(
    "readings set against a normal spread",
    all.waits!.p?.kind === "normal" && all.bolts!.p?.b === "Length" && fact("bolts", "out").value <= 4 && fact("waits", "out").value > 12,
    `${fact("waits", "out").value} ${fact("bolts", "out").value}`,
  );

  /* what isn't two ways of measuring */
  for (const [k, v] of Object.entries(NOT)) {
    const m = await material(`${k}.csv`, v.rows, v.report),
      o = m.tables.flatMap((t) => F.offers(t, m));
    is(`${k}: nothing is offered`, !o.length, o.map((q) => q.says).join());
  }
  for (const [k, v] of Object.entries(all)) {
    const o = v.m.tables.flatMap((t) => F.offers(t, v.m));
    is(`${k}: an offer of 14 words at most`, o.length > 0 && o.every((q) => q.says.split(/\s+/).length <= 14), o.map((q) => q.says).join());
  }

  /* each picture, under each title a student could give, and never under one that isn't so */
  for (const [k, { v, m, g }] of Object.entries(all)) {
    keeps(k, g, k === "lidar" ? {} : { /* a title with no number of the picture's: one cell can't turn an average round */ spare: ["edit"] });
    is(`${k}: the title given stands`, !!g && title(g) === v.title, g ? `${title(g)} ${g.recipe.misses?.join()}` : "");
    for (const t of v.also) {
      const q = drawn("agree", m, { strong: [], ...v, title: t });
      is(`${k}: "${t}" stands`, !!q && title(q) === t, q ? `${title(q)} | ${q.recipe.misses?.join()}` : "");
    }
    for (const t of v.not) {
      const q = drawn("agree", m, { strong: [], ...v, title: t });
      is(`${k}: "${t}" doesn't`, !!q && title(q) !== t, q?.recipe.misses?.join());
    }
  }
  is("a gap that grows is drawn as one that grows", /at 1\d\d bpm/.test(seen(all.watch!.g!)) && !/on average/.test(seen(all.watch!.g!)));
  is("19 in 20, said in words", /19 in 20/.test(seen(all.lidar!.g!)));
  is("what is allowed is counted", /of 26/.test(seen(all.lidar!.g!)));
  {
    const g = drawn("agree", all.lidar!.m, { ...all.lidar!.v, strong: ["T107"], note: { text: "ivy on the trunk", on: "T107" } })!;
    keeps("a case with a note", g);
    is("its name and its note stand by it", /T107/.test(seen(g)) && /ivy on the trunk/.test(seen(g)), seen(g));
  }
  {
    const g = all.observers!.g!,
      G = read(g),
      V = G.val("now"),
      W = G.val("was");
    let e = g;
    for (let i = 0; i < G.n; i++) e = edited(e, { part: "now", row: i, to: W[i]! + 1 + (V[i]! - W[i]!) * 0.1 });
    is("an edit that turns the average round takes the title down", !/smaller/.test(title(recounted(e))), title(recounted(e)));
  }
  /* a finished table in the write-up alone, and from an answer that names the offer, through graphOf, as a real one arrives */
  {
    const { file } = await import("./fixtures/graphs/cases/book"),
      { graphOf, planOf } = await import("../lib/graphs/graph5"),
      cell = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? "")),
      md = ([h, ...r]: (string | number)[][]) => [h!, h!.map(() => "---"), ...r].map((q) => `| ${q.join(" | ")} |`).join("\n");
    const road = async (k: string, files: Parameters<typeof planOf>[0], v: (typeof TABLES)[string]) => {
      const { paper } = await planOf(files),
        offer = (paper.offers ?? []).find((o) => o.form === "agree"),
        d = graphOf(paper.m, paper, {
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
        `${k}: from the answer to the picture`,
        !!g && g.recipe.form === "agree" && fill(g.recipe.title, g.recipe) === v.title,
        `${d.show} ${g?.recipe.form} ${g ? fill(g.recipe.title, g.recipe) : ""}`,
      );
    };
    for (const [k, v] of Object.entries(TABLES))
      await road(k, [file(`${k}.csv`, v.rows.map((r) => r.map(cell).join(",")).join("\n")), file("report.md", v.report)], v);
    for (const k of ["salt", "observers"]) {
      const v = TABLES[k]!;
      await road(`${k}, in the write-up alone`, [file("report.md", `${v.report}\n\n${md(v.rows)}\n\nThat is every one of them.`)], v);
    }
  }
});
