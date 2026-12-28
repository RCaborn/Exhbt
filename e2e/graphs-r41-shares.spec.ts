import { test } from "@playwright/test";
import { read } from "../lib/graphs/forms/all";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/** Shares that a file holds as percentages, or that come out of a rate, once printed as "0%"; and a scale's unit along the bottom that got onto the upright numbers. */
test("r41-shares", async () => {
  const road = await withFile(
      "sweep.csv",
      [
        ["road", "wet_kg", "sand_kg"],
        ["Prom", "12.76", "8.45"],
        ["Prom", "9.5", "4.58"],
        ["Prom", "10.13", "5.82"],
        ["Ring", "8.89", "0.93"],
        ["Ring", "9.37", "0.92"],
        ["Ring", "11.83", "0.79"],
      ],
      "# Sweepings\n\nThe promenade material was mostly sand, at 58% by weight, against 9% on the ring road.",
    ),
    sand = (file: object, more: object = {}) =>
      ask(road, {
        kind: "shares",
        title: "Promenade sweepings were mostly sand, ring road ones not",
        measure: "Sand as a share of wet weight, %",
        file: { table: "sweep.csv", y: ["sand_kg"], over: "wet_kg", times: "100", x: "road", how: "sum", ...file },
        strong: ["Prom"],
        ...more,
      });
  for (const [name, r] of [
    ["a total over a total, times 100", sand({})],
    ["the same without its hundred", sand({ times: "" })],
  ] as const) {
    is(`${name} is drawn as its share`, /\b58%/.test(r.words) && /\b9%/.test(r.words), r.cant || r.words.slice(0, 200));
    is(`${name} is never nought`, !!r.g && !/(?<!\d)0(?:\.\d+)?%/.test(r.words), r.cant || r.words.slice(0, 200));
  }
  const kilos = sand({ over: "", times: "" }, { measure: "Sand, kg" });
  is("kilograms are no share of anything", /Nothing says what each number is a share of/.test(kilos.cant), kilos.cant || "drawn");

  const staff = async (rows: string[][]) =>
      withFile("agree.csv", [["statement", "agree"], ...rows], "# Supply staff\n\nOnly 24% agreed that they know which pupils need help."),
    agree = (m: Awaited<ReturnType<typeof staff>>, more: object = {}) =>
      ask(m, {
        kind: "shares",
        title: "Only 24% knew which pupils need help",
        measure: "Share who agree, %",
        file: { table: "agree.csv", y: ["agree"], x: "statement", how: "each" },
        strong: ["Knows who needs help"],
        ...more,
      });
  const cent = agree(
    await staff([
      ["Knows who needs help", "24"],
      ["Told the rules", "61"],
      ["Has a map", "72"],
    ]),
  );
  is(
    "a column of percentages is drawn as it stands",
    /\b24%/.test(cent.words) && /\b61%/.test(cent.words) && /\b72%/.test(cent.words),
    cent.cant || cent.words.slice(0, 200),
  );
  const parts = agree(
    await staff([
      ["Knows who needs help", "0.24"],
      ["Told the rules", "0.61"],
      ["Has a map", "0.72"],
    ]),
  );
  is(
    "fractions are drawn as the percentages of the title",
    /\b24%/.test(parts.words) && /\b61%/.test(parts.words),
    parts.cant || parts.words.slice(0, 200),
  );
  const over = agree(
    await staff([
      ["Knows who needs help", "24"],
      ["Told the rules", "161"],
      ["Has a map", "72"],
    ]),
  );
  is("a share of 161% isn't drawn", !over.g, over.words.slice(0, 200));

  /* ---------- The unit of the scale along the bottom ---------- */
  const filter = await withFile(
      "resp.csv",
      [
        ["f_Hz", "Vin_pp_V", "Vout_pp_V"],
        ...[20, 50, 100, 200, 500, 900, 1000, 1100, 2000, 5000, 10000].map((f) => [
          String(f),
          "1.0",
          (1 / Math.sqrt(1 + (f / 1084) ** 4)).toFixed(3),
        ]),
      ],
      "# A low-pass filter\n\nIts cut-off was 1084 Hz, near the 1 kHz aim. The -3 dB level is 0.707 of the input.",
    ),
    gain = (measure: string) =>
      ask(filter, {
        kind: "lines",
        title: "The filter's cut-off was 1084 Hz, near the 1 kHz aim",
        measure,
        limit: { low: "0.707", high: "0.707", name: "-3 dB level", on: "values" },
        file: { table: "resp.csv", y: ["Vout_pp_V"], over: "Vin_pp_V", x: "f_Hz", how: "each" },
        scale: "log across",
      });
  for (const measure of [
    "Output voltage divided by input voltage (no unit), by frequency in Hz, from single readings",
    "Gain (output over input), by frequency in Hz",
    "Output over input at each frequency (Hz)",
    "Gain, no unit",
  ]) {
    const r = gain(measure);
    is(`a ratio has no hertz: ${measure}`, !!r.g && !r.g.recipe.set?.unit && !/0\.707 Hz/.test(r.words), r.cant || r.words.slice(0, 300));
  }
  // "Near the 1 kHz aim" is a place along a scale in Hz: the ratio up the side fell from 1.01 to 0.01, and by no kilohertz.
  const bread = await withFile(
    "bread.csv",
    [
      ["f_Hz", "Vin_pp_V", "Vout_pp_V"],
      ...[
        [20, 0.99],
        [500, 1.01],
        [900, 0.78],
        [1000, 0.73],
        [1100, 0.7],
        [2000, 0.28],
        [20000, 0.01],
      ].map(([f, v]) => [String(f), "1.0", String(v)]),
    ],
    "# A low-pass filter\n\nIts cut-off was 1084 Hz, near the 1 kHz aim. The -3 dB level is 0.707 of the input.",
  );
  for (const title of ["The filter's cut-off was 1084 Hz, near the 1 kHz aim", "The output fell away from 1084 Hz, near the 1 kHz aim"]) {
    const r = ask(bread, {
      kind: "lines",
      title,
      measure: "Output voltage divided by input voltage, by frequency in Hz",
      limit: { low: "0.707", high: "0.707", name: "-3 dB level", on: "values" },
      file: { table: "bread.csv", y: ["Vout_pp_V"], over: "Vin_pp_V", x: "f_Hz", how: "each" },
    });
    is(
      `a ratio falls by no kHz: ${title}`,
      !!r.g && !/(?:fell|rose|lower|higher) 1 kHz|1 kHz (?:fell|rose|lower|higher)/.test(r.words),
      r.cant || r.words.slice(0, 300),
    );
  }
  const pruned = ask(
    await withFile(
      "prune.csv",
      [["week", "height_mm"], ...[63, 63, 43, 43, 43].map((h, i) => [String(i + 1), String(h)])],
      "# Pruning\n\nPruning cut the hedge by 20 mm, from 63 mm to 43 mm.",
    ),
    {
      kind: "lines",
      title: "Pruning cut the hedge by 20 mm",
      measure: "Height, mm",
      acrossName: "Week",
      file: { table: "prune.csv", y: ["height_mm"], x: "week", how: "each" },
    },
  );
  is("and a hedge that was cut by 20 mm fell 20 mm", /fell 20 mm/.test(pruned.words), pruned.cant || pruned.words.slice(0, 300));
  const tall = await withFile(
    "grow.csv",
    [["week", "height_mm"], ...[1, 2, 3, 4, 5].map((w) => [String(w), String(10 * w + 3)])],
    "# Growth\n\nThe seedlings grew from 13 mm to 53 mm.",
  );
  for (const measure of ["Height by week in mm", "Height, mm, by week", "Height in mm at each week"]) {
    const r = ask(tall, {
      kind: "lines",
      title: "The seedlings grew from 13 mm to 53 mm",
      measure,
      acrossName: "Week",
      file: { table: "grow.csv", y: ["height_mm"], x: "week", how: "each" },
    });
    is(`the measure keeps its own unit: ${measure}`, r.g?.recipe.set?.unit === "mm", r.cant || String(r.g?.recipe.set?.unit));
  }
  is(
    "and the numbers stand where they stood",
    !!cent.g && [...read(cent.g).val("v")].join() === "24,61,72",
    cent.g ? [...read(cent.g).val("v")].join() : cent.cant,
  );
});
