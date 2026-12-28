import { test } from "@playwright/test";
import { is } from "./graphs";
import { crammed } from "../lib/graphs/asked-axes";
import { layout } from "../components/graphs/draw/core";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/** Frequencies from 20 Hz to 20 kHz stand on a scale of tens where the plan asks for one, though the write-up never says "log". All made up. */
test("Frequencies from 20 Hz to 20 kHz stand on a scale of tens where the plan asks for one, though the write-up never says 'log'", async () => {
  const HZ = [20, 50, 100, 200, 300, 500, 700, 900, 1000, 1100, 1200, 1400, 1700, 2000, 3000, 5000, 7000, 10000, 20000],
    gain = (f: number) => (1 / Math.sqrt(1 + (f / 1080) ** 4)).toFixed(3),
    rows = (l: number[]): string[][] => [["frequency_hz", "gain"], ...l.map((f) => [String(f), gain(f)])],
    sweep = async (l: number[], scale: string) =>
      ask(await withFile("sweep.csv", rows(l), "# Filter\n\nThe gain fell to 0.71 near 1,080 Hz.\n"), {
        kind: "lines",
        scale,
        title: "The filter's gain fell away near 1,080 Hz",
        measure: "Gain",
        acrossName: "Frequency, Hz",
        file: { table: "T1", x: "frequency_hz", y: ["gain"], by: "", how: "each" },
      });
  const both = await sweep(HZ, "log both");
  is(
    "the plan asks for tens and the places run a thousandfold",
    both.g?.recipe.set?.log === "along",
    both.cant || JSON.stringify(both.g?.recipe.set),
  );
  const x = both.g ? layout(both.g, 720).hits.x : [];
  is("the first ten places have half the width", x.length === HZ.length && x[9]! - x[0]! > (x.at(-1)! - x[0]!) / 2, x.join());
  const plain = await sweep(HZ, "");
  is("it didn't ask, and fewer than half are crammed: an even scale", !plain.g?.recipe.set?.log, plain.cant || JSON.stringify(plain.g?.recipe.set));
  const near = await sweep([100, 200, 300, 400, 500, 600, 700, 800, 900, 1000], "log both");
  is(
    "a tenfold sweep in even steps stays on an even scale, whatever the plan says",
    !near.g?.recipe.set?.log,
    near.cant || JSON.stringify(near.g?.recipe.set),
  );
  is(
    "a hundredfold with a third at the start is crammed when asked",
    crammed([1, 2, 3, 40, 60, 80, 100], true) && !crammed([1, 2, 3, 40, 60, 80, 100]),
  );
});
