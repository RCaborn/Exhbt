import { test } from "@playwright/test";
import { is } from "./graphs";
import { fitShape, shapeAt } from "../lib/graphs/forms/family/pattern";
import { errors, leaves, needs, range, seen, to } from "./fixtures/graphs/cases/r13-b-kit";

/** A scan across something with a known shape, its fitted curve, and what that missed: forms/family/pattern.ts. Every file here is made up. */
test("a scan across something with a known shape, its fitted curve, and what that missed", async () => {
  const scan = (heads: string[], X: number[], f: (x: number) => number, off: number, seed = 5, dp = 3) => {
    const e = errors(seed);
    return [heads, ...X.map((x) => [to(x, 2), to(f(x) + e() * off, dp)])];
  };
  const across = (a: number, b: number, n: number) => range(n).map((i) => a + ((b - a) * i) / (n - 1));
  {
    const g = await needs(
      "a peak in a spectrum",
      "pattern",
      scan(["wavelength_nm", "signal"], across(480, 560, 81), (x) => shapeAt("gauss", [12, 521.4, 8, 1], x), 0.15),
      "I fitted a Gaussian to the scan. The peak was at 521.4 nm, with a full width at half maximum of 18.8 nm and a height of 12.0.",
      "The peak stood at 521.4 nm",
      { mid: 521.4, half: 18.8 },
      true,
    );
    is("what the curve missed stands under it", !!g && /What the curve missed/.test(seen(g)));
  }
  await needs(
    "a resonance",
    "pattern",
    scan(["frequency_Hz", "swing_mm"], across(80, 160, 81), (x) => shapeAt("lorentz", [9, 118.2, 4.5, 0.4], x), 0.08),
    "A Lorentzian fitted the swing. Resonance came at 118.2 Hz, the full width was 8.9 Hz and the Q was 13.2, with a peak of 9.0 mm.",
    "The beam shook hardest at 118.2 Hz",
    { mid: 118.2, half: 8.94 },
  );
  await needs(
    "one slit",
    "pattern",
    scan(["position_mm", "light_V"], across(-20, 20, 161), (x) => shapeAt("slit", [3.2, 0.5, Math.PI / 6.25], x), 0.02),
    "The curve for a single slit was fitted. The centre was at 0.50 mm, the peak 3.20 V, and the first dark place 6.25 mm either side of it.",
    "The first dark band stood 6.25 mm from the middle",
    { mid: 0.5, peak: 3.2, zero: 6.25 },
  );
  await needs(
    "two slits",
    "pattern",
    scan(["position_mm", "light_V"], across(-20, 20, 201), (x) => shapeAt("slits", [2.4, -0.8, Math.PI / 2.6, Math.PI / 11.7], x), 0.02),
    "The curve for a double slit was fitted. The fringes were 2.60 mm apart, the centre was at -0.80 mm and the peak was 2.39 V.",
    "The bright bands stood 2.60 mm apart",
    { fringe: 2.6, mid: -0.8, peak: 2.395 },
  );
  /* near misses */
  const peak = (x: number) => shapeAt("gauss", [12, 521.4, 8, 1], x);
  await leaves(
    "numbers the fit doesn't give",
    "pattern",
    scan(["wavelength_nm", "signal"], across(480, 560, 81), peak, 0.15),
    "I fitted a Gaussian. The peak was at 533.1 nm, 25.2 nm wide and 14.5 high.",
  );
  await leaves(
    "no curve named",
    "pattern",
    scan(["wavelength_nm", "signal"], across(480, 560, 81), peak, 0.15),
    "The peak was at 521.4 nm, 18.8 nm wide and 12.0 high, read by eye.",
  );
  await leaves(
    "a bell curve of people",
    "pattern",
    [["person", "score"], ...range(40).map((i) => [`P${i + 1}`, 40 + ((i * 7) % 23)])],
    "Scores were fitted with a Gaussian, mean 51.0, spread 6.5 and peak 9.2.",
  );
  await leaves(
    "a dozen readings are too few",
    "pattern",
    scan(["wavelength_nm", "signal"], across(480, 560, 12), peak, 0.15),
    "I fitted a Gaussian. The peak was at 521.4 nm, 18.8 nm wide and 12.0 high.",
  );
  {
    const q = across(-15, 15, 121).map((x): [number, number] => [x, shapeAt("slits", [4, 1.1, 0.9, 0.17], x)]),
      p = fitShape("slits", q);
    is(
      "a fit from nothing finds the slits again",
      !!p && Math.abs(p.p[1]! - 1.1) < 0.001 && Math.abs(Math.abs(p.p[2]!) - 0.9) < 0.001 && Math.abs(Math.abs(p.p[3]!) - 0.17) < 0.001,
      p?.p.join(" "),
    );
  }
});
