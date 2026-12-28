import { test } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { layout, type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";
import { dice } from "./fixtures/graphs/cases/r13-c-kit";

/**
 * Round 40, the marks along the bottom and the dots over them: on a phone every place the finding is about has its name, dots at one place can be counted, a pointer keeps
 * off the other dots, and a note about a whole row stands under it. Every project here is made up.
 */
test("round 40, the marks along the bottom and the dots over them", async () => {
  const svgOf = (g: Checked | null | undefined, w: number): string => (g ? layout(g, w, { id: "t" }).svg : ""),
    words = (svg: string): { text: string; x: number; y: number }[] =>
      [...svg.matchAll(/<text[^>]* x="(-?[\d.]+)" y="(-?[\d.]+)"[^>]*>(.*?)<\/text>/g)].map((m) => ({
        text: m[3]!
          .replace(/<[^>]+>/g, "")
          .replace(/\u00a0/g, " ")
          .trim(),
        x: Number(m[1]),
        y: Number(m[2]),
      })),
    kept: Record<string, Checked | null | undefined> = {};

  /* Twenty-six chromosomes of a hive bee, two of which hold the markers that passed. */
  const bees = (hit: [string, number, number][]) => {
    const d = dice(17);
    let i = 0;
    return Array.from({ length: 26 }, (_, k) => String(k + 1)).flatMap((c) =>
      Array.from({ length: 60 }, (_, j) => {
        const p = hit.find((q) => q[0] === c),
          y = p && j < p[1] ? p[2] - j * 0.4 : Math.min(3, -Math.log10(d.u() || 1e-4));
        return [`bee${++i}`, c, Math.round((p && j < p[1] ? 40 + j * 0.2 : d.u() * 80) * 1e6), (10 ** -y).toExponential(3)];
      }),
    );
  };
  {
    const m = await material(
        "bee_scan.csv",
        [
          ["snp_id", "chr", "pos_bp", "pvalue"],
          ...bees([
            ["9", 1, 6],
            ["17", 5, 13],
          ]),
        ],
        "# Which places go with honey yield?\n\nI tested 1,560 SNPs in 300 hives, one at a time. The Bonferroni threshold was 0.05 / 1,560 = 3.2 x 10^-5. Six SNPs passed it: five on chromosome 17 and one on chromosome 9.",
      ),
      g = drawn("skyline", m, { title: "Chromosome 17 holds the strongest link with honey yield", measure: "p-value" } as never);
    kept.bees = g;
    is("the bees are drawn", !!g);
    for (const w of [720, 340]) {
      const t = words(svgOf(g, w)),
        low = Math.max(...t.filter((q) => /^\d+$/.test(q.text)).map((q) => q.y)),
        foot = t.filter((q) => q.y === low && /^\d+$/.test(q.text)).map((q) => q.text);
      is(`the two places with marks past the line are named at ${w}`, foot.includes("9") && foot.includes("17"), foot.join(" "));
      is(`and others beside them where there is room, at ${w}`, foot.length > 7 && new Set(foot).size === foot.length, foot.join(" "));
    }
  }

  /* Steps with long names: on a phone the ones that don't fit have a second row. */
  const STEPS = ["Opening remarks", "Warm-up", "First reading", "Talk", "Second reading", "Closing remarks"],
    steps = async (names: string[], v: number[], title: string) =>
      ask(
        await withFile(
          "rehearsal.csv",
          [["part", "minutes"], ...names.map((n, i): (string | number)[] => [n, v[i]!])],
          `# How long did each part take?\n\nThe opening took ${v[0]} minutes and the last part ${v.at(-1)} minutes.`,
        ),
        {
          kind: "lines",
          title,
          measure: "Minutes",
          acrossName: "Part of the rehearsal",
          file: { table: "rehearsal.csv", y: ["minutes"], x: "part", how: "each", rowIs: "part" },
        },
      );
  {
    const r = await steps(STEPS, [12, 9, 8, 6, 5, 14], "The rehearsal opened with 12 minutes and closed with 14"),
      all = words(svgOf(r.g, 340)),
      said = all.map((q) => q.text).join(" ");
    kept.steps = r.g;
    is("the parts are drawn", !!r.g, r.cant);
    is("the last and most important part is named on a phone", /Closing/.test(said), said);
    is(
      "and on a laptop",
      words(svgOf(r.g, 720)).some((q) => q.text === "Closing" || q.text === "Closing remarks"),
    );
    is(
      "and every other part with it",
      ["Opening", "Warm-up", "First", "Talk", "Second"].every((n) => said.includes(n)),
      said,
    );
    const at = (n: string) => all.find((q) => q.text.startsWith(n))?.y ?? 0;
    is("in two rows", new Set(["Opening", "Warm-up", "First", "Talk", "Second", "Closing"].map(at)).size === 2);
    const short = await steps(
        ["Hall", "Bar", "Attic", "Yard", "Shed", "Roof"],
        [12, 9, 8, 6, 5, 14],
        "The rehearsal opened with 12 minutes and closed with 14",
      ),
      one = words(svgOf(short.g, 340)).filter((q) => /^(?:Hall|Bar|Attic|Yard|Shed|Roof)$/.test(q.text));
    is("short names have one row, as before", one.length === 6 && new Set(one.map((q) => q.y)).size === 1, short.cant || JSON.stringify(one));
  }

  /* Dots at one place. */
  const pots = async (rows: [number, number][]) =>
      ask(
        await withFile(
          "pots.csv",
          [["pot", "salt", "cracks"], ...rows.map((r, i): (string | number)[] => [`P${i + 1}`, ...r])],
          "# Does salt crack the pots?\n\nI fired the pots together. More salt gave more cracks, up to 14.",
        ),
        {
          kind: "cloud",
          title: "More salt gave more cracks, up to 14",
          measure: "Cracks in a pot",
          acrossName: "Salt, % of the clay",
          oneIs: "pot",
          file: { table: "pots.csv", y: ["cracks"], x: "salt", how: "each", rowIs: "pot" },
        },
      ),
    dotsAt = (svg: string): string[] =>
      [...svg.matchAll(/ d="((?:M-?[\d.]+ -?[\d.]+h\.01)+)"/g)]
        .flatMap((m) => m[1]!.split("M").slice(1))
        .concat([...svg.matchAll(/<circle[^>]* cx="([\d.]+)" cy="([\d.]+)"/g)].map((m) => `${m[1]} ${m[2]}`));
  {
    const same: [number, number][] = [
        ...Array.from({ length: 4 }, (): [number, number] => [5, 0]),
        ...Array.from({ length: 3 }, (): [number, number] => [15, 0]),
        [15, 3],
        [25, 6],
        [25, 9],
        [35, 11],
        [35, 14],
      ],
      r = await pots(same),
      apart = new Set(dotsAt(svgOf(r.g, 720)));
    kept.pots = r.g;
    is("the pots are drawn", !!r.g, r.cant);
    is("dots at one place stand side by side, each to be seen", apart.size === same.length, `${apart.size} of ${same.length}`);
    const many: [number, number][] = [
        ...Array.from({ length: 14 }, (): [number, number] => [5, 0]),
        ...Array.from({ length: 12 }, (): [number, number] => [10, 0]),
        [15, 3],
        [25, 6],
        [25, 9],
        [35, 11],
        [35, 14],
      ],
      q = await pots(many),
      t = words(svgOf(q.g, 340)).map((v) => v.text);
    kept.many = q.g;
    is("where they can't, the dot says how many it is", t.includes("\u00d714") && t.includes("\u00d712"), q.cant || t.join(" | "));
    const none = await pots([
      [5, 0],
      [6, 1],
      [15, 3],
      [16, 4],
      [25, 6],
      [25, 9],
      [35, 11],
      [35, 14],
    ]);
    is("dots with a place each are only dots", !words(svgOf(none.g, 340)).some((v) => v.text.startsWith("\u00d7")), none.cant);
  }

  /* The words about a whole row. */
  {
    const r = ask(
      await withFile(
        "bins.csv",
        [
          ["bin", "street", "full"],
          ...(
            [
              ["Mill Lane", 80, 60],
              ["High Street", 64, 24],
              ["Quay", 8, 5],
            ] as const
          ).flatMap(([n, of, k]) => Array.from({ length: of }, (_, i): (string | number)[] => [`${n[0]}${i + 1}`, n, i < k ? "yes" : "no"])),
        ],
        "# Which bins were full?\n\nOf 80 bins in Mill Lane 60 were full (75%), and 24 of 64 in High Street (38%). The Quay has only eight bins.",
      ),
      {
        kind: "shares",
        title: "75% of bins were full in Mill Lane, 38% in High Street",
        measure: "Share of bins that were full",
        oneIs: "bin",
        strong: ["Mill Lane"],
        note: { on: "Quay", at: "", text: "Only eight bins" },
        file: { table: "bins.csv", y: "full", x: "street", how: "share", values: ["yes"], rowIs: "bin" },
      } as never,
    );
    kept.bins = r.g;
    is("the bins are drawn", !!r.g, r.cant);
    for (const w of [720, 340]) {
      const s1 = svgOf(r.g, w);
      is(
        `the note stands under its row at ${w}, and no pointer goes with it`,
        words(s1).some((q) => q.text === "Only eight bins") && !/gx-lead/.test(s1),
        words(s1)
          .map((q) => q.text)
          .join(" | "),
      );
    }
  }
  if (process.argv[2])
    writeFileSync(
      process.argv[2],
      JSON.stringify(Object.fromEntries(Object.entries(kept).map(([k, g]) => [k, g ? figure(g, [720, 340], { id: "q" }).html : "CANT"]))),
    );
});
