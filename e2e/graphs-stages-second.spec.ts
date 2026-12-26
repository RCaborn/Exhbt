import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { type Checked } from "../components/graphs/draw";
import { GRAPH_CSS } from "../components/graphs/draw/css";
import { figure } from "../components/graphs/draw/figure";
import { STEPS, pieces, stagesOf, type Piece } from "../lib/graphs/stages";
import { LOOKS } from "./fixtures/graphs/cases/looks";
import { made } from "./fixtures/graphs/cases/made";
import { is } from "./graphs";
import { STAGED } from "./fixtures/graphs/cases/where";
import "../lib/graphs/forms/all";

/**
 * The second reader's faults in "How it was done", each kept mended as a rule on every graph that could have it.
 *   tsx test/stages-second.mts [part of a name]
 */
test("The second reader's faults in 'How it was done', each kept mended as a rule on every graph that could have it", async () => {
  test.setTimeout(180_000);
  const ALL: Record<string, Checked> = {
      ...JSON.parse(gunzipSync(readFileSync(STAGED)).toString("utf8")),
      ...Object.fromEntries(Object.entries(made()).map(([k, g]) => [`made-${k}`, g])),
    },
    only = undefined as string | undefined,
    WIDTHS = [340, 720],
    NUM = /^[−+£$€]?\d/,
    early = (p: Piece) => p.step === "marks" || p.step === "groups" || p.step === "guides",
    /** A name or a number that shouts: bold or large, and not drawn light until the finding. */
    loud = (p: Piece) => p.tag === "text" && /\bgx-[bf]\b/.test(p.cls) && !/\bgx-hush\b/.test(p.cls),
    said = (id: string, at: string): string => stagesOf(ALL[id]!, WIDTHS).find((s) => s.at === at)?.says ?? "",
    drawn = (id: string, w: number): Piece[] => pieces(figure(ALL[id]!, [w], { id: "how" }).drawings[0]!.svg).all;

  for (const [id, g] of Object.entries(ALL)) {
    if (only && !id.includes(only)) continue;
    const S = stagesOf(g, WIDTHS);
    if (!S.length) continue;
    // The widths are a set: whichever comes first, the stages are the same.
    is(`${id}: the same at 720 and 340 as at 340 and 720`, JSON.stringify(stagesOf(g, [720, 340])) === JSON.stringify(S));
    is(`${id}: nothing is "set side by side" when nobody set it there`, !S.some((s) => /set side by side/i.test(s.says)));
    is(`${id}: nothing is said to be "its own" and no more`, !S.some((s) => /^The number in each is its own\.$/.test(s.says)));
    // Lines named in the words are named on the picture by then, on a phone too.
    const named = S.map((s) => ({ at: s.at, l: /^Each line joins one group's \S+: (.+)\.$/.exec(s.says)?.[1] })).find((s) => s.l);
    if (named)
      for (const w of WIDTHS) {
        const there = drawn(id, w)
          .filter((p) => !STEPS.slice(STEPS.indexOf(named.at) + 1).includes(p.step as (typeof STEPS)[number]))
          .map((p) => p.text ?? "")
          .join(" ");
        is(
          `${id} ${w}: the lines named in the words are named on the picture`,
          named.l!.split(/ and |, | /).every((q) => there.includes(q)),
          named.l,
        );
      }
    // Two things with commas of their own need more than one more "and" between them.
    is(`${id}: two things with commas are kept apart`, !S.some((s) => /, from \S+ to [^\s,]+ and /.test(s.says)));
    figure(g, WIDTHS, { id: "how" })
      .drawings.slice(0, 2)
      .forEach((d, k) => {
        const all = pieces(d.svg).all,
          names = all.filter((p) => p.tag === "text" && early(p) && /\bgx-nm\b/.test(p.cls) && !NUM.test(p.text ?? "")),
          /* A heading, or a total among its parts, is bold from the start and isn't the finding's. */
          strong = names.filter((p) => loud(p) && /\bgx-late\b/.test(p.cls) && !/\bgx-keep\b/.test(p.cls));
        is(
          `${id} at ${WIDTHS[k]}: no name is louder than its neighbours before the finding`,
          !strong.length || strong.length === names.length || strong.length > names.length / 2,
          strong[0]?.text,
        );
        // "The number beside each" is said once every one of them is there.
        const each = S.find((s) => s.at !== "finding" && /^The number beside each/.test(s.says));
        if (each) {
          const late = all.filter((p) => p.tag === "text" && p.step === "finding" && NUM.test(p.text ?? "") && /\bgx-late\b/.test(p.cls));
          is(`${id} at ${WIDTHS[k]}: "${each.says.slice(0, 24)}" holds for every row`, !late.length, late[0]?.text);
        }
        // Limits a line speaks of are on the picture by then.
        const limit = S.find((s) => /^The dashed lines? /.test(s.says));
        if (limit)
          is(
            `${id} at ${WIDTHS[k]}: the limits stand when they are named`,
            all.some(
              (p) =>
                (p.step === "ground" || STEPS.indexOf(p.step) <= STEPS.indexOf(limit.at)) &&
                /stroke-dasharray|\bgx-(?:dash|dot|edge|limit)/.test(p.html),
            ),
          );
      });
  }
  if (!only) {
    // Rows the finding is not about are as pale only in the finished picture.
    is(
      "pyramid-grade-3: every row in one shade until the finding",
      drawn("pyramid-grade-3", 720)
        .filter((p) => p.step === "marks" && /opacity:/.test(p.html))
        .every((p) => /\bgx-level-till\b/.test(p.cls)) && GRAPH_CSS.includes(".gx:not([data-at=finding]) .gx-level-till{opacity:1!important}"),
    );
    is(
      "a name printed bold for the finding is as pale as its neighbours until then",
      drawn("pyramid-grade-3", 720).some((p) => p.text === "Year 11" && /\bgx-hush gx-dim\b/.test(p.cls)),
    );
    is(
      "the rows a wheel is won on are plain until the finding",
      drawn("clock-wheel-4", 720).every((p) => p.tag !== "text" || p.step === "finding" || !loud(p)),
    );
    const line = (id: string, at: string, says: string) => is(`${id} ${at}: ${says}`, said(id, at) === says, said(id, at));
    // What each mark is, though its rows are many, and which dots are the averages.
    line("made-d05", "marks", "80 seedlings, one dot each. The larger dots are averages.");
    line("made-d05", "groups", "Each line joins one group's averages: Tap water and Weak tea.");
    line("made-d27", "finding", "Bold: Rocket, with an average of 12.3 cm at 8 h.");
    line("made-d13", "guides", "The upright line marks “Coloured lids”. The lines across are each stretch's share.");
    line("clock-net-south-west-1", "marks", "39 lineations, 1 left out. Each dot is a lineation, the way it points.");
    // Which end is which, and that the finding says what its number is of.
    line("305-plain", "finding", "Bold: performance, 2.60 for Ease of parking and 2.97 for Clear signs and directions.");
    line("curve-fitted-2", "finding", "84 km/h is the lowest point of the line.");
    line("control-x-mr-3", "finding", "Bold: after the change, with a middle of 8.3 min.");
    line("clock-compass-5", "finding", "None of the 54 face west.");
    line("panels-run-4", "groups", "The number in each is where it ended.");
    line("panels-run-4", "finding", "London ended highest, at 149.");
    line("grid-link-1", "marks", "The bigger the dot, the closer the link. Open dots are below zero.");
    // In some looks every line across is dotted, so what holds 19 in 20 is the bracket.
    line("356-every*", "guides", "The bracket holds 19 in 20, from −0.1 cm to +3.2 cm.");
    line("523-every*", "guides", "The full-height line is the start.");
    // Two lines read off at two places: the last of them, each with its own.
    line("331-every*", "finding", "Bold: BBR, 65.7 at 5% against 7.0 for CUBIC.");
    // Two shares set against each other come together, with the finding, and neither is large before it.
    line("212-every*", "finding", "Bold: Free induction, with 83% left at week 26 against 58%.");
    is(
      "212-every*: neither share stands before the finding",
      !drawn("212-every*", 340).some((p) => early(p) && /^\d+%$/.test(p.text ?? "") && loud(p)),
    );
    // On a phone a mix of sets is said in words: no line speaks of circles that aren't there.
    line("505-every*", "marks", "1,124 genes, a dot each. Each row is one mix of stresses.");
    line("tree-3", "finding", "Bold: Alder and Briar, 11 apart.");
    // The second column is bold in every row: the finding's own is as heavy as its neighbours, at their size.
    is(
      "349-every*: the final cut's five averages are bold from the start",
      [340, 720].every(
        (w) => drawn("349-every*", w).filter((p) => p.step === "groups" && / s$/.test(p.text ?? "") && /\bgx-(?:b|heavy)\b/.test(p.cls)).length === 5,
      ),
    );
    line("324-every*", "groups", "Each line joins one group's medians.");
    // A wide picture names three groups of stars and a narrow one two.
    line("520-every*", "groups", "181 belong to the cluster. The paler ones are other stars.");
    // Both books have a bracket and a name.
    line("518-every*", "groups", "The brackets mark the last third of each, with its share of the total.");
    line("518-every*", "marks", "Each stem is a chapter.");
    // Where a look draws every mark as a stroke, the line still tells the two apart.
    is(
      "513-every* in ledger: the strokes are told apart",
      stagesOf(ALL["513-every*"]!, WIDTHS, LOOKS.find((l) => l.name === "ledger")!.look)[0]?.says ===
        "12 months. Each upright stroke is one month's rain, the joined line its temperature.",
    );
    const plain1 = (id: string, text: string) =>
      is(
        `${id}: "${text}" is plain until the finding`,
        drawn(id, 720).some((p) => p.text === text && /\bgx-hush\b/.test(p.cls)),
      );
    plain1("513-every*", "Fort William");
    plain1("335-every*", "28 days");
    plain1("509-every*", "5");
    is(
      "226-every*: a total is bold from the start",
      drawn("226-every*", 720).some((p) => p.text === "Actual profit" && loud(p)),
    );
    is(
      "226-every*: a part the finding is about isn't",
      drawn("226-every*", 720).some((p) => p.text === "Wages" && !loud(p)),
    );
    // Lines that mark limits come with the limits, in their own stage.
    is("volcano-2: the limits have a stage", said("volcano-2", "guides") === "The dashed lines are the limits a change has to pass.");
    // A phone and a laptop have the same stages of the levels, and the numbers to climb are the lines' own stage.
    is(
      "504-every*: names, lines and finding",
      stagesOf(ALL["504-every*"]!, WIDTHS)
        .map((s) => s.at)
        .join() === "marks,guides,finding",
    );
    // The upright line stands at the finding's place, so it waits for the finding.
    for (const id of ["515-every*", "525-every*"])
      for (const w of WIDTHS)
        is(
          `${id} at ${w}: no upright line before the finding`,
          !drawn(id, w).some(
            (p) => p.step === "guides" && /\bgx-lead\b|\bgx-level\b/.test(p.cls) && /[Vv]/.test(/ d="([^"]*)"/.exec(p.html)?.[1] ?? ""),
          ),
        );
  }
});
