import { test } from "@playwright/test";
import { bookOf, codesSaid } from "../lib/graphs/book";
import { readAll } from "../lib/graphs/read-all";
import { book, file } from "./fixtures/graphs/cases/book";
import { material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** Rows left out by a rule the write-up gives, and the words a codebook has for a column's codes. All of these projects are made up. */
test("rows left out by a rule the write-up gives, and the words a codebook has for a column's codes", async () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const left = (m: Awaited<ReturnType<typeof material>>) => m.tables[0]!.keep.reduce((a, b) => a + b, 0),
    note = (m: Awaited<ReturnType<typeof material>>) => m.tables[0]!.notes.find((n) => /left out, as the write-up says/.test(n)) ?? "";

  // 1. Wrong answers and times nobody could have had, in a listening task.
  const clicks = Array.from({ length: 200 }, (_, i) => [
    `L${(i % 10) + 1}`,
    i % 2 ? "high tone" : "low tone",
    i % 40 === 3 ? 90 : i % 67 === 5 ? 4100 : 400 + Math.round(rnd() * 500),
    i % 20 === 7 ? 0 : 1,
  ]);
  const gone1 = clicks.filter((r) => r[3] === 0).length,
    gone2 = clicks.filter((r) => r[3] === 1 && ((r[2] as number) < 150 || (r[2] as number) > 2500)).length;
  {
    const m = await material(
      "tones.csv",
      [["Listener", "Tone", "Press time (ms)", "Correct"], ...clicks],
      `# Hearing a tone\n\nTen listeners did 200 goes. I took out ${gone1} wrong answers and a further ${gone2} presses outside 150 to 2,500 ms.\n`,
    );
    is("tones: wrong answers and times out of range are left out", left(m) === 200 - gone1 - gone2, `${left(m)}`);
    is(
      "tones: the line says how many by each rule",
      note(m).includes(`${gone1} with a wrong answer`) && note(m).includes(`${gone2} outside 150 to 2,500 ms`),
      note(m),
    );
    is(
      "tones: nobody is named among them",
      m.tables[0]!.left.every((q) => !/L\d/.test(q.name)),
      JSON.stringify(m.tables[0]!.left[0]),
    );
  }
  // 2. Seconds in the write-up, milliseconds in the file, and a rule with one end.
  {
    const m = await material(
      "tones.csv",
      [["Listener", "Tone", "Press time (ms)", "Correct"], ...clicks],
      `# Hearing a tone\n\nTen listeners did 200 goes. Presses slower than 2.5 s were excluded, which left ${clicks.filter((r) => (r[2] as number) <= 2500).length} goes.\n`,
    );
    is("seconds: 2.5 s is 2,500 ms in the file", left(m) === clicks.filter((r) => (r[2] as number) <= 2500).length, `${left(m)}`);
  }
  // 3. A check question and an unfinished form.
  const forms = Array.from({ length: 60 }, (_, i) => [
    i + 1,
    i % 15 === 4 ? "No" : "Yes",
    i % 12 === 5 ? "Fail" : "Pass",
    i % 2 ? "Poster" : "Leaflet",
    3 + Math.floor(rnd() * 5),
  ]);
  const good = forms.filter((r) => r[1] === "Yes" && r[2] === "Pass").length;
  {
    const m = await material(
      "allotment.csv",
      [["Respondent", "Finished", "Attention check", "Shown", "Would join (1 to 7)"], ...forms],
      `# Joining an allotment\n\nSixty people opened the form. I left out anyone who didn't finish and anyone who failed the attention check, so ${good} were counted.\n`,
    );
    is("allotment: the unfinished and the ones who failed the check are left out", left(m) === good, `${left(m)} for ${good}`);
  }
  // 4. Practice goes marked in the file.
  const typing = Array.from({ length: 80 }, (_, i) => [`T${(i % 8) + 1}`, i < 16 ? "Practice" : "Main", 40 + Math.round(rnd() * 30)]);
  {
    const m = await material(
      "typing.csv",
      [["Typist", "Phase", "Words a minute"], ...typing],
      "# Typing\n\nThe practice goes were dropped, leaving 64 goes from eight typists.\n",
    );
    is("typing: practice goes are left out", left(m) === 64, `${left(m)}`);
  }
  // 5. A passed check by its code, from a codebook sheet.
  const coded = Array.from({ length: 50 }, (_, i) => [`Q${100 + i}`, i % 10 === 6 ? 1 : 4, (i % 2) + 1, 2 + (i % 5)]),
    bookRows = [
      ["Variable", "Meaning", "Codes"],
      ["Chk", "Pick the fourth answer", "4 = passed; anything else = failed"],
      ["Label", "Label on the jar", "1 = plain; 2 = green"],
    ];
  {
    const m = await readAll([
      await book("jam.xlsx", [
        { name: "Answers", rows: [["RespondentID", "Chk", "Label", "Liking"], ...coded] },
        { name: "Codes", rows: bookRows },
      ]),
      file("report.md", "# Jam labels\n\nFifty people answered. Those who failed the attention check were removed, leaving 45.\n"),
    ]);
    const t = m.tables.find((q) => q.cols.some((c) => c.name === "Chk"))!;
    is("jam: the codebook says which code passed", t.keep.reduce((a, b) => a + b, 0) === 45, `${t.keep.reduce((a, b) => a + b, 0)}`);
    is(
      "jam: a code's word comes from its own column",
      bookOf(t).get("Label")?.to.get("2") === "green" && !bookOf(t).get("Chk")?.to.has("2"),
      JSON.stringify([...bookOf(t)].map(([k, v]) => [k, [...v.to]])),
    );
  }
  is(
    "codes: read out of one line",
    JSON.stringify([...codesSaid("1 = plain jar; 2 = jar with a ribbon").to]) ===
      JSON.stringify([
        ["1", "plain jar"],
        ["2", "jar with a ribbon"],
      ]),
  );

  /* Near misses: the file stays as it came. */
  for (const [name, said] of [
    ["the count isn't one the rule gives", `I took out wrong answers, which left 123 goes.`],
    ["nothing was taken out", `Of the 200 goes ${gone1} were wrong answers, and I kept them all in the times.`],
    ["a wish for next time", `Next time I would score ${gone1} wrong answers by hand. There were 200 goes.`],
    ["error bars are no errors", `The error bars show one standard error over 200 goes. I dropped nothing.`],
    ["no numbers to hold it to", `Some wrong answers were removed.`],
  ] as const) {
    const m = await material(
      "tones.csv",
      [["Listener", "Tone", "Press time (ms)", "Correct"], ...clicks],
      `# Hearing a tone\n\nTen listeners did it. ${said}\n`,
    );
    is(`near miss: ${name}`, left(m) === 200 && !note(m), `${left(m)} ${note(m)}`);
  }
  {
    const m = await material(
      "allotment.csv",
      [
        ["Respondent", "Finished", "Checked by", "Shown", "Would join (1 to 7)"],
        ...forms.map((r, i) => [r[0]!, "Yes", i % 3 ? "Morning team" : "Evening team", r[3]!, r[4]!]),
      ],
      "# Joining an allotment\n\nSixty people opened the form and all finished. The evening team checked 20 forms again. Nobody failed the check, so 60 were counted.\n",
    );
    is("near miss: who checked the forms is no check that was failed", left(m) === 60, `${left(m)}`);
  }
});
