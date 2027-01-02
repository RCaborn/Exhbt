import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

test("r42-scale-ends", async () => {
  /** A scale's first and last numbers are always there, and the ones between give way. Every project here is made up. */

  const try1 = async (at: number[], title = "The pond warmed through the day") => {
      const m = await withFile(
        "pond.csv",
        [["minutes", "temp_c"], ...at.map((t, i) => [t, Math.round((9 + i * 0.7) * 10) / 10])],
        "A thermometer hung in the school pond, read at set times after the pump was switched on. The pond warmed through the day.",
      );
      return ask(m, {
        kind: "lines",
        title,
        measure: "Water temperature, \u00b0C",
        acrossName: "Time since the pump was switched on, minutes",
        file: { table: "T1", y: "temp_c", x: "minutes", how: "each", called: [{ value: "temp_c", name: "Pond" }] },
      });
    },
    /** The numbers under the picture, from left to right. */
    under = (q: Awaited<ReturnType<typeof try1>>, w: number): number[] => {
      const t = q.g
          ? [...layout(q.g, w, { id: "q" }).svg.matchAll(/<text class="[^"]*gx-tk[^"]*" x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)</g)].map(
              (m) => [Number(m[1]), Number(m[2]), m[3]!] as const,
            )
          : [],
        low = Math.max(...t.map((q) => q[1]));
      return t
        .filter((q) => q[1] > low - 3)
        .sort((a, b) => a[0] - b[0])
        .map((q) => Number(q[2].replace(/,/g, "")));
    };
  {
    const at = [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1080],
      q = await try1(at);
    is("on a phone the last number is there", under(q, 340).at(-1) === 1080, `${under(q, 340)} ${q.cant}`);
    is("and the first", under(q, 340)[0] === 0, String(under(q, 340)));
    is("the one before it gives way", !under(q, 340).includes(1000), String(under(q, 340)));
  }
  {
    const q = await try1([0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1080], "At 1,000 minutes the pond stood at 16 \u00b0C"),
      p = under(q, 340);
    is("a place the title names stands before the scale's own end", p.includes(1000) && !p.includes(1080), `${p} ${q.cant}`);
  }
  {
    const q = await try1([0, 20, 40, 60, 80]);
    is("where every number has room, every one is there", under(q, 340).join() === "0,20,40,60,80", String(under(q, 340)));
    is("on a laptop too", under(q, 720).join() === "0,20,40,60,80", String(under(q, 720)));
  }
  {
    // Eight years on a phone: the first, the last, and every second one between them.
    const yrs = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
      m = await withFile(
        "nests.csv",
        [["year", "nests"], ...yrs.map((y, i) => [y, 9 + i * 4])],
        "I counted heron nests in one wood every spring. They rose from 9 in 2018 to 37 in 2025.",
      ),
      q = ask(m, {
        kind: "lines",
        title: "Heron nests rose from 9 to 37",
        measure: "Nests counted",
        acrossName: "Year",
        file: { table: "T1", y: "nests", x: "year", how: "each", called: [{ value: "nests", name: "Heron nests" }] },
      });
    is("a line that ends in 2025 says so on a phone", under(q, 340).at(-1) === 2025 && under(q, 340)[0] === 2018, `${under(q, 340)} ${q.cant}`);
    is("and every year is there on a laptop", under(q, 720).join() === yrs.join(), String(under(q, 720)));
  }
  {
    // An even scale loses every second number, and not the ones in the middle.
    const q = await try1(Array.from({ length: 13 }, (_, i) => 800 + i * 100)),
      p = under(q, 340),
      gaps = p.slice(1).map((v, i) => v - p[i]!);
    is("the numbers of an even scale stay even, but for the last", new Set(gaps.slice(0, -1)).size <= 1, `${p} ${q.cant}`);
  }
});
