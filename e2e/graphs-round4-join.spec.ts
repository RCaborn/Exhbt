import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { choose, readAll, settle, type Settled } from "../lib/graphs";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { RecipeSchema, type Pick } from "../lib/graphs/recipe";
import { is } from "./graphs";
import { KEPT, TEN } from "./fixtures/graphs/cases/where";

/**
 * Round four, joined: twenty-four made-up projects, each with a title that is true of its rows and one that isn't,
 * and the faults found by reading every picture. The first run, before any mending, kept 13 of the 24 true titles and let 7
 * of the 24 false ones through, so these were mended against and are no longer a fair test.
 */
test("fifty-two made-up projects: what each page counts, what is written large, and which titles stand", async () => {
  test.setTimeout(120_000);
  type Case = { id: string; kind: string; report: string; files: [string, string][]; answer: Partial<Pick>; wrong: string };
  const CASES = JSON.parse(readFileSync(join(KEPT, "cases6.json"), "utf8")) as Case[];
  const load = async (files: [string, string][]) => settle(await readAll(files.map(([name, s]) => ({ name, bytes: new TextEncoder().encode(s) }))));
  const E: Pick = { form: "marks", table: "T1", x: "", y: [], by: "", mark: "", also: [], title: "", note: "", line: "", tested: "", names: [] };
  const draw = (m: Settled, q: Partial<Pick>) => {
    const o = choose(m, { ...E, ...q }),
      r = o.graph?.recipe;
    if (r) RecipeSchema.parse(JSON.parse(JSON.stringify(r)));
    const one = (w: number) =>
      o.graph ? figure(o.graph, [w], { id: `j${w}` }).html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "") : "";
    const wide = one(720),
      narrow = one(340),
      big = (h: string) => [...h.matchAll(/<text class="gx-t gx-f[^>]*>([\s\S]*?)<\/text>/g)].map((z) => z[1]!.replace(/<[^>]+>/g, ""));
    return {
      o,
      r,
      title: r ? fill(r.title, r) : "",
      wide,
      narrow,
      big: big(wide),
      mark: m.facts.find((f) => f.id === r?.mark)?.words ?? "",
      page: wide.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "),
    };
  };

  /* ---------- the twenty-four ---------- */
  /** What each page says it counts, and what is written large on it. Round 5: a short unit in letters stands beside the numbers printed large, and on the scale's name for the rest. */
  const WANT: Record<string, [RegExp | null, string[] | null]> = {
    ferries: [/^5 routes, one line each/, ["26"]],
    venues: [/^6 venues, one dot each/, []],
    podcast: [/^6 months, one dot each/, ["590"]],
    parks: [/^4 projects, one line each/, ["£8.6k"]],
    walking: [/^2 groups, one line each/, ["148 mmHg", "136 mmHg"]],
    consent: [/^4 languages, one line each/, ["59%"]],
    zines: [/^5 print runs, one dot each/, ["£4.10", "£0.84"]],
    hearings: [/^4 courts, one line each/, ["31 weeks", "66 weeks"]],
    stammer: [/^8 speakers, one line each/, []],
    scooters: [/^6 scooters, one dot each/, ["26.3 km"]],
    bats: [/^32 readings, one dot each/, null],
    letters: [/^6 letters, one line each/, []],
    fabric: [/^5 fabrics, one dot each/, ["9.6%"]],
    roast: [/^27 cups, one dot each/, null],
    helpline: [/^210 calls, one dot each/, null],
    glasshouse: [/^240 readings, one dot each/, null],
    bikes: [/^180 rides, one dot each/, null],
    workshop: [/^60 stoppages in 4 groups, one dot for each group/, ["33"]],
    ward: [/^192 readings/, null],
    parcels: [null, null],
    board: [null, ["9.4", "6.1"]],
    postcards: [null, ["18", "41"]],
    shop: [null, ["31"]],
    breakfast: [null, ["61"]],
  };
  for (const c of CASES) {
    const m = await load([...c.files, ["report.md", c.report]]),
      id = (q: string) => (q.startsWith("<") ? m.ids(m.said.find((s) => s.text.startsWith(q.slice(1)))!) : q),
      a = { ...c.answer, y: (c.answer.y ?? []).map(id), mark: id(c.answer.mark ?? "") };
    const right = draw(m, a),
      wrong = draw(m, { ...a, title: c.wrong }),
      [says, big] = WANT[c.id]!;
    // The walking title is thirteen words, one over the limit, and that is my mistake and not the engine's. Its graph is still right.
    if (c.id === "walking")
      is(
        "walking: a title of 13 words that needs three lines on a phone is refused, and the graph stands",
        right.title !== c.answer.title && right.o.misses.some((q) => /13 words, over 12/.test(q.what)),
        right.title,
      );
    else is(`${c.id}: the true title is kept`, right.title === c.answer.title, `${right.title} | ${right.o.misses.map((q) => q.what).join(" / ")}`);
    is(`${c.id}: the false title is refused`, wrong.title !== c.wrong, wrong.title);
    // Round 5: a count the page already makes plain isn't printed, so this is read from what a screen reader hears.
    if (says) {
      const sub = (/aria-label="([^"]*)"/.exec(right.wide)?.[1] ?? "")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .slice(right.title.length + 2)
        .trim();
      is(`${c.id}: what one mark is`, says.test(sub), sub.slice(0, 90));
    }
    if (big) is(`${c.id}: what is written large`, JSON.stringify(right.big) === JSON.stringify(big), right.big.join());
  }

  /* ---------- found by reading the pictures ---------- */
  const find = (id: string) => CASES.find((c) => c.id === id)!,
    see = async (id: string, more: Partial<Pick> = {}) => {
      const c = find(id),
        m = await load([...c.files, ["report.md", c.report]]);
      return draw(m, { ...c.answer, ...more });
    };
  {
    const q = await see("scooters");
    is("a claimed value the title is about is a line on the graph", /Claimed range 25 km/.test(q.page), q.page.slice(0, 200));
  }
  {
    const q = await see("glasshouse");
    is("a slope of a percentage is in points", /−2\.15 points for each °C/.test(q.page) && !/2\.15%/.test(q.page), q.page.slice(0, 260));
  }
  {
    const q = await see("bikes");
    is(
      "the hidden table calls Y and N what the picture calls them",
      /Rain: yes 70/.test(q.page.slice(q.page.lastIndexOf("Largest"))),
      q.page.slice(-260),
    );
  }
  {
    const q = await see("parks");
    is("a heading of a year with a word for £000 is money", /−£12\.4k/.test(q.page) && /£8\.6k/.test(q.page), q.page.slice(0, 200));
  }
  {
    const m = await load([
        ["visits.csv", "Quarter,Visitors\nQ1,310\nQ2,480\nQ3,655\nQ4,290\n"],
        ["r.md", "# Visits\n\nThe museum was busiest in the third quarter.\n"],
      ]),
      t = (title: string) => draw(m, { form: "time", x: "Quarter", y: ["Visitors"], title }).title === title;
    is(
      "the third quarter is Q3",
      t("The museum was busiest in the third quarter") && t("Visitors peaked in Q3") && t("The third quarter was the busiest"),
    );
    is(
      "and the second one isn't",
      !t("The museum was busiest in the second quarter") && !t("Visitors peaked in Q2") && !t("The second quarter was the busiest"),
    );
  }
  {
    const m = await load([
        [
          "ph.csv",
          "Tank,Day,Start,End\n" +
            ["A", "B", "C", "D"]
              .flatMap((q, i) => [1, 2, 3].map((d) => `${q},${d},${(6.2 + i * 0.2).toFixed(1)},${(7.2 + i * 0.1).toFixed(1)}`))
              .join("\n"),
        ],
        ["r.md", "# pH in four tanks\n\nI measured pH at the start and the end.\n"],
      ]),
      t = (title: string) => draw(m, { y: ["Start", "End"], title }).title === title;
    is("a rising pH is less acid", t("Every tank became less acid") && t("Every tank became more alkaline"));
    is("and not more", !t("Every tank became more acid") && !t("Every tank became less alkaline"));
  }
  {
    const rows = ["Library", "Canteen", "Gym"].flatMap((r, i) =>
        ["morning", "midday", "evening"].map((h, k) => `${r},${h},${16 + i + k * 3},${19 + i * 2 + k * 4}`),
      ),
      m = await load([
        ["warm.csv", `Room,Slot,Before,After\n${rows.join("\n")}\n`],
        ["r.md", "# Did the new boiler help?\n\nFigures are in °C.\n\nIn the evening slot the gym went from 24 °C to 31 °C.\n"],
      ]);
    is("a title may be made of short names", draw(m, { y: ["Before", "After"], title: "The gym warmed most" }).title === "The gym warmed most");
    is("and still has to be true", draw(m, { y: ["Before", "After"], title: "The library warmed most" }).title !== "The library warmed most");
  }
  {
    const m = await load([
      ["club.csv", "Season,Members\n1,48\n2,55\n3,63\n4,71\n5,84\n6,95\n"],
      ["r.md", "# The chess club\n\nMembers rose from 48 to 95 over six seasons.\n"],
    ]);
    is(
      "a title about the whole run is read from its two ends",
      JSON.stringify(draw(m, { form: "time", x: "Season", y: ["Members"], title: "Members nearly doubled in six seasons" }).big) === '["48","95"]',
    );
  }
  {
    const m = await load([
        ["late.csv", "Month,Valley (min late),Coast (min late)\n1,3.1,6.8\n2,3.6,6.1\n3,4.4,5.2\n4,4.9,4.6\n5,5.8,4.1\n6,6.6,3.3\n"],
        ["r.md", "# Two lines\n\nDelays on the coast line halved.\n"],
      ]),
      q = draw(m, { form: "time", x: "Month", y: ["Valley (min late)", "Coast (min late)"], title: "Delays on the coast line halved in six months" });
    is("two columns as two lines say what they measure", /Min late/.test(q.page), q.page.slice(0, 160));
  }
  {
    const m = await load([
        [
          "milk.md",
          "# Milk poured away\n\nTable 1. Milk poured away, % of milk delivered\nMonth      Nursery   Juniors\nJanuary    8.4       4.0\nFebruary   6.9       4.2\nMarch      5.0       3.9\nApril      3.1       3.8\n\nThe nursery fell from 8.4% to 3.1%.\n",
        ],
      ]),
      q = draw(m, { form: "time", x: "Month", y: ["Nursery", "Juniors"], title: "The nursery poured away less milk" });
    is("or take it from the caption", /Milk poured away, %/.test(q.page.slice(q.page.indexOf(q.title) + q.title.length)), q.page.slice(0, 160));
  }
  {
    const read = async (id: string) => {
        const h = join(TEN, id),
          { readdirSync } = await import("node:fs");
        return load(readdirSync(h).map((n) => [n, readFileSync(join(h, n), "utf8")]));
      },
      A = JSON.parse(readFileSync(join(TEN, "answers.json"), "utf8"));
    const q = draw(await read("before-and-after"), A["before-and-after"]);
    is("the workshop is marked where it ended, over the limit", JSON.stringify(q.big) === '["60 dB"]', q.big.join());
    const s = draw(await read("short-heading"), A["short-heading"]);
    is("a column that isn't drawn isn't explained", !/minus/.test(s.page), s.page.slice(-300));
    const l = draw(await read("loss-in-brackets"), A["loss-in-brackets"]);
    is("no line in the hidden table calls the nought line the smallest", !/Smallest[^|]{0,30} 0 /.test(l.page));
  }

  /* ---------- twenty-eight more, written after the first mending ---------- */
  // Unseen, sixteen of these gave 9 true titles kept and 5 false ones through, and the last twelve 7 and 2. They were mended against as well.
  type More = Case & { want?: string };
  const MORE = ["cases7", "cases8"].flatMap((n) => JSON.parse(readFileSync(join(KEPT, `${n}.json`), "utf8")) as More[]);
  const with2 = async (id: string) => {
    const c = MORE.find((q) => q.id === id)!,
      m = await load([...c.files, ["report.md", c.report]]),
      sid = (q: string) => (q.startsWith("<") ? m.ids(m.said.find((s) => s.text.startsWith(q.slice(1)))!) : q);
    return { m, c, a: { ...c.answer, y: (c.answer.y ?? []).map(sid), mark: sid(c.answer.mark ?? "") } };
  };
  const LARGE: Record<string, string[]> = {
    potholes: ["12"],
    choir: ["4"],
    cinema: ["\u2212£117"],
    allotment: ["410"],
    bolts: ["9.4 kN"],
    screens: ["21 h"],
    queue: ["34", "19"],
    footbridge: ["12"],
    radio: ["\u2212£20"],
    beehives: ["18 kg", "11 kg"],
    bus: ["19"],
    glasses: ["9"],
    subtitles: [],
    lights: [],
  };
  for (const { id } of MORE) {
    const { m, c, a } = await with2(id),
      right = draw(m, a),
      wrong = draw(m, { ...a, title: c.wrong });
    is(`${id}: the true title is kept`, right.title === c.answer.title, `${right.title} | ${right.o.misses.map((q) => q.what).join(" / ")}`);
    is(`${id}: the false title is refused`, wrong.title !== c.wrong, wrong.title);
    if (LARGE[id])
      is(`${id}: what is written large`, JSON.stringify(right.big.slice().sort()) === JSON.stringify(LARGE[id]!.slice().sort()), right.big.join());
  }
  /** One project, titles that are true of it and titles that aren't. */
  const TRUE: Record<string, [string[], string[]]> = {
    allotment: [["The waiting list was longest in 2022"], ["The waiting list was longest in 2020", "The waiting list kept growing after 2022"]],
    cinema: [
      ["Night Bus made the smallest loss", "Old Harbour made the biggest surplus", "Two films lost money"],
      ["Winter Light made the smallest loss", "The Orchard made the biggest surplus", "Three films lost money"],
    ],
    choir: [
      ["The tenors lost more than half their singers", "Every part lost singers"],
      ["The choir lost a third of its altos", "Under half of the tenors left", "The sopranos lost the most singers"],
    ],
    potholes: [
      ["Mill Road had the most potholes reported"],
      ["Canal Street had the most potholes reported", "Park Lane had the most potholes mended"],
    ],
    lights: [
      ["Elm Way more than halved its energy use", "Energy use fell on every street"],
      ["Oak Rise more than halved its energy use", "Every street more than halved its energy use", "Energy use rose on every street"],
    ],
    taps: [
      ["Push taps used less water", "Twist taps used twice as much water"],
      ["Twist taps used less water", "Twist taps used half as much water"],
    ],
    knots: [
      ["The granny knot held least", "The bowline held five times the granny knot"],
      ["The reef knot held least", "The bowline held three times the granny knot"],
    ],
    survey: [
      ["About two in three students would use a repair cafe"],
      ["Half of students would use a repair cafe", "Nearly nine in ten students would use a repair cafe"],
    ],
    queue: [["Waits nearly halved after the change"], ["Waits nearly doubled after the change", "The new layout made waits longer"]],
    screens: [
      ["Lena cut her screen time the least", "Everyone cut their screen time"],
      ["Jo cut his screen time the least", "Two people cut their screen time"],
    ],
    subtitles: [["Only one person scored lower with subtitles"], ["Everyone scored higher with subtitles", "Two people scored lower with subtitles"]],
    bolts: [["Three of four bolts beat the brief"], ["Two of four bolts beat the brief"]],
  };
  for (const [id, [yes, no]] of Object.entries(TRUE)) {
    const { m, a } = await with2(id);
    for (const t of yes) {
      const q = draw(m, { ...a, title: t });
      is(`${id}, true: ${t}`, q.title === t, q.o.misses.map((z) => z.what).join(" / "));
    }
    for (const t of no) is(`${id}, false: ${t}`, draw(m, { ...a, title: t }).title !== t);
  }
  {
    const { m, a } = await with2("radio"),
      q = draw(m, a);
    is("Term 1 and Term 2 keep their word", / Term 2 /.test(q.page), q.page.slice(0, 200));
  }
  {
    const { m, a } = await with2("lights"),
      q = draw(m, a);
    is("a long unit is said once", (q.page.slice(0, q.page.indexOf("How the data")).match(/MWh/g) ?? []).length === 1, q.page.slice(0, 200));
  }
  {
    const { m, a } = await with2("appeals"),
      q = draw(m, a);
    is("a lone count says what it is out of", /out of 80/.test(q.page));
  }
  {
    const { m, a } = await with2("subtitles"),
      q = draw(m, a);
    is("numbered people are a row each, and no line joins them", q.r?.small === "pair" && /10 people, one line each/.test(q.wide));
  }
  {
    const { m, a } = await with2("cranes"),
      q = draw(m, a);
    is("shares with the groups named as the split are drawn over them", q.r?.form === "shares" && q.r?.x === "firm");
  }
});
