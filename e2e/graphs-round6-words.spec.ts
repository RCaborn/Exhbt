import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { askAgain, graphOf, lookAt, planOf } from "../lib/graphs/graph5";
import { countWords, figure } from "../components/graphs/draw/figure";
import { fewer, fill, typeset } from "../components/graphs/draw/text";
import { layout, speak } from "../components/graphs/draw";
import { rng } from "./fixtures/graphs/cases/round5-random";
import { book } from "./fixtures/graphs/cases/book";

/**
 * Words that stay true: how sure a title is, what a share is called, how a unit is written, and the lines code puts under
 * a graph. Every project here is made up. Each case reads what a reader sees: the title, the words on the drawing and the lines under it.
 */
test("words that stay true", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 700));
  const file = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) });
  const base = {
    finding: "",
    acrossName: "",
    rowIs: "",
    rowsAre: "",
    across: [] as string[],
    strong: [] as string[],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "" },
  };
  type D = ReturnType<typeof graphOf>;
  type G = NonNullable<D["plain"]>;
  type A = { answer?: string; wrong?: string; better?: string };
  type P = Awaited<ReturnType<typeof planOf>>["paper"];
  const undone = (s: string) =>
    s
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|\u2019/g, "'")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const html = (g: G | undefined | null, w = 720) => (g ? figure(g, [w]).html : ""),
    part = (s: string, re: RegExp) => [...s.matchAll(re)].map((m) => undone(m[1]!)).filter(Boolean);
  /** The words on the drawing, the lines in view under it, and those behind the press. */
  const texts = (g: G | undefined | null, w = 720) => part(html(g, w), /<text[^>]*>([\s\S]*?)<\/text>/g),
    under = (g: G | undefined | null, w = 720) => part(html(g, w), /<figcaption[^>]*>([\s\S]*?)<details/g).join(" "),
    press = (g: G | undefined | null, w = 720) => part(html(g, w), /<li>([\s\S]*?)<\/li>/g),
    above = (g: G | undefined | null, w = 720) => part(html(g, w), /<p class="gx-each">([\s\S]*?)<\/p>/g).join(" ");
  /** How many words are in view: all but the table and what waits behind the press. */
  const inView = (g: G | undefined | null, w = 720) =>
    countWords(
      html(g, w)
        .replace(/<ul>[\s\S]*?<\/ul>/g, " ")
        .replace(/<div class="gx-sr">[\s\S]*$/, " "),
    );
  const heads = (g: G | undefined | null, w = 720) => part(html(g, w), /<h3[^>]*>([\s\S]*?)<\/h3>/g).join(" ");
  /** Everything a reader can come to, the table and the words read aloud among it. */
  const whole = (g: G | undefined | null, w = 720) => (g ? `${undone(html(g, w))} ${undone(speak(g))}` : "");
  /** The finished title, the same on a phone and a laptop. */
  /** The title with the doubt that stands in a line of its own under it. */
  const told = (g: G | undefined | null): string => `${title(g)}${g?.recipe.chance ? ", maybe by chance" : ""}`;
  const title = (g: G | undefined | null): string => {
    if (!g) return "";
    const t = undone(fill(g.recipe.title, g.recipe));
    return heads(g) === heads(g, 340) && heads(g).replace(/\s/g, "") === t.replace(/\s/g, "") ? t : `[${heads(g)}] is not [${t}]`;
  };
  /** The graph after a second look that found every line true but those in `over`, by part. */
  function looked(paper: P, answer: unknown, over: Record<string, A> = {}): D {
    paper.looks = true;
    const ask = lookAt(paper, answer);
    return graphOf(
      paper.m,
      paper,
      answer,
      undefined,
      ask
        ? { lines: ask.lines.map((l, i) => ({ line: i + 1, check: "", answer: "true", wrong: "", better: "", ...(over[l.part] ?? {}) })) }
        : undefined,
    );
  }
  const table = (head: string[], rows: string[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
  const paperOf = async (head: string[], rows: string[][], prose: string): Promise<P> =>
    (await planOf([file("report.md", `${prose}\n\n${table(head, rows)}`)])).paper;
  /** False for "Seen in the graph alone", with the title cut where the look cuts it. */
  const cutTo = (better: string): Record<string, A> => ({ shown: { answer: "false", wrong: "the second half isn't in the graph", better } });

  /* ================ how sure a title is ================ */
  /* ---- seven runners, with music and without ---- */
  const RH = ["Runner", "Without music, s", "With music, s"],
    RR = [
      ["Asha", "81", "77"],
      ["Bilal", "74", "75"],
      ["Cerys", "90", "84"],
      ["Dev", "79", "78"],
      ["Erin", "86", "80"],
      ["Femi", "77", "79"],
      ["Greta", "83", "80"],
    ];
  const RP =
    "Seven runners ran 400 m twice, once with music and once without. They were quicker with music, by 2.4 s on average. With seven runners we can't say music did it: the gap could be chance. Asha gained 4 s and Erin 6 s. They also drank less water, 210 ml against 260 ml.";
  const run = (title: string, more: Record<string, unknown> = {}) => ({
    ...base,
    kind: "pairs",
    measure: "Time for 400 m, s",
    across: ["Without music", "With music"],
    rowIs: "runner",
    rowsAre: "runners",
    rows: RR.map((r) => ({ name: r[0]!, values: r.slice(1) })),
    tested: "7 runners, with music and without",
    title,
    ...more,
  });
  const runs = await paperOf(RH, RR, RP);
  {
    const cut = (t: string, better: string, more = {}, say = title) => say(looked(runs, run(t, more), cutTo(better)).plain),
      Q = "Runners were quicker with music";
    // The look cuts the half a graph can't show, and that half is the student's own doubt.
    for (const end of [
      ", maybe only by chance",
      ", but it could be luck",
      ", though seven is too few to tell",
      ", perhaps because they had warmed up",
      ", but that is not proven",
      ", so nobody can say why",
      ", but it might be the weather",
      ", and it may be chance",
      " but the gap is not clear",
    ]) {
      /* A doubt about chance goes under the title, and one about anything else stays in it. */ const luck = /chance|luck/.test(end),
        got = cut(`${Q}${end}`, Q, {}, luck ? told : title);
      is(`a doubt stays: "${end.trim()}"`, got === (luck ? `${Q}, maybe by chance` : `${Q}${end}`), got);
    }
    is(
      "the half with no doubt in it goes, and the doubt stays",
      cut(`${Q} and drank less, maybe by chance`, Q, {}, told) === `${Q}, maybe by chance`,
      cut(`${Q} and drank less, maybe by chance`, Q, {}, told),
    );
    // Halves that hold no doubt are cut as they were.
    for (const end of [
      " and drank less water",
      ", and could carry a bottle",
      ", and in May they drank less",
      ", and beat chance",
      ", which is unlikely to be chance",
      ", while they drank less",
    ])
      is(`a half with no doubt goes: "${end.trim()}"`, cut(`${Q}${end}`, Q) === Q, cut(`${Q}${end}`, Q));
    // The look puts another title in its place.
    const put = (t: string, better: string, more = {}, say = title) =>
      say(looked(runs, run(t, more), { title: { answer: "false", wrong: "a number", better } }).plain);
    is(
      "a better title takes the doubt over",
      put("Asha was 5 s quicker with music, maybe by chance", "Asha was 4 s quicker with music", {}, told) ===
        "Asha was 4 s quicker with music, maybe by chance",
      put("Asha was 5 s quicker with music, maybe by chance", "Asha was 4 s quicker with music", {}, told),
    );
    is(
      "a title whose doubt alone was taken out stands",
      put("Music may have made runners quicker", "Music made runners quicker") === "Music may have made runners quicker",
      put("Music may have made runners quicker", "Music made runners quicker"),
    );
    is(
      "a doubt inside the verb isn't lost with it",
      /^Asha was 4 s quicker with music, (?:perhaps|maybe)/.test(put("Music may have made Asha 5 s quicker", "Asha was 4 s quicker with music")),
      put("Music may have made Asha 5 s quicker", "Asha was 4 s quicker with music"),
    );
    is(
      "the half two titles share keeps the doubt that closed it",
      put("Asha gained 4 s with music and Erin 6 s, maybe by chance", "Asha gained 4 s with music and Erin 6.3 s, maybe by chance", {}, told) ===
        "Asha gained 4 s with music, maybe by chance",
      put("Asha gained 4 s with music and Erin 6 s, maybe by chance", "Asha gained 4 s with music and Erin 6.3 s, maybe by chance", {}, told),
    );
    is(
      "a better title for one with no doubt stands as the look gave it",
      put("Asha was 5 s quicker with music", "Asha was 4 s quicker with music") === "Asha was 4 s quicker with music",
      put("Asha was 5 s quicker with music", "Asha was 4 s quicker with music"),
    );
    is(
      "a doubt the write-up goes against gives way",
      put(`${Q}, maybe by chance`, Q, { tested: "7 runners; unlikely to be chance" }) === Q,
      put(`${Q}, maybe by chance`, Q, { tested: "7 runners; unlikely to be chance" }),
    );
    is("a true title is left as it is", title(looked(runs, run(Q)).plain) === Q);
  }
  /* ---- with no second look: a cause turned into "after", and a wrong number taken out ---- */
  {
    const alone = await paperOf(RH, RR, `${RP} There was no control group.`),
      t = told(graphOf(alone.m, alone, run("Music made runners quicker, maybe by chance")).plain);
    is("a doubt stays at the end when a cause becomes a time", t === "Runners were quicker after music, maybe by chance", t);
    const plain1 = title(graphOf(alone.m, alone, run("Music made runners quicker")).plain);
    is("a cause with no doubt becomes a time as it did", plain1 === "Runners were quicker after music", plain1);
    const bare = await paperOf(RH, RR, RP),
      n = told(graphOf(bare.m, bare, run("Runners were quicker with music, by 9.7 s, maybe by chance")).plain);
    is("a wrong number goes and the doubt stays", !/9\.7/.test(n) && (/maybe by chance$/.test(n) || !/quicker/.test(n)), n);
  }

  /* ---- a title is as sure as the line about the test ---- */
  const DOUBT = "7 runners, with music and without; the gap could be chance";
  {
    const t = (over: Record<string, unknown>, title1: string, p = runs, a: any = run, say = title) => say(looked(p, a(title1, over)).plain),
      Q = "Runners were quicker with music";
    for (const tested of [
      DOUBT,
      "7 runners; may be luck",
      "Seven runners is too few to tell",
      "7 runners; the difference might be down to chance",
      "7 runners; the gap is not significant",
      "7 runners; it could easily have happened by chance",
    ])
      is(`the title says so too: "${tested}"`, t({ tested }, Q, runs, run, told) === `${Q}, maybe by chance`, t({ tested }, Q, runs, run, told));
    for (const tested of [
      "7 runners; unlikely to be chance",
      "7 runners; only just unlikely to be chance",
      "7 runners, with music and without",
      "7 runners; no test for chance",
      "7 runners; the gap is too big to be chance",
      "7 runners; the other gaps could be chance",
      "7 runners; the water gap could be chance",
    ])
      is(`the title stands: "${tested}"`, t({ tested }, Q) === Q, t({ tested }, Q));
    for (const same of [
      "Runners were as quick with music as without",
      "Music made no difference to runners' times",
      "Music did not clearly make runners quicker",
      "Music did not slow the runners",
      "Runners were quicker with music, perhaps by luck",
      "Every runner finished in under 91 s",
      "The gain shrank to 1 s once Cerys was left out",
    ])
      is(`no doubt is added to "${same}"`, t({ tested: DOUBT }, same) === same.replace(", perhaps by luck", ""), t({ tested: DOUBT }, same));
    // The other drawings: dots, lines and shares.
    const beds = await paperOf(
        ["Bed", "Lettuce weight, g"],
        [
          ["Full sun", "212"],
          ["Half shade", "241"],
          ["Full shade", "188"],
        ],
        "I grew lettuce in three beds. Half shade gave the heaviest heads, 241 g on average. With four heads in a bed the gap could be luck.",
      ),
      bed = {
        ...base,
        kind: "dots",
        measure: "Lettuce weight, g",
        rowIs: "bed",
        rowsAre: "beds",
        rows: [
          ["Full sun", "212"],
          ["Half shade", "241"],
          ["Full shade", "188"],
        ].map(([name, v]) => ({ name: name!, values: [v!] })),
        strong: ["Half shade"],
        title: "Half shade gave the heaviest lettuces",
        tested: "Three beds of four heads; the gap could be luck",
      };
    is(
      "dots: the doubt is under the title",
      told(looked(beds, bed).plain) === "Half shade gave the heaviest lettuces, maybe by chance",
      told(looked(beds, bed).plain),
    );
    const jars = await paperOf(
        ["Jar", "Day 1", "Day 3", "Day 5", "Day 7"],
        [
          ["Salt water", "0.4", "1.1", "1.9", "2.6"],
          ["Tap water", "0.3", "0.8", "1.2", "1.5"],
        ],
        "Nails rusted faster in salt water, 2.6 g against 1.5 g by day 7. I had one jar of each, so the difference could be chance.",
      ),
      jar = {
        ...base,
        kind: "lines",
        measure: "Rust, g",
        across: ["1", "3", "5", "7"],
        acrossName: "Day",
        rowIs: "jar",
        rowsAre: "jars",
        rows: [
          { name: "Salt water", values: ["0.4", "1.1", "1.9", "2.6"] },
          { name: "Tap water", values: ["0.3", "0.8", "1.2", "1.5"] },
        ],
        strong: ["Salt water"],
        title: "Nails rusted faster in salt water than in tap water",
        tested: "One jar of each; the difference could be chance",
      };
    is(
      "lines: the doubt is under the title",
      told(looked(jars, jar).plain) === "Nails rusted faster in salt water than in tap water, maybe by chance",
      told(looked(jars, jar).plain),
    );
    const signs = await paperOf(
        ["Sign", "Picked it up", "People"],
        [
          ["Words only", "9", "60"],
          ["Picture", "16", "60"],
        ],
        "More people picked up a leaflet by the picture sign, 16 of 60 against 9 of 60. A difference that size could be chance.",
      ),
      sign = {
        ...base,
        kind: "shares",
        measure: "People who picked up a leaflet, out of 60",
        across: ["Picked it up", "People"],
        rowIs: "sign",
        rowsAre: "signs",
        rows: [
          { name: "Words only", values: ["9", "60"] },
          { name: "Picture", values: ["16", "60"] },
        ],
        title: "More people took a leaflet by the picture sign",
        tested: "60 people at each sign; the gap could be chance",
      };
    is(
      "shares: the doubt is under the title",
      told(looked(signs, sign).plain) === "More people took a leaflet by the picture sign, maybe by chance",
      told(looked(signs, sign).plain),
    );
    for (const [p, a, n] of [
      [beds, bed, "dots"],
      [jars, jar, "lines"],
      [signs, sign, "shares"],
      [runs, run(`Runners were quicker with music`, { tested: DOUBT }), "pairs"],
    ] as const)
      for (const w of [340, 720]) {
        const g = looked(p, a).plain!;
        is(`${n}: forty words at most, ${w}`, inView(g, w) > 5 && inView(g, w) <= 40, String(inView(g, w)));
        is(
          `${n}: the doubt is said once, and not in the title`,
          !/chance/.test(heads(g, w)) &&
            (
              undone(
                figure(g, [w])
                  .html.replace(/<details[\s\S]*?<\/details>|<div class="gx-sr">[\s\S]*$/g, "")
                  .replace(/ aria-label="[^"]*"/g, ""),
              ).match(/chance/g) ?? []
            ).length === 1,
          heads(g, w),
        );
      }
    // Too long to take three more words: the person is asked, and the title stands meanwhile.
    const long = "Five of the seven runners were quicker over 400 m with music on than without it",
      d = looked(runs, run(long, { tested: DOUBT }));
    is(
      "a title with no room for it stands, and the person is asked",
      title(d.plain) === long && d.questions.some((q) => /could be chance/.test(q) && q.includes("Five of the seven")),
      [title(d.plain), d.questions],
    );
    is(
      "one with room isn't asked about",
      !looked(runs, run(Q, { tested: DOUBT })).questions.length,
      looked(runs, run(Q, { tested: DOUBT })).questions,
    );
    // The test line the look throws out proves nothing about the title.
    const out = looked(runs, run(Q, { tested: DOUBT }), { tested: { answer: "unsure", wrong: "the write-up never says so" } });
    is("a line the look couldn't bear out adds no doubt", title(out.plain) === Q, title(out.plain));
    const mended = looked(runs, run(Q, { tested: "7 runners; unlikely to be chance" }), {
      tested: { answer: "false", wrong: "it could be chance", better: "7 runners; the gap could be chance" },
    });
    is("a line the look put right counts as it now stands", told(mended.plain) === `${Q}, maybe by chance`, told(mended.plain));
  }
  /* ---- Haiku is asked once ---- */
  {
    const ask = "Your write-up says the gap could be chance. Say so in the title.",
      asked = (p: P, looks: boolean, a: unknown) => {
        p.looks = looks;
        return askAgain(a, p) ?? "";
      },
      Q = "Runners were quicker with music";
    for (const looks of [true, false]) {
      is(
        `the follow-up leaves it to code, which prints it, look ${looks}`,
        !asked(runs, looks, run(Q, { tested: DOUBT })).includes(ask),
        asked(runs, looks, run(Q, { tested: DOUBT })),
      );
      is(
        `and not where the title says it, look ${looks}`,
        !asked(runs, looks, run(`${Q}, maybe by chance`, { tested: DOUBT })).includes(ask),
        asked(runs, looks, run(`${Q}, maybe by chance`, { tested: DOUBT })),
      );
      is(
        `nor where chance is unlikely, look ${looks}`,
        !asked(runs, looks, run(Q, { tested: "7 runners; unlikely to be chance" })).includes("could be chance"),
      );
    }
    runs.looks = false;
    const d = graphOf(runs.m, runs, run(Q, { tested: DOUBT }));
    is("without a second look it is said too", told(d.plain) === `${Q}, maybe by chance`, told(d.plain));
  }

  /* ---- the other roads to a title: a second answer, every reading, a file's own view, dates, and a long line about the test ---- */
  {
    const Q = "Runners were quicker with music",
      two = (a: string, b: string, more: Record<string, unknown> = {}, say = told) => {
        runs.looks = false;
        return say(graphOf(runs.m, runs, run(a, { rows: RR.map((r) => ({ name: r[0]!, values: [r[1]!, "99.9"] })) }), run(b, more)).plain);
      };
    is(
      "a second answer keeps the first one's doubt",
      two("Most of the seven runners who ran with the music on were quicker, maybe only by chance", "Most runners were quicker with the music on") ===
        "Most runners were quicker with the music on, maybe by chance",
      two("Most of the seven runners who ran with the music on were quicker, maybe only by chance", "Most runners were quicker with the music on"),
    );
    is(
      "a second answer that drops nothing but the doubt gives it back",
      two(`${Q}, though seven is too few to tell`, Q) === `${Q}, though seven is too few to tell`,
      two(`${Q}, though seven is too few to tell`, Q),
    );
    is(
      "a second answer about something else is left alone",
      two("Swimmers may have tired sooner", Q, {}, title) === Q,
      two("Swimmers may have tired sooner", Q, {}, title),
    );
    is("a second answer to a title with no doubt is left alone", two("Runners drank less", Q, {}, title) === Q);
    is(
      "a doubt the write-up settles isn't carried over",
      two(`${Q}, maybe by chance`, Q, { tested: "7 runners; unlikely to be chance" }) === Q,
      two(`${Q}, maybe by chance`, Q, { tested: "7 runners; unlikely to be chance" }),
    );
    // The line about the test, cut to its sixteen words.
    const foot = (tested: string) => {
      const d = looked(runs, run(Q, { tested }));
      return `${under(d.plain)} ${press(d.plain).join(" ")}`;
    };
    is(
      "a long line about the test keeps the clause on chance",
      /^7 runners\./.test(
        foot("7 runners, each of them timed twice over 400 m on the same track on two dry days in May, and the gap could be chance"),
      ) &&
        told(
          looked(
            runs,
            run(Q, {
              tested: "7 runners, each of them timed twice over 400 m on the same track on two dry days in May, and the gap could be chance",
            }),
          ).plain,
        ) === `${Q}, maybe by chance`,
      foot("7 runners, each of them timed twice over 400 m on the same track on two dry days in May, and the gap could be chance"),
    );
    is(
      "a long line with no doubt is cut as it was",
      /7 runners, each of them timed twice over 400 m on the same track/.test(
        foot("7 runners, each of them timed twice over 400 m on the same track, on two dry days in May, in the same shoes"),
      ),
      foot("7 runners, each of them timed twice over 400 m on the same track, on two dry days in May, in the same shoes"),
    );
  }
  {
    let q = 7;
    const rnd = () => {
        q = (q * 16807) % 2147483647;
        return q / 2147483647;
      },
      bikes = ["Pedal", "Electric", "Folding"],
      rows = Array.from({ length: 90 }, (_, i) => `${i + 1},${bikes[i % 3]},${([24, 20, 26][i % 3]! + 5 * (rnd() - 0.5)).toFixed(1)}`),
      mean = (k: number) => {
        const l = rows.filter((_, i) => i % 3 === k).map((r) => Number(r.split(",")[2]));
        return (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
      };
    const { paper } = await planOf([
      file("trips.csv", `trip,bike,minutes\n${rows.join("\n")}\n`),
      file(
        "report.md",
        `I timed 90 trips to school on three bikes. The electric bike was quicker, ${mean(1)} minutes on average against ${mean(0)} minutes for the pedal bike. With one rider the gap could be chance.`,
      ),
    ]);
    const Q = "The electric bike was quicker than the pedal bike",
      trip = (tested: string, title = Q) => ({
        ...base,
        finding: Q,
        kind: "dots",
        measure: "Average trip time, minutes",
        rowIs: "bike",
        rowsAre: "bikes",
        rows: bikes.map((name, k) => ({ name, values: [mean(k)] })),
        strong: ["Electric"],
        title,
        tested,
      });
    const sure = looked(paper, trip("90 trips on three bikes")),
      unsure = looked(paper, trip("90 trips on three bikes; the gap could be chance")),
      marks = (g?: G) => (figure(g!, [720]).html.match(/<(?:circle|path|use)\b/g) ?? []).length;
    is(
      "every reading: both pictures carry the doubt",
      !!unsure.every && told(unsure.every) === `${Q}, maybe by chance` && told(unsure.plain) === `${Q}, maybe by chance`,
      [unsure.show, title(unsure.every), title(unsure.plain), unsure.misses.map((m) => m.what)],
    );
    is("every reading: the same picture otherwise", unsure.show === sure.show && marks(unsure.every) === marks(sure.every) && marks(sure.every) > 0, [
      sure.show,
      unsure.show,
    ]);
    is("every reading: a sure one is left alone", title(sure.every) === Q, title(sure.every));
    const own = (tested: string, title = Q) => {
      paper.looks = false;
      return graphOf(paper.m, paper, { ...trip(tested, title), rows: [], file: { table: "T1", form: "marks", x: "", y: ["minutes"], by: "bike" } });
    };
    is(
      "a file's own view says it too",
      told(own("90 trips; the gap could be chance").every) === `${Q}, maybe by chance`,
      told(own("90 trips; the gap could be chance").every),
    );
    is("a file's own view stands where chance is unlikely", title(own("90 trips; unlikely to be chance").every) === Q);
  }
  {
    const { paper } = await planOf([
        file(
          "notes.csv",
          "date,sender\n2 March 1931,Ada\n19 April 1931,Tom\n7 June 1931,Ada\n7 June 1931,Will\n7 June 1931,Nora\n21 June 1931,Tom\n4 July 1931,Ada\n",
        ),
        file(
          "report.md",
          "I read seven notes about the lock closure. The lock was closed on 7 June 1931. Five of the seven notes date from that day on.",
        ),
      ]),
      t = (title1: string) => {
        paper.looks = false;
        return told(
          graphOf(paper.m, paper, {
            ...base,
            finding: title1,
            kind: "dates",
            measure: "Date sent",
            rowIs: "note",
            rowsAre: "notes",
            rows: [],
            title: title1,
            file: { table: "T1", form: "dated", x: "date", y: [], by: "" },
          }).every,
        );
      };
    // The write-up has no word on chance, so since round fifteen the title has none either.
    is(
      "dates put right lose a doubt that the write-up hasn't got",
      t("Most notes came after the 7 June closure, maybe by chance") === "Most notes date from 7 Jun 1931 on",
      t("Most notes came after the 7 June closure, maybe by chance"),
    );
    is(
      "dates put right, with no doubt",
      t("Most notes came after the 7 June closure") === "Most notes date from 7 Jun 1931 on",
      t("Most notes came after the 7 June closure"),
    );
  }

  /* ================ what a scale of shares is called ================ */
  /** The words over a graph of shares, as a reader meets them: on the drawing, at both widths. */
  const overIt = (g: G | undefined | null): string[] => [720, 340].map((w) => (g ? texts(g, w).join(" ").replace(/\s+/g, " ") : ""));
  {
    type R3 = [string, string, string][];
    const shares = async (part: string, whole: string, rows: R3, prose: string, measure = part) => {
      const { paper } = await planOf([file("report.md", `${prose}\n\n${table(["Group", part, whole], rows)}`)]);
      return looked(paper, {
        ...base,
        kind: "shares",
        measure,
        across: [part, whole],
        rowIs: "group",
        rowsAre: "groups",
        rows: rows.map(([name, ...values]) => ({ name, values })),
        title: `${rows[0]![0]} had ${rows[0]![1]} of ${rows[0]![2]}`,
      }).plain;
    };
    const BIG: R3 = [
        ["Before the change", "74", "310"],
        ["After the change", "31", "295"],
      ],
      FEW: R3 = [
        ["Before the change", "9", "16"],
        ["After the change", "4", "16"],
      ];
    for (const [part, whole, want, not] of [
      ["Returned", "Parcels", "Returned, % of parcels", /, of /],
      ["Double faults", "Serves", "Double faults, % of serves", /, of /],
      ["No. of misprints", "Pages", "Misprints, % of pages", /No\. of/],
      ["Passed", "Total", "Passed, % of the total", /% of total/],
      ["Said yes", "Number asked", "Said yes, % of those asked", /number asked/],
      ["Late", "Number of buses", "Late, % of buses", /number of/],
      ["Refunded", "All orders", "Refunded, % of all orders", /, of /],
    ] as const) {
      const t = overIt(await shares(part, whole, BIG, `${part}: 74 of 310 before the change and 31 of 295 after it.`));
      is(
        `a scale in per cent says so: ${want}`,
        t.every((q) => q.includes(want) && !not.test(q) && /100%|50%|\b\d+%/.test(q)),
        t[0]!.slice(0, 160),
      );
    }
    for (const [part, whole, want] of [
      ["Sank", "Boats", "Sank, out of all boats"],
      ["Let in", "All appeals", "Let in, out of all appeals"],
      ["Finished", "Total", "Finished, out of the total"],
      ["Replied", "Number asked", "Replied, out of all those asked"],
    ] as const) {
      const t = overIt(await shares(part, whole, FEW, `${part}: 9 of 16 before the change and 4 of 16 after it.`));
      is(
        `circles have no scale in per cent: ${want}`,
        t.every((q) => q.includes(want) && !/%/.test(q) && !/all all/.test(q)),
        t[0]!.slice(0, 160),
      );
    }
    const own = overIt(
      await shares(
        "No answer",
        "Pupils",
        BIG,
        "Pupils who gave no answer in six lessons were 74 of 310 before the change and 31 of 295 after it.",
        "Pupils who gave no answer in six lessons",
      ),
    );
    is(
      "the measure's own words stand",
      own.every((q) => q.includes("Pupils who gave no answer in six lessons") && !/% of/.test(q)),
      own[0]!.slice(0, 160),
    );
    const none = overIt(await shares("No answer", "Pupils", BIG, "74 of 310 pupils gave no answer before the change and 31 of 295 after it."));
    is(
      '"No answer" keeps its first word',
      none.every((q) => q.includes("No answer, % of pupils")),
      none[0]!.slice(0, 160),
    );
    const twice = overIt(
      await shares("Expert", "Expert parts", BIG, "74 of 310 expert parts went to women before the change and 31 of 295 after it."),
    );
    is(
      "a name that is in the other one isn't said twice",
      twice.every((q) => q.includes("Share of expert parts")),
      twice[0]!.slice(0, 160),
    );
    const few2 = overIt(await shares("Expert", "Expert parts", FEW, "9 of 16 expert parts went to women before the change and 4 of 16 after it."));
    is(
      "nor over circles",
      few2.every((q) => q.includes("Share of expert parts") && !/out of all/.test(q)),
      few2[0]!.slice(0, 160),
    );
    // Circles that print their percentages are in per cent as well, and say so.
    const { paper: pp } = await planOf([
        file(
          "report.md",
          `In the spring 65% finished, 13 of 20. In the autumn it was 35%, 7 of 20.\n\n${table(
            ["Term", "Finished", "Runners"],
            [
              ["Spring", "13", "20"],
              ["Autumn", "7", "20"],
            ],
          )}`,
        ),
      ]),
      printed = overIt(
        looked(pp, {
          ...base,
          kind: "shares",
          measure: "Finished",
          across: ["Finished", "Runners"],
          rowIs: "term",
          rowsAre: "terms",
          rows: [
            { name: "Spring", values: ["13", "20"] },
            { name: "Autumn", values: ["7", "20"] },
          ],
          title: "65% finished in the spring, 35% in the autumn",
        }).plain,
      );
    is(
      "circles with their percentages printed",
      printed.every((q) => q.includes("Finished, % of runners") && /65%/.test(q) && !/out of all/.test(q)),
      printed[0]!.slice(0, 160),
    );
    // Percentages that were copied as they are keep the measure's words.
    const pc = await paperOf(
        ["Year group", "Share who cycle"],
        [
          ["Year 7", "12%"],
          ["Year 9", "19%"],
          ["Year 11", "31%"],
        ],
        "More of the older pupils cycle to school, 31% of Year 11 against 12% of Year 7.",
      ),
      g = looked(pc, {
        ...base,
        kind: "dots",
        measure: "Pupils who cycle to school, %",
        rowIs: "year group",
        rowsAre: "year groups",
        rows: [
          ["Year 7", "12%"],
          ["Year 9", "19%"],
          ["Year 11", "31%"],
        ].map(([name, v]) => ({ name: name!, values: [v!] })),
        title: "More of the older pupils cycle to school",
      }).plain;
    is(
      "a measure in per cent is left as it is",
      overIt(g).every((q) => /Pupils who cycle to school/.test(q) && !/% of/.test(q)),
      overIt(g)[0],
    );
    // So does whatever is no share of anything: a mark out of twenty, a change in per cent, a rate, a strength, and a count beside a total nobody divided by.
    for (const [head, measure, rows, prose] of [
      [
        "Mark",
        "Mark out of 20",
        [
          ["Set 1", "12"],
          ["Set 2", "17"],
          ["Set 3", "9"],
        ],
        "Set 2 had the best mark, 17 out of 20, against 12 for Set 1 and 9 for Set 3.",
      ],
      [
        "Change in rent",
        "Change in rent since 2019, %",
        [
          ["Flats", "4%"],
          ["Houses", "11%"],
          ["Rooms", "7%"],
        ],
        "Rents for houses went up most, 11% since 2019, against 7% for rooms and 4% for flats.",
      ],
      [
        "Errors",
        "Errors per 1,000 words",
        [
          ["Draft 1", "14"],
          ["Draft 2", "9"],
          ["Draft 3", "5"],
        ],
        "The third draft had 5 errors per 1,000 words, the second 9 and the first 14.",
      ],
      [
        "Strength",
        "Vinegar strength, % acid",
        [
          ["Malt", "5.1%"],
          ["Cider", "4.8%"],
          ["Spirit", "6.2%"],
        ],
        "Spirit vinegar was the strongest, at 6.2% acid. Malt had 5.1% and cider 4.8%.",
      ],
      [
        "Goals",
        "Goals in the season",
        [
          ["Rovers", "41"],
          ["Albion", "58"],
          ["Town", "37"],
        ],
        "Albion scored 58 goals in the season, Rovers 41 and Town 37.",
      ],
    ] as const) {
      const p = await paperOf(
          [/^Set/.test(rows[0]![0]) ? "Class" : "Group", head],
          rows.map((r) => [...r]),
          prose,
        ),
        t = overIt(
          looked(p, {
            ...base,
            kind: "dots",
            measure,
            rowIs: "group",
            rowsAre: "groups",
            rows: rows.map(([name, v]) => ({ name, values: [v] })),
            title: prose.split(/[,.] /)[0]!,
          }).plain,
        ),
        said = undone(measure.replace(/, %.*$/, ""));
      is(
        `no share, so its words stand: ${measure}`,
        t.every((q) => q.includes(said) && !/% of|out of all/.test(q)),
        t[0]!.slice(0, 200),
      );
    }
    const leaflet = overIt(
      await shares(
        "Picked it up",
        "People",
        [
          ["Words only", "9", "60"],
          ["Picture", "16", "60"],
        ],
        "By the picture sign 16 of 60 people picked up a leaflet, and by the words 9 of 60.",
        "People who picked up a leaflet, out of 60",
      ),
    );
    is(
      "a measure that says who they are stands, and each row says out of how many",
      leaflet.every(
        (q) =>
          q.includes("People who picked up a leaflet") &&
          q.match(/\bof 60\b/g)?.length === 2 &&
          /\b9\b/.test(q) &&
          /\b16\b/.test(q) &&
          !/% of|out of all/.test(q),
      ),
      leaflet[0]!.slice(0, 200),
    );
    // Every case in a file, yes or no: many of them on a scale in per cent, and a handful as circles.
    const MIX = ["Coir", "Peat", "Bark"],
      seeds = async (n: number) => {
        const rows = Array.from({ length: n }, (_, i) => `${i + 1},${MIX[i % 3]},${Math.floor(i / 3) % 10 < [4, 8, 6][i % 3]! ? "yes" : "no"}`),
          count = (k: number) => [
            rows.filter((r) => r.includes(MIX[k]!) && r.endsWith("yes")).length,
            rows.filter((r) => r.includes(MIX[k]!)).length,
          ];
        const [a, b, c] = [count(0), count(1), count(2)],
          { paper } = await planOf([
            file("seeds.csv", `seed,compost,came up\n${rows.join("\n")}\n`),
            file("report.md", `I sowed ${n} seeds. In coir ${a[0]} of ${a[1]} came up in peat ${b[0]} of ${b[1]} and in bark ${c[0]} of ${c[1]}.`),
          ]);
        return looked(paper, {
          ...base,
          kind: "shares",
          measure: "Came up",
          across: ["Came up", "Seeds"],
          rowIs: "compost",
          rowsAre: "composts",
          rows: [
            { name: "Coir", values: a.map(String) },
            { name: "Peat", values: b.map(String) },
            { name: "Bark", values: c.map(String) },
          ],
          title: `Peat brought up ${b[0]} of ${b[1]} seeds, coir ${a[0]} of ${a[1]}`,
        });
      };
    const some = await seeds(60),
      hundreds = await seeds(300);
    is(
      "many cases, in per cent",
      overIt(hundreds.plain).every((q) => q.includes("Came up, % of seeds")),
      overIt(hundreds.plain)[0],
    );
    is("every reading, as circles", !!some.every && overIt(some.every).every((q) => q.includes("Came up, out of all seeds") && !/%/.test(q)), [
      some.show,
      overIt(some.every)[0],
      overIt(some.plain)[0],
    ]);
    // A share for each week, in three stretches.
    const r = rng(31),
      weekly = Array.from({ length: 24 }, (_, i) => {
        const n = 30 + Math.floor(r() * 20),
          p = i < 8 ? 0.57 : i < 16 ? 0.2 : 0.4;
        return [Math.round(n * (p + 0.1 * (r() - 0.5))), n];
      }),
      sum = (a: number) => [0, 1].map((k) => String(weekly.slice(a, a + 8).reduce((n, q) => n + q[k]!, 0))),
      P = [
        ["Weeks 1 to 8", ...sum(0)],
        ["Weeks 9 to 16", ...sum(8)],
        ["Weeks 17 to 24", ...sum(16)],
      ];
    const { paper } = await planOf([
        file("ferries.csv", `week,crossings late,crossings run\n${weekly.map((q, i) => `${i + 1},${q[0]},${q[1]}`).join("\n")}\n`),
        file("report.md", table(["Weeks", "Crossings late", "Crossings run"], P)),
      ]),
      w = looked(paper, {
        ...base,
        kind: "shares",
        measure: "Crossings late",
        across: ["Crossings late", "Crossings run"],
        rowIs: "stretch",
        rowsAre: "stretches",
        rows: P.map(([name, ...values]) => ({ name: name!, values })),
        title: "Fewer crossings ran late in weeks 9 to 16",
      });
    is(
      "a share for each week, in per cent",
      !!w.every && overIt(w.every).every((q) => q.includes("Crossings late, % of crossings run") && !/share of/.test(q)),
      [w.show, overIt(w.every)[0], w.misses.map((m) => m.what)],
    );
  }

  /* ================ how a unit is written ================ */
  type Row = [string, ...string[]];
  /** A graph of a few rows, straight from the table the project gives them in. */
  const dots = async (
    what: { head: [string, string]; rows: Row[]; prose: string; measure: string; title: string },
    more: Record<string, unknown> = {},
  ): Promise<D> => {
    const { paper } = await planOf([file("report.md", `${what.prose}\n\n${table(what.head, what.rows)}`)]);
    return looked(paper, {
      ...base,
      kind: "dots",
      measure: what.measure,
      rowIs: what.head[0].toLowerCase(),
      rowsAre: `${what.head[0].toLowerCase()}s`,
      rows: what.rows.map(([name, ...values]) => ({ name, values: values.slice(0, 1) })),
      title: what.title,
      ...more,
    });
  };
  /** Everything a reader can come to at one width. */
  const whole2 = (g: G | undefined | null, w: number): string => whole(g, w);
  /** Everything a reader can come to at both widths, and the title apart. */
  const all2 = (g: G | undefined | null): string => [720, 340].map((w) => whole(g, w)).join(" ");
  const RAW = /(?<![A-Za-z_])(?:[mcdk]?m|ft)\^?[23](?![\d.])/;
  /* ---- squares and cubes ---- */
  {
    const walls = {
      head: ["Wall", "Heat lost (W/m2K)"] as [string, string],
      rows: [
        ["Solid brick", "2.1"],
        ["Cavity", "1.4"],
        ["Insulated cavity", "0.5"],
      ] as Row[],
      prose:
        "Heat lost through each wall. Solid brick lost 2.1 W/m2K and the insulated cavity wall 0.5. The rule for new homes is 0.18 W/m2K. Each panel was 4 m2.",
      measure: "Heat lost, W/m2K",
      title: "Solid brick lost four times the heat of an insulated wall",
    };
    const w = (
      await dots(walls, {
        note: { text: "Tested on a 4 m2 panel", on: "Solid brick", at: "" },
        tested: "Three walls, one panel each, in a 9 m2 room",
      })
    ).plain;
    is(
      "on the scale: W/m\u00b2K",
      overIt(w).every((q) => q.includes("Heat lost, W/m\u00b2K")),
      overIt(w)[0],
    );
    is(
      "in a note and the line under the graph",
      overIt(w).every((q) => q.includes("4 m\u00b2 panel")) && !RAW.test(all2(w)),
      all2(w).match(RAW)?.input?.slice(0, 500),
    );
    const kettle = {
      head: ["Kettle", "Time to boil (min)"] as [string, string],
      rows: [
        ["Steel", "3.1"],
        ["Glass", "3.9"],
        ["Copper", "2.6"],
      ] as Row[],
      prose: "Each kettle boiled 500 cm3 of water. Copper took 2.6 minutes, steel 3.1 and glass 3.9.",
      measure: "Time to boil, minutes",
      title: "The copper kettle boiled 500 cm3 of water first",
    };
    const k = (await dots(kettle)).plain;
    is("in a title: 500 cm\u00b3", title(k) === "The copper kettle boiled 500 cm\u00b3 of water first" && k!.recipe.origin === "ai", [
      title(k),
      k?.recipe.origin,
    ]);
    const typed = (await dots({ ...kettle, title: "The copper kettle boiled 500 cm\u00b3 of water first" })).plain;
    is("typed with the raised figure over a source without it", title(typed) === title(k) && typed!.recipe.origin === "ai", [
      title(typed),
      typed?.recipe.misses,
    ]);
    const back = (await dots({ ...kettle, prose: kettle.prose.replace("cm3", "cm\u00b3") })).plain;
    is("and the other way round", title(back) === title(k) && back!.recipe.origin === "ai", [title(back), back?.recipe.misses]);
    const plots = (
      await dots({
        head: ["Plot", "Yield (kg)"],
        rows: [
          ["25 m2 bed", "31"],
          ["50 m2 bed", "58"],
          ["100 m2 field", "97"],
        ],
        prose: "Beans from three plots: 31 kg from the 25 m2 bed, 58 kg from the 50 m2 bed and 97 kg from the 100 m2 field.",
        measure: "Beans, kg",
        title: "The 100 m2 field gave the most beans",
      })
    ).plain;
    is(
      "in the names of the rows",
      ["25 m\u00b2 bed", "50 m\u00b2 bed", "100 m\u00b2 field"].every((n) => overIt(plots).every((q) => q.includes(n))) &&
        !RAW.test(all2(plots)) &&
        title(plots) === "The 100 m\u00b2 field gave the most beans",
      overIt(plots)[1],
    );
    const towns = (
      await dots({
        head: ["Town", "People per km2"],
        rows: [
          ["Harle", "4,100"],
          ["Winsby", "2,300"],
          ["Ottery", "900"],
        ],
        prose: "Harle has 4,100 people per km2, Winsby 2,300 and Ottery 900.",
        measure: "People per km2",
        title: "Harle is the most crowded of the three",
      })
    ).plain;
    is(
      "on a scale with no unit of its own",
      overIt(towns).every((q) => q.includes("People per km\u00b2")),
      overIt(towns)[0],
    );
    const flats = (
      await dots({
        head: ["Flat", "Floor area (m2)"],
        rows: [
          ["Garden flat", "61"],
          ["Attic", "38"],
          ["First floor", "54"],
        ],
        prose: "The garden flat has 61 m2, the attic 38 and the first floor 54.",
        measure: "Floor area, m2",
        title: "The garden flat is the largest",
      })
    ).plain;
    is(
      "a metre squared by itself, after an area",
      overIt(flats).every((q) => /Floor area, m\u00b2/.test(q)) && !RAW.test(all2(flats)),
      overIt(flats)[0],
    );
    const { paper } = await planOf([
        file(
          "report.md",
          `Mint gave most oil from 200 cm3 of water.\n\n${table(
            ["Herb", "Oil (ml)", "Water used (cm3)"],
            [
              ["Mint", "4.2", "210"],
              ["Thyme", "3.1", "190"],
              ["Sage", "2.4", "205"],
            ],
          )}`,
        ),
      ]),
      oil = looked(paper, {
        ...base,
        kind: "dots",
        measure: "Oil, ml",
        rowIs: "herb",
        rowsAre: "herbs",
        rows: [
          ["Mint", "4.2"],
          ["Thyme", "3.1"],
          ["Sage", "2.4"],
        ].map(([name, v]) => ({ name: name!, values: [v!] })),
        title: "Mint gave the most oil",
      }).plain;
    is("in the lines behind the press", press(oil).some((t) => /Water used \(cm\u00b3\)/.test(t)) && !RAW.test(all2(oil)), press(oil));
    const acid = looked(
      (
        await planOf([
          file(
            "report.md",
            table(
              ["Acid (mol/dm3)", "Gas (cm3)"],
              [
                ["0.5", "21"],
                ["1.0", "44"],
                ["1.5", "63"],
                ["2.0", "85"],
              ],
            ),
          ),
        ])
      ).paper,
      {
        ...base,
        kind: "lines",
        measure: "Gas given off, cm3",
        across: ["0.5", "1.0", "1.5", "2.0"],
        acrossName: "Acid, mol/dm3",
        rowIs: "run",
        rowsAre: "runs",
        rows: [{ name: "Marble", values: ["21", "44", "63", "85"] }],
        title: "Stronger acid gave off more gas",
      },
    ).plain;
    is(
      "on both scales",
      overIt(acid).every((q) => q.includes("Gas given off, cm\u00b3") && q.includes("Acid, mol/dm\u00b3")),
      overIt(acid)[0],
    );
    // Names keep their figures.
    const gas = (
      await dots({
        head: ["Gas", "Leak (g)"],
        rows: [
          ["CO2", "12"],
          ["H2", "3"],
          ["NO2", "7"],
          ["CaCO3 dust", "5"],
        ],
        prose: "CO2 leaked 12 g, NO2 7 g, CaCO3 dust 5 g and H2 3 g. PM2.5 was not measured.",
        measure: "Leak, g",
        title: "CO2 leaked most and H2 least",
      })
    ).plain;
    is(
      "a gas is a name",
      title(gas) === "CO2 leaked most and H2 least" &&
        overIt(gas).every((q) => ["CO2", "H2", "NO2", "CaCO3 dust"].every((n) => q.includes(n))) &&
        !/[\u00b2\u00b3]/.test(all2(gas)),
      overIt(gas)[0],
    );
    const models = (
      await dots({
        head: ["Model", "Right answers"],
        rows: [
          ["m1", "71"],
          ["m2", "84"],
          ["m3", "78"],
        ],
        prose: "m1 got 71 right, m2 84 and m3 78.",
        measure: "Right answers",
        title: "Model m2 beat m1 and m3",
      })
    ).plain;
    is("so is a model called m2", title(models) === "Model m2 beat m1 and m3" && !/[\u00b2\u00b3]/.test(all2(models)), all2(models).slice(0, 200));
    const laptops = (
      await dots(
        {
          head: ["Laptop", "Battery (h)"],
          rows: [
            ["M2 Air", "15"],
            ["M3 Air", "17"],
            ["Old Air", "9"],
          ],
          prose: "The M3 Air ran for 17 h, the M2 Air 15 and the old Air 9. We had 3 M2 machines.",
          measure: "Battery, hours",
          title: "The M3 Air lasted longest",
        },
        { tested: "One charge each on 3 M2 machines" },
      )
    ).plain;
    is(
      "so are the M2 and the M3",
      title(laptops) === "The M3 Air lasted longest" && !/[\u00b2\u00b3]/.test(all2(laptops)),
      all2(laptops).slice(0, 300),
    );
    const named = (
        await planOf([
          file("water cm3.csv", "jug,water\nBlue,210\nRed,190\nGreen,260\n"),
          file("report.md", "The green jug held 260, the blue 210 and the red 190."),
        ])
      ).paper,
      jug = looked(named, {
        ...base,
        kind: "dots",
        measure: "Water",
        rowIs: "jug",
        rowsAre: "jugs",
        rows: [
          ["Blue", "210"],
          ["Red", "190"],
          ["Green", "260"],
        ].map(([name, v]) => ({ name: name!, values: [v!] })),
        title: "The green jug held most",
      });
    is(
      "a file's own name isn't on the graph, nor is a unit made of it",
      [jug.plain, jug.every].every((g) => !g || !/cm\u00b3|cm3/.test(all2(g))) && press(jug.plain).join(" ").includes("Read from the data file."),
      press(jug.plain),
    );
    for (const [t, want] of [
      ["mol dm-3", "mol dm-3"],
      ["PM2.5 and pm2.5", "PM2.5 and pm2.5"],
      ["R2 and x^2", "R2 and x^2"],
      ["vol_cm3", "vol_cm3"],
      ["steam2 and item3", "steam2 and item3"],
      ["m1/m2/m3", "m1/m2/m3"],
      ["cm^3 and m^2", "cm\u00b3 and m\u00b2"],
      ["9.8 m/s2", "9.8 m/s\u00b2"],
      ["5 ft2 of felt", "5 ft\u00b2 of felt"],
      ["flow in m3/s", "flow in m\u00b3/s"],
    ] as const)
      is(`printed: ${want}`, typeset(t) === want, typeset(t));
  }
  /* ---- a number and half its unit ---- */
  {
    const T = (measure: string, unit: string, v: [string, string, string] = ["61", "58", "52"]) => ({
      head: ["Feed", `Growth (${unit})`] as [string, string],
      rows: [
        ["Barley", v[0]],
        ["Oats", v[1]],
        ["Maize", v[2]],
      ] as Row[],
      prose: `Barley came out at ${v[0]} ${unit}, oats at ${v[1]} and maize at ${v[2]}.`,
      measure,
      title: "Barley did best",
    });
    /** The numbers beside the marks and in the lines under the graph, without the scale's own name. */
    const beside = (g: G | undefined | null) =>
      [720, 340].map((w) => [...texts(g, w).filter((t) => /^[\d.,]+(?:\s?\S+)?$/.test(t)), ...under(g, w).split(". "), ...press(g, w)].join(" | "));
    for (const [measure, unit, want] of [
      ["Growth, g per day", "g per day", "Growth, g per day"],
      ["Growth, mg per 100 cm3", "mg per 100 cm3", "Growth, mg per 100 cm\u00b3"],
      ["Growth, mm a week", "mm a week", "Growth, mm a week"],
      ["Growth (kg per ha)", "kg per ha", "Growth, kg per ha"],
      ["Growth, ml per feed", "ml per feed", "Growth, ml per feed"],
      ["Growth, \u00b0C per hour", "\u00b0C per hour", "Growth, \u00b0C per hour"],
      ["Growth, ms per request", "ms per request", "Growth, ms per request"],
    ] as const) {
      const g = (await dots(T(measure, unit), { strong: ["Barley"] })).plain,
        u = unit.split(" ")[0]!;
      is(
        `numbers go bare beside "${want}"`,
        overIt(g).every((q) => q.includes(want) && q.includes("61")) && !beside(g).some((b) => new RegExp(`\\d\\s?${u}(?![\\w/])`).test(b)),
        [beside(g)[0], overIt(g)],
      );
    }
    for (const [measure, unit, v, print] of [
      ["Rent, \u00a3 a week", "\u00a3 a week", ["161", "158", "152"], "\u00a3161"],
      ["Spoiled, % of sacks", "% of sacks", ["61", "58", "52"], "61%"],
      ["Growth, g", "g", ["61", "58", "52"], "61 g"],
      ["Nitrate, mg/l as N", "mg/l as N", ["61", "58", "52"], "61 mg/l"],
      ["Sugar, g of sugar", "g of sugar", ["61", "58", "52"], "61 g"],
      ["Speed, km/h", "km/h", ["61", "58", "52"], "61 km/h"],
    ] as const) {
      const g = (await dots(T(measure, unit, [...v] as [string, string, string]), { strong: ["Barley"] })).plain;
      is(
        `a whole unit stays: ${print}`,
        overIt(g).every((q) => q.includes(print)),
        overIt(g)[0],
      );
    }
    // Five steps along the bottom, a scale that starts above nothing, and the finding's number at its end.
    const J = ["0", "2", "4", "6", "8"],
      F = [
        ["Cold", "68.4", "67.7", "66.9", "66.1", "65.6"],
        ["Warm", "68.4", "66.2", "64.3", "62.5", "61.2"],
      ],
      jar = await paperOf(
        ["Store", ...J.map((d) => `Day ${d}`)],
        F,
        "Colour left in the jars, in mg per 100 cm3. The warm jars fell from 68.4 mg per 100 cm3 to 61.2, and the cold ones to 65.6.",
      ),
      line = (title: string, more = {}) =>
        looked(jar, {
          ...base,
          kind: "lines",
          measure: "Colour left, mg per 100 cm3",
          across: J,
          acrossName: "Days",
          rowIs: "store",
          rowsAre: "stores",
          rows: F.map(([name, ...values]) => ({ name: name!, values })),
          strong: ["Warm"],
          title,
          ...more,
        }).plain;
    const j = line("Warm jars lost the most colour");
    is(
      "the line on where the scale starts goes bare",
      beside(j).every((b) => /The scale starts at \d+, not zero/.test(b) && !/\d mg/.test(b)) &&
        overIt(j).every((q) => q.includes("Colour left, mg per 100 cm\u00b3") && q.includes("61.2")),
      [beside(j)[0], overIt(j)[0]],
    );
    is(
      "a number typed with half its unit in a title stays as it was typed",
      title(line("Warm jars fell to 61.2 mg by day 8")) === "Warm jars fell to 61.2 mg by day 8",
      title(line("Warm jars fell to 61.2 mg by day 8")),
    );
    is(
      "one typed with none is given none",
      title(line("Warm jars fell to 61.2 by day 8")) === "Warm jars fell to 61.2 by day 8",
      title(line("Warm jars fell to 61.2 by day 8")),
    );
    is(
      "and one typed with the whole of it keeps the whole",
      title(line("Warm jars fell to 61.2 mg per 100 cm3")) === "Warm jars fell to 61.2 mg per 100 cm\u00b3",
      title(line("Warm jars fell to 61.2 mg per 100 cm3")),
    );
    // A dose along the bottom, and a dose under points.
    const D5 = [
        ["0", "12"],
        ["5", "19"],
        ["10", "25"],
        ["20", "31"],
        ["40", "33"],
      ],
      P5 = "Weight gain rose with the dose. At 20 mg per kg the chicks gained 31 g per day, and at 40 mg per kg 33.",
      dose = await paperOf(["Dose (mg per kg)", "Gain (g per day)"], D5, P5);
    const bottom = (title: string) =>
        looked(dose, {
          ...base,
          kind: "lines",
          measure: "Gain, g per day",
          across: D5.map((r) => r[0]!),
          acrossName: "Dose, mg per kg",
          rowIs: "group",
          rowsAre: "groups",
          rows: [{ name: "Chicks", values: D5.map((r) => r[1]!) }],
          title,
        }).plain,
      b = bottom("Gain rose with the dose, then levelled off");
    is(
      "the scale along the bottom says the whole unit",
      overIt(b).every((q) => /Dose, mg per kg/.test(q) && /Gain, g per day/.test(q)),
      overIt(b)[0],
    );
    is(
      "a dose in the title is still found on it",
      title(bottom("Gain hardly rose past 20 mg per kg")) === "Gain hardly rose past 20 mg per kg",
      title(bottom("Gain hardly rose past 20 mg per kg")),
    );
    const R5 = [
        ["8", "61"],
        ["12", "55"],
        ["16", "42"],
        ["20", "30"],
      ],
      rent = await paperOf(
        ["Rent (\u00a3 per m2)", "Rooms let"],
        R5,
        "Fewer rooms were let as the rent rose. At \u00a38 per m2 we let 61 rooms and at \u00a320 per m2 we let 30.",
      ),
      rooms = (title: string, more = {}) =>
        looked(rent, {
          ...base,
          kind: "lines",
          measure: "Rooms let",
          across: R5.map((r) => r[0]!),
          acrossName: "Rent, \u00a3 per m2",
          rowIs: "hall",
          rowsAre: "halls",
          rows: [{ name: "Halls", values: R5.map((r) => r[1]!) }],
          title,
          ...more,
        }).plain;
    is(
      "money along the bottom says per what",
      overIt(rooms("Fewer rooms were let as the rent rose")).every((q) => q.includes("Rent, \u00a3 per m\u00b2")),
      overIt(rooms("Fewer rooms were let as the rent rose"))[0],
    );
    is(
      "and a title may give it whole",
      title(rooms("Only 30 rooms were let at \u00a320 per m2")) === "Only 30 rooms were let at \u00a320 per m\u00b2",
      title(rooms("Only 30 rooms were let at \u00a320 per m2")),
    );
    const H5 = [
        ["10", "4"],
        ["20", "9"],
        ["30", "15"],
        ["40", "24"],
      ],
      fall = await paperOf(
        ["Drop (cm)", "Eggs broken"],
        H5,
        "More eggs broke from higher up. The old rule was a drop of 25 cm. At 40 cm 24 eggs broke.",
      ),
      eggs2 = looked(fall, {
        ...base,
        kind: "lines",
        measure: "Eggs broken",
        across: H5.map((r) => r[0]!),
        acrossName: "Drop, cm",
        rowIs: "box",
        rowsAre: "boxes",
        rows: [{ name: "Boxes", values: H5.map((r) => r[1]!) }],
        limit: { value: "25 cm", name: "Old rule", on: "across" },
        title: "More eggs broke from higher up",
      }).plain;
    is(
      "a target on the bottom scale keeps its whole unit",
      overIt(eggs2).every((q) => q.includes("25 cm") && q.includes("Drop, cm")),
      overIt(eggs2)[0],
    );
    // One number nobody wrote ("under 360 mg"), in a title the second look finds true: the other numbers stay in it.
    const L5 = [
        ["0", "410"],
        ["5", "405"],
        ["10", "380"],
        ["20", "352"],
        ["40", "330"],
      ],
      mice = await paperOf(
        ["Dose (mg per kg)", "Liver weight (mg)"],
        L5,
        "Liver weight fell with the dose. At 20 mg per kg it was 352 mg and at 40 mg per kg it was 330 mg.",
      ),
      livers = (title: string) =>
        looked(mice, {
          ...base,
          kind: "lines",
          measure: "Liver weight, mg",
          across: L5.map((r) => r[0]!),
          acrossName: "Dose, mg per kg",
          rowIs: "group",
          rowsAre: "groups",
          rows: [{ name: "Mice", values: L5.map((r) => r[1]!) }],
          title,
        }).plain;
    for (const t of [
      "Liver weight fell from 410 mg to under 360 mg",
      "Liver weight fell under 360 mg from 405 mg at the lowest dose",
      "Livers stayed under 420 mg and fell to 330 mg",
      "Liver weight fell below 360 mg at 20 mg per kg",
      "Livers at 5 mg per kg stayed over 400 mg",
      "Livers weighed 330 mg at 40 mg per kg",
    ])
      is(`every number is still in "${t}"`, title(livers(t)) === t, title(livers(t)));
    const limit = (
      await dots(T("Growth, g per day", "g per day"), {
        limit: { value: "55", name: "Farm target", on: "values" },
        title: "Maize missed the farm target",
      })
    ).plain;
    is(
      "a target's number goes as the others do",
      !beside(limit).some((q) => /\d g(?!\w)/.test(q)) && !overIt(limit).some((q) => /55 g(?!\w)/.test(q)),
      overIt(limit)[0],
    );
    // Every reading of a file, under a measure with a longer unit than the file's own.
    const r = rng(77),
      hens = ["Oats", "Barley", "Maize"],
      eggs = Array.from({ length: 60 }, (_, i) => [hens[i % 3]!, (52 + 4 * (i % 3) + 3 * (r() - 0.5)).toFixed(1)]),
      mean = (k: number) => (eggs.filter((e) => e[0] === hens[k]).reduce((n, e) => n + Number(e[1]), 0) / 20).toFixed(1),
      M3 = hens.map((h, k) => [h, mean(k)]),
      { paper: coop } = await planOf([
        file("hens.csv", `hen,feed,growth (g)\n${eggs.map((e, i) => `${i + 1},${e.join(",")}`).join("\n")}\n`),
        file("report.md", `Average growth in g per day.\n\n${table(["Feed", "Growth"], M3)}`),
      ]),
      deepG = looked(coop, {
        ...base,
        kind: "dots",
        measure: "Average growth, g per day",
        rowIs: "feed",
        rowsAre: "feeds",
        rows: M3.map(([name, v]) => ({ name: name!, values: [v!] })),
        strong: ["Maize"],
        title: "Hens on maize grew fastest",
      }).every;
    is(
      "so do the numbers over every reading",
      !!deepG && overIt(deepG).every((q) => q.includes("g per day")) && !beside(deepG).some((q) => /\d g(?!\w)/.test(q)),
      [overIt(deepG)[0], beside(deepG)[0]],
    );
  }

  /* ================ lines code writes under a graph ================ */
  {
    /* ---- where a scale of small shares ends ---- */
    type R3 = [string, string, string][];
    const small = async (part: string, whole: string, rows: R3) => {
      const { paper } = await planOf([
        file("report.md", `${part}: ${rows.map((r) => `${r[1]} of ${r[2]} in ${r[0]}`).join(", ")}.\n\n${table(["Place", part, whole], rows)}`),
      ]);
      return looked(paper, {
        ...base,
        kind: "shares",
        measure: part,
        across: [part, whole],
        rowIs: "place",
        rowsAre: "places",
        rows: rows.map(([name, ...values]) => ({ name, values })),
        title: `${part} were commonest in ${rows[0]![0]}`,
      }).plain;
    };
    const ENDS = [
      [
        "Chipped",
        "Plates",
        [
          ["Hall", "31", "1,040"],
          ["Kitchen", "9", "870"],
        ],
        4,
      ],
      [
        "Lost bags",
        "Bags",
        [
          ["Leeds", "12", "2,900"],
          ["Hull", "3", "3,100"],
        ],
        0.6,
      ],
      [
        "Misprints",
        "Pages",
        [
          ["The spring issue", "41", "520"],
          ["The autumn issue", "17", "490"],
        ],
        10,
      ],
      [
        "Late trains",
        "Trains",
        [
          ["Monday", "83", "760"],
          ["Friday", "55", "742"],
        ],
        12,
      ],
      [
        "Refunds",
        "Orders",
        [
          ["January", "61", "430"],
          ["June", "24", "405"],
        ],
        16,
      ],
      [
        "Bruised",
        "Apples",
        [
          ["The top crate", "44", "240"],
          ["The bottom crate", "20", "236"],
        ],
        20,
      ],
    ] as const;
    for (const [part, whole, rows, end] of ENDS) {
      const g = await small(part, whole, rows.map((r) => [...r]) as unknown as R3);
      is(
        `the axis prints ${end}%, so no line says it again`,
        [720, 340].every((w) => texts(g, w).includes(`${end}%`) && !/scale ends/i.test(whole2(g, w))),
        [texts(g, 340).join(" "), under(g)],
      );
    }
    // Where the last number has no room on the axis, the line stays: at every width one of the two says it, and never both.
    const widths = Array.from({ length: 28 }, (_, i) => 70 + 10 * i),
      ticks = (svg: string) => [...svg.matchAll(/<text[^>]*gx-tk[^>]*>([^<]*)</g)].map((m) => m[1]!);
    let thin = 0;
    for (const [part, whole, rows, end] of ENDS) {
      const g = await small(part, whole, rows.map((r) => [...r]) as unknown as R3),
        both = widths
          .map((w) => {
            const at = layout(g!, w),
              on = ticks(at.svg).includes(`${end}%`),
              line = at.said.some((t) => t.startsWith(`The scale ends at ${end}%`));
            if (line) thin++;
            return on !== line ? "" : `${w}: ${on ? "both" : "neither"}`;
          })
          .filter(Boolean);
      is(`${part}: the end of the scale is said once at every width`, !both.length, both);
    }
    is("on the narrowest drawings the line is needed", thin >= 6, thin);
    const half = await small("Left early", "Guests", [
      ["The first night", "150", "310"],
      ["The last night", "88", "290"],
    ]);
    is("a scale to 100% says nothing of its end", !/scale ends/i.test(all2(half)), under(half));
    const starts = await dots({
      head: ["Jar", "Weight (g)"],
      rows: [
        ["Blue", "512"],
        ["Red", "498"],
        ["Green", "505"],
      ],
      prose: "The blue jar weighed 512 g, the red 498 and the green 505.",
      measure: "Weight, g",
      title: "The blue jar was the heaviest",
    });
    is(
      "where a scale starts is still said",
      [720, 340].every((w) => /The scale starts/.test(under(starts.plain, w))),
      under(starts.plain),
    );

    /* ---- how many readings there are ---- */
    const r = rng(77),
      SOIL = ["Garden clay", "Bagged peat", "River silt", "Leaf mould", "Sharp sand"],
      pots = (n: number) => Array.from({ length: n }, (_, i) => [SOIL[i % 5]!, (19 + 4 * (i % 5) + 7 * (r() - 0.5)).toFixed(1)]),
      mean = (l: string[][], k: string) => {
        const v = l.filter((q) => q[0] === k).map((q) => Number(q[1]));
        return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1);
      };
    const many = async (n: number, title: string, tested: string) => {
      const l = pots(n),
        M = SOIL.map((k) => [k, mean(l, k)]),
        { paper } = await planOf([
          file("pots.csv", `pot,soil,height (cm)\n${l.map((q, i) => `P${i + 1},${q[0]},${q[1]}`).join("\n")}\n`),
          file(
            "report.md",
            `We grew ${n} pots of beans in one greenhouse for four weeks, and every pot was watered by hand. There were five soils. The tallest plants grew in sharp sand and the shortest in garden clay.\n\n${table(["Soil", "Average height (cm)"], M)}`,
          ),
        ]);
      return looked(paper, {
        ...base,
        kind: "dots",
        measure: "Average height, cm",
        rowIs: "soil",
        rowsAre: "soils",
        rows: M.map(([name, v]) => ({ name: name!, values: [v!] })),
        strong: ["Sharp sand"],
        title,
        tested,
      }).every;
    };
    const LONG_T = "Beans grew tallest in sharp sand and shortest in garden clay";
    // One title and a test line that grows by a word at a time: each length asks for another form of the count.
    const WAY = "One greenhouse for four weeks, every pot watered by hand, and five soils in all of it".split(" "),
      SAYS = /^150 pots(, one dot each| shown|)\.$/,
      seen: Record<string, number> = {},
      wrong: string[] = [];
    for (const t of [LONG_T, "Beans in sharp sand grew tallest"])
      for (let k = 0; k <= 10; k++) {
        const line = WAY.slice(0, k).join(" ").replace(/,$/, ""),
          g = await many(150, t, line);
        for (const w of [720, 340]) {
          const over = part(html(g, w), /<p class="gx-each">([\s\S]*?)<\/p>/g)[0] ?? "",
            m = SAYS.exec(over),
            n = inView(g, w);
          seen[m?.[1] ?? "none"] = (seen[m?.[1] ?? "none"] ?? 0) + 1;
          if (n > 40 || (over && !m) || (m?.[1] === "" && n < 40) || (m?.[1] === " shown" && n < 39))
            wrong.push(`${line} at ${w}: ${over}, ${n} words`);
        }
      }
    is("how many there are, as fully as forty words allow", !wrong.length, wrong);
    is("with room, what a mark is; with less, how many are shown", (seen[", one dot each"] ?? 0) > 4 && (seen[" shown"] ?? 0) > 0, seen);
    const twice = await many(150, "Beans in sharp sand grew tallest", "150 pots in one greenhouse for four weeks");
    is(
      "the count isn't said twice where the line under the graph opens with it",
      [720, 340].every((w) => !/150 pots shown|150 pots\./.test(whole2(twice, w)) && /150 pots in one greenhouse/.test(under(twice, w))),
      whole2(twice, 720).slice(0, 400),
    );

    // Where only some of the readings are drawn, nothing says that all of them are.
    {
      const g = (await many(150, LONG_T, WAY.slice(0, 1).join(" ")))!,
        forms = new Set<string>();
      for (let k = 0; k <= 10; k++) {
        const h = structuredClone(g);
        h.recipe.tested = WAY.slice(0, k).join(" ").replace(/,$/, "") || undefined;
        h.recipe.thin = { shown: 120, of: 150, how: "even" };
        for (const w of [720, 340]) {
          const t = whole2(h, w);
          forms.add(/150 pots[^.]*\./.exec(t)?.[0] ?? "");
        }
      }
      is("a sample is never called all of them", ![...forms].some((t) => /shown/.test(t)), [...forms]);
    }
    // The counts beside a dozen percentages don't push out the line that says what was compared. Four of them stay where they are.
    const TOWNS: R3 = [
        ["Leeds", "91", "610"],
        ["Hull", "82", "598"],
        ["York", "80", "640"],
        ["Derby", "77", "602"],
        ["Stoke", "74", "655"],
        ["Luton", "61", "640"],
        ["Poole", "52", "611"],
        ["Ripon", "44", "603"],
        ["Truro", "38", "622"],
        ["Wells", "31", "618"],
      ],
      buses = async (rows: R3, tested: string) => {
        const { paper } = await planOf([
          file(
            "report.md",
            `I watched buses in ${rows.length} towns for two weeks in spring, at the same stops each day.\n\n${table(["Town", "Late buses", "Buses"], rows)}`,
          ),
        ]);
        return looked(paper, {
          ...base,
          kind: "shares",
          measure: "Late buses",
          across: ["Late buses", "Buses"],
          rowIs: "town",
          rowsAre: "towns",
          rows: rows.map(([name, ...values]) => ({ name, values })),
          title: "Buses ran late most often in Leeds and least in Wells",
          tested,
        }).plain;
      };
    const counts2 = (g: G | undefined | null, w: number) => texts(g, w).filter((t) => /^\d+ of \d+$/.test(t)).length,
      TEN = await buses(TOWNS, "Buses in ten towns watched for two weeks in spring"),
      FOUR = await buses([...TOWNS.slice(0, 3), TOWNS[9]!], "Buses in four towns watched for two weeks in spring");
    is(
      "ten counts give way to the line about the test",
      [720, 340].every((w) => /ten towns watched for two weeks/.test(under(TEN, w)) && !counts2(TEN, w) && inView(TEN, w) <= 40),
      [under(TEN), counts2(TEN, 720), inView(TEN)],
    );
    is(
      "four counts stay beside their percentages",
      [720, 340].every((w) => counts2(FOUR, w) === 4 && inView(FOUR, w) <= 40),
      [under(FOUR), counts2(FOUR, 720), inView(FOUR)],
    );
    const none = await buses(TOWNS, "");
    is(
      "with no line about the test, ten counts stay",
      [720, 340].every((w) => counts2(none, w) === 10 && inView(none, w) <= 40),
      [counts2(none, 720), inView(none)],
    );

    /* ---- thick lines, tall lines, and names ---- */
    const week = Array.from({ length: 24 }, (_, i) => {
        const n = 30 + Math.floor(r() * 20),
          p = i < 8 ? 0.57 : i < 16 ? 0.2 : 0.4;
        return [Math.round(n * (p + 0.1 * (r() - 0.5))), n];
      }),
      sum = (a: number) => [0, 1].map((k) => String(week.slice(a, a + 8).reduce((n, q) => n + q[k]!, 0))),
      P = [
        ["Weeks 1 to 8", ...sum(0)],
        ["Weeks 9 to 16", ...sum(8)],
        ["Weeks 17 to 24", ...sum(16)],
      ];
    const { paper } = await planOf([
        file("ferries.csv", `week,crossings late,crossings run\n${week.map((q, i) => `${i + 1},${q[0]},${q[1]}`).join("\n")}\n`),
        file("report.md", table(["Weeks", "Crossings late", "Crossings run"], P)),
      ]),
      late = looked(paper, {
        ...base,
        kind: "shares",
        measure: "Crossings late",
        across: ["Crossings late", "Crossings run"],
        rowIs: "stretch",
        rowsAre: "stretches",
        rows: P.map(([name, ...values]) => ({ name: name!, values })),
        title: "Fewer crossings ran late in weeks 9 to 16",
      }).every;
    is(
      "every week is a share, so the thick lines are the overall ones",
      !!late && /Thick lines are overall shares\./.test(all2(late)) && !/lines are shares/.test(all2(late)),
      under(late),
    );
    is(
      'nothing is "left" of a tall line',
      fewer(["Each tall line has 95% of its requests to the left"], 1)[0] === "95% lie left of each tall line" &&
        fewer(["The tall tick has 95% of the calls to its left"], 1)[0] === "95% lie left of the tall tick" &&
        fewer(["Each tall line has 95% of its requests to the left"], 0)[0] === "Each tall line has 95% of its requests to the left",
      fewer(["Each tall line has 95% of its requests to the left"], 1),
    );
    const own = rng(19),
      LONG = ["Under 1 hour", "1 to 2 hours", "2 to 3 hours", "More than 3 hours"],
      FROM = ["A shelter", "A breeder", "A friend"],
      pets = Array.from({ length: 120 }, (_, i) => [FROM[i % 3]!, LONG[Math.min(3, Math.floor(own() * [4.4, 2.6, 3.4][i % 3]!))]!]),
      H = FROM.map((k) => {
        const l = pets.filter((q) => q[0] === k);
        return [k, String(l.filter((q) => LONG.indexOf(q[1]!) >= 2).length), String(l.length)];
      });
    const { paper: vet } = await planOf([
        file("dogs.csv", `dog,came from,time walked each day\n${pets.map((q, i) => `D${i + 1},${q.join(",")}`).join("\n")}\n`),
        file("report.md", `I asked the owners of 120 dogs how long they walk them.\n\n${table(["Came from", "Two hours or more", "Dogs"], H)}`),
      ]),
      dogs = looked(vet, {
        ...base,
        kind: "shares",
        measure: "Two hours or more",
        across: ["Two hours or more", "Dogs"],
        rowIs: "place",
        rowsAre: "places",
        rows: H.map(([name, ...values]) => ({ name: name!, values })),
        title: "Dogs from a shelter were walked longest",
      });
    is(
      "a name that stands for several answers is quoted",
      press(dogs.every).includes("\u201cTwo hours or more\u201d counts \u201c2 to 3 hours\u201d and \u201cMore than 3 hours\u201d.") ||
        press(dogs.every).includes('"Two hours or more" counts "2 to 3 hours" and "More than 3 hours".'),
      [dogs.show, press(dogs.every), dogs.misses.map((m) => m.what)],
    );

    // Marks out of thirty for sixty pupils, and what each of them gained: some stand on the very same spot.
    const quiz = Array.from({ length: 60 }, (_, i) => {
        const b = 6 + Math.floor(own() * 15);
        return [`Pupil ${i + 1}`, b, Math.max(0, Math.round((22 - b) * 0.5 + 3 * own()))] as const;
      }),
      spots = new Set(quiz.map((q) => `${q[1]}|${q[2]}`)).size,
      QZ = (
        [
          ["6 to 10", 6, 10],
          ["11 to 15", 11, 15],
          ["16 to 20", 16, 20],
        ] as const
      ).map(([k, a, b]) => {
        const l = quiz.filter((q) => q[1] >= a && q[1] <= b);
        return [k, (l.reduce((n, q) => n + q[2], 0) / l.length).toFixed(2)];
      });
    const { paper: qp } = await planOf([
        file("quiz.csv", `pupil,first mark,gain\n${quiz.map((q) => q.join(",")).join("\n")}\n`),
        file("report.md", `Sixty pupils took a quiz marked out of 30, twice.\n\n${table(["First mark", "Average gain"], QZ)}`),
      ]),
      qz = looked(qp, {
        ...base,
        kind: "dots",
        measure: "Average gain, marks",
        rowIs: "first mark",
        rowsAre: "first marks",
        rows: QZ.map(([name, v]) => ({ name: name!, values: [v!] })),
        title: "Pupils with the lowest first marks gained most",
      });
    is(
      "marks on one spot are counted in plain words",
      !!qz.every &&
        !/stands? on another/.test(all2(qz.every)) &&
        press(qz.every).includes(`${60 - spots} pupils are hidden behind another with the same two numbers.`),
      [qz.show, qz.every?.recipe.form, qz.every?.recipe.guide?.kind, spots, press(qz.every)],
    );

    /* ---- where the numbers were read ---- */
    const lib =
        "Light in five rooms of a card model.\n\nTable of daylight in the model, overcast sky\nRoom        Daylight (%)\nReading     4.1\nEntrance    1.2\nStudy       2.6\nStore       0.4\n",
      rooms = looked((await planOf([file("report.md", lib)])).paper, {
        ...base,
        kind: "dots",
        measure: "Daylight, %",
        rowIs: "room",
        rowsAre: "rooms",
        rows: [
          ["Reading", "4.1"],
          ["Entrance", "1.2"],
          ["Study", "2.6"],
          ["Store", "0.4"],
        ].map(([name, v]) => ({ name: name!, values: [v!] })),
        title: "The reading room had the most daylight",
      }).plain;
    is(
      '"Table of" is no table\'s number',
      press(rooms).some((t) => /^Read from the report\.$/.test(t)) && !/table of\b/i.test(press(rooms).join(" ")),
      press(rooms),
    );
    const num = looked((await planOf([file("report.md", lib.replace("Table of", "Table 2. "))])).paper, {
      ...base,
      kind: "dots",
      measure: "Daylight, %",
      rowIs: "room",
      rowsAre: "rooms",
      rows: [
        ["Reading", "4.1"],
        ["Entrance", "1.2"],
        ["Study", "2.6"],
        ["Store", "0.4"],
      ].map(([name, v]) => ({ name: name!, values: [v!] })),
      title: "The reading room had the most daylight",
    }).plain;
    is(
      "a table's own number is kept",
      press(num).some((t) => /^Read from the report, table 2\.$/.test(t)),
      press(num),
    );
    const trips = [
        ["Van", "Miles"],
        ["Red", 412],
        ["Blue", 388],
        ["Green", 501],
      ] as (string | number)[][],
      sheet = async (name: string) => {
        const { paper } = await planOf([
          await book("vans.xlsx", [
            { name, rows: trips },
            {
              name: "Notes",
              rows: [
                ["Fuel", "Cost"],
                ["Diesel", 90],
              ],
            },
          ]),
        ]);
        return looked(paper, {
          ...base,
          kind: "dots",
          measure: "Miles",
          rowIs: "van",
          rowsAre: "vans",
          rows: trips.slice(1).map((r) => ({ name: String(r[0]), values: [String(r[1])] })),
          title: "The green van went furthest",
        }).plain;
      };
    const year = press(await sheet("2025")),
      named = press(await sheet("Trips"));
    is("a sheet called by a year is said to be a sheet", year.includes("Read from the data file, sheet 2025."), year);
    is("a sheet with a name goes by it", named.includes("Read from the data file, Trips."), named);
    // One reading left out of the averages is called by its size, and a run by its number.
    const without = async (head: string, measure: string, sign: string, tail: string, rows: string[][], drop: string, prose: string) => {
      const mid = (k: string) => {
          const v = rows.filter((q) => q[1] === k && q[2] !== drop && q[0] !== drop).map((q) => Number(q[2]));
          return `${sign}${(v.reduce((n, x) => n + x, 0) / v.length).toFixed(2)}${tail}`;
        },
        M = ["Without it", "With it"].map((k) => [k, mid(k)]),
        { paper } = await planOf([
          file("till.csv", `${head}\n${rows.map((q) => q.join(",")).join("\n")}\n`),
          file("report.md", `${prose}\n\n${table(["When", "Average"], M)}`),
        ]);
      return looked(paper, {
        ...base,
        kind: "dots",
        measure,
        rowIs: "time",
        rowsAre: "times",
        rows: M.map(([name, v]) => ({ name: name!, values: [v!] })),
        title: "It went up with the new sign",
      }).every;
    };
    const lot = (seed: number, odd: string) => {
      const q = rng(seed),
        l = Array.from({ length: 90 }, (_, i) => [`${i + 1}`, i % 2 ? "With it" : "Without it", (18 + (i % 2 ? 5 : 0) + 9 * q()).toFixed(2)]);
      if (odd) l[40]![2] = odd;
      return l;
    };
    for (const [head, measure, sign, tail, odd, want] of [
      ["order,when,basket", "Average basket", "\u00a3", "", "1980.00", "without the \u00a31,980.00 basket"],
      ["order,when,basket", "Average basket", "", "", "980.00", "without the basket of 980"],
      ["plant,when,height (cm)", "Average height", "", " cm", "97.15", "without the height of 97.15 cm"],
      ["call,when,wait (min)", "Average wait", "", " min", "240.00", "without the wait of 240"],
    ] as const) {
      const g = await without(head, measure, sign, tail, lot(8, odd), odd, `I left out one of ${sign}${odd}${tail}.`),
        t = whole(g);
      is(`one reading left out: ${want}`, !!g && (t.includes(want.replace(/\.00\b/, "")) || t.includes(want)), [above(g), t.slice(0, 260)]);
    }
  }
});
