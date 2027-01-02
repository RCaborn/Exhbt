import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { read } from "../lib/graphs/forms/all";
import { hundred, percent } from "../components/graphs/draw/asked/rows";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/** Round 40, the parts of several wholes: one part has one shade in all of them, a name that has moved off its part is joined to it, and nothing is said of 100% that the printed numbers don't bear out. Every project here is made up. */
test("round 40, the parts of several wholes", async () => {
  const PARTS = ["Gravel", "Clay", "Roots", "Glass", "Silt", "Shell"],
    sieve = async (a: number[], b: number[], title: string, wrote: string, unit = "g") =>
      ask(
        await withFile(
          "sieve.csv",
          [
            ["bucket", "part", `weight_${unit}`],
            ...[a, b].flatMap((v, k) => v.map((n, i): (string | number)[] => [k ? "Garden" : "Beach", PARTS[i]!, n])),
          ],
          `# What is in the soil?\n\n${wrote}`,
        ),
        {
          kind: "whole",
          title,
          measure: `Dry weight of each part, ${unit}, by bucket`,
          strong: ["Clay"],
          oneIs: "bucket",
          file: { table: "sieve.csv", y: [`weight_${unit}`], x: "part", by: "bucket", how: "each", rowIs: "part" },
        } as never,
      ),
    svg = (r: ReturnType<typeof ask>, w: number) => (r.g ? layout(r.g, w, { id: "t" }).svg : ""),
    page = (r: ReturnType<typeof ask>) => (r.g ? figure(r.g, [720, 340], { id: "t" }).html : "");

  // 22.4, 57.6, 3.4, 4.6, 9.6 and 2.4 are printed as 22, 58, 3, 5, 10 and 2; the other bucket's parts as 41, 9, 24, 5, 19 and 3, which make 101.
  const odd = await sieve(
      [224, 576, 34, 46, 96, 24],
      [406, 86, 236, 46, 194, 32],
      "Beach soil was 58% clay",
      "The beach bucket was 58% clay by weight, and the garden bucket had far more gravel.",
    ),
    even = await sieve(
      [220, 580, 30, 50, 100, 20],
      [410, 90, 240, 40, 190, 30],
      "Beach soil was 58% clay",
      "The beach bucket was 58% clay by weight, and the garden bucket had far more gravel.",
    );
  is("both are drawn", !!odd.g && !!even.g, odd.cant ?? even.cant);
  is("parts that are printed as 101 aren't said to make 100%", !!odd.g && !hundred(read(odd.g)) && !/add up to 100%/.test(page(odd)));
  is("and those that make it are", !!even.g && hundred(read(even.g)) && /add up to 100%/.test(page(even)));

  /* The shade of each part, from the left, in each bucket. */
  const shades = (s: string): string[] =>
    [...s.matchAll(/<path class="gx-l gx-fine gx-s-(strong|soft|quiet)[^>]* d="(M[^"]*V[^"]*)"/g)].map((m) => m[1]!);
  {
    const s = shades(svg(even, 720));
    is("each of the twelve parts is there", s.length === 12, s.join(" "));
    const by = [...svg(even, 720).matchAll(/<path class="gx-l gx-fine gx-s-(strong|soft|quiet)[^>]* d="M([\d.]+) ([\d.]+)V/g)]
        .map((m) => ({ tone: m[1]!, x: Number(m[2]), y: Number(m[3]) }))
        .sort((a, b) => a.y - b.y || a.x - b.x),
      [one, two] = [by.slice(0, 6), by.slice(6)].map((l) => l.map((q) => q.tone).join(" "));
    is("and each has the same shade in both buckets", one === two && one!.split(" ").filter((t) => t === "strong").length === 1, `${one} | ${two}`);
  }
  is("a name off its part is joined to it with a short line", /gx-lead/.test(svg(even, 720)));
  const wide1 = await sieve(
    [200, 180, 150, 170, 160, 140],
    [170, 160, 150, 180, 140, 200],
    "Beach soil was 18% clay",
    "The beach bucket was 18% clay by weight.",
  );
  is("and one over its own part isn't", !!wide1.g && !/gx-lead/.test(svg(wide1, 720)), wide1.cant);
  is("on a phone, where names would stand far from their parts, the parts are a list", (svg(even, 340).match(/>Gravel</g) ?? []).length === 1);
  const seen = svg(even, 720)
    .replace(/<[^>]+>/g, " ")
    .replace(/\u00a0/g, " ");
  is(
    "a measure in grams isn't told over percentages",
    !/weight of each part, g,/i.test(seen) && /as % of each bucket/.test(seen),
    seen.slice(0, 300),
  );

  /* The title's own decimals. */
  const fine1 = await sieve(
    [224, 576, 34, 46, 96, 24],
    [406, 86, 236, 46, 194, 32],
    "Beach soil was 57.6% clay",
    "The beach bucket was 57.6% clay by weight.",
  );
  is("a title of 57.6% has 57.6% in the picture", !!fine1.g && />57\.6%</.test(svg(fine1, 720)) && !/>58%</.test(svg(fine1, 720)), fine1.cant);
  is("and one of 58% has 58%", />58%</.test(svg(odd, 720)) && !/57\.6/.test(svg(odd, 720)));
  is(
    "a share that rounds to nought is still there",
    percent(0.2) === "under 1%" && percent(0.02, 1) === "under 0.1%" && percent(0) === "0%" && percent(0.2, 1) === "0.2%",
  );
});
