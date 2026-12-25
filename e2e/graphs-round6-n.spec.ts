import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { cellNumber, headingUnit, unitFactor } from "../lib/graphs/num";
import { cellNumbers } from "../lib/graphs/written";
import { isNumberish } from "../lib/graphs/text-tables";
import { typeset } from "../components/graphs/draw/text";
import { layout, type Checked } from "../components/graphs/draw";
import { press, rowsOf, run, scaleOf, table, table1, type Out, words } from "./fixtures/graphs/cases/review6/kit";

/**
 * Numbers as people type them, held to what a reader sees: averages with a spread, thousands and millions, times, marks out of something,
 * arrows, units over steps, powers, and what is said to be left out. Every project here is made up for this file.
 * Each rule has cases that must change and cases that must not ("stays").
 */
test("numbers as people type them, held to what a reader sees", async () => {
  const show = (x: unknown) => (typeof x === "string" ? x : (JSON.stringify(x) ?? String(x))).slice(0, 900);
  const is = (what: string, good: boolean, got?: unknown) => check(what, good, got === undefined ? "" : show(got));
  type Made = { head: string; rows: string[]; a: Record<string, unknown>; text?: string; title?: string; again?: boolean };
  /** A write-up with one table, and the answer copied from it. */
  async function made(m: Made): Promise<Out["d"]> {
    const answer = {
      finding: "",
      kind: "dots",
      across: [],
      strong: [],
      title: m.title ?? "",
      note: { text: "", on: "", at: "" },
      tested: "",
      ...m.a,
    };
    return (
      await run({
        id: "",
        rule: "",
        why: "",
        files: { "README.md": [`# What did I find?`, "", table(m.head, ...m.rows), "", m.text ?? "I did this at home over one month."].join("\n") },
        answer,
        ...(m.again ? { second: answer } : {}),
      })
    ).d;
  }
  /** What the reader comes to: words drawn, words said under the finger, the hidden table, the lines behind the press. */
  const seen = (g: Checked | null | undefined, w = 720) => (g ? words(g, w).join(" | ") : "no graph");
  const finger = (g: Checked | null | undefined, w = 720) => {
    if (!g) return "no graph";
    const h = layout(g, w).hits;
    return h.shade
      .map((_, k) => {
        const r = h.read(k);
        return `${r.title}: ${r.rows.map((x) => x.text).join(", ")}`;
      })
      .join(" | ");
  };
  const hidden = (g: Checked | null | undefined) => (g ? table1(g) : "no graph"),
    pressed = (g: Checked | null | undefined) => (g ? press(g).join(" | ") : "no graph");
  const values = (g: Checked | null | undefined): number[] =>
    (g?.data?.cols ?? [])
      .filter((c) => c.type === "number")
      .flatMap((c) => c.v!.map((v: any) => (v === null ? NaN : v / 10 ** ((c as any).dp ?? 0))));
  /** Where a number would stand across the picture, from two that are drawn on it: 0 is its left edge and 1 its right. */
  const stands = (g: Checked | null | undefined, at: number): number => {
    if (!g) return NaN;
    const h = layout(g, 720).hits,
      p = h.shade.map((_, k) => [parseFloat(h.read(k).title), h.x[k]!] as const).sort((a, b) => a[0] - b[0]),
      [a, b] = [p[0]!, p.at(-1)!];
    return (a[1] + ((at - a[0]) * (b[1] - a[1])) / (b[0] - a[0])) / 720;
  };
  const near = (l: number[], ...want: number[]) => want.every((w) => l.some((v) => Math.abs(v - w) < 1e-3 * Math.max(1, Math.abs(w))));

  /** The numbers, whatever they are counted in: each as many times the first as it should be. */
  const even = (l: number[], ...want: number[]) =>
    l.length === want.length && want.every((w, i) => Math.abs(l[i]! / l[0]! - w / want[0]!) < 1e-6 * (w / want[0]!));

  /* ================ 1. a number with its spread is its first number ================ */
  {
    const knots = {
      head: "Knot | Breaking load (kg)",
      rows: ["Bowline | 41.6 ± 2.3", "Clove hitch | 37.2 ± 3.1", "Reef knot | 25.9 ± 1.8"],
      a: {
        measure: "Breaking load, kg",
        rows: rowsOf("Bowline | 41.6 ± 2.3", "Clove hitch | 37.2 ± 3.1", "Reef knot | 25.9 ± 1.8"),
        rowIs: "knot",
        rowsAre: "knots",
        strong: ["Bowline"],
      },
      title: "The bowline held the most",
    };
    const g = (await made(knots)).plain;
    is(
      "±: three rows are drawn at their first numbers",
      near(values(g), 41.6, 37.2, 25.9) && /41\.6/.test(seen(g)) && !/2\.3/.test(seen(g)),
      seen(g),
    );
    is("±: the hidden table keeps what was typed", /41\.6 ± 2\.3/.test(hidden(g)), hidden(g));
    is("±: so does the reading under the finger", /37\.2 ± 3\.1/.test(finger(g)), finger(g));
    is("±: and the press", /25\.9 ± 1\.8/.test(pressed(g)), pressed(g));
    const g1 = (await made({ ...knots, a: { ...knots.a, rows: rowsOf("Bowline | 41.6", "Clove hitch | 37.2", "Reef knot | 25.9") } })).plain;
    is("±: the answer gives only the numbers", near(values(g1), 41.6, 37.2, 25.9) && /41\.6 ± 2\.3/.test(hidden(g1)), hidden(g1));
    const seeds = (
      await made({
        head: "Sowing | Shoot height",
        rows: ["Shallow | 11.4 +/- 0.8 cm", "Middling | 14.9 +/- 1.1 cm", "Deep | 6.2 +/- 0.9 cm"],
        a: {
          measure: "Shoot height",
          rows: rowsOf("Shallow | 11.4 +/- 0.8 cm", "Middling | 14.9 +/- 1.1 cm", "Deep | 6.2 +/- 0.9 cm"),
          strong: ["Middling"],
        },
        title: "Seeds sown at a middling depth grew tallest",
      })
    ).plain;
    is(
      "+/-: with its unit after the spread",
      near(values(seeds), 11.4, 14.9, 6.2) && /cm/.test(seen(seeds)) && !/11\.4\+/.test(seen(seeds)),
      seen(seeds),
    );
    const milk = (
      await made({
        head: "Milk | Fridge | Worktop",
        rows: ["Whole | 6.6 ± 0.2 | 5.1 ± 0.3", "Oat | 6.9 ± 0.1 | 6.5 ± 0.2", "Soya | 7.1 ± 0.2 | 6.0 ± 0.4"],
        a: {
          kind: "pairs",
          measure: "pH after two days",
          across: ["Fridge", "Worktop"],
          rows: rowsOf("Whole | 6.6 ± 0.2 | 5.1 ± 0.3", "Oat | 6.9 ± 0.1 | 6.5 ± 0.2", "Soya | 7.1 ± 0.2 | 6.0 ± 0.4"),
          strong: ["Whole"],
        },
        title: "Whole milk soured most on the worktop",
      })
    ).plain;
    is("±: pairs", near(values(milk), 6.6, 5.1, 6.9, 6.5) && /5\.1 ± 0\.3/.test(hidden(milk)), hidden(milk));
    const dough = (
      await made({
        head: "Minutes | Rise (mm)",
        rows: ["0 | 20.1 ± 0.5", "30 | 28.4 ± 1.2", "60 | 39.7 ± 2.0", "90 | 44.2 ± 2.6"],
        a: {
          kind: "lines",
          measure: "Rise, mm",
          acrossName: "Minutes",
          across: ["0", "30", "60", "90"],
          rows: rowsOf("Dough | 20.1 ± 0.5 | 28.4 ± 1.2 | 39.7 ± 2.0 | 44.2 ± 2.6"),
        },
        title: "The dough kept rising for an hour and a half",
      })
    ).plain;
    is("±: a line", near(values(dough), 20.1, 28.4, 39.7, 44.2) && /44\.2 ± 2\.6/.test(hidden(dough)), hidden(dough));
    is("±: a reading on the line", /39\.7 ± 2(?:\.0)?/.test(finger(dough)), finger(dough));
    is(
      "±: a file's own column",
      cellNumber("41.6 ± 2.3")?.v === 41.6 && cellNumber("182 +/- 9")?.v === 182 && cellNumber("11.4 ± 0.8 cm")?.unit === "cm",
      [cellNumber("41.6 ± 2.3"), cellNumber("11.4 ± 0.8 cm")],
    );
    // Stays.
    is(
      "stays: a + after a number is still more than it",
      cellNumbers("600+")[0]?.bound === "+" && cellNumbers("600+")[0]?.v === 600,
      cellNumbers("600+"),
    );
    is(
      "stays: a spread in brackets",
      cellNumber("41.6 (2.3)")?.v === 41.6 && cellNumbers("41.6 (SD 2.3)")[0]?.v === 41.6,
      cellNumbers("41.6 (SD 2.3)"),
    );
    is("stays: a range is no number with a spread", cellNumbers("12-18").length === 0 && cellNumber("12-18") === null, cellNumbers("12-18"));
    is("stays: a tolerance by itself is no reading", cellNumber("± 0.5") === null || cellNumber("± 0.5")!.v !== -0.5, cellNumber("± 0.5"));
    is("stays: a sum is no spread", cellNumber("12 + 9") === null && cellNumber("12/9") === null, [cellNumber("12 + 9"), cellNumber("12/9")]);
    const plain = (
      await made({
        ...knots,
        rows: ["Bowline | 41.6", "Clove hitch | 37.2", "Reef knot | 25.9"],
        a: { ...knots.a, rows: rowsOf("Bowline | 41.6", "Clove hitch | 37.2", "Reef knot | 25.9") },
      })
    ).plain;
    is("stays: without a spread nothing is said of one", !/±/.test(hidden(plain) + pressed(plain) + finger(plain)), pressed(plain));
  }

  /* ================ 2. thousands, millions, billions and bytes ================ */
  {
    const pod = (
      await made({
        head: "Podcast | Downloads",
        rows: ["True crime | 2.3M", "Gardening | 640K", "History | 1.1M"],
        a: { measure: "Downloads", rows: rowsOf("True crime | 2.3M", "History | 1.1M", "Gardening | 640K"), strong: ["True crime"] },
        title: "The true crime podcast was downloaded most",
      })
    ).plain;
    is("K beside M: each has its own size", even(values(pod), 2.3e6, 1.1e6, 640e3), values(pod));
    is("K beside M: printed as typed", /640K/.test(seen(pod)) && /2\.3M/.test(seen(pod)), seen(pod));
    const pop = (
      await made({
        head: "City | People",
        rows: ["Leeds | 536 thousand", "Lagos | 15.4 million", "Lima | 10.1 million"],
        a: { measure: "People", rows: rowsOf("Lagos | 15.4 million", "Lima | 10.1 million", "Leeds | 536 thousand"), strong: ["Lagos"] },
        title: "Lagos has the most people",
      })
    ).plain;
    is("in words: thousand and million", even(values(pop), 15.4e6, 10.1e6, 536e3), values(pop));
    const visits = (
      await made({
        head: "Site | 2022 | 2024",
        rows: ["Forum | 310K | 1.4M", "Blog | 95K | 210K", "Shop | 720K | 1.1B"],
        a: {
          kind: "pairs",
          measure: "Visits",
          across: ["2022", "2024"],
          rows: rowsOf("Forum | 310K | 1.4M", "Blog | 95K | 210K", "Shop | 720K | 1.1B"),
          strong: ["Forum"],
        },
        title: "The forum had more visits in 2024",
      })
    ).plain;
    is("pairs: K, M and B", even(values(visits), 310e3, 95e3, 720e3, 1.4e6, 210e3, 1.1e9), values(visits));
    const cloud = (
      await made({
        head: "Export | File size",
        rows: ["Photo | 840 KB", "Song | 6.2 MB", "Film | 1.4 GB"],
        a: { measure: "File size", rows: rowsOf("Film | 1.4 GB", "Song | 6.2 MB", "Photo | 840 KB"), strong: ["Film"] },
        title: "The film took up the most room",
      })
    ).plain;
    const s = values(cloud);
    is("KB, MB and GB on one scale", s.length === 3 && Math.abs(Math.max(...s) / Math.min(...s) - 1.4e9 / 840e3) < 5, s);
    is(
      "a file's own column",
      cellNumber("2.3M")?.unit === "M" &&
        cellNumber("15.4 million")?.unit === "M" &&
        cellNumber("1.1B")?.unit === "bn" &&
        unitFactor("K", "M") === 1e-3,
      [cellNumber("2.3M"), cellNumber("1.1B")],
    );
    const ones = (
      await made({
        head: "Reel | Views",
        rows: ["Otter | 1.2K", "Heron | 950", "Newt | 3.6K"],
        a: { measure: "Views", rows: rowsOf("Newt | 3.6K", "Otter | 1.2K", "Heron | 950"), strong: ["Newt"] },
        title: "The newt was watched most",
      })
    ).plain;
    is("ones beside thousands", even(values(ones), 3600, 1200, 950) && /950(?!K)/.test(seen(ones)), [values(ones), seen(ones)]);
    const all = (
      await made({
        head: "Reel | Views",
        rows: ["Otter | 12K", "Heron | 95K", "Newt | 36K"],
        a: { measure: "Views", rows: rowsOf("Heron | 95K", "Newt | 36K", "Otter | 12K"), strong: ["Heron"] },
        title: "The heron was watched most",
      })
    ).plain;
    is("views in K are thousands and not kelvin", /95K/.test(seen(all)) && !/95 K/.test(seen(all)), seen(all));
    const odd = (
      await made({
        head: "Coin | Coins minted",
        rows: ["Penny | 2.3M", "Groat | 640K", "Florin | 1.7Z"],
        a: { measure: "Coins minted", rows: rowsOf("Penny | 2.3M", "Florin | 1.7Z", "Groat | 640K"), strong: ["Penny"] },
        title: "The penny was minted most",
      })
    ).plain;
    is("one that can't be read: no graph", !odd, seen(odd));
    // Stays.
    const kelvin = (
      await made({
        head: "Metal | Melting point",
        rows: ["Tin | 505K", "Lead | 601K", "Zinc | 693K"],
        a: { measure: "Melting point, K", rows: rowsOf("Zinc | 693K", "Lead | 601K", "Tin | 505K"), strong: ["Zinc"] },
        title: "Zinc needs the most heat to melt",
      })
    ).plain;
    is("stays: a temperature in kelvin", near(values(kelvin), 693, 601, 505) && !near(values(kelvin), 693e3), values(kelvin));
    const swim = (
      await made({
        head: "Pool | Length",
        rows: ["Lido | 50m", "Baths | 25m", "School | 20m"],
        a: { measure: "Length", rows: rowsOf("Lido | 50m", "Baths | 25m", "School | 20m"), strong: ["Lido"] },
        title: "The lido is the longest",
      })
    ).plain;
    is("stays: metres", near(values(swim), 50, 25, 20) && !values(swim).some((v) => v > 1000), values(swim));
    const acid = (
      await made({
        head: "Bottle | Concentration",
        rows: ["A | 0.5M", "B | 1.5M", "C | 2.0M"],
        a: { measure: "Acid concentration, M", rows: rowsOf("C | 2.0M", "B | 1.5M", "A | 0.5M"), strong: ["C"] },
        title: "Bottle C was the strongest acid",
      })
    ).plain;
    is("stays: moles in a litre", !values(acid).some((v) => v > 1000), values(acid));
    const till = (
      await made({
        head: "Stall | Takings",
        rows: ["Cakes | £940k", "Books | £310k", "Toys | £1.3m"],
        a: { measure: "Takings, £k", rows: rowsOf("Toys | £1.3m", "Cakes | £940k", "Books | £310k"), strong: ["Toys"] },
        title: "The toy stall took the most",
      })
    ).plain;
    const t = values(till);
    is("stays: £k beside £m", Math.abs(Math.max(...t) / Math.min(...t) - 1300 / 310) < 0.01 && /£1\.3m/.test(seen(till)), seen(till));
    is("stays: grams and kilograms", cellNumber("5 kg")?.v === 5 && cellNumber("5 m")?.v === 5 && cellNumber("300K")?.v === 300, [
      cellNumber("5 kg"),
      cellNumber("300K"),
    ]);
  }

  /* ================ 3. times and marks ================ */
  {
    const roast = (
      await made({
        head: "Joint | Time in the oven",
        rows: ["Lamb | 2h 35m", "Beef | 1h 50m", "Pork | 3h 05m"],
        a: { measure: "Time in the oven", rows: rowsOf("Pork | 3h 05m", "Lamb | 2h 35m", "Beef | 1h 50m"), strong: ["Pork"] },
        title: "The pork took longest",
      })
    ).plain;
    is("2h 35m: to scale", near(values(roast), 3 + 5 / 60, 2 + 35 / 60) || near(values(roast), 185, 155), values(roast));
    is("2h 35m: printed as typed", /3h 05m/.test(seen(roast)) && !/\b2\.58\b/.test(seen(roast)), seen(roast));
    const laps = (
      await made({
        head: "Swimmer | April | June",
        rows: ["Dee | 9m 14s | 8m 02s", "Eli | 7m 51s | 7m 40s", "Fay | 8m 33s | 8m 20s"],
        a: {
          kind: "pairs",
          measure: "Time for 20 lengths",
          across: ["April", "June"],
          rows: rowsOf("Dee | 9m 14s | 8m 02s", "Eli | 7m 51s | 7m 40s", "Fay | 8m 33s | 8m 20s"),
          strong: ["Dee"],
        },
        title: "Dee gained the most time",
      })
    ).plain;
    is("9m 14s: printed as typed", /9m 14s/.test(seen(laps)) && !/9\.23/.test(seen(laps)), seen(laps));
    const walk = (
      await made({
        head: "Route | Walking time",
        rows: ["Ridge | 4 hours 20 minutes", "Valley | 3 hours 15 minutes", "Coast | 5 hours 45 minutes"],
        a: {
          measure: "Walking time",
          rows: rowsOf("Coast | 5 hours 45 minutes", "Ridge | 4 hours 20 minutes", "Valley | 3 hours 15 minutes"),
          strong: ["Coast"],
        },
        title: "The coast path took longest",
      })
    ).plain;
    is("4 hours 20 minutes: to scale", near(values(walk), 5.75, 4 + 1 / 3, 3.25) || near(values(walk), 345, 260, 195), values(walk));
    const trek = (
      await made({
        head: "Rider | Finish",
        rows: ["Gil | 3:12:44", "Hana | 2:58:09", "Ivo | 3:40:30"],
        a: { measure: "Finish, hours, minutes and seconds", rows: rowsOf("Hana | 2:58:09", "Gil | 3:12:44", "Ivo | 3:40:30"), strong: ["Hana"] },
        title: "Hana finished first",
      })
    ).plain;
    is("2:58:09: one time", near(values(trek), 2 + 58 / 60 + 9 / 3600) || near(values(trek), 178.15), values(trek));
    is("2:58:09: as typed", /2:58:09/.test(seen(trek)), seen(trek));
    const quiz = (
      await made({
        head: "Team | Score",
        rows: ["Owls | 31/40 (78%)", "Foxes | 26/40 (65%)", "Hares | 35/40 (88%)"],
        a: { measure: "Quiz score", rows: rowsOf("Hares | 35/40 (88%)", "Owls | 31/40 (78%)", "Foxes | 26/40 (65%)"), strong: ["Hares"] },
        title: "The Hares won the quiz",
      })
    ).plain;
    is("31/40 (78%): its first number", near(values(quiz), 35, 31, 26), values(quiz));
    is("31/40: the scale runs to 40 and says so", stands(quiz, 40) < 1 && stands(quiz, 40) > 0.85 && /out of 40/.test(seen(quiz)), [
      stands(quiz, 40),
      seen(quiz),
    ]);
    const cafe = (
      await made({
        head: "Café | Before | After",
        rows: ["Mill | 3.6/5 | 4.4/5", "Quay | 4.0/5 | 3.9/5", "Yard | 2.9/5 | 3.7/5"],
        a: {
          kind: "pairs",
          measure: "Star rating",
          across: ["Before", "After"],
          rows: rowsOf("Mill | 3.6/5 | 4.4/5", "Quay | 4.0/5 | 3.9/5", "Yard | 2.9/5 | 3.7/5"),
          strong: ["Mill"],
        },
        title: "The Mill was rated higher after the refit",
      })
    ).plain;
    is("3.6/5: pairs", near(values(cafe), 3.6, 4.4, 3.9), values(cafe));
    const spell = (
      await made({
        head: "Pupil | Words spelt right",
        rows: ["Jo | 17 out of 25", "Kit | 22 out of 25", "Lou | 12 out of 25"],
        a: { measure: "Words spelt right", rows: rowsOf("Kit | 22 out of 25", "Jo | 17 out of 25", "Lou | 12 out of 25"), strong: ["Kit"] },
        title: "Kit spelt the most words right",
      })
    ).plain;
    is("17 out of 25", near(values(spell), 22, 17, 12) && stands(spell, 25) < 1 && stands(spell, 25) > 0.85, [
      values(spell),
      stands(spell, 25),
      seen(spell),
    ]);
    // Stays.
    is("stays: a date with strokes", cellNumbers("4/11/2023").length === 0 && cellNumbers("4.1.2023").length === 0, cellNumbers("4.1.2023"));
    is("stays: two whole numbers over each other are both read", cellNumbers("30/40").length === 2, cellNumbers("30/40"));
    is("stays: a time of day in a file is a time of day", cellNumber("14:05") === null, cellNumber("14:05"));
    is("stays: a blood pressure is no mark", cellNumber("120/80") === null, cellNumber("120/80"));
    const plain = (
      await made({
        head: "Tap | Fill time (min)",
        rows: ["Bath | 6.2", "Sink | 1.4", "Butt | 9.8"],
        a: { measure: "Fill time, min", rows: rowsOf("Butt | 9.8", "Bath | 6.2", "Sink | 1.4"), strong: ["Butt"] },
        title: "The water butt took longest to fill",
      })
    ).plain;
    is("stays: plain minutes", near(values(plain), 9.8, 6.2, 1.4) && /9\.8/.test(seen(plain)), seen(plain));
    const race = (
      await made({
        head: "Runner | Mile",
        rows: ["Mo | 6:45", "Nia | 7:12", "Oz | 5:58"],
        a: { measure: "Mile time, min", rows: rowsOf("Oz | 5:58", "Mo | 6:45", "Nia | 7:12"), strong: ["Oz"] },
        title: "Oz ran the fastest mile",
      })
    ).plain;
    is("a mile in 6:45", near(values(race), 6.75, 5 + 58 / 60) && /5:58/.test(seen(race)), seen(race));
  }

  /* ================ 4. arrows and "down" ================ */
  {
    const shops = {
      head: "Shop | Change in takings",
      rows: ["Baker | ▲14%", "Florist | ▼22%", "Butcher | ▼6%"],
      a: { measure: "Change in takings, %", rows: rowsOf("Baker | ▲14%", "Butcher | ▼6%", "Florist | ▼22%"), strong: ["Florist"] },
      title: "The florist lost most",
    };
    const a = (await made(shops)).plain;
    is("▼22%: below nothing", near(values(a), 14, -6, -22) && /\u221222%/.test(seen(a)), seen(a));
    const b = (await made({ ...shops, a: { ...shops.a, rows: rowsOf("Baker | 14%", "Butcher | -6%", "Florist | -22%") } })).plain;
    is("▼22%: the answer's own minus is kept", near(values(b), 14, -6, -22), values(b));
    const c = (
      await made({
        ...shops,
        rows: ["Baker | up 14%", "Florist | down 22%", "Butcher | down 6%"],
        a: { ...shops.a, rows: rowsOf("Baker | up 14%", "Butcher | down 6%", "Florist | down 22%") },
      })
    ).plain;
    is("down 22%: below nothing", near(values(c), 14, -6, -22), values(c));
    const d = (
      await made({
        ...shops,
        rows: ["Baker | ↑ 14%", "Florist | ↓ 22%", "Butcher | ↓ 6%"],
        a: { ...shops.a, rows: rowsOf("Baker | ↑ 14%", "Butcher | ↓ 6%", "Florist | ↓ 22%") },
      })
    ).plain;
    is("↓ 22%: below nothing", near(values(d), 14, -6, -22), values(d));
    is(
      "a file's own column",
      cellNumber("▼22%")?.v === -22 && cellNumber("▲14%")?.v === 14 && cellNumber("down 6%")?.v === -6 && cellNumber("22% ↓")?.v === -22,
      [cellNumber("▼22%"), cellNumber("down 6%"), cellNumber("22% ↓")],
    );
    is("a number with an arrow is a number to a table", isNumberish("▼22%") && isNumberish("down 6%"));
    // Stays.
    const e = (
      await made({
        ...shops,
        rows: ["Baker | +14%", "Florist | -22%", "Butcher | -6%"],
        a: { ...shops.a, rows: rowsOf("Baker | +14%", "Butcher | -6%", "Florist | -22%") },
      })
    ).plain;
    is("stays: plus and minus", near(values(e), 14, -6, -22), values(e));
    is("stays: a floor is no fall", cellNumbers("Down 22 stairs").length === 0 && cellNumber("Downham 22") === null, cellNumbers("Down 22 stairs"));
    is("stays: up to", cellNumbers("up to 14")[0]?.v === 14, cellNumbers("up to 14"));
    is("stays: a minus with an arrow is one minus", cellNumber("▼-22%")?.v === -22 && cellNumbers("▼ -22%")[0]?.v === -22, [
      cellNumber("▼-22%"),
      cellNumbers("▼ -22%"),
    ]);
    is("stays: brackets for a loss", cellNumber("(22)", false, true)?.v === -22 && cellNumber("(22)") === null);
  }

  /* ================ 5. a step's unit is the step's ================ */
  {
    const tea = (cornered: string, text?: string) =>
      made({
        head: `${cornered} | 5 min | 15 min | 30 min`,
        rows: ["Steel | 88 | 81 | 72", "China | 84 | 68 | 51"],
        text,
        a: {
          kind: "lines",
          measure: "Tea temperature",
          acrossName: "Time poured",
          across: ["5 min", "15 min", "30 min"],
          rows: rowsOf("Steel | 88 | 81 | 72", "China | 84 | 68 | 51"),
          strong: ["Steel"],
        },
        title: "The steel mug kept its tea hot",
      });
    const a = (await tea("Mug")).plain;
    is(
      "5 min over a column: the values aren't minutes",
      !!a && !/\b(?:88|72)\s?min/.test(seen(a) + finger(a)) && !/temperature, min/i.test(seen(a)),
      `${seen(a)} // ${finger(a)}`,
    );
    is("and no unit is made up", !!a && !/°C/.test(seen(a)), seen(a));
    const b = (await tea("Temperature (°C)")).plain;
    is("the corner gives the unit", !!b && /°C/.test(seen(b)) && !/\b72\s?min/.test(seen(b)), seen(b));
    const rust = (
      await made({
        head: "Nail | 10 °C | 20 °C | 30 °C",
        rows: ["Bare | 12 | 19 | 33", "Painted | 2 | 3 | 5"],
        a: {
          kind: "lines",
          measure: "Rust after a week",
          across: ["10 °C", "20 °C", "30 °C"],
          rows: rowsOf("Bare | 12 | 19 | 33", "Painted | 2 | 3 | 5"),
          strong: ["Bare"],
        },
        title: "The bare nail rusted faster in the warm",
      })
    ).plain;
    is(
      "20 °C over a column: the rust isn't in °C",
      !!rust && !/\b(?:33|12)\s?°C/.test(seen(rust) + finger(rust)) && !/week, °C/.test(seen(rust)),
      `${seen(rust)} // ${finger(rust)}`,
    );
    const grip = (
      await made({
        head: "Hand | 10 s | 60 s",
        rows: ["Left | 31 | 22", "Right | 38 | 29", "Both | 64 | 47"],
        a: {
          kind: "pairs",
          measure: "Grip",
          across: ["10 s", "60 s"],
          rows: rowsOf("Left | 31 | 22", "Right | 38 | 29", "Both | 64 | 47"),
          strong: ["Both"],
        },
        title: "Grip fell within a minute",
      })
    ).plain;
    is(
      "10 s over a pair: the grip isn't in seconds",
      !!grip && !/\b(?:31|22|47|64)\s?s\b/.test(seen(grip) + finger(grip)) && !/Grip, s/.test(seen(grip)),
      seen(grip),
    );
    is(
      "a heading that is a number with a unit gives none",
      headingUnit("10 min").unit === undefined && headingUnit("30 s").unit === undefined && headingUnit("20 °C").unit === undefined,
      [headingUnit("10 min"), headingUnit("20 °C")],
    );
    // Stays.
    is(
      "stays: a heading with its unit",
      headingUnit("Length cm").unit === "cm" && headingUnit("Max temp °C").unit === "°C" && headingUnit("L (cm)").unit === "cm",
      headingUnit("Max temp °C"),
    );
    is(
      "stays: a number in a heading that names a measure",
      headingUnit("Weight at 10 weeks (g)").unit === "g" && headingUnit("10 swings /s").unit === "s",
      [headingUnit("Weight at 10 weeks (g)"), headingUnit("10 swings /s")],
    );
    const c = (
      await made({
        head: "Mug | At 5 (°C) | At 30 (°C)",
        rows: ["Steel | 88 | 72", "China | 84 | 51", "Paper | 80 | 44"],
        a: {
          kind: "pairs",
          measure: "Tea temperature, °C",
          across: ["At 5", "At 30"],
          rows: rowsOf("Steel | 88 | 72", "China | 84 | 51", "Paper | 80 | 44"),
          strong: ["Steel"],
        },
        title: "The steel mug kept its tea hot",
      })
    ).plain;
    is("stays: a unit in brackets over the columns is the values' own", !!c && /°C/.test(seen(c)), seen(c));
    const d = (
      await made({
        head: "Bulb | Life (h)",
        rows: ["Old | 1100", "New | 2400", "LED | 9800"],
        a: { measure: "Life, h", rows: rowsOf("LED | 9800", "New | 2400", "Old | 1100"), strong: ["LED"] },
        title: "The LED bulb lasted longest",
      })
    ).plain;
    is("stays: hours over a column of lives", !!d && /9,800/.test(seen(d)) && /\bh\b|hours/.test(seen(d)), seen(d));
    is("stays: % by itself", headingUnit("%").unit === "%");
    const deep = (
      await made({
        head: "Soil dampness (%) | 5 cm | 15 cm | 30 cm",
        rows: ["Lawn | 14 | 22 | 31", "Border | 19 | 27 | 33"],
        a: {
          kind: "lines",
          measure: "Soil dampness",
          acrossName: "Depth",
          across: ["5 cm", "15 cm", "30 cm"],
          rows: rowsOf("Lawn | 14 | 22 | 31", "Border | 19 | 27 | 33"),
          strong: ["Lawn"],
          rowIs: "bed",
          rowsAre: "beds",
        },
        title: "The lawn was driest near the top",
      })
    ).plain;
    is(
      "depths over the columns: the numbers aren't in cm",
      !!deep && !/3[13] ?cm|dampness, cm/.test(seen(deep) + finger(deep)) && /3[13]%|dampness, %/.test(seen(deep)),
      seen(deep),
    );
    const warm = (
      await made({
        head: "Seed | 5 °C | 15 °C | 25 °C",
        rows: ["Cress | 9 | 5 | 3", "Radish | 14 | 7 | 4"],
        a: {
          kind: "lines",
          measure: "Days to sprout",
          acrossName: "Room",
          across: ["5 °C", "15 °C", "25 °C"],
          rows: rowsOf("Cress | 9 | 5 | 3", "Radish | 14 | 7 | 4"),
          strong: ["Cress"],
          rowIs: "seed",
          rowsAre: "seeds",
        },
        title: "Cress sprouted first in every room",
      })
    ).plain;
    is("rooms over the columns: days aren't degrees", !!warm && !/sprout, °C|\b(?:9|14|3|4) ?°C/.test(seen(warm) + finger(warm)), seen(warm));
  }

  /* ================ 6. a unit is said once ================ */
  {
    const rows3 = (...v: string[]) => [`Rye | ${v[0]}`, `Oat | ${v[1]}`, `Spelt | ${v[2]}`];
    const one = async (measure: string, head: string, ...v: string[]) =>
      seen(
        (
          await made({
            head: `Loaf | ${head}`,
            rows: rows3(...v),
            a: { measure, rows: rowsOf(...rows3(...v)), strong: ["Rye"] },
            title: "The rye loaf came out on top",
          })
        ).plain,
      );
    const a = await one("Cost, pence per slice", "Cost (pence per slice)", "19.4p", "14.2p", "17.8p");
    is("pence per slice, and no p after it", !/slice, p\b/.test(a) && !/\d p\b/.test(a), a);
    const b = await one("Flour price, pence a kilo", "Price (p)", "92.5", "61.0", "88.4");
    is("pence a kilo, and no p after it", !/kilo, p\b/.test(b), b);
    const c = await one("Freshness, hours before it went stale", "Freshness", "71 h", "48 h", "66 h");
    is("hours are said once", !/stale, h\b/.test(c), c);
    const d = await one("Weight in grams per slice", "Weight (g)", "41", "33", "38");
    is("grams are said once", !/slice, g\b/.test(d), d);
    const e = await one("Cost of one slice", "Cost (p)", "19.4p", "14.2p", "17.8p");
    is("19.4p stands close up", !/\d p\b/.test(e) && /19\.4p|14\.2p|17\.8p/.test(e), e);
    // Stays.
    const f = await one("Weight, g", "Weight (g)", "410", "330", "380");
    is("stays: a unit nothing else says is said", /Weight, g|\d\s?g\b/.test(f), f);
    const g = await one("Rise, mm", "Rise (mm)", "41", "33", "38");
    is("stays: Rise, mm", /Rise, mm/.test(g) || /\d mm/.test(g), g);
    const h = await one("Price, £", "Price (£)", "2.40", "1.80", "2.10");
    is("stays: pounds before the number", /£2\.40/.test(h), h);
    const k = await one("Share eaten, % of loaf", "Share eaten (%)", "81", "64", "77");
    is("stays: per cent after the number", /81%|64%|77%/.test(k), k);
    const m = await one("Hours open and cost of heating", "Cost (£)", "41", "33", "38");
    is("stays: another unit's word in the measure takes nothing off", /£41|£33/.test(m), m);
    // A size is said once too, and a race time is no time of day.
    const reels = (
      await made({
        head: "Reel | Views",
        rows: ["Otter | 1.2M", "Heron | 640K", "Newt | 3.6M"],
        a: { measure: "Views", rows: rowsOf("Newt | 3.6M", "Otter | 1.2M", "Heron | 640K"), strong: ["Newt"] },
        title: "The newt was watched most",
      })
    ).plain;
    is("no size over numbers that say their own", /(?:^|\| )Views(?: \||$)/.test(seen(reels)) && /640K/.test(seen(reels)), seen(reels));
    const months = (
      await made({
        head: "Month | Film | Song",
        rows: ["Jan | 95K | 1.1M", "Feb | 310K | 1.2M", "Mar | 640K | 1.3M", "Apr | 1.4M | 1.2M", "May | 2.2M | 1.5M"],
        a: {
          kind: "lines",
          measure: "Views",
          acrossName: "Month",
          across: ["Jan", "Feb", "Mar", "Apr", "May"],
          rows: rowsOf("Film | 95K | 310K | 640K | 1.4M | 2.2M", "Song | 1.1M | 1.2M | 1.3M | 1.2M | 1.5M"),
          strong: ["Film"],
        },
        title: "The film passed the song",
      })
    ).plain;
    is("a scale of figures says what they count", /Views, millions/.test(seen(months)), seen(months));
    const race = (
      await made({
        head: "Runner | Finish time",
        rows: ["Ivy | 1:52:10", "Noor | 1:44:37", "Tom | 2:09:03"],
        a: { measure: "Finish time", rows: rowsOf("Noor | 1:44:37", "Ivy | 1:52:10", "Tom | 2:09:03"), strong: ["Noor"] },
        title: "Noor finished first",
      })
    ).plain;
    is("a race time is no time of day", !!race && !/24-hour/.test(seen(race) + pressed(race)), seen(race));
  }

  /* ================ 7. powers ================ */
  {
    is("km1, km2, km3 in one list are kilometres one to three", typeset("km1, km2 and km3") === "km1, km2 and km3", typeset("km1, km2 and km3"));
    const split = (
      await made({
        head: "Runner | km1 | km2 | km3",
        rows: ["Pia | 5.1 | 5.4 | 5.9", "Quin | 4.8 | 4.9 | 4.9"],
        a: {
          kind: "lines",
          measure: "Minutes for each kilometre",
          across: ["km1", "km2", "km3"],
          rows: rowsOf("Pia | 5.1 | 5.4 | 5.9", "Quin | 4.8 | 4.9 | 4.9"),
          strong: ["Pia"],
        },
        title: "Pia slowed after the first kilometre",
      })
    ).plain;
    is(
      "km1, km2, km3 along the bottom",
      !!split && !/km[²³]/.test(seen(split) + scaleOf(split).join(" ") + finger(split) + hidden(split)),
      split ? `${seen(split)} // ${scaleOf(split).join(" ")} // ${finger(split)}` : "no graph",
    );
    is("m1 and m2 beside each other are names", typeset("m1 against m2") === "m1 against m2", typeset("m1 against m2"));
    const whole = (t: string, raised: string) => is(`${t}: raised whole or left whole`, [t, raised].includes(typeset(t)), typeset(t));
    whole("cm3 s-1", "cm³ s⁻¹");
    whole("mol dm-3", "mol dm⁻³");
    whole("kg m-3", "kg m⁻³");
    whole("m s-2", "m s⁻²");
    whole("J m-2 K-1", "J m⁻² K⁻¹");
    whole("W m2 K-1", "W m² K⁻¹");
    is("cm2 alone, as a name", typeset("Camera cm2 failed") === "Camera cm2 failed", typeset("Camera cm2 failed"));
    // Stays.
    is("stays: 12 cm2", typeset("12 cm2") === "12 cm²", typeset("12 cm2"));
    is("stays: people per km2", typeset("People per km2") === "People per km²", typeset("People per km2"));
    is("stays: kg/m3", typeset("Density, kg/m3") === "Density, kg/m³", typeset("Density, kg/m3"));
    is("stays: m/s2", typeset("9.8 m/s2") === "9.8 m/s²", typeset("9.8 m/s2"));
    is("stays: floor area, m2", typeset("Floor area, m2") === "Floor area, m²", typeset("Floor area, m2"));
    is("stays: Volume (cm3)", typeset("Volume (cm3)") === "Volume (cm³)", typeset("Volume (cm3)"));
    for (const t of ["CO2", "H2O2 left", "PM2.5", "The M3 bolts", "M2 motorway"]) is(`stays: ${t}`, !/[²³]/.test(typeset(t)), typeset(t));
  }

  /* ================ 8. what is never "not shown" ================ */
  {
    const wet = (
      await made({
        head: "Boot | 0 | 10 | 20 | 40",
        rows: ["Leather | 2 | 9 | 21 | 44", "Rubber | 0 | 0 | 1 | 1"],
        a: {
          kind: "lines",
          measure: "Water let in, ml",
          acrossName: "Minutes in the stream",
          across: ["0", "10", "20", "40"],
          rows: rowsOf("Leather | 2 | 9 | 21 | 44", "Rubber | 0 | 0 | 1 | 1"),
          strong: ["Leather"],
          rowIs: "boot",
          rowsAre: "boots",
        },
        title: "The leather boot let water in",
      })
    ).plain;
    is("the row of headings isn't a boot", !!wet && !/not shown/i.test(pressed(wet)), pressed(wet));
    const coins = (
      await made({
        head: "Year | Gold | Silver",
        rows: ["2004 | 9 | 9", "2008 | 19 | 13", "2012 | 29 | 18", "2016 | 27 | 23"],
        a: {
          kind: "lines",
          measure: "Medals",
          across: ["2004", "2008", "2012", "2016"],
          rows: rowsOf("Gold | 9 | 19 | 29 | 27", "Silver | 9 | 13 | 18 | 23"),
          strong: ["Gold"],
        },
        title: "Gold medals peaked in 2012",
      })
    ).plain;
    is("the column of years isn't left out", !!coins && !/\bYear\b/.test(pressed(coins)), pressed(coins));
    const temps = (
      await made({
        head: "Oven setting | Oven A (°C) | Oven B (°C)",
        rows: ["1 | 141 | 128", "3 | 164 | 152", "5 | 189 | 181", "7 | 219 | 214"],
        a: {
          kind: "lines",
          measure: "Heat, °C",
          acrossName: "Oven setting",
          across: ["1", "3", "5", "7"],
          rows: rowsOf("Oven A | 141 | 164 | 189 | 219", "Oven B | 128 | 152 | 181 | 214"),
          strong: ["Oven B"],
        },
        title: "Oven B ran cooler than its dial",
      })
    ).plain;
    is("the column of steps isn't left out", !!temps && !/in the table: .*Oven setting/i.test(pressed(temps)), pressed(temps));
    const plots = (
      await made({
        head: "Bed | 1 | 2 | 3 | 4",
        rows: ["Kale | 7 | 9 | 8 | 12", "Chard | 5 | 6 | 9 | 10"],
        a: {
          kind: "lines",
          measure: "Leaves picked",
          acrossName: "Week",
          across: ["1", "2", "3", "4"],
          rows: rowsOf("Kale | 7 | 9 | 8 | 12", "Chard | 5 | 6 | 9 | 10"),
          strong: ["Kale"],
          rowIs: "plant",
          rowsAre: "plants",
        },
        title: "More kale was picked each week",
      })
    ).plain;
    is("nor are the weeks along the top", !!plots && !/not shown|\bBed\b/i.test(pressed(plots)), pressed(plots));
    const first = (
      await made({
        head: "Boot | 0 | 10 | 20 | 40",
        rows: ["Leather | 2 | 9 | 21 | 44", "Rubber | 2 | 3 | 4 | 6", "Canvas | 2 | 30 | 52 | 71"],
        a: {
          kind: "pairs",
          measure: "Water in the boot, ml",
          across: ["0", "40"],
          rows: rowsOf("Leather | 2 | 44", "Rubber | 2 | 6", "Canvas | 2 | 71"),
          strong: ["Canvas"],
          rowIs: "boot",
          rowsAre: "boots",
        },
        title: "The canvas boot let most water in",
      })
    ).plain;
    is("two of four steps, and the row of steps is no boot", !!first && !/Boots? not shown/i.test(pressed(first)), pressed(first));
    const slash = (
      await made({
        head: "Bean / days | 0 | 7 | 14 | 21",
        rows: ["Broad | 1 | 8 | 19 | 33", "Runner | 1 | 12 | 30 | 58", "French | 1 | 6 | 15 | 24"],
        a: {
          kind: "pairs",
          measure: "Height, cm",
          across: ["0", "21"],
          rows: rowsOf("Runner | 1 | 58", "Broad | 1 | 33", "French | 1 | 24"),
          strong: ["Runner"],
          rowIs: "bean",
          rowsAre: "beans",
        },
        title: "The runner bean grew tallest",
      })
    ).plain;
    is("nor is it a bean when the corner says two things", !!slash && !/Beans? not shown/i.test(pressed(slash)), pressed(slash));
    const survey = (
      await made({
        head: "Season | Seats filled (%)",
        rows: ["1996/97 | 41", "2006/07 | 48", "2016/17 | 66", "2023/24 | 66"],
        a: {
          kind: "lines",
          measure: "Seats filled, %",
          acrossName: "Season",
          across: ["1996/97", "2006/07", "2016/17", "2023/24"],
          rows: rowsOf("Seats | 41 | 48 | 66 | 66"),
        },
        title: "The seats filled up, then stayed filled",
      })
    ).plain;
    is("a column of seasons that gives the steps isn't left out", !!survey && !/in the table: .*Season/i.test(pressed(survey)), pressed(survey));
    const terms = (
      await made({
        head: "School year | Books borrowed",
        rows: ["2011/12 | 310", "2015/16 | 420", "2019/20 | 420", "2023/24 | 690"],
        a: {
          kind: "lines",
          measure: "Books borrowed",
          acrossName: "School year",
          across: ["2011/12", "2015/16", "2019/20", "2023/24"],
          rows: rowsOf("Books | 310 | 420 | 420 | 690"),
        },
        title: "Borrowing doubled in twelve years",
      })
    ).plain;
    is("nor one of school years", !!terms && !/in the table: .*School year/i.test(pressed(terms)), pressed(terms));
    // Stays.
    const some = (
      await made({
        head: "Boot | 0 | 10 | 20 | 40",
        rows: ["Leather | 2 | 9 | 21 | 44", "Rubber | 0 | 0 | 1 | 1", "Canvas | 8 | 30 | 52 | 71"],
        a: {
          kind: "lines",
          measure: "Water let in, ml",
          acrossName: "Minutes in the stream",
          across: ["0", "10", "20", "40"],
          rows: rowsOf("Leather | 2 | 9 | 21 | 44", "Rubber | 0 | 0 | 1 | 1"),
          strong: ["Leather"],
          rowIs: "boot",
          rowsAre: "boots",
        },
        title: "The leather boot let water in",
      })
    ).plain;
    is("stays: a boot that was left out is named", /not shown: Canvas/.test(pressed(some)), pressed(some));
    const more = (
      await made({
        head: "Kettle | Boil time (s) | Price (£)",
        rows: ["Steel | 184 | 32", "Glass | 171 | 41", "Plastic | 205 | 14"],
        a: { measure: "Boil time, s", rows: rowsOf("Glass | 171", "Steel | 184", "Plastic | 205"), strong: ["Glass"] },
        title: "The glass kettle boiled first",
      })
    ).plain;
    is("stays: another column is still said to be there", /Also in the table: Price/.test(pressed(more)), pressed(more));
    const step = (
      await made({
        head: "Boot | 0 | 10 | 20 | 40",
        rows: ["Leather | 2 | 9 | 21 | 44", "Rubber | 0 | 0 | 1 | 1"],
        a: {
          kind: "lines",
          measure: "Water let in, ml",
          acrossName: "Minutes in the stream",
          across: ["0", "10", "20"],
          rows: rowsOf("Leather | 2 | 9 | 21", "Rubber | 0 | 0 | 1"),
          strong: ["Leather"],
          rowIs: "boot",
          rowsAre: "boots",
        },
        title: "The leather boot let water in",
      })
    ).plain;
    is("stays: a step that was left out is named", /Not shown: 40/.test(pressed(step)), pressed(step));
    const two = (
      await made({
        head: "Year | Gold | Silver | Bronze",
        rows: ["2004 | 9 | 9 | 12", "2008 | 19 | 13 | 19", "2012 | 29 | 18 | 18"],
        a: {
          kind: "lines",
          measure: "Medals",
          across: ["2004", "2008", "2012"],
          rows: rowsOf("Gold | 9 | 19 | 29", "Silver | 9 | 13 | 18"),
          strong: ["Gold"],
        },
        title: "Gold medals grew fastest",
      })
    ).plain;
    is("stays: a colour that was left out is named", /Bronze/.test(pressed(two)) && !/\bYear\b/.test(pressed(two)), pressed(two));
  }
});
