import { test } from "@playwright/test";
import { drawn, material, seen, type Rows } from "./fixtures/graphs/cases/r14-h-kit";
import { is } from "./graphs";

test("r14-h-ties", async () => {
  /* Two readings are as high as each other, and the gap is measured from one of them: the reader is told of the other. */
  const file = (x: string, X: (string | number)[], a: string, A: number[], b: string, B: number[]): Rows => [
    [x, a, b],
    ...X.map((v, i) => [v, A[i]!, B[i]!]),
  ];
  const D = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    H = Array.from({ length: 12 }, (_, i) => i * 2);
  const try1 = async (what: string, rows: Rows, title: string, want: RegExp | null, gap: string) => {
    const m = await material("log.csv", rows, `# ${what}\n\n${title}.`),
      g = drawn("tracks", m, { title });
    is(`${what}: drawn`, !!g);
    if (!g) return;
    const w = seen(g);
    is(`${what}: ${want ? "the other one is said" : "nothing is added"}`, want ? want.test(w) : !/\bas high\b/.test(w), w.slice(0, 400));
    if (gap) is(`${what}: the gap is ${gap}`, w.includes(gap), w.slice(0, 400));
  };
  const bump = (at: number, n = 12, hi = 9.5, lo = 2.1) =>
      Array.from({ length: n }, (_, i) =>
        Number((hi - Math.min(5, Math.abs(i - at)) * ((hi - lo) / 5) + (i === at ? 0 : ((i * 7) % 5) / 10 - 0.6)).toFixed(1)),
      ),
    twice = (at: number, other: number, hi: number) => bump(at, 12, hi).map((v, i) => (i === other ? hi : v));
  await try1(
    "Slugs",
    file("Month", D, "Dew (mm)", twice(6, 3, 41), "Slugs caught", bump(8, 12, 60, 4).map(Math.round)),
    "Slugs peaked two months after dew",
    /Dew was as high in Apr/,
    "2 months",
  );
  await try1(
    "Kiln",
    file("Time (h)", H, "Gas used (m3)", twice(4, 1, 14), "Kiln temperature (°C)", bump(6, 12, 940, 200).map(Math.round)),
    "Kiln temperature peaked 4 hours after gas used",
    /Gas used was as high at 2 h/,
    "4 h",
  );
  await try1(
    "Roads",
    file("Month", D, "Grit used (t)", twice(5, 2, 22).map(Math.round), "Rust (mm)", bump(7, 12, 80, 9).map(Math.round)),
    "Rust peaked two months after grit used",
    /Grit used was as high in Mar/,
    "2 months",
  );
  await try1(
    "Tide",
    file("Time (h)", H, "Swell (m)", bump(4, 12, 3.1, 0.4), "Sand moved (kg)", twice(6, 10, 52)),
    "Sand moved peaked 4 hours after swell",
    /Sand moved was as high at 20 h/,
    "4 h",
  );
  await try1(
    "No tie",
    file("Month", D, "Dew (mm)", bump(6, 12, 41), "Slugs caught", bump(8, 12, 60, 4).map(Math.round)),
    "Slugs peaked two months after dew",
    null,
    "2 months",
  );
  await try1(
    "A tie and no gap told",
    file("Month", D, "Dew (mm)", twice(6, 3, 41), "Slugs caught", bump(8, 12, 60, 4).map(Math.round)),
    "Dew and slugs rose in summer",
    null,
    "",
  );
  await try1(
    "A tie at the foot",
    file(
      "Time (h)",
      H,
      "Gas used (m3)",
      bump(4, 12, 14).map((v, i) => (i > 9 ? 0.5 : v)),
      "Kiln temperature (°C)",
      bump(6, 12, 940, 200).map(Math.round),
    ),
    "Kiln temperature peaked 4 hours after gas used",
    null,
    "4 h",
  );
  await try1(
    "Nearly a tie",
    file(
      "Month",
      D,
      "Grit used (t)",
      bump(5, 12, 22).map((v, i) => (i === 2 ? 21.9 : v)),
      "Rust (mm)",
      bump(7, 12, 80, 9).map(Math.round),
    ),
    "Rust peaked two months after grit used",
    null,
    "2 months",
  );
});
