import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { is } from "./graphs";
import { ask, type Out, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

test("r42-left-notes", async () => {
  /** A note about a reading that isn't in the picture points at no reading that is. Every project here is made up. */

  /** What is written in the drawing, and what stands under it. */
  const inside = (q: Out, w = 720): string =>
      q.g
        ? [...layout(q.g, w, { id: "q" }).svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)]
            .map((m) => m[1]!)
            .join(" ")
            .replace(/<[^>]+>/g, "")
            .replace(/[\s\u00a0]+/g, " ")
        : q.cant,
    days = [2, 4, 6, 8],
    beds = [
      ["A", 1, [3.1, 5.2, 7.4, 9.1]],
      ["B", 2, [2.9, 5.0, 7.0, 8.7]],
      ["C", 3, [3.3, 5.6, 7.7, 9.6]],
    ] as const,
    rows = (peat: (string | number)[]) => [
      ["day", "tray", "compost", "height_cm"],
      ...days.flatMap((d, i) => beds.flatMap(([tray, k, v]) => [[d, tray, "Peat", k === 2 && d === 6 ? peat[0]! : v[i]!] as (string | number)[]])),
      ...days.flatMap((d, i) => beds.map(([tray, , v]) => [d, tray, "Coir", Math.round(v[i]! * 7) / 10] as (string | number)[])),
    ],
    text = "Three trays of cress in each compost, measured every second day. Cress in peat reached 9.1 cm by day 8.",
    plan = (note: { text: string; on: string; at: string }) => ({
      kind: "lines" as const,
      title: "Cress in peat grew taller than in coir",
      measure: "Average height, cm",
      acrossName: "Day",
      strong: ["Peat"],
      file: { table: "T1", y: "height_cm", x: "day", by: "compost", how: "average" as const },
      note,
    }),
    spilt = await withFile("cress.csv", rows([""]), text),
    whole = await withFile("cress.csv", rows([2.2]), text);
  for (const said of ["Tray dropped, reading left out", "Seedlings spilt on day 6", "One tray failed, so an average of two"]) {
    const q = ask(spilt, plan({ text: said, on: "Peat", at: "6" }));
    is(`"${said}" isn't joined to the average of those that were kept`, !!q.g && !inside(q).includes(said.split(" ")[1]!), inside(q));
    is(
      "and is said under the picture, with the line and the place",
      q.words.includes(`${said} (${said.includes("6") ? "Peat" : "Peat, 6"})`),
      q.words.slice(0, 700),
    );
  }
  {
    const q = ask(whole, plan({ text: "One low tray, left in", on: "Peat", at: "6" }));
    is("a reading that was left in has its pointer", /One low tray, ?left in/.test(inside(q)), inside(q));
  }
  {
    const q = ask(whole, plan({ text: "Tray dropped but regrew", on: "Peat", at: "6" }));
    is("what happened at a place where nothing is lost has its pointer too", /Tray dropped/.test(inside(q)), inside(q));
  }
  {
    // Each reading is a dot of its own here, and this one was kept out of a sum the picture doesn't draw.
    const m = await withFile(
        "cress.csv",
        [["day", "peat"], ...days.map((d, i) => [d, beds[0][2][i]!])],
        "One tray of cress in peat. The average leaves out day 2.",
      ),
      q = ask(m, {
        kind: "lines",
        title: "Cress in peat reached 9.1 cm",
        measure: "Height, cm",
        acrossName: "Day",
        file: { table: "T1", y: "peat", x: "day", how: "each", called: [{ value: "peat", name: "Peat" }] },
        note: { text: "Left out of the average", on: "Peat", at: "2" },
      });
    is("a reading that is here, and only left out of an average, has its pointer", /Left out/.test(inside(q)), inside(q));
  }
  {
    // One reading a year, and none for two years: the pointer ends in the gap, clear of the limit and of the other line.
    const years = Array.from({ length: 16 }, (_, i) => 1900 + i),
      m = await withFile(
        "ferry.csv",
        [
          ["year", "crossings", "cancelled", "remarks"],
          ...years.map(
            (y, i) =>
              [
                y,
                i === 7 || i === 8 ? "" : i === 13 ? 90 : 40 + ((i * 7) % 11),
                i === 7 || i === 8 ? "" : 4 + ((i * 5) % 9),
                i === 7 || i === 8 ? "page missing" : "",
              ] as (string | number)[],
          ),
        ],
        "Crossings and cancelled crossings from the harbour book. The pages for 1907 and 1908 are missing. In a calm July 1913 there were 90. The usual number was 45 crossings.",
      ),
      q = ask(m, {
        kind: "lines",
        title: "The ferry crossed 90 times in July 1913",
        measure: "Crossings in July, count",
        acrossName: "Year",
        strong: ["Crossings"],
        file: {
          table: "T1",
          y: ["crossings", "cancelled"],
          x: "year",
          how: "each",
          called: [
            { value: "crossings", name: "Crossings" },
            { value: "cancelled", name: "Cancelled" },
          ],
        },
        limit: { low: "45", high: "", name: "Usual number", on: "values" },
        note: { text: "Pages missing", on: "Crossings", at: "1907" },
      });
    for (const w of [720, 340]) {
      const svg = q.g ? layout(q.g, w, { id: "q" }).svg : "",
        leads = [...svg.matchAll(/<path class="gx-l gx-lead" d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)"/g)].map((l) => l.slice(1).map(Number)),
        limit = /<path class="gx-l gx-guide[^"]*" d="M[\d.]+ ([\d.]+)H/.exec(svg);
      is(`a gap keeps its words beside it at ${w}`, inside(q, w).includes("Pages missing"), inside(q, w) || q.cant);
      is(
        "and no pointer runs through the limit but the limit's own",
        !!limit && leads.length > 0 && leads.every((l) => (l[1]! - Number(limit[1])) * (l[3]! - Number(limit[1])) > 0 || Math.abs(l[1]! - l[3]!) < 1),
        `${limit?.[1]} ${JSON.stringify(leads)}`,
      );
    }
  }
  {
    // The damp wasn't read, and the wind was: the words are about a wind speed that is here.
    const winds = [3, 5, 8, 6, 4, 7, 5],
      m = await withFile(
        "mast.csv",
        [["day", "wind"], ...winds.map((v, i) => [i + 1, v])],
        "A mast on the roof for seven days. The damp was not read on day 4.",
      ),
      draw = (text: string) =>
        ask(m, {
          kind: "lines",
          title: "Wind on the roof reached 8 m/s",
          measure: "Wind speed, m/s",
          acrossName: "Day",
          file: { table: "T1", y: "wind", x: "day", how: "each" },
          note: { text, on: "", at: "4" },
        });
    is(
      "another thing that is missing has its pointer at the reading it is about",
      /Damp not/.test(inside(draw("Damp not read"))),
      inside(draw("Damp not read")),
    );
    is("a reading that is missing hasn't", !/Reading/.test(inside(draw("Reading missing"))), inside(draw("Reading missing")));
  }
  {
    // Things are removed, missed and lost in the world too, and then the note is about the very mark it points at.
    const m = await withFile(
        "salmon.csv",
        [["year", "salmon"], ...[3, 4, 3, 5, 9, 14, 18, 21].map((v, i) => [2015 + i, v])],
        "I counted salmon every autumn. The weir was removed in 2019. Salmon rose from 3 in 2015 to 21 in 2022.",
      ),
      draw = (text: string) =>
        ask(m, {
          kind: "lines",
          title: "Salmon rose from 3 to 21",
          measure: "Salmon counted",
          acrossName: "Year",
          file: { table: "T1", y: "salmon", x: "year", how: "each" },
          note: { text, on: "", at: "2019" },
        });
    for (const text of [
      "Weir removed",
      "Removed the weir",
      "Old nets discarded",
      "Fish ladder not used before",
      "No answer from the council",
      "Main counter missed a visit",
    ])
      is(`"${text}" keeps its pointer`, inside(draw(text)).includes(text.split(" ")[0]!), draw(text).words + draw(text).cant);
    for (const text of ["Outlier removed", "Salmon missed at dusk", "Some readings discarded", "Removed one odd value", "Missing"])
      is(
        `"${text}" has none`,
        draw(text).words.includes(text) && !inside(draw(text)).includes(text.split(" ").at(-1)!),
        draw(text).words + draw(text).cant,
      );
  }
});
