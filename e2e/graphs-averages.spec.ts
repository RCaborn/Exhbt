import { test } from "@playwright/test";
import { join } from "node:path";
import { copied } from "../lib/graphs/copied";
import { layout, speak, table, type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { sketch } from "../components/graphs/draw/sketch";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { PLOT_LIMITS, PlotDataSchema, RecipeSchema } from "../lib/graphs/recipe";
import { kindOf } from "../lib/graphs/spread";
import { file } from "./fixtures/graphs/cases/book";
import { covered, faults } from "./fixtures/graphs/cases/clear";
import { edited, inView, seen } from "./fixtures/graphs/cases/forms-kit";
import { LOOKS } from "./fixtures/graphs/cases/looks";
import { is } from "./graphs";
import { SMALL } from "./fixtures/graphs/cases/where";
import { ans } from "./fixtures/graphs/cases/messy";
import { AVERAGES } from "./fixtures/graphs/cases/ranges/averages";

/** Averages with their spread: read however a table writes it, drawn as a thin line through the mark, named in words, and never where every reading is drawn. */
test("averages with a spread: what the range is, drawn and said", async () => {
  for (const [t, k] of [
    ["SD", "sd"],
    ["s.d.", "sd"],
    ["std", "sd"],
    ["Std. Deviation", "sd"],
    ["reading_sd", "sd"],
    ["\u03c3", "sd"],
    ["SE", "se"],
    ["std.error", "se"],
    ["S.E.M.", "se"],
    ["95% CI", "ci"],
    ["conf.low", "ci"],
    ["\u00b1", "pm"],
    ["Uncertainty (s)", "pm"],
    ["RSD %", null],
    ["CV", null],
    ["Sedge", null],
    ["Side", null],
    ["Used", null],
    ["Standard", null],
    ["Cities", null],
    ["Terror", null],
  ] as const)
    is(`"${t}" is ${k ?? "no spread"}`, kindOf(t) === k, String(kindOf(t)));

  const lines = (h: string) => (h.match(/gx-whisk/g) ?? []).length,
    each = (g: Checked, w: number) => /<p class="gx-each">(.*?)<\/p>/.exec(figure(g, [w], { id: "a" }).html)?.[1] ?? "";
  const NAMED = { sd: /one standard deviation/, se: /one standard error/, ci: /9\d% (?:sure|confidence)/, pm: /\u00b1 the project gives/ };
  for (const [k, v] of Object.entries(AVERAGES)) {
    const { paper } = await planOf(v.files.map((f) => file(f.name, f.text))),
      c = copied(v.a, paper),
      out = c.plan?.rows.flatMap((r) => r.cells.flatMap((q) => (q ? [q.out] : []))) ?? [];
    is(
      `${k}: ${v.kind ? "every number has its spread" : "nothing is taken for a spread"}`,
      out.length > 0 && out.every((o) => (o?.kind ?? null) === v.kind),
      JSON.stringify(out),
    );
    if (v.first)
      is(`${k}: how far each way`, Math.abs(out[0]!.below - v.first[0]) + Math.abs(out[0]!.above - v.first[1]) < 1e-9, JSON.stringify(out[0]));
    if (v.conf)
      is(
        `${k}: how sure`,
        out.every((o) => o!.conf === v.conf),
        JSON.stringify(out[0]),
      );
    const d = graphOf(paper.m, paper, v.a),
      g = d.plain;
    if (!g) {
      is(`${k}: is drawn`, false, d.show);
      continue;
    }
    is(`${k}: keeps`, RecipeSchema.safeParse(g.recipe).success && PlotDataSchema.safeParse(g.data).success);
    for (const w of [340, 720]) {
      is(
        `${k}: at ${w} the line is ${v.kind ? "drawn and named" : "not there"}`,
        v.kind
          ? lines(figure(g, [w], { id: "a" }).html) > 0 && NAMED[v.kind].test(each(g, w))
          : !lines(figure(g, [w], { id: "a" }).html) && !/thin/i.test(each(g, w)),
        each(g, w),
      );
      is(`${k}: at ${w} ${PLOT_LIMITS.seenWords} words at most`, inView(g, w) <= PLOT_LIMITS.seenWords, `${inView(g, w)} ${seen(g, w)}`);
    }
    for (const w of [320, 340, 520, 720])
      for (const { name, look } of LOOKS) {
        const L = layout(g, w, { id: "a", look }),
          bad = [...faults(L, look.wide), ...covered(L, look.wide)];
        is(`${k}: clear at ${w} in ${name}`, !bad.length, [...new Set(bad)].slice(0, 4).join(" | "));
        is(
          `${k}: marks in the frame at ${w} in ${name}`,
          L.hits.x.every((x) => x >= 0 && x <= w),
        );
      }
    if (!v.kind) continue;
    is(
      `${k}: a tile and the small drawing have none, with no words there to name it`,
      !lines(layout(g, 300, { height: 225, words: false, id: "t" }).svg) && !lines(JSON.stringify(sketch(g) ?? "")),
    );
    is(
      `${k}: heard as well as seen`,
      NAMED[v.kind].test(speak(g, layout(g, 720, { id: "a" }).scene.marked())) &&
        NAMED[v.kind].test(/aria-label="([^"]*)"/.exec(layout(g, 720, { id: "a" }).svg)?.[1] ?? ""),
    );
    is(
      `${k}: the hidden table has each`,
      (table(g).match(v.kind === "ci" ? /\(\d[\d.]* to \d[^<)]*\)/g : /\u00b1 \d/g) ?? []).length === out.length,
      table(g).slice(0, 400),
    );
    is(
      `${k}: a press gives it`,
      v.kind === "ci" ? / to /.test(layout(g, 720, { id: "a" }).hits.read(0).title) : /\u00b1/.test(layout(g, 720, { id: "a" }).hits.read(0).title),
      layout(g, 720, { id: "a" }).hits.read(0).title,
    );
    // A number typed over keeps its spread, and the line moves with it.
    const y = g.recipe.y[0]!,
      col = g.data!.cols.find((q) => q.name === y)!,
      e = edited(g, { part: y, row: 0, to: (col.v![0]! / 10 ** (col.dp ?? 0)) * 0.8 });
    is(
      `${k}: an edit moves the line`,
      lines(layout(e, 720, { id: "a" }).svg) === lines(layout(g, 720, { id: "a" }).svg) &&
        layout(e, 720, { id: "a" }).svg !== layout(g, 720, { id: "a" }).svg,
    );
    const short = {
      ...g,
      data: {
        ...g.data!,
        cols: g.data!.cols.map((q) => (q.out ? { ...q, out: { ...q.out, below: q.out.below.map((b, i) => (i ? b : null)) } } : q)),
      },
    };
    is(
      `${k}: one without its own and none is drawn or named`,
      !lines(layout(short, 720, { id: "a" }).svg) && !/thin/i.test(each(short, 720)),
      each(short, 720),
    );
  }

  /* Every reading is drawn, so the spread is there to be seen. */
  const pick = (n: number, mid: number) => Array.from({ length: n }, (_, i) => (mid + ((i * 7) % 11) * 0.5 - 2.5).toFixed(1)),
    rows = [
      ["Clay", 12.4],
      ["Loam", 19.8],
      ["Sand", 9.1],
    ].flatMap(([s, m]) => pick(15, m as number).map((h) => `${s},${h}`));
  {
    const v = AVERAGES.beside!,
      mean = (s: string) => {
        const q = rows.filter((r) => r.startsWith(s)).map((r) => Number(r.split(",")[1]));
        return (q.reduce((a, b) => a + b, 0) / q.length).toFixed(1);
      },
      text = v.files[0]!.text.replace("12.4 |", `${mean("Clay")} |`)
        .replace("19.8 |", `${mean("Loam")} |`)
        .replace("9.1 |", `${mean("Sand")} |`),
      a = {
        ...v.a,
        rows: v.a.rows.map((r) => ({ ...r, values: [mean(r.name)] })),
        title: `Bean plants grew tallest in loam, ${mean("Loam")} cm on average`,
      };
    const { paper } = await planOf([file("report.md", text), file("plants.csv", `soil,height_cm\n${rows.join("\n")}`)]),
      d = graphOf(paper.m, paper, a),
      g = d.every;
    is("with the readings in a file, every one is drawn", d.show === "every" && !!g, d.show);
    if (g) is("and none has a line for its spread", !lines(figure(g, [720], { id: "a" }).html) && !/thin (?:upright )?line/i.test(seen(g)), seen(g));
    if (d.plain) is("the averages alone still have theirs", lines(figure(d.plain, [720], { id: "a" }).html) > 0);
  }

  /* A spread too short to come out past its own dot is told behind the press. */
  {
    const v = AVERAGES.line!,
      text = v.files[0]!.text.replace(/\| [\d.]+ \|$/gm, "| 0.2 |"),
      { paper } = await planOf([file("report.md", text)]),
      g = graphOf(paper.m, paper, v.a).plain;
    is(
      "a tiny spread isn't drawn or named, and is told",
      !!g &&
        !lines(figure(g, [340, 720], { id: "a" }).html) &&
        !/thin/i.test(each(g, 720)) &&
        /One standard deviation is shorter than most of the dots/.test(figure(g, [720], { id: "a" }).html),
      g ? each(g, 720) : "",
    );
  }

  /* Too many words with the writer's note: the note waits behind the press, and what the thin line is stays. */
  {
    const v = AVERAGES.many!,
      { paper } = await planOf(v.files.map((f) => file(f.name, `${f.text}\n\nI ran on the treadmill until I was out of breath.\n`))),
      g = graphOf(paper.m, paper, { ...(v.a as object), note: { text: "On the treadmill until out of breath", on: "Running", at: "" } }).plain;
    is(
      "a note gives way to the words for the spread",
      !!g?.recipe.note && inView(g) <= 40 && inView(g, 340) <= 40 && /thin line/i.test(each(g, 720)),
      g ? `${g.recipe.note} | ${inView(g)} ${each(g, 720)}` : "",
    );
  }

  /* A chart in the report keeps its own error bars, and nothing there says what they are. */
  {
    const { readFileSync } = await import("node:fs"),
      bytes = new Uint8Array(readFileSync(join(SMALL, "report-charts.docx"))),
      { paper } = await planOf([{ name: "report-charts.docx", bytes }]),
      t = paper.m.tables.find((q) => q.cols.some((c) => c.errorOf))!,
      a = ans(
        "dots",
        "Sprint time, s",
        Array.from({ length: t.n }, (_, i) => [t.cols[0]!.raw[i]!, t.cols[1]!.raw[i]!]),
        { row: "warm-up/warm-ups", title: "Sprints were quickest after the 15 min warm-up", strong: ["15 min"] },
      );
    const c = copied(a, paper),
      out = c.plan?.rows.map((r) => r.cells[0]?.out);
    is(
      "error bars out of a chart",
      !!out?.length && out.every((o) => o?.kind === "pm") && out[2]!.below === 0.15,
      JSON.stringify([out, t.cols.map((q) => q.raw)]),
    );
  }
});
