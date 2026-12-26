import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { redrawn } from "../lib/graphs/first";
import { formOf, read } from "../lib/graphs/forms/all";
import { is } from "./graphs";
import { shaped } from "./fixtures/graphs/cases/r16-shape-kit";

/**
 * What the readers take from a page for the sake of the shape, and what they own up to. Each of these was lost without a word once: then the redraw was right by
 * its own account and wrong beside the student's graph.
 */
test("what the readers take from a page for the sake of the shape, and what they own up to", async () => {
  const one = async (name: string) => {
      const [t] = await shaped(name),
        q = redrawn(t!);
      return { T: t!.theirs!, t: t!, q };
    },
    said = (q: Awaited<ReturnType<typeof one>>["q"]): string => ("cant" in q ? q.cant : q.told.join(" "));

  /* Two sets with error bars, one pair standing in one another. */
  for (const name of ["a07-errorline", "two-groups-err"]) {
    const { T, t, q } = await one(name),
      bars = T.places.filter((p) => p.part === "lo" || p.part === "hi").length;
    is(`${name}: both sets are read`, T.sets.map((s) => s.name).join() === "Drug,Placebo" && T.sets.every((s) => s.rows.length === 5));
    is(`${name}: each reading has its own error bar`, bars === 20 && !!t.errors, bars);
    is(`${name}: it is drawn`, "g" in q, said(q));
    if ("g" in q) {
      const svg = layout(q.g, 720).svg,
        tones = new Set([...svg.matchAll(/gx-whisk gx-s-([a-z]+)/g)].map((m) => m[1]));
      is(`${name}: where two error bars run into each other the sets have two shades`, tones.size === 2, ...tones);
    }
  }

  /* A histogram with an empty bin in the middle of it. */
  {
    const { T, q } = await one("a08-sns-hist");
    is("a histogram with an empty bin is read", T.sets[0]!.drawn === "bins" && T.sets[0]!.rows.length === 12);
    is("and drawn", "g" in q, said(q));
  }

  /* Rings laid over two lines as one more set are the lines' own marks. */
  {
    const { T, q } = await one("v1-rings-over");
    is(
      "rings laid over lines are the lines' marks",
      T.sets.length === 2 && T.sets.every((s) => s.drawn === "line with marks"),
      ...T.sets.map((s) => s.drawn),
    );
    is("and drawn as such", "g" in q, said(q));
  }

  /* A row of labels over the plot is about the boxes under it. It isn't a title, and it isn't lost without a word. */
  {
    const { t, q } = await one("v2-row-over");
    is("a row of labels isn't a title", !/n = /.test(`${t.caption ?? ""}${(t.over ?? []).join()}`), t.caption);
    is("and the page says that ours leaves them out", /n = 24.*n = 58.*n = 15/.test(said(q)) && /leaves them out/.test(said(q)), said(q));
  }

  /* Boxes of several widths come out in one, and the page says so. */
  {
    const { q } = await one("v3-box-widths"),
      plain = await one("v2-row-over");
    is("boxes that differ in width are owned up to", "g" in q && /differ in width/.test(said(q)), said(q));
    is("and boxes of one width aren't", !/differ in width/.test(said(plain.q)), said(plain.q));
  }

  /* Sets that nobody named stay as they are, for "Line 1" is no word of theirs. */
  {
    const { q } = await one("b02-err-nolegend");
    is("sets with no name are not given one", "cant" in q && /no name we can read/.test(q.cant), said(q));
  }

  /* A line at nought is part of the graph. */
  {
    const { q } = await one("a05-minus-months");
    is("the line at nought is drawn", "g" in q && !!layout(q.g, 720).scene.shown!.guides.length, said(q));
  }

  /* What stands under the title says what the picture shows. */
  for (const [name, want] of [
    ["v2-row-over", /middle half.*median/],
    ["a05-minus-months", /each point on the line is one reading/i],
    ["x02-xl-smooth", /named where it stands apart/],
  ] as const) {
    const { q } = await one(name),
      line = "g" in q ? formOf("asked")!.count(read(q.g), true) : "";
    is(`${name}: the words under the title fit the picture`, want.test(line ?? ""), line);
  }
  {
    // The same line with no marks on it: nobody can say which places were readings.
    const [t] = await shaped("a05-minus-months"),
      q = redrawn({ ...t!, theirs: { ...t!.theirs!, sets: t!.theirs!.sets.map((s) => ({ ...s, drawn: "line" as const })) } });
    const line = "g" in q ? formOf("asked")!.count(read(q.g), true) : said(q);
    is("a line with no marks isn't said to have points", /runs as it does in the report/.test(line ?? ""), line);
  }
});
