import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** What a scale is called, and the last figure of an average: a remark about the title is none of the scale's name, a share isn't a count, and shares are averaged before they're rounded. All made up. */
test("what a scale is called, and the last figure of an average", async () => {
  const doc = await wrote(
      "# Kites\n\nOf the kites we flew, 41 of 60 with a long tail stayed up, 33 of 50 with a short one and 12 of 48 with none. In a year the club's flying days rose from 11 to 19 at the hill and from 9 to 12 at the beach. The fitted gain is 5.2 days.\n",
    ),
    days = (measure: string) =>
      ask(doc, {
        kind: "pairs",
        title: "Flying days rose from 11 to 19 at the hill",
        measure,
        across: ["Last year", "This year"],
        rows: [
          ["Hill", "11", "19"],
          ["Beach", "9", "12"],
        ],
        oneIs: "place",
      });
  const remark = days("Flying days a year; the 5.2 in the title is the fitted gain");
  is(
    "a remark about the title is left off the scale",
    !!remark.g && /Flying days a year/.test(remark.words) && !/in the title/.test(remark.words),
    remark.cant || remark.words.slice(0, 200),
  );
  const more = days("Flying days a year, from the club's log; the number in the title is an estimate");
  is(
    "and what comes before it stays",
    !!more.g && /from the club.s log/.test(more.words) && !/an estimate/.test(more.words),
    more.cant || more.words.slice(0, 200),
  );
  const book = days("Days a book was open at the title page");
  is("a title that is measured stays", !!book.g && /title page/.test(book.words), book.cant || book.words.slice(0, 200));

  const share = (measure: string) =>
    ask(doc, {
      kind: "shares",
      title: "Kites with a long tail stayed up most, 41 of 60",
      measure,
      across: ["stayed up", "all flown"],
      rows: [
        ["Long tail", "41", "60"],
        ["Short tail", "33", "50"],
        ["No tail", "12", "48"],
      ],
      oneIs: "kite",
    });
  for (const m of [
    "Kites that stayed up, count, out of all flown",
    "Kites that stayed up, count",
    "Kites that stayed up (number)",
    "Kites that stayed up, number, by tail",
  ]) {
    const q = share(m);
    is(
      `a share isn't called a count: "${m}"`,
      !!q.g && /Kites that stayed up/.test(q.words) && !/\bcount\b|\bnumber\b/i.test(q.words),
      q.cant || q.words.slice(0, 220),
    );
  }
  const kept = share("Share of the count of kites that stayed up, %");
  is("a count that is part of the name stays", !!kept.g && /count of kites/.test(kept.words), kept.cant || kept.words.slice(0, 200));

  // 1.27 of 8.85, 1.49 of 7.86 and 0.78 of 6.61 are 14.35%, 18.96% and 11.80%: 15.04% on average. Rounded first they'd come to 15.07%.
  const rows = [
      ["1", "North", "a", "8.00", "2.00"],
      ["1", "North", "b", "8.00", "2.40"],
      ["1", "North", "c", "8.00", "1.60"],
      ["1", "South", "a", "7.00", "1.40"],
      ["1", "South", "b", "7.10", "1.60"],
      ["1", "South", "c", "6.90", "1.50"],
      ["2", "North", "a", "8.10", "1.10"],
      ["2", "North", "b", "7.90", "1.30"],
      ["2", "North", "c", "8.20", "1.20"],
      ["2", "South", "a", "8.85", "1.27"],
      ["2", "South", "b", "7.86", "1.49"],
      ["2", "South", "c", "6.61", "0.78"],
    ],
    bins = await withFile(
      "bins.csv",
      [["month", "site", "bin", "total_kg", "broken_kg"], ...rows],
      "# Bins\n\nBreakage is the weight of broken glass as a percentage of the total weight. Mean breakage at North was 20.0% and at South 18.2%. In month 1 it was 23.2% and in month 2 it was 15.0%.",
    ),
    own = (bins as any).tables[0].cols.find((c: any) => /worked out/.test(c.made ?? ""))?.name ?? "",
    line = ask(bins, {
      kind: "lines",
      title: "Breakage at South fell between the two months",
      measure: "Broken glass, % of the total weight, average of three bins",
      file: { table: "T1", y: [own], x: "month", by: "site", how: "average", rowIs: "bin" },
      acrossName: "Month",
      oneIs: "site",
      strong: ["South"],
    });
  is("the share the write-up speaks of is worked out for each bin", !!own, own);
  is(
    "an average of shares is rounded once, at the end",
    !!line.g && /15\.0%/.test(line.words) && !/15\.1%/.test(line.words),
    line.cant || line.words.slice(0, 400),
  );
});
