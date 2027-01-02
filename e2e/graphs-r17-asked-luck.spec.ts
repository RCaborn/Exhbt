import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { candidates, chosen, type EyeAnswer } from "../lib/graphs/eye";
import { forReaders } from "../lib/graphs/luck";
import { luckAgain } from "../lib/graphs/luck-again";
import { luckily } from "../lib/graphs/luckily";
import { saysOf } from "../lib/graphs/luck-says";
import { paperOf } from "../lib/graphs/paper";
import { RecipeSchema } from "../lib/graphs/recipe";
import { dice } from "./fixtures/graphs/cases/made";
import { is } from "./graphs";
import { ask, plan, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import "../lib/graphs/forms/all";

/**
 * "Could it be luck?" of a graph drawn as it was asked for (luck-asked.ts, luckily.ts). A small made-up file for each way of dealing gets it, and the same file with one
 * thing wrong at a time doesn't. test/luckily.mts holds the rules themselves; what is tried here is that they reach these graphs, by the one call the eye makes (eye.ts).
 */
test("'Could it be luck?' of a graph drawn as it was asked for (luck-asked.ts, luckily.ts)", async () => {
  type Some = Parameters<typeof plan>[0];
  type M = Awaited<ReturnType<typeof wrote>>;
  type Rows = (string | number)[][];
  const d = dice(17),
    near = (mid: number, by: number) => Math.round((mid + (d.next() + d.next() + d.next() - 1.5) * by) * 10) / 10,
    WORDS = /undefined|NaN|\bnull\b|\u2014|\bsignifican|\bprove|\{/;

  function yes(name: string, m: M, p: Some, way: string): Checked | null {
    const q = ask(m, p);
    if (!q.g) {
      is(`${name}: is drawn`, false, q.cant);
      return null;
    }
    const { paper } = paperOf(m),
      list = candidates(paper.m, paper, plan(p), { g: q.g }),
      first = list[0]!,
      l = first.g.recipe.luck;
    is(`${name}: has it, by ${way}`, l?.way === way && l.shown === true && first.from === "asked", JSON.stringify(l), first.told);
    if (!l) return null;
    is(`${name}: no reader is offered it before the student has said that the rows are separate`, l.apart === undefined && !forReaders(l));
    is(`${name}: it is kept on the recipe as it stands`, JSON.stringify(RecipeSchema.parse(first.g.recipe).luck) === JSON.stringify(l));
    const s = saysOf(first.g);
    is(`${name}: it has its words`, !!s);
    if (s) {
      const all = [s.ask, s.found, s.scale, ...(s.sides ?? []), s.press(0), s.real];
      is(`${name}: and no hole in them`, !all.some((t) => WORDS.test(t)), ...all);
    }
    // What Haiku chose is the same picture, and the question goes with it.
    const answer = { pictures: list.map((c) => ({ letter: c.letter, told: "", shows: "yes", untrue: [] })), best: "A", why: "" } as EyeAnswer,
      c = chosen(list, answer);
    is(`${name}: the chosen picture still has it`, "g" in c && c.g.recipe.luck?.way === way);
    return first.g;
  }
  function no(name: string, m: M, p: Some, why: RegExp | "") {
    const q = ask(m, p);
    if (!q.g) return is(`not where ${name}: it is drawn all the same`, false, q.cant);
    const { paper } = paperOf(m),
      { luck, told } = luckily(q.g, paper.m);
    is(`not where ${name}`, !luck, JSON.stringify(luck));
    is(`not where ${name}: ${why ? "the student is told why" : "nothing is said"}`, why ? why.test(told ?? "") : !told, told ?? "nothing told");
  }

  /* ---------------- two groups ---------------- */
  const tins: Rows = [["loaf", "tin", "height_mm"]];
  for (let i = 0; i < 28; i++) tins.push([`L${i + 1}`, i % 3 && i % 2 ? "Lined" : i % 5 ? "Oiled" : "Lined", 0]);
  for (const r of tins.slice(1)) r[2] = near(r[1] === "Lined" ? 84 : 71, 9);
  const TINS = "I baked 28 loaves from one recipe and drew lots for which tin each went in. Each loaf's height was read off once.",
    loaves = await withFile("loaves.csv", tins, TINS),
    loaf: Some = {
      title: "Loaves rose higher in lined tins",
      measure: "Height, mm",
      oneIs: "loaf",
      strong: ["Lined"],
      file: { table: "T1", y: "height_mm", by: "tin", how: "average" },
    };
  const drawn = yes("loaves in two tins", loaves, loaf, "labels");
  is("loaves: the average is what is measured, as it is what is drawn", drawn?.recipe.luck?.as === "mean");
  yes("loaves with their middles", loaves, { ...loaf, file: { ...loaf.file, how: "median" } }, "labels");
  yes("loaves under the plan's own names for the tins", loaves, { ...loaf, strong: ["Lined tins"] }, "labels");
  if (drawn) {
    const g = structuredClone(drawn),
      v = g.data!.cols.find((c) => c.name === "v")!;
    v.v = v.v!.map((_, i) => 700 + (i % 7));
    delete v.say;
    const after = luckAgain(drawn, g);
    is(
      "after an edit that takes the gap away it is switched off, and the student is told",
      after.g.recipe.luck?.shown === false && !!after.told,
      after.told,
    );
  }
  no("the title claims nothing", loaves, { ...loaf, title: "Heights of loaves in two tins" }, "");
  no("the title says there was no gap", loaves, { ...loaf, title: "Lined tins made no difference to the height" }, "");
  no("the numbers are the totals of each group", loaves, { ...loaf, file: { ...loaf.file, how: "sum" } }, "");
  no(
    "lines of the file are left out of the graph",
    loaves,
    { ...loaf, file: { ...loaf.file, leaveOut: [{ column: "loaf", values: ["L3", "L8"] }] } },
    /left out/,
  );
  no(
    "the same loaves were measured again and again",
    await withFile(
      "loaves.csv",
      tins.map((r, i) => (i ? [`L${1 + (i % 7)}`, r[1]!, r[2]!] : r)),
      TINS,
    ),
    loaf,
    /several rows for the same/,
  );
  no(
    "nothing says how the loaves were shared out",
    await withFile("loaves.csv", tins, "I baked 28 loaves in two kinds of tin."),
    loaf,
    /mixed-up order|lots/,
  );
  no(
    "the groups are two times",
    await withFile(
      "loaves.csv",
      tins.map((r) => r.map((c) => (c === "Lined" ? "After" : c === "Oiled" ? "Before" : c))),
      TINS,
    ),
    { ...loaf, title: "Loaves rose higher after the change", strong: ["After"] },
    /two times/,
  );
  no(
    "four of each are too few",
    await withFile(
      "loaves.csv",
      [
        tins[0]!,
        ...tins
          .slice(1)
          .filter((r) => r[1] === "Lined")
          .slice(0, 4),
        ...tins
          .slice(1)
          .filter((r) => r[1] === "Oiled")
          .slice(0, 4),
      ],
      TINS.replace("28", "8"),
    ),
    loaf,
    /./,
  );
  // The two averages, typed out in the report beside no file at all.
  no(
    "the numbers were copied",
    await wrote("Lined tins gave 84.2 mm and oiled tins 71.0 mm on average, over 28 loaves, and lots were drawn."),
    {
      ...loaf,
      file: {},
      rows: [
        ["Lined", "84.2"],
        ["Oiled", "71.0"],
      ],
    },
    "",
  );
  no(
    "the numbers were copied and the file lies beside them",
    await withFile("loaves.csv", tins, `${TINS} Lined tins gave 84.2 mm and oiled tins 71.0 mm.`),
    {
      ...loaf,
      file: {},
      rows: [
        ["Lined", "84.2"],
        ["Oiled", "71.0"],
      ],
    },
    "",
  );

  // A third group that the title doesn't speak of stays out of the deal, whether it is drawn or not.
  const three: Rows = [tins[0]!, ...tins.slice(1).flatMap((r, i) => (i % 3 ? [r] : [r, [`X${i}`, "Stone", near(60, 8)]]))];
  const stones = await withFile("loaves.csv", three, `${TINS} ${three.length - 29} more went on a hot stone.`);
  yes(
    "two of three tins, with the third left out whole",
    stones,
    { ...loaf, file: { ...loaf.file, leaveOut: [{ column: "tin", values: ["Stone"] }] } },
    "labels",
  );

  /* ---------------- how many of each ---------------- */
  const seeds: Rows = [["seed", "soak", "came_up"]];
  for (let i = 0; i < 90; i++) {
    const wet = d.next() < 0.5;
    seeds.push([`S${i + 1}`, wet ? "Soaked" : "Dry", d.next() < (wet ? 0.8 : 0.35) ? "yes" : "no"]);
  }
  const sown = await withFile("seeds.csv", seeds, "I sowed 90 seeds, each in a pot of its own. Lots were drawn for which 90 pots had a soaked seed."),
    seed: Some = {
      kind: "shares",
      title: "More of the soaked seeds came up",
      measure: "Share that came up",
      oneIs: "seed",
      strong: ["Soaked"],
      file: { table: "T1", y: "came_up", by: "soak", how: "share", values: ["yes"] },
    };
  yes("seeds that came up", sown, seed, "shares");
  yes("seeds, with the share asked for out of a hundred", sown, { ...seed, file: { ...seed.file, times: "100" } }, "shares");
  no("the share is on a list of dots, which has no wholes", sown, { ...seed, kind: "dots" }, "");

  /* ---------------- two measures of one thing ---------------- */
  const legs: Rows = [["runner", "leg_cm", "stride_cm"]];
  for (let i = 0; i < 26; i++) {
    const leg = near(88, 16);
    legs.push([`R${i + 1}`, leg, near(leg * 1.3, 9)]);
  }
  const LEGS = "I measured 26 runners once each and drew a line of best fit through them.",
    runners = await withFile("legs.csv", legs, LEGS),
    leg: Some = {
      kind: "cloud",
      title: "Longer legs went with longer strides",
      measure: "Stride, cm",
      acrossName: "Leg, cm",
      oneIs: "runner",
      file: { table: "T1", y: "stride_cm", x: "leg_cm", how: "each" },
    };
  yes("legs and strides", runners, leg, "partners");
  no("one runner is left out", runners, { ...leg, file: { ...leg.file, leaveOut: [{ column: "runner", values: ["R4"] }] } }, /left out/);

  /* ---------------- the same things twice ---------------- */
  const knees: Rows = [["person", "goniometer", "app"]];
  for (let i = 0; i < 14; i++) {
    const k = near(120, 20);
    knees.push([`P${i + 1}`, k, Math.round((k + near(5, 4)) * 10) / 10]);
  }
  const KNEES = "Each of the 14 people was measured with the goniometer and with the app, and a coin was tossed for which came first.",
    knee: Some = {
      kind: "sides",
      title: "The app read higher than the goniometer",
      measure: "Bend, degrees",
      oneIs: "person",
      file: { table: "T1", y: ["goniometer", "app"], by: "person", how: "each" },
    };
  yes("two columns side by side", await withFile("knees.csv", knees, KNEES), knee, "signs");
  const long: Rows = [
    ["person", "tool", "bend"],
    ...knees.slice(1).flatMap((r) => [
      [r[0]!, "Goniometer", r[1]!],
      [r[0]!, "App", r[2]!],
    ]),
  ];
  yes(
    "a line for each time",
    await withFile("knees.csv", long, KNEES),
    { ...knee, file: { table: "T1", y: "bend", x: "tool", by: "person", how: "each" } },
    "signs",
  );
  no(
    "the rows are months and no sample",
    await withFile(
      "knees.csv",
      knees.map((r, i) => (i ? [`Month ${i}`, r[1]!, r[2]!] : ["month", r[1]!, r[2]!])),
      "Bills by month.",
    ),
    { ...knee, title: "The app came out higher than the goniometer", oneIs: "month", file: { ...knee.file, by: "month" } },
    "",
  );
});
