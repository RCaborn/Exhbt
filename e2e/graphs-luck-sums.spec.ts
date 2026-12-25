import { test } from "@playwright/test";
import { is as ok } from "./graphs";
import { asBig, dealing, dealt, places, rare, type Hand } from "../lib/graphs/luck";

/** "Could it be luck?": the sums, against answers known exactly or worked out here a second, slower way. */
test("'Could it be luck?'", async () => {
  test.setTimeout(120_000);
  const same = (name: string, a: unknown, b: unknown) =>
    ok(name, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a)?.slice(0, 200), "wanted", JSON.stringify(b)?.slice(0, 200));
  const near = (a: number, b: number, by = 1e-9) => Math.abs(a - b) <= by * Math.max(1, Math.abs(b));
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length,
    median = (l: number[]) => {
      const s = [...l].sort((a, b) => a - b);
      return (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2;
    };
  /** A plain source of made-up readings, apart from the engine's own. */
  const chance = (s: number) => () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646;
  const bell = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

  /* ---- Fisher's lady and her tea: eight cups, four of each, all named rightly. One way in 70, and one more that is as far wrong. ---- */
  {
    const d = dealt({ way: "shares", a: [0, 4], b: [4, 4] });
    same("tea: every way once", [d.every, d.dealt.length, d.as, d.real], [true, 70, 2, 100]);
    same("tea: in one direction only", d.dealt.filter((v) => v >= 100).length, 1);
    same("tea: three right of four, or worse", dealt({ way: "shares", a: [1, 4], b: [3, 4] }).as, 2 + 2 * 16);
    const cups = dealt({ way: "labels", as: "mean", a: [0, 0, 0, 0], b: [1, 1, 1, 1], per: 1 });
    same("the same cups as two groups of readings", [cups.every, cups.dealt.length, cups.as], [true, 70, 2]);
  }
  /* ---- Darwin's fifteen pairs of maize, in eighths of an inch: 1,726 of the 32,768 ways to sign them come to as much. ---- */
  {
    const maize = [49, -67, 8, 16, 6, 23, 28, 41, 14, 29, 56, 24, 75, 60, -48];
    let as = 0;
    for (let k = 0; k < 2 ** 15; k++) if (Math.abs(maize.reduce((t, v, i) => t + ((k >> i) & 1 ? v : -v), 0)) >= 314) as++;
    same("maize: the textbook count, worked out here", as, 1726);
    const d = dealt({ way: "signs", as: "mean", d: maize, per: 1 });
    same("maize: a thousand deals of them", [d.every, d.dealt.length], [false, 1000]);
    ok("maize: the average change is 20.93 eighths", near(d.real, 314 / 15), d.real);
    ok(`maize: ${d.as} of 1,000 is within three standard errors of 1,726 of 32,768`, Math.abs(d.as - 52.7) < 21.2, d.as);
  }
  /* ---- Small ones in full, by a slower way. ---- */
  const subsets = (n: number, k: number): number[][] =>
    Array.from({ length: 2 ** n }, (_, m) => Array.from({ length: n }, (_x, i) => i).filter((i) => (m >> i) & 1)).filter((l) => l.length === k);
  for (const as of ["mean", "median"] as const)
    for (const [a, b, dp] of [
      [[31, 44, 29, 50, 38], [52, 47, 61, 44, 58], 1],
      [[7, 7, 7, 8, 9], [7, 8, 8, 9], 0],
      [[-12, 3, 0, 5], [20, 21, 3, 5, 9, 14], 2],
      [[1, 2, 3, 4, 5, 6, 7], [8, 9, 10], 0],
    ] as [number[], number[], number][]) {
      const mid = as === "mean" ? mean : median,
        all = [...a, ...b],
        slow = subsets(all.length, a.length).map((l) => mid(all.filter((_, i) => !l.includes(i))) - mid(l.map((i) => all[i]!))),
        real = mid(b) - mid(a),
        d = dealt({ way: "labels", as, a, b, per: 10 ** dp }),
        sorted = (l: number[]) => [...l].sort((p, q) => p - q);
      same(`labels, ${as}, ${a.length} and ${b.length}: every way once`, [d.every, d.dealt.length], [true, slow.length]);
      ok(`labels, ${as}: the real gap`, near(d.real, real / 10 ** dp), d.real, real);
      same(`labels, ${as}: how many are as big`, d.as, slow.filter((v) => Math.abs(v) >= Math.abs(real) - 1e-9).length);
      ok(
        `labels, ${as}: the same gaps`,
        sorted(d.dealt).every((v, i) => near(v, sorted(slow)[i]! / 10 ** dp, 1e-9)),
      );
      same(`labels, ${as}: a dot knows whether it is as big`, d.dealt.filter((_, k) => asBig(d, k)).length, d.as);
      same(
        `labels, ${as}: swapping the groups changes the sign alone`,
        [dealt({ way: "labels", as, a: b, b: a, per: 10 ** dp }).as, near(dealt({ way: "labels", as, a: b, b: a, per: 10 ** dp }).real, -d.real)],
        [d.as, true],
      );
    }
  for (const as of ["mean", "median"] as const)
    for (const l of [
      [3, 5, -1, 4, 6, 2],
      [10, 10, 10, -10, 0, 0, 7],
      [1, 2, 4, 8, 16, 32, -64],
      [0, 0, 0, 0, 0, 5],
    ]) {
      const mid = as === "mean" ? mean : median,
        moved = l.filter(Boolean),
        slow = Array.from({ length: 2 ** moved.length }, (_, k) => mid([...l.filter((v) => !v), ...moved.map((v, i) => ((k >> i) & 1 ? -v : v))])),
        d = dealt({ way: "signs", as, d: l, per: 1 });
      same(`signs, ${as}, ${l}: every way once`, [d.every, d.dealt.length], [true, slow.length]);
      same(`signs, ${as}, ${l}: how many are as big`, d.as, slow.filter((v) => Math.abs(v) >= Math.abs(mid(l)) - 1e-9).length);
      ok(`signs, ${as}, ${l}: the real change`, near(d.real, mid(l)));
    }
  /* Two shares, every answer dealt out. */
  for (const [a, b] of [
    [
      [1, 12],
      [0, 14],
    ],
    [
      [2, 13],
      [0, 11],
    ],
    [
      [10, 11],
      [12, 12],
    ],
  ] as [[number, number], [number, number]][]) {
    const d = dealt({ way: "shares", a, b }),
      N = a[1] + b[1],
      K = a[0] + b[0],
      few = Math.min(K, N - K),
      gap = (k: number) => (100 * (K - k)) / b[1] - (100 * k) / a[1];
    let ways = 0,
      as = 0;
    // Who of them all said yes (or, where fewer said no, who said no), one choice at a time.
    const walk = (from: number, left: number, inA: number) => {
      if (!left) {
        ways++;
        if (Math.abs(gap(few === K ? inA : a[1] - inA)) >= Math.abs(gap(a[0])) - 1e-9) as++;
        return;
      }
      for (let i = from; i <= N - left; i++) walk(i + 1, left - 1, inA + (i < a[1] ? 1 : 0));
    };
    walk(0, few, 0);
    same(`shares ${a} and ${b}: every way once`, [d.every, d.dealt.length, d.as], [true, ways, as]);
  }
  /* ---- The random ones, against the whole of it. ---- */
  {
    // 12 and 12: 2,704,156 ways are too many here, so 9 and 9, which are 48,620.
    const a = [31, 35, 28, 40, 33, 37, 30, 29, 36],
      b = [38, 41, 34, 45, 39, 32, 43, 40, 37];
    for (const as of ["mean", "median"] as const) {
      const mid = as === "mean" ? mean : median,
        all = [...a, ...b],
        whole = subsets(18, 9).map((l) => {
          const on = new Set(l);
          return Math.abs(mid(all.filter((_, i) => on.has(i))) - mid(all.filter((_, i) => !on.has(i))));
        }),
        p = whole.filter((v) => v >= Math.abs(mid(b) - mid(a)) - 1e-9).length / whole.length,
        d = dealt({ way: "labels", as, a, b, per: 1 });
      ok(
        `labels at random, ${as}: ${d.as} of 1,000 beside ${(1000 * p).toFixed(1)}`,
        Math.abs(d.as - 1000 * p) < 3.5 * Math.sqrt(1000 * p * (1 - p)) + 1,
        d.as,
      );
    }
    // Seven things with two measures: 5,040 orders.
    const x = [1, 2, 3, 4, 5, 6, 7],
      y = [3, 1, 4, 2, 7, 5, 9],
      orders = (l: number[]): number[][] =>
        l.length < 2 ? [l] : l.flatMap((v, i) => orders([...l.slice(0, i), ...l.slice(i + 1)]).map((r) => [v, ...r])),
      r = (p: number[], q: number[]) => {
        const mp = mean(p),
          mq = mean(q),
          s = (f: (i: number) => number) => p.reduce((t, _, i) => t + f(i), 0);
        return s((i) => (p[i]! - mp) * (q[i]! - mq)) / Math.sqrt(s((i) => (p[i]! - mp) ** 2) * s((i) => (q[i]! - mq) ** 2));
      },
      real = r(x, y),
      all = orders(y),
      p = all.filter((o) => Math.abs(r(x, o)) >= Math.abs(real) - 1e-9).length / all.length,
      d = dealt({ way: "partners", as: "r", x, y, per: 1 });
    ok("partners: the real r", near(d.real, real), d.real, real);
    ok(`partners: ${d.as} of 1,000 beside ${(1000 * p).toFixed(1)}`, Math.abs(d.as - 1000 * p) < 3.5 * Math.sqrt(1000 * p * (1 - p)) + 1, d.as);
    const s = dealt({ way: "partners", as: "slope", x: x.map((v) => v * 10), y, per: 10 });
    ok(
      "partners: the slope in the graph's own units",
      near(s.real, (real * Math.sqrt(y.reduce((t, v) => t + (v - mean(y)) ** 2, 0) / 28)) / 100),
      s.real,
    );
    same("partners: the slope and the r count alike", dealt({ way: "partners", as: "slope", x, y, per: 1 }).as, d.as);
    same("places: ties share one", places([5, 1, 5, 9]), [5, 2, 5, 8]);
    // Shares at random: 20 of 40 against 11 of 40, by the exact sum.
    const lf = (n: number) => {
        let t = 0;
        for (let i = 2; i <= n; i++) t += Math.log(i);
        return t;
      },
      lc = (n: number, k: number) => lf(n) - lf(k) - lf(n - k),
      q = Array.from({ length: 32 }, (_, k) => k)
        .filter((k) => Math.abs(2 * k - 31) >= 9)
        .reduce((t, k) => t + Math.exp(lc(40, k) + lc(40, 31 - k) - lc(80, 31)), 0),
      e = dealt({ way: "shares", a: [11, 40], b: [20, 40] });
    ok(
      `shares at random: ${e.as} of 1,000 beside ${(1000 * q).toFixed(1)}`,
      Math.abs(e.as - 1000 * q) < 3.5 * Math.sqrt(1000 * q * (1 - q)) + 1,
      e.as,
    );
    same("shares: the gap in points", e.real, 22.5);
  }
  /* ---- Fair: nothing in it, and something in it, a hundred of each. ---- */
  const hundred = (make: (r: () => number, real: boolean) => Hand, real: boolean, from: number): number =>
    Array.from({ length: 100 }, (_, i) => rare(dealt(make(chance(from + i * 7919), real)))).filter(Boolean).length;
  const MADE: [string, (r: () => number, real: boolean) => Hand][] = [
    [
      "labels by the median",
      (r, real) => ({
        way: "labels",
        as: "median",
        per: 10,
        a: Array.from({ length: 22 }, () => Math.round(500 + 80 * bell(r))),
        b: Array.from({ length: 19 }, () => Math.round(500 + (real ? 100 : 0) + 80 * bell(r))),
      }),
    ],
    [
      "labels by the average",
      (r, real) => ({
        way: "labels",
        as: "mean",
        per: 1,
        a: Array.from({ length: 14 }, () => Math.round(500 + 80 * bell(r))),
        b: Array.from({ length: 30 }, () => Math.round(500 + (real ? 90 : 0) + 80 * bell(r))),
      }),
    ],
    [
      "signs by the median",
      (r, real) => ({ way: "signs", as: "median", per: 1, d: Array.from({ length: 21 }, () => Math.round((real ? 90 : 0) + 80 * bell(r))) }),
    ],
    [
      "signs by the average",
      (r, real) => ({ way: "signs", as: "mean", per: 1, d: Array.from({ length: 16 }, () => Math.round((real ? 80 : 0) + 80 * bell(r))) }),
    ],
    [
      "partners",
      (r, real) => {
        const x = Array.from({ length: 25 }, () => Math.round(100 * r()));
        return { way: "partners", as: "slope", per: 1, x, y: x.map((v) => Math.round((real ? 2 * v : 0) + 60 * bell(r))) };
      },
    ],
    [
      "partners by place",
      (r, real) => {
        const x = Array.from({ length: 25 }, () => Math.round(100 * r()));
        return { way: "partners", as: "rank", per: 1, x, y: x.map((v) => Math.round((real ? 2 * v : 0) + 60 * bell(r))) };
      },
    ],
    [
      "shares",
      (r, real) => {
        const yes = (n: number, p: number) => Array.from({ length: n }, () => r() < p).filter(Boolean).length;
        return { way: "shares", a: [yes(80, 0.4), 80], b: [yes(90, real ? 0.68 : 0.4), 90] };
      },
    ],
  ];
  for (const [name, make] of MADE) {
    const none = hundred(make, false, 11),
      some = hundred(make, true, 5);
    ok(`${name}: nothing in it, and ${none} of 100 come out under 1 in 20`, none >= 1 && none <= 11, none);
    ok(`${name}: a real gap, and ${some} of 100 do`, some >= 75, some);
  }
  /* ---- The same every time, and in time. ---- */
  {
    const r = chance(3),
      l = (n: number, m: number) => Array.from({ length: n }, () => Math.round(m + 1000 * bell(r))),
      h: Hand = { way: "labels", as: "median", a: l(250, 5000), b: l(250, 5200), per: 100 };
    same("the same rows give the same thousand deals", dealt(h).dealt, dealt(JSON.parse(JSON.stringify(h))).dealt);
    ok("another row gives others", dealt({ ...h, a: [...h.a.slice(1), h.a[0]! + 1] }).dealt.join() !== dealt(h).dealt.join());
    same("a hundred at a time gives the same pile", [...dealing(h)].length, 10);
    same(
      "every way is dealt in one go of a hundred too",
      dealt({ way: "labels", as: "mean", a: [1, 1, 1, 1, 1], b: [1, 1, 1, 1, 1], per: 1 }).as,
      252,
    );
    // The first thousand of one set of rows, by heart: a browser that dealt others would tell a reader another number than the page's.
    same(
      "these rows are dealt like this everywhere",
      dealt({ way: "labels", as: "median", a: [12, 15, 9, 20, 14, 11, 13, 17], b: [18, 16, 22, 19, 25, 14, 21, 23], per: 1 }).dealt.slice(0, 12),
      [0.5, -3.5, -4, -4, -5, -0.5, -5, 3, 4, 3, 2, 2],
    );
    const quick = (what: string, one: Hand, most: number) => {
      dealt(one);
      const ms = Math.min(
        ...Array.from({ length: 5 }, () => {
          const t = performance.now();
          dealt(one);
          return performance.now() - t;
        }),
      );
      ok(`${what}: ${ms.toFixed(1)} ms`, ms < most, ms);
    };
    for (const as of ["median", "mean"] as const) {
      quick(`500 readings, ${as}`, { way: "labels", as, a: l(250, 5000), b: l(250, 5200), per: 100 }, 50);
      quick(`5,000 readings, ${as}`, { way: "labels", as, a: l(2500, 5000), b: l(2500, 5200), per: 100 }, 400);
      quick(`5,000 pairs, ${as}`, { way: "signs", as, d: l(5000, 10), per: 100 }, 400);
    }
    quick("5,000 partners", { way: "partners", as: "slope", x: l(5000, 10), y: l(5000, 10), per: 1 }, 400);
    quick("5,000 answers", { way: "shares", a: [1200, 2500], b: [1300, 2500] }, 400);
  }
});
