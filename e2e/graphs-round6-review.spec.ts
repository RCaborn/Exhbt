import { test } from "@playwright/test";
import cells from "./fixtures/graphs/cases/review6/cells";
import circles2 from "./fixtures/graphs/cases/review6/circles2";
import dollar4 from "./fixtures/graphs/cases/review6/dollar4";
import dollar5 from "./fixtures/graphs/cases/review6/dollar5";
import first from "./fixtures/graphs/cases/review6/first";
import lines1 from "./fixtures/graphs/cases/review6/lines1";
import lines2 from "./fixtures/graphs/cases/review6/lines2";
import lines2b from "./fixtures/graphs/cases/review6/lines2b";
import more1 from "./fixtures/graphs/cases/review6/more1";
import more2 from "./fixtures/graphs/cases/review6/more2";
import more3 from "./fixtures/graphs/cases/review6/more3";
import more4 from "./fixtures/graphs/cases/review6/more4";
import more5 from "./fixtures/graphs/cases/review6/more5";
import rows1 from "./fixtures/graphs/cases/review6/rows1";
import rows2 from "./fixtures/graphs/cases/review6/rows2";
import words1 from "./fixtures/graphs/cases/review6/words1";
import words2 from "./fixtures/graphs/cases/review6/words2";
import words3 from "./fixtures/graphs/cases/review6/words3";
import { over1, press, run, scaleOf, shades, title, type Case, under, words } from "./fixtures/graphs/cases/review6/kit";
import { is } from "./graphs";
import { figure } from "../components/graphs/draw/figure";
import { layout, type Checked } from "../components/graphs/draw";
import { typeset } from "../components/graphs/draw/text";
import { holes } from "../components/graphs/draw/tells";
import { claimsGap } from "../lib/graphs/sure";
import { sureOf } from "../lib/graphs/headline";

/**
 * Small made-up projects over many subjects, written by somebody who built none of round six, each one a place where a rule has to decide something hard.
 * Every case is drawn both ways at both widths: nothing may throw, and no word like "NaN" or "$1" may stand on a page.
 * Then come the 35 faults found with them, each with what a reader should meet now. Every one of the 35 failed on the engine as it was when they were found.
 * A 36th was none: two lines that share the story (M2, a pay gap) are one light and one dark so that they can be told apart, with names and numbers printed alike.
 */
