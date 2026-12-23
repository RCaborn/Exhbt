import { test } from "@playwright/test";
import { readAll, settle } from "../lib/graphs";
import { dirs, filesOf, is } from "./graphs";

/** The numbers in each sample's truth file, against the facts code worked out. The truth files were made by separate Python. */
test("the numbers worked out in Python for each sample are among the facts", async () => {
  test.setTimeout(90_000);
  const WANT: Record<string, [string, string, number, number?][]> = {
    // kind, words it must hold, value, tolerance
    "01": [["slope", "Day 2", 4.033, 0.0005]],
    "02": [
      ["mean", "RT desk minus", 14.2, 0.05],
      ["mean", "RT desk", 450, 0.5],
      ["mean", "RT other room", 436, 0.5],
      ["count", "above|up|over|more", 42],
    ],
    "03": [
      ["mean", "Glass 20%, 28 d", 45.2, 0.05],
      ["mean", "Glass 40%, 28 d", 34.3, 0.05],
      ["max", "Glass 40%", 36.4, 0.05],
      ["min", "Glass 20%, 28 d", 43.3, 0.05],
      ["percent", "Glass 40%, 28 d against Glass 0%", -29.7, 0.5],
    ],
    "04": [
      ["slope", "", 2.8, 0.05],
      ["link", "", 0.82, 0.005],
      ["min", "H07", 4],
    ],
    "05": [
      ["diff", "Youth emp rate change", -0.46, 0.005],
      ["mean", "rise area Yes", 0.83, 0.05],
      ["mean", "rise area No", 1.29, 0.05],
      ["count", "rise area No", 12],
      ["count", "rise area Yes", 7],
    ],
    "06": [
      ["p95", "no_cache", 1207.2, 0.05],
      ["p95", "cache", 295.8, 0.05],
      ["median", "no_cache", 48.6, 0.05],
      ["median", "cache", 48.7, 0.05],
      ["mean", "no_cache", 173.1, 0.05],
      ["mean", "cache", 79.4, 0.05],
      ["ratio", "95th", 4.1, 0.05],
    ],
    "07": [
      ["share", "weeks 1 to 10", 58.9, 0.05],
      ["share", "weeks 11 to 18", 81.3, 0.05],
      ["share", "weeks 19 to 26", 74.2, 0.05],
      ["share", "Larch.*weeks 1 to 10|weeks 1 to 10.*Larch", 55.4, 0.05],
      ["share", "Rowan.*weeks 1 to 10|weeks 1 to 10.*Rowan", 62.6, 0.05],
    ],
    "08": [
      ["mean", "before 3 Jul", 447.83, 0.005],
      ["mean", "from 3 Jul", 504.08, 0.005],
      ["mean", "without", 468.64, 0.005],
      ["mean", "12 to 25 Jul", 582.56, 0.005],
      ["max", "", 889.5],
    ],
    "09": [["count", "1882", 5]],
    "10": [
      ["count", "Old", 1],
      ["count", "New", 5],
    ],
    "11": [
      ["count", "not refused yes, before", 2],
      ["count", "not refused yes, after", 8],
      ["count", "Refused", 26],
      ["count", "not refused", 11],
    ],
    "12": [
      ["mean", "at 0 m|0$", 65.4, 0.05],
      ["mean", "550", 36.9, 0.05],
      ["mean", "600", 52.6, 0.05],
      ["change", "550", 15.7, 0.05],
      ["link", "", -0.6, 0.005],
      ["slope", "", -2.8, 0.05],
    ],
  };
  for (const d of dirs()) {
    const m = settle(await readAll(filesOf(d)));
    for (const [kind, words, value, tol = 1e-9] of WANT[d.slice(0, 2)]!) {
      const hit = m.facts.filter((f) => f.kind === kind && Math.abs(f.value - value) <= tol && new RegExp(words, "i").test(f.words));
      is(
        `${d}: ${kind} ${value} (${words})`,
        hit.length > 0,
        m.facts
          .filter((f) => f.kind === kind && new RegExp(words, "i").test(f.words))
          .slice(0, 5)
          .map((f) => `${f.text} ${f.words}`)
          .join("; "),
      );
    }
    // Every fact that agrees with a stated number is within that number's own rounding.
    for (const f of m.facts)
      for (const h of f.meets)
        if (h.q >= 0.3 && f.unit === h.s.unit && Math.abs(Math.abs(f.value) - Math.abs(h.s.value)) > 1.01 * 10 ** -h.s.dp)
          is(`${d}: ${f.id} agrees with ${h.s.text}`, false, `${f.value} ${f.words}`);
  }
});
