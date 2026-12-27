import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { is } from "./graphs";
import { ask, type Out, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

test("r42-two-lines", async () => {
  /** Two lines of one shade that cross or run beside each other are told apart: one of them is broken. Every project here is made up. */

  const weeks = [1, 2, 3, 4, 5, 6, 7, 8],
    try1 = async (lines: Record<string, number[]>, strong: string[]): Promise<Out> => {
      const keys = Object.keys(lines);
      return ask(
        await withFile(
          "bikes.csv",
          [["week", ...keys.map((k) => k.toLowerCase())], ...weeks.map((w, i) => [w, ...keys.map((k) => lines[k]![i]!)])],
          "Bikes hired from each dock, week by week.",
        ),
        {
          kind: "lines",
          title: `${strong.join(" and ") || "Every dock"} changed over eight weeks`,
          measure: "Bikes hired, count",
          acrossName: "Week",
          strong,
          file: {
            table: "T1",
            y: keys.map((k) => k.toLowerCase()),
            x: "week",
            how: "each",
            called: keys.map((k) => ({ value: k.toLowerCase(), name: k })),
          },
        },
      );
    },
    /** How many of the lines in a shade are broken, and how many aren't. */
    count = (q: Out, tone: string, w: number): string => {
      const d = [
        ...(q.g ? layout(q.g, w, { id: "q" }).svg : "").matchAll(
          new RegExp(`<path class="gx-l gx-fine gx-s-${tone}" style="([^"]*)" d="M[^"]*L`, "g"),
        ),
      ];
      return `${d.filter((m) => m[1]!.includes("dasharray")).length} of ${d.length}`;
    },
    up = [10, 14, 19, 25, 30, 36, 41, 47],
    down = [46, 41, 37, 30, 24, 20, 15, 11],
    low = [3, 4, 3, 5, 4, 5, 4, 6],
    beside = [12, 16, 20, 26, 32, 37, 43, 49];
  for (const w of [720, 340]) {
    const crossed = await try1({ Station: up, Harbour: down, Park: low }, ["Station", "Harbour"]);
    is(`of two dark lines that cross one is broken at ${w}`, count(crossed, "strong", w) === "1 of 2", count(crossed, "strong", w) + crossed.cant);
    is("and the pale one stays whole", count(crossed, "soft", w) === "0 of 1", count(crossed, "soft", w));
    const near = await try1({ Station: up, Harbour: beside, Park: low }, ["Station", "Harbour"]);
    is(`of two that run beside each other too, at ${w}`, count(near, "strong", w) === "1 of 2", count(near, "strong", w) + near.cant);
    const far = await try1({ Station: up.map((v) => v + 30), Harbour: up, Park: low }, ["Station", "Harbour"]);
    is(`two dark lines that stand well apart stay whole at ${w}`, count(far, "strong", w) === "0 of 2", count(far, "strong", w) + far.cant);
    const two = await try1({ Station: up, Harbour: down }, ["Station"]);
    is(`a dark and a pale line that cross stay whole at ${w}`, `${count(two, "strong", w)}, ${count(two, "soft", w)}` === "0 of 1, 0 of 1", two.cant);
  }
});
