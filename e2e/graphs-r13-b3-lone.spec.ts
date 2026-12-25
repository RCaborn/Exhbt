import { test } from "@playwright/test";
import { is } from "./graphs";
import { figure } from "../components/graphs/draw/figure";
import { errors, leaves, needs, range, seen, to } from "./fixtures/graphs/cases/r13-b-kit";

/** One line alone, a column for each setting, a column of errors, and other words for what wore off. Every file here is made up. */
test("one line alone, a column for each setting, a column of errors, and other words for what wore off", async () => {
  type Rows = (string | number)[][];
  const slope = (p: [number, number][]) => {
    const mx = p.reduce((a, q) => a + q[0], 0) / p.length,
      my = p.reduce((a, q) => a + q[1], 0) / p.length;
    return p.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / p.reduce((a, q) => a + (q[0] - mx) ** 2, 0);
  };
  const inked = (g: Parameters<typeof figure>[0], w: number) =>
    [...figure(g, [w], { id: "k" }).html.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((h) => h[1]!.replace(/<[^>]+>/g, "")).join(" | ");
  const e = errors(3);

  /* ---- one line that halves ---- */
  const T = range(18).map((i) => i * 2),
    Y = T.map((t) => Math.round(900 * 2 ** (-t / 8.4) * (1 + 0.01 * e()))),
    half = to(-Math.LN2 / slope(T.map((t, i) => [t, Math.log(Y[i]!)])), 1),
    rows: Rows = [["Time (h)", "Colonies"], ...T.map((t, i) => [t, Y[i]!])];
  {
    const g = await needs(
      "one culture dying off",
      "halving",
      rows,
      `I counted live colonies every two hours. The half-life was ${half} h.`,
      `Half the colonies were gone every ${half} hours`,
      { mean: half },
    );
    is("nothing is said of one line, a line each", !!g && !/1 line|a line each|on average/.test(seen(g)), g ? seen(g).slice(0, 300) : "");
  }
  await leaves("a half-life the readings don't give", "halving", rows, `Books give a half-life of ${to(half * 1.4, 1)} h for these.`);
  await leaves(
    "a half-life of something else",
    "halving",
    [["Time (h)", "Score"], ...T.map((t, i) => [t, 40 + ((i * 7) % 5)])],
    "Caffeine has a half-life of 5.0 h, so I tested alertness over a day and a half.",
  );

  /* ---- one line on two scales of tens ---- */
  {
    const L = range(16).map((i) => to(0.02 * 1.6 ** i, 3)),
      P = L.map((v) => Number((3.1 * v ** 1.5 * (1 + 0.02 * e())).toPrecision(4))),
      s = to(slope(L.map((v, i) => [Math.log10(v), Math.log10(P[i]!)])), 2);
    const g = await needs(
      "one weir",
      "powers",
      [["head_m", "flow_l_per_s"], ...L.map((v, i) => [v, P[i]!])],
      `I plotted log flow against log head. The slope was ${s}, and theory predicts a slope of 1.5.`,
      "Flow over the weir climbed faster than the water did",
      {},
    );
    is(
      "its slope is printed beside the one theory gives",
      !!g && inked(g, 720).includes(`slope ${s.toFixed(2)}`) && inked(g, 720).includes("theory 1.5"),
      g ? inked(g, 720) : "",
    );
  }

  /* ---- a column for each setting ---- */
  {
    const z = [10, 20, 30, 40, 50],
      top: number[] = z.map(() => 0),
      body = range(20).map((i) => [
        i * 3,
        ...z.map((v, k) => {
          const y = i ? to(v * 0.62 * (1 - Math.exp(-i / 5)) + 0.05 * e(), 2) : 0;
          top[k] = Math.max(top[k]!, y);
          return y;
        }),
      ]);
    const report = `The most stretch was ${top.map((v, k) => `${v.toFixed(2)} mm at ${z[k]} N`).join(", ")}.`,
      g = await needs(
        "a strap under five loads",
        "starts",
        [["Stretch (mm) under each load", "", "", "", "", ""], ["Time (s)", ...z.map((v) => `${v} N`)], ...body],
        report,
        "Stretch rose in a straight line with the load",
        {},
        /* No number in the title. */ ["edit"],
      );
    is("each curve is said with its setting", !!g && /50 N/.test(inked(g, 720)) && /Force/.test(seen(g)), g ? inked(g, 720) : "");
    await leaves("a column for each person", "starts", [["Time (s)", "Ann", "Bo", "Cy", "Di", "Ed"], ...body], report);
  }

  /* ---- readings with a column of errors ---- */
  {
    const E = range(50).map((i) => to(500 + i * 0.5, 1)),
      C = E.map((v) => Math.round(800 * Math.exp(-((v - 512.3) ** 2) / (2 * 2.6 ** 2)) + 40 + 4 * e()));
    await needs(
      "a line with errors",
      "pattern",
      [["Wavelength (nm)", "Counts", "Uncertainty"], ...E.map((v, i) => [v, C[i]!, to(Math.sqrt(C[i]!), 1)])],
      "I fitted a Gaussian. The centre was 512.3 nm, the full width at half maximum was 6.1 nm and sigma was 2.6 nm.",
      "The lamp's green line is 6.1 nm wide",
      {},
    );
  }
});
