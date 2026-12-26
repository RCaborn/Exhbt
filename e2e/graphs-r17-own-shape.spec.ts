import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fill } from "../components/graphs/draw/text";
import { askedGraph, candidates, chosen, type AskedAnswer, type Candidate, type EyeAnswer } from "../lib/graphs/eye";
import { UNMATCHED, offShape } from "../lib/graphs/first";
import { paperOf } from "../lib/graphs/paper";
import { readAll, type Material } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { plan } from "./fixtures/graphs/cases/r15-asked-kit";
import { SHAPED } from "./fixtures/graphs/cases/where";

/**
 * The road of a draft, with a data file and the student's own graph in the report: the picture that opens first keeps the shape of theirs, whatever the plan asked
 * for and whatever was called best, and any other view of those numbers only waits to be swapped to.
 */
test("the road of a draft, with a data file and the student's own graph in the report", async () => {
  const REPORT = { name: "report.pdf", bytes: new Uint8Array(readFileSync(join(SHAPED, "521-report.pdf"))) },
    WROTE = "Six volunteers took one tablet each. The peak came between one and two hours, and every line had fallen a long way by eight hours.",
    alone = await readAll([REPORT]),
    graph = alone.graphs![0]!,
    /* The file their graph was drawn from. */
    rows = graph.rows.map((r) => [r[2]!, Number(r[0]), Number(r[1])]),
    data = csv("plasma.csv", [["Volunteer", "Time (h)", "Plasma ibuprofen (mg/L)"], ...rows]);
  is("their graph is in the material, with how it was drawn", alone.graphs?.length === 1 && !!graph.theirs);

  const both = await readAll([REPORT, data]),
    table = (m: Material) => m.tables.find((t) => /plasma\.csv/.test(t.from.file))!.id,
    words = {
      finding: "Every volunteer had a peak within two hours.",
      proof: "Each volunteer's line over time",
      kind: "lines" as const,
      title: "Every volunteer had a peak within two hours",
      measure: "Plasma ibuprofen (mg/L)",
      oneIs: "volunteer",
      acrossName: "Time (h)",
    },
    over = (m: Material) => ({ table: table(m), y: "Plasma ibuprofen (mg/L)", x: "Time (h)", by: "Volunteer" });
  type Drawn = Extract<AskedAnswer, { g: unknown }>;
  async function road(m: Material, p: Parameters<typeof plan>[0]): Promise<{ asked: AskedAnswer; list: Candidate[] }> {
    const { paper } = paperOf(m),
      q = plan(p),
      asked = await askedGraph(paper.m, paper, q);
    return { asked, list: candidates(paper.m, paper, q, asked) };
  }
  const say = (letter: string, shows: "yes" | "partly" | "no", ...untrue: [string, string][]): EyeAnswer["pictures"][number] => ({
      letter,
      told: `What ${letter} tells.`,
      shows,
      untrue: untrue.map(([said, source]) => ({ said, source })),
    }),
    look = (list: readonly Candidate[], best: string, ...pictures: EyeAnswer["pictures"]) =>
      chosen(list, { pictures, best, why: "A right picture would show each line" }),
    letter = (c: ReturnType<typeof chosen>) => ("g" in c ? c.letter : "none"),
    cant = (c: ReturnType<typeof chosen>) => ("cant" in c ? c.cant : "");

  /* 1. The plan asks for lines, and theirs are lines: ours from the file, in their frame. */
  const same = await road(both, { ...words, file: over(both) }),
    A = same.list[0]!;
  is("ours is drawn", "g" in same.asked, "cant" in same.asked ? same.asked.cant : "");
  is("and keeps their shape at every size", A.keeps === true && !A.waits && offShape(graph, A.g).length === 0, ...offShape(graph, A.g));
  is("from the file and not from their picture", A.g.recipe.set?.theirs !== true && (same.asked as Drawn).other === undefined);
  is("its scales end where theirs do", JSON.stringify(A.g.recipe.set?.up) === JSON.stringify(graph.theirs!.up.ends));
  is(
    "the others wait",
    same.list.slice(1).every((c) => c.waits === true && !c.keeps),
    same.list.length,
  );

  /* 2. The plan asks for another picture of the same readings: theirs drawn again opens, and the plan's waits. */
  const dots = await road(both, { ...words, kind: "cloud", across: ["Time (h)", "Plasma ibuprofen (mg/L)"], file: over(both) }),
    first = dots.list[0];
  is("a picture comes", !!first, "cant" in dots.asked ? dots.asked.cant : "");
  if (first) {
    is("it keeps their shape", first.keeps === true && offShape(graph, first.g).length === 0, ...offShape(graph, first.g));
    is(
      "every other one waits, the plan's own among them",
      dots.list.slice(1).every((c) => c.waits === true) && dots.list.some((c) => c.waits && c.from === "asked"),
      dots.list.map((c) => c.from).join(),
    );
    is("under the same finding", fill(first.g.recipe.title, first.g.recipe).length > 0);

    /* 3. What was called best doesn't open a picture of another shape. */
    const all = (a: "yes" | "partly" | "no") => [say("A", a), ...dots.list.slice(1).map((c) => say(c.letter, "yes"))];
    is("another one called best: theirs opens", letter(look(dots.list, "B", ...all("yes"))) === "A");
    is("theirs shows a part of it: it still opens", letter(look(dots.list, "B", ...all("partly"))) === "A");
    const none = look(dots.list, "B", ...all("no"));
    is("theirs shows none of it: nothing opens", letter(none) === "none");
    is("and the next plan is told why", /only its shape may be shown/.test(cant(none)) && /What A tells/.test(cant(none)), cant(none));
    is(
      "an untrue title still stops it",
      letter(look(dots.list, "A", say("A", "yes", [fill(first.g.recipe.title, first.g.recipe), "it came at three hours"]))) === "none",
    );
    // The page can take a picture out of the list, for a name on it that isn't to be shown.
    is("with theirs taken out, no other shape opens", letter(look(dots.list.slice(1), "B", ...all("yes").slice(1))) === "none");
  }

  /* 4. Their graph has something we can't place, so it can't be drawn again: it stays, and nothing of ours opens in its stead. */
  const odd: Material = { ...both, graphs: [{ ...graph, theirs: { ...graph.theirs!, missing: ["a fitted line"] } }] },
    held = await road(odd, { ...words, kind: "cloud", across: ["Time (h)", "Plasma ibuprofen (mg/L)"], file: over(both) });
  is(
    "theirs stays as it is",
    "cant" in held.asked && /student's own graph of these numbers/.test(held.asked.cant),
    "cant" in held.asked ? held.asked.cant : "drawn",
  );
  is("and there is no picture of ours", held.list.length === 0, held.list.map((c) => c.from).join());

  /* 5. Other numbers than their graph has: ours opens as before, and the student hears that nothing was checked. */
  const other = await readAll([
      REPORT,
      csv("sleep.csv", [
        ["Volunteer", "Hours slept"],
        ["V1", 6.5],
        ["V2", 7.25],
        ["V3", 8],
        ["V4", 5.75],
        ["V5", 7],
        ["V6", 6],
      ]),
      file("notes.md", "V3 slept longest, 8 hours, and V4 the least, 5.75 hours."),
    ]),
    slept = await road(other, {
      kind: "dots",
      title: "V3 slept longest",
      measure: "Hours slept",
      oneIs: "volunteer",
      strong: ["V3"],
      file: { table: other.tables.find((t) => /sleep\.csv/.test(t.from.file))!.id, y: "Hours slept", by: "Volunteer" },
    });
  is(
    "a graph of other numbers is drawn as asked",
    "g" in slept.asked && !(slept.asked as Drawn).keeps && slept.list.length > 0,
    "cant" in slept.asked ? slept.asked.cant : "",
  );
  is(
    "nothing waits",
    slept.list.every((c) => !c.waits && !c.keeps),
  );
  is("and the student is told that none of theirs was checked", !!slept.list[0]?.told?.includes(UNMATCHED), slept.list[0]?.told);
  is("the best one opens", letter(look(slept.list, "A", ...slept.list.map((c) => say(c.letter, "yes")))) === "A");

  /* 6. No graph in the report: nothing changes, and nothing is said. */
  const plain = await readAll([data, file("report.md", WROTE)]),
    before = await road(plain, { ...words, file: over(plain) });
  is(
    "no graph of theirs, no word about one",
    !plain.graphs && "g" in before.asked && !(before.asked as Drawn).told && before.list.every((c) => !c.keeps && !c.waits),
  );
  is("a part of the finding isn't enough there", letter(look(before.list, "A", ...before.list.map((c) => say(c.letter, "partly")))) === "none");
});
