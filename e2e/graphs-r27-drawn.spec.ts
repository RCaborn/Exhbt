import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { besideLines } from "../components/graphs/draw/asked/line-inside";
import { figure } from "../components/graphs/draw/figure";
import { dateTicks } from "../components/graphs/draw/scale";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

test("r27-drawn", async () => {
  /** What a line graph shows of its title, and where its names stand, 26 December. Each rule with its opposite. Every project here is made up for the test. */

  type Word = { text: string; kinds: string[]; x: number; y: number };
  const words = (g: Checked | undefined, w = 720): Word[] =>
      g
        ? [...figure(g, [w], { id: "q" }).html.matchAll(/<text class="([^"]*)" x="([-\d.]+)" y="([-\d.]+)"[^>]*>([\s\S]*?)<\/text>/g)].map((t) => ({
            kinds: t[1]!.split(" "),
            x: Number(t[2]),
            y: Number(t[3]),
            text: t[4]!
              .replace(/<[^>]+>/g, "")
              .replace(/[\u00a0\s]+/g, " ")
              .trim(),
          }))
        : [],
    large = (g?: Checked, w?: number): string =>
      words(g, w)
        .filter((t) => t.kinds.includes("gx-f"))
        .map((t) => t.text)
        .join(" | "),
    all = (g?: Checked): string =>
      words(g)
        .map((t) => t.text)
        .join(" | "),
    named = (g: Checked | undefined, name: string): Word | undefined => words(g).find((t) => t.text.startsWith(name)),
    /** Where the plot ends on the right: under its last step. */
    edge = (g?: Checked): number =>
      Math.max(
        0,
        ...words(g)
          .filter((t) => t.kinds.includes("gx-tk") && t.y > 340)
          .map((t) => t.x),
      ),
    key = (g: Checked | undefined, k: number): string => {
      const id = g ? [...g.recipe.title.matchAll(/\{(\w+)\}/g)][k]?.[1] : undefined;
      return g?.recipe.facts.find((f) => f.id === id)?.key ?? "said";
    };
  type P = Parameters<typeof ask>[1];
  const line = async (head: string[], rows: (string | number)[][], text: string, title: string, more: P = {}, file: P["file"] = {}) =>
    ask(await withFile("log.csv", [head, ...rows], `# Notes\n\n${text}`), {
      kind: "lines",
      title,
      finding: text,
      measure: "Reading",
      file: { table: "T1", x: head[0], y: head.slice(1), how: "each", ...file },
      ...more,
    });

  /* ---------- Decimals that tell the readings apart ---------- */
  {
    const near = await line(
      ["hole", "bore"],
      [
        [1, 24.991],
        [2, 25.004],
        [3, 25.013],
        [4, 24.998],
        [5, 25.021],
      ],
      "The nominal bore was 25 mm and hole 5 was the widest.",
      "Hole 5 is the widest of the 25 mm bores",
      { measure: "Bore, mm" },
    );
    is(
      "five readings near 25 mm don't all print as 25",
      !/(?:^| )25(?: mm)?(?: |$)/.test(
        words(near.g)
          .filter((t) => t.kinds.includes("gx-b") || t.kinds.includes("gx-nm"))
          .map((t) => t.text)
          .join(" "),
      ),
      all(near.g),
      near.cant,
    );
    is("the widest is given as it was measured", /25\.02/.test(all(near.g)), all(near.g));
    const far = await line(
      ["hour", "ppm"],
      [
        [1, 412.4],
        [2, 640.2],
        [3, 1210.7],
      ],
      "It reached 1211 ppm in hour 3.",
      "The room reached 1211 ppm in hour 3",
      { measure: "Carbon dioxide, ppm" },
    );
    is("readings far apart need no decimals", /1,?211/.test(all(far.g)) && !/1,?210\.7/.test(all(far.g)), all(far.g), far.cant);
  }

  /* ---------- Dates along six to fourteen weeks ---------- */
  {
    const day = (d: number) => Date.UTC(2026, 1, 9 + d) / 864e5;
    for (const days of [30, 47, 55, 70, 95])
      is(
        `${days} days have dates along the bottom`,
        [4, 8].every((n) => dateTicks(day(0), day(days), n, "day").length >= 3),
        String(dateTicks(day(0), day(days), 4, "day").length),
      );
    is(
      "and a year still goes by months",
      dateTicks(day(0), day(360), 8, "month").length <= 8,
      String(dateTicks(day(0), day(360), 8, "month").length),
    );
  }

  /* ---------- What a line did between two places its title names ---------- */
  {
    const dose = [
        [5, 80],
        [10, 62],
        [15, 51],
        [20, 40],
      ],
      cut = await line(
        ["distance", "dose"],
        dose,
        "Moving back from 5 m to 20 m cut the dose by 50%, from 80 to 40.",
        "Moving back from 5 m to 20 m cuts the dose by 50%",
        { measure: "Dose, units", acrossName: "Distance, m" },
      );
    is(
      "\u201c50%\u201d between 5 m and 20 m is that line's own change",
      /^movepct:/.test(key(cut.g, 0)) || /^movepct:/.test(key(cut.g, 1)) || /^movepct:/.test(key(cut.g, 2)),
      [0, 1, 2].map((k) => key(cut.g, k)).join(" "),
      cut.cant,
    );
    is("it stands large on the graph", large(cut.g).includes("50%"), large(cut.g));
    is("with both readings", /\b80\b/.test(all(cut.g)) && /\b40\b/.test(all(cut.g)), all(cut.g));
    const no = await line(
      ["distance", "dose"],
      dose,
      "Moving back from 5 m to 20 m cut the dose by 50%. The screen alone cut it by 35%.",
      "A screen cuts the dose by 35%",
      { measure: "Dose, units", acrossName: "Distance, m" },
    );
    is(
      "a change of nothing on the graph isn't drawn there",
      !/^move/.test(key(no.g, 0)) && !large(no.g).includes("35%"),
      key(no.g, 0),
      large(no.g),
      no.cant,
    );
  }

  /* ---------- How far apart two lines are at most ---------- */
  {
    const beach = [
        [0, 5.2, 5.2],
        [10, 4.6, 3.9],
        [20, 3.9, 2.8],
        [30, 2.8, 2.4],
        [40, 1.9, 1.7],
        [50, 1.1, 1.0],
      ],
      most = await line(
        ["metres out", "October", "February"],
        beach,
        "The beach dropped by up to 1.1 m over the winter.",
        "The beach dropped by up to 1.1 m over the winter",
        { measure: "Height, m" },
      );
    is("\u201cup to 1.1 m\u201d is the widest gap", /^apart:20/.test(key(most.g, 0)), key(most.g, 0), most.cant);
    // Large where there is room for that, and bold on this steep pair.
    is(
      "and is written beside it",
      words(most.g).some(
        (t) => t.text === "1.1 m" && (t.kinds.includes("gx-f") || t.kinds.includes("gx-b")) && Math.abs(t.x - named(most.g, "20")!.x) < 60,
      ),
      all(most.g),
    );
    const flat = await line(
      ["metres out", "October", "February"],
      beach,
      "The two surveys were made 1.1 km apart.",
      "The two surveys were 1.1 km apart",
      { measure: "Height, m" },
    );
    is("a distance between two places is no gap of the lines", !/^apart/.test(key(flat.g, 0)), key(flat.g, 0), flat.cant);
  }

  /* ---------- "From" and "to" of one line ---------- */
  {
    const bins = [
        [1, 21, 19],
        [2, 22, 20],
        [3, 15, 21],
        [4, 14, 20],
        [5, 14, 21],
      ],
      fell = await line(
        ["week", "Signs", "No signs"],
        bins,
        "Wrong items fell from 21% to 14% where the signs were.",
        "Signs: wrong items fell from 21% to 14%",
        { measure: "Wrong items, %", strong: ["Signs"] },
      );
    is(
      "what the told line fell from and to are its own",
      key(fell.g, 0).includes("Signs") && !key(fell.g, 0).includes("No signs") && !key(fell.g, 1).includes("No signs"),
      key(fell.g, 0),
      key(fell.g, 1),
      fell.cant,
    );
    const lamp = await line(
      ["minute", "Near", "Far"],
      [
        [1, 571, 151],
        [2, 570, 150],
        [3, 566, 149],
      ],
      "Moving the lamp away took the current from 571 to 151 mA.",
      "Moving the lamp away takes the current from 571 to 151 mA",
      { measure: "Current, mA" },
    );
    is(
      "a number each of two lines is still one of each",
      key(lamp.g, 0).includes("Near") && key(lamp.g, 1).includes("Far"),
      key(lamp.g, 0),
      key(lamp.g, 1),
      lamp.cant,
    );
  }

  /* ---------- An amount is no count of readings ---------- */
  {
    const weeks = Array.from({ length: 12 }, (_, k) => [k + 1, 60 + 2 * k, 60 + (k > 8 ? 9 : k)]),
      o = await line(
        ["week", "A", "B"],
        weeks,
        "Practice A added 22 beats a minute and practice B added 9.",
        "Practice A added 22 beats a minute; practice B added 9",
        { measure: "Fastest clean tempo, bpm", limit: { low: "", high: "70", name: "Marked tempo", on: "up" } },
      );
    is("\u201cadded 9\u201d counts no weeks", !/^(?:rows|steps|past|short|in|out|up|down)/.test(key(o.g, 1)), key(o.g, 0), key(o.g, 1), o.cant);
  }

  /* ---------- Names stand beside their own lines ---------- */
  {
    const shore = [
        [0, 60, 0, 0],
        [3, 50, 5, 0],
        [6, 45, 15, 5],
        [9, 20, 35, 15],
        [12, 0, 50, 40],
        [15, 0, 10, 50],
        [18, 0, 0, 65],
        [21, 0, 0, 30],
        [24, 0, 0, 0],
      ],
      met = await line(["metres", "Serrated", "Bladder", "Barnacles"], shore, "Bladder wrack peaks at 12 m.", "Bladder wrack peaks at 12 m", {
        measure: "Cover, %",
        strong: ["Bladder"],
      }),
      n = ["Serrated", "Bladder", "Barnacles"].map((q) => named(met.g, q));
    is(
      "where the lines all end at nought each name stands beside its own line",
      n.every((t) => !!t && t.x < edge(met.g) - 20),
      n.map((t) => (t ? `${t.text} ${t.x}` : "none")).join(" | "),
      String(edge(met.g)),
      met.cant,
    );
    const fan = await line(
        ["week", "Plan", "Done"],
        [
          [1, 5, 5],
          [2, 20, 16],
          [3, 45, 33],
          [4, 80, 52],
        ],
        "By week 4 work worth 52 was done against 80 planned.",
        "Week 4: 52 done, 80 planned",
        { measure: "Money, thousands of pounds" },
      ),
      f = ["Plan", "Done"].map((q) => named(fan.g, q));
    is(
      "lines that end well apart keep their names at their ends",
      f.every((t) => !!t && t.x > edge(fan.g)),
      f.map((t) => (t ? `${t.text} ${t.x}` : "none")).join(" | "),
      String(edge(fan.g)),
      fan.cant,
    );
    const box = { x: 0, y: 0, w: 400, h: 200 },
      row = (y: number): { runs: [number, number][][]; w: number; h: number } => ({
        runs: [
          [
            [0, y],
            [400, y],
          ],
        ],
        w: 60,
        h: 16,
      });
    is("three lines with room between them all have a place", besideLines([row(40), row(100), row(160)], box)?.length === 3);
    is("where they run together there is none", besideLines([row(98), row(100), row(102)], box) === null);
  }

  /* ---------- A stretch's own rate, and only the stretches that are told ---------- */
  {
    const kg = [
        [1, 1, 10],
        [2, 6, 20],
        [3, 2, 10],
        [4, 1, 10],
        [5, 3, 30],
        [6, 1, 5],
        [7, 2, 8],
        [8, 1, 8],
      ],
      text = "By weight, wrong items fell from 22.5% on days 1 to 3 to 11.1% on days 4 to 6, then rose to 18.8% on days 7 to 8.",
      o = await line(
        ["day", "wrong_kg", "all_kg"],
        kg,
        text,
        "Wrong items fell from 22.5% to 11.1% by weight",
        { measure: "Wrong items, % of weight", finding: "Wrong items fell from 22.5% on days 1 to 3 to 11.1% on days 4 to 6, by weight." },
        { y: "wrong_kg", over: "all_kg", times: "100" },
      );
    is("the level lines are called overall rates", /overall/i.test(o.words), o.words.slice(0, 260), o.cant);
    is("both numbers of the title are there", all(o.g).includes("22.5%") && all(o.g).includes("11.1%"), all(o.g));
    is("and the stretch that the finding doesn't speak of has no line", !all(o.g).includes("18.8%"), all(o.g));
  }
});
