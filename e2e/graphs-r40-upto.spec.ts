import { test } from "@playwright/test";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** Round 40, "up to": it speaks of the largest single reading, and an average is none. Every project here is made up. */
test("Round 40, 'up to'", async () => {
  const file = (o: Partial<Record<string, unknown>>) =>
      ({
        table: "T1",
        y: ["cm"],
        over: "",
        times: "",
        x: "",
        by: "feed",
        how: "average",
        values: [],
        step: "",
        called: [],
        leaveOut: [],
        rowIs: "",
        ...o,
      }) as never,
    rows = [
      ["feed", "cm"],
      ...[4.1, 6.3, 5.2, 4.8].map((v) => ["Fish meal", v]),
      ...[2.2, 3.1, 2.5, 2.6].map((v) => ["Pellets", v]),
      ...[1.4, 1.1, 1.9, 1.6].map((v) => ["Bread", v]),
    ],
    m = await withFile("carp.csv", rows, "I fed twelve young carp on three feeds for six weeks and measured how much each of them grew."),
    p = { kind: "dots" as const, measure: "Average growth, cm", file: file({}) },
    drawn = (o: ReturnType<typeof ask>) => (o.g?.recipe.title ?? "").replace(/\{[FS]\d\}/g, "#");

  const over = ask(m, { ...p, title: "Carp grew up to 5.1 cm in six weeks" });
  is(
    "up to an average is refused with the largest reading",
    /"up to 5\.1 cm", and that is an average: single readings go to 6\.3 cm/.test(over.cant),
    over.cant || drawn(over),
  );
  const whose = ask(m, { ...p, title: "Carp on fish meal grew up to 5.1 cm in six weeks" });
  is(
    "where the title names whose average it is the word goes",
    drawn(whose) === "Carp on fish meal grew an average of # in six weeks",
    whose.cant || drawn(whose),
  );
  const said = await withFile(
      "carp.csv",
      rows,
      "I fed twelve young carp on three feeds for six weeks and measured how much each of them grew. The best of them grew 6.3 cm.",
    ),
    told = ask(said, { ...p, title: "Carp grew up to 5.1 cm in six weeks" });
  is(
    "the reason offers the largest reading where the write-up has it",
    /Say 6\.3 cm, or say whose average 5\.1 cm is/.test(told.cant) && !/Say 6\.3/.test(over.cant),
    told.cant,
  );
  const most = ask(said, { ...p, title: "Carp grew up to 6.3 cm in six weeks" });
  is("up to the largest reading stands", /^Carp grew up to (?:#|6\.3 cm) in six weeks$/.test(drawn(most)), most.cant || drawn(most));
  const least = ask(m, { ...p, title: "Carp grew at least 1.5 cm in six weeks" });
  is("at least an average is refused with the smallest", /single readings go to 1\.1 cm/.test(least.cant), least.cant || drawn(least));
  const mean = ask(m, { ...p, title: "Carp grew up to 5.1 cm on average in six weeks" });
  is("a title that says it is an average stands", /up to # on average/.test(drawn(mean)), mean.cant || drawn(mean));
  const went = ask(m, { ...p, title: "Average growth went up to 5.1 cm on fish meal" }),
    rose = ask(m, { ...p, title: "Growth went up to 5.1 cm on fish meal" });
  is("went up to 5.1 only says where it got to", /went up to #/.test(drawn(went)) && /went up to #/.test(drawn(rose)), rose.cant || drawn(rose));

  /* Each number once, so that the largest is the largest. */
  {
    const one = ask(
      await withFile(
        "wells.csv",
        [
          ["well", "drop"],
          ["Church", 4.2],
          ["Mill", 2.9],
          ["Farm", 1.3],
        ],
        "I measured how far the water fell in three wells over one dry summer.",
      ),
      {
        kind: "dots",
        title: "Wells fell by up to 4.2 m in a dry summer",
        measure: "Fall in the water, m",
        file: file({ y: ["drop"], by: "well", how: "each" }),
      },
    );
    is("up to the largest of single numbers stands", /up to #/.test(drawn(one)), one.cant || drawn(one));
  }

  /* Numbers copied from a write-up that gives the largest single one in a sentence. */
  {
    const said = (more: string) =>
        wrote(
          `I compared a cheap scale with the school's own. It read low: -0.2 g with the small weight, -1.4 g with the middle one and -0.9 g with the large one.${more}`,
        ),
      q = {
        kind: "dots" as const,
        title: "The cheap scale read up to 1.4 g low",
        measure: "Cheap scale minus school scale, g",
        rows: [
          ["Small weight", "-0.2"],
          ["Middle weight", "-1.4"],
          ["Large weight", "-0.9"],
        ] as [string, ...string[]][],
      },
      far = ask(await said(" The largest single difference was -2.7 g."), q),
      near = ask(await said(" The scale cost £9, and the largest weight was 200 g."), q);
    is("a larger single reading in the write-up refuses it", /single readings go to 2\.7 g/.test(far.cant), far.cant || drawn(far));
    is("a sentence about something else doesn't", /up to #/.test(drawn(near)), near.cant || drawn(near));
  }
});
