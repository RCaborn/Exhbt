import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { spanOf } from "../components/graphs/draw/asked/lines";
import { endGroups, together } from "../components/graphs/draw/asked/line-ends";
import { toldOf } from "../components/graphs/draw/asked/pointed";
import { wrap } from "../components/graphs/draw/text";
import { read } from "../lib/graphs/forms/all";
import { is } from "./graphs";
import { ask, besideWhich, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40, lines as they are drawn: lines that end together have one name, no pointer runs across the plot, a line that ends on another's mark is named beside its own
 * stretch, and the lowest and the highest that go with an average are bars behind it. Every project here is made up.
 */
test("round 40, lines as they are drawn", async () => {
  type Got = ReturnType<typeof ask>;
  const svgOf = (r: Got, w: number): string => (r.g ? layout(r.g, w, { id: "t" }).svg : ""),
    texts = (r: Got, w: number): string[] =>
      [...svgOf(r, w).matchAll(/<text[^>]*>(.*?)<\/text>/g)].map((m) =>
        m[1]!
          .replace(/<[^>]+>/g, "")
          .replace(/\u00a0/g, " ")
          .trim(),
      ),
    /** The longest pointer from left to right. */
    longest = (r: Got, w: number): number =>
      Math.max(
        0,
        ...[...svgOf(r, w).matchAll(/<path class="[^"]*gx-lead[^"]*"[^>]* d="([^"]*)"/g)].map((m) => {
          const from = Number(/M(-?[\d.]+)/.exec(m[1]!)![1]);
          return Math.max(...[...m[1]!.matchAll(/[HL](-?[\d.]+)/g)].map((q) => Math.abs(Number(q[1]) - from)));
        }),
      );

  /* One name for several lines. */
  is(
    "numbers that follow one another are a range",
    together(["Run 4", "Run 5", "Run 6"]) === "Runs\u00a04 to 6",
    together(["Run 4", "Run 5", "Run 6"]),
  );
  is("others are told one by one", together(["Run 2", "Run 5", "Run 6"]) === "Runs\u00a02, 5 and 6", together(["Run 2", "Run 5", "Run 6"]));
  is(
    "letters too, after what they share",
    together(["Marsh, tray a", "Marsh, tray b"]) === "Marsh, trays\u00a0a and b",
    together(["Marsh, tray a", "Marsh, tray b"]),
  );
  is(
    "a word that counts nothing has no plural",
    together(["Generic A", "Generic B"]) === "Generic\u00a0A and B",
    together(["Generic A", "Generic B"]),
  );
  is("names with nothing in common stand side by side", together(["Oak", "Tap water"]) === "Oak and Tap water");
  is("and four of them would be a sentence", together(["Oak", "Ash", "Elm", "Yew"]) === null);
  is(
    "ends in two places are two groups",
    JSON.stringify(
      endGroups(
        [0.2, 0.21, 0.8, 0.81].map((y, row) => ({ row, y })),
        [],
      ),
    ) === "[[0,1],[2,3]]",
  );
  is(
    "ends in one place are none: a name for all of them tells nobody apart",
    endGroups(
      [0.5, 0.505, 0.51].map((y, row) => ({ row, y })),
      [],
    ) === null,
  );

  /* Eight ponds of a model, six of which fill to one level and two of which dry out. */
  const YEARS = Array.from({ length: 61 }, (_, i) => i),
    PONDS = [8, 14, 32, 40, 55, 75, 88, 96],
    level = (start: number, t: number): number => {
      const to = start < 20 ? 0 : 64;
      return Math.round((to + (start - to) * Math.exp(-t / 4)) * 10) / 10;
    },
    model = await withFile(
      "ponds.csv",
      [["pond", "year", "depth"], ...PONDS.flatMap((p, k) => YEARS.map((t): (string | number)[] => [`Pond ${k + 1}`, t, level(p, t)]))],
      "# When does a village pond dry out?\n\nI ran the model for eight ponds and 60 years. A pond that started at 32 cm filled up again, and one that started at 14 cm dried out.",
    ),
    PLAN = {
      kind: "lines" as const,
      title: "A pond at 32 cm filled up; at 14 cm it dried out",
      measure: "Depth of water, cm",
      acrossName: "Year of the model",
      strong: ["Pond 3", "Pond 2"],
      oneIs: "pond",
      file: { table: "ponds.csv", y: ["depth"], x: "year", by: "pond", how: "each" as const, rowIs: "reading" },
    },
    ponds = ask(model, PLAN);
  is("the eight ponds are drawn", !!ponds.g, ponds.cant);
  for (const w of [720, 340]) {
    const t = texts(ponds, w);
    is(
      `the ponds that end together have one name at ${w}`,
      t.includes("Pond 3") && t.includes("Ponds 4 to 8") && t.includes("Pond 2") && t.includes("Pond 1"),
      t.join(" | "),
    );
    is(`and one last number, at ${w}`, t.filter((x) => /^64(?:\.0)? cm$/.test(x)).length === 1, t.join(" | "));
    is(
      `each start the title gives is printed at ${w}`,
      t.some((x) => /^32(?:\.0)? cm$/.test(x)) && t.some((x) => /^14(?:\.0)? cm$/.test(x)),
      t.join(" | "),
    );
    is(`no pointer runs across the plot at ${w}`, longest(ponds, w) < w * 0.25, longest(ponds, w));
  }
  /* Lines whose ends stand apart keep a name each. */
  {
    const rows = [
        ["shop", "month", "visits"],
        ...["Bakery", "Florist", "Chemist"].flatMap((n, k) => [1, 2, 3, 4, 5].map((t): (string | number)[] => [n, t, 100 + k * 60 + t * (k + 2)])),
      ],
      r = ask(
        await withFile(
          "shops.csv",
          rows,
          "# Which shop do people go into?\n\nI counted for five months. In month 5 the chemist had 240 visits, the florist 175 and the bakery 110.",
        ),
        {
          kind: "lines",
          title: "The chemist had 240 visits in month 5",
          measure: "Visits in a day",
          acrossName: "Month",
          strong: ["Chemist"],
          oneIs: "shop",
          file: { table: "shops.csv", y: ["visits"], x: "month", by: "shop", how: "each", rowIs: "count" },
        },
      ),
      t = texts(r, 720);
    is(
      "lines that end apart are named one by one",
      ["Bakery", "Florist", "Chemist"].every((n) => t.includes(n)) && !t.some((x) => / and /.test(x)),
      r.cant || t.join(" | "),
    );
  }

  /* A line that stops on another's mark. */
  {
    const rows: (string | number)[][] = [["diary", "page", "storms"]];
    [2, 3, 2, 4, 3, 12, 14, 5, 4, 5].forEach((v, i) => rows.push(["Keeper", i + 1, v]));
    [9, 8, 9, 7, 8, 2, 1, 5].forEach((v, i) => rows.push(["Pilot", i + 1, v]));
    const r = ask(
      await withFile(
        "diaries.csv",
        rows,
        "# Who wrote about storms?\n\nI read two diaries. The keeper wrote of 14 storms on page 7. The pilot's diary has eight pages, and the pilot wrote of 9 on page 1.",
      ),
      {
        kind: "lines",
        title: "The keeper wrote of 14 storms on page 7",
        measure: "Storms on a page",
        acrossName: "Page",
        strong: ["Keeper"],
        oneIs: "diary",
        file: { table: "diaries.csv", y: ["storms"], x: "page", by: "diary", how: "each", rowIs: "page" },
      },
    );
    is("the two diaries are drawn", !!r.g, r.cant);
    for (const w of [720, 340]) {
      const names1 = r.g ? besideWhich(r.g, w) : [];
      is(
        `the one that ends on the other's mark is named beside its own line at ${w}`,
        names1.some((n) => n.name === "Pilot" && n.nearest === "Pilot"),
        JSON.stringify(names1),
      );
    }
    // The mark of the pilot's under the keeper's at page 8 shows round it.
    const wide1 = new Set([...svgOf(r, 720).matchAll(/gx-dot gx-soft" style="--w:([\d.]+)px"/g)].map((m) => m[1]!));
    is("and its mark under the other's shows round it", Math.max(...[...wide1].map(Number)) > 10, [...wide1].join(" "));
  }

  /* An average with its lowest and highest. */
  const RANGE = async (names1: [string, string, string]) => {
    const rows: (string | number)[][] = [["series", "week", "extra"]];
    [4, 6, 5, 9, 14, 12, 8, 7].forEach((v, i) => {
      rows.push([names1[0], i + 1, v - 3], [names1[1], i + 1, v], [names1[2], i + 1, v + 3]);
    });
    return ask(
      await withFile(
        "reports.csv",
        rows,
        "# Did the new signs bring more reports?\n\nThe average was 14 extra reports in week 5, and I worked out how far it could be out.",
      ),
      {
        kind: "lines",
        title: "Reports were up by 14 in week 5",
        measure: "Extra reports in a week",
        acrossName: "Week",
        strong: [names1[1]],
        file: { table: "reports.csv", y: ["extra"], x: "week", by: "series", how: "each", rowIs: "week" },
      },
    );
  };
  {
    const r = await RANGE(["Lower limit", "Average", "Upper limit"]),
      dose = await RANGE(["Low dose", "Middle dose", "High dose"]);
    is("a low and a high given with an average are bars behind it", !!r.g && !!spanOf(read(r.g)), r.cant);
    is(
      "one line is left, and the words under it say what the bars are",
      !texts(r, 720).includes("Upper limit") && /runs from the lower limit to the upper limit/.test(r.words),
      r.words.slice(0, 300),
    );
    is(
      "three doses are three lines, though they never cross",
      !!dose.g && !spanOf(read(dose.g)) && ["Low dose", "Middle dose", "High dose"].every((n) => texts(dose, 720).includes(n)),
      dose.cant,
    );
  }

  /* A length of time in a title is no place along the bottom. */
  {
    const rows: (string | number)[][] = [["week", "visits"], ...[20, 22, 24, 40, 42, 39, 41, 21].map((v, i): (string | number)[] => [i + 1, v])],
      m = await withFile("visits.csv", rows, "# Did the poster work?\n\nVisits went up for 4 weeks. In week 4 there were 40."),
      plan = (title: string) =>
        ask(m, {
          kind: "lines",
          title,
          measure: "Visits",
          acrossName: "Week",
          file: { table: "visits.csv", y: ["visits"], x: "week", how: "each", rowIs: "week" },
        }),
      long = plan("The poster brought more visits for 4 weeks"),
      at = plan("The poster brought 40 visits in week 4");
    is("\u201cfor 4 weeks\u201d names no week", !!long.g && !toldOf(read(long.g)).marks.length, long.cant);
    is("\u201cin week 4\u201d names one", !!at.g && toldOf(read(at.g)).marks.some((q) => q.m.v === 40), at.cant);
  }

  /* A reading's own number is that reading, and no distance from an empty place elsewhere on the line. */
  {
    const seeds = async (low: number) => {
      const v = [116, 121, 104, 95, 62, 49, 29, 15, 20, low, 13, 12],
        m = await withFile(
          "seeds.csv",
          [["metre", "seeds"], ...v.map((n, i): (string | number)[] => [(i + 1) * 10, n])],
          `# How far do ash seeds blow?\n\nI counted seeds in a tray every 10 metres. There were 116 beside the tree and 12 at the far fence, 104 fewer.`,
        );
      return (title: string) =>
        ask(m, {
          kind: "lines",
          title,
          measure: "Seeds in the tray",
          acrossName: "Distance from the tree, metres",
          file: { table: "seeds.csv", y: ["seeds"], x: "metre", how: "each", rowIs: "tray" },
        });
    };
    const from = (await seeds(0))("Ash seeds fell from 116 beside the tree to 12 at the fence");
    is(
      "\u201cfrom 116 to 12\u201d are two readings, though a tray in between had none",
      !!from.g && !toldOf(read(from.g)).moves && toldOf(read(from.g)).marks.length === 2,
      from.cant || JSON.stringify(toldOf(read(from.g!))),
    );
    const by = (await seeds(9))("Ash seeds fell by 107 from the tree to the poorest tray");
    is(
      "a fall between two trays that both had some is still a distance",
      !!by.g && toldOf(read(by.g)).moves?.length === 1,
      by.cant || JSON.stringify(toldOf(read(by.g!))),
    );
  }

  /* Quotation marks belong together, though a line ends between them; an apostrophe alone stays one. */
  is(
    "a quotation mark opens on one line and closes on the next",
    wrap("Several 'poor stranger' entries", 80, 13, "r", (t) => t.length * 6.5)
      .join("|")
      .includes("\u2018poor"),
    wrap("Several 'poor stranger' entries", 80, 13, "r", (t) => t.length * 6.5).join("|"),
  );
  is(
    "a word that has lost its first letters keeps its apostrophe",
    wrap("Coins of the '90s and later ones", 80, 13, "r", (t) => t.length * 6.5)
      .join("|")
      .includes("\u201990s"),
  );
});
