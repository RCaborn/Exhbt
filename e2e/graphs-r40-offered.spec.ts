import { test } from "@playwright/test";
import { askedGraph, candidates, chosen, printed, type EyeAnswer } from "../lib/graphs/eye";
import { offersOf } from "../lib/graphs/offers";
import { paperOf } from "../lib/graphs/paper";
import { type Material } from "../lib/graphs/read-all";
import { is } from "./graphs";
import { plan, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/** Round 40: a special picture that nobody asked for by its code. It goes to Haiku's look under the plan's own title, where it shows what the plan compares. Every project here is made up. */
test("round 40: a special picture that nobody asked for by its code", async () => {
  type Some = Parameters<typeof plan>[0];
  const seen = async (m: Material, p: Some) => {
      const { paper } = paperOf(m),
        q = plan(p);
      return candidates(paper.m, paper, q, await askedGraph(paper.m, paper, q));
    },
    kinds = (l: Awaited<ReturnType<typeof seen>>) => l.map((c) => (c.from === "special" ? c.g.recipe.form : c.from)).join();

  /* A questionnaire of five-point answers. The shares who agreed are asked for, and all the answers are the picture an expert would draw. */
  const Q = ["The kiln room is safe", "I can book a wheel when I need one", "The tutor sees my work each week"],
    A = Array.from({ length: 40 }, (_, k) => [k + 1, 1 + (k % 5), k < 10 ? 4 : 1 + (k % 3), k < 30 ? 5 : 2]),
    survey = await withFile(
      "answers.csv",
      [["person", "q1", "q2", "q3"], ...A],
      `# Pottery studio survey\n\n40 members answered three statements from 1, strongly disagree, to 5, strongly agree.\n\nq1: ${Q[0]}\nq2: ${Q[1]}\nq3: ${Q[2]}\n\n75% agreed that the tutor sees their work each week, and only 25% that they can book a wheel when they need one.\n`,
    ),
    shares: Some = {
      kind: "shares",
      title: "Only 25% of members can book a wheel when they need one",
      finding: "Only 25% of members agreed that they can book a wheel when they need one.",
      measure: "Share of members who agree or strongly agree",
      rows: [
        [Q[0]!, "40%"],
        [Q[1]!, "25%"],
        [Q[2]!, "75%"],
      ],
      strong: [Q[1]!],
      oneIs: "statement",
    };
  is(
    "the list has the answers as bars",
    offersOf(survey).some((o) => o.form === "scale"),
    offersOf(survey)
      .map((o) => o.form)
      .join(),
  );
  const all = await seen(survey, shares);
  is("the answers are shown beside the shares, though no code was named", kinds(all) === "asked,scale", kinds(all));
  is(
    "under the plan's own title",
    all.every((c) => printed(c.g).title === shares.title),
  );
  is("it has every share the plan's own has", all[1]?.offered === "as much", all[1]?.offered);
  is("a code that Haiku named is the only one", kinds(await seen(survey, { ...shares, also: ["O9"] })) === "asked");

  /* The plan itself can't be drawn: the picture stands in its place, and Haiku still hears why. */
  const refused = await seen(survey, {
    ...shares,
    rows: [
      [Q[0]!, "40%"],
      [Q[1]!, "25%"],
      [Q[2]!, "75%"],
      ["The glazes are labelled", "61%"],
    ],
  });
  is("a plan with a share that is nowhere is refused", refused.every((c) => !!c.instead) || !refused.length);
  is("and a picture without one of the things it compares isn't put in its place", !refused.length, kinds(refused));
  const out = await seen(survey, {
    ...shares,
    rows: [
      [Q[0]!, "40%"],
      [Q[1]!, "25%"],
      [Q[2]!, "57%"],
    ],
  });
  is("one that has them all is", kinds(out) === "scale" && !!out[0]!.instead && printed(out[0]!.g).title === shares.title, kinds(out));

  /* The title speaks of a number the picture doesn't print. */
  const other = await seen(survey, {
    ...shares,
    title: "The tutor sees the work of 50 points more than can book a wheel",
    finding: "75% against 25%",
  });
  is(
    "code writes no title of its own for a picture nobody asked for",
    other.every((c) => c.from !== "special" || printed(c.g).title === printed(other[0]!.g).title),
  );

  /* Readings of three things, and a line through all of them at once: the title sets the three apart. */
  const jars = await withFile(
      "vat.csv",
      [
        ["Time (days)", "vat 1", "vat 2", "vat 3", "vat 4", "vat 5", "vat 6"],
        ...[0, 1, 2, 3, 4, 5, 6].map((d) => [d, ...[0.2, 0.22, 0.5, 0.52, 0.9, 0.93].map((k) => (3 + 5 * Math.exp(-k * d)).toFixed(2))]),
      ],
      "# Dye vats\n\nSix vats were read each day for a week. Vats 1 and 2 were cold, 3 and 4 warm, 5 and 6 hot. The mean sharpness of the cold vats fell to 4.5 by day 6 and that of the hot vats to 3.0.\n",
    ),
    cold: Some = {
      kind: "lines",
      title: "Cold vats lost their sharpness more slowly than hot ones",
      finding: "Cold vats lost their sharpness more slowly than hot ones.",
      measure: "Sharpness",
      across: ["0", "3", "6"],
      acrossName: "Day",
      rows: [
        ["Cold", "8.0", "5.7", "4.5"],
        ["Hot", "8.0", "3.9", "9.9"],
      ],
    };
  is(
    "one line through every reading doesn't stand under a title that sets cold against hot",
    !(await seen(jars, cold)).some((c) => c.from === "special"),
    kinds(await seen(jars, cold)),
  );

  /* A row the plan leaves out isn't on the special picture either. */
  const stems = Array.from({ length: 48 }, (_, k) => [k + 1, (200 + ((k * 7) % 60)) % 360, k === 20 ? "redo" : ""]),
    fell = await withFile(
      "poles.csv",
      [["pole", "brg", "notes"], ...stems],
      "# Which way did the hop poles fall?\n\nI took the compass bearing of every pole that came down. On average they fell to the south-west. One pole is marked redo in the file, and I left it out.\n",
    ),
    rose: Some = {
      kind: "dots",
      title: "The hop poles fell to the south-west",
      finding: "The hop poles fell to the south-west.",
      measure: "Bearing of each pole",
      file: { table: "T1", y: "brg", how: "average" },
      also: ["O1"],
    },
    all48 = (await seen(fell, rose)).find((c) => c.g.recipe.form === "clock"),
    all47 = (await seen(fell, { ...rose, file: { ...rose.file, leaveOut: [{ column: "notes", values: ["redo"] }] } })).find(
      (c) => c.g.recipe.form === "clock",
    );
  is("every pole is on the rose", all48?.g.data?.rows === 48, all48?.g.data?.rows);
  is("but for the one the plan leaves out", all47?.g.data?.rows === 47, all47?.g.data?.rows);

  /* Which one opens. */
  const say = (letter: string, shows: "yes" | "partly" | "no"): EyeAnswer["pictures"][number] => ({ letter, told: "", shows, untrue: [] }),
    opens = (list: typeof all, best: string, ...pictures: EyeAnswer["pictures"]) => {
      const c = chosen(list, { pictures, best, why: "" });
      return "g" in c ? c.letter : "none";
    },
    less = all.map((c, k) => (k ? { ...c, offered: "less" as const } : c));
  is("the fuller one opens where it has all the numbers", opens(all, "A", say("A", "yes"), say("B", "yes")) === "B");
  is("one that shows less waits, best or not", opens(less, "B", say("A", "yes"), say("B", "yes")) === "A");
  is("and opens where the plan's own doesn't show the finding", opens(less, "B", say("A", "no"), say("B", "yes")) === "B");
});
