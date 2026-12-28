import { test } from "@playwright/test";
import { depthsOf } from "../components/graphs/depths";
import { figure } from "../components/graphs/draw/figure";
import { slim } from "../components/graphs/draw/asked/lines";
import { PLOT_LIMITS } from "../lib/graphs/limits";
import { DEFAULT_THEME } from "../lib/portfolio-themes";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/** A log of 5,040 readings draws in seconds, and as the same line: before 27 December 2026 it took over two minutes on a phone's drawing, and the student got no graph. All made up. */
test("a log of 5,040 readings draws in seconds, and as the same line", async () => {
  /* 1. Fewer points, the same line. */
  const line = Array.from({ length: 5040 }, (_, i) => ({ x: i / 17, y: 100 + 40 * Math.sin(i / 90) + (i % 7) - (i === 2500 ? 60 : 0), i })),
    thin = slim(line, 0.5),
    reach = (l: readonly { x: number; y: number }[]) =>
      l.reduce((m, p) => {
        const [lo, hi] = m.get(Math.floor(p.x * 2)) ?? [Infinity, -Infinity];
        return m.set(Math.floor(p.x * 2), [Math.min(lo, p.y), Math.max(hi, p.y)]);
      }, new Map<number, [number, number]>());
  is("a long line is drawn from fewer than half its readings", thin.length < line.length / 2, String(thin.length));
  is("each half point of the width keeps its highest and its lowest", JSON.stringify([...reach(thin)]) === JSON.stringify([...reach(line)]));
  is(
    "in the order they were taken, from the first to the last",
    thin.every((p, k) => !k || p.i > thin[k - 1]!.i) && thin[0]!.i === 0 && thin.at(-1)!.i === 5039,
  );
  is(
    "the one low reading is still there",
    thin.some((p) => p.i === 2500),
  );
  const short = line.slice(0, PLOT_LIMITS.slim);
  is("a shorter line keeps every one", slim(short, 0.5) === short);

  /* 2. The whole drawing, in the time a visitor's page can wait. */
  const start = Date.UTC(2026, 8, 1),
    rows = [
      ["time", "humidity"],
      ...Array.from({ length: 5040 }, (_, i) => [
        new Date(start + i * 600_000).toISOString().slice(0, 16).replace("T", " "),
        (58 + 9 * Math.sin((i / 144) * 2 * Math.PI) + 5 * Math.sin(i / 400) + (i % 5) * 0.3).toFixed(1),
      ]),
    ],
    made = await ask(await withFile("log.csv", rows, "# Damp store\n\nHumidity in the store stood above 65% on most days of the five weeks.\n"), {
      kind: "lines",
      title: "The store was damper than 65% on most days",
      measure: "Humidity, %",
      acrossName: "Time",
      limit: { low: "65", high: "65", name: "Mould limit", on: "values" },
      file: { table: "T1", x: "time", y: ["humidity"], by: "", how: "each" },
    });
  is("the log gets a graph", !!made.g, made.cant);
  if (made.g) {
    const from = performance.now(),
      svgs = figure(made.g, [720, 340], { id: "g" }),
      took = (performance.now() - from) / 1000;
    is("both widths are drawn in seconds", took < 20, `${took.toFixed(1)} s`);
    is("with a line and the limit's name", JSON.stringify(svgs).includes("gx-l") && JSON.stringify(svgs).includes("Mould limit"));
    // The words under it are read mark by mark. Until 28 December they worked out all 5,040 marks again for each one, and took longer than the drawing.
    const then = performance.now(),
      words = depthsOf(made.g.recipe, made.g.data, DEFAULT_THEME),
      more = (performance.now() - then) / 1000;
    is("so are the words of how it was done", !!words && more < 3 + took, `${more.toFixed(1)} s`);
  }
});
