import { test } from "@playwright/test";
import { names, shapeOf, steps } from "../components/graphs/draw/asked/marks";
import { extremes } from "../components/graphs/draw/asked/tops";
import { layout } from "../components/graphs/draw";
import { read } from "../lib/graphs/forms/all";
import { readAll } from "../lib/graphs/read-all";
import { book, csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r23-tops-and-sums", async () => {
  /** Plans that code used to send back, and titles that it used to let by, 26 December. Each with its opposite. */

  /* ---------- Dots that a second column splits ---------- */
  const memory: (string | number)[][] = [["person", "music", "task", "score"]];
  for (let i = 0; i < 40; i++) {
    const [m, t] = [i % 2 ? "Songs" : "Silence", Math.floor(i / 2) % 2 ? "Words" : "Grids"];
    memory.push([i + 1, m, t, (t === "Words" ? (m === "Songs" ? 11 : 14) : 12) + ((i % 5) - 2)]);
  }
  {
    const m = await withFile("scores.csv", memory, "# Memory\n\nWith songs people remembered 3 fewer words from the list than in silence."),
      p = (x: string, by: string) =>
        ask(m, {
          kind: "dots",
          title: "Songs cost 3 words from the list",
          measure: "Items remembered out of 20",
          file: { table: "T1", x, by, y: "score", how: "average" },
        });
    for (const [x, by] of [
      ["task", "music"],
      ["music", "task"],
    ] as const) {
      const q = p(x, by),
        g = q.g && read(q.g);
      is(
        `dots by ${x} and ${by}: each thing has both its numbers, side by side`,
        !!g && shapeOf(g) === "sides" && names(g).length === 2 && steps(g).length === 2,
        q.cant,
      );
      // Averaged over the other column it would say 12.5 against 13: neither of the plan's own numbers.
      is(`dots by ${x} and ${by}: nothing is averaged away`, q.v.slice().sort().join() === "11,12,12,14", q.v.join());
    }
  }
  {
    const towns: (string | number)[][] = [
        ["town", "region", "rent"],
        ...["Leeds", "Hull", "Truro", "Exeter", "York"].map((t, i) => [t, i === 2 || i === 3 ? "South" : "North", 500 + 40 * i]),
      ],
      m = await withFile("rents.csv", towns, "# Rents\n\nYork's rent was the highest at £660."),
      q = ask(m, {
        kind: "dots",
        title: "York's rent was the highest at £660",
        measure: "Rent, £",
        file: { table: "T1", x: "town", by: "region", y: "rent", how: "average" },
      }),
      g = q.g && read(q.g);
    is("each town lies in one region, so the towns are the dots", !!g && shapeOf(g) === "dots" && names(g).length === 5, q.cant);
  }
  {
    const many: (string | number)[][] = [["ward", "month", "calls"]];
    for (const w of ["Ash", "Birch", "Cedar", "Oak", "Elm"])
      for (const [k, n] of ["Jan", "Feb", "Mar", "Apr", "May", "Jun"].entries()) many.push([w, n, 20 + k + w.length]);
    const m = await withFile("calls.csv", many, "# Calls\n\nCalls rose in every ward."),
      q = ask(m, {
        kind: "dots",
        title: "Calls rose in every ward",
        measure: "Calls",
        file: { table: "T1", x: "month", by: "ward", y: "calls", how: "average" },
      });
    is("thirty numbers under five names are sent back with the two ways out", !q.g && /30 of them/.test(q.cant) && /"lines"/.test(q.cant), q.cant);
  }

  /* ---------- A log that holds a few places twice ---------- */
  const pull = (twice: number) => {
    const rows: (string | number)[][] = [["Extension", "Load"]];
    for (let i = 0; i < 200; i++) {
      const at = (i / 40).toFixed(3),
        v = i < 150 ? 5 * (1 - Math.exp(-i / 20)) : 5 - (i - 150) * 0.05;
      rows.push([at, v.toFixed(3)]);
      if (i % 20 === 10 && i / 20 < twice) rows.push([at, (v + 0.02).toFixed(3)]);
    }
    return withFile("pull.csv", rows, "# A bar pulled until it broke\n\nThe load went up and then fell, and the bar broke.");
  };
  const pulled = async (twice: number, title: string) =>
    ask(await pull(twice), {
      kind: "lines",
      title,
      measure: "Load, kN",
      acrossName: "Extension, mm",
      file: { table: "T1", x: "Extension", y: "Load", how: "each" },
    });
  {
    const q = await pulled(8, "The load rose, and then the bar gave way");
    is("a few places with two readings don't stop the line", !!q.g && q.v.length === 200, q.cant);
    is(
      "and it says so",
      /8 places hold two readings, and the line goes through their average there/.test((q.g?.recipe.notes ?? []).join(" ")),
      (q.g?.recipe.notes ?? []).join(" "),
    );
    const one = await pulled(1, "The load rose, and then the bar gave way");
    is("one place is one place", /One place holds two readings/.test((one.g?.recipe.notes ?? []).join(" ")), (one.g?.recipe.notes ?? []).join(" "));
  }
  {
    const rows: (string | number)[][] = [["Hour", "Load"]];
    for (let i = 0; i < 40; i++) rows.push([Math.floor(i / 2), 3 + (i % 7)]);
    const q = ask(await withFile("twice.csv", rows, "# Load\n\nThe load was read twice an hour."), {
      kind: "lines",
      title: "The load went up and down",
      measure: "Load, kN",
      acrossName: "Hour",
      file: { table: "T1", x: "Hour", y: "Load", how: "each" },
    });
    // Nothing in the file tells the two readings of an hour apart, so the line is their average, with every reading in view.
    is(
      "two readings at every place, with nothing that tells them apart, are averaged",
      !!q.g && q.v.length === 20 && q.g.recipe.set!.how === "average",
      q.cant,
    );
    is(
      "the averages are right",
      q.v.every((v, i) => Math.abs(Number(v) - (3 + ((2 * i) % 7) + 3 + ((2 * i + 1) % 7)) / 2) < 0.006),
      q.v.join(" "),
    );
    is("and every one of the forty readings is drawn", !!q.g && q.g.data!.rows === 40 && q.g.recipe.set!.each === "dot", q.g?.data?.rows);
    const named = rows.map((r, i) => (i ? [...r, i % 2 ? "Bar 1" : "Bar 2"] : [...r, "Specimen"])),
      p = ask(await withFile("twice.csv", named, "# Load\n\nTwo bars were read once an hour."), {
        kind: "lines",
        title: "The load went up and down",
        measure: "Load, kN",
        acrossName: "Hour",
        file: { table: "T1", x: "Hour", y: "Load", how: "each" },
      });
    is("a column that tells them apart sends the plan back to it", !p.g && /Specimen/.test(p.cant), p.cant);
  }

  /* ---------- "Disagreed" is two columns of a tally added up ---------- */
  const tally = await withFile(
    "tally.csv",
    [
      ["Statement", "SD", "D", "N", "A", "SA", "blank"],
      ["S1. I feel confident teaching maths outdoors.", 9, 16, 5, 5, 2, 0],
      ["S2. I have enough planning time to go outside.", 8, 15, 6, 5, 2, 1],
      ["S3. The school grounds are suitable for teaching.", 4, 9, 7, 11, 4, 2],
      ["S4. Behaviour is harder to manage outside.", 3, 7, 9, 12, 6, 0],
    ],
    "# Teaching outdoors\n\nSD is strongly disagree, D is disagree, N is neither, A is agree and SA is strongly agree.",
  );
  const staff = (rows: [string, string, string][]) =>
    ask(tally, {
      kind: "shares",
      title: "Most staff did not feel confident teaching outdoors",
      measure: "Staff who disagreed",
      across: ["Disagreed", "Answered"],
      rows,
    });
  const right: [string, string, string][] = [
    ["Confident teaching maths outdoors", "25", "37"],
    ["Enough planning time to go outside", "23", "36"],
    ["Grounds suitable for teaching", "13", "35"],
    ["Behaviour harder to manage outside", "10", "37"],
  ];
  {
    const q = staff(right),
      said = (q.g?.recipe.notes ?? []).join(" ");
    is("the same cells added up in every row are the source's own numbers", !!q.g, q.cant);
    is("and what was added up is said", /\u201cDisagreed\u201d is \u201cstrongly disagree\u201d and \u201cdisagree\u201d added up/.test(said), said);
    const slip = staff(right.map((r, i) => (i === 2 ? [r[0], "14", r[2]] : r)));
    is("one row that doesn't add up stops it", !slip.g && /14/.test(slip.cant), slip.cant);
    // 9 + 5 = 14, 8 + 6 = 14: never the same cells down the table.
    const mixed = staff([
      [right[0]![0], "14", "37"],
      [right[1]![0], "23", "36"],
      [right[2]![0], "13", "35"],
      [right[3]![0], "10", "37"],
    ]);
    is("other cells in one of the rows aren't the same sum", !mixed.g, mixed.words.slice(0, 80));
  }

  /* ---------- What a title calls the highest ---------- */
  const says = async (title: string) => pulled(0, title),
    top = "4.997";
  for (const [title, ok] of [
    ["The load peaked at 5.0 kN", true],
    ["The highest load was 5.00 kN", true],
    ["The load reached a peak of about 5.0 kN and then fell", true],
    ["The bar took 5.0 kN at its peak", true],
    ["The load peaked at 4.6 kN", false],
    ["The highest load was 3.9 kN", false],
    ["The load reached a maximum of 4.2 kN", false],
    ["The bar took 4.4 kN at its peak", false],
    ["The lowest load was 2.6 kN", false],
  ] as const) {
    const q = await says(title);
    is(`${ok ? "true" : "false"}: ${title}`, !!q.g === ok, q.cant || `the highest is ${top}`);
    if (!ok) is(`and it says what the picture has: ${title}`, /the picture's is/.test(q.cant), q.cant);
  }
  {
    const q = await says("The load peaked at 5.0 kN");
    is("the number is tied to the peak itself", q.g?.recipe.facts[0]?.key === "high:", JSON.stringify(q.g?.recipe.facts));
    const svg = layout(q.g!, 720).svg,
      large = [...svg.matchAll(/<(?:text|tspan)[^>]*class="[^"]*gx-f[^"]*"[^>]*>([^<]*)</g)].map((m) => m[1]!.replace(/[\s\u00a0]+/g, " "));
    is("and it is the large number, not where the line ended", large.length === 1 && /^5\.0/.test(large[0]!), large.join(" | ") || "none is large");
  }
  {
    // Among two hundred readings some lies near any number.
    const q = await says("The load held at 4.4 kN");
    is("a number that is only somewhere among many readings proves nothing", !q.g && /4\.4 kN/.test(q.cant), q.cant);
    const at = await says("The load was 3.2 kN at 0.5 mm"),
      off = await says("The load was 4.1 kN at 0.5 mm");
    is("one that stands where the title says does", !!at.g, at.cant);
    is("and not where it doesn't", !off.g, off.words.slice(0, 60));
  }
  const rents = (title: string) =>
    ask(tallyless, {
      kind: "dots",
      title,
      measure: "Rent, \u00a3",
      rows: [
        ["Leeds", "\u00a3650"],
        ["Hull", "\u00a3410"],
        ["York", "\u00a3720"],
        ["Truro", "\u00a3695"],
      ],
    });
  const tallyless = await wrote(
    "# Rents\n\n| Town | Rent |\n|---|---|\n| Leeds | \u00a3650 |\n| Hull | \u00a3410 |\n| York | \u00a3720 |\n| Truro | \u00a3695 |\n\nYork had the highest rent and Hull the lowest.",
  );
  for (const [title, ok] of [
    ["York had the highest rent, at \u00a3720", true],
    ["Hull's rent was the lowest at \u00a3410", true],
    ["Leeds had the highest rent, at \u00a3650", false],
    ["Truro had the second highest rent, at \u00a3695", true],
    ["The lowest rent was \u00a3650", false],
  ] as const) {
    const q = rents(title);
    is(`${ok ? "true" : "false"}: ${title}`, !!q.g === ok, q.cant);
  }
  // What the words speak of, and what they don't.
  for (const [title, want] of [
    ["Visits peaked at 410 in May", "410 high"],
    ["The highest of 12 wards was Ash", ""],
    ["Visits were highest in May, at 410", "410 high"],
    ["Peak load came after 3 days", ""],
    ["The maximum allowed is 140 g", ""],
    ["Speed fell from its peak to 30 mph", ""],
    ["The lowest reading was 0.2 V", "0.2 low"],
    ["It peaked at 1.2 million visits", ""],
    ["It never peaked at 30", ""],
  ] as const)
    is(
      `what is said to be highest: ${title}`,
      extremes(title)
        .map((e) => `${e.w.v} ${e.high ? "high" : "low"}`)
        .join() === want,
      extremes(title)
        .map((e) => `${e.w.v} ${e.high ? "high" : "low"}`)
        .join() || "nothing",
    );

  /* ---------- The file a copied number is from ---------- */
  {
    const room = (cut: number) => [
        ["Band", "Position 1", "Position 2"],
        ...[125, 250, 500, 1000].map((b, k) => [b, (0.9 - 0.08 * k - cut).toFixed(2), (0.95 - 0.08 * k - cut).toFixed(2)]),
      ],
      m = await readAll([
        csv("before.csv", room(0)),
        csv("after.csv", room(0.21)),
        file("report.md", "# A quieter room\n\nThe panels made the room quieter in every band."),
      ]),
      q = (v: string) =>
        ask(m, {
          kind: "lines",
          title: "The panels made the room quieter in every band",
          measure: "Decay, s",
          acrossName: "Band, Hz",
          across: ["125", "250", "500", "1000"],
          rows: [
            ["Before, position 1", "0.90", "0.82", "0.74", "0.66"],
            ["After, position 1", v, "0.61", "0.53", "0.45"],
          ],
        });
    is("each file's own numbers, by the plan's own word for the file", !!q("0.69").g, q("0.69").cant);
    is("a number of the other position is none of its", !q("0.74").g, "0.74 is position 2's");
    is("nor is the other file's", !q("0.90").g, "0.90 is from before");
  }

  /* ---------- Which of a finding's numbers are averages, and of what stretch ---------- */
  {
    const bands = [63, 125, 250, 500, 1000, 2000, 4000, 8000],
      was = [0.86, 0.84, 0.67, 0.68, 0.61, 0.57, 0.5, 0.4],
      is1 = [0.89, 0.73, 0.53, 0.38, 0.32, 0.3, 0.3, 0.27],
      rows: (string | number)[][] = [
        ["Room", "Band (Hz)", "Decay"],
        ...bands.flatMap((b, i) => [
          ["Before", b, was[i]!],
          ["After", b, is1[i]!],
        ]),
      ],
      go = async (text: string, finding: string, title: string) =>
        ask(await withFile("rooms.csv", rows, `# A quieter room\n\n${text}`), {
          kind: "lines",
          finding,
          title,
          measure: "Decay time, s",
          acrossName: "Band, Hz",
          file: { table: "T1", x: "Band (Hz)", by: "Room", y: "Decay", how: "each" },
        }),
      mids = (q: Awaited<ReturnType<typeof go>>) => {
        const s = q.g?.recipe.set ?? {};
        return s.mid ? `${String(s.midIs)} over ${String(s.midFrom)} to ${String(s.midTo)}` : "none";
      };
    const q = await go(
      "In the mids (average of 500 Hz and 1 kHz) the decay went from 0.65 s to 0.35 s.",
      "Panels cut the decay at 500 Hz and 1 kHz from 0.65 s to 0.35 s on average.",
      "Panels cut mid-range decay from 0.65 to 0.35 seconds",
    );
    is("the averages of 500 Hz and 1 kHz are drawn over those two alone", mids(q) === "0.65,0.35 over 500,500 to 1000,1000", q.cant || mids(q));
    const one = await go(
      "The decay at 1 kHz fell from 0.61 s to 0.32 s, and over the whole range the average fell to 0.47 s.",
      "Panels cut the decay on average, at 1 kHz to 0.32 s and over all bands to 0.47 s.",
      "Panels cut the decay to 0.47 seconds on average",
    );
    is("the 1 of 1 kHz is a place and no average", !/(?:^|,)1(?:,| )/.test(mids(one)), mids(one));
  }
  {
    const rows: (string | number)[][] = [["Land", "Minute", "Rate"]];
    for (const [land, end] of [
      ["Woodland", 136],
      ["Path", 18],
    ] as const)
      for (const [i, m] of [1, 3, 6, 9, 12, 18, 21, 24].entries()) rows.push([land, m, i > 4 ? end + (i - 6) * 2 : end * 2 - i * 5]);
    const m = await withFile(
        "rings.csv",
        rows,
        "# Water into the ground\n\nBy the last three readings they had settled to an average of 136 and 18 mm/h.",
      ),
      q = ask(m, {
        kind: "lines",
        finding: "By the last readings woodland took in about 136 mm/h on average, against 18 mm/h on the path.",
        title: "Woodland takes in 136 mm an hour, the path 18",
        measure: "Infiltration rate, mm per hour",
        acrossName: "Minutes",
        file: { table: "T1", x: "Minute", by: "Land", y: "Rate", how: "each" },
      });
    is("a unit written another way is still the measure's", String(q.g?.recipe.set?.midIs) === "136,18", q.cant || String(q.g?.recipe.set?.midIs));
  }

  /* ---------- Two tables side by side on a sheet are no one table ---------- */
  {
    const two = (d: number) => [
        ["Go", "Flow", "", "Go", "Flow"],
        ...Array.from({ length: 12 }, (_, i) => [i + 1, 20 + d + (i % 4), "", i + 1, 24 + d + (i % 3)]),
      ],
      m = await readAll([
        await book("lab.xlsx", [1, 2, 3].map((d) => ({ name: `Day ${d}`, rows: two(d) })) as never),
        file("report.md", "# Flow\n\nThe flow was read at two sites."),
      ]),
      joined = m.tables.filter((t) => t.joined || t.cols.some((c) => c.name === "sheet" && (c.levels?.length ?? 0) > 1));
    is(
      "sheets that each hold two tables aren't put one under the other",
      !joined.length,
      joined.map((t) => t.cols.map((c) => c.name).join("; ")).join(" | "),
    );
  }
});
