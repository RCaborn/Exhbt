import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { askedGraph, candidates, chosen, type EyePlan } from "../lib/graphs/eye";
import { twoTimes } from "../lib/graphs/luck-time";
import { isDistance } from "../lib/graphs/written";
import { is } from "./graphs";
import { ask, plan, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { paperOf } from "../lib/graphs/paper";
import { PLAN, asked, project } from "./fixtures/graphs/cases/r15-eye-kit";
import { type Checked } from "../components/graphs/draw";

/** What a student is told about a title, and which two groups are two times: each rule with its opposite. Every project here is made up. */
test("what a student is told about a title, and which two groups are two times", async () => {
  /* 1. Two groups that were watched for the same length of time aren't two times. */
  is("within a length of time, in the heading of a yes and a no", !twoTimes(["Mended within 2 weeks", "Not mended within 2 weeks"]));
  is("the same length of time in both", !twoTimes(["Boiled for 3 minutes, salted", "Boiled for 3 minutes, plain"]));
  is("within a length of time, in one of them", !twoTimes(["Repaid within six months", "Not repaid"]));
  is("after two lengths of time", twoTimes(["After 6 months", "After 12 months"]));
  is("weeks by their numbers", twoTimes(["Week 1", "Week 7"]));
  is("before and after the same length of time", twoTimes(["Before 6 months", "After 6 months"]));
  is("a before and an after", twoTimes(["Before", "After"]));
  is("two seasons", twoTimes(["Summer", "Winter"]));
  is("two kettles", !twoTimes(["Steel", "Glass"]));

  /* What is a distance and what is a reading. */
  const distance = (s: string, n: string, of = {}): boolean => isDistance(s, { at: s.indexOf(n), end: s.indexOf(n) + n.length }, of);
  for (const [s, n, of] of [
    ["The new pan was 20.5 dB quieter", "20.5", {}],
    ["Posters cut it 6.1 percentage points more", "6.1", { unit: "%" }],
    ["A 12-point gap opened", "12", {}],
    ["Marks rose 12.5 points", "12.5", { unit: "points" }],
    ["Girls led with 8 points", "8", { unit: "%" }],
    ["Burials ran at 2.7 times the average", "2.7", {}],
    ["The filter dropped about 3 dB", "3", { unit: "dB" }],
  ] as const)
    is(`a distance: ${s}`, distance(s, n, of));
  for (const [s, n, of] of [
    ["Marks rose to 62.5 points", "62.5", { unit: "points" }],
    ["The class averaged 62.5 points", "62.5", { unit: "points" }],
    ["The walkers lost 2.5 kg", "2.5", { unit: "kg", measure: "Weight lost, kg" }],
    ["Pots took 159.3 seconds, tins less", "159.3", { unit: "s" }],
  ] as const)
    is(`a reading: ${s}`, !distance(s, n, of));

  /* 2. A title's number that the file all but gives is put right, whatever its unit is called, and the student is told. */
  const titleOf = (g?: Checked): string => (g ? fill(g.recipe.title, g.recipe) : "");
  const pots = (unit: string): string[][] => [
    ["Pot", `Pouring time (${unit})`],
    ...[
      ["Clay", 158.1],
      ["Clay", 159.5],
      ["Clay", 158.8],
      ["Tin", 121.2],
      ["Tin", 119.9],
      ["Tin", 120.4],
    ].map((r) => r.map(String)),
  ];
  const pour = async (unit: string, said: string, title = `Clay pots took ${said}, tin ones 120.5`) => {
    const m = await withFile(
      "pots.csv",
      pots(unit),
      `# Pots\n\nI timed how long each pot took to pour. The clay pots took ${said} on average and the tin ones 120.5.\n`,
    );
    return ask(m, {
      kind: "dots",
      measure: `Pouring time, ${unit}`,
      file: { table: "pots.csv", y: [`Pouring time (${unit})`], by: "Pot", how: "average" },
      title,
      finding: `The clay pots took ${said} on average and the tin ones 120.5.`,
    });
  };
  for (const [unit, said] of [
    ["s", "159.3 seconds"],
    ["seconds", "159.3 seconds"],
    ["seconds", "159.3 s"],
    ["min", "159.3 minutes"],
    ["points", "159.3 points"],
    ["marks", "159.3"],
  ] as const) {
    const r = await pour(unit, said);
    is(`${said} over a scale in ${unit} is put right`, !!r.g && /158\.8/.test(titleOf(r.g)), r.cant, titleOf(r.g));
  }
  {
    const r = await pour("s", "159.3 cm");
    is("another unit isn't", !!r.g && !/158\.8/.test(titleOf(r.g)), r.cant, titleOf(r.g));
    const far = await pour("points", "159.3 points", "Clay pots rose 159.3 points over tin ones");
    is("how far something rose isn't a reading", !!far.g && !/158\.8/.test(titleOf(far.g)), far.cant, titleOf(far.g));
  }

  /* 3. What is said of the title goes with whichever picture opens, and each line says what it is about. */
  {
    const paper = await project(),
      line = "Your write-up says 18.2 cm. Your file gives 18.0 cm, so the title says that. Check which is right.",
      own = "Your graph starts at 5 cm and ours at 0.",
      list = candidates(paper.m, paper, PLAN, { g: asked(), titled: [line], told: [line, own] });
    is("there are two pictures to choose from", list.length === 2, list.map((c) => c.from).join());
    is(
      "the student is told about the title under each of them",
      list.every((c) => c.tells?.some((t) => t.about === "title" && t.says === line)),
      JSON.stringify(list.map((c) => c.tells)),
    );
    is(
      "and about their own graph under the one that is held against it",
      list.map((c) => c.tells?.some((t) => t.says === own)).join() === "true,false",
      JSON.stringify(list.map((c) => c.tells)),
    );
    is(
      "the one line for the page is the same, joined",
      list.every((c) => c.told === c.tells?.map((t) => t.says).join(" ")),
    );
    const last = list.at(-1)!,
      pick = chosen(list, {
        pictures: list.map((c) => ({ letter: c.letter, told: "", shows: c === last ? "yes" : "no", untrue: [] })),
        best: last.letter,
        why: "",
      } as unknown as Parameters<typeof chosen>[1]);
    is(
      "and it goes with the one that is chosen",
      "g" in pick && pick.letter === last.letter && pick.told === line && pick.tells?.length === 1,
      JSON.stringify(pick).slice(0, 300),
    );
  }
  {
    const m = await withFile(
        "pots.csv",
        pots("s"),
        "# Pots\n\nI timed how long each pot took to pour. The clay pots took 159.3 seconds on average and the tin ones 120.5.\n",
      ),
      p = plan({
        kind: "dots",
        measure: "Pouring time, s",
        file: { table: "pots.csv", y: ["Pouring time (s)"], by: "Pot", how: "average" },
        title: "Clay pots took 159.3 seconds, tin ones 120.5",
        finding: "The clay pots took 159.3 seconds on average and the tin ones 120.5.",
      }) as unknown as EyePlan,
      a = await askedGraph(m, paperOf(m, { marks: true }).paper, p);
    is(
      "a title put right by the file says so of the title",
      "g" in a && a.titled?.length === 1 && /159\.3/.test(a.titled[0]!) && a.told?.join() === a.titled.join(),
      JSON.stringify(a).slice(0, 300),
    );
  }

  /* 4. A number of the title that is in the write-up and not on the graph, in the graph's own unit: the student is asked. */
  const kites = async (
    title: string,
    text: string,
    rows: [string, ...string[]][] = [
      ["Paper", "15.7"],
      ["Silk", "12.3"],
    ],
  ) => {
    const m = await wrote(text),
      p = plan({ kind: "dots", measure: "Time in the air, s", rows, title, finding: title }) as unknown as EyePlan,
      paper = paperOf(m, { marks: true }).paper,
      a = await askedGraph(m, paper, p);
    return "cant" in a
      ? { cant: a.cant, tells: [] as string[] }
      : { cant: "", tells: candidates(m, paper, p, a)[0]!.tells?.map((t) => `${t.about}: ${t.says}`) ?? [] };
  };
  const TEXT =
    "# Kites\n\nPaper kites stayed up for 15.7 s and silk ones for 12.3 s. In the first week a paper kite stayed up for 25.1 s. I flew 14 kites in 2025, and one line broke at 80 N.\n";
  {
    const other = await kites("Paper kites stayed up 25.1 s, silk ones 12.3 s", TEXT),
      own = await kites("Paper kites stayed up 15.7 s, silk ones 12.3 s", TEXT),
      short = await kites("Paper kites stayed up 16 s, silk ones 12 s", TEXT),
      count = await kites("Of 14 kites, paper ones stayed up longest", TEXT),
      more = await kites("Paper kites stayed up 3.4 s longer than silk ones", TEXT.replace("I flew", "Paper kites won by 3.4 s on average. I flew")),
      times = await kites("Paper kites stayed up 1.3 times as long", TEXT.replace("I flew", "That is 1.3 times as long. I flew"));
    is(
      "a number of the write-up that the graph doesn't show is asked about",
      other.tells.join() ===
        "title: The title says 25.1 s. That is in your write-up, and this graph doesn\u2019t show it. Check that the two go together.",
      other.cant,
      other.tells.join(),
    );
    is("the graph's own numbers aren't", !own.tells.length, own.cant, own.tells.join());
    is("nor are they when they are said shorter", !short.tells.length, short.cant, short.tells.join());
    is("nor is a count, which is no time in the air", !count.tells.length, count.cant, count.tells.join());
    is("nor is how much longer one was", !more.tells.length && !more.cant, more.cant, more.tells.join());
    is("nor is how many times the other", !times.tells.length && !times.cant, times.cant, times.tells.join());
  }
});
