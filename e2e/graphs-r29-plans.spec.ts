import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { read } from "../lib/graphs/forms/all";
import { is } from "./graphs";
import { ask, type Out, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

test("r29-plans", async () => {
  /**
   * Good plans that used to be sent back, 26 December: grades that fell between two, a cloud's two columns named together, a level given in decibels, a ratio said as a
   * percentage, a gap that is only seen the other way round. Each with what still has to be refused. Every project here is made up.
   */
  const html = (g: Checked | undefined, w = 720): string => (g ? figure(g, [w], { id: "q" }).html : ""),
    flat = (g: Checked | undefined): string =>
      html(g)
        .replace(/<[^>]+>/g, " ")
        .replace(/[\s\u00a0]+/g, " "),
    texts = (g: Checked | undefined, cls: string): string[] =>
      [...html(g).matchAll(new RegExp(`<text class="[^"]*${cls}[^"]*"[^>]*>([^<]*)`, "g"))].map((m) => m[1]!.replace(/\u00a0/g, " ").trim()),
    notes = (o: Out): string => (o.g?.recipe.notes ?? []).join(" ").replace(/\u00a0/g, " "),
    title = (o: Out): string => (o.g ? fill(o.g.recipe.title, o.g.recipe) : o.cant),
    key = (o: Out, text: string): string => o.g?.recipe.facts.find((f) => f.text === text)?.key ?? "";

  /* ---------- A grade that fell between two ---------- */
  {
    const rows = [
        ["Dye", "Mordant", "Swatch A", "Swatch B", "Swatch C"],
        ["Madder", "None", "2-3", "3", "3"],
        ["Madder", "Iron", "4-5", "4-5", "4-5"],
        ["Weld", "None", "2", "2-3", "2"],
        ["Weld", "Iron", "3-4", "4", "3"],
      ],
      go = async (how: string, t = "Madder with iron faded least, 4.5 out of 5") =>
        ask(await withFile("swatches.csv", rows, `# Dyes\n\nI scored each swatch from 1 to 5. ${how} Madder with iron averaged 4.5.\n`), {
          kind: "dots",
          title: t,
          finding: "Madder with iron averaged 4.5 out of 5.",
          measure: "Fade score, 1 to 5",
          file: { table: "T1", x: "Dye", by: "Mordant", y: ["Swatch A", "Swatch B", "Swatch C"], how: "average" },
        }),
      o = await go("Where a swatch fell between two steps I wrote both, for example 3-4."),
      v = [...o.v].sort((a, b) => a! - b!).map((x) => x?.toFixed(2));
    is("4-5 is four and a half where the write-up says so", v.join(" ") === "2.17 2.83 3.50 4.50", v.join(" "), o.cant);
    is("each dye keeps both of its mordants", o.v.length === 4, String(o.v.length));
    is("and the student is told how such a cell was read", /half way between the two/.test(notes(o)), notes(o));
    is("the 5 of “out of 5” is the end of the scale and no count", key(o, "5") === "", key(o, "5"));
    const plain = await go("Two people scored each swatch.");
    is("without that sentence 4-5 is no number", !plain.g || !plain.v.includes(4.5), plain.cant || plain.v.join(" "));
  }

  /* ---------- A cloud's two columns ---------- */
  {
    const stars = [["V", "B_V"], ...Array.from({ length: 24 }, (_, i) => [8 + i * 0.4, Math.round(100 * (0.3 + i * 0.03)) / 100])],
      m = await withFile("stars.csv", stars, "# A cluster\n\nI plotted the brightness of 24 stars against their colour.\n"),
      go = (measure: string, y: string[], called = true) =>
        ask(m, {
          kind: "cloud",
          title: "Fainter stars are redder",
          finding: "Fainter stars are redder.",
          measure,
          file: {
            table: "T1",
            y,
            how: "each",
            called: called
              ? [
                  { value: "V", name: "Brightness, V magnitude" },
                  { value: "B_V", name: "Colour, B-V" },
                ]
              : [],
          },
        }),
      names = (o: Out) => (o.g ? `${read(o.g).name("at")} | ${read(o.g).name("v")}` : o.cant),
      top = (o: Out) => Math.max(...o.v.map((v) => v ?? 0));
    const said = go("Brightness (V magnitude) against colour (B-V), for each star", ["V", "B_V"]);
    is("brightness against colour: brightness goes up", top(said) > 8 && /^Colour.*\| Brightness/.test(names(said)), names(said), String(top(said)));
    const other = go("Colour (B-V) against brightness (V magnitude)", ["V", "B_V"]);
    is("colour against brightness: colour goes up", top(other) < 2 && /^Brightness.*\| Colour/.test(names(other)), names(other), String(top(other)));
    const plain = go("Brightness and colour of each star", ["B_V", "V"]);
    is("where the measure doesn't say, the first runs along the bottom", top(plain) > 8, names(plain));
    is("and each scale has the name the plan gives its column", names(plain) === "Colour, B-V | Brightness, V magnitude", names(plain));
  }

  /* ---------- A level in decibels, and a Bode plot ---------- */
  {
    const f = [20, 50, 100, 200, 400, 600, 800, 900, 1000, 1200, 1500, 2000, 4000, 10000],
      rows = [["f_Hz", "in_V", "out_V"], ...f.map((x) => [x, 2, Math.round((2000 * 1) / Math.sqrt(1 + (x / 950) ** 4)) / 1000])],
      go = async (low: string, how: string, t: string) =>
        ask(await withFile("filter.csv", rows, `# Filter\n\nThe measured -3 dB frequency, interpolated between readings, was 948 Hz. ${how}\n`), {
          kind: "lines",
          title: t,
          finding: "The cut-off was 948 Hz.",
          measure: "Output as a percentage of input, %",
          acrossName: "Frequency, Hz",
          limit: { low, high: low, name: "-3 dB level", on: "values" },
          file: { table: "T1", x: "f_Hz", y: "out_V", over: "in_V", times: "100", how: "each" },
        }),
      bode = await go("70.7", "Figure 2 is the Bode magnitude plot.", "The filter cuts off at 948 Hz"),
      logs = (o: Out) => (o.g?.recipe.set?.log as string | undefined) ?? "";
    is("70.7% is the -3 dB level the write-up names", !!bode.g, bode.cant);
    is("a Bode plot has its frequencies on a scale of tens", logs(bode) === "along", logs(bode));
    is(
      "the write-up's own cut-off stands large where the line crosses",
      texts(bode.g, "gx-[bf]").some((t) => /^9 ?48 Hz|^948 Hz/.test(t)),
      texts(bode.g, "gx-[bf]").join(" | "),
    );
    const plainly = await go("70.7", "Figure 2 is the gain at each frequency.", "The filter cuts off at 948 Hz");
    is("without that word the scale stays plain", !!plainly.g && logs(plainly) === "", logs(plainly), plainly.cant);
    const measured1 = await go("70.7", "Figure 2 is the Bode magnitude plot.", "Above 1000 Hz the filter cuts signals");
    is("a frequency that was measured isn't ringed as a crossing", !!measured1.g && !/\bgx-ring\b/.test(html(measured1.g)), measured1.cant);
    const wrong = await go("60", "Figure 2 is the Bode magnitude plot.", "The filter cuts off at 948 Hz");
    is("60% is no -3 dB level", !wrong.g && /nowhere in the source/.test(wrong.cant), wrong.cant);
  }

  /* ---------- A ratio said as a percentage ---------- */
  {
    const rows = (last: number) => [
        ["week", "planned", "earned"],
        [1, 1000, 980],
        [2, 3000, 2800],
        [3, 6000, 5300],
        [4, 9500, 8100],
        [5, 13000, last],
      ],
      go = async (said: string, last = 9100) =>
        ask(await withFile("cost.csv", rows(last), `# Refit\n\nBy week 5 the work was behind the plan. ${said}\n`), {
          kind: "lines",
          title: "The refit had done 84% of planned work by week 5",
          finding: "The refit had done 84% of its planned work by week 5.",
          measure: "Value of the work, £",
          acrossName: "Week",
          file: { table: "T1", x: "week", y: ["planned", "earned"], how: "each" },
        }),
      yes = await go("The schedule index SPI was 0.84.", 10920),
      lines = await go("Nobody worked out how far.", 10920),
      chance = await go("A test gave p = 0.84."),
      metres = await go("The new beam is 0.84 m deep.");
    is("84% is the write-up's index of 0.84", !!yes.g, yes.cant);
    is("the two lines bear it out by themselves", !!lines.g, lines.cant);
    is("a chance of 0.84 is no share", !chance.g, title(chance));
    is("nor are 0.84 metres", !metres.g, title(metres));
  }

  /* ---------- The other way round ---------- */
  {
    const rows: (string | number)[][] = [["person", "task", "music", "score"]];
    let k = 0;
    for (const [task, music, v] of [
      ["Words", "Silence", 14],
      ["Words", "Songs", 11],
      ["Patterns", "Silence", 12],
      ["Patterns", "Songs", 11.5],
    ] as const)
      for (const d of [-1, 0, 1, 0]) rows.push([`P${++k}`, task, music, v + d]);
    const m = await withFile(
        "recall.csv",
        rows,
        "# Recall\n\nWith songs people recalled 11.0 words and in silence 14.0. For patterns it was 11.5 and 12.0.\n",
      ),
      go = (t: string) =>
        ask(m, {
          kind: "sides",
          title: t,
          finding: "Songs cut the words recalled by 3.0 and the patterns by 0.5.",
          measure: "Items recalled",
          file: { table: "T1", x: "task", by: "music", y: "score", how: "average" },
        }),
      o = go("Songs cut words recalled by 3.0, patterns by only 0.5");
    is(
      "a gap within each task gives each task a row",
      !!o.g && read(o.g).col("name")!.levels!.join(" ") === "Words Patterns",
      o.cant || read(o.g!).col("name")!.levels!.join(" "),
    );
    const asked = go("In silence people recalled 14.0 words");
    is("a title that stands as it was asked for keeps its rows", !!asked.g && read(asked.g).col("name")!.levels!.includes("Silence"), asked.cant);
    is("and one whose number is nowhere is sent back either way", !go("Songs cut words recalled by 5.2").g);
  }

  /* ---------- Which number a percentage can't be ---------- */
  {
    const rows = [
        ["age", "women", "men"],
        ["65-74", 100, 95],
        ["75-84", 80, 63],
        ["85 and over", 60, 30],
      ],
      m = await withFile("ages.csv", rows, "# Ages\n\nOf 1,585 patients 428 were 65 or older, 27% of patients.\n"),
      o = ask(m, {
        kind: "sides",
        title: "27% of patients are 65 or older",
        finding: "27% of patients are 65 or older.",
        measure: "Patients",
        file: { table: "T1", x: "age", y: ["women", "men"], how: "each" },
      });
    is("27% of patients is a share, and not how many more women than men there are", !!o.g && !/pct/.test(key(o, "27%")), key(o, "27%"), o.cant);
  }

  /* ---------- Two reasons why rows aren't there ---------- */
  {
    const rows: (string | number)[][] = [["person", "group", "months"]];
    for (let i = 0; i < 8; i++) rows.push([`A${i}`, "Employed", 10 + (i % 3)], [`B${i}`, "Unemployed", 12 + (i % 3)]);
    rows.push(["B9", "Unemployed", 60], ["B10", "Unemployed", ""]);
    const o = ask(
      await withFile(
        "survey.csv",
        rows,
        "# Sentences\n\nI removed one with no answer and one who entered 60 months, which was outside the range given, leaving 16. The unemployed averaged 12.9 months.\n",
      ),
      {
        kind: "dots",
        title: "The unemployed got 12.9 months",
        finding: "The unemployed averaged 12.9 months.",
        measure: "Sentence, months",
        file: { table: "T1", x: "group", y: "months", how: "average" },
      },
    );
    is(
      "both rows that aren't there are counted together",
      /2 rows are left out: 1 as the write-up says, and 1 with nothing under/.test(notes(o)),
      notes(o),
      o.cant,
    );
    is("under the picture too", /2 of 18 readings left out/.test(flat(o.g)), flat(o.g).slice(-400));
  }
});
