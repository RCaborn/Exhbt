import { test } from "@playwright/test";
import { choose, readAll, settle, type Settled } from "../lib/graphs";
import { RecipeSchema, type Pick } from "../lib/graphs/recipe";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { goodWay, levelOf } from "../lib/graphs/lines";
import { softened } from "../lib/graphs/soft";
import { isLeast } from "../lib/graphs/text";
import { is } from "./graphs";

/** The last mends of round four: a row of units, a side question, what a fallen-back graph may carry, names that follow their column, and many names beside a narrow graph. */
test("the last mends of round four", async () => {
  const enc = (t: string) => new TextEncoder().encode(t);
  const read = async (report: string, csv?: string): Promise<Settled> =>
    settle(await readAll([...(csv ? [{ name: "data.csv", bytes: enc(csv) }] : []), { name: "report.md", bytes: enc(report) }]));
  const EMPTY: Pick = { form: "marks", table: "T1", x: "", y: [], by: "", mark: "", also: [], title: "", note: "", tested: "", line: "", names: [] };
  function ask(m: Settled, p: Partial<Pick>) {
    const o = choose(m, { ...EMPTY, ...p }),
      r = o.graph?.recipe,
      title = r ? fill(r.title, r) : "",
      html = o.graph ? [720, 340].map((w) => figure(o.graph!, [w], { id: `u${w}` }).html) : [];
    if (r) is(`stored as it stands: ${title}`, RecipeSchema.safeParse(r).success);
    return { o, r, title, html, why: `${title} | ${r?.form} ${r?.table} ${r?.y.join()} | ${o.misses.map((q) => q.what).join(" / ")}` };
  }
  const words = (h: string) => [...h.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((q) => q[1]!.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&"));

  /* ---------------- a row of units under the headings ---------------- */
  const PONDS = `Pond,Depth,Jan-24,Feb-24,Mar-24,Apr-24,May-24,Jun-24
,m,mg/l P,mg/l P,mg/l P,mg/l P,mg/l P,mg/l P
P1 Mill at the ford,1.2,<0.02,0.05,<0.02,0.04,<0.02,<0.02
P2 Church green east,0.8,0.11,0.12,0.14,0.18,0.22,0.25
P3 School (north side),1.9,0.31,0.33,0.36,0.44,0.52,0.61
P4 Quarry Lane bottom,2.4,0.08,0.09,0.08,0.11,0.12,0.13
P5 Sluice gate north,1.1,0.21,0.20,0.24,0.27,0.31,0.33
P6 Old Dairy yard side,0.7,0.17,0.19,0.18,0.23,0.26,0.29
P7 Meadow by the oak,1.5,0.14,0.13,0.15,0.16,0.19,0.21
P8 Station car park,1.0,0.26,0.28,0.29,0.35,0.41,0.45
P9 Gravel pit far end,3.1,0.05,0.06,0.05,0.07,0.08,0.08
`;
  const PONDS_SAID =
    "# Phosphorus in nine ponds\n\nI sampled nine ponds once a month from January to June and tested the water at school.\n\n## Results\n\nThe safe limit is 0.5 mg/l. Only the school pond went over it, with 0.52 mg/l in May and 0.61 mg/l in June. The stream that feeds the ponds carried 0.05 cumecs in February.\n";
  {
    const m = await read(PONDS_SAID, PONDS),
      wide = m.tables[0]!,
      long = m.tables.find((t) => t.turned)!;
    is("the row of units isn't a pond", wide.n === 9, String(wide.n));
    is(
      "each column has its unit",
      wide.cols.find((c) => c.name === "Depth")?.unit === "m" && wide.cols.filter((c) => /^\w{3}-24$/.test(c.name)).every((c) => c.unit === "mg/l"),
      wide.cols.map((c) => `${c.name} ${c.unit}`).join(),
    );
    const gaps = long.notes.filter((n) => /missing|no number|read less/.test(n));
    is(
      "four months with a hole in each are said once",
      gaps.length === 1 && /P1 Mill at the ford read less than 0\.02 mg\/l in four months/.test(gaps[0]!),
      gaps.join(" "),
    );
    const a = ask(m, { form: "marks", table: "T1", y: ["Jun-24"], by: "Pond", title: "", names: ["Phosphorus, mg/l", "Pond", "sample"] });
    is(
      "and the page says so under the graph",
      a.html.every((h) => /P1 Mill at the ford read less than 0\.02 mg\/l in four months and isn(?:'|\u2019|&#x27;|&#39;)t drawn there/.test(h)),
      a.html[0]?.replace(/<[^>]+>/g, " ").slice(-400),
    );
    is(
      "a name given to one month's column is the measure's when the table is turned",
      a.r?.names[long.turned!.value] === "Phosphorus, mg/l" && a.r?.names[long.turned!.thing] !== "Phosphorus, mg/l",
      JSON.stringify(a.r?.names),
    );
    is(
      "the plain label says what was measured, and never another thing's word",
      /^Phosphorus at each pond|^Phosphorus (?:for|in) each pond/.test(a.title) && !/cumecs/i.test(a.title),
      a.title,
    );
    is(
      "the limit the write-up names is drawn",
      a.html.every((h) => /0\.5 mg\/l/.test(h)),
      a.why,
    );
    const [laptop, phone] = a.html.map(words);
    // Round 7, M8: past six lines a heap of names is no help. The pond the finding is about has its name whole at both widths, and the rest are counted beside their lines.
    for (const [at, t] of [
      ["wide enough", laptop!],
      ["on a phone", phone!],
    ] as const) {
      const all = t.join(" "),
        named = [...PONDS.matchAll(/^(P\d) /gm)].filter((q) => new RegExp(`\\b${q[1]!}\\b`).test(all)).length,
        more = Number(/and (\d+) more/.exec(all)?.[1]);
      is(`${at}, the pond over the limit has its name whole`, all.includes("P3 School (north side)"), t.join(" / "));
      is(`${at}, no more than six ponds are named, and the rest are counted`, named >= 1 && named <= 6 && named + more === 9, `${named} and ${more}`);
    }
  }
  {
    const m = await read(
      "# Shirts\n\nI asked which size people wore.\n",
      "Name,Sex,Size,Age\nJo,m,s,14\nSam,f,m,15\nAli,m,l,15\nBea,f,s,16\nCal,m,m,14\n",
    );
    is("a first row of letters isn't a row of units", m.tables[0]!.n === 5, String(m.tables[0]!.n));
  }

  /* ---------------- a side question, and a comparison turned whole ---------------- */
  {
    const m = await read(
      "# Breaks and recall\n\nTwenty pupils learned a list with a walk or a nap in between, in both orders.\n\n## Result\n\nRecall went from 8.1 to 12.4 words with the walk, and from 8.0 to 9.2 with the nap. I also asked if they wore glasses, but nearly everyone did, so there was nothing to compare.\n",
    );
    const t = "The walk lifted recall more than the nap did";
    const a = ask(m, {
      form: "few",
      table: "S",
      y: ["8.1", "12.4"].map((q) => m.ids(m.said.find((s) => s.text.startsWith(q))!)),
      title: t,
      names: ["Before the walk", "After the walk"],
    });
    is("a side question with nothing to compare leaves the finding's words alone", a.title === t, a.why);
    const n = await read(
        "# My tomatoes\n\nI fed every plant and watered every plant, so I had nothing to compare them with.\n\n## Result\n\nThe plants grew from 20 cm to 61 cm.\n",
      ),
      s = softened("Feeding lifted growth more than watering did", n.sentences.map((q) => q.text).join(" "));
    is("a comparison is turned whole or left", s === null || /^Growth rose more after feeding than after watering$/.test(s), String(s));
  }

  /* ---------------- which side of nothing a limit stands on ---------------- */
  {
    const m = await read(
      "# Rowing and rest\n\nTen rowers did 500 m before and after four weeks of extra sleep. Two goes by the same rower can differ by 0.4 s for no reason.\n\n## Result\n\nA lower time is better here. The mean of the differences was -0.9 s, and 8 of the 10 were quicker.\n",
      `rower,before (s),after (s)\n${[
        [98.2, 97.1],
        [101.4, 100.2],
        [95.0, 94.4],
        [103.3, 101.9],
        [99.1, 99.3],
        [97.6, 96.2],
        [104.0, 102.7],
        [96.8, 96.1],
        [100.5, 99.2],
        [98.9, 99.3],
      ]
        .map((q, i) => `R${i + 1},${q[0]},${q[1]}`)
        .join("\n")}\n`,
    );
    const s = m.said.find((q) => q.text === "0.4"),
      t = m.tables[0]!,
      y = t.cols.find((c) => / minus /.test(c.name))!,
      l = levelOf(m, { form: "marks", table: t.id, y: [y.name], only: [], score: 0 } as never);
    is("what two goes can differ by is a limit on a change", !!s && isLeast(s));
    is("a lower time is better, and the column is in seconds", !!s && goodWay(m, s, y) === -1);
    is(
      "so the limit stands on the quicker side",
      l?.side === "below" && /\u22120\.4 s/.test(l.text),
      JSON.stringify(l && { side: l.side, text: l.text }),
    );
  }

  /* ---------------- words and groups ---------------- */
  {
    const rows = [
        ["None", 5, 21],
        ["1 to 3 hours", 8, 22],
        ["4 to 6 hours", 11, 20],
        ["More than 6 hours", 15, 19],
      ] as const,
      csv = `"How much homework do you do on a normal weekend, about?",Late to bed\n${rows.flatMap(([g, yes, n]) => Array.from({ length: n }, (_, i) => `${g},${i < yes ? "Yes" : "No"}`)).join("\n")}\n`;
    const m = await read(
        "# Homework and bedtime\n\n82 pupils answered.\n\n## Result\n\n15 of the 19 who did more than 6 hours went to bed late, against 5 of the 21 who did none.\n",
        csv,
      ),
      t = m.tables[0]!,
      col = t.cols.find((c) => /Late/.test(c.name))!.name,
      x = t.cols[0]!.name;
    const f = m.facts.find((q) => q.kind === "share" && q.conds.some((c) => c.value === "More than 6 hours") && q.value > 50),
      a = ask(m, {
        form: "shares",
        x,
        y: [col],
        mark: f?.id ?? "",
        title: "More homework goes with more late nights",
        names: ["Weekend homework", "Late to bed", "pupil"],
      });
    is('"more homework" doesn\'t name the group "More than 6 hours"', a.title === "More homework goes with more late nights", a.why);
    const b = ask(m, { form: "shares", x, y: [col], mark: f?.id ?? "", title: "", names: ["Weekend homework", "Late to bed", "pupil"] });
    is(
      "a question for a heading gives its short name to the label",
      !/How much homework/.test(b.title) && /weekend homework/i.test(b.title),
      b.title,
    );
    is(
      'a note can\'t open with "than"',
      !ask(m, {
        form: "shares",
        x,
        y: [col],
        mark: f?.id ?? "",
        title: "More homework goes with more late nights",
        note: "than pupils who did none",
        names: [],
      }).r?.note,
    );
  }

  /* ---------------- three averages asked for, and a file of something else ---------------- */
  {
    const log = Array.from({ length: 120 }, (_, i) =>
      [i * 10, 21 + 38 * (1 - Math.exp(-i / 30)), 21 + 26 * (1 - Math.exp(-i / 25)), 21 + 31.9 * (1 - Math.exp(-i / 18))]
        .map((v) => v.toFixed(1))
        .join(","),
    );
    const m = await read(
      "# Lagging a pipe\n\nThree pipes ran side by side at the same power.\n\nTable 1. Steady state\n\n| Lagging | T pipe |\n|---|---|\n| 5 mm | 57.6 °C |\n| 10 mm | 46.7 °C |\n| 20 mm | 52.4 °C |\n\nThe 10 mm pipe ran coolest, at 46.7 °C. It never passed the 55 °C limit, and only the 5 mm pipe did.\n",
      `Time,lagging 5mm,lagging 10mm,lagging 20mm\ns,°C,°C,°C\n${log.join("\n")}\n`,
    );
    const t = m.tables.find((q) => q.from.kind === "doc-table")!,
      s = m.said.find((q) => q.text.startsWith("46.7"))!,
      y = t.cols.find((c) => /T pipe/.test(c.name))!.name;
    is(
      "a number the sentence gives to 10 mm isn't the average of the 20 mm column",
      !m.facts.some((f) => f.kind === "mean" && f.cols[0] === "lagging 20mm" && f.meets.some((h) => h.s === s)),
      m.facts
        .filter((f) => f.meets.some((h) => h.s === s))
        .map((f) => f.words)
        .join(" / "),
    );
    const a = ask(m, {
      form: "marks",
      table: t.id,
      y: [y],
      mark: m.ids(s),
      title: `The middle thickness ran coolest, at {${m.ids(s)}}`,
      names: ["Pipe temperature, °C", "Lagging"],
    });
    is("the title's number is in the picture under it", a.html.length > 0 && a.html.every((h) => words(h).some((w) => w.includes("46.7"))), a.why);
  }

  /* ---------------- a note that is a sentence starts like one ---------------- */
  {
    const m = await read(
        "# Light in four rooms\n\nI measured each room before and after the new blinds.\n\n## Result\n\nThree of the four rooms were brighter. The kitchen reached 410 lux.\n",
        "room,before,after\nKitchen,250,410\nStudy,180,260\nHall,90,140\nAttic,310,290\n",
      ),
      f = m.facts.find((q) => q.text.startsWith("410"));
    const a = ask(m, {
      form: "marks",
      table: "T1",
      y: ["before", "after"],
      by: "room",
      title: "New blinds made three rooms brighter",
      note: f ? `the kitchen reached {${f.id}}` : "the kitchen did best",
      names: [],
    });
    is(
      "it has a capital where it stands alone",
      !a.r?.note || a.html.every((h) => !words(h).some((w) => /^the kitchen/.test(w))),
      a.html.map((h) => words(h).join(" / ")).join(" || "),
    );
  }
});