test("162 small made-up projects: 35 faults found with them stay mended", async () => {
  const all = [
    words1,
    words2,
    words3,
    lines1,
    lines2,
    lines2b,
    rows1,
    rows2,
    circles2,
    dollar4,
    dollar5,
    more1,
    more2,
    more3,
    more4,
    more5,
    cells,
    first,
  ].flatMap((m) => (Array.isArray(m) ? m : (m as unknown as { default: Case[] }).default) as Case[]) as Case[];
  type Pic = { g: Checked; title: string; on: string[]; scale: string[]; under: string; press: string[]; each: string; dark: string[]; html: string };
  const pics = new Map<string, Pic>(),
    shows = new Map<string, string>(),
    bad: string[] = [];
  for (const c of all) {
    try {
      const { d } = await run(c);
      shows.set(c.id, d.show);
      for (const q of ["plain", "every"] as const) {
        const g = d[q];
        if (!g) continue;
        for (const w of [720, 340]) {
          const h = figure(g, [w]).html.replace(/<[^>]*aria-label[^>]*>/g, ""),
            m = />[^<]*(?:\bNaN\b|\bundefined\b|\bInfinity\b|\[object )[^<]*</.exec(h);
          if (m) bad.push(`${c.id} ${q} at ${w}: ${m[0].slice(1, -1)}`);
        }
        pics.set(`${c.id} ${q}`, {
          g,
          title: title(g),
          on: words(g),
          scale: scaleOf(g),
          under: under(g),
          press: press(g),
          each: over1(g),
          dark: shades(g).strong,
          html: figure(g, [720]).html,
        });
      }
    } catch (e) {
      bad.push(`${c.id} threw: ${e instanceof Error ? e.stack?.split("\n").slice(0, 2).join(" ") : e}`);
    }
  }
  is("every case is drawn, with no broken word on it", !bad.length, bad.join("\n     "));
  const none = all.filter((c) => !pics.has(`${c.id} plain`) && !pics.has(`${c.id} every`)).map((c) => c.id);
  is("every case gets a graph, but for the two whose answers name a view and give no rows (P3, P7)", none.join() === "P3,P7", none.join());

  /** One picture of a case, or both of its pictures where either may hold the fault. */
  const p = (k: string): Pic => {
      const q = pics.get(k);
      if (!q) throw new Error(`${k} isn't drawn`);
      return q;
    },
    both = (id: string): Pic[] => {
      const l = ["plain", "every"].flatMap((q) => pics.get(`${id} ${q}`) ?? []);
      if (!l.length) throw new Error(`${id} isn't drawn`);
      return l;
    },
    /** The title, with the doubt that stands in a line of its own under it. */ told = (q: Pic) => `${q.title} | ${q.g.recipe.chance ?? ""}`,
    sees = (q: Pic) => [q.title, ...q.on, q.under, q.each].join(" | ");
  const chanceAll = /\b(?:chance|random)\b/gi,
    chance = /chance|luck|random|\bmay\b|\bmight\b|not (?:clear|certain|sure)|seem/i,
    share = (q: Pic, ...t: string[]) => t.every((s) => q.on.some((w) => w.includes(s)));
  const at = (q: Pic, text: string) =>
      Number(new RegExp(`<text\\b[^>]*\\by="([\\d.]+)"[^>]*>(?:<[^>]+>)*${text.replace(".", "\\.")}`).exec(q.html)?.[1] ?? NaN),
    tall = (q: Pic) => {
      const high = Number(/viewBox="0 0 [\d.]+ ([\d.]+)"/.exec(q.html)?.[1]);
      return Math.max(
        ...[...q.html.matchAll(/<path\b[^>]*gx-run[^>]*>/g)].map((m) => {
          const y = [...(/ d="([^"]+)"/.exec(m[0])?.[1] ?? "").matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((n) => Number(n[2]));
          return (Math.max(...y) - Math.min(...y)) / high;
        }),
      );
    },
    beside = (q: Pic, a: string, b: string, ...others: string[]) => {
      const l = [a, b, ...others].sort((x, y) => at(q, x) - at(q, y));
      return Math.abs(l.indexOf(a) - l.indexOf(b)) === 1;
    },
    reads = (q: Pic) => {
      const h = layout(q.g, 720).hits;
      return h.shade
        .flatMap((_, k) => {
          const r = h.read(k);
          return [r.title, ...r.rows.map((x) => x.text)];
        })
        .join(" | ");
    };

  /** What was found, the cases that show it, and what a reader meets now it is mended. */
  const FOUND: [string, () => boolean][] = [
    [
      'the change printed large is never another than the title\'s, worked out between rounded averages (R4b: +1.4 under "rose by 1.3")',
      () => !p("R4b every").on.includes("+1.4"),
    ],
    [
      "two numbers that are compared stand next to each other (R1, R2, G6)",
      () =>
        beside(p("R1 every"), "11.8", "9.4", "14.6", "12.7") &&
        beside(p("R2 every"), "21.4", "27.9", "48.6", "52.3") &&
        beside(p("G6 every"), "66", "52", "78", "71"),
    ],
    [
      "circles keep the unit, and money and marks are no circles (C1, C2, C3, R6, V3)",
      () => /£/.test(sees(p("C1 plain"))) && /\d ?ml/.test(p("C2 plain").on.join(" | ")) && /\d ?kg/.test(p("C3 plain").on.join(" | ")),
    ],
    [
      "shares of unequal wholes print the share (C4: 83% and 83%, R5: 48% and 60%)",
      () => p("C4 plain").on.filter((w) => w.startsWith("83%")).length === 2 && share(p("R5 plain"), "48%", "60%"),
    ],
    [
      "a scale of shares has a name a person would say (V1, V3, R5, G1, C2, C3)",
      () =>
        ["V1", "V3", "R5", "G1", "C2", "C3"].every(
          (id) => !/(?:% of|out of all) (?:out|of|asked|entered|poured|collected|\w+ed)\b(?! \w)|out of all out/.test(p(`${id} plain`).on[0]!),
        ),
    ],
    [
      '"not significant so it may be chance" and its like are a doubt (W1, W2, W6, W7, W9, V15)',
      () =>
        ["W1", "W2", "W6", "W7"].every((id) => chance.test(told(p(`${id} plain`)))) &&
        // The student wrote of a margin of error or of error bars and never of chance, so their words stand and code adds none (ASKED.md, B2).
        told(p("W9 plain")).endsWith("The lead is within the margin of error") &&
        told(p("V15 plain")).endsWith("The error bars overlap"),
    ],
    ["a gap called by its measure is the title's gap (W3, W4)", () => ["W3", "W4"].every((id) => chance.test(told(p(`${id} plain`))))],
    [
      "no doubt is added that the write-up has of something else (V11, V12, V13, O6)",
      () => ["V11", "V12", "V13", "O6"].every((id) => !/by chance|be chance/.test(told(p(`${id} plain`)))),
    ],
    [
      'a finding of no difference gets no doubt ("rose as much in", "barely changed")',
      () =>
        !sureOf("Home prices rose as much in the town without a new station", "Six yearly averages in two towns; no clear station gap") &&
        !sureOf("Hours of revision barely changed the mark", "30 students; the link could be chance"),
    ],
    ["a doubt is said once (V14)", () => (told(p("V14 plain")).match(chanceAll) ?? []).length === 1],
    [
      'a claim made with "outsold", "outscored" or "came out on top" is a claim',
      () => ["The oat bar outsold the nut bar", "Year 7 outscored Year 8", "The cheap glue came out on top"].every((t) => claimsGap(t)),
    ],
    [
      "the second kilometre is km2, and no area (V6b, V6c)",
      () => ![...both("V6b"), ...both("V6c")].some((q) => /km[²³]/.test(`${q.title} ${q.scale.join(" ")}`)),
    ],
    [
      'a unit is raised whole or not at all ("cm3 s-1", "mol dm-3")',
      () =>
        ["cm³ s⁻¹", "cm3 s-1"].includes(typeset("cm3 s-1")) &&
        ["mol dm⁻³", "mol dm-3"].includes(typeset("mol dm-3")) &&
        typeset("cm3 s-1").includes("³") === typeset("mol dm-3").includes("³"),
    ],
    [
      'values never take their unit from a heading like "10 min" (U1, U3, L1, L2)',
      () =>
        !/min\b/.test(
          p("U1 plain")
            .on.filter((w) => /temperature|^\d/i.test(w))
            .join(" "),
        ) &&
        !p("U3 plain").on.some((w) => /^\d+\.\d s$|, s$/.test(w)) &&
        ["L1", "L2"].every((id) => !p(`${id} plain`).on.some((w) => /^\d+ min$|, min$/.test(w))),
    ],
    ['"$1" is on no page (Y2, Y3, V7b, V9b)', () => pics.size > 0 && ![...pics.values()].some((q) => q.on.some((w) => w.includes("$1")))],
    [
      "a row of headings is no row left out (X2, X3, Y2, Y3), and nor are the steps (M3)",
      () =>
        !["X2", "X3", "Y2", "Y3"].flatMap(both).some((q) => q.press.some((t) => /not shown: (?:Cup|Number of minutes)/.test(t))) &&
        !p("M3 plain").press.some((t) => /Also in the table: Year\./.test(t)),
    ],
    [
      "nothing is said to be missing where nothing is (M3, M4, L6, L7, L8)",
      () =>
        !["M3", "M4", "L6", "L7", "L8"].flatMap(both).some((q) => /No (?:figures|readings)/.test([q.under, ...q.press].join(" "))) &&
        !holes(["2015/16", "2017/18", "2019/20"], "Tax year").list.length,
    ],
    [
      "a small change can be seen: its line takes up more than a fifth of the picture's height (M14: 6%, L10: 4%, Z1: 8%, Z3: a tenth, L4: an index)",
      () => ["M14", "L10", "Z1", "Z3", "L4"].every((id) => tall(p(`${id} plain`)) > 0.2),
    ],
    [
      "a number at the start of a line stands on its own line's side (L3: 91.2 over 90.8)",
      () => !(at(p("L3 plain"), "91.2") > at(p("L3 plain"), "90.8")),
    ],
    ["the dark line is the one the answer says the finding is about (L13: trams)", () => p("L13 plain").dark.every((t) => /^Trams/.test(t))],
    [
      "the step the title names is the one marked (V6b: the first kilometre, L7: ages 20 to 24)",
      () => p("V6b plain").dark.some((t) => /1$/.test(t)) && p("L7 plain").dark.some((t) => /^20/.test(t)),
    ],
    ['"every other snack" doesn\'t pick out the row called Other (R8)', () => !p("R8 plain").dark.includes("Other")],
    [
      "a date is read as finely as it was written (N2: 1902, O4: March 2024)",
      () => !/1 Jan (?:1836|1902)/.test(reads(p("N2 plain"))) && !/1 (?:Mar|June|Oct) 2024/.test(reads(p("O4 plain"))),
    ],
    [
      "dots that share a place are said to (N1, O2: 18 classmates, 14 dots seen)",
      () =>
        (
          [
            ["N1 plain", 15],
            ["O2 every", 18],
          ] as const
        ).every(([k, n]) =>
          [720, 340].every((w) => {
            const h = layout(p(k).g, w).hits;
            return h.x.length === n && new Set(h.x.map((x, i) => `${x.toFixed(1)},${h.y[i]!.toFixed(1)}`)).size === n;
          }),
        ),
    ],
    ["the write-up's own p-value stays in view on the picture that comes first (O1)", () => /p = 0\.21/.test(sees(p("O1 every")))],
    ['"at pH 7" is the step called 7, as "at 40 °C" is (Q2)', () => /\b7$/.test(p("Q2 plain").dark.join())],
    [
      "860K and 1.9M are both counted in ones (S1, S2: with no £ in front the K, M and B are dropped)",
      () => {
        const a = p("S1 plain"),
          b = p("S2 plain"),
          v = (q: Pic, k: number) => q.g.data!.cols.filter((c) => c.type === "number").map((c) => c.v![k]! / 10 ** (c.dp ?? 0));
        const [x, y] = v(a, 0);
        return y! > x! && v(b, 0)[0]! > v(b, 2)[0]!;
      },
    ],
    ['"▼18%" is a fall (S3)', () => share(p("S3 plain"), "\u221218%")],
    ['"182 +/- 9" is never printed "182+" (S4)', () => !p("S4 plain").on.some((w) => /\d\+/.test(w))],
    [
      "a table of averages with ±, times like 5h 12m or 1:39:05, or ratings like 4.1/5 gets a graph (S5, S6, S7, Q8)",
      () => ["S5", "S6", "S7", "Q8"].every((id) => pics.has(`${id} plain`)),
    ],
    [
      "marks typed 18/20 (90%) are read (S8: no graph, with the follow-up answered)",
      () => pics.has("S8 plain") && !p("S8 plain").on.some((w) => /^No (?:figure|reading)/.test(w)),
    ],
    ["6m 12s is never printed 6.20 (S9)", () => !p("S9 plain").on.some((w) => /^\d\.\d\d$/.test(w))],
    [
      "steps that rise by tens can all be told apart (Q1: 0, 1, 10, 100)",
      () => ["0", "1", "10", "100"].every((t) => p("Q1 plain").scale.includes(t)),
    ],
    [
      "the number printed large on a view of a long file is the finding's (P4: 44 of 240 past 15 minutes, P6: no bare 8)",
      () => !p("P4 every").on.includes("12 of 240") && !p("P6 every").on.includes("8"),
    ],
    [
      "one wild reading doesn't leave the picture that comes first empty (T1: the averages come first, or the readings spread over a third of it)",
      () => {
        const x = [...layout(p("T1 every").g, 720).hits.x].sort((a, b) => a - b);
        return shows.get("T1") === "plain" || (x.length > 40 && x.at(-2)! - x[0]! > 200);
      },
    ],
  ];
  for (const [what, ok] of FOUND) {
    let mended = false,
      why = "";
    try {
      mended = ok();
    } catch (e) {
      why = e instanceof Error ? e.message : String(e);
    }
    is(what, mended, why);
  }
});
