import { test } from "@playwright/test";
import { askedGraph, candidates, printed } from "../lib/graphs/eye";
import { offersOf } from "../lib/graphs/offers";
import { paperOf } from "../lib/graphs/paper";
import { type Material } from "../lib/graphs/read-all";
import { is } from "./graphs";
import { plan, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40, tried by somebody who hoped to break it. Each fault found on a made-up project has its test here, beside a project that looks the same and where the picture is right.
 * The numbers held against the pictures are worked out in this file from the rows, by hand or by a sum of its own.
 */
test("round 40, tried by somebody who hoped to break it", async () => {
  type Some = Parameters<typeof plan>[0];
  type Rows = (string | number)[][];
  const seen = async (m: Material, p: Some) => {
      const { paper } = paperOf(m),
        q = plan(p);
      return candidates(paper.m, paper, q, await askedGraph(paper.m, paper, q)).map((c) => {
        const w = printed(c.g);
        return { form: c.g.recipe.form ?? c.from, special: !!c.g.recipe.form, on: w.on, over: w.over.join(" "), behind: w.behind.join(" ") };
      });
    },
    /** The picture of one kind, all its words in one line. */ drawn = async (m: Material, form: string, p: Some) => {
      const q = (await seen(m, p)).find((c) => c.special && c.form === form);
      return { there: !!q, on: q?.on ?? [], over: q?.over ?? "", behind: q?.behind ?? "" };
    },
    of = (m: Material, form: string) => offersOf(m).find((o) => o.form === form),
    forms = (m: Material) =>
      offersOf(m)
        .map((o) => o.form)
        .join(),
    /** Numbers that look drawn from a hat and are the same each time. */ hat = (k: number, n: number) => ((k * 7919 + 13) % 104729) % n,
    iso = (n: number) => new Date(Date.UTC(2025, 3, 7) + n * 864e5).toISOString().slice(0, 10),
    range = <T,>(n: number, f: (k: number) => T) => Array.from({ length: n }, (_, k) => f(k));

  /* 1. What was taken out alive has not died. */
  {
    const NOTES: Record<number, string> = {
        4: "sold alive at the fair",
        10: "not dead, moved to a friend's garden",
        16: "withdrawn from the trial",
        21: "eaten by slugs",
      },
      life = range(36, (k) => ({ mix: k % 2 ? "peat" : "bark", day: k % 2 ? 30 + k * 2 : 6 + k * 2, note: NOTES[k] ?? "" })),
      rows = life.map((q, k) => [k + 1, q.mix, iso(0), q.day < 90 ? iso(q.day) : "", q.note]),
      text =
        "# Which mix keeps willow cuttings alive?\n\nI potted 36 willow cuttings on 7 April 2025, 18 in peat and 18 in bark. I stopped looking on 6 July, after 90 days. A blank under out means the cutting was still alive.\n",
      p: Some = {
        kind: "lines",
        title: "Cuttings in bark died sooner than those in peat",
        measure: "Days until the cutting died",
        file: { table: "T1", y: "out", by: "mix" },
        also: ["O1"],
      },
      pots = (notes: (k: number) => string) =>
        withFile("cuttings.csv", [["pot", "mix", "in", "out", "remarks"], ...rows.map((r, k) => [...r.slice(0, 4), notes(k)])], text),
      /** Kaplan and Meier's sum over the bark cuttings, up to a day. */ left = (day: number, out: (k: number) => boolean) => {
        let s = 1;
        const bark = life.map((q, k) => ({ ...q, k })).filter((q) => q.mix === "bark");
        for (const q of [...bark].sort((a, b) => a.day - b.day))
          if (q.day <= day && !out(q.k)) s *= 1 - 1 / bark.filter((w) => w.day >= q.day).length;
        return `${Math.round(s * 100)}%`;
      },
      a = await drawn(await pots((k) => NOTES[k] ?? ""), "stay", p),
      b = await drawn(await pots((k) => (k === 4 ? "no longer alive" : k === 10 ? "died, taken out of the trial" : "")), "stay", p),
      day = (l: string[]) => Number(/^Day (\d+)$/.exec(l.find((s) => /^Day \d+$/.test(s)) ?? "")?.[1]);
    is(
      "three taken out alive don't count as dead",
      a.on.includes(left(day(a.on), (k) => k in NOTES && k !== 21)),
      `${left(day(a.on), (k) => k in NOTES && k !== 21)} in ${a.on.join(" | ")}`,
    );
    is("and the picture says so", /\b3 were taken out before the end\b/.test(a.behind), a.behind);
    is(
      "those that died and then were cleared away do",
      b.on.includes(left(day(b.on), () => false)) && !/taken out/.test(b.behind),
      `${b.on.join(" | ")} ${b.behind}`,
    );
  }
  /* 2. A blank that nobody filled in is no survivor, and what was "still playing at the end" has to be a thing of the table. */
  {
    const bills = (text: string) =>
      withFile(
        "invoices.csv",
        [
          ["inv", "how", "raised", "settled"],
          ...range(30, (k) => [k + 1, k % 2 ? "letter" : "email", iso(k), k % 7 === 3 ? "" : iso(k + 3 + hat(k, 20))]),
        ],
        `# Which invoices are settled sooner?\n\n${text}\n`,
      );
    is(
      "a date the clerk forgot is a gap",
      !of(
        await bills("The old mill is still standing by the yard. Settled dates were missing for some because the clerk forgot to write them down."),
        "stay",
      ),
    );
    is(
      "a blank for those still unpaid is a wait not over",
      !!of(await bills("I took 30 invoices. A blank means it was still unpaid when I stopped."), "stay"),
    );
    const ropes = (text: string) =>
      withFile(
        "ropes.csv",
        [
          ["rope", "stuff", "weeks_in_store", "worn"],
          ...range(40, (k) => [k + 1, k % 2 ? "steel" : "nylon", 100 + hat(k, 400), hat(k, 3) ? "y" : "n"]),
        ],
        `# Which ropes are worn?\n\nI looked at 40 ropes. ${text}\n`,
      );
    is(
      "a radio still playing says nothing of the ropes",
      !of(await ropes("A radio was still playing at the end."), "stay"),
      forms(await ropes("A radio was still playing at the end.")),
    );
    is("ropes still sound at the end do", !!of(await ropes("Ropes still sound at the end have an n under worn."), "stay"));
  }
  /* 3. Several readings at an angle are one dot, and it says so. */
  {
    const deg = range(12, (k) => k * 30),
      horn = (unit: string, text: string, heads = "blast") =>
        withFile(
          "horn.csv",
          [
            ["angle", heads, `level_${unit}`],
            ...deg.flatMap((d) =>
              [1, 2, 3].map((r) => [d, r, d === 90 && r === 2 ? "" : Math.round(70 - 12 * (1 - Math.cos((d * Math.PI) / 180)) + (r - 2) * 2)]),
            ),
          ],
          `# All the way round on a turntable\n\nI turned it through a full circle ${text}.\n`,
        ),
      p = (unit: string): Some => ({
        kind: "lines",
        title: "It was weaker behind than in front",
        measure: `Level (${unit})`,
        file: { table: "T1", y: `level_${unit}`, x: "angle", how: "average" },
        also: ["O1"],
      }),
      loud = await drawn(await horn("dB", "and blew it three times at each angle"), "round", p("dB")),
      radio = await drawn(await horn("dBm", "and took the radio signal from the aerial three times at each angle"), "round", p("dBm"));
    is("each dot is an average, not a reading", /Each dot averages 2 to 3 readings/.test(loud.over), loud.over);
    // 70 at the front and 46 behind, each the middle of three.
    is("the drop is between the averages", loud.on.includes("24 dB"), loud.on.join(" | "));
    is("a horn is louder", /louder/.test(loud.over) && !/stronger/.test(loud.over), loud.over);
    is(
      "a radio signal is stronger",
      /stronger/.test(radio.over) && !/loud|quiet/.test(`${radio.over} ${radio.on.join(" ")} ${radio.behind}`),
      `${radio.over} ${radio.on.join(" ")}`,
    );
    is("three goes at each angle are no three lines", !of(await horn("dB", "and blew it three times at each angle"), "round")?.parts.by);
    is(
      "three speeds of a fan are",
      of(await horn("dB", "with the fan at speeds 1, 2 and 3", "speed"), "round")?.parts.by === "speed",
      JSON.stringify(of(await horn("dB", "with the fan at speeds 1, 2 and 3", "speed"), "round")?.parts),
    );
  }
  /* 4. Two scores, and one of them wasn't taken for everybody. */
  {
    const T = range(80, (k) => {
        const y = k % 4 === 0 ? 1 : 0;
        return {
          y,
          gait: y ? 45 + hat(k, 50) : 10 + hat(k, 60),
          heat: y ? 40 + hat(k + 9, 50) : 20 + hat(k + 9, 60),
          none: k % 8 === 1 || k % 8 === 4,
        };
      }),
      area = (R: { y: number; v: number }[]) => {
        const pairs = R.filter((a) => a.y).flatMap((a) => R.filter((b) => !b.y).map((b) => (a.v > b.v ? 1 : a.v === b.v ? 0.5 : 0)));
        return (pairs.reduce<number>((s, v) => s + v, 0) / pairs.length).toFixed(2);
      },
      look = async (gaps: boolean) => {
        const on = T.filter((r) => !gaps || !r.none),
          a = area(T.map((r) => ({ y: r.y, v: r.gait }))),
          b = area(on.map((r) => ({ y: r.y, v: r.heat })));
        return {
          a,
          b,
          ...(await drawn(
            await withFile(
              "horses.csv",
              [["horse", "gait_score", "heat_score", "lame"], ...T.map((r, k) => [k + 1, r.gait, gaps && r.none ? "" : r.heat, r.y])],
              `# Which score finds a lame horse?\n\n80 horses were scored for gait and for heat in the leg, and a vet said which were lame (1) and which were sound (0). The area under the curve was ${a} for the gait score and ${b} for the heat score.\n`,
            ),
            "curve",
            {
              title: "The gait score finds lame horses better than the heat score",
              measure: "Area under the curve",
              rows: [
                ["Gait score", a],
                ["Heat score", b],
              ],
            },
          )),
        };
      },
      some = await look(true),
      whole = await look(false);
    is("both areas are the file's", some.on.some((s) => s.includes(some.a)) && some.on.some((s) => s.includes(some.b)), some.on.join(" | "));
    is(
      "60 of the 80 stand behind one of the curves",
      /\b60 to 80 horses\b/.test(some.over) && /\b20 horses\b[^.]*heat score/.test(some.behind),
      `${some.over} ${some.behind}`,
    );
    is(
      "all 80 behind both, where nobody is missing",
      /\b80 horses\b/.test(whole.over) && !/60 to/.test(whole.over) && !/missing/.test(whole.behind),
      `${whole.over} ${whole.behind}`,
    );
  }
  /* 5. Numbers told in sentences come from the write-up, whatever file lies beside it. */
  {
    const m = await withFile(
        "papers.csv",
        [["paper", "year", "bees"], ...range(14, (k) => [`Paper ${k + 1}`, 2004 + k, 20 + hat(k, 80)])],
        "# Do hedges help bees? A review\n\nMy search found 412 records. After removing 96 duplicates, 316 titles and abstracts were screened. I excluded 270 of them: 201 were about honey yields and 69 were not from Europe. I read 46 in full. Of those, 32 were excluded because they had no control. That left 14 studies in the review.\n",
      ),
      q = await drawn(m, "sift", {
        title: "Of 412 records found, 14 studies were included",
        measure: "Records",
        rows: [
          ["Found", "412"],
          ["Included", "14"],
        ],
      });
    is(
      "the review is drawn from its sentences",
      q.there && /Read from the write-up/.test(q.behind) && !/data file/.test(q.behind),
      `${forms(m)} ${JSON.stringify(q)}`,
    );
    const log = await withFile(
        "course.csv",
        [
          ["person", "came", "sat test", "passed"],
          ...range(60, (k) => [k + 1, k < 40 ? "Y" : "N", k < 25 ? "Y" : k < 40 ? "N" : "", k < 10 ? "Y" : k < 25 ? "N" : ""]),
        ],
        "# A first aid course\n\n60 people booked, 40 came, 25 sat the test and 10 passed.\n",
      ),
      l = await drawn(log, "sift", {
        title: "Of 60 people who booked, 10 passed",
        measure: "People",
        rows: [
          ["Booked", "60"],
          ["Passed", "10"],
        ],
        also: ["O1"],
      });
    is("a log is read from the file", l.there && !/Read from the write-up/.test(l.behind), l.behind);
  }
  /* 6. The days between two events are of the two that the title names. */
  {
    const ev: Rows = [
        ["3 Feb 2023", "Boiler fails"],
        ["9 Feb 2023", "Pool shuts"],
        ["20 Mar 2023", "Friends of the pool formed"],
        ["1 Jul 2023", "Council offers the lease"],
        ["15 Oct 2023", "Lease signed"],
        ["2 Feb 2024", "Boiler replaced"],
        ["29 Mar 2024", "Pool opens again"],
      ],
      log = (heads: string[], rows: Rows, text: string) => withFile("log.csv", [heads, ...rows], text),
      pool = await log(
        ["dt", "what"],
        ev,
        "# How a village saved its pool\n\nI put together the events from the parish magazine. The pool shut on 9 February 2023 and opened again on 29 March 2024.\n",
      ),
      days = (n: number): Some => ({
        kind: "dates",
        title: `The pool opened again ${n} days after it shut`,
        measure: "Events",
        file: { table: "T1", x: "dt", by: "what", how: "count", step: "day" },
        strong: ["Pool shuts", "Pool opens again"],
      });
    is("414 days from the shutting to the opening", (await drawn(pool, "events", days(414))).on.includes("414 days"));
    // The 3rd of February to the 29th of March is 420, and that is the boiler.
    is("420 is from the boiler, and no picture stands under it", !(await seen(pool, days(420))).length);
    const runs = ev.map(([d], k) => [d!, ["hill run", "track", "long run", "rest walk", "tempo", "race", "jog"][k]!, 20 + k * 5]);
    is(
      "a diary with the minutes of each run is no list of events",
      !of(await log(["dt", "what", "mins"], runs, "# My running diary\n\nI trained for an event from 3 February 2023 to 29 March 2024.\n"), "events"),
    );
    const kept = await log(
      ["dt", "what", "use"],
      ev.map((r, k) => [...r, k % 3 ? "y" : "n"]),
      "# How a village saved its pool\n\nI put together the events from the parish magazine.\n",
    );
    is(
      "yes and no under use are no two sides",
      !of(kept, "events")?.parts.by && !Object.values(of(kept, "events")?.parts ?? {}).includes("use"),
      JSON.stringify(of(kept, "events")),
    );
  }
  /* 7. A short heading that shortens another word of the write-up too. */
  {
    const T = range(50, (k) => [k + 1, 20 + hat(k, 300), 1 + hat(k, 9)]),
      at = async (head: string, text: string) => of(await withFile("rods.csv", [["rod", head, "age"], ...T], `# What I found\n\n${text}\n`), "clock");
    is("str is the strength", !(await at("str", "str is the strength. The lightning strike came from the north-west, 320 degrees by the compass.")));
    is("head is the headcount", !(await at("head", "Under Head I put the headcount. The halls in the north were fuller.")));
    is("asp is the asparagus", !(await at("asp", "asp is how many spears of asparagus each bed gave. Beds with a southerly aspect gave most.")));
    is(
      "hdg is the heading",
      (await at("hdg", "I read the heading of each snail off a compass, in degrees. Most went to the east."))?.parts.at === "hdg",
    );
  }
  /* 8. "st" is a start only where the rest of the heading has its finish. */
  {
    const jobs = ["Dig", "Pour", "Frame", "Roof", "Paint"],
      S = [0, 8, 14, 35, 49],
      E1 = [7, 11, 32, 46, 58],
      rows = jobs.map((j, k) => [j, iso(S[k]!), iso(E1[k]!), iso(S[k]! + k * 7), iso(E1[k]! + 4 + k * 5)]);
    is(
      "Mill st and Back end are two roads",
      !of(
        await withFile(
          "salt.csv",
          [["gritter", "Mill st", "Back end"], ...rows.map((r) => r.slice(0, 3))],
          "# When were the roads salted?\n\nEach gritter salted Mill Street first and Back End later.\n",
        ),
        "spans",
      ),
    );
    const barn = of(
      await withFile(
        "barn.csv",
        [["job", "Pl st", "Pl fin", "Act st", "Act fin"], ...rows],
        "# Building a barn\n\nThe barn was planned to be painted by June and was late.\n",
      ),
      "spans",
    );
    is("Pl st and Act st are the plan and what happened", barn?.set?.plan === true, JSON.stringify(barn));
  }
  /* 9. 1, 2, 3 down every row is no reading, whatever heads it. */
  {
    const T = range(24, (k) => [k + 1, k % 2 ? "ash" : "elm", 300 + hat(k, 90)]),
      planks = (heads: string[], rows: Rows) =>
        withFile("planks.csv", [heads, ...rows], "# Which plank holds most?\n\n24 planks were loaded until they broke.\n"),
      ys = (m: Material) =>
        offersOf(m).flatMap((o) =>
          Object.entries(o.parts)
            .filter(([k]) => /^y/.test(k))
            .map(([, v]) => v),
        );
    is(
      "the plank's own number isn't drawn along its load",
      !ys(await planks(["plank", "wood", "load"], T)).includes("plank"),
      ys(await planks(["plank", "wood", "load"], T)).join(),
    );
    const flex = await planks(
      ["flex", "wood", "load"],
      T.map((r, k) => [1 + hat(k + 4, 24), r[1]!, r[2]!]),
    );
    is("a reading of the same size in no order is", ys(flex).includes("flex"), ys(flex).join());
  }
  /* 10. Limits of agreement that are of other readings than the table's. */
  {
    const T = range(30, (k) => {
        const a = 20 + hat(k, 60);
        return [k + 1, a, a - 2 + hat(k + 5, 6)];
      }),
      d = T.map((r) => r[2]! - r[1]!),
      mid = d.reduce((s, v) => s + v, 0) / 30,
      sd = Math.sqrt(d.reduce((s, v) => s + (v - mid) ** 2, 0) / 29),
      two = (heads: string[], lo: number, hi: number) =>
        withFile(
          "two.csv",
          [["diver", ...heads], ...T],
          `# Two depth gauges\n\nTwo gauges were compared. The 95% limits of agreement were ${lo.toFixed(1)} to ${hi.toFixed(1)}.\n`,
        );
    is("a diver's mass and lunch agree on nothing", !of(await two(["mass", "lunch"], -14.4, 16.6), "agree"));
    is("the two gauges do, by their own limits", !!of(await two(["old", "new"], mid - 1.96 * sd, mid + 1.96 * sd), "agree"));
  }
  /* 11. Places keep their capitals. */
  {
    const band = ["0-15", "16-24", "25-44", "45-64", "65+"],
      A = [30, 44, 60, 52, 14],
      B = [28, 20, 41, 66, 49],
      p = (a: string, b: string): Some => ({
        kind: "sides",
        title: `49 swimmers at the ${b} were 65 or over, against 14 at the ${a}`,
        measure: "Swimmers",
        file: { table: "T1", y: "swimmers", x: "age", by: "bath", how: "each" },
        also: ["O1"],
      }),
      baths = (a: string, b: string, text: string) =>
        withFile(
          "baths.csv",
          [["bath", "age", "swimmers"], ...band.map((x, k) => [a, x, A[k]!]), ...band.map((x, k) => [b, x, B[k]!])],
          `# Who swims where?\n\n${text}\n`,
        ),
      towns = await drawn(await baths("Lido", "Spa", "200 people were counted at the Lido and 204 at the Spa."), "pyramid", p("Lido", "Spa")),
      sexes = await drawn(await baths("Men", "Women", "200 men and 204 women were counted."), "pyramid", p("Men", "Women"));
    is("the extra Spa, as the write-up has it", /extra Spa\b/.test(towns.over), towns.over);
    is("the extra women, small", /extra women\b/.test(sexes.over), sexes.over);
  }
  /* 12. So many for every 100 dogs is a rate, and a dot for each would be of nobody. */
  {
    const band = ["0-1", "2-3", "4-5", "6-7", "8-9", "10-11", "12-13", "14-15"],
      vets = (text: string) =>
        withFile(
          "ages.csv",
          [["vet", "age", "visits"], ...["Dee", "Lune"].flatMap((v, w) => band.map((b, k) => [v, b, 12 + hat(k + 9 * w, 50)]))],
          `# Two surgeries\n\n${text}\n`,
        ),
      rate = await vets("The table gives visits per 100 dogs in each age band at Dee and at Lune."),
      count = await vets("The table gives the visits by dogs in each age band at Dee and at Lune.");
    is("a rate has no back to back crowds", !of(rate, "pyramid"), forms(rate));
    is("a count has", !!of(count, "pyramid"), forms(count));
  }
});
