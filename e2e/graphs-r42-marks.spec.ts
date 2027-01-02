import { test } from "@playwright/test";
import { candidates } from "../lib/graphs/eye";
import { figure } from "../components/graphs/draw/figure";
import { readAll } from "../lib/graphs/read-all";
import { paperOf } from "../lib/graphs/paper";
import { askedOf } from "../lib/graphs/asked";
import { file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { ask, plan, type Out, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r42-marks", async () => {
  /** What stands behind a mark, what one is called, and averages of numbers that were rounded first. Every project here is made up. */
  const view = (q: Out): string => q.words.split("How the data was read")[0]!.replace(/\s+/g, " ");

  /* ---------------- a list with one number in it ---------------- */
  const runs = (last: unknown) =>
      readAll([
        file(
          "sort.json",
          JSON.stringify([
            ...[100, 200, 400, 800].map((n, i) => ({ way: "bubble", items: n, ms: [4, 5, 6].map((k) => k * 4 ** i) })),
            { way: "bubble", items: 1600, ms: last },
            ...[100, 200, 400, 800, 1600].map((n, i) => ({ way: "merge", items: n, ms: [2, 3, 4].map((k) => k * 2 ** i) })),
          ]),
        ),
        file(
          "report.md",
          "I timed two ways of sorting a list. Bubble sort slowed far more than merge sort as the list grew. I ran the longest list once.",
        ),
      ]),
    sorts = {
      kind: "lines" as const,
      title: "Bubble sort slowed far more than merge sort",
      measure: "Median time, ms",
      acrossName: "Items in the list",
      file: { table: "T1", y: "ms", x: "items", by: "way", how: "median" as const, rowIs: "list length" },
    };
  {
    const one = ask(await runs([1300]), sorts);
    is("a list with one number in it is a reading", one.v.includes(1300), one.cant || one.v.join());
    is("rows out of such lists aren't what the plan calls a record", !/list lengths/.test(view(one)), view(one));
    const none = ask(await runs([]), sorts);
    is("and an empty list is none", !none.v.includes(1300) && !none.v.includes(0), none.cant || none.v.join());
  }

  {
    // A list of words beside the readings is nobody's name.
    const m = await readAll([
        file(
          "rooms.json",
          JSON.stringify([
            { city: "Leeds", tags: ["north"], temps: [11.2, 12.4, 13.1] },
            { city: "Hull", tags: ["east"], temps: [10.9] },
            { city: "Bath", tags: ["west"], temps: [13.8, 14.2] },
          ]),
        ),
        file("report.md", "I logged rooms in three cities, and Hull gave one reading. Bath was warmest."),
      ]),
      q = ask(m, {
        title: "Bath was warmest",
        measure: "Average temperature",
        file: { table: "T1", y: "temps", by: "city", how: "average", rowIs: "reading" },
      });
    is("a city keeps its own name beside a list of words", /Leeds/.test(view(q)) && !/north/.test(view(q)), view(q) || q.cant);
  }

  /* ---------------- the word for a mark ---------------- */
  {
    const claims: (string | number)[][] = [
        ["claim", "group", "days"],
        ...Array.from({ length: 24 }, (_, i) => [`C${i + 1}`, i % 2 ? "With a surveyor" : "Without", 10 + ((i * 7) % 13) + (i % 2 ? 5 : 0)]),
      ],
      say = async (rowIs: string, text: string) =>
        ask(await withFile("claims.csv", claims, text), {
          title: "Claims with a surveyor took longer",
          measure: "Days to settle",
          file: { table: "T1", y: "days", by: "group", how: "median", rowIs },
        }),
      text = "I read 24 cases about flood damage. Those with a surveyor took longer to settle.";
    is(
      "a case is a case, and nobody's patient",
      /the 12 cases behind each median/.test(view(await say("case", text))),
      view(await say("case", text)),
    );
    is("a word that nothing bears out isn't said", !/dossiers/.test(view(await say("dossier", text))), view(await say("dossier", text)));
  }

  /* ---------------- averages of numbers that were rounded first ---------------- */
  {
    // Six weeks whose rounded extras average 19.83, where the write-up worked with what they were before that.
    const early = [5.5, 33.5, 19.5, 13.5, 16.5, 30.5],
      late = [2.5, 3.5, -1.5, 6.5, 4.5, 1.5, 3.5, 2.5],
      weeks = async (said: string) =>
        ask(
          await withFile(
            "calls.csv",
            [["week", "extra calls"], ...[...early, ...late].map((v, i) => [i, v])],
            `Extra calls came after the leaflet. In weeks 0 to 5 they averaged ${said} a week, and in weeks 6 to 13 they averaged 2.9.`,
          ),
          {
            kind: "lines",
            title: "Extra calls averaged 20 a week for six weeks, then 2.9",
            finding: `Extra calls averaged ${said} a week in weeks 0 to 5 and 2.9 in weeks 6 to 13.`,
            measure: "Extra calls a week",
            acrossName: "Week",
            file: { table: "T1", y: "extra calls", x: "week", how: "each", rowIs: "week" },
          },
        ),
      off = view(await weeks("19.9")),
      right = view(await weeks("19.8"));
    is(
      "where the write-up's average and the file's differ by the rounding, both agree on 20",
      /\b20 on average/.test(off) && !/19\.8/.test(off),
      off,
    );
    is("where they are the same it is printed in full", /19\.8 on average/.test(right), right);
  }

  /* ---------------- a percentage among counts ---------------- */
  {
    const kinds = [
        ["Late van", 31],
        ["Wrong size", 19],
        ["Torn bag", 12],
        ["No label", 9],
        ["Short order", 6],
        ["Wet box", 4],
      ] as const,
      all = kinds.reduce((a, [, n]) => a + n, 0),
      m = await withFile(
        "faults.csv",
        [["order", "fault"], ...kinds.flatMap(([k, n]) => Array.from({ length: n }, (_, i) => [`${k.slice(0, 2)}${i}`, k]))],
        `I logged ${all} faulty orders. The most common fault was a late van, with 31 orders (38%).`,
      ),
      { paper } = paperOf(m),
      p = plan({
        kind: "whole",
        title: "A late van caused 38% of the faulty orders",
        measure: "Faulty orders by fault, count",
        oneIs: "fault",
        file: { table: "T1", by: "fault", how: "count", rowIs: "order" },
      }),
      g = candidates(paper.m, paper, p, askedOf(paper.m, paper, p)).find((c) => c.g.recipe.form === "ranked")?.g,
      on = g ? [...figure(g, [720], { id: "q" }).html.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((x) => x[1]!.replace(/<[^>]+>/g, "")) : [];
    is(
      "every row has its count, and the share of the title's row stands beside its own",
      ["31", "(38%)", "19", "12"].every((t) => on.includes(t)) && !on.includes("38%"),
      on.join(" | "),
    );
  }
  void wrote;
});
