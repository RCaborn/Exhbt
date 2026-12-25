import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { counted } from "../components/graphs/draw/counted";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { truer } from "../lib/graphs/truer";
import { uncoded } from "../lib/graphs/coded";
import { mend } from "../lib/graphs/mend";
import { sayCol } from "../lib/graphs/table";
import { is } from "./graphs";

/** Codes and headings in the write-up's words, what one mark is, and the title code writes when nobody else's stands. Every file here is made up. */
test("codes", async () => {
  const enc = new TextEncoder(),
    file = (name: string, text: string) => ({ name, bytes: enc.encode(text) }),
    read = async (md: string, csv: string, name = "data.csv") => {
      const { paper } = await planOf([file("report.md", md), file(name, csv)]);
      return paper;
    };
  type P = Awaited<ReturnType<typeof read>>;
  const T = (p: P) => p.m.tables[0]!,
    levels = (p: P, col: string) => (T(p).cols.find((c) => c.name === col)?.levels ?? []).join(" / "),
    head = (p: P, col: string) => {
      const t = T(p);
      return sayCol(t, col);
    },
    say = (p: P, col: string) => T(p).cols.find((c) => c.name === col)?.say ?? sayCol(T(p), col);
  const rows = (n: number, f: (i: number) => (string | number)[]) => Array.from({ length: n }, (_, i) => f(i).join(",")).join("\n"),
    wob = (i: number, k = 1) => ((((i * 7919) % 11) - 5) / 5) * k;
  const eq = (name: string, got: unknown, want: unknown) => is(name, got === want, `got ${String(got)}, wanted ${String(want)}`);

  /* ---- codes ---- */
  {
    // One thing there and not there.
    const p = await read(
      "# Does shade cloth keep lettuce cool?\n\nHalf of the beds had shade cloth and half had none. Shade kept the beds cooler. With shade the mean was 21 degrees.\n",
      `bed,cover,temp\n${rows(24, (i) => [i + 1, i % 2 ? "SHA" : "NOSHA", 24 - (i % 2) * 3 + wob(i)])}`,
    );
    eq("SHA and NOSHA", levels(p, "cover").split(" / ").sort().join(" / "), "With shade / Without shade");
  }
  {
    // A bracket after the words.
    const p = await read(
      "# Which queue moved faster?\n\nI timed the single snake queue (layout A) and the row of separate queues (layout B) at the canteen. Layout A was quicker.\n",
      `n,layout,wait\n${rows(20, (i) => [i + 1, i % 2 ? "A" : "B", 60 + (i % 2 ? 0 : 20) + wob(i, 4)])}`,
    );
    is(
      "A and B are said in words or left alone together",
      /^(?:A \/ B|B \/ A)$/.test(levels(p, "layout")) || /[a-z]{4}.*\/.*[a-z]{4}/.test(levels(p, "layout")),
      levels(p, "layout"),
    );
  }
  {
    // Another column says what each code is.
    const p = await read(
      "# Salt in the bread\n\nI baked four doughs with more salt each time and measured the rise.\n",
      `dough,salt %,rise mm\n${rows(24, (i) => [`D${(i % 4) + 1}`, (i % 4) * 0.5, 60 - (i % 4) * 6 + wob(i)])}`,
    );
    is("D1 to D4 are their salt", /0/.test(levels(p, "dough")) && !/D1/.test(levels(p, "dough")), levels(p, "dough"));
  }
  {
    // The initials of words the write-up spells out.
    const p = await read(
      "# Revision and sleep\n\nPupils slept normally or after total sleep deprivation (TSD), and others had partial sleep deprivation (PSD). Recall was worse after total sleep deprivation.\n",
      `pupil,night,recall\n${rows(20, (i) => [`p${i + 1}`, i % 2 ? "TSD" : "PSD", 14 - (i % 2) * 4 + wob(i)])}`,
    );
    is(
      "TSD and PSD",
      /Total sleep deprivation/i.test(levels(p, "night")) && /Partial sleep deprivation/i.test(levels(p, "night")),
      levels(p, "night"),
    );
  }
  // Near misses.
  {
    const p = await read(
      "# Blood groups and donation\n\nWe asked 24 donors their blood group and counted their visits.\n",
      `donor,blood,visits\n${rows(24, (i) => [`d${i + 1}`, i % 2 ? "A" : "B", 3 + (i % 5)])}`,
    );
    eq("a blood group is its letter", levels(p, "blood").split(" / ").sort().join(" / "), "A / B");
  }
  {
    const p = await read(
      "# Vitamins\n\nJuice was kept a week. I measured vitamin C each day.\n",
      `jar,kind,amount\n${rows(20, (i) => [i + 1, i % 2 ? "Orange" : "Apple", 30 + wob(i)])}`,
    );
    eq("words stay as they are", levels(p, "kind").split(" / ").sort().join(" / "), "Apple / Orange");
  }
  {
    const p = await read(
      "# Two teams\n\nThe PRO team and the PEN team ran. The project was short and the penalty rule was new, and the protocol was strict.\n",
      `runner,team,time\n${rows(20, (i) => [`r${i + 1}`, i % 2 ? "PRO" : "PEN", 60 + wob(i)])}`,
    );
    is("a cut-off with two readings is left", /PRO|Pro/.test(levels(p, "team")) && /PEN|Pen/.test(levels(p, "team")), levels(p, "team"));
  }
  {
    const p = await read(
      "# Five ponds\n\nI sampled ponds P1 to P5 and tested the water. Rain fell twice.\n",
      `pond,rain mm,ph\n${rows(25, (i) => [`P${(i % 5) + 1}`, (i * 3) % 7, 7 + wob(i, 0.3)])}`,
    );
    is("a column that differs within one pond doesn't name it", /P1/.test(levels(p, "pond")), levels(p, "pond"));
  }

  /* ---- headings ---- */
  {
    const p = await read(
      "# How fast is the library wifi?\n\nI ran speed tests on two floors. The mean download was 41 Mbit/s upstairs and 22 Mbit/s downstairs.\n",
      `test,floor,download_mbps\n${rows(24, (i) => [i + 1, i % 2 ? "upstairs" : "downstairs", (i % 2 ? 41 : 22) + wob(i, 3)])}`,
    );
    const c = T(p).cols.find((q) => q.name === "download_mbps")!;
    eq("mbps is a unit", c.unit, "Mbit/s");
    eq("and the heading is the rest", head(p, "download_mbps").toLowerCase(), "download");
  }
  {
    const p = await read(
      "# Sharing in the sandpit\n\nChildren could give stickers away. Donations fell over the rounds: the mean donation was 6 stickers at first and 2 stickers at the end.\n",
      `child,round,donation_stickers\n${rows(40, (i) => [`c${(i % 10) + 1}`, Math.floor(i / 10) + 1, 6 - Math.floor(i / 10) + (i % 3)])}`,
    );
    eq("a donation, in stickers", say(p, "donation_stickers").toLowerCase(), "donation, stickers");
  }
  {
    const p = await read(
      "# Skipping lessons\n\nPupils missed between 0 and 9 lessons in the term. Missed lessons went with lower marks.\n",
      `pupil,missed_lessons,mark\n${rows(20, (i) => [`p${i + 1}`, i % 10, 70 - (i % 10) * 2 + wob(i)])}`,
    );
    is("missed lessons stay whole", !/,/.test(say(p, "missed_lessons")), say(p, "missed_lessons"));
  }
  {
    const p = await read(
      "# What does heat loss do to a flask?\n\nEvery flask loses heat. I logged heat loss from three lids; the lids shed different heats.\n",
      `lid,loss\n${rows(18, (i) => [["cork", "steel", "none"][i % 3]!, 10 + (i % 3) * 5 + wob(i)])}`,
    );
    is("loss is heat loss", /heat loss/i.test(say(p, "loss")), say(p, "loss"));
  }
  {
    const p = await read("# A high rate of pay\n\nI asked 18 people their rate.\n", `person,rate\n${rows(18, (i) => [`p${i + 1}`, 10 + wob(i)])}`);
    is("a high rate is only a rate", !/high/i.test(say(p, "rate")), say(p, "rate"));
  }

  {
    const p = await read(
      "# Odds of passing\n\nPeople with more experience passed more often. Experience mattered, and an experienced driver had odds 2.1 times as high.\n",
      "term,Exp\nMale,1.2\nLessons,2.1\nAge,0.9\nCity,1.4\nManual,1.7",
    );
    is("a sum's shorthand is no word", !/experience/i.test(say(p, "Exp")), say(p, "Exp"));
  }
  {
    const p = await read(
      "# How far do foxes roam?\n\nI tracked foxes and logged how far each one went.\n",
      "fox,dist\n1,2.2\n2,2.1\n3,1.9\n4,3.4\n5,1.7",
    );
    eq("dist alone could be two words", say(p, "dist"), "dist");
  }
  {
    const p = await read(
      "# How far do foxes roam?\n\nI tracked foxes. The distance was 2 km on most nights.\n",
      "fox,dist\n1,2.2\n2,2.1\n3,1.9\n4,3.4\n5,1.7",
    );
    eq("dist is the distance the write-up speaks of", say(p, "dist").toLowerCase(), "distance");
  }
  {
    const p = await read("# Two beds\n\nI counted worms in bed A and bed B after rain.\n", "day,Bed A,Bed B\n1,4,7\n2,5,6\n3,4,8\n4,6,9\n5,3,7");
    eq("two columns keep two names", `${say(p, "Bed A")} / ${say(p, "Bed B")}`, "Bed A / Bed B");
  }
  {
    const p = await read(
      "# Two cameras\n\nOne used the plain setting (camera A) and one had extra light and colour changes added (camera B).\n",
      `n,camera,score\n${rows(20, (i) => [i + 1, i % 2 ? "A" : "B", 60 + wob(i, 4)])}`,
    );
    is("half of a pair of things is no name", !/colour changes/i.test(levels(p, "camera")), levels(p, "camera"));
  }
  {
    const p = await read(
      "# Which rope lasts?\n\nRopes frayed at different rates. Hemp frayed first and nylon frayed last. Participants pulled each one.\n",
      "rope,Fray time,Part\nHemp,3,1\nNylon,9,2\nJute,4,3\nSisal,5,4\nCotton,6,5",
    );
    eq("a word isn't a cut-off of its own past tense", say(p, "Fray time"), "Fray time");
    eq("nor a part a participant", say(p, "Part"), "Part");
  }
  {
    const p = await read(
      "# Four troughs\n\nI weighed the feed in four troughs each morning.\n",
      `trough,day,feed kg,left kg\n${rows(16, (i) => ["ABCD"[Math.floor(i / 4)]!, (i % 4) + 1, 6 + Math.floor(i / 4) * 0.2, (2 + wob(i, 0.4)).toFixed(1)])}`,
    );
    eq("what was measured in a trough isn't its name", levels(p, "trough"), "A / B / C / D");
  }
  {
    const p = await read(
      "# Who went where\n\nPupils changed clubs at half term.\n",
      "Went from,Went to,Pupils\nChess,Art,4\nArt,Drama,6\nDrama,Chess,3\nChess,Drama,5\nArt,Chess,2",
    );
    eq("little words stay in a heading", `${say(p, "Went from")} / ${say(p, "Went to")}`, "Went from / Went to");
  }

  /* ---- what one mark is ---- */
  eq(
    "teachers' dashes are the teachers'",
    counted("37 teachers, one dash each, taller for a stronger answer.", "37 teachers answered six statements", ["statement", "statements"], [], [])
      .over,
    "One dash per teacher, taller for a stronger answer.",
  );
  eq(
    "a row's own dots stay the row's",
    counted("64 students, one dot each.", "64 students, half of them new, in one school", ["student", "students"], [], []).over,
    "One dot per student.",
  );
  eq("people", counted("41 people, one dash each.", "41 people rated each of five signs", ["sign", "signs"], [], []).over, "One dash per person.");
  eq(
    "a count said nowhere else stays",
    counted("37 teachers, one dash each.", "one school", ["statement", "statements"], [], []).over,
    "37 teachers, one dash each.",
  );
  {
    const text = "I weighed 48 loaves over a week. One loaf fell on the floor and was left out of the averages.";
    eq("one left out", truer("48 loaves over one week", text, "Mean weight, g").line, "47 of 48 loaves over one week");
  }
  {
    const text = "We filmed 60 crossings. Three crossings were too dark and are not included in the analysis.";
    eq("three left out", truer("60 crossings, two cameras", text, "Time to cross, s").line, "57 of 60 crossings, two cameras");
  }
  {
    const text = "I asked 80 residents. Two residents had no postcode and were left out of the map.";
    eq("left out of something else", truer("80 residents, one street", text, "Share who were happy, %").line, "80 residents, one street");
  }
  {
    const text = "I weighed 48 loaves. One loaf was much heavier and I kept it in.";
    eq("kept in", truer("48 loaves over one week", text, "Mean weight, g").line, "48 loaves over one week");
  }
  {
    const text = "Three of the runs were excluded before I had 30 runs to analyse.";
    eq("taken away before the count", truer("30 runs on one track", text, "Mean time, s").line, "30 runs on one track");
  }
  {
    const text = "I tried four glues on three woods. Each pairing had five joints.";
    eq("each pairing", truer("Four glues, five joints each", text, "").line, "Four glues, five joints for each pairing");
  }
  {
    const text = "I tried four glues. Each glue had five joints.";
    eq("each glue is as it says", truer("Four glues, five joints each", text, "").line, "Four glues, five joints each");
  }
  {
    const text = "I sowed four seeds in six pots.";
    eq("nothing says otherwise", truer("Four seeds, six pots each", text, "").line, "Four seeds, six pots each");
  }
  {
    const text = "Two ovens, three trays each. Each tray had three rolls.";
    eq("another number of another thing", truer("Two ovens, three trays each", text, "").line, "Two ovens, three trays each");
  }
  const answer = (o: Record<string, unknown>) => ({
    finding: "",
    kind: "dots",
    measure: "",
    across: [],
    acrossName: "",
    rows: [],
    rowIs: "",
    rowsAre: "",
    strong: [],
    limit: { value: "", name: "", on: "" },
    title: "",
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "" },
    ...o,
  });
  {
    const p = await read(
      "# Which glaze cracks?\n\nFor each glaze I fired three small tiles at 1000 degrees and three at 1100, and scored the cracks.\n",
      `glaze,kiln,tile,cracks\n${rows(24, (i) => [["clear", "white", "blue", "green"][i % 4]!, i % 8 < 4 ? 1000 : 1100, "ABC"[Math.floor(i / 8)]!, 2 + (i % 4) + (i % 3)])}`,
    );
    eq("a row is a tile", T(p).rowName, "tile");
  }
  {
    const p = await read(
      "# Marking essays\n\nEach essay was scored by three raters.\n",
      `essay,rater,score\n${rows(30, (i) => [`e${Math.floor(i / 3) + 1}`, (i % 3) + 1, 50 + (i % 9)])}`,
    );
    is("a row isn't the rater", T(p).rowName !== "rater", T(p).rowName);
  }

  /* ---- an answer's codes ---- */
  const said = (md: string) => ({ s: [{ text: md, low: md.toLowerCase(), at: 0.5, under: "", wary: false }] }),
    un = (md: string, o: Record<string, unknown>) => uncoded(mend(answer(o))!, said(md).s);
  {
    const a = un("People used the old map (design A) and the new map (design B).", {
      kind: "pairs",
      across: ["Design A, old map", "Design B, new map"],
      rows: [
        { name: "Tom", values: ["3", "4"] },
        { name: "Ann", values: ["5", "6"] },
      ],
      measure: "Time, s",
      title: "The new map was quicker",
      strong: ["Design B, new map"],
    });
    eq("keys lose their letters", a.across.join(" / "), "Old map / New map");
    eq("and so does what is dark", a.strong[0], "New map");
  }
  {
    const a = un("Two maps.", {
      kind: "pairs",
      across: ["Design A, old map", "Design B, new map"],
      rows: [
        { name: "Tom", values: ["3", "4"] },
        { name: "Ann", values: ["5", "6"] },
      ],
      measure: "Time, s",
      title: "Design B was quicker",
    });
    eq("not where the title says the letter", a.across[1], "Design B, new map");
  }
  {
    const a = un("I worked out the signal-to-noise ratio (SNR) of each phone.", {
      rows: [
        { name: "Red phone", values: ["3"] },
        { name: "Blue phone", values: ["4"] },
      ],
      measure: "SNR in a quiet room",
    });
    eq("capitals are spelt out", a.measure, "Signal-to-noise ratio in a quiet room");
  }
  {
    const a = un("Work was recorded as an area under a curve (AUC).", {
      rows: [
        { name: "Tea", values: ["3"] },
        { name: "Milk", values: ["4"] },
      ],
      measure: "Mean sugar over two hours (AUC), mmol",
    });
    eq("a code in brackets goes", a.measure, "Mean sugar over two hours, mmol");
  }
  {
    const o = {
        rows: [
          { name: "Week 1, wet", values: ["3"] },
          { name: "Week 2, dry", values: ["4"] },
        ],
        measure: "Rain, mm",
      },
      a = un("It rained.", o);
    eq("weeks keep their numbers", a.rows[0]!.name, "Week 1, wet");
  }
  {
    const a = un("Nobody says what it is.", {
      rows: [
        { name: "Red", values: ["3"] },
        { name: "Blue", values: ["4"] },
      ],
      measure: "QXR of the wall",
    });
    eq("a code nobody explains stays", a.measure, "QXR of the wall");
  }

  /* ---- the title code writes ---- */
  const title = (p: P, a: unknown) => {
      const d = graphOf(p.m, p, a),
        g = d.show === "none" ? undefined : d[d.show];
      return { g, d, t: g ? fill(g.recipe.title, g.recipe) : "" };
    },
    NONE = answer({ kind: "none" });
  const avg = (l: number[]) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1),
    W = Array.from({ length: 40 }, (_, i) => Number(((i % 2 ? 19 : 15) + wob(i, 2)).toFixed(1))),
    wet = avg(W.filter((_, i) => i % 2)),
    dry = avg(W.filter((_, i) => !(i % 2)));
  {
    const p = await read(
        `# Do snails grow faster on the damp wall?\n\n## Results\nI measured the width of 40 snails. Snails on the damp wall averaged ${wet} mm and snails on the dry wall averaged ${dry} mm.\n`,
        `snail,wall,width_mm\n${W.map((w, i) => [i + 1, i % 2 ? "damp" : "dry", w].join(",")).join("\n")}`,
        "snails.csv",
      ),
      q = title(p, undefined);
    is(
      "two groups are said with their averages",
      /damp/.test(q.t) && /dry/.test(q.t) && (q.t.match(/\d/g) ?? []).length > 3 && !/ by /.test(q.t),
      q.t,
    );
    is("nobody is asked", !q.d.questions.length, q.d.questions.join(" "));
    if (q.g) is("and drawn", figure(q.g, [340, 720]).html.length > 500);
  }
  {
    const p = await read(
        "# Does stirring help sugar dissolve?\n\nI stirred five cups at each of four speeds. The mean time fell from 60.2 s at speed 1 to 30.2 s at speed 4.\n",
        `speed,cup,time_s\n${rows(20, (i) => [(i % 4) + 1, Math.floor(i / 4) + 1, (60 - (i % 4) * 10 + wob(i)).toFixed(1)])}`,
      ),
      q = title(p, undefined);
    is("steps are said end to end or not at all", !q.g || /(?:fell from|as )/.test(q.t) || !/ by /.test(q.t), q.t);
  }
  {
    // The title of an answer that gave other numbers isn't put over code's own graph.
    const p = await read(
        "# Are hill sheep leaner?\n\nI weighed 40 sheep and measured their height. Sheep on the hill averaged 48.9 kg and sheep in the valley averaged 61.0 kg. Hill sheep had less weight for their height.\n",
        `sheep,place,weight_kg,height_cm\n${rows(40, (i) => [i + 1, i % 2 ? "hill" : "valley", ((i % 2 ? 49 : 61) + wob(i, 3)).toFixed(1), 60 + (i % 5)])}`,
      ),
      q = title(
        p,
        answer({
          title: "Hill sheep were leaner for their height",
          measure: "Weight for height",
          rows: [
            { name: "Hill", values: ["9.99"] },
            { name: "Valley", values: ["8.88"] },
          ],
        }),
      );
    is("another measure's title isn't borrowed", !/leaner/.test(q.t), q.t);
  }
});
